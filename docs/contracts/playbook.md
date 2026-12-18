# Implementation Playbook contract

Type: reference (contract). Owner: `factory/playbooks/` (plan.js, skeleton.js, validate.js, practice.js, build.js); commands `factory/cli/playbooks.js`; template `factory/runtime/themes/playbook/`; tests `factory/test/playbook.test.js`.

An Implementation Playbook output is one folder. Its authored content is data, its page is built by code, and nothing in it is specific to a product.

## 1. The output folder
```
<playbook>/
  playbook.html                       the offline deliverable (one page; the template, its runtime and the data)
  _internal/playbook/request.json     the plan: methodology pin and resolved scope
  _internal/playbook/playbook.json    the authored content (section 3)
  _internal/playbook/build.json       the last build's report
  practice/practice.html              with guided practice built as a folder package only (section 5)
```
`factory.js playbook skeleton <dir>` writes `playbook.json` from the plan and the methodology. `playbook check <dir>` validates it, and `playbook build <dir> [--package single|folder]` validates it and writes `playbook.html` (and, for a folder package, `practice/practice.html`). Both print the practice coverage for the author. The folder can live anywhere. Its workspace place, logical id and lifecycle come with the creation workflow.

## 2. request.json
```json
{ "schema_name": "playbook-request", "schema_version": "1",
  "id": "fieldflow-rollout", "methodology": "fieldflow-service-rollout@1.0",
  "scope": { "MOBILE": true, "ERP": false, "forms replace paper on site.": true },
  "practice": "guide-output:<context>/<guide>" }
```
- `methodology`: `<id>@<version>`. The installed methodology must have that version; a changed methodology is refused until the plan is updated.
- `scope`: one value for every condition of the methodology.
  - A named condition (METHODOLOGY-13) is decided by its name.
  - A condition in words is decided by its exact text.
  - A condition that names a task ("X-T12 applies") follows that task.
- A methodology may be loaded from another root with `"methodology_root"` (tests and fixtures only).
- `practice` (optional): the playbook's practice guide (section 5), as a logical id or a folder relative to request.json. Without it, no step may link practice.
- `package` (optional): `single` (default) or `folder`; `--package` on the build overrides it.

## 3. playbook.json (schema `playbook` v1)
```
{ schema_name, schema_version: "1", id, title, subtitle,
  methodology: { id, version, status, title },                       // copied from the methodology by the skeleton
  scenario: { organization: { name, kind, summary }, problem, goal, example_label,   // example_label: "Northgate example"
              cast: [ { id, name, role } ] },
  phases: [ { id, title, purpose, exit, applicable, condition, tasks: [task ids] } ],
  tasks: { "<task id>": task },
  deliverables: { "<deliverable id>": deliverable } }
```
**Methodology fields** (id, phase, title, kind, condition, applicable, inputs, deliverable ids, done) come from the methodology through the skeleton. They are checked against it and never edited by hand.

**task**
```
{ id, phase, title, kind: "mandatory"|"conditional"|"optional", applicable: true|false, condition,
  inputs: [ { deliverable, if_available } ], external: [ "<external input in words>" ], deliverables: [ ids ],
  when,            // required for optional and conditional tasks: when and why it is needed (one or two sentences)
  objective,       // one sentence: what the learner achieves
  where,           // where the work happens, for example "In the product: Administrator"
  people: [ cast ids ],
  scene: { person: cast id, text },                       // one story line
  steps: [ step ],                                        // 2 to 6 for an applicable task; none when not applicable
  done: [ "<observable condition>" ],                     // Done when, in the playbook's words
  sources: [ { title, ref|url } ] }
```
**step**
```
{ id: "<task id>.s<n>", title, kind: "guidance"|"product"|"technical", optional: false,
  instruction,                       // what to do: short paragraphs (inline **bold** and `code`)
  why,                               // why it matters
  actions: [ "<numbered action>" ],  // how: concrete actions, in order
  alternatives: [ { title, text } ], // configuration decisions and when to choose each
  verify,                            // how to confirm the result
  troubleshoot: [ { problem, fix } ],
  tip,
  practice }                         // optional: { guide, why, chapter } (section 5)
```
Only `id`, `title`, `kind` and `instruction` are required. The other fields appear when they help (PLAYBOOK-3).

**deliverable**: the task's outcome as typed blocks. Each element names the step that adds it, so every step's progressive outcome is derived and never written twice.
```
{ id, title, task, final: false,
  blocks: [
    { type: "fields", title, items: [ { label, value, step } ] },
    { type: "table",  title, columns: [..], rows: [ { cells: [..], step } ] },
    { type: "list",   title, items: [ { text, step } ] },
    { type: "text",   title, text, step } ] }
```
- The outcome after step *k* is every element whose step is *k* or earlier, and the elements of step *k* are highlighted.
- The outcome after the last step is the whole deliverable.
- Every step adds at least one element. A step that adds nothing is a warning.

## 4. The built page
`playbook.html` is self-contained and offline: no network requests, no tracking, no credentials.
- It embeds `window.PLAYBOOK` (the data above, without the internal fields), `window.PLAYBOOK_BRAND` (the methodology's ecosystem brand, or null) and the template `factory/runtime/themes/playbook/`.
- **Addressing:** `#task=<task id>` opens a task, `#step=<step id>` a step, `#step=<task id>.wrap` the task's wrap-up, and `#welcome` the opening page. An unknown id opens the welcome page.
- **Learner state:** `localStorage` key `peb-playbook:<playbook id>`, value `{ v: 1, complete: { <task id>: "YYYY-MM-DD" }, practice: { <guide id>: { at, num, total, seen, done, last } }, at: { task, step } }`. Unknown task and guide ids are ignored. The learner sets nothing but completion; practice is recorded by Practice Mode (section 5, PLAYBOOK-8).
- `window.PLAYBOOK_PRACTICE`: `null`, or `{ package, src, guides: { <guide id>: { title, minutes, steps, goal, outcome, chapters: [ { title, at } ], examples } } }` for the guides the steps link.
- **Settle signal for the browser check:** `PlaybookRuntime.settled`.

## 5. Guided practice
A playbook has at most one **practice guide**: an ordinary guide output built as a collection (`factory.js guide compose`, request `"mode": "collection"`), named by request.json `practice`. The collection build writes its index `_internal/compose/collection.json` (schema `guide-collection-index` v1): per guide its id, title, minutes, learner steps, chapters with the flow step id each starts at, and the example values its steps show. The guide page itself is unchanged by it.

**The link.** A step offers practice with `practice: { guide, why, chapter }`:
- `guide`: the id of a guide in the practice guide's index;
- `why`: one or two sentences, at most 45 words: what the learner rehearses and how it prepares this step;
- `chapter` (optional): the 1-based chapter to start at, when the step matches only a later part of the guide.

The check refuses a link to an unknown guide, a missing or long `why`, a chapter out of range, a link on a task that is not applicable, and a link without a practice guide in the plan. It warns about a link on a step that is not a product step, a guide in the practice guide that no step links, and a practice guide that no step uses. Which guide a step links is the author's judgment of relevance (PLAYBOOK-13).

**Coverage for the author.** `playbook check` and `playbook build` print, per applicable task, its practice links, the methodology's product touchpoints, and its product steps without practice. The learner never sees coverage (PLAYBOOK-5).

**The built page.**
- The build copies the practice guide's page and adds the practice bridge (`runtime/themes/playbook/practice-bridge.js`) before `</body>`. The guide output is never changed.
- `single`: the copy travels inside playbook.html, gzip and base64, in `<script type="application/octet-stream" id="pebpx">`. It is not parsed as script, and is decoded once when Practice Mode first opens; the page then opens from memory (a blob URL).
- `folder`: the copy is written to `practice/practice.html` beside playbook.html, which opens it in place. Both files travel together.
- Practice Mode opens `<practice page>#guide=<id>&step=<flow step id>` in one frame over the playbook: at the linked chapter's first learner step, or at the learner's saved place when resuming.

**The bridge** (guide → playbook, `postMessage`): `{ peb: "practice", type: "step", guide, k, kind, num, total, chapter, chapters, at, settled }` on every learner step. Playbook → guide: `{ peb: "practice", type: "go", guide, at }` moves the open guide to a flow step. It reads the guide page's read-only runtime handle (`GuideRuntime.active`), its flow step ids (`DemoPlayer.steps`) and `CHAPTERS`; it works whether the page is a file beside the playbook or opened from memory.

**Practice record.** The learner's place is kept per guide. A guide counts as practised (`done`, a date) when its completion page is reached after every chapter from the linked one was seen. Practising again keeps that date. Practice never completes a task or changes progress (PLAYBOOK-8, PLAYBOOK-15).

## 6. External sources in the plan
`request.json` may name `"external_sources": { "<deliverable id>": "<where it comes from>" }`. It covers an input of a required task whose producer is not part of this scope (PLAYBOOK-10). A plan without a producer, an "(if available)" marking or an external source for such an input is refused.
