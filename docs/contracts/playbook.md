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

## 3. playbook.json (schema `playbook` v2)
```
{ schema_name, schema_version: "2", id, title, subtitle,
  product,                                                           // optional: the product, in plain words, shown above the title
  methodology: { id, version, status, title },                       // copied from the methodology by the skeleton
  scenario: { organization: { name, kind, summary }, problem, goal, example_label,   // example_label: "Northgate example"
              cast: [ { id, name, role } ] },
  phases: [ { id, title, purpose, exit, applicable, condition, tasks: [task ids] } ],
  tasks: { "<task id>": task },
  deliverables: { "<deliverable id>": deliverable } }
```
**Methodology fields** (id, phase, kind, condition, applicable, inputs, deliverable ids) come from the methodology through the skeleton. They are checked against it and never edited by hand. The skeleton also fills `title` and `external`: the methodology's outside inputs one by one (its "Inputs" text split at semicolons), which Before you start lists under Bring. Schema v1 files are refused: there are no v1 outputs to migrate.

**task**
```
{ id, phase, title, kind: "mandatory"|"conditional"|"optional", applicable: true|false, condition,
  inputs: [ { deliverable, if_available } ], external: [ "<external input in words>" ], deliverables: [ ids ],
  when,            // required for optional and conditional tasks: when and why it is needed (one or two sentences)
  objective,       // one sentence: what the learner achieves
  where,           // optional: where the work happens when no application is named in the steps ("Design workshops …")
  minutes,         // optional: a positive whole number; the overview shows a total only when every required task has one
  people: [ cast ids ],
  scene: { person: cast id, text, at },                   // one story line; at: the action of the first step it stands beside
  prerequisites: [ prerequisite ],                        // optional: what must already be in place (Before you start)
  steps: [ step ],                                        // 2 to 6 for an applicable task; none when not applicable
  done: [ "<observable condition>" | { text, step } ],    // { text, step }: holds only when the learner answers Yes in that step
  sources: [ { title, ref|url } ] }                       // for the author; never in the page
```
At least one `done` condition is unconditional. Fields whose name starts with `_` are the author's notes: allowed anywhere, never in the page.

**step**
```
{ id: "<task id>.s<n>", title, short, kind: "guidance"|"product"|"technical", optional: false,
  instruction,                       // paragraphs: the first is the lead, the others explain (PLAYBOOK-16 markup)
  why,                               // why it matters (a margin note)
  actions: [ "<numbered action>" ],  // how: concrete actions, in order (PLAYBOOK-16 markup)
  alternatives: [ { title, text, recommended } ],   // the approaches and when to choose each
  decision: { question, choice, by },// optional: the scenario's choice among the alternatives (choice: 1-based; by: a cast id)
  verify,                            // how to confirm the result ("You should see", "Agreed when", "Decided when")
  troubleshoot: [ { problem, fix, at } ],
  tip,                               // a string, or { text, at }
  repeat,                            // optional: the actions for each item of a list (below)
  prerequisites: [ prerequisite ],   // optional: what this step needs first, in order
  applies,                           // optional: the learner's own question whether this step is part of their work (below)
  practice }                         // optional: { guide, why, chapter, note } (section 5)
```
- Only `id`, `title`, `kind` and `instruction` are required. The other fields appear when they help (PLAYBOOK-3).
- `short`: at most six plain words, for the plan, the step bar and "next" lines.
- **Note anchors.** `at` (1-based action number) places a note beside that action. Without it, `why` and `tip` stand beside the lead (in a decision without actions, the tip beside the question), troubleshooting beside the check, and the scene beside the first step's lead.
- How the step reads is derived: a `decision` makes it a decision; guidance with two or more people a workshop; product or technical work the procedure.

**The instruction language (PLAYBOOK-16)** in instruction, actions, verify, prerequisite and setup texts: `{app:X}` an application, `{nav:A > B}` a place, `{btn:X}` a button or link, `{field:X}` a field or section, `{val:X}` a value to enter (the learner can copy it), `{opt:X}` an option to choose, `{see:X}` what the product shows, `{v:key}` the current repeat item's value, `**concept**` and ``code``. A leading `?key:` shows an action only for the repeat items that have `key`. Unknown kinds, unbalanced braces, markup in titles and `{v:}` outside a repeated step are refused; `**X**` that looks like a control is a warning.

**repeat**: `{ noun, from, key, items: [ { <key>: value, … } ], order, sub, lead, done }`. The step's actions are shown once per item, as tabs, with `{v:…}` filled from the item (a value may be a list). `key` (default `name`) is unique per item and should appear in the task's or its inputs' deliverables (warning). `sub` is a short subtitle with `{key}` placeholders; `lead` and `done` replace the derived "Do this for each …" and "All done?" lines. A repeat whose actions use no `{v:}` is shown as one line naming the items.

**prerequisite**: `{ id, title, check, note, missing | setup }`. `check` says how the learner can tell it is in place; `missing` what to ask for, or `setup`: `{ title, who, minutes, parts: [ { title, actions, check, note } ] }` a short procedure of its own (part titles required when there are several parts). Ids are unique across the playbook. Task prerequisites show in Before you start beside what to bring (derived from `inputs` and `external`); step prerequisites show in the step, in order.

**applies**: `{ question, means, unsure, label, example: { answer, text } }`. The learner answers Yes or No (decision 22). The answer only shows or hides the step's work and the `done` conditions tied to it; it never counts as progress and never completes or blocks anything. Task applicability stays decided by the plan. `example` is the scenario's own answer; `label` is shown with a Yes answer. The task keeps at least one other step without `applies`.

**deliverable**: the task's outcome as typed blocks. Each element names the step that adds it.
```
{ id, title, task, final: false,
  blocks: [
    { type: "fields", title, items: [ { label, value, step } ] },
    { type: "table",  title, columns: [..], rows: [ { cells: [..], step } ] },
    { type: "list",   title, items: [ { text, step } ] },
    { type: "text",   title, text, step },
    { type: "tree",   title, items: [ { id, label, kind, parent, step, attrs: [ { label, value, step } ] } ] } ] }
```
- A step shows the elements it adds as the scenario's result; a decision step shows its text elements as the scenario's decision. The outcome shows the whole deliverable.
- An element (or a tree attribute) of a step the learner answered No is marked as the scenario's only.
- Every step adds at least one element. A step that adds nothing is a warning. A tree's parents exist and never loop.

## 4. The built page
`playbook.html` is self-contained and offline: no network requests, no tracking, no credentials.
- It embeds, in `<head>`, `window.PLAYBOOK_BRAND` (`{ id, title, accent, logo, height, ground }` of the methodology's ecosystem, or null) and the appearance script (`look.js`, before the first paint); in `<body>` the template, `window.PLAYBOOK` (the data above without `sources` and `_`-fields) and `window.PLAYBOOK_PRACTICE`.
- **Addressing:** `#welcome` the overview, `#task=<task id>` a task, `#step=<step id>` a step (`&item=<n>`: the n-th repeat item), `#step=<task id>.wrap` the task's outcome, `#deliverables` All deliverables. An unknown id opens the overview. Opening a page adds a history entry; moving between steps replaces it.
- **Progress counts the required journey only** (PLAYBOOK-9): progress, phase counts, the overview and every "next" use the required in-scope tasks. Optional tasks stay visible, marked Optional and offered apart.
- **Learner state:** `localStorage` key `peb-playbook:<playbook id>`, value `{ v: 2, complete: { <task id>: "YYYY-MM-DD" }, answers: { <step id>: true|false }, pending: { <task id>: <step id> }, items: { <step id>: <item key value> }, practice: { <guide id>: { at, num, total, seen, done, last } }, at: { task, step, item } }`. A v1 value keeps its completion, practice and place. Unknown ids are ignored. The learner sets completion and the answers to step questions (PLAYBOOK-8); practice is recorded by Practice Mode (section 5). `pending` holds the notice shown when an answer adds work to a completed task: "Reopen the task" clears the completion and the notice, "Keep it complete" only the notice. Reset progress clears everything but the appearance.
- **Appearance:** `localStorage` key `peb-playbook-look:<brand id|none>`, value `{ theme: light|dark|system, accent: <preset id>, nav: true|false }`. The accent presets are the brand's own accent (named by the brand) and four neutral presets, each corrected for contrast in both themes; without a brand the first neutral preset is the default.
- **All deliverables** (Playbook menu): every task's outcome, labelled as the scenario's worked example, with the tasks the learner marked complete (decision 21).
- `window.PLAYBOOK_PRACTICE`: `null`, or `{ package, src, guides: { <guide id>: { title, minutes, steps, goal, outcome, chapters: [ { title, at } ], examples } } }` for the guides the steps link.
- **Settle signal for the browser check:** `PlaybookRuntime.settled`.

## 5. Guided practice
A playbook has at most one **practice guide**: an ordinary guide output built as a collection (`factory.js guide compose`, request `"mode": "collection"`), named by request.json `practice`. The collection build writes its index `_internal/compose/collection.json` (schema `guide-collection-index` v1): per guide its id, title, minutes, learner steps, chapters with the flow step id each starts at, and the example values its steps show. The guide page itself is unchanged by it.

**The link.** A step offers practice with `practice: { guide, why, chapter, note }`:
- `guide`: the id of a guide in the practice guide's index;
- `why`: one or two sentences, at most 45 words: what the learner rehearses and how it prepares this step;
- `chapter` (optional): the 1-based chapter to start at, when the step matches only a later part of the guide;
- `note` (optional, at most 30 words): what differs in the simulation. The strip derives the values line from the index (the same values as the worked example, shared values, or the simulation's own); a link whose guide shows values the scenario does not, without a note, is a warning.

The check refuses a link to an unknown guide, a missing or long `why`, a chapter out of range, a link on a task that is not applicable, and a link without a practice guide in the plan. It warns about a link on a step that is not a product step, a guide in the practice guide that no step links, and a practice guide that no step uses. Which guide a step links is the author's judgment of relevance (PLAYBOOK-13).

**Coverage for the author.** `playbook check` and `playbook build` print, per applicable task, its practice links, the methodology's product touchpoints, and its product steps without practice. The learner never sees coverage (PLAYBOOK-5).

**The built page.**
- The build copies the practice guide's page and adds the practice bridge (`runtime/themes/playbook/practice-bridge.js`) before `</body>`. The guide output is never changed.
- `single`: the copy travels inside playbook.html, gzip and base64, in `<script type="application/octet-stream" id="pebpx">`. It is not parsed as script, and is decoded once when Practice Mode first opens; the page then opens from memory (a blob URL).
- `folder`: the copy is written to `practice/practice.html` beside playbook.html, which opens it in place. Both files travel together.
- Practice Mode opens `<practice page>#guide=<id>&step=<flow step id>` in one frame over the playbook: at the linked chapter's first learner step, or at the learner's saved place when resuming.

**The bridge** (guide → playbook, `postMessage`): `{ peb: "practice", type: "step", guide, k, kind, num, total, chapter, chapters, at, settled }` on every learner step, and `{ peb: "practice", type: "key", guide, key: "Escape" }` when Escape was pressed in the guide page and it used nothing (no open menu, drawer or dialog closed, its mode and focus unchanged). Playbook → guide: `{ peb: "practice", type: "go", guide, at }` moves the open guide to a flow step. It reads the guide page's read-only runtime handle (`GuideRuntime.active`), its flow step ids (`DemoPlayer.steps`) and `CHAPTERS`; it works whether the page is a file beside the playbook or opened from memory.

**Practice Mode.** One fresh frame per opening, removed on close, and one history entry: the return button, the browser's Back and Escape (in the playbook, or forwarded by the bridge) each close it in one action and return to the step. The playbook accepts messages only from that frame.

**Practice record.** The learner's place and the chapters seen are kept per guide. A guide counts as practised (`done`, a date) when its completion page is reached after every chapter from the linked one was seen, across sessions. Reaching it with chapters missing offers "Practise <first missing chapter>" (a `go` message); returning is never blocked. Practising again keeps that date. Practice never completes a task or changes progress (PLAYBOOK-8, PLAYBOOK-15).

## 6. External sources in the plan
`request.json` may name `"external_sources": { "<deliverable id>": "<where it comes from>" }`. It covers an input of a required task whose producer is not part of this scope (PLAYBOOK-10). A plan without a producer, an "(if available)" marking or an external source for such an input is refused.
