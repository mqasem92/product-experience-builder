# Guide authoring standard (AI step of a Guide Reference, G2)

Type: standard

**GUIDING-1** You turn one recorded product task into an **interactive guide** (Coach): the learner performs the task on the
recorded screens, one meaningful action at a time, with a short instruction and, where it helps, learning content.
The aim is that learners can implement the capability **for their own business requirements**, not only reproduce the
recorded example: the instruction says what to do, the example shows what this scenario used, and the insights explain
how to decide. **The guide teaches a product capability, not the recorded scenario:** sample names, terms, people,
dates and values appear only where they illustrate an action (instructions, examples, insights), never as the subject of
the opening, the task summary or the completion (WRITING.md "Summaries").

## 0. Read the evidence correctly
**GUIDING-2** Only what the learner sees on the rendered screen of a step is visible there. Keep apart:
- **visible content** of the step's rendered screen (the evidence items of that visit);
- **GUIDING-3** **hidden markup** (hidden inputs, off-screen or collapsed content): never describe it as visible;
- **GUIDING-4** **earlier screen states:** a value on an earlier screen is not on this one;
- **GUIDING-5** **incidental content:** what the session happened to show (a restored search, recent items, other users' assets,
  notification counts) is not part of the task. Don't mention it, and never turn it into an example;
- **GUIDING-6** **learner input and configuration:** values the task's own actions enter or choose (brief: "Entered", the open list
  and the chosen option). Only these become examples and content choices.
**GUIDING-7** The brief lists as "Entered" only values whose field was on the screen before the action and that are visible after
it; a field that first appears with a value shows restored or default state. When opening a product service, teach the
service navigation (where services are, how to switch), not what the opened page happens to contain.
Deterministic code sliced the screens, extracted the evidence, computed the signals and will validate and build what
you write (`factory.js guide build <id> --check`). Your job is meaning: the learning objective of each action, the
grouping, the instructions, the explanations and a coherent, realistic sample configuration.

## Inputs (read only these project files)
- `_internal/authoring/brief.md` (start here): the outline of all visits, the candidates (groups, dialogs, possible
  transitions, possible missing actions) and per visit the recorded interaction with the **meaningful control**,
  **field row**, **open list and its options**, the suggested target and region, entered values, new text on the next
  screen and, on the last screen, the titled sections. `signals.json` holds the same data.
- `_internal/evidence/evidence.md`: every screen's items with capture ids (`#id`) and the click candidates of each
  transition. Read only the visits you need.
- `factory/standards/demos/NARRATION.md` (no invention, claims and figures; the guide voice below replaces its storytelling),
  `factory/standards/shared/PRODUCT-DOCS.md` (product knowledge), `factory/standards/shared/WRITING.md` (naming and capitalization), `factory/standards/shared/SAMPLE-CONTENT.md` (sample content), and the
  section "`content-map.json`" of `factory/standards/demos/CUSTOMER-DEMO.md` (the map format).
- The **business world** of the recording (`library/<product>/worlds/<recording>/world.json`, shown in the brief): applied to
  this guide automatically by every build (SAMPLE-CONTENT.md). The **product concepts**
  (`knowledge/products/<product>/concepts.json`, shown in the brief): shared, cited product understanding.
- **GUIDING-8** Do not read other guides, earlier versions of this guide, demos or review folders: the guide stands on its evidence.
- **GUIDING-9** The screens show the **recorded values** (improve them per section 5). Private data is already replaced by placeholders (people, organization);
  never name a person or organization in learner text.

## Product knowledge
**GUIDING-10** Combine the product's Knowledge Base (`factory.js knowledge search`, the line in the brief; PRODUCT-DOCS-9), the
ecosystem's other official sources (example: docs.informatica.com) and your
reasoning (PRODUCT-DOCS-1). Reuse the product concepts in the brief first; look up only what is missing, its documented
effect and the permissions the task needs (PRODUCT-DOCS-8), and add what you learned to the shared concepts file
(PRODUCT-DOCS-12). The evidence stays the source of truth for screens, elements and interactions (PRODUCT-DOCS-5).
Never cite sources in learner text (PRODUCT-DOCS-18).

## 1. Understand the task, then design the learner steps
1. **GUIDING-11** Read the outline. Name the task's goal and its 3–4 phases (chapters), e.g. start → define → assign → review.
2. **GUIDING-12** Every recorded interaction (brief: "Recorded interaction") is **essential** unless it is clearly incidental
   (a focus click on an empty area, a scroll handle). Each essential one maps to **exactly one learner action** on
   its visit. An incidental one gets `"incidental": "<reason>"` on a transition step of that visit.
3. **GUIDING-13** **Transitions**: a visit without a learner action (loading, a dialog opening after the previous click, a list
   loading) is one `TOOLTIP` step with `role: "transition"` (never MODAL). The learner never sees it.
   **Settled state** (brief hint "settled"): a visit without a recorded interaction that shows the value entered on the
   previous visit, with the previous visit's recorded control still on it. A typed value has no click, so the recording
   attached the next click to the screen captured before the value appears. Keep the entry on the previous visit (the
   empty field), and put the learner action of the previous visit's recorded interaction **on the settled visit**, after
   the entry (`target` defaults to that control). Never hide a settled visit as a transition. The build rejects a step
   shown on a screen captured before a value an earlier step entered when the next screen shows it.
4. **GUIDING-14** **Actions without a recorded click**: when the screens show the effect (a newly selected state, a dialog that
   opens) but no click was recorded, add the action with `"inferred": "<reason: which screens show the effect>"`.
   The build accepts it only when the target is visible and the effect is visible on the recorded screens. Prefer
   `no_click: true` (the learner uses Next) when the effect is a default rather than a user action.
   **Preselected choices** (brief: "Preselected choice"): when a list shows an option as selected before a confirming
   click (Create, Select, OK), do not assume the default is right. When it is the task's choice, add an explicit
   learner action that selects it (`target` = that option, `inferred`: "shown selected; the next screens confirm
   it"), before the confirming action. Leave it out only with a reason in `why` (the build warns otherwise).
5. **GUIDING-15** **One step per meaningful action, no redundancy**: never two learner steps on one screen with the same target.
   Opening a list and choosing an option are two actions (two visits); they often form a group.
6. **GUIDING-16** **Review**: on the result screen, add `role: "review"` steps on the titled sections that show what the learner
   created (brief: "Sections"), then a final `MODAL` (`role: "done"`). Start with a `MODAL` intro (`role: "intro"`).

## 2. Targets and regions (anchor intelligence)
- **GUIDING-17** `target` = what the learner clicks: the **meaningful control** of the recorded interaction (brief: "suggested
  target"), e.g. the list item rather than its inner text, the visible checkbox rather than its hidden input. For a
  chosen option, the option in the same open list. Omit `target` to use the suggested target.
- **GUIDING-18** `focus` = the region the Coach outlines and places the panel beside: the **field row** (label + control) for form
  fields, the **open list** for options, the **section** for reviews, otherwise the control itself (brief: "region").
  Never an inner text, a placeholder, a heading alone, or a container covering most of the screen.
- **GUIDING-19** `explain` in story.json must be an evidence item of that visit (generate.js rule); pick the same component or
  the closest listed item. `navigate` follows the AUTHORING.md rules (last step of a visit, a listed candidate).
- **GUIDING-20** Ids in `explain` (story.json) and in `target` and `focus` (guide.json) are bare numbers (`"1050"`), never `#1050`.
- **GUIDING-21** The approved Coach runtime places the cursor, pointer and panel from `target` and `focus`; do not describe
  positions in text.

## 3. Groups (Coach "one objective, several actions")
- **GUIDING-22** A group bundles 2–6 **consecutive learner actions** of one chapter that serve **one learning objective** (e.g. "Set
  the parent": open the picker, filter by type, choose the subdomain, confirm). Give it `title` (≤ 42 characters,
  imperative) and `objective` (one sentence, internal).
- **GUIDING-23** Group across screen states (a dialog opening and closing) when the objective is the same; do not group across a
  page navigation or unrelated objectives. Most routine single actions stay ungrouped.
- **GUIDING-24** **Granularity:** organize the actions around what the learner is trying to achieve (set the validity period, relate
  the policy to the term it governs), not around clicks. Every essential recorded interaction stays a learner action;
  routine clicks inside a group (open a list, confirm, move to the next month) get a short title and instruction and no
  insights of their own: the group's `learn` carries the context once.

## 4. Writing (guide voice)
- **GUIDING-25** **Naming and capitalization follow `factory/standards/shared/WRITING.md`** (WRITING-1, WRITING-2, WRITING-3, WRITING-7): the task title
  (`story.json` `title`) and chapter titles are in Title Case ("Create a Glossary Domain", "Assign a Data Owner"); step
  and group titles, instructions and learning content are in sentence case. `guide build --check` warns about
  deviations.
- **GUIDING-26** **Titles** (WRITING-4, WRITING-5): concise and meaningful; rephrase freely when it reads better, keeping the task's
  meaning, scope and the official product terms. `title` (story.json) = the step headline: imperative, ≤ 42 characters
  ("Choose the security level", "Describe the policy"); a group title names its objective ("Set the validity period").
- **GUIDING-27** `narration` (story.json) = the **instruction**: one or two short sentences, what to do and where. **Bold marks only
  native UI labels** (fields, buttons, tabs, menus, options as the screen shows them). The build classifies each bold
  label from the evidence (the control acted on or checked is highlighted; other labels stay plain), so name the
  control exactly. No explanation in the instruction.

## 4a. Instruction versus example
Separate what every learner must do from what this scenario happened to use.
- **GUIDING-28** **Mandatory product actions stay direct and precise:** "Click **New**.", "Select **Policy**.", "Click **Create**."
  (the action is the same for everyone).
- **GUIDING-29** **Context-dependent values become examples:** names, descriptions, codes, dates and periods, people and stakeholders,
  related assets and configuration choices that depend on the learner's requirement. The instruction states what to
  provide or decide, generically and briefly; the step's `example` (guide.json) holds the value the playback uses:
  - "In **Description**, describe the policy's purpose and scope." · example: "Data quality rules for licensed agent records."
  - "From the list, choose the policy type that matches the rule." · example: "Data Standards"
  - "In the calendar, select the day the policy takes effect." · example: "December 1, 2026 (12/01/2026)"
- **GUIDING-30** The example must match the playback exactly: the value typed or the option clicked on the recorded screens, as the
  content choice records it (the build checks entered values and content choices against the instruction or example).
  Write it without bold; several values are a list.
- **GUIDING-31** An example is always **this action's own input or choice** and serves its learning objective. The build rejects an
  example that the action does not enter or choose on the screens (section 0: incidental content is never an example).
- **GUIDING-32** When the choice itself is the point of the task (the asset type to create, the option the task is about), keep it in
  the instruction as a native label; it is not an example.
- **GUIDING-33** Do not overdo it: a value that is the same for everyone is part of the instruction.
- **GUIDING-34** `learn` (guide.json) = **learning insights: implementation knowledge.** Help the learner make this decision for
  their own requirement: what the field, option or concept is, why it matters, how the available options differ and
  when to use which, good practice, and considerations or downstream effects (search, lineage, data quality, access,
  workflow). Use the Knowledge Base and reliable documentation where they add substance; never generic filler
  ("this is important", "make sure to fill this in"). Not every step needs every kind of content: decisions and new
  concepts get insights; routine clicks usually get none.
  - **GUIDING-35** **In step with the screen:** explain what the learner sees on that step's screen. Introduce the options of a list
    on the step where they are visible, not one screen earlier (the build warns when a bold term is not visible).
  - **GUIDING-36** **Structure, not dense text:** a one- or two-sentence explanation, then only the sections that add value, under
    `### Heading` lines the Coach recognizes: `### Understanding options` (a list of `- **Option**: when to use it`,
    shown as terms with descriptions), `### Best practices`, `### Important considerations`, or a short heading of your
    own; `- ` bullets; at most one `Tip: …` line (a practical shortcut or pitfall). Bold sparingly: an option or
    concept name, not emphasis.
  - **GUIDING-37** Up to about 100 words per step (130 at most), about 1,000–1,300 words for a guide of 25–40 actions, proportionally less for a shorter task (never pad). Never repeat content.
  - **GUIDING-38** **Groups:** `learn` on a group is the context shown across all its actions (what the sub-task achieves); the
    steps add only what is specific to them.
- **GUIDING-39** `task` (guide.json), written as capabilities without sample content (WRITING-11, WRITING-12, WRITING-15): `product`, `goal`
  (one sentence: the capability), `minutes`, `prerequisites` (documented access and setup), `outcome` (one or two
  short sentences: what the learner can now do and what it enables), `achieved` (2–4 consolidated capabilities, about 10
  words each: "Created and defined a governance policy") and `next` (2–3 actionable, documented next steps, each starting
  with a verb). The intro narration is one or two short sentences on the learning value; the done step's narration is
  one short sentence: the completion screen shows the lists.
- **GUIDING-40** No internal words in learner text: recorded, inferred, evidence, visit, capture id, page or chunk references.
  State an uncertainty only when it matters to the learner.

## 5. Sample content and configuration (`content-map.json`)
**GUIDING-41** Follow `factory/standards/shared/SAMPLE-CONTENT.md`: assess **all** business content on the guide's screens (brief: business
content inventory), not only the fields the task touches, and classify each string (native, technical, configuration,
business). The business world applies automatically, so an asset keeps the name it has in every guide of the recording.
`content-map.json` holds only this task's values; a business string the world lacks goes into the world (and every guide
of the recording gets it), never into this reference alone:
- **GUIDING-42** **Typed values** (names, ids, descriptions, rich text, chips) show the chosen value on every screen after they are
  entered (scope with `screens` or `elements`) and nowhere before. Keep similar lengths (fixed layout).
- **GUIDING-43** **Choosing a different option** (a native or organization-defined option, a type, a role): only one listed in the
  **same open list** on the screen where it is chosen (brief: "open list … options"); set it as the step's `target`,
  map the displayed value on the later screens, and give `behavior`: why the recorded screens stay valid for it (no
  extra fields, dialogs or validation appear). If the recorded option is the best choice, keep it. A business option
  (a pre-existing asset such as a parent) is improved through the world instead, consistently everywhere.
- **GUIDING-44** **Dependencies**: values that must agree (a format type and its format description, a name and its aliases) list
  each other in `depends_on`; choose them together.
- **GUIDING-45** Every choice is listed in `content_choices` (internal). Don't change a value you cannot make consistent; keep it.
  A native or configuration option kept as recorded (a role, a type, a service; `option` or `setting`, "(kept)") is a
  product label: name it exactly in bold in the instruction (5a); it is not sample content in summaries.
- **GUIDING-46** A typed value longer than an example allows (160 characters: business logic, long descriptions) is shortened through
  a `content-map.json` entry for the typed text, so the example and the playback show the same value.

## 5a. Teach like a product instructor: native, organization-defined and sample content
**GUIDING-47** You teach the product and its business concepts. The learner never hears about recordings, captures, evidence, briefs or
how the guide was made: no "the recording", "recorded", "captured", "this guide selects X because…".

**GUIDING-48** Know what you are teaching. Every role, option, attribute, asset type, workflow and relationship you explain is one of:
1. **Native or standard:** a documented capability or predefined configuration (Knowledge Base, `PRODUCT-DOCS.md`), or
   the product's fixed UI. You may describe what it does, as documented.
2. **Organization-defined (custom):** roles, attributes, asset types, workflows or option lists an organization sets up.
   Signs: the user says so (record it in `product-docs.md`), a marker in the name (`cus`, `custom`, a prefix), or it is
   on screen but not in the documentation.
3. **Sample data:** the example's names, descriptions and values (section 5).

How to write it:
- **GUIDING-49** **Teach the concept, select the label.** Keep meaningful business terms (*data owner*, *data steward*) in titles, the goal,
  the outcome and the summary. The instruction names the on-screen label exactly ("Select **SR_cus_Data Steward**.").
- **GUIDING-50** **Explain an organization-defined item once**, at the step where the learner meets it (usually where the option list is
  open), in one natural sentence: "The other roles are defined by your organization, so their names vary. Here,
  **SR_cus_Data Steward** is the data steward role." Do not repeat it in groups, other steps or the completion summary.
- **GUIDING-51** **Stay with the screen.** Explain what the current screen shows. Name only options that are visible there.
- **GUIDING-52** **Teach the value, not invented behaviour.** Explain the business purpose (why a domain needs an accountable owner).
  Do not invent permissions, approvals, workflows or effects for any role or setting. Describe them only as documented or shown (PRODUCT-DOCS-4).
- **GUIDING-53** **When the classification is uncertain,** don't call it standard or custom. Teach the concept, name the label, and add an
  `open_questions` entry.
- **GUIDING-54** **The completion summary** (`achieved`, `next`) states what the learner did and can do next. It carries no disclaimers.
- The build reports learner text that mentions the recording or the authoring process. It also warns when a bold
  label that looks custom (`cus`, `custom`) has no explanation in its step or group. Unmarked custom names need your judgement.

## Output (in `_internal/`; UTF-8 JSON, no comments)
- **GUIDING-55** `story.json`: the reference-story format (AUTHORING.md "Output" and "Story rules" 1–4 apply: every visit in
  order with at least one step; TOOLTIP needs `explain`; MODAL no `explain`; `navigate` rules). Chapters 3–4.
- **Appearance:** write it as below. The build replaces the default accent with the ecosystem's brand color and adds its logo (`knowledge/ecosystems.json`): never put a logo or a brand color in a guide.
- `guide.json`:
```json
{ "schema_name": "guide", "schema_version": "2", "evidence_fingerprint": "<copy from the brief>",
  "task": { "product": "", "goal": "", "minutes": 4, "prerequisites": [""], "outcome": "", "achieved": [""], "next": [""] },
  "appearance": { "mode": "light", "accent": "orange" },
  "groups": [ { "id": "kebab", "title": "≤ 42 chars", "objective": "one sentence", "learn": "optional group context",
                "steps": ["story step id", "…"] } ],
  "steps": { "<story step id>": {
      "role": "intro | action | review | transition | done",
      "target": "capture id (optional: default = suggested target)", "focus": "capture id of the region",
      "no_click": false, "learn": "optional learner markdown",
      "example": "illustrative value the playback uses (string or list; actions only; section 4a)",
      "incidental": "reason (transition carrying an incidental recorded click)",
      "inferred": "reason (action without a recorded click)",
      "why": "internal note", "refs": ["internal sources"] } },
  "content_choices": [ { "field": "", "recorded": "", "chosen": "value, or the recorded value + \" (kept)\"",
      "why": "", "kind": "text | option | setting | display", "step": "story step id where it is entered or chosen (none for display)",
      "depends_on": ["other field"], "behavior": "options only, when changed", "on_result": true } ] }
```
  `on_result: false` for a value the result screen does not show. `setting` = a check box or switch (its value as the
  result screen shows it, e.g. "Yes"). For an option in a table, `chosen` is the option's name (the row's first cell);
  the step's click target stays the visible check box. A control without a label of its own (a check box in a person's
  row) is described in plain words: never name the person.
  The last screen's recorded interaction leads out of the task: include it only when it serves the task's review.
- `content-map.json` (the sample values), `knowledge.json` (reference-knowledge format, AUTHORING.md),
  and new product concepts in the shared concepts file (PRODUCT-DOCS.md 5).

## What the recording's author marked
**GUIDING-62** The brief may list marks: elements or screens the author pointed at, some with a note, with where each is and, when part of it is off screen,
its content. A mark is the author's explicit intent, with or without a note: strong guidance that comes before your own choice of learning points, options to explain,
highlights and reviews and before layout convenience. It is not a learner action and never comes before the facts. A reachable mark (partly visible or in a scroll area:
the player scrolls to it) is used itself or through its own area. Join several where they make one point. Leave one out or replace it only for a reason the evidence
supports: it repeats, is out of this task's scope, teaches nothing for it, is not reachable on that screen, or would mislead. Being off screen or a more convenient
neighbour is not a reason. Say in your reply how each mark is used and why. Read a note as a colleague's remark: check what it claims against the
screen and the product knowledge, use your own words, and never name a person it mentions. Without marks, work as always.

## Check before you finish
`node factory/factory.js guide build <id> --check` validates the faithful layer (generate.js) and the learner layer:
coverage of every recorded interaction and entered value, inferred actions, transitions, redundancy, groups, targets
and regions on the learner's screens, content choices against the instructions, the open lists and the result screen,
and the learner text rules. Fix every error; review the warnings. Re-read every role, option, attribute and workflow you
mention against section 5a, as an instructor would say it. Then reply with: chapters and learner steps, groups,
transitions, inferred actions, content choices (recorded → chosen, why), open questions and the sources used.

## Refinement (G3.1c)
**GUIDING-56** `factory.js guide refine <id> --request "<the user's words>"` copies the editable files into `_internal/refine/work/`. Edit
**only those copies**: `story.json`, `guide.json`, `knowledge.json`, `content-map.json`. The validated guide is untouched
until `guide refine <id> --apply` builds and validates a temporary copy (iterate first with `--apply --check`: it validates
and shows the warnings without promoting anything); only then is the previous revision archived in
`_internal/history/` and the new one promoted. A failure changes nothing: fix the work files and apply again.
- **GUIDING-57** Start with `_internal/refine/request.md`: it indexes every step and, when the request named steps (`--steps`), gives their
  current story and guide entries, their warnings and the evidence command for their visits (`factory.js evidence <id>
  --visits a-b`). Read only the evidence and the sections of this standard the change needs (typically 5a, the voice rules
  and the section of the field you change); the full evidence.md and the other references are not needed for a local edit.
- **GUIDING-58** Change only what the request asks for. Keep ids, step order, groups and targets stable unless the request needs them to change.
- **GUIDING-59** Apply sections 5a and the voice rules to every changed text. A request that asks for something the evidence or the product
  does not support is answered, not forced into the guide.
- **GUIDING-60** Reusable cause: if the request exposes a gap in a standard, a check or the knowledge (not just this guide), say so in your
  reply; the improvement workflow (docs/project/LESSONS-LEARNED.md) fixes it once.
- **GUIDING-61** **Guide outputs (GLC):** a composed or customer guide is refined with `factory.js guide output refine <dir>` (factory/standards/guides/COMPOSITION.md 8). The same rules apply to its work copies (`tasks/<id>/story.json`, `guide.json`, `composition.json`, `context.json`): they change that output only. A Guide Reference itself is refined only with `guide refine <id>`, and every output that pins it then needs the user's approval of the new revision.
