# SkillLoop

An installable, phone-first learning app with original short lessons, questions, self-assessment and runnable Python challenges. Inspired by the workout format of Enki. This independent project includes no Enki screenshots, source code or copied lesson text.

![SkillLoop illustration](dist/assets/chip.webp)

## Build a GPT from scratch

Open **Build a GPT from scratch** from the skill picker or append `#build-gpt` to the app URL. Its six sections include 30 workouts, 30 coding exercises and six projects. **Model workshop** (`#gpt-lab`) takes you from original training requests to a downloadable model, a bounded tool harness and a 12-case evaluation.

[Read the project guide](dist/BUILDER.md) · [Download the complete workshop](dist/SkillLoop-Builder.zip)

The chapter uses GPT-6.3 Astra’s [public system card](https://deploymentsafety.openai.com/gpt-6-3-astra/safety-overview) as a reference. Its working examples are small independent models for arithmetic tool routing. The phone engine starts from random weights and runs pre-training, supervised adaptation and a reward update over four commands. An optional Python route trains a multi-head decoder and runs a separate harness. Explore failures by comparing greedy decoding with complete-command ranking, by disabling the calculator or by replaying an unsupported operation. Save private checkpoints and corpora before leaving the tab.

To train and run the local Node version from the repository root, use Node 22 or newer and a fresh run directory.

```sh
node dist/builder-cli.mjs train workshop-run
node dist/builder-cli.mjs ask workshop-run/final.json "multiply 9 by 6"
node dist/builder-cli.mjs evaluate workshop-run/final.json
```

## From a blank file

Open **From a blank file** in any GPT section or append `#build-check` to the app URL. Each of the 30 workouts now adds a runnable worked example, a failure diagnosis and a project extension. Inspect two independent agent builds, replay errors with synthetic inventory, adjust tool permissions and check your own local evaluation report.

[Challenge guide](dist/PRACTICUM.md) · [Project ZIP](dist/SkillLoop-Practicum.zip) · [Step-by-step PyTorch guide](dist/BUILD_STEPS.md)

Two agents trained new CPU decoders and implemented separate harnesses from empty files. They passed 88/90 and 90/90 frozen trials respectively, then each passed 7/9 additional probes. The original and revised lesson packets, frozen grader, both submissions and a separate confirmation experiment are included. Both agents brought prior experience. Wording overlaps and repeated catalog snapshots limit what can be inferred from these results. The test covers a small routing task. It cannot measure frontier-model capability.

## Study

Choose a skill, select a section, then tap the lightning bolt. A read step finishes when you tap Next. For a quiz, check your answer and retry if needed. Written responses have a reference answer and require self-assessment. Python exercises run in your browser and show per-case results. Skipping leaves the step incomplete. Start the workout again to return to unfinished steps.

The 12 skills contain 44 sections, 369 workouts and 2,561 steps. Each workout moves through six stages.

1. Learn the idea and the problem it solves.
2. Answer a prediction or reasoning question and read the explanation.
3. Work through a concrete example and predict a second result.
4. Write a function in the phone editor. Run the tests and inspect any failing cases.
5. Change a JSON input, run the reference trace and compare your own code. Investigate a design trade-off.
6. State a hypothesis, choose a baseline and metric, document observations and propose a follow-up experiment. Assess your own work against three criteria.

Each section has a worked case study and a project in its last workout. Open **Six stages per workout** to see the project brief. The path includes 31 checkpoints. Research and projects are self-reviewed. They do not receive an automated correctness score. **Saved → Research log** lets you reopen investigations and download a Markdown journal. The JSON progress backup also includes this work.

All 2,531 steps from version 1.3 retain their identifiers, including the 861 original cards. The 30 new diagnostics are additional steps in the GPT workouts. Previously completed steps, bookmarks and notes carry over. A previously finished workout can show additional steps remaining.

### Notebook workshops

Every coding task offers a starter Jupyter notebook. A worked copy becomes available after an attempt in the workout. Standard Python labs run in the browser. Open downloaded notebooks in Jupyter or Colab for package-specific exercises. Use a fresh Python 3.12 kernel and run cells in order. Inspect dependencies before running installation cells. The supplied examples use synthetic inputs and require no model credentials.

There are 28 LangChain, 16 LangGraph, 50 FastAPI, 36 NumPy, 25 pandas, 18 Matplotlib and 196 standard Python notebooks. LangChain examples use [RunnableLambda](https://reference.langchain.com/python/langchain-core/runnables/base/RunnableLambda) and batch composition. [LangGraph](https://docs.langchain.com/oss/python/langgraph/graph-api) exercises use typed state, a reducer and separate success and review routes. [FastAPI](https://fastapi.tiangolo.com/tutorial/testing/) examples test a request envelope in memory. Each includes an extension for the learner to implement. The examples illustrate particular mechanisms and are not production services.

| Skill | Sections | Workouts |
| --- | --- | ---: |
| AI Engineering | LLM Fundamentals, Retrieval-Augmented Generation, Agents and Multi-Agent Systems, Evals, AI Security, LLMOps | 33 |
| Build a GPT from scratch | Collect a corpus, build the decoder, train at scale, teach instructions, build the harness, evaluate and release | 30 |
| Pre-training | Basics, training pipeline, scaling, Vedabase project | 23 |
| Fine-tuning | Full SFT, LoRA, QLoRA, adaptation research | 20 |
| AI Security & Offensive Cybersecurity | AI trust boundaries, scoped adversarial assessment, security research | 15 |
| Low-Level Systems & Cryptography Engineering | Memory and concurrency, library integration, systems verification | 15 |
| Proprietary AI / LLM Infrastructure | Inference internals, private service operations, benchmarking | 15 |
| Computer Science | Data Structures and Algorithms, Networking | 16 |
| Generative AI | Intro to ML, LLMs, ChatGPT | 21 |
| Python | Core, Functional Programming, Interview Exercises, NumPy, Pandas, Matplotlib | 153 |
| Security | Application Security | 12 |
| AI for Devs | AI-Assisted Coding, Debugging and Incident Response, Team and Technical Communication | 16 |

Practice offers mixed questions, mistakes, interval-based review and direct access to the Python labs. Each checkpoint needs at least 80% correct in one attempt, rounded up. You can retry or use a checkpoint to test out of the prerequisites. Practice and checkpoint scores do not automatically complete the course path.

## Train a tiny Transformer

Open the app’s **Lab** tab or add `#lab` to its URL. Train a causal decoder from scratch on original study notes, then compare full supervised fine-tuning, LoRA and an educational NF4 QLoRA implementation. Inspect real train and validation losses, change adapter rank, predict a first token and export a checkpoint. The scale planner estimates batch sizes, compute time and memory. The field guide links to the five new learning paths.

[Download the standalone training project](dist/SkillLoop-Training.zip) or [read the project guide](dist/training/README.md). To run on a laptop without ML dependencies, enter `dist/training` and run `node run.mjs notes.jsonl run-01 80 4`. The optional PyTorch script supports local Llama-format models. Its corpus and label paths were checked. The hardware-dependent training routes need separate validation on a compatible machine. The three small research exercises use synthetic data or ephemeral test keys.

The sample links to Vedabase readings. It contains original study notes with independent authorship. No book passages are distributed. Use only independently authorised inputs. See the [BBT permissions policy](https://bbt.info/information/permissions/). Imported corpora and live model state remain in tab memory until reload. Back up a model separately from your learning progress and keep the export private.

## Run locally

The complete source archive includes the browser runtime. If a source checkout omits the five large Pyodide runtime files, run `node setup-runtime.mjs` once with Node 22+ and npm. This downloads the pinned package and verifies its integrity.

Serve the dist folder over HTTP on localhost. For example, from this directory run

```sh
python3 -m http.server 8080 --directory dist --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8080/). The app uses native ES modules, so opening index.html as a file is unsupported. For phone installation deploy the contents of dist to an HTTPS static host that serves JS, WebAssembly and web manifests with their correct media types. Paths work in subdirectories. A local browser on another device connecting over plain HTTP cannot install the service worker.

Open the app once while online. Use Install app to check offline availability. In Chrome on Android use Add to Home screen and Install. In Safari on iPhone use Share and Add to Home Screen. Offline storage is browser-managed. Links to external references and any host login require connectivity.

## Data and limitations

Progress, notes, bookmarks and code drafts stay in local storage for the current browser origin. Use Settings to export a JSON backup and import it on another device. Treat the backup as private. Importing replaces the current local state after confirmation. No analytics, app account or external AI service is required. Your hosting provider may require sign-in.

The programming runner uses Pyodide in a disposable worker. An execution deadline stops ordinary infinite loops. It is designed for personal practice with trusted code and is not a hardened sandbox for untrusted submissions. Python can access browser worker APIs. Do not run unknown code or include secrets. Passing examples establishes only that those tests passed. NumPy, pandas and Matplotlib workouts combine output predictions, standard Python exercises exposing the underlying operations and downloadable notebooks using the real libraries.

## Verify and contribute

Run these commands from the repository root. Use Node 22+ and Python 3.12 with NumPy, pandas and Matplotlib available for the example suite.

```sh
python3 tests/bundle_training.py
python3 tests/bundle_builder.py
python3 tests/bundle_practicum.py
npm test
python3 tests/test_builder.py
python3 tests/test_training.py
python3 tests/check_examples.py
```

The Node checks verify causal masking, gradients, adapter freezing, checkpoint replay, planning arithmetic, content structure, quiz context, checkpoint order, saved state, local dates, review intervals and offline assets. The Python suite executes the same generated harness that runs in the browser. It checks 1,566 cases across 369 labs, verifies the starter code fails at least one case per lab and checks 79 library examples.

To reproduce the extended checks in a fresh Python environment, install the workshop dependencies and run the reference notebook suite. This executes the code cells, excluding the optional package installation commands, and compares all 369 reference traces with the expected first case.

```sh
python3 -m pip install numpy pandas matplotlib langchain-core==1.9.6 langgraph==1.3.6 fastapi==0.141.1 httpx==0.28.1
python3 tests/build_curriculum.py --check
python3 tests/check_notebooks.py
```

Edit reviewed exercise definitions in `tests/curriculum.txt`. A header contains section ID, orientation, study protocol and project. Each following row gives the exercise, fixtures, reference function body, explanation and research question. Rows starting with an asterisk reuse an existing lab. Definitions follow the original workout order. The generator executes repository-owned Python expressions, so review changes before running it. Run `npm run build:curriculum` to regenerate `dist/lesson-data.js`. Section cases live in `dist/fieldwork.js`. The six-stage assembly in `dist/mastery.js` runs after numeric IDs have been assigned.

Course modules live in `dist/courses/` and `dist/blueprint.js`. The catalogue in `dist/catalog.js` associates sections with further reading and generates stable identifiers from section keys and workout names. Preserve IDs and step order when updating existing content, or add a migration in `dist/progress.js`. For a new concept, include a worked example, a check with plausible alternatives, a rationale and an appropriate primary reference. Add regression cases for boundary conditions. Increment VERSION in `dist/sw.js` when changing cached files and add new assets to the offline list.

## Licence

Original source and lesson content are under the [MIT License](LICENSE). Bundled third-party components retain their licences. See [notices](dist/notices.txt). The decorative chip image was generated for this project.
