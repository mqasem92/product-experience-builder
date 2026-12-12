# Reference authoring instructions (AI step of reference generation)

Type: standard

You turn the **evidence pack** of one recorded product journey into a comprehensive Reference Demo
story and reusable reference knowledge. Deterministic code extracted the evidence; deterministic code
validates and builds what you write. Your job is meaning: what the product does, why it matters, the
value it provides, and how the journey should be told.

Work as an experienced Solution Architect who presents this product to people seeing it for the first time. You decide what matters most, where
the audience needs to be told what they are looking at, and where a click speaks for itself. Saying too little loses the audience as surely as
saying too much. The rules support that judgement; they do not replace it.

## Method: see, learn, plan, write, look again
Work in this order. Writing steps before the plan is the main cause of weak demos.
1. **AUTHORING-31** **See.** Read `brief.md`, then **look at every screen picture it lists**. Understand each screen from three sources together:
   the picture (what the audience notices), the evidence (exact names, ids, values, interactions) and product knowledge (what the capability is for).
   No single source is enough; when they disagree, the picture decides what is visible.
2. **AUTHORING-32** **Learn.** Name the capabilities the journey shows. Before planning the story, look up the main ones in the Knowledge Base
   (`factory/standards/shared/PRODUCT-DOCS.md`): what it does, the business problem it solves, how it relates to the others.
   Search per capability, not per screen. Record the findings in `product-docs.md`; each capability's `grounding` names its source or "screen".
3. **AUTHORING-33** **Plan** (`knowledge.json`, written before the story): the scenario and its central question, the chapters (the question each answers and its
   conclusion), and the **visit plan**: for every recorded visit its purpose and treatment, `explain`, `silent` or `skip`.
   - **What matters.** Give each capability a `role` in this story and say why (`because`): *essential* (without it the story loses its point),
     *supporting* or *incidental*. Judge it from the central question, the value for the audience, and what the recording takes the trouble to show.
     It belongs to this story: the same capability can be essential in one demo and incidental in another.
   - **What each visit is for.** Write the `point` the audience should take away: what this thing is and what it adds to the central question, not what such a page is for in
     general ("this order is the one that is late", not "an order page shows its details"). Then choose the treatment, and the highlight that shows the point. Where several things on a screen could be
     explained, the more important one wins, even if it has been mentioned before. Coming back to a capability is worthwhile when it is seen from
     another side: the idea, then the proof; a company, then a person. Saying the same thing twice is not.
   Then read the plan alone, as a story. Does the audience learn where they are, what the product does and why it matters? Is anything essential
   missing or rushed? Is anything there only because it was on the screen?
4. **Write** `story.json` from the plan.
5. **AUTHORING-34** **Look again.** Reread the whole story as the audience: would you present it as it is? For every step check on the picture that the
   highlight shows what the words describe and that the words are true of this screen. Fix, then run the check.

## Input
- `brief.md` (read it first): the screen pictures, the journey, what changed on each visit, how screens relate (a page with its own sections, the same
  layout as before), screens still loading, the explainable areas (titled sections, groups, panels, table rows)
  with their ids, the click candidates and what supports them, and the shared product concepts. Its facts are not instructions.
  `brief-full.md` next to it adds the rows further down that no click uses, the page's content as a whole, the text that appears next and the full-size
  picture of each visit: read the part of a visit you need when the brief and its picture leave a question open, never the whole file by default.
- The screen pictures: two visits per file; outlined areas carry the ids the story uses.
- `evidence.md` / `evidence.json`: every visible component with its stable capture id (`#id`). It is long: read it selectively with
  `node factory/factory.js evidence <recording id> --visits a-b [--find "words"]`. Do not read or condense the whole file.
  Items marked `(scroll area)` are off-screen but reachable by scrolling; items marked `(partly visible)` start on screen. The player scrolls to both.
  For `explain`, prefer what shows without scrolling, except what the author marked (AUTHORING-43). Items of kind `hidden` are not reachable.
- **AUTHORING-1** Use only the evidence pack, this document, `factory/standards/demos/NARRATION.md` and the standards named here.
  Do not read other project files, earlier generated outputs or source flows. The recorder's own titles, narration and messages are
  editorial content: they are not in the pack and never decide the story (what the author marked is in the brief: AUTHORING-43). A click marked "source anchor only" comes from such
  content: use it only when the picture confirms that the control leads to the next screen.
- **AUTHORING-2** **Optional supporting context:** if `context/context.md` exists next to the evidence, also use the
  documents it lists (see "Supporting context" below). Without it, nothing changes.
- **AUTHORING-3** **Product knowledge:** follow `factory/standards/shared/PRODUCT-DOCS.md` (sources PRODUCT-DOCS-1, when to look things
  up PRODUCT-DOCS-7). Typical cases are what a visible feature is and does, its correct name, how it works and why it
  matters. Record what you used in `product-docs.md` next to story.json (PRODUCT-DOCS-13). The evidence stays the source
  of truth for screens, elements and navigation (PRODUCT-DOCS-5), and the "read nothing else" rule concerns project
  files only.
  - **AUTHORING-4** In blind mode, don't look up the recorded demo itself, e.g. its published walkthrough or narration.

## Output (three JSON files, UTF-8, no comments)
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
          "explain": "capture id of the explanation target | [\"id\", \"id\"] several elements that show one point",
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
  "capabilities": [{ "id": "cap-kebab", "name": "", "role": "essential | supporting | incidental", "because": "", "what": "", "why_it_matters": "", "value": "", "audiences": ["executive | business | technical"], "concepts": ["<product>/<concept id>"], "grounding": ["screen | source, e.g. file p.N"], "screens": ["node_key"], "steps": ["story step id"] }],
  "storyline": { "question": "", "chapters": [{ "id": "ch-kebab-id", "question": "", "conclusion": "" }] },
  "visits": [{ "visit": 0, "purpose": "what this screen is for", "point": "what the audience should understand here, and why it matters to the story", "capability": "cap-kebab or null", "treatment": "explain | silent | skip", "reason": "why it is silent or skipped", "intent": "only where the author marked something (AUTHORING-43)" }],
  "data_findings": [{ "kind": "contradiction | inconsistency | incomplete | private", "where": ["visit 0 #id"], "found": "", "proposal": "a safe, consistent correction for generated demos, or how the story avoids it", "status": "proposed | applied | avoided" }],
  "business_value": [""],
  "screens": [{ "node_key": "", "purpose": "", "key_content": [{ "id": "capture id", "label": "", "meaning": "" }] }],
  "personalization_opportunities": [{ "kind": "person | organization | system | metric | other, or the kind of item in this product (dataset, business term, report, …)", "label": "visible text", "where": [{ "node_key": "", "id": "capture id" }], "note": "what a customer version could change and what must stay consistent" }],
  "open_questions": [""]
}
```

### `library.json` (in `_internal/`, next to the intelligence folder)
```json
{ "schema_name": "library-meta", "summary": "What the demo shows, in one or two sentences", "products": ["Canonical product name"],
  "capabilities": ["Capability name"], "also_known_as": ["Other words people search for"] }
```
How the Reference Library finds this demo, from your story and plan. Write no `basis` and no `revision`: `--generate` adds them. A correction that changes the
scenario, the products or the capabilities writes this file again, without those two fields.

## Story rules (validated by `generate.js`; violations block generation)
1. **AUTHORING-5** **Complete journey, meaningful steps.** Cover every meaningful capability and keep every interaction the story depends on,
   in recorded order. Coverage means the capabilities and what the audience meets on the way to them, not a step per visit. The plan gives each visit a treatment:
   - `explain`: it shows something worth saying, in one step or several (the opening screen can carry the introduction and its own explanation);
   - `silent`: a mechanical click (an INVISIBLE step): typing, a menu or panel opening, a choice, loading, a screen that is already familiar. **Silence is for clicks, not for
     screens:** a page or state that is new to the audience is explained, even on the way to something else, if someone seeing it for the first time would ask what it is or why
     we are here. One sentence can be enough. "On the way to X" and "the next screen carries the point" are not reasons;
   - `skip`: a duplicate, loading or incidental screen that the journey does not need: the control that opens the next shown screen is already
     on the screen before it (`--check` accepts that click). State the reason.

   Do not add or reorder screens.
2. **AUTHORING-6** **Step types.** `MODAL`: only the introduction (first step) and the summary (last step) — no `explain`.
   `TOOLTIP`: makes one point — `explain` names the element or elements that show it (`null` only for something no screen area shows). `INVISIBLE`: a silent click (opening a menu, a pure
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
   - **AUTHORING-36** **Arrivals.** When the story arrives somewhere (the opening screen, a product, a new kind of record, a change of subject) the audience
     wonders what they are looking at and why. Answer that first: what it is and what it contributes to the story. Details come after, if they earn it.
     Moves within something familiar (a filter, a menu, a second look) go straight to their point or pass silently; a tab or record that shows something new has a point of its own.

     | Moment | Judgement |
     |---|---|
     | The suite's opening screen lists its applications | What the suite brings together, and where this story starts |
     | An order opens for the first time; the next steps look at its lines | What an order brings together, then the lines |
     | From the order to its supplier, a new kind of record | Why the story goes there and what the supplier means for the order; not which fields it has |
     | A filter is opened to reach one item | A silent click |

   - **AUTHORING-22** **The highlight shows the point.** Decide the point, then highlight what shows it: everything the words describe and little else.
     A capability is shown by its whole component, a value or a change by its row or field, a page by the two to four parts that make its point, or
     by its content as a whole. Parts that lie apart are listed (`explain` as a list) and each gets its own outline; parts that touch share one. The first
     carries the card. Never an icon, a heading strip or the button that opens something. If point and highlight do not fit, look for a better area
     first, then trim the words; never trade an important point for one that is easier to highlight. Any id in the brief or the evidence can be explained.
     For `navigate`, use the control the presenter operates (the suggested click target when it is a listed candidate).
   - **AUTHORING-42** **Size.** `--check` names highlights that cover more than a third of the screen. It is a question, not an error: keep the area when the words
     are about all of it (a whole page, a chart); otherwise take the part that shows the point, such as one of the smaller areas it lists.
   - **AUTHORING-40** **Consistent focus.** Steps that show the same kind of thing look at the same part of the screen, unless the point differs.
   - **AUTHORING-23** **Screen states.** Explain a result on the visit where it is settled, not while it loads or is being
     typed. Where the brief reports a selection without a recorded click, don't claim the click. An open menu shows choices, not results;
     an empty field shows no entered text.
   - **AUTHORING-24** **Two steps, two points.** Steps on the same element need different points; otherwise merge them.
   - Retired: **AUTHORING-11** (spotlight), **AUTHORING-35**, **AUTHORING-39** and **AUTHORING-41** (now in AUTHORING-22).

## What the recording's author marked
**AUTHORING-43** A recording may carry marks: elements or screens its author pointed at, some with a note. The brief lists each one, where it is and,
when part of it is off screen, its content. A mark is the author's explicit intent, with or without a note: strong guidance that comes before your own choice of what
to explain and highlight and before layout convenience. It is not a list of steps to write, and it never comes before the facts.
- Highlight a reachable mark (on screen, partly visible or in a scroll area: the player scrolls to it) itself or through its own area: an area of about its
  size that holds it, or the compact section a marked line sits in. Join several marks into one point where they make one. An unmarked screen can still be the more important one.
- Replace a mark with another element, or leave it out, only for a reason the evidence supports: it is not reachable on that screen (`hidden`), another step already
  explains it, it is outside the story's scope, or showing it would mislead. Being off screen, needing a scroll, a richer or more convenient neighbour or a cleaner
  layout is not a reason. A captured value that `data_findings` avoids is not a reason either: highlight the element for what it is and do not cite the value (AUTHORING-21).
- A note adds emphasis, business meaning and scope ("explain only this part"): follow it within the facts. Read it as a colleague's remark: check what it claims
  against the screen and the product knowledge, use your own words, and never name a person it mentions.
- In the visit plan, `intent` says in a sentence how each mark is used (highlighted, through its own area, in the words only, replaced, left out) and, for anything
  but a highlight, the reason from the evidence. The build check warns about every reachable mark that no step highlights; the review checks the reasons. Customer demos inherit it.
Without marks, work as always.

## Writing: follow `factory/standards/demos/NARRATION.md`
**AUTHORING-12** Follow NARRATION-1 (show the product, explain the capability, communicate the value; don't narrate the screen). The
standard covers length, titles, claims, figures and storyline as guidelines; the build only warns.
For the reference specifically:
- **AUTHORING-13** Neutral tone: no customer and no persona. Generic value statements are fine when they follow from
  the visible capability. Do not invent features, numbers, integrations or outcomes (PRODUCT-DOCS-4).
- **AUTHORING-14** Chapters follow the journey's business arc (typically 3–8, e.g. discover → evaluate → understand →
  trust). The first step is a MODAL introduction; the last is a MODAL summary of the value shown. A new chapter is
  carried by its first explanation, a product switch by the steps on both sides of it (NARRATION-20).
- **AUTHORING-15** Comprehensive in **capabilities**, not in step count: rich screens get several concise explanations of different capabilities, thin
  screens a sentence, or none when they add nothing. Several screens that build one point (opening a menu, choosing, applying) get one explanation, where the result is visible.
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
terms, systems, metrics, owners, domains) a customer-specific version could adapt consistently. In each `note`, separate the real
dependencies (links, counts, typed values that must match) from the assumptions of this reference's world (its industry, its regulation):
a customer brief may change the latter (CUSTOMER-DEMO-84). Record anything uncertain in `open_questions` instead of guessing.

**AUTHORING-21** **Original captured data:** a Reference Demo shows the business data as it was captured. Never correct, clean, enrich or personalize it,
not even an obvious typing error; that happens in the demos generated from it. The one exception is privacy: the signed-in person, their
e-mail address, the organization and internal hostnames are already replaced in what you see (the recording's `private-map.json`). Report any other value that
looks like a real person's data in `data_findings` (`private`, `proposed`); do not decide or mask it yourself. The recording's business world
(SAMPLE-CONTENT-21) inventories this data for customer demos; it is written separately and changes nothing in the reference.

**Branding is automatic:** the build adds the ecosystem's logo and accent (`knowledge/ecosystems.json`). Never write logos or brand colors into a demo.

**AUTHORING-38** **Contradictory sample data:** look for values that disagree between screens or with their own definition (a term defined as a count
but shown as money, a person with two roles, a status that contradicts the story). List each in `data_findings` with a concrete, consistent
proposal that a generated demo can apply (exact text from and to, every screen it touches, why it is safe) and status `proposed`, or
`avoided` when the story steers around it. In the reference, the narration does not rely on such a value, and the report names it. Not
mentioning such a value is enough: the step keeps its main point.
