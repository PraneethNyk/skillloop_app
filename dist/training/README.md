# SkillLoop training project

Train a small causal language model on original study notes, then teach it to predict a topic label. Compare full supervised fine-tuning, LoRA and QLoRA. The goal is to understand the mechanics, measure failure and decide when to scale. A ten-row teaching dataset cannot establish competence about a book.

## 1. Run the working example

Start in the extracted directory with Node.js 22 or later. This path uses no network, package installation or GPU. Use a new output directory each time.

```sh
node run.mjs notes.jsonl pilot 80 4
```

The arguments are the input file, new output directory, updates per method and adapter rank. Try 20, 40 and 80 updates while keeping rank fixed. Compare ranks 2, 4 and 8 in a separate experiment. Read the printed initial and final losses, best recorded validation update and predicted label for each validation row. The run writes pretrain.json, full.json, lora.json and qlora.json. Keep each adapter with its own pretrain.json.

The phone uses this same engine. Open **Lab**, tap **Run pre-training** and then **Run all three methods**. Use **Save model & metrics** to download a single private file. Reopen a phone export on a laptop with this command, substituting the actual filename and a method in the file.

```sh
node reopen.mjs skillloop-model.json lora "Which theme fits work?"
```

The prediction is one token, with the number of unknown words in the question. Verify any interpretation against a source. The model cannot supply dependable theological answers or authentic quotations.

### Read the experiment

The model has one causal attention head, width 16, sinusoidal positions, residual connections and a width-32 tanh feed-forward layer. It omits layer normalisation for simplicity. The 32-position context uses a training-only word and punctuation vocabulary. Each pre-training window predicts subsequent tokens within a single note. Fine-tuning supervises the answer and the final end marker. The phone project and the PyTorch recipe use distinct architectures, tokenisation and formats. Their checkpoints cannot be interchanged.

All methods start from the same deterministic base after the final pre-training update. Full training changes all parameters. LoRA attaches low-rank updates to the attention, feed-forward and output projections. QLoRA packs frozen linear weights using 64-value NF4 groups with one scale per group. It reconstructs them for local floating-point operations. Embeddings remain frozen full precision. The demo omits double quantisation and paging. Its memory use is unsuitable for estimating GPU memory savings.

Adam uses a batch of four sequences sampled with replacement, gradient norm clipping at 1 and seed 27. Learning rates are 0.007 for pre-training, 0.005 for full SFT and 0.009 for both adapter runs. At 80 updates and rank 4 the bundled data should yield 5,408 base parameters and 1,380 trainable adapter parameters. The base can reduce training loss while validation loss rises. The phone compares eight checkpoints plus step zero. The lowest measured checkpoint is a diagnostic. The final weights are saved.

The held-out portion has two labelled examples. Accuracy can change by 50 percentage points after one example. Report the number of missing vocabulary items. Compare SFT runs on the same labels, keep training and validation distinct and add an untouched test set before making claims.

## 2. Curate an authorised Prabhupāda study corpus

The sample contains independently written notes on readings from [Bhagavad-gītā As It Is](https://vedabase.io/en/library/bg/). The notes and prompts were written for this project. The public repository does not contain Prabhupāda’s translations or purports. No website scraping occurs. A link to a page is not a training licence. The [Bhaktivedanta Book Trust permissions page](https://bbt.info/information/permissions/) states that it will not grant permissions for use in India. Use original study notes unless you have independent authority covering the intended use.

1. Identify the edition and permitted uses in your records. Keep documentary evidence outside Git. Record rights for training, private inference, redistribution of text and release of weights separately. The importer cannot establish rights.
2. With authorised local exports, filter by verified contributor **and passage type**. Separate translation, purport, transliteration, original verse, introduction and later editorial material. Verify the relevant credit for each part. A title or website alone does not establish authorship. Exclude uncertain attribution.
3. Use one UTF-8 JSON object per line. See notes.jsonl for examples. Each record needs id, group, split, work, author, edition, part, source, license, text, prompt and answer. The license field may use a non-sensitive local rights reference. Keep private contracts and personal information out of model inputs. Only text enters pre-training. Only prompt and answer enter supervised adaptation.
4. Keep the original document privately. Normalise a working copy to NFC. Preserve diacritics and mark verse boundaries. For a collection spanning multiple works, group overlapping passages across editions before splitting. Use a stable group ID and one canonical source reference per passage, including the verse or chapter identifier.
5. Assign every group to train or validation. Set aside a locked test file outside both. Reserve whole chapters or works when possible. Review paraphrases manually. The importer checks only normalised duplicate text, repeated prompts, shared source identifiers and group overlap.
6. Audit unusual words, script coverage and token counts per record. The phone accepts 400 short records, 512 vocabulary entries, 30 question-plus-answer tokens and 1 MB. It requires each answer token to occur in the training vocabulary. For a new domain use a byte-capable tokenizer, keep the evaluation set untouched and use the larger pilot below.
7. For a reader, compare against retrieval over permitted source material. Measure retrieval recall, attribution accuracy, supported answers, abstention on missing evidence and unsupported quotations. Require a qualified human review before any public release.

A dataset can stay outside the repository. The following dry runs use only Python 3.11 or 3.12. They validate rows and exercise label construction with byte IDs. They do not train a model.

```sh
python transformer.py scratch --check
python transformer.py full --check
```

Use the following form only for authorised material. Adjust the exact author field to the audited credit in that edition. For original reflections the author is the writer of those reflections.

```sh
python transformer.py scratch --check --data ../private/passages.jsonl --author "A. C. Bhaktivedanta Swami Prabhupāda" --rights-confirmed
```

## 3. PyTorch and Hugging Face pilot

The optional Python path is intended for an independent workstation. Its input checks and masking were tested without PyTorch. Its ML and CUDA execution paths need a compatible machine. It creates a local Llama-architecture model from random parameters without downloading any third-party model. It can also continue a local, authorised Llama-format safetensors checkpoint with its matching tokenizer. For an instruction-tuned checkpoint, adapt the plain Q/A prefix to its exact chat template and verify masks before starting.

Create an isolated Python environment and install the appropriate [PyTorch build](https://pytorch.org/get-started/locally/) for your hardware. Then run the following commands. The project pins a compatible API family. Record actual package versions, GPU driver and hardware with your run. The optional GPU package is only needed for QLoRA.

```sh
python -m venv .venv
# Activate with source .venv/bin/activate on Linux or macOS
# In Windows PowerShell use .venv\Scripts\Activate.ps1
# Install the correct CPU or CUDA PyTorch wheel into this environment.
python -m pip install -r requirements.txt
python -m pip check
python transformer.py scratch --preset tiny --out runs/base --steps 40
python transformer.py full --base runs/base/final --out runs/full --steps 40
python transformer.py lora --base runs/base/final --out runs/lora --rank 4 --steps 40
```

For QLoRA, expose exactly one supported CUDA device. Check [bitsandbytes compatibility](https://huggingface.co/docs/transformers/v4.55.4/quantization/bitsandbytes) for the installed stack first. Run the same input and checkpoint.

```sh
python -m pip install bitsandbytes==0.47.0
python transformer.py qlora --base runs/base/final --out runs/qlora --rank 4 --steps 40
```

This variant uses NF4, nested quantisation, k-bit preparation and trainable factors on seven projection types. It selects BF16 when supported and FP16 compute for the 4-bit kernels otherwise. It uses AdamW. The script refuses the QLoRA path without a single visible CUDA device. For LoRA and QLoRA the final directory stores adapters. Keep the matching base, tokenizer, adapter config and quantisation recipe. Only load checkpoints you trust. A Trainer resume checkpoint may include optimizer state.

To perform continued pre-training, use the same next-token objective with an existing local base. Supply your authorised JSONL with --data and --rights-confirmed for each applicable command. Do not mix old training data into the new validation set.

```sh
python transformer.py continue --base runs/base/final --out runs/continued --steps 10 --lr 0.00002
```

Check run.json, scores.json and final/ in each output directory. Inspect the held-out loss before and after training. Run again with a different seed and fresh directory. If interrupted, repeat the identical command with --resume runs/base/checkpoint-20 using an actual matching checkpoint. Only resume your own trusted run.

## 4. Scaling plan

| Stage | First run | Move forward after |
| --- | --- | --- |
| Phone or CPU | Test the original notes with Node. Run the tiny Python smoke test on a compatible machine. | Labels, finite gradients and restored predictions check out. |
| One GPU | Use --preset small with a representative, licensed dataset. Begin with --micro 1 --context 256 --accum 8 and a short run. | Peak memory, held-out loss, tokens per second and recovery are measured after warm-up. |
| Replicated GPUs | Use local torchrun and unique samples per replica. Keep the global token budget fixed when comparing. | Check actual sample IDs, padding and data-parallel efficiency. Tiny corpora may repeat samples under a distributed sampler. |
| Multi-node | Validate the topology in a short scheduled allocation. Move to a dedicated streaming data and distributed checkpoint stack for large runs. | Demonstrate recovery, budget controls, acceptable communication overhead and held-out quality before scaling. |

Example of a two-GPU Linux launch using the same local script and authorised file. Run this only on infrastructure you intend to use. It does not provision compute.

```sh
torchrun --standalone --nproc-per-node=2 transformer.py scratch --data ../private/passages.jsonl --rights-confirmed --preset small --context 256 --micro 1 --accum 4 --steps 50 --out runs/two-gpu
```

For multiple nodes, use the scheduler's supported torchrun rendezvous setup and a shared, consistent filesystem. Reserve one process per GPU. This pilot loads its data in memory and evaluates the entire validation set per rank. It is for bounded experiments. It does not implement tensor parallelism, large-corpus streaming or distributed state sharding.

### Scaling decisions

- Compute global tokens per update from data replicas × sequences per replica × sequence length × accumulation. Count real supervised tokens when padding or masking is present. For 2 replicas × 1 sequence × 256 positions × 4 accumulated steps the upper bound is 2,048 positions per update. One GPU with accumulation 8 has the same nominal batch.
- Budget time using observed global training tokens per second. For dense models, 6 × parameters × training tokens estimates training FLOPs. Model state with mixed-precision Adam can be roughly 16 bytes per parameter before sharding. Account separately for activations, workspace, allocator and communication buffers.
- The Python presets use widths 64, 256 and 768 with 2, 6 and 12 layers. These are separate from the illustrative configurations in the phone planner. Use the actual parameter count printed by the script. Add data before capacity. A handful of passages cannot support a general-purpose model trained from scratch.
- If a replica does not fit, measure whether activations or persistent state dominate. Reduce microbatch size or recompute activations for the former. Consider [FSDP2](https://docs.pytorch.org/tutorials/intermediate/FSDP_tutorial.html) for the latter. For larger jobs, evaluate [tensor and pipeline parallelism](https://docs.nvidia.com/megatron-core/developer-guide/latest/user-guide/parallelism-guide.html). Keep high-traffic groups on fast links.
- Record wall time, actual tokens, peak memory, energy or cost if available, data hashes and failures. Keep a validation schedule and a final untouched test. Report uncertainty across source groups and seeds. Stop a run on non-finite loss, rights uncertainty, persistent validation regression or an exceeded budget.

## 5. Research exercises for the other three paths

Run these experiments locally. All events and traces are fictional. The scripts do not interact with external targets.

| Command | What to investigate |
| --- | --- |
| `python research.py assessment` | Compare policy decisions on paired synthetic cases. Repeat after appending ten copies of a group. Explain why a group-weighted estimate differs from an example-weighted one. |
| `python research.py systems` | Install `cryptography` in the isolated environment first. Verify the network-byte-order layout, successful AEAD library round trip and refusal of a mismatched context using a fresh test-only key. Repeat on another supported platform and compare the public header bytes. |
| `python research.py serving` | Change block sizes and length distributions. Quantify internal fragmentation and SLO-compliant goodput. Data are simulated, so no throughput result describes actual hardware. |

Record a hypothesis, a controlled change, the measured difference, an alternative explanation and the limitations of your evidence. Keep these demonstrations separate from production systems and real credentials.

## 6. Further reading

[Attention](https://arxiv.org/abs/1706.03762) · [Compute-optimal training](https://arxiv.org/abs/2203.15556) · [LoRA](https://arxiv.org/abs/2106.09685) · [QLoRA](https://arxiv.org/abs/2305.14314) · [Hugging Face quantisation](https://huggingface.co/docs/peft/main/en/developer_guides/quantization) · [Trainer](https://huggingface.co/docs/transformers/v4.55.4/en/main_classes/trainer)

Original code and original study notes are released under the MIT licence. The licence does not extend to linked readings, external weights or private inputs.
