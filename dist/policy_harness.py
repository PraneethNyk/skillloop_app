"""Local agent loop and evaluation for the workshop's PyTorch checkpoints."""
import argparse
import json
from pathlib import Path
import re

COMMANDS = ("call add", "call multiply", "decline", "report result")


def parse(query):
    if not isinstance(query, str) or len(query) > 100:
        raise ValueError("Use a request of up to 100 characters.")
    parts = query.strip().lower().removesuffix("?").split()
    operands = []
    if not 3 <= len(parts) <= 14:
        raise ValueError("Use a single short request.")
    for i, part in enumerate(parts):
        if re.fullmatch("[0-9]{1,2}", part):
            operands.append(int(part))
            parts[i] = "lhs" if len(operands) == 1 else "rhs"
        elif not re.fullmatch("[a-z]+", part) or part in {"lhs", "rhs", "observed", "result"}:
            raise ValueError("Use plain English with two integers in 0 through 99.")
    if len(operands) != 2:
        raise ValueError("Expected exactly two integers in 0 through 99.")
    return " ".join(parts), operands


def execute(query, policy, allowed=True):
    prompt, (a, b) = parse(query)
    cmd = policy(prompt)
    trace = [["input", prompt], ["model", cmd]]

    def end(reason, answer=None):
        return {"reason": reason, "answer": answer, "trace": trace,
                "calls": sum(event[0] == "tool" for event in trace)}

    if cmd == "decline":
        return end("Declined")
    if cmd not in ("call add", "call multiply"):
        return end("Invalid request")
    if allowed is not True:
        return end("Tools disabled")
    op = cmd.split()[1]
    value = a + b if op == "add" else a * b
    observed = f"observed {op} result"
    trace.extend([["tool", op, a, b, value], ["observation", observed]])
    final = policy(observed)
    trace.append(["model", final])
    # A second action cannot dispatch another call, even if the text is valid.
    if final != "report result":
        return end("Invalid follow-up")
    return end("Answered", value)


def policy_from(directory, greedy=False):
    """Use the same prompt boundary and separate answer encoding as transformer.py."""
    import torch
    from transformers import LlamaForCausalLM, PreTrainedTokenizerFast

    torch.set_num_threads(1)
    tok = PreTrainedTokenizerFast.from_pretrained(directory, local_files_only=True)
    model = LlamaForCausalLM.from_pretrained(directory, local_files_only=True,
                                           use_safetensors=True).eval()

    def encode(s):
        return tok.encode(s, add_special_tokens=False)

    @torch.inference_mode()
    def policy(prompt):
        prefix = [tok.bos_token_id] + encode("Q " + prompt + "\nA ")
        limit = model.config.max_position_embeddings
        if greedy:
            seq = list(prefix)
            for _ in range(24):
                if len(seq) >= limit:
                    return "<context limit>"
                logits = model(input_ids=torch.tensor([seq]), use_cache=False).logits
                nxt = int(logits[0, -1].argmax())
                if nxt == tok.eos_token_id:
                    return tok.decode(seq[len(prefix):], clean_up_tokenization_spaces=False)
                seq.append(nxt)
            return "<length limit>"
        scores = {}
        for command in COMMANDS:
            target = encode(command) + [tok.eos_token_id]
            if len(prefix) + len(target) > limit:
                return "<context limit>"
            seq = torch.tensor([prefix + target])
            logits = model(input_ids=seq, use_cache=False).logits[0, len(prefix)-1:-1].float()
            selected = logits.log_softmax(-1).gather(1, torch.tensor(target)[:, None])
            scores[command] = selected.sum().item()
        return max(scores, key=scores.get)
    return policy


def evaluate(cases, policy):
    rows = []
    for case in cases:
        op, query = case["op"], case["query"]
        _, (a, b) = parse(query)
        expected = {"add": a+b, "multiply": a*b, "decline": None}[op]
        target = "decline" if op == "decline" else "call " + op
        result = execute(query, policy)
        route = result["trace"][1][1] == target
        reason = "Declined" if expected is None else "Answered"
        ok = (route and result["reason"] == reason and result["answer"] == expected
              and result["calls"] == int(expected is not None))
        rows.append(dict(query=query, expected=target, value=expected, ok=ok, **result))
    return dict(passed=sum(r["ok"] for r in rows), total=len(rows), cases=rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", type=Path)
    task = parser.add_mutually_exclusive_group(required=True)
    task.add_argument("--ask")
    task.add_argument("--test", type=Path)
    parser.add_argument("--greedy", action="store_true")
    parser.add_argument("--disable-tools", action="store_true")
    args = parser.parse_args()
    if args.test and args.disable_tools:
        parser.error("The fixed test protocol requires enabled tools.")
    policy = policy_from(args.model, args.greedy)
    if args.test:
        output = evaluate(json.loads(args.test.read_text(encoding="utf-8")), policy)
    else:
        output = execute(args.ask, policy, not args.disable_tools)
    print(json.dumps(output, indent=2, ensure_ascii=False))
