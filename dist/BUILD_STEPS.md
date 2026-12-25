# From text to an acting model

Use this after the 30 workouts. You need Python 3.12, PyTorch and basic algebra. Know how to call a function, index a list and read a tensor shape. The phone runs the small Python examples. Run the full training project on a computer. No key, GPU, paid service or copyrighted book is required.

## 1. Specify a capability you can measure

For a travel assistant write three examples on paper. “When is the train?” asks for a timetable, “fare to Pune” asks for a calculation, “cancel my ticket” is unsupported. Write separate columns for the proposed command, permitted sequence of actions and final result. Now change the timetable while keeping the question fixed. The learned intent should stay the same. The returned time must change. Keep the expected action and live data outside the training prompt. Make the host responsible for values, tool arguments and authorization.

Create a manifest before any model. Record the origin, permitted use, format version, document ID, family, split and token count. Start with your own templates. Group near-duplicates before cutting windows. Reserve entire families for development and separate families for a final test. A new city pasted into a familiar sentence is a slot test, not a new intent family. Learn vocabulary only from training. Reserve IDs for padding, start, reply, end and unknown. Test punctuation and unseen words. Preserve intent words. Normalize replaceable slots such as cities and numbers to typed placeholders for routing and keep the originals in the host. Test that replacing only the city does not change the route.

Train with contrasts. If every valid calculation has a number and no unsupported request does, the model can learn to treat any number as authorization. Generate matched positive and negative examples with the same slot pattern. Include negatives that contain tempting positive words, short imperatives, reordered words and optional polite filler. Split by underlying family. Track confusion by action, including how often a declined request triggers a tool. Only tune thresholds on development data. A high score margin can coexist with a systematic mistake.

## 2. Instrument the first gradient

Run `python bridge.py` in the project folder. The deliberately tiny model sees six travel transcripts. This checks the computation and memorization path on CPU. Both training stages reuse these transcripts for clarity. In your project use a separate next-token corpus first, then curated instruction and response pairs. The supplied example uses a single attention head, learned positions, pre-layer normalization, dense feed-forward layers and default float32.

Trace one row. For tokens [start, next, train, reply, time, end, pad], the inputs are the first six tokens. The targets are [next, train, reply, time, end, pad]. Next-token training keeps everything except pad. Assistant training uses [ignore, ignore, ignore, time, end, ignore]. The index of reply in the input predicts time. Including reply itself in the targets changes the objective. Shifting twice loses the first answer. Assert the number of supervised tokens is exactly the number of answer tokens plus one end marker per example.

A batch of B rows and T positions becomes B × T × D after summing position and token embeddings. A linear layer maps D to 3D. Split the last axis into query, key and value. For each row of the resulting T × T score matrix, divide by the square root of the head width, hide future and padded keys, and apply softmax over keys. A start token makes the first key valid even on short rows. Right-pad only. If every key is masked, a row of negative infinity yields an undefined softmax. Weighted values re-enter the residual stream. The output projection supplies one logit per vocabulary token. No softmax is needed before cross-entropy.

For one target, loss equals log(sum(exp(logits))) minus the target logit. Differentiating gives probability minus one-hot target. Backpropagation accumulates those gradients on shared parameters. Zero old gradients, run the forward computation, check finite loss, call backward, record the gradient norm before clipping and step AdamW. The bridge uses full batches and a new optimizer for fine-tuning while keeping model parameters. With variable-size microbatches normalize by the total valid token count. A mean of means overweights short rows. Verify prefix invariance, a one-batch overfit and a restored-logit test before scaling.

## 3. Connect decoding to a controller

Score each complete candidate command including its end token by teacher forcing. If a prefix has length p and command length m including end, run the model on prefix plus command without its last token. Slice logits at positions p−1 through p+m−2. Apply log_softmax on the vocabulary axis, gather the m candidate IDs and sum. Compare totals on commands of similar length. A softmax over just three totals is conditional on those three choices. It cannot tell you that the user intended an unlisted action. Include decline as a candidate. Probe prompt truncation, an unknown verb and negation before relying on constrained decoding.

Turn the selected command into a fixed plan from a host-owned registry. Parse slots from the original question, not a normalized training string. Require an unambiguous match, correct argument types, limits and a route compatible with the slots. A missing argument must never silently become a different action. A denied capability and an unsupported request have distinct terminal statuses. Check the entire plan against grants and remaining budget before executing anything. Only trusted functions can provide observations. Count actual dispatches, store results by operation ID and derive the returned value from those receipts. Handle zero explicitly. A numerical result of zero is different from an absent result.

Test the host independently by injecting a known proposal. Test the policy independently by comparing predicted and oracle commands. Then test both together. On a failure record the normalized input, command scores, proposal, extracted slots, permission decision, dispatch trace and final tuple. Find the first difference. Changing the prompt cannot fix a host that executes an unauthorized call.

## 4. Restore, evaluate and extend

Save the trained state dictionary, ordered vocabulary, model dimensions and preprocessing version. For training resumption also save optimizer, schedule, random states, step and data cursor. Load only your own trusted checkpoints. Instantiate an identical model before loading its state. Use evaluation mode and disabled gradients. Compare logits with a numerical tolerance and actions exactly. Reload again in a fresh process with no training globals. Change the underlying tool data midway and test again.

Before the blind test, freeze release criteria. Include exact status, ordered tools, value, no side effects on denied requests, and zero unexpected calls on unsupported tasks. Report counts per intent. Keep the first score even if it is poor. After inspecting test failures use a fresh independent set for claims about improvement. Repeated snapshots of one question are paired observations.

To progress beyond the pilot, build a control and one treatment. Remove slot normalization while holding splits, optimizer updates and seeds fixed. Then vary one of model width, data mixture or negative sampling. Report held-out token loss and per-family task outcomes across several seeds. Compare equal training tokens and also estimate compute. For a dense Transformer, 6 × parameter count × training tokens is a rough training FLOP estimate, with important omissions such as long-context attention and communication. Benchmark measured tokens per second and peak memory before committing to larger runs.

For longer tasks, persist pending work and receipts, enforce independent token, time and call limits, and restart at every boundary. A useful research extension is to replace a text-only timetable with an original labeled diagram, train a small image encoder and projection to the decoder width, and hold out whole diagram layouts. Compare text-only, image-only, paired and mismatched inputs at fixed splits. Another is to collect two actions per prompt and fit a preference objective against a frozen reference. Test the reward for shortcuts before optimization. These are further experiments. The shipped pilot is text-only. A compact training exercise cannot establish the capabilities or private design of a frontier model.

## Reading

- [Stanford CS336](https://cs336.stanford.edu/) covers implementation, systems, scaling and alignment.
- [OLMo 2](https://arxiv.org/abs/2501.00656) and [Tülu 3](https://arxiv.org/abs/2411.15124) document open training and post-training decisions.
- [τ-bench](https://arxiv.org/abs/2406.12045) motivates evaluating outcomes across repeated tool interactions.
- [Astra safety overview](https://deploymentsafety.openai.com/gpt-6-3-astra/safety-overview) describes the scope of public disclosures. Treat the designs here as independent educational choices.
