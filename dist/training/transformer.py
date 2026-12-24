"""A local HF/PyTorch training pilot. See README.md before use.
The --check path works in the Python standard library with no GPU or model.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import unicodedata

HERE = Path(__file__).resolve().parent
DEFAULT = HERE / "notes.jsonl"
PRESETS = {"tiny": (64, 2, 4), "small": (256, 6, 8), "medium": (768, 12, 12)}


def require(condition, why):
    if not condition:
        raise ValueError(why)


def normal(s):
    return " ".join(unicodedata.normalize("NFC", s).casefold().split())


def read_records(path, author=None):
    rows, ids, texts, questions, which = [], set(), set(), set(), {}
    keys = "id group work author edition part source license split text prompt answer".split()
    with path.open(encoding="utf-8-sig") as handle:
        for line_no, line in enumerate(handle, 1):
            item = json.loads(line)
            require(isinstance(item, dict), f"Row {line_no} must be an object")
            for key in keys:
                require(isinstance(item.get(key), str) and item[key].strip(), f"Row {line_no} needs {key}")
                item[key] = unicodedata.normalize("NFC", item[key].strip())
            if author and normal(item["author"]) != normal(author):
                continue
            require(normal(item["license"]) not in {"unknown", "unverified", "pending", "none", "?", "n/a"},
                    f"Check rights for row {line_no}")
            require(item["split"] in ("train", "validation"), f"Invalid split on row {line_no}")
            for key, seen in [("id", ids), ("text", texts), ("prompt", questions)]:
                val = normal(item[key])
                require(val not in seen, f"Repeated {key} on row {line_no}")
                seen.add(val)
            for key in ("group", "source"):
                group = (key, normal(item[key]))
                require(which.setdefault(group, item["split"]) == item["split"],
                        f"Leaking {key} on row {line_no}")
            rows.append(item)
    require(sum(r["split"] == "train" for r in rows) >= 2 and any(r["split"] == "validation" for r in rows),
            "Need two training examples and a validation group after filtering")
    return rows


def tokenize_rows(rows, tokenize, bos, eos, context, supervised):
    """Supervised labels are aligned. The causal model handles the single left shift."""
    data = {"train": [], "validation": []}
    for item in rows:
        dest = data[item["split"]]
        begin = [] if bos is None else [bos]
        if supervised:
            prefix = begin + tokenize("Q " + item["prompt"] + "\nA ")
            answer = tokenize(item["answer"])
            require(bool(answer), "Empty answer tokens")
            ids = prefix + answer + [eos]
            require(len(ids) <= context, f"Shorten the labelled pair in {item['id']} or increase context")
            dest.append(dict(input_ids=ids, labels=[-100]*len(prefix) + answer + [eos]))
        else:
            ids = begin + tokenize(item["text"]) + [eos]
            for i in range(0, len(ids)-1, context-1):
                window = ids[i:i+context]
                dest.append(dict(input_ids=window, labels=window.copy()))
    for split, records in data.items():
        require(bool(records) and all(any(t != -100 for t in r["labels"][1:]) for r in records),
                f"No scored tokens in {split}")
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("method", choices=["scratch", "continue", "full", "lora", "qlora"])
    parser.add_argument("--data", type=Path, default=DEFAULT)
    parser.add_argument("--rights-confirmed", action="store_true", help="Required for independently authorised material")
    parser.add_argument("--author", help="Include only this verified attribution, using a normalised exact match")
    parser.add_argument("--out", type=Path)
    parser.add_argument("--base", type=Path, help="Local Llama causal checkpoint and its tokenizer")
    parser.add_argument("--preset", choices=PRESETS, default="tiny")
    parser.add_argument("--context", type=int, default=128)
    parser.add_argument("--vocab", type=int, default=1024)
    parser.add_argument("--steps", type=int, default=40)
    parser.add_argument("--micro", type=int, default=2)
    parser.add_argument("--accum", type=int, default=1)
    parser.add_argument("--lr", type=float)
    parser.add_argument("--rank", type=int, default=4)
    parser.add_argument("--seed", type=int, default=27)
    parser.add_argument("--check", action="store_true", help="Check corpus and label construction only")
    parser.add_argument("--resume", type=Path, help="Existing Trainer checkpoint in the same output directory")
    args = parser.parse_args()
    require(args.data.resolve() == DEFAULT or args.rights_confirmed, "Review training rights first, then pass --rights-confirmed")
    require(16 <= args.context <= 32768 and 260 <= args.vocab <= 65536, "Invalid context or vocabulary")
    require(min(args.steps, args.micro, args.accum, args.rank) > 0 and (args.lr is None or 0 < args.lr < 1), "Invalid hyperparameters")
    rows = read_records(args.data, args.author)
    digest = hashlib.sha256(json.dumps(rows, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    supervised = args.method in ("full", "lora", "qlora")
    if args.check:
        batches = tokenize_rows(rows, lambda s: list(s.encode("utf-8")), 256, 257, args.context, supervised)
        print("Corpus and byte-level label check only. No model was loaded.")
        print({k: len(v) for k,v in batches.items()}, "Selected corpus SHA-256", digest)
        return
    require(args.out is not None, "Supply --out with a fresh directory")
    require((args.method == "scratch") == (args.base is None), "Supply --base only for adaptation")
    if args.base:
        require(args.base.is_dir() and (args.base/"config.json").is_file(), "Use a local base model directory")
    if args.resume:
        require(args.resume.is_dir() and args.resume.resolve().parent == args.out.resolve(), "Resume from this run's checkpoint")
        require((args.resume/"trainer_state.json").is_file(), "Missing trainer state")
    else:
        require(not args.out.exists() or not any(args.out.iterdir()), "Use a new output folder for every experiment")
    os.environ.setdefault("HF_HUB_OFFLINE", "1")
    os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
    import torch
    import torch.nn.functional as F
    from transformers import (AutoTokenizer, LlamaConfig, LlamaForCausalLM, PreTrainedTokenizerFast,
                              Trainer, TrainingArguments, set_seed)
    set_seed(args.seed)
    world = int(os.environ.get("WORLD_SIZE", "1"))
    local = int(os.environ.get("LOCAL_RANK", "0"))
    if torch.cuda.is_available():
        torch.cuda.set_device(local)
    bf16 = torch.cuda.is_available() and torch.cuda.is_bf16_supported()
    if args.method == "scratch":
        from tokenizers import Tokenizer, models, trainers, pre_tokenizers, decoders
        codec = Tokenizer(models.BPE(unk_token="<unk>"))
        codec.pre_tokenizer = pre_tokenizers.ByteLevel(add_prefix_space=False)
        codec.decoder = decoders.ByteLevel()
        specials = ["<pad>", "<bos>", "<eos>", "<unk>"]
        bpe = trainers.BpeTrainer(vocab_size=args.vocab, special_tokens=specials, min_frequency=2,
                                  initial_alphabet=sorted(pre_tokenizers.ByteLevel.alphabet()), show_progress=False)
        # Train only on the authorised training partition. With torchrun, use the
        # rank-zero tokenizer on every rank, including when tied merges exist.
        if world > 1:
            torch.distributed.init_process_group(backend="nccl" if torch.cuda.is_available() else "gloo")
        holder = [None]
        if local == 0 and int(os.environ.get("RANK","0")) == 0:
            codec.train_from_iterator((r["text"] for r in rows if r["split"] == "train"), trainer=bpe)
            holder[0] = codec.to_str()
        if world > 1:
            torch.distributed.broadcast_object_list(holder, src=0)
        tok = PreTrainedTokenizerFast(tokenizer_object=Tokenizer.from_str(holder[0]), pad_token=specials[0],
                                      bos_token=specials[1], eos_token=specials[2], unk_token=specials[3])
        width, layers, heads = PRESETS[args.preset]
        config = LlamaConfig(vocab_size=len(tok), hidden_size=width, intermediate_size=4*width,
                             num_hidden_layers=layers, num_attention_heads=heads, num_key_value_heads=heads,
                             max_position_embeddings=args.context, tie_word_embeddings=True,
                             bos_token_id=tok.bos_token_id, eos_token_id=tok.eos_token_id, pad_token_id=tok.pad_token_id)
        model = LlamaForCausalLM(config)
    else:
        tok = AutoTokenizer.from_pretrained(args.base, local_files_only=True, trust_remote_code=False)
        require(tok.eos_token_id is not None, "A tokenizer with an end token is required")
        if tok.pad_token_id is None:
            tok.pad_token = tok.eos_token
        options = dict(local_files_only=True, use_safetensors=True)
        cfg = json.loads((args.base/"config.json").read_text())
        require(cfg.get("model_type") == "llama", "This example supports Llama-format causal checkpoints")
        if args.method == "qlora":
            require(torch.cuda.is_available() and world == 1 and torch.cuda.device_count()==1,
                    "The QLoRA recipe expects exactly one visible compatible CUDA GPU")
            from transformers import BitsAndBytesConfig
            options["device_map"] = {"": local}
            options["quantization_config"] = BitsAndBytesConfig(
                load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_use_double_quant=True,
                bnb_4bit_compute_dtype=torch.bfloat16 if bf16 else torch.float16)
        model = LlamaForCausalLM.from_pretrained(args.base, **options)
        require(args.context <= model.config.max_position_embeddings, "Exceeds base context limit")
        require(len(tok) <= model.get_input_embeddings().num_embeddings, "Incompatible vocabulary")
    model.config.use_cache = False
    if args.method in ("lora", "qlora"):
        from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
        if args.method == "qlora":
            model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=False)
        adapter = LoraConfig(r=args.rank, lora_alpha=2*args.rank, lora_dropout=0, task_type="CAUSAL_LM",
                             target_modules=["q_proj","k_proj","v_proj","o_proj","gate_proj","up_proj","down_proj"])
        model = get_peft_model(model, adapter)
        require(all("lora_" in name for name,p in model.named_parameters() if p.requires_grad),
                "Unexpected trainable parameter")
    else:
        require(all(p.requires_grad for p in model.parameters()), "Some weights remain frozen")
    ntrain = sum(p.numel() for p in model.parameters() if p.requires_grad)
    require(ntrain > 0, "No trainable weights")
    data = tokenize_rows(rows, lambda s: tok.encode(s, add_special_tokens=False),
                         tok.bos_token_id, tok.eos_token_id, args.context, supervised)

    def collate(batch):
        length = max(len(x["input_ids"]) for x in batch)
        def padded(key, fill):
            return torch.tensor([x[key]+[fill]*(length-len(x[key])) for x in batch], dtype=torch.long)
        return {"input_ids": padded("input_ids",tok.pad_token_id), "labels": padded("labels",-100),
                "attention_mask": torch.tensor([[1]*len(x["input_ids"])+[0]*(length-len(x["input_ids"])) for x in batch])}

    lr = args.lr or {"scratch":.0005, "continue":.00002, "full":.00002, "lora":.0002,"qlora":.0002}[args.method]
    options = TrainingArguments(output_dir=str(args.out), max_steps=args.steps,
        per_device_train_batch_size=args.micro, gradient_accumulation_steps=args.accum,
        learning_rate=lr, warmup_ratio=.05, lr_scheduler_type="cosine", weight_decay=.01,
        max_grad_norm=1., logging_steps=max(1,args.steps//10), save_steps=max(1,args.steps//2),
        save_total_limit=2, save_safetensors=True, seed=args.seed, data_seed=args.seed,
        bf16=bf16, fp16=False, optim="adamw_torch", report_to="none", push_to_hub=False,
        remove_unused_columns=False, ddp_find_unused_parameters=False, average_tokens_across_devices=True)
    trainer = Trainer(model=model, args=options, train_dataset=data["train"], data_collator=collate,
                      processing_class=tok)
    manifest = dict(corpus_sha256=digest, method=args.method, seed=args.seed, trainable=ntrain,
                    base=str(args.base.resolve()) if args.base else None, preset=args.preset,
                    context=args.context, rank=args.rank, world=world, lr=lr, micro=args.micro, accum=args.accum,
                    vocab_size=len(tok), steps=args.steps, supervised=supervised)
    record = args.out / "run.json"
    if args.resume:
        require(json.loads(record.read_text()) == manifest, "Run configuration differs from the saved run")
    elif trainer.is_world_process_zero():
        record.write_text(json.dumps(manifest, indent=2))
    trainer.accelerator.wait_for_everyone()

    @torch.no_grad()
    def evaluate():
        # Score the entire held-out partition by token, independently on each replica.
        model.eval()
        total = count = 0
        for row in data["validation"]:
            batch = {k:v.to(model.device) for k,v in collate([row]).items()}
            labels = batch.pop("labels")[:,1:].reshape(-1)
            logits = model(**batch).logits[:,:-1].float().reshape(-1,model.config.vocab_size)
            total += F.cross_entropy(logits, labels, ignore_index=-100, reduction="sum").item()
            count += int((labels != -100).sum())
        require(count > 0 and math.isfinite(total), "Invalid validation result")
        return {"nats_per_target":total/count,"targets":count}
    before = None if args.resume else evaluate()
    trainer.train(resume_from_checkpoint=str(args.resume) if args.resume else None)
    after = evaluate()
    trainer.save_model(str(args.out / "final"))
    if trainer.is_world_process_zero():
        tok.save_pretrained(args.out / "final")
        report = {"before":before,"after":after,"step":trainer.state.global_step}
        (args.out / "scores.json").write_text(json.dumps(report,indent=2))
        print(json.dumps({**manifest, **report}, indent=2))
    trainer.accelerator.wait_for_everyone()


if __name__ == "__main__":
    main()
