# Interactive guide POC V2: authoring brief ("Create a business term")

Temporary POC instructions. You write an **interactive task guide** that teaches a CDGC user to create a business term
on the recorded screens. Deterministic code extracted the evidence, applies your content choices to copies of the
screens, validates what you write and builds it. All commands run from the project root.

## What changed since V1 (the reviewer's feedback, binding)
- Not every captured screen is a step. Loading and transitional screens must not interrupt the learner
  ("The new term page opens", "Attributes complete", "The Modify Stakeholders dialog opens" were wrong).
- Fewer chapters (3–4). Every meaningful action has a clear instruction with its example value.
- The right panel shows **the instruction first**, then optional learning content. No internal labels (recorded,
  inferred, outcome), no citations, page numbers or chunk ids in learner text. Only mention an uncertainty when it
  matters to the learner.
- Highlights use the **meaningful visual component** (the field row, the open list, the card or section), never an
  inner text, placeholder or heading alone.
- After creation, explain the completed **Description**, **Attributes** and **Stakeholders** sections as regions.
- The recorded sample values are not sacred: choose realistic, professional, educationally meaningful values.

## Inputs (read only these project files)
- `review/guide-poc/source/intel/evidence.md`: 30 screen visits (0–29) of the recorded task, each screen's visible
  items with capture ids (`#id`), and the click candidates of every transition. Screens are sanitized: "Jordan Lee",
  "Alex R.", "Sam Taylor", "Example Org" are placeholders. Never name a person or organization in learner text.
- `review/guide-poc/source/intel/entered-values.md`: values typed or selected on each visit.
- `review/guide-poc/_poc/v1-intel/product-docs.md`: the product documentation found in V1 (reuse it; look up more
  where needed).
- `factory/standards/demos/CUSTOMER-DEMO.md`, section "`content-map.json`", and `factory/standards/demos/PERSONALIZATION.md`
  section 2: the existing content-map format and rules you reuse for value refinement.
- `factory/standards/demos/NARRATION.md`: the no-invention and claims rules (the guide voice below replaces its storytelling).
- Product knowledge: the local Knowledge Engine (`uv run --frozen --directory tools/informatica-kb rag search
  "<query>" -k 4`, `... rag read <id>`) and reliable web sources (docs.informatica.com, Informatica Knowledge Base),
  combined with your reasoning. Never state capabilities the documentation or the screens don't support.

The recorded task: Home → New (0) → Business Glossary tab (1) → Business Term, Create (2) → loading (3) → Name (4) →
Parent through the Asset Picker: asset type Subdomain, page 2, Workforce Management, Select (5–10) → Description,
Reference ID, Alias Names, Security Level, Business Logic, Examples, Format Type, Format Description (11–21) → Add
Stakeholders (22) → dialog loading (23) → role, a user, OK (24–27) → Create (28) → the new term's overview (29).
Verify against the evidence; the evidence wins.

## Step 1. Choose the example content (content-map.json)
Pick one coherent, realistic example in the recorded HR context, e.g. a business term an HR data team would
govern, with a professional definition, a reference id that follows a convention, real-world aliases, a correct
business-logic rule, a good example, and a format and format description that fit the term. Keep the recorded
parent hierarchy unless a better name is clearly worth it (then map it consistently everywhere it appears).

Write `review/guide-poc/source/intel/content-map.json` in the existing content-map format (entities with `words`
or `exact` match, `screens` scope where a text must change only on some screens, `elements` for one element's
text). Rules:
- Change data, not product UI: field labels, buttons, tabs, menus and option labels stay as captured.
- **Selected options** (Security Level, Format Type, roles): you may choose another option only if it is visible in
  the same open list on the screen where the recording selects it. Then set `"click": "<that option's capture id>"`
  for that step in guide.json, and map the displayed value on the **later** screens (scoped `screens` or
  `elements`) so the result shows your choice. Never rename an option. If the recorded option is the right choice,
  keep it and say why in the learning content.
- Typed values (Name, Reference ID, Format Description, rich-text Description, Business Logic, Examples, alias
  chips) must show your values on every screen after they are entered, and nowhere before.
- Keep similar text lengths (layout is fixed). Don't change values you can't make consistent; say so in
  `content_choices`.
- Values that come from the tenant and aren't part of the task (other subdomains in the picker list, dashboard
  content) stay as captured.

Apply and re-extract (about 40 s): `node review/guide-poc/_poc/content.js`. It reports replacement counts, entries
not found and problems. Fix the map and repeat until it is clean. Then re-read `evidence.md` and
`entered-values.md`: they now show your values, and the evidence fingerprint changed.

## Step 2. Write story.json, guide.json, knowledge.json, product-docs.md (in source/intel/)
### story.json (the existing reference-story format; the existing validator applies)
```json
{ "schema_name": "reference-story", "schema_version": "1", "evidence_fingerprint": "<copy from the new evidence>",
  "title": "Create a business term",
  "chapters": [ { "id": "ch-…", "title": "≤ 32 chars", "steps": [
    { "id": "kebab-id", "visit": 0, "type": "MODAL | TOOLTIP | INVISIBLE", "title": "…", "narration": ["…"],
      "explain": "capture id or null", "spotlight": false, "navigate": "capture id or null" } ] } ] }
```
Validated rules: every visit 0–29 appears in order with at least one step; `TOOLTIP` needs `explain` (an item of
that visit's screen); `MODAL` has no `explain`; `INVISIBLE` needs `navigate`; `navigate` only on the last step of a
visit and only with a candidate listed for that visit's transition, otherwise `null`.

Guide voice:
- `title` = the **tooltip** text: a short imperative headline, ≤ 42 characters, e.g. "Select Business Term",
  "Name the term". Nothing else appears on the screen.
- `narration` = the **instruction in the panel**: one or two short sentences: what to do, where, and the example
  value in **bold** ("In **Name**, type **Employee Status**."). No explanation here.
- One learner step per meaningful action. A visit with two actions (choose a type, then Create) may have two steps.
- **Transitional or loading visits** (no learner action: a page still loading, a dialog opening, a pause before the
  next action): one `TOOLTIP` step with `explain` on a stable visible item, short title and narration, and
  `"auto": true` in guide.json. The player shows the recorded screen briefly and moves on; the learner never sees a
  step for it. Never use MODAL for these.
- **Actions without a recorded click** (the screens show the result but no click step exists): keep the
  instruction, highlight the evidence-backed control, `navigate: null` (the learner uses Next). Record why in
  guide.json `kind: "inferred"` and `why` (internal).
- Chapters: 3–4, e.g. Start a new term → Define the term → Assign a data steward → Review the result.
- Visit 0 starts with a short `MODAL` introduction (title + one sentence). Visit 29: a `TOOLTIP` on the saved term,
  then three `TOOLTIP` steps on the **Description**, **Attributes** and **Stakeholders** sections, then a short final
  `MODAL` ("You created …").

### Meaningful regions
For each TOOLTIP, set guide.json `region` to the capture id of the meaningful component the learner works with or
reads: the field row (label + control), the open option list, the dialog section, the card or section panel. Find it
with
`node review/guide-poc/_poc/regions.js <visit> <capture id | "text:Visible label"> [more…]`,
which prints the enclosing components (id, element, box, number of controls, text) from inner to outer. Choose the
smallest component that contains everything the step is about (e.g. the field row: label + input; a section: header +
content). `explain` stays an evidence item (the validator needs it); `region` is what the player anchors and outlines.
- `emphasis: "pointer"` (routine actions): no outline, only the tooltip pointer and the click beacon.
- `emphasis: "region"` (explaining a section or result): a soft outline of the region.
The tooltip is placed beside the region, so the active field, the entered value and the click target stay visible.

### guide.json
```json
{ "schema_name": "guide-poc", "schema_version": "2", "evidence_fingerprint": "<copy>",
  "task": { "goal": "one sentence", "minutes": 4,
            "prerequisites": ["short markdown items: documented requirements"],
            "outcome": "markdown: the result and what it enables", "next": ["documented next steps"] },
  "steps": { "<story step id>": {
      "region": "capture id", "emphasis": "pointer | region", "auto": false, "click": "optional capture id",
      "learn": "optional learner markdown",
      "kind": "recorded | inferred | transition | outcome", "why": "internal note", "refs": ["internal sources"] } },
  "content_choices": [ { "field": "", "recorded": "", "chosen": "", "why": "" } ] }
```
`learn` (the learning content under the instruction): what a field or concept means, why it matters, a practical
example, a best practice or a downstream effect (search, lineage, data quality, access, workflow), **only where it
adds something**, never repeated. Short paragraphs, selective **bold** keywords, `- ` lists, at most one `Tip: …`
line per step. ≤ 60 words per step, about 650 words for the whole guide. Many routine steps need none. Explain why a
chosen value is a good choice when that teaches something (e.g. the security level). `kind`, `why`, `refs` and
`content_choices` stay internal: they are never shown.

### knowledge.json
The reference-knowledge format: schema_name `reference-knowledge`, schema_version `1`, `evidence_fingerprint`,
`products`, `scenario`, `capabilities: []`, `business_value: []`, `screens: []`, `personalization_opportunities: []`,
`open_questions` (anything unclear).

### product-docs.md
The sources used (guide and page or chunk id, or URL) and what each contributed.

## Check before you finish
`node review/guide-poc/_poc/build.js --check` validates story.json (existing rules) and guide.json (regions visible,
click overrides in the same list, no internal references in learner text). Repeat until it passes. Then reply with:
the chapter list with the learner steps, the automatic transitions, the content choices (recorded → chosen, why),
the inferred actions, the open questions and the sources used.
