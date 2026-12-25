# SkillLoop · From a blank file

Can you train a small language model, connect it to live values and prove what the host actually did? This CPU exercise takes you through a travel example, a new inventory domain, and a release decision. It uses original synthetic text and randomly initialized models. The two agents below had programming experience. The exercise measures bounded task execution. It gives no evidence of matching GPT-6.3 Astra or of readiness to handle real accounts.

## Start here

Download and extract [SkillLoop-Practicum.zip](./SkillLoop-Practicum.zip) on a computer. Run these commands from inside the extracted `skillloop-practicum` folder. Use Python 3.12 in a fresh virtual environment. On Windows, `py -3.12` can start the first command. Activate with `.venv\Scripts\Activate.ps1` in PowerShell or `source .venv/bin/activate` on macOS and Linux.

```sh
python -m venv .venv
```

After activation, install PyTorch once. Training uses the CPU. PyTorch itself is a large download. The exercise does not need an API key or network after installation.

```sh
python -m pip install torch==2.8.0
python bridge.py
python minibatches.py
```

Read `BUILD_STEPS.md` alongside the first script. Follow a token from the reply boundary to its gradient. The second script shuffles examples, pads only to the local maximum, trains with an explicit token denominator, checks candidate scoring against a slow loop, and reloads its own weights in a new process. It should print six successful memorization checks. Edit the reply offset by one and find which assertion catches the error. Restore it before continuing.

## Take the challenge

Read `assignment.md`. For a close replication of the agent test, study `revised/lessons.md` only and skip the extra scripts until after the first attempt. The exported text combines card views, so examples may repeat. The students saw teaching questions with feedback, starter code and examples. The inventory solutions and grading cases were withheld.

1. Create `mine/student.py`. Define `train(path)`, `load(path)` and `answer(model, question, catalog, allowed, max_calls)`. Use a fresh seed, train from scratch, and hold out paraphrase families.
2. Make a statement of intent, accepted inputs and consequences. Log calls at dispatch. A quote needs price followed by multiplication. Check both permissions and the total budget before looking up the first value.
3. Write development tests with a zero value, changed prices and denied capabilities. Freeze your implementation before reading `assess.py`, `recorded-runs.json` or either reference submission.
4. Run `python run.py mine`. The program trains your code, starts a fresh Python process for evaluation and writes `mine/train.log`, `mine/blind.pt` and `mine/results.json`. Keep all three together. Never run someone else's unreviewed Python or load an untrusted checkpoint. The runner executes local code with your account's permissions.
5. In the app open **From a blank file → Build yours** and select `mine/results.json`. It stays in the tab. Compare expected and actual status, numeric value and ordered calls. The app recomputes these matches from the recorded replies. The independent Python grader additionally checks for catalog mutation.
6. Keep the original run. Put the next version of `student.py` in a new folder, then pass that folder to `run.py`. Once you read the errors, consider these examples development data.

## Reproduce the two agent builds

Use fresh folders from the ZIP. Each command creates files and intentionally refuses to replace previous output.

```sh
python run.py baseline
python run.py revised
python confirm.py
```

The submissions use four attention heads, a 48-wide residual stream, next-token pre-training, assistant-only fine-tuning, and learned command selection. Agent A chose a confidence cutoff. Agent B trained on synthetic clerk notes and 6,500 instruction pairs, including negatives with familiar topic words. It scores each complete command through its end token. Both separate the learned policy from live prices, stock and arithmetic. No pretrained weights are bundled. On the test CPU using PyTorch 2.8.0 the retraining runs used about 9.8 and 7.5 CPU seconds respectively, excluding interpreter startup. Expect variation across hardware.

| Recorded trials | A · original lessons | B · expanded lessons |
| --- | ---: | ---: |
| Stock | 22/24 | 24/24 |
| Price then multiply | 24/24 | 24/24 |
| Unsupported requests | 24/24 | 24/24 |
| Missing permissions or budget | 18/18 | 18/18 |
| Frozen total | 88/90 | 90/90 |
| Separate exploratory probes | 7/9 | 7/9 |

The brief and grader were fixed before review. Each learner worked in a separate folder without the other submission, project repository, internet, pretrained weights or evaluator. They had existing coding knowledge. A used prior PyTorch experience for optimization and serialization. B still used prior experience for parsing, minibatching and tensor indexing. The minibatch walkthrough, supplementary checks and confirmation layer were added after the evaluation. You can compare the exact lesson packets with the later material. `checksums.txt` records the contents.

The 90 trials are dependent. There are 36 non-blocked questions run at two catalog states, plus 18 permission and budget trials. Each submission's synthetic instruction generator happened to include two of the 36 question strings after item and quantity normalization. Removing each submission's overlapping pairs leaves A at 66/68 and B at 68/68, with other similarities in wording still possible. A declined “tell me the lilacs stock” twice. These independent runs cannot identify a causal effect of the course. Small changes in data, seed, optimizer and model implementation can all affect scores.

`recheck.py` is specific to the bundled implementations. It compares their function calls, list of dispatched tools and actual dictionary reads. It changes future tokens and checks preceding logits. It also runs nine extra tests selected during review. The separate learner assignments can share a weakness even when their scores differ.

## Debug the failures before claiming success

Both models looked up stock for “what is the price for fern” even though the quantity was missing. Agent A treated a negated stock check as a request. Agent B treated “move the rugs in stock” as a lookup. In B, an unfamiliar verb maps to UNK while “in stock” remains a strong positive feature. The host understands a stock command and accepts one item with no number. A syntactically valid action can still be wrong.

Run `confirm.py` after the revised build. It permits a separate trusted selection of an action, item and quantity. A mismatch or withheld confirmation causes no read. A second attempt with the same request ID is rejected. The script tests a changed selection, a price-only grant, exhausted budget, successful quote and replay rejection. This is an optional single-process demonstration. It requires a correct independent choice and cannot fix the trained policy. For a real service, store decisions durably, bind them to authenticated users and tasks, reconcile pending effects after crashes, and test concurrency.

## Extend the corpus without leaking the answer

Build a small table with a template, family, label and split. Use placeholders for item and quantity. Pair a supported action with a semantically distinct near miss. For example, a sentence asking what a journey costs and a sentence asking to cancel the same journey can share every slot. Add a third sentence missing a required argument. Use different verbs and wrappers for training and final tests. Do not let all negative examples be longer than all positives.

Start with eight author-written families per label. Reserve two for development and two for a blind test. With four remaining training families, five surface forms, ten destinations and three quantities you can generate 600 records for a label. If slot normalization collapses them to 20 rows, measure effective diversity on those 20 rows. Deduplicate and compare token sequences across splits before training. Keep raw examples for a separate parser test.

For a stronger experiment, hold the optimizer, prompt budget and splits fixed. Compare a baseline with one matched-negative treatment over at least three seeds. Record per-family misses, false actions, abstention rate and latency. Resample whole families together to preserve paired cases. Inspect the first divergence in token IDs, scores, proposed action, approval decision, tool result or final output. Keep an untouched final set. A single unexpected read is a reason to hold a deployment.

The larger project directions and source links are in `BUILD_STEPS.md`. To study a public, full training recipe, compare the data and post-training decisions documented by [OLMo 2](https://arxiv.org/abs/2501.00656) and [Tülu 3](https://arxiv.org/abs/2411.15124). For a different evaluation design, read [τ-bench](https://arxiv.org/abs/2406.12045).
