# Implementation Playbook contract

Type: reference (contract). Owner: `factory/playbooks/` (plan.js, skeleton.js, validate.js, build.js); commands `factory/cli/playbooks.js`; template `factory/runtime/themes/playbook/`; tests `factory/test/playbook.test.js`.

An Implementation Playbook output is one folder. Its authored content is data, its page is built by code, and nothing in it is specific to a product.

## 1. The output folder
```
<playbook>/
  playbook.html                       the offline deliverable (one page; the template, its runtime and the data)
  _internal/playbook/request.json     the plan: methodology pin and resolved scope
  _internal/playbook/playbook.json    the authored content (section 3)
  _internal/playbook/build.json       the last build's report
```
`factory.js playbook skeleton <dir>` writes `playbook.json` from the plan and the methodology. `playbook check <dir>` validates it, and `playbook build <dir>` validates it and writes `playbook.html`. The folder can live anywhere. Its workspace place, logical id and lifecycle come with the creation workflow.

## 2. request.json
```json
{ "schema_name": "playbook-request", "schema_version": "1",
  "id": "fieldflow-rollout", "methodology": "fieldflow-service-rollout@1.0",
  "scope": { "MOBILE": true, "ERP": false, "forms replace paper on site.": true } }
```
- `methodology`: `<id>@<version>`. The installed methodology must have that version; a changed methodology is refused until the plan is updated.
- `scope`: one value for every condition of the methodology.
  - A named condition (METHODOLOGY-13) is decided by its name.
  - A condition in words is decided by its exact text.
  - A condition that names a task ("X-T12 applies") follows that task.
- A methodology may be loaded from another root with `"methodology_root"` (tests and fixtures only).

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
  tip }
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
- **Learner state:** `localStorage` key `peb-playbook:<playbook id>`, value `{ v: 1, complete: { <task id>: "YYYY-MM-DD" }, practiced: { <task id>: "YYYY-MM-DD" }, at: { task, step } }`. Unknown task ids are ignored. The learner sets nothing else (PLAYBOOK-8).
- **Settle signal for the browser check:** `PlaybookRuntime.settled`.

## 5. External sources in the plan
`request.json` may name `"external_sources": { "<deliverable id>": "<where it comes from>" }`. It covers an input of a required task whose producer is not part of this scope (PLAYBOOK-10). A plan without a producer, an "(if available)" marking or an external source for such an input is refused.
