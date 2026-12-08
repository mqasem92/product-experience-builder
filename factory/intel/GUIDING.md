# Guide authoring standard (AI step of a Guide Reference, G2)

You turn one recorded product task into an **interactive guide** (Coach): the learner performs the task on the
recorded screens, one meaningful action at a time, with a short instruction and, where it helps, learning content.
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
- `factory/intel/NARRATION.md` (no invention, claims and figures; the guide voice below replaces its storytelling),
  `factory/intel/PRODUCT-DOCS.md` (product knowledge), `factory/intel/WRITING.md` (naming and capitalization), `factory/intel/SAMPLE-CONTENT.md` (sample content), and the
  section "`content-map.json`" of `factory/customer/CUSTOMER-DEMO.md` (the map format).
- The **recording world** (the recording's `_internal/catalog/content-map.json`, shown in the brief with the business
  content on this guide's screens): the shared sample values of every guide from this recording.
- Do not read other guides, earlier versions of this guide, demos or review folders: the guide stands on its evidence.
- The screens show the **recorded values** (improve them per section 5). Private data is already replaced by placeholders (people, organization);
  never name a person or organization in learner text.

## Product knowledge
Combine the local Knowledge Engine (MCP `informatica-docs`, or `uv run --frozen --directory tools/informatica-kb rag
search "<query>" -k 4`), reliable web sources (docs.informatica.com, the Informatica Knowledge Base) and your
reasoning (PRODUCT-DOCS.md). Look up what a field or option means, its documented effect and the permissions the task
needs. The evidence stays the source of truth for screens, elements and interactions. Record the sources in
`product-docs.md`; never cite them in learner text.

## 1. Understand the task, then design the learner steps
1. Read the outline. Name the task's goal and its 3–4 phases (chapters), e.g. start → define → assign → review.
2. Every recorded interaction (brief: "Recorded interaction") is **essential** unless it is clearly incidental
   (a focus click on an empty area, a scroll handle). Each essential one maps to **exactly one learner action** on
   its visit. An incidental one gets `"incidental": "<reason>"` on a transition step of that visit.
3. **Transitions**: a visit without a learner action (loading, a dialog opening after the previous click, a list
   loading) is one `TOOLTIP` step with `role: "transition"` (never MODAL). The learner never sees it.
4. **Actions without a recorded click**: when the screens show the effect (a newly selected state, a dialog that
   opens) but no click was recorded, add the action with `"inferred": "<reason: which screens show the effect>"`.
   The build accepts it only when the target is visible and the effect is visible on the recorded screens. Prefer
   `no_click: true` (the learner uses Next) when the effect is a default rather than a user action.
   **Preselected choices** (brief: "Preselected choice"): when a list shows an option as selected before a confirming
   click (Create, Select, OK), do not assume the default is right. When it is the task's choice, add an explicit
   learner action that selects it (`target` = that option, `inferred`: "shown selected; the next screens confirm
   it"), before the confirming action. Leave it out only with a reason in `why` (the build warns otherwise).
5. **One step per meaningful action, no redundancy**: never two learner steps on one screen with the same target.
   Opening a list and choosing an option are two actions (two visits); they often form a group.
6. **Review**: on the result screen, add `role: "review"` steps on the titled sections that show what the learner
   created (brief: "Sections"), then a final `MODAL` (`role: "done"`). Start with a `MODAL` intro (`role: "intro"`).

## 2. Targets and regions (anchor intelligence)
- `target` = what the learner clicks: the **meaningful control** of the recorded interaction (brief: "suggested
  target"), e.g. the list item rather than its inner text, the visible checkbox rather than its hidden input. For a
  chosen option, the option in the same open list. Omit `target` to use the suggested target.
- `focus` = the region the Coach outlines and places the panel beside: the **field row** (label + control) for form
  fields, the **open list** for options, the **section** for reviews, otherwise the control itself (brief: "region").
  Never an inner text, a placeholder, a heading alone, or a container covering most of the screen.
- `explain` in story.json must be an evidence item of that visit (generate.js rule); pick the same component or
  the closest listed item. `navigate` follows the AUTHORING.md rules (last step of a visit, a listed candidate).
- Ids in `explain` (story.json) and in `target` and `focus` (guide.json) are bare numbers (`"1050"`), never `#1050`.
- The approved Coach runtime places the cursor, pointer and panel from `target` and `focus`; do not describe
  positions in text.

## 3. Groups (Coach "one objective, several actions")
- A group bundles 2–6 **consecutive learner actions** of one chapter that serve **one learning objective** (e.g. "Set
  the parent": open the picker, filter by type, choose the subdomain, confirm). Give it `title` (≤ 42 characters,
  imperative) and `objective` (one sentence, internal).
- Group across screen states (a dialog opening and closing) when the objective is the same; do not group across a
  page navigation or unrelated objectives. Most routine single actions stay ungrouped.

## 4. Writing (guide voice)
- **Naming and capitalization follow `factory/intel/WRITING.md`:**
  - the task title (`story.json` `title`) and chapter titles are in Title Case ("Create a Glossary Domain", "Assign a Data Owner");
  - step and group titles, instructions and learning content are in sentence case;
  - product names, acronyms and native UI labels keep their official capitalization;
  - task and chapter titles don't repeat the product name.

  `guide build --check` warns about deviations.
- `title` (story.json) = the tooltip headline: imperative, ≤ 42 characters ("Choose the security level").
- `narration` (story.json) = the **instruction**: one or two short sentences, what to do and where, the control in
  **bold** and the value in **bold** after type/enter/add/select ("In **Reference ID**, type **BT-HR-017**.").
  No explanation in the instruction.
- `learn` (guide.json) = **learning insights: teach the product, not only where to click.** What the screen, field
  or concept is, why it matters, how the options differ, a realistic example, a best practice, a consideration or a
  downstream effect (search, lineage, data quality, access, workflow). Every important action deserves context,
  including the first one (e.g. what the New menu creates).
  - **In step with the screen:** explain what the learner sees on that step's screen. Introduce the options of a list
    on the step where they are visible, not one screen earlier (the build warns when a bold term is not visible).
  - **Structure, not dense text:** a one-line definition, then short sections under `### Heading` lines, e.g.
    `### Why it matters`, `### Understanding options`, `### Examples`, `### Best practices`; `- ` bullets; selective
    **bold** keywords; at most one `Tip: …` line. No filler: a routine step may have none.
  - Up to about 100 words per step (130 at most), about 1,000–1,300 words for the guide. Never repeat content.
  - **Groups:** `learn` on a group is the context shown across all its actions (what the sub-task achieves); the
    steps add only what is specific to them.
- `task` (guide.json): `product`, `goal` (one sentence), `minutes`, `prerequisites` (documented permissions or
  setup), `outcome` (the result and what it enables), `achieved` (3–5 short bullets with **bold** keywords: what the
  learner created) and `next` (2–3 actionable, documented next steps, each starting with a verb). The done step's
  narration is one short sentence: the completion screen shows the lists.
- No internal words in learner text: recorded, inferred, evidence, visit, capture id, page or chunk references.
  State an uncertainty only when it matters to the learner.

## 5. Sample content and configuration (`content-map.json`)
Follow `factory/intel/SAMPLE-CONTENT.md`: assess **all** business content on the guide's screens (brief: business
content inventory), not only the fields the task touches, and classify each string (native, technical, configuration,
business). Start from the recording world: copy the entries that apply to these screens, so an asset keeps the name
it has in related guides, then add this task's scoping:
- **Typed values** (names, ids, descriptions, rich text, chips) show the chosen value on every screen after they are
  entered (scope with `screens` or `elements`) and nowhere before. Keep similar lengths (fixed layout).
- **Choosing a different option** (a native or organization-defined option, a type, a role): only one listed in the
  **same open list** on the screen where it is chosen (brief: "open list … options"); set it as the step's `target`,
  map the displayed value on the later screens, and give `behavior`: why the recorded screens stay valid for it (no
  extra fields, dialogs or validation appear). If the recorded option is the best choice, keep it. A business option
  (a pre-existing asset such as a parent) is improved through the world's mapping instead, consistently everywhere.
- **Dependencies**: values that must agree (a format type and its format description, a name and its aliases) list
  each other in `depends_on`; choose them together.
- Every choice is listed in `content_choices` (internal). Don't change a value you cannot make consistent; keep it.

## 5a. Teach like a product instructor: native, organization-defined and sample content
You teach the product and its business concepts. The learner never hears about recordings, captures, evidence, briefs or
how the guide was made: no "the recording", "recorded", "captured", "this guide selects X because…".

Know what you are teaching. Every role, option, attribute, asset type, workflow and relationship you explain is one of:
1. **Native or standard:** a documented capability or predefined configuration (Knowledge Engine, `PRODUCT-DOCS.md`), or
   the product's fixed UI. You may describe what it does, as documented.
2. **Organization-defined (custom):** roles, attributes, asset types, workflows or option lists an organization sets up.
   Signs: the user says so (record it in `product-docs.md`), a marker in the name (`cus`, `custom`, a prefix), or it is
   on screen but not in the documentation.
3. **Sample data:** the example's names, descriptions and values (section 5).

How to write it:
- **Teach the concept, select the label.** Keep meaningful business terms (*data owner*, *data steward*) in titles, the goal,
  the outcome and the summary. The instruction names the on-screen label exactly ("Select **SR_cus_Data Steward**.").
- **Explain an organization-defined item once**, at the step where the learner meets it (usually where the option list is
  open), in one natural sentence: "The other roles are defined by your organization, so their names vary. Here,
  **SR_cus_Data Steward** is the data steward role." Do not repeat it in groups, other steps or the completion summary.
- **Stay with the screen.** Explain what the current screen shows. Name only options that are visible there.
- **Teach the value, not invented behaviour.** Explain the business purpose (why a domain needs an accountable owner).
  Do not invent permissions, approvals, workflows or effects for any role or setting. Describe them only as documented or shown.
- **When the classification is uncertain,** don't call it standard or custom. Teach the concept, name the label, and add an
  `open_questions` entry.
- **The completion summary** (`achieved`, `next`) states what the learner did and can do next. It carries no disclaimers.
- The build reports learner text that mentions the recording or the authoring process. It also warns when a bold
  label that looks custom (`cus`, `custom`) has no explanation in its step or group. Unmarked custom names need your judgement.

## Output (in `_internal/`; UTF-8 JSON, no comments)
- `story.json`: the reference-story format (AUTHORING.md "Output" and "Story rules" 1–4 apply: every visit in
  order with at least one step; TOOLTIP needs `explain`; MODAL no `explain`; `navigate` rules). Chapters 3–4.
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
      "incidental": "reason (transition carrying an incidental recorded click)",
      "inferred": "reason (action without a recorded click)",
      "why": "internal note", "refs": ["internal sources"] } },
  "content_choices": [ { "field": "", "recorded": "", "chosen": "value, or the recorded value + \" (kept)\"",
      "why": "", "kind": "text | option | setting", "step": "story step id where it is entered or chosen",
      "depends_on": ["other field"], "behavior": "options only, when changed", "on_result": true } ] }
```
  `on_result: false` for a value the result screen does not show. `setting` = a check box or switch (its value as the
  result screen shows it, e.g. "Yes"). For an option in a table, `chosen` is the option's name (the row's first cell).
  The last screen's recorded interaction leads out of the task: include it only when it serves the task's review.
- `content-map.json` (the sample values), `knowledge.json` (reference-knowledge format, AUTHORING.md),
  `product-docs.md` (sources and what each contributed).

## Check before you finish
`node factory/factory.js guide build <id> --check` validates the faithful layer (generate.js) and the learner layer:
coverage of every recorded interaction and entered value, inferred actions, transitions, redundancy, groups, targets
and regions on the learner's screens, content choices against the instructions, the open lists and the result screen,
and the learner text rules. Fix every error; review the warnings. Re-read every role, option, attribute and workflow you
mention against section 5a, as an instructor would say it. Then reply with: chapters and learner steps, groups,
transitions, inferred actions, content choices (recorded → chosen, why), open questions and the sources used.

## Refinement (G3.1c)
`factory.js guide refine <id> --request "<the user's words>"` copies the editable files into `_internal/refine/work/`. Edit
**only those copies**: `story.json`, `guide.json`, `knowledge.json`, `content-map.json`. The validated guide is untouched
until `guide refine <id> --apply` builds and validates a temporary copy; only then is the previous revision archived in
`_internal/history/` and the new one promoted. A failure changes nothing: fix the work files and apply again.
- Change only what the request asks for. Keep ids, step order, groups and targets stable unless the request needs them to change.
- Apply sections 5a and the voice rules to every changed text. A request that asks for something the evidence or the product
  does not support is answered, not forced into the guide.
- Reusable cause: if the request exposes a gap in a standard, a check or the knowledge (not just this guide), say so in your
  reply; the improvement workflow (docs/LESSONS-LEARNED.md) fixes it once.
