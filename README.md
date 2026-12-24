# SkillLoop

An installable, phone-first learning app with original short lessons, questions, self-assessment and runnable Python challenges. Inspired by the workout format of Enki. This independent project includes no Enki screenshots, source code or copied lesson text.

![SkillLoop illustration](dist/assets/chip.webp)

## Study

Choose a skill, select a section, then tap the lightning bolt. A read step finishes when you tap Next. For a quiz, check your answer and retry if needed. Written responses have a reference answer and require self-assessment. Python exercises run in your browser and show per-case results. Skipping leaves the step incomplete. Start the workout again to return to unfinished steps.

The six skills contain 21 sections and 251 workouts. Course lengths vary. Most concepts have a short explanation, an example and two checks. Graders is an 11-step walkthrough in AI Engineering, under Evals.

| Skill | Sections | Workouts |
| --- | --- | ---: |
| AI Engineering | LLM Fundamentals, Retrieval-Augmented Generation, Agents and Multi-Agent Systems, Evals, AI Security, LLMOps | 33 |
| Computer Science | Data Structures and Algorithms, Networking | 16 |
| Generative AI | Intro to ML, LLMs, ChatGPT | 21 |
| Python | Core, Functional Programming, Interview Exercises, NumPy, Pandas, Matplotlib | 153 |
| Security | Application Security | 12 |
| AI for Devs | AI-Assisted Coding, Debugging and Incident Response, Team and Technical Communication | 16 |

Practice offers mixed questions, mistakes, interval-based review and direct access to the Python labs. Each checkpoint needs at least 80% correct in one attempt, rounded up. You can retry or use a checkpoint to test out of the prerequisites. Practice and checkpoint scores do not automatically complete the course path.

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

The programming runner uses Pyodide in a disposable worker. An execution deadline stops ordinary infinite loops. It is designed for personal practice with trusted code and is not a hardened sandbox for untrusted submissions. Python can access browser worker APIs. Do not run unknown code or include secrets. Passing examples establishes only that those tests passed. The NumPy, pandas and Matplotlib sets are output-prediction questions verified with the real packages during development. Those heavy packages are not loaded into the phone runner.

## Verify and contribute

Run these commands from the repository root. Use Node 22+ and Python 3.12 with NumPy, pandas and Matplotlib available for the example suite.

```sh
node --test tests/catalog.test.mjs
python3 tests/check_examples.py
```

The Node checks exercise content structure, quiz context, checkpoint order, saved state, local dates, review intervals and offline assets. The Python suite executes the same generated harness that runs in the browser. It checks 130 cases across 34 labs, verifies the starter code fails at least one case per lab and checks 79 library examples.

Course modules live in `dist/courses/`. The catalogue in `dist/catalog.js` associates sections with further reading and generates stable identifiers from section keys and workout names. Preserve IDs and step order when updating existing content, or add a migration in `dist/progress.js`. For a new concept, include a worked example, a check with plausible alternatives, a rationale and an appropriate primary reference. Add regression cases for boundary conditions. Increment VERSION in `dist/sw.js` when changing cached files and add new assets to the offline list.

## Licence

Original source and lesson content are under the [MIT License](LICENSE). Bundled third-party components retain their licences. See [notices](dist/notices.txt). The decorative chip image was generated for this project.
