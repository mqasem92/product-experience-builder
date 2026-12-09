# Reference authoring instructions (AI step of reference generation)

Type: standard

You turn the **evidence pack** of one recorded product journey into a comprehensive Reference Demo
story and reusable reference knowledge. Deterministic code extracted the evidence; deterministic code
validates and builds what you write. Your job is meaning: what the product does, why it matters, the
value it provides, and how the journey should be told.

## Input
- `evidence.md` (read this; `evidence.json` holds the same data in full). It lists, per captured screen,
  the visible components with stable capture ids (`#id`), the recorded sequence of screen visits, and
  for every screen change the navigation-target candidates with their evidence and confidence.
  Items marked `(scroll area)` are off-screen in the captured state but reachable by scrolling; the player scrolls
  them into view, so they are valid targets (typically click targets in lists and dropdowns). For `explain`, prefer
  what the screen shows without scrolling. Items of kind `hidden` are not reachable on that screen.
- `brief.md` (read it first): the journey at a glance, screen states (settled, loading, selections without a recorded click),
  the recorded click of each visit with the control and region around it, the titled sections of each screen, and the shared
  product concepts the screens show.
- **AUTHORING-1** Use only the evidence pack (evidence.md and brief.md), this document and `factory/standards/demos/NARRATION.md` (the narration standard).
  Do not read other project files, earlier generated
  outputs or source flows. If the pack has a "Source context" section, you may use it as hints; it may be
  incomplete or wrong, and the story must stand on the screens themselves.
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
    { "id": "ch-kebab-id", "title": "Chapter title (≤ 40 chars)", "concepts": ["<product>/<concept id>"],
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
  "capabilities": [{ "id": "cap-kebab", "name": "", "what": "", "why_it_matters": "", "value": "", "audiences": ["executive | business | technical"], "concepts": ["<product>/<concept id>"], "screens": ["node_key"], "steps": ["story step id"] }],
  "business_value": [""],
  "screens": [{ "node_key": "", "purpose": "", "key_content": [{ "id": "capture id", "label": "", "meaning": "" }] }],
  "personalization_opportunities": [{ "kind": "dataset | business term | system | metric | person | organization | domain | other", "label": "visible text", "where": [{ "node_key": "", "id": "capture id" }], "note": "what a customer version could change and what must stay consistent" }],
  "open_questions": [""]
}
```

## Story rules (validated by `generate.js`; violations block generation)
1. **AUTHORING-5** **Complete recorded journey.** Every screen visit appears, in recorded order, with at least one step.
   `visit` numbers never decrease and never skip. Do not add screens, reorder visits or drop a visit.
2. **AUTHORING-6** **Step types.** `MODAL`: introduction, chapter opening, transition or summary — no `explain`.
   `TOOLTIP`: explains one component — `explain` required. `INVISIBLE`: only a click cue (rare; e.g. a
   pure transition) — `navigate` required, short narration optional.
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
   - **AUTHORING-23** **Screen states.** Explain a result on the visit where it is settled, not while it loads or is being
     typed. Where the brief reports a selection without a recorded click, don't claim the click.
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
  trust). The first step is a MODAL introduction; the last is a MODAL summary of the value shown.
- **AUTHORING-15** Comprehensive in **coverage**, not in length: every recorded visit gets its steps, and rich screens
  get several concise explanations of different capabilities. Audience-specific selection happens
  later.

## Value, audience and product concepts
- **AUTHORING-25** **Value for someone.** Each capability says what it is (`what`), the business problem it removes
  (`why_it_matters`), what becomes possible (`value`) and which `audiences` care most. Customer, industry and use-case
  demos select capabilities with it, so a glimpse on one screen is not described as a full capability.
- **AUTHORING-26** **Product concepts.** Where the brief or `knowledge/products/` holds a concept the chapter or capability shows, name it in
  `concepts` (`<product>/<concept id>`, only existing ids) and use its definition for correct terminology. List only the
  concepts that are the subject; leave it out when none applies. A missing concept that is reusable is retained once
  (PRODUCT-DOCS.md 5).
- **AUTHORING-27** **Chapter ids are permanent:** a kebab-case id that names the meaning ("ch-trace-origin"), kept when the title changes.
- **AUTHORING-28** A Reference Demo shows and explains; it never instructs, sets exercises or adds learning objectives
  (that is an Interactive Guide).

## Check while authoring
**AUTHORING-29** `node factory/factory.js reference <recording id> --check` validates both files in under a second and writes nothing.
Iterate it until it passes and every warning is fixed or deliberate.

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

**AUTHORING-21** **Baseline sample content:** a newly authored or explicitly refined Reference Demo gets a baseline
`content-map.json` that cleans and enriches the business content on its screens, following
`factory/standards/shared/SAMPLE-CONTENT.md` (product labels, technical identifiers and configuration stay as recorded).
Existing Reference Demos are not regenerated for it.
