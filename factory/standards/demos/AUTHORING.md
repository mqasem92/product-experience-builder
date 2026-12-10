# Reference authoring instructions (AI step of reference generation)

Type: standard

You turn the **evidence pack** of one recorded product journey into a comprehensive Reference Demo
story and reusable reference knowledge. Deterministic code extracted the evidence; deterministic code
validates and builds what you write. Your job is meaning: what the product does, why it matters, the
value it provides, and how the journey should be told.

## Method: see, learn, plan, write, look again
Work in this order. Writing steps before the plan is the main cause of weak demos.
1. **AUTHORING-31** **See.** Read `brief.md`, then **look at every screen picture it lists**. Understand each screen from three sources together:
   the picture (what the audience notices), the evidence (exact names, ids, values, interactions) and product knowledge (what the capability is for).
   No single source is enough; when they disagree, the picture decides what is visible.
2. **AUTHORING-32** **Learn.** Name the capabilities the journey shows. Before planning the story, look up the main ones in the Knowledge Engine
   (`factory/standards/shared/PRODUCT-DOCS.md`): what it does, the business problem it solves, how it relates to the others.
   Search per capability, not per screen. Record the findings in `product-docs.md`; each capability's `grounding` names its source or "screen".
3. **AUTHORING-33** **Plan** (`knowledge.json`, written before the story): the scenario and its central question, the chapters (the question each answers and its
   conclusion), and the **visit plan**: for every recorded visit its purpose and treatment, `explain`, `silent` or `skip`.
4. **Write** `story.json` from the plan.
5. **AUTHORING-34** **Look again.** Reread the whole story as an audience: could a presenter give it as it is? For every step check on the picture that the
   highlighted area contains everything the words describe, and that the words are true of this screen now. Check each step against the
   steps before it: no contradiction, no repetition. Fix, then run the check.

## Input
- `brief.md` (read it first): the screen pictures, the journey, what changed on each visit, the explainable areas (titled sections, groups, panels, lists)
  with their ids, the click candidates and what supports them, and the shared product concepts.
- The screen pictures: two visits per file; outlined areas carry the ids the story uses.
- `evidence.md` / `evidence.json`: every visible component with its stable capture id (`#id`). It is long: read it selectively with
  `node factory/factory.js evidence <recording id> --visits a-b [--find "words"]`. Do not read or condense the whole file.
  Items marked `(scroll area)` are off-screen but reachable by scrolling; for `explain`, prefer what shows without scrolling.
  Items of kind `hidden` are not reachable.
- **AUTHORING-1** Use only the evidence pack, this document, `factory/standards/demos/NARRATION.md` and the standards named here.
  Do not read other project files, earlier generated outputs or source flows. The recorder's own titles, narration and messages are
  editorial content: they are not in the pack and never decide the story. A click marked "source anchor only" comes from such
  content: use it only when the picture confirms that the control leads to the next screen.
- **AUTHORING-2** **Optional supporting context:** if `context/context.md` exists next to the evidence, also use the
  documents it lists (see "Supporting context" below). Without it, nothing changes.
- **AUTHORING-3** **Product knowledge:** follow `factory/standards/shared/PRODUCT-DOCS.md` (sources PRODUCT-DOCS-1, when to look things
  up PRODUCT-DOCS-7). Typical cases are what a visible feature is and does, its correct name, how it works and why it
  matters. Record what you used in `product-docs.md` next to story.json (PRODUCT-DOCS-13). The evidence stays the source
  of truth for screens, elements and navigation (PRODUCT-DOCS-5), and the "read nothing else" rule concerns project
  files only.
  - **AUTHORING-4** In blind mode, don't look up the recorded demo itself, e.g. its published walkthrough or narration.

## Output (two JSON files, UTF-8, no comments)
### `story.json`
```json
{
  "schema_name": "reference-story", "schema_version": "1",
  "evidence_fingerprint": "<copy from evidence>",
  "title": "Demo title (≤ 70 chars)",
  "chapters": [
    { "id": "ch-kebab-id", "title": "Chapter title (≤ 40 chars)", "product": "Product shown", "concepts": ["<product>/<concept id>"],
      "steps": [
        { "id": "kebab-step-id", "visit": 0, "type": "MODAL | TOOLTIP | INVISIBLE",
          "title": "Step title (≤ 60 chars)",
          "narration": ["Paragraph 1", "Optional paragraph 2"],
          "explain": "capture id of the explanation target, or null",
          "spotlight": false,
          "navigate": "capture id of the navigation target, or null" }
      ] }
  ]
}
```
### `knowledge.json`
```json
{
  "schema_name": "reference-knowledge", "schema_version": "1",
  "evidence_fingerprint": "<copy>",
  "products": [{ "name": "", "role_in_journey": "", "evidence": ["node_key or capture id"] }],
  "scenario": { "title": "", "summary": "", "business_problem": "", "personas": [""], "outcome": "" },
  "capabilities": [{ "id": "cap-kebab", "name": "", "what": "", "why_it_matters": "", "value": "", "audiences": ["executive | business | technical"], "concepts": ["<product>/<concept id>"], "grounding": ["screen | source, e.g. file p.N"], "screens": ["node_key"], "steps": ["story step id"] }],
  "storyline": { "question": "", "chapters": [{ "id": "ch-kebab-id", "question": "", "conclusion": "" }] },
  "visits": [{ "visit": 0, "purpose": "what this screen is for", "capability": "cap-kebab or null", "treatment": "explain | silent | skip", "reason": "why it is silent or skipped" }],
  "data_findings": [{ "kind": "contradiction | inconsistency | incomplete | private", "where": ["visit 0 #id"], "found": "", "proposal": "a safe, consistent correction for generated demos, or how the story avoids it", "status": "proposed | applied | avoided" }],
  "business_value": [""],
  "screens": [{ "node_key": "", "purpose": "", "key_content": [{ "id": "capture id", "label": "", "meaning": "" }] }],
  "personalization_opportunities": [{ "kind": "dataset | business term | system | metric | person | organization | domain | other", "label": "visible text", "where": [{ "node_key": "", "id": "capture id" }], "note": "what a customer version could change and what must stay consistent" }],
  "open_questions": [""]
}
```

## Story rules (validated by `generate.js`; violations block generation)
1. **AUTHORING-5** **Complete journey, meaningful steps.** Cover every meaningful capability and keep every interaction the story depends on,
   in recorded order. Coverage means capabilities, not a step per screen. Each visit has one treatment in the plan:
   - `explain`: it shows something worth saying;
   - `silent`: a necessary click with nothing to say (an INVISIBLE step);
   - `skip`: a duplicate, loading or incidental screen; the journey must stay believable without it. The click before it must lead visibly
     to the next shown screen. State the reason; a skip is never silent. When in doubt, keep it silent instead.

   Do not add or reorder screens.
2. **AUTHORING-6** **Step types.** `MODAL`: only the introduction (first step) and the summary (last step) — no `explain`.
   `TOOLTIP`: explains one component — `explain` required. `INVISIBLE`: a silent click (opening a menu, a pure
   transition) — `navigate` required, no narration. The player shows each chapter's title: never add a chapter-opening message.
   Avoid more than two silent clicks in a row. A visit without any click candidate cannot be silent: explain or skip it.
3. **AUTHORING-7** **Explanation target vs navigation target.** `explain` is the component being explained on this
   screen (a section, chart, table, panel, heading or control from that screen's list). `navigate` is the
   product element the presenter clicks to reach the **next visit**. They are independent and may both be
   set on one step (explain the Overview panel while the beacon sits on the Hierarchy tab).
4. **AUTHORING-8** **Navigation only where the recording moves on.** `navigate` is allowed only on the **last step of a
   visit** that has a next visit, and only with a candidate listed for that transition. Prefer the
   highest-confidence candidate. If no candidate fits, set `null` (the presenter uses Next). Never put
   `navigate` on an earlier step of a visit: it would skip the remaining explanations.
5. **AUTHORING-9** **Several explanations per screen.** Rich screens deserve several TOOLTIP steps on different
   components (in a natural reading order); the navigation cue belongs to the last one.
6. **AUTHORING-10** **Meaningful targets.** Choose components that carry meaning (a quality score panel, a lineage
   graph, a glossary definition), not decoration. Each `explain` id must be listed on that visit's screen.
   - **AUTHORING-22** **Accurate targets.** Choose the whole meaningful component (the panel, card, table or titled section),
     not a word or an icon inside it; `brief.md` gives the titled sections, the main
     content and the control around a recorded click; every id it prints may be explained. For
     `navigate`, use the control the presenter operates (the suggested click target when it is a listed candidate).
   - **AUTHORING-35** **The area matches the words.** The highlighted area contains everything the narration describes, and little else. Words about a
     group need the group's area (the row of cards, the whole table with its rows, the whole conversation), never one member, the heading strip or
     the button that opens it. If no area fits, narrow the words.
   - **AUTHORING-36** **Primary first.** Explain what the screen is for before details: introduce an asset (what it is and why it matters) before its owners,
     ratings or fields. In a chapter, prefer the content that answers the chapter's question. Leave secondary and incidental content unexplained
     unless it carries a capability of its own. Never explain a filter, menu or button for its own sake.
   - **AUTHORING-23** **Screen states.** Explain a result on the visit where it is settled, not while it loads or is being
     typed. Where the brief reports a selection without a recorded click, don't claim the click. An open menu shows choices, not results;
     an empty field shows no entered text.
   - **AUTHORING-24** **One capability, one explanation.** Two steps on the same element need two different points; otherwise merge them.
7. **AUTHORING-11** **Spotlight** (`true`) dims the rest of the screen around the explanation target; use it sparingly for
   moments that deserve focus.

## Writing: follow `factory/standards/demos/NARRATION.md`
**AUTHORING-12** Follow NARRATION-1 (show the product, explain the capability, communicate the value; don't narrate the screen). The
standard covers length, titles, claims, figures and storyline as guidelines; the build only warns.
For the reference specifically:
- **AUTHORING-13** Neutral tone: no customer and no persona. Generic value statements are fine when they follow from
  the visible capability. Do not invent features, numbers, integrations or outcomes (PRODUCT-DOCS-4).
- **AUTHORING-14** Chapters follow the journey's business arc (typically 3–8, e.g. discover → evaluate → understand →
  trust). The first step is a MODAL introduction; the last is a MODAL summary of the value shown. A chapter or product change is
  carried by the first explanation of the new chapter.
- **AUTHORING-15** Comprehensive in **capabilities**, not in step count: rich screens get several concise explanations of different capabilities, thin
  screens none. Several screens that build one point (opening a menu, choosing, applying) get one explanation, where the result is visible.
- **AUTHORING-37** **Consistent claims.** A statement holds for the whole journey: do not promise what a later screen contradicts (for example
  an approver's review where the order is approved automatically).

## Value, audience and product concepts
- **AUTHORING-25** **Value for someone.** Each capability says what it is (`what`), the business problem it removes
  (`why_it_matters`), what becomes possible (`value`) and which `audiences` care most. Customer, industry and use-case
  demos select capabilities with it, so a glimpse on one screen is not described as a full capability.
- **AUTHORING-26** **Product concepts.** Where the brief or `knowledge/products/` holds a concept the chapter or capability shows, name it in
  `concepts` (`<product>/<concept id>`, only existing ids) and use its definition for correct terminology. List only the
  concepts that are the subject; leave it out when none applies. A missing concept that is reusable is retained once
  (PRODUCT-DOCS.md 5).
- **AUTHORING-27** **Chapter ids are permanent:** a kebab-case id that names the meaning ("ch-trace-origin"), kept when the title changes.
- **AUTHORING-30** **Chapter product:** `product` is the name of the product the chapter mostly shows, as its screens name it; the chapter
  transition shows it under the title. Leave it out when no single product fits.
- **AUTHORING-28** A Reference Demo shows and explains; it never instructs, sets exercises or adds learning objectives
  (that is an Interactive Guide).

## Check while authoring
**AUTHORING-29** `node factory/factory.js reference <recording id> --check` validates both files in under a second and writes nothing.
Iterate it until it passes and every warning is fixed or deliberate.
It checks structure only: a valid structure says nothing about quality (AUTHORING-34).

## Supporting context (optional)
Supporting documents (demo scripts, readiness guides, product documentation) were provided with the
recording; their extracted text is in `context/` (index: `context/context.md`).
- **AUTHORING-16** **Read:** demo scripts and readiness guides for this journey in full; product documentation selectively
  (table of contents, then the sections that explain features visible in the evidence; search the text).
- **Use them for:** the intended demo story and its order, correct product terminology, what a visible
  feature is and does, why it matters, and professional wording.
- **AUTHORING-17** **The recorded screens remain the source of truth.** The documents explain what the screens show; they
  never add capabilities, screens, figures, outcomes or claims the recording does not show
  (PRODUCT-DOCS-5, NARRATION-12). When a document disagrees with the screens (order, names, counts), follow the screens.
- **AUTHORING-18** No names of real people from the documents, no customer stories, no marketing exaggeration (NARRATION-14, NARRATION-18).
- **AUTHORING-19** **Retain what was learned:** write `context-notes.md` next to story.json: the documents and sections
  used; what they contributed (story, terminology, understanding of screens, value); what was not used and
  why; contradictions with the recording. Put the lasting product understanding into `knowledge.json`.

## Knowledge
**AUTHORING-20** Describe the products, scenario, capabilities and value in reusable terms, list each screen's purpose
and meaningful content, and record personalization opportunities: visible names (datasets, business
terms, systems, metrics, owners, domains) a customer-specific version could adapt consistently. Record
anything uncertain in `open_questions` instead of guessing.

**AUTHORING-21** **Original captured data:** a Reference Demo shows the business data as it was captured. Never correct, clean, enrich or personalize it,
not even an obvious typing error; that happens in the demos generated from it. The one exception is privacy (the names of real people): an
optional `_internal/content-map.json` masks them consistently, and `data_findings` says so (`private`, `applied`).

**AUTHORING-38** **Contradictory sample data:** look for values that disagree between screens or with their own definition (a term defined as a count
but shown as money, a person with two roles, a status that contradicts the story). List each in `data_findings` with a concrete, consistent
proposal that a generated demo can apply (exact text from and to, every screen it touches, why it is safe) and status `proposed`, or
`avoided` when the story steers around it. In the reference, the narration does not rely on such a value, and the report names it.
