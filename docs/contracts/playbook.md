# Implementation Playbook contract

Type: reference (contract). Owner: `factory/playbooks/` (plan.js, skeleton.js, validate.js, practice.js, build.js; creation: context.js, scenario.js, quality.js, knowledge.js, pack.js, parts.js, outputs.js); commands `factory/cli/playbooks.js`; template `factory/runtime/themes/playbook/`; tests `factory/test/playbook.test.js`, `factory/test/playbook-creation.test.js`. Creation workflow: factory/standards/playbooks/CREATION.md.

An Implementation Playbook output is one folder. Its authored content is data, its page is built by code, and nothing in it is specific to a product.

## 1. The output folder
```
<playbook>/
  playbook.html                       the offline deliverable (one page; the template, its runtime and the data)
  _internal/playbook/request.json     the plan: methodology pin, resolved scope, context and approval
  _internal/playbook/scenario.json    the shared scenario (section 7; created playbooks)
  _internal/playbook/playbook.json    the authored content (section 3)
  _internal/playbook/build.json       the last build's report (sizes, coverage, knowledge gaps, warnings)
  _internal/playbook/parts/ knowledge/ briefs/ pack.json   working files of parallel authoring (section 7)
  _internal/history/rNNN/             revisions of a workspace playbook output (section 8)
  _internal/refine/                   a pending refinement (section 8)
  practice/practice.html              with guided practice built as a folder package only (section 5)
```
What a learner receives is `playbook.html` (and `practice/` for a folder package), never `_internal/`.
`factory.js playbook skeleton <dir>` writes `playbook.json` from the plan and the methodology. `playbook check <dir>` validates it, and `playbook build <dir> [--package single|folder]` validates it and writes `playbook.html` (and, for a folder package, `practice/practice.html`). Both print the practice coverage for the author. The folder can live anywhere. In the workspace a playbook output lives in `experiences/<context>/<product>/playbooks/<playbook>/` (layout 3; `<product>` is the methodology's ecosystem), with the logical id `playbook-output:<context>/<playbook>` (section 8).

## 2. request.json
```json
{ "schema_name": "playbook-request", "schema_version": "1",
  "id": "fieldflow-rollout", "methodology": "fieldflow-service-rollout@1.0",
  "scope": { "MOBILE": true, "ERP": false, "forms replace paper on site.": true },
  "practice": "guide-output:<context>/<guide>",
  "request": "<the user's words>", "context": { "type": "general" },
  "approval": { "approved": true, "on": "YYYY-MM-DD", "methodology": "…", "scope": { … }, "statement": "<the user's words>" } }
```
- `methodology`: `<id>@<version>`. The installed methodology must have that version; a changed methodology is refused until the plan is updated.
- `scope`: one value for every condition of the methodology.
  - A named condition (METHODOLOGY-13) is decided by its name.
  - A condition in words is decided by its exact text.
  - A condition that names a task ("X-T12 applies") follows that task.
- A methodology may be loaded from another root with `"methodology_root"` (tests and fixtures only).
- `practice` (optional): the playbook's practice guide (section 5), as a logical id or a folder relative to request.json. Without it, no step may link practice.
- `package` (optional): `single` (default) or `folder`; `--package` on the build overrides it.
- `context` (created playbooks): `{ "type": "general" | "industry" | "customer", "slug"?, "avoid"?: [further name forms to refuse] }`. For `customer`, `slug` names the customer's profile (`experiences/<slug>/profile/customer.json`). The customer's name, aliases and slug are refused in the page, the decoded practice guide, the title, the `id` and the folder name (CREATION-3).
- `request`: the user's words. `approval`: written only by `factory.js approve <playbook> --statement "…"` for a valid plan; `playbook pack` requires it.
- `id`: unique per output; it keys the learner's progress in the browser, so two playbooks never share it. `playbook new` adds a random suffix.

## 3. playbook.json (schema `playbook` v2)
```
{ schema_name, schema_version: "2", id, title, subtitle,
  product,                                                           // optional: the product, in plain words, shown above the title
  methodology: { id, version, status, title },                       // copied from the methodology by the skeleton
  scenario: { organization: { name, kind, summary }, problem, goal, example_label,   // example_label: "Northgate example"
              cast: [ { id, name, role } ] },
  phases: [ { id, title, purpose, exit, applicable, condition, tasks: [task ids] } ],
  tasks: { "<task id>": task },
  deliverables: { "<deliverable id>": deliverable },
  next: [ { title, text, first } ] }                                   // optional: What's next (PLAYBOOK-50), at most six; never progress
```
**Methodology fields** (id, phase, kind, condition, applicable, inputs, deliverable ids) come from the methodology through the skeleton. They are checked against it and never edited by hand. The skeleton also fills `title` and `external`: the methodology's outside inputs one by one (its "Inputs" text split at semicolons), which Before you start lists under Bring. Schema v1 files are refused: there are no v1 outputs to migrate.

**task**
```
{ id, phase, title, kind: "mandatory"|"conditional"|"optional", applicable: true|false, condition,
  inputs: [ { deliverable, if_available } ], external: [ "<external input in words>" ], deliverables: [ ids ],
  when,            // required for optional and conditional tasks: when and why it is needed (one or two sentences)
  objective,       // one complete sentence: the result (the outcome and the next-task line show it on its own)
  intro,           // the task introduction (PLAYBOOK-44), shown as the first collapsed explanation "About this task"; the header shows the title and the objective as subtitle: what, why, a short example, the result, when it may not apply; paragraphs, markup
  more: [ { title, text, when, blocks } ],                // optional: deeper explanations of the task, collapsed (PLAYBOOK-45)
  where,           // optional: where the work happens when no application is named in the steps ("Design workshops …")
  minutes,         // optional: a positive whole number; the overview shows a total only when every required task has one
  people: [ cast ids ],
  scene: { person: cast id, text, at },                   // one story line; at: the action of the first step it stands beside
  prerequisites: [ prerequisite ],                        // optional: what must already be in place (Before you start)
  choices: [ { id, question, options: [ { id, label, text } ], example, why, inherits, when } ],   // optional: implementation choices declared here (below)
  steps: [ step ],                                        // 2 to 6 for an applicable task; none when not applicable
  done: [ "<observable condition>" | { text, step } ],    // { text, step }: holds only when the learner answers Yes in that step
  sources: [ { title, ref|url } ] }                       // for the author; never in the page
```
At least one `done` condition is unconditional. Fields whose name starts with `_` are the author's notes: allowed anywhere, never in the page.

**step**
```
{ id: "<task id>.s<n>", title, short, kind: "guidance"|"product"|"technical", optional: false,
  instruction,                       // paragraphs: the first is the lead, the others explain (PLAYBOOK-16 markup)
  why,                               // why it matters (a step note)
  actions: [ "<numbered action>" | { do, cmd, where, params: [ { name, means } ] } ],  // how: concrete actions, in order (PLAYBOOK-16 markup); an object is a command action
  alternatives: [ { title, text, recommended } ],   // the approaches and when to choose each
  decision: { question, choice, by },// optional: the scenario's choice among the alternatives (choice: 1-based; by: a cast id)
  verify,                            // how to confirm the result ("You should see", "Agreed when", "Decided when"); a string, or one line per path
  troubleshoot: [ { problem, fix, at, items, when } ],   // items: the repeat items it holds for (key values); when: a path
  tip,                               // a string, or { text, at, when }
  repeat,                            // optional: the actions for each item of a list (below)
  prerequisites: [ prerequisite ],   // optional: what this step needs first, in order
  applies,                           // optional: the learner's own question whether this step is part of their work (below)
  practice,                          // optional: { guide, why, chapter, note } (section 5); note: a string, or one line per path
  activity,                          // assess | design | configure | setup | validate | operate (PLAYBOOK-46)
  place,                             // where the work happens: "Application > Page", or one line per path, every line with its path (PLAYBOOK-47)
  more: [ { title, text, when, blocks } ],   // optional: deeper explanations, collapsed (PLAYBOOK-45)
  blocks: [ { type: "table", title, columns, rows: [ [cells] ] } | { type: "list", title, items } ],   // optional: a decision table, matrix or checklist
  when }                             // optional: "<choice>=<option>": the step belongs to that path only ("Not on your path" elsewhere)
```
- Only `id`, `title`, `kind` and `instruction` are required. The other fields appear when they help (PLAYBOOK-3).
- `short`: at most six plain words, for the plan, the step bar and "next" lines.
- **Note anchors.** `at` (1-based action number) places a note beside that action. Without it, `why` and `tip` stand beside the lead (in a decision without actions, the tip beside the question), troubleshooting beside the check, and the scene beside the first step's lead.
- How the step reads is derived: a `decision` makes it a decision; guidance with two or more people a workshop; product or technical work the procedure.
- **Command actions** (PLAYBOOK-42): `{ do, cmd, where, params }`. `do` is the action in the instruction language; `cmd` the complete command exactly as typed (shown in a command block with a copy button; no markup); `where` where it runs, at most eight plain words ("Linux shell, as infaagent"); `params` explains each placeholder the learner replaces (`name` appears in `cmd`, UPPER_CASE by convention; `means`: what it is and where it comes from). A command action counts as one numbered action, takes notes (`at`) and guards like any other.
- **Implementation choices and paths** (PLAYBOOK-41): a task declares `choices`; ids are unique across the playbook. The learner makes them in Before you start of every task whose lines depend on them (each option with its `text`: when it fits); a step shows only a read-only line with Change. `inherits: "<choice>"`: an independent environment that follows that choice until the learner chooses otherwise. `when: "<choice>=<option>"` on a choice: it applies only on that option; on a step: the step belongs to that path only. A later paragraph of the instruction, an action (or a command action's `do`) or a verify line that starts with `?<choice>=<option>:` is shown only on that path; a troubleshooting entry, a tip or a prerequisite with `when: "<choice>=<option>"` likewise. Lines without a path are shared. Until the learner picks an option, the page shows the scenario's `example` option and says so (never a silent pick). The lead paragraph has no path. A path and an item guard combine in that order (`?os=linux: ?owner: …`); two paths combine too (`?runtime=new: ?agent-os=linux: …`: shown when both hold).
- **Notes per repeat item:** a troubleshooting entry with `items` is shown only with those repeat items; a note anchored to an action that the current item does not show (`?key:`) or the current path hides is not shown.

**The instruction language (PLAYBOOK-16)** in instruction, actions, verify, prerequisite and setup texts: `{app:X}` an application or service the learner works in, `{svc:X}` a service named inside another one (PLAYBOOK-49), `{ref:ID}` or `{ref:ID|text}` a link to a task, step or deliverable, read as its title (PLAYBOOK-48; an unresolved id is refused), `{nav:A > B}` a place, `{btn:X}` a button or link, `{field:X}` a field or section, `{val:X}` a value to enter (the learner can copy it), `{opt:X}` an option to choose, `{see:X}` what the product shows, `{v:key}` the current repeat item's value, `**concept**` and ``code``. A leading `?key:` shows an action only for the repeat items that have `key`. Unknown kinds, unbalanced braces, markup in titles and `{v:}` outside a repeated step are refused; `**X**` that looks like a control is a warning.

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
- **Addressing:** `#welcome` the overview, `#task=<task id>` a task, `#step=<step id>` a step (`&item=<n>`: the n-th repeat item), `#step=<task id>.wrap` the task's outcome, `#deliverables` All deliverables, `#next` What's next (when the playbook has `next`). An unknown id opens the overview. Opening a page adds a history entry; moving between steps replaces it. Following a cross-reference keeps the reading place in the history entry: Back (the browser's, or the "Back to …" button the page shows) returns to it.
- **Progress counts the required journey only** (PLAYBOOK-9): progress, phase counts, the overview and every "next" use the required in-scope tasks. Optional tasks stay visible, marked Optional and offered apart.
- **Learner state:** `localStorage` key `peb-playbook:<playbook id>`, value `{ v: 2, complete: { <task id>: "YYYY-MM-DD" }, answers: { <step id>: true|false }, pending: { <task id>: <step id> }, items: { <step id>: <item key value> }, practice: { <guide id>: { at, num, total, seen, done, last } }, at: { task, step, item }, ver: { <task id>: <fingerprint> }, sections: { <task id>: "before"|"outcome"|"closed"|<step id> }, paths: { <choice id>: <option id> }, donePaths: { <task id>: { <choice id>: <option id> } } }`. `donePaths` records the options a task was completed with: when one of them changes, the task shows "Your choices changed since you completed it" with Reopen and Keep (Keep records the current options); it still counts as complete until the learner decides. A completion stored without it adopts the current options. `sections` is the part of each task the learner last had open (reopened when they return to the task without a step address); `paths` the learner's implementation choices. Both are optional: a value without them is valid, unknown ids and options are dropped. A v1 value keeps its completion, practice and place. Unknown ids are ignored. The learner sets completion and the answers to step questions (PLAYBOOK-8); practice is recorded by Practice Mode (section 5). `pending` holds the notice shown when an answer adds work to a completed task: "Reopen the task" clears the completion and the notice, "Keep it complete" only the notice. Reset progress clears everything but the appearance.
- **Material changes:** each applicable task in `window.PLAYBOOK` carries `fp`, its material fingerprint, computed by the build. It covers what the learner configures: the values, places and controls of the instruction language, repeat items, prerequisites, applicability questions, decisions and the author's `_material` note. It does not cover wording. Completing a task stores its `fp` in `ver`. A completed task whose `fp` differs from the stored one has changed since. It is shown as "Changed since you completed it", with a notice, and does not count as complete until the learner marks it again or answers "It is still complete". A completion stored without `ver` adopts the current fingerprint.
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

## 7. The shared scenario and parallel authoring
`scenario.json` (schema `playbook-scenario` v1) is written by the main session after the plan's approval and before any author starts (CREATION-10). It is author-facing and never shown.
```json
{ "schema_name": "playbook-scenario", "schema_version": "1",
  "title": "…", "subtitle": "… (states a draft methodology)", "problem": "…", "goal": "…", "example_label": "Northgate example",
  "organization": { "name": "…", "kind": "… (fictional)", "summary": "…" },
  "basis": [ { "text": "…", "basis": "sourced | told | assumed | synthetic", "source": "<url, for sourced>" } ],
  "people": [ { "id": "amara", "name": "…", "role": "…", "cast": true } ],
  "landscape": [ { "id": "core-banking", "name": "…", "technology": "Oracle Database 19c", "hosting": "on-premises | cloud | saas | hybrid", "role": "…" } ],
  "records": [ { "id": "t-customer-master", "type": "table", "name": "CUSTOMER_MASTER", "of": "<record or system id>", "task": "<task id>", "note": "…" } ],
  "contracts": { "<deliverable id>": { "summary": "what it fixes", "values": [ "…" ] } },
  "decisions": [ { "id": "…", "question": "…", "choice": "…", "why": "…", "task": "<task id>" } ],
  "environment": [ { "id": "agent-group", "what": "Secure Agent group …", "created_by": "<task id> | outside", "who": "<for outside>" } ],
  "access": { "groups": [ { "name": "…", "role": "<user role>", "members": [ "<person id>" ] } ],
              "stakeholder_roles": [ { "name": "…", "user_role": "<the user role behind it>", "asset_types": [ "…" ] } ],
              "policies": [ { "name": "…", "for": "…", "rules": "…" } ],
              "assignments": [ { "asset": "…", "type": "<asset type>", "role": "<stakeholder role>", "person": "<person id>" } ] },
  "outcomes": [ { "id": "hop-pbi-snowflake", "about": "Power BI to Snowflake lineage hop", "result": "proved after connection assignment", "task": "<task id>", "replaces": "<earlier outcome id, when a later task changes it>" } ],
  "knowledge": { "<task id>": [ "<a connector-specific search question>" ] },
  "naming": [ { "applies": "…", "pattern": "…", "example": "…" } ] }
```
- Ids are lowercase words joined by `-`, unique across the file. `people` with `cast` (default true) become the playbook's cast.
- `access` (optional; for a product with users, roles and named stakeholders) is the one access model of the journey: who holds which user role through which group, each stakeholder role with the user role behind it and the asset types it covers, the policies with every rule a later task relies on, and every stakeholder assignment the playbook makes. A stakeholder role that is backed by several user roles is listed once per user role.
- `outcomes` (optional) is the worked example's results that later phases state again (PLAYBOOK-40): one result per fact; a later change is a new entry that `replaces` the earlier one. The check warns about a second result for the same fact without `replaces`.
- The environment is one designated organization by default (PLAYBOOK-36); the ledger lists objects of other environments only when the plan has them.
- `playbook check` validates it with the plan: structure, ids, tasks and deliverables, the ledger, the outcomes, the access model (every assigned person holds the user role behind the stakeholder role, which covers the asset type) and, for a customer context, no customer name anywhere.

**Parts.** `playbook pack` (approved plan and valid scenario) writes:
- `playbook.json`: the skeleton with the scenario's playbook-level text, kept when it exists;
- one `parts/<phase id>.json` per phase: `{ schema_name: "playbook-part", schema_version: "1", phase, tasks, deliverables }`, holding the phase's tasks and the deliverables they produce, kept when they exist;
- `knowledge/<task id>.md` per applicable task;
- `briefs/<phase id>.md` per phase.

Each author writes only its own part. `playbook check <dir> --part <phase>` validates one part against the current `playbook.json`, reporting only that phase's findings. `playbook merge <dir>` puts every part into `playbook.json`. It never deletes a part and refuses to replace a task's different authored content unless `--replace` is given.

**Author fields** (in `playbook.json` and the parts, stripped from the page):
- `_gaps`: `[ { about, kind: "product" | "customer", critical, tried, note } ]`. A critical product gap is an error (PLAYBOOK-25).
- `_minutes`: the reason for `minutes`.
- `_env` on a prerequisite: the ledger id of the platform object it names (PLAYBOOK-24).
- `_material`: a material change the markup does not show (section 4).

**Knowledge.** The knowledge each task needs comes from the Knowledge Bases of the methodology's products. It is fetched once and cached in `<workspace>/.cache/playbook-knowledge/<bases and versions>/`, one file per search question. A new Knowledge Base version uses a new folder, and a changed methodology or scenario asks different questions. Questions never carry customer names. `knowledge search|read --for methodology:<id>` searches the same Knowledge Bases.

## 8. Lifecycle
- **Revisions:** every successful build of a workspace playbook output records `request.json`, `scenario.json` and `playbook.json` as a revision in `_internal/history/rNNN/`, only when they changed. Each revision also records the page size and the tasks' fingerprints.
- **Commands:** `playbook outputs ["<words>"]`; `playbook output show|history <dir>`; `output rollback <dir> --to rNNN`, which restores and rebuilds with full validation and leaves everything unchanged if that fails; `output archive <dir>` (to `archive/<date>/…`) and `output restore <archived dir>`.
- **Refinement:** `playbook output refine <dir> --request "…" --task <id>… [--scenario]` writes work copies to `_internal/refine/work/playbook/`:
  - `tasks/<task id>.json`: `{ task, deliverables }`, one per task in scope;
  - `scenario.json` with `--scenario`;
  - `brief.md`.

  `--apply --check` validates the result without promoting it, and `--apply` builds it and records a revision. With a scenario change, the check also warns about every task outside the scope that still uses a name the scenario no longer has, so a rename reaches all the tasks that use it. The apply refuses changes outside the tasks in scope and reports each changed task as **material** (its fingerprint changed) or **editorial**. A refinement that fails leaves the last validated playbook unchanged. `--discard` drops it.
- Playbook outputs are not references. A Reference Bundle never contains them, and customer-inspired playbooks are never published on the Hub.
