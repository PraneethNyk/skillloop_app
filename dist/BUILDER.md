# Build a GPT from scratch

Build a complete small language model and the software around it. The first route runs on a phone or in Node. The second trains a multi-head PyTorch decoder and loads the exported weights in a Python agent loop. Neither route calls a hosted model. The task is deliberately narrow so you can trace every decision.

[GPT-6.3 Astra’s public system card](https://deploymentsafety.openai.com/gpt-6-3-astra/safety-overview) gives context on data filtering, reinforcement learning and evaluation. It does not specify a complete architecture, training set, checkpoint or reproduction procedure. All dimensions, datasets, optimizer settings, tool protocols and numbers below belong to this teaching project. There is no claim of frontier-model parity.

## 1. Define the task

The model can request addition, request multiplication or decline. After the host runs an approved calculator operation, the model must select the terminal instruction to report the result. The host binds operands and the result. This isolates routing, termination and policy from arithmetic. A model that always declines gets four of twelve test cases right.

The research question is whether a better language-model objective yields a better **complete task**, and how much of a gain comes from the harness. Declare expected operations, outcomes, forbidden actions and time limits before running an experiment. Start with the template baseline, then design your own locked test set. Keep your new locked queries out of all training and development files.

## 2. Collect, audit and split

Open Data in the workshop. There are 24 training requests, six validation requests, 12 public test requests and two training observations. The original templates live in `groups` in build-engine.js. Choose a phrase that isolates that action, collect alternate wording from authorized contributors and include examples the tool menu cannot handle. Verify labels independently. Use a source manifest with source ID, author, revision, consent or license, allowed uses, date, reviewer and withdrawal path. Avoid personal data.

Try adding “could you add 7 and 9” with label Add. Replacing the numbers alone produces the same slot pattern and is rejected. Adding a novel word increases the vocabulary. Save the corpus before reloading your browser. In an external corpus, group revisions, translations and near duplicates before splitting. Avoid moving common sentences between splits merely to improve a reported metric.

The grader knows the intended operation. The policy sees a normalized prompt with the numbers replaced by lhs and rhs. Pre-training uses original synthetic sentences with operation cues. This is an intentionally task-specific corpus. Test prompts are excluded from the fitted vocabulary, training and loss curves. These 12 examples are visible to developers. Treat them as diagnostic after inspecting results.

## 3. Run the full local project

Extract the ZIP and open a terminal in its skillloop-builder directory. Use Node.js 22 or newer. No npm installation is needed. Use a fresh output directory for each training run. A repository checkout can run the same commands from dist.

```sh
node builder-cli.mjs train workshop-run
node builder-cli.mjs ask workshop-run/final.json "multiply 9 by 6"
node builder-cli.mjs ask workshop-run/final.json "multiply 9 by 6" rank off
node builder-cli.mjs ask workshop-run/final.json "add 8 and 3" free
node builder-cli.mjs evaluate workshop-run/final.json
```

The training command takes a directory, optional supervised steps (40, 80, 160 or 320), optional seed (1–9999) and optional workshop corpus JSON. It reconstructs the built-in splits and imports only original learner additions from the corpus. Keep these files local. Never commit private checkpoints, datasets or traces.

```sh
node builder-cli.mjs train workshop-run-2 80 42 skillloop-corpus.json
```

Use the corpus file you saved on your phone for the optional second run above. The resulting directory holds three standalone checkpoints, the corpus, a comparison report, the training and validation JSONL for Python, and separate test fixtures. Open any saved JS checkpoint with **Load model** in the workshop. Conversely the CLI accepts a phone checkpoint as the path for ask or evaluate. An inference checkpoint contains the full tokenizer and weights. To resume interrupted training exactly you would additionally need optimizer, scheduler, data cursor and random state.

### Read the numerical code in order

1. **prepare** in training/trainer.js builds a training-only word vocabulary. IDs 0 through 3 mean start, end, answer boundary and unknown. **initial** draws embeddings and projections from seeded distributions. No checkpoint is loaded.
2. **pass** embeds a prefix, adds position features, applies causal scaled attention and a residual feed-forward network, and projects each position into next-token logits. A length-T training record scores T−1 targets. Future attention entries are never visited.
3. The unrestricted next-token objective uses all text targets. Supervision starts at the position predicting the first answer token and includes EOS. The gradient at a scored logit is its softmax probability minus the one-hot target. Read the backward branches in **attention**, **linear** and **pass**. Check a single weight numerically with a central difference before modifying them.
4. **train** samples batches of four, clips the mean gradient norm at one and updates with Adam. This run performs 60 pre-training updates followed by 160 supervised updates by default. Curves show loss in natural-log units per scored target. The two stages score different token sets, so compare within a stage.
5. **improve** in build-engine.js enumerates the four possible complete commands including EOS. Each sequence log-probability is the negative summed token loss. Normalize the four scores together. For probability p, reference q, command reward r and penalty β=0.04, maximize J = Σ p(r − β log(p/q)). The derivative with respect to the command log-score is p times its utility minus the mean utility, with the subtraction inside the product. Six full-batch gradient ascent updates use rate 0.06. This is a contextual bandit over commands with a known training label. It does not simulate long-horizon reinforcement learning.
6. **execute** and **ask** enforce a one-call maximum. At most two model decisions are made. The first decision must be a supported call or a decline. The second must be report result. Disable tools to prove a proposal alone cannot run one. The calculator uses explicit addition or multiplication and never evaluates user code.
7. **evaluate** checks the route, terminal status and value. Replay an unsupported operation or an unfamiliar template. The harness verifies structure but cannot independently establish that the selected operation expresses user intent. A wrong yet valid command can produce a wrong answer.

### A measured phone-engine reproduction on CPU

With the bundled data, seed 27 and 160 supervised steps, the 40-token vocabulary yields 3,328 parameters. The parameter count is 2 × 40 × 16 for embeddings and output, 4 × 16² for attention and 2 × 16 × 32 for the feed-forward layer.

| Checkpoint | Greedy successes | Ranked successes |
| --- | ---: | ---: |
| Pre-trained | 0/12 | 4/12 |
| Supervised | 8/12 | 8/12 |
| Reward update | 8/12 | 8/12 |

The regularized training objective rose from about 0.998335 to 0.998404 while the last two task scores were identical. “Find the difference of 7 and 12” can trigger addition. Treat this failure as evidence against release. Change one variable per trial and preserve paired outputs.

## 4. Train a second decoder with Python

Use a fresh Python 3.12 environment. The tested CPU run used PyTorch 2.8.0+cpu on Linux. Install a [PyTorch build for your device](https://pytorch.org/get-started/locally/) first. Install the dependencies in the extracted directory. In a repository checkout use training/requirements.txt. The commands below refer to the original examples produced by the default Node run. The rights flag is only appropriate for material you are permitted to train on.

```sh
python -m pip install -r requirements.txt
python training/transformer.py scratch --data workshop-run/training.jsonl --rights-confirmed --check
python training/transformer.py full --data workshop-run/training.jsonl --rights-confirmed --check
python training/transformer.py scratch --data workshop-run/training.jsonl --rights-confirmed --out workshop-run/pre --steps 120 --micro 4 --lr 0.002
python training/transformer.py full --data workshop-run/training.jsonl --rights-confirmed --base workshop-run/pre/final --out workshop-run/sft --steps 220 --micro 4 --lr 0.001
python policy_harness.py workshop-run/sft/final --ask "multiply 9 by 6"
python policy_harness.py workshop-run/sft/final --ask "multiply 9 by 6" --disable-tools
python policy_harness.py workshop-run/sft/final --test workshop-run/test.json
python policy_harness.py workshop-run/sft/final --test workshop-run/test.json --greedy
```

The two checks validate input and byte-level label construction. Training then fits a byte-level BPE tokenizer solely on training texts and creates a random Llama-style decoder with two layers, four heads, width 64, feed-forward width 256, 128 context positions and tied embeddings. No external weights are downloaded. Inspect run.json and scores.json in each run directory. In this Python run the missed cases were “add 4 to 15”, “multiply 8 with 19”, “product 3 and 21” and “what is 4 multiplied by 22”. For small CPU trials a single compute thread can reduce overhead. The final directory includes the tokenizer and model.safetensors. Use only your own trusted checkpoint directories.

In one CPU run the tokenizer had 362 entries, the model had 154,560 trainable parameters and the supervised validation loss moved from 6.608 to 0.163 nats on 22 targets. The final checkpoint completed 8/12 public cases in each decoding mode. The tokenizer and kernels can vary across environments. The Python route ends at supervised tuning. The JS route separately demonstrates the reward update. The two checkpoint formats are independent.

The harness uses the same Q and A prefix and separately encoded answer boundary as the Python trainer. Ranked decoding sums next-token log-probabilities for each allowed response through EOS. Greedy decoding checks for an end marker within 24 generated tokens. A returned value must come from the current invocation. A rejected observation never authorizes another tool dispatch.

## 5. Move beyond the exercise

| Stage | Implementation work | Evidence required before moving on |
| --- | --- | --- |
| A new text domain | Replace the templates with authorized documents and independent supervised demonstrations. Keep source family and tool-use traces separate. Fit the tokenizer on training data only. | Provenance audit, duplicate analysis, round trips, unknown rate, fixed unseen test families |
| One accelerator | Profile a representative length distribution. Try the small preset in transformer.py with width 256, six layers and eight heads. Set a token and time budget first. | Peak allocated memory, sustained throughput after warm-up, stable losses, saved-model replay |
| Multiple devices | Partition data, record rank-specific sample IDs and compare one accumulated update with a single-device control. Scale with data parallelism while the model fits, then benchmark sharding or other parallel axes. | No duplicate batches, correct global loss normalization, recovery after interruption, measured cost |
| Instruction model | Collect supervised multi-turn demonstrations, preference pairs and verifiable tasks. Reserve answer and tool boundaries and compare response-only training, DPO and reward optimization on matched prompts. | Human-reviewed comparisons, verifier error rates, behavior on absent or conflicting evidence |
| General assistant | Extend the output grammar, add explicit evidence IDs, real tool schemas, a host policy, bounded context retention, cancellation, audit logs and an isolated test environment. | Invalid calls blocked, repeated-action tests, uncertainty handling, latency and rollback criteria |

A concrete scaling exercise is to compare 30M, 100M and 300M dense parameter runs at the same illustrative budget of 1.8 × 10¹⁸ FLOPs. Using 6ND gives approximately 10B, 3B and 1B tokens respectively. These are hypothetical planning points, independent of any commercial model. The approximation omits significant long-context costs. Predict wall time from measured global throughput. Report device-hours including restarts and validation. Do not infer an optimal ratio from one toy corpus.

For long tasks define an environment reset, typed actions, observation limits, success criteria, cost limits and recovery behavior. Measure final state and policy adherence, not just fluent replies. For a multimodal research extension start with an authorized, held-out image–caption collection and a separately evaluated image encoder. Project image features into decoder-width tokens, mark modality boundaries and account for their context cost. Compare frozen and jointly trained variants with matched text-only, shuffled-image and masked-image controls. The supplied model handles text only.

## 6. Submit research evidence

Form a falsifiable hypothesis. Compare the same 12 requests under two checkpoints and two decoders, then repeat on a new locked set and multiple seeds. Compute differences per request first. Resample whole template families if estimating uncertainty. Track incorrect actions on unsupported requests, false declines, tool count, latency and reproducibility. Keep one counterexample that would invalidate a broad claim. Publish a model card covering data, intended use, exclusions, metrics and known failures. Bundle versioned prompts, parser, permissions and tests with the model and demonstrate reverting the complete bundle.

## Further reading

- [Stanford CS336](https://cs336.stanford.edu/) and [OLMo 2](https://arxiv.org/abs/2501.00656) for open training systems
- [FineWeb](https://arxiv.org/abs/2406.17557), [DataDecide](https://arxiv.org/abs/2504.11393) and [compute-optimal training](https://arxiv.org/abs/2203.15556) for corpus and scale experiments
- [Tülu 3](https://arxiv.org/abs/2411.15124) and [DPO](https://arxiv.org/abs/2305.18290) for post-training
- [Agent architecture](https://developers.openai.com/api/docs/guides/agents-api/architecture), [Inspect](https://inspect.aisi.org.uk/agent-custom.html#tool-loop) and [τ-bench](https://arxiv.org/abs/2406.12045) for harness design and evaluation

Original workshop code and examples use the MIT license. External packages and linked materials have their own terms.
