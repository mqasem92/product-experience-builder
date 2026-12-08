# Reference and customer intelligence

## Reference generation
Ingest authorized captures, inventory actual states and their visible semantic regions. Preserve original content, all meaningful recorded interactions and relative order. When an imported flow exists, use it as evidence; it is not necessarily an exhaustive recording. Do not invent missing states or assert all recorded clicks covered if only captures exist. If capture-only evidence is ambiguous, ask for minimal clarification or report unresolved target rather than invent. Keep every captured state available in the library. An unhighlightable action remains accessible via manual Next; no silent removal to satisfy QA. User-approved removals documented. Normal reference actions manual by default, no implicit shortening; routine transition cue may occur within same Next action without eliminating recorded interaction. The editor gives final control. Prepare reusable scenario knowledge from actual captured DOM and optional user context, including product capabilities, data hierarchy, labels/values, target refs, story beats and audience relevance. Use a documented schema and fingerprint, not previous generated outputs as format templates. Refresh when relevant capture/flow/content changes; avoid expensive repeated discovery.

**Optional supporting context (2026-12-05).** Documents in a `context/` folder next to the HARs (or added later with `factory.js context <id> [<folder>]`) are kept unchanged; `factory/intel/context.js` extracts their text once into `<intel>/context/` (cached by sha256, index `context.md`). The AI author uses them per AUTHORING.md "Supporting context" — screens remain the source of truth — and records provenance in `context-notes.md`, lasting understanding in `knowledge.json`. Without documents the workflow is unchanged.

## Customer workflow
1. Discovery: ask only missing essentials (customer, audience, desired duration/objective as appropriate); audience Executive, Business/Data steward, Technical, Mixed, Unknown. Native interactive questions when available; concise fallback. Optional website, business context, specific focus/avoidances, additional objectives, research permission; allow unknown/no preference. English default, avoid redundant questions; skip interview only if explicitly directed or all necessary inputs supplied. Test/edit commands don't require a customer interview.
2. Research: reliable public sources; verify organization/industry facts, keep provenance/date, distinguish known facts from illustrative assumptions. No invented internal systems, staff or claims. Reuse cached context only when appropriate; refresh if stale. Do not send sensitive capture data to external sources.
3. Scenario selection: use reference registry and semantic knowledge; one clear match auto-select, multiple genuinely suitable matches offer short choice, no match flag missing capture/new reference. Do not stitch unrelated journeys automatically. Keep complete independent A–Z journeys as reusable references.
4. Content discovery and personalization: use actual editable regions across screens and relationships; create coherent synthetic customer-relevant data hierarchy, terms, definitions, calculations, stakeholders/initials, dataset/system names, product and delivery labels, values and graph labels. Update recurring references consistently while preserving product controls and semantics. Real company facts grounded, all synthetic sample data disclosed. Natural-first writing: do not force industry phrases into generic UI comments. No simplistic uncontrolled global replace; scope patches by semantic identity, verify repeated/substring labels and no unintended control changes. Ensure example formulas and definitions agree. Preserve immutable source and independent demo-local content. Dashboard metrics/charts personalization remains to be validated; never claim unsupported changes.
5. Audience story: executive = business outcomes, trust, ownership, compliance and decisions; business/steward = capabilities and practical workflow; technical = relevant fields, options, rules and configuration; mixed balance; unknown defaults to full reference, no automatic skipping. Customer demos may omit entire irrelevant beats, not invent route or skip dependencies. Duration estimated from content, not fixed step count or speed rule; no artificial size ceiling. Explain meaningful regions, not click mechanics. Use captured existing enriched assets rather than creation tutorials by default; separate guide mode later.
6. QA and delivery: verify content/narration/graph consistency, source capture fidelity, all links/actions, independent output, offline HTML, editor and export. Report what changed, synthetic assumptions, omissions and limitations; deliver final standalone HTML and reproducible local source. User can revise without regenerating all content.

**Official product documentation (2026-12-07, optional).** The independent Knowledge Engine (`tools/informatica-kb/`, MCP `informatica-docs`) lets every AI step look up what a visible feature is and does. Standard: factory/intel/PRODUCT-DOCS.md (screens stay the source of truth; search by judgement; findings retained in `product-docs.md`).

**Cross-reference composition (2026-12-05).** When one reference is not enough, a customer demo may compose several, only after the user approves a composition plan: one sequential segment per reference, MODAL bridges at each product switch (no invented interactions or integrations), one persona and content map, all screens copied, references pinned and unchanged. Details: factory/customer/CUSTOMER-DEMO.md 3a and rule 7.

## Independence and reuse
Customer research may be shared across that customer's demos but each demo pins its own accepted reference revision and content. Reference edits do not silently modify existing customer demos, even on rebuild. New player changes can be adopted explicitly without changing approved content. No shared mutable pack as required dependency. Maintain self-contained schemas and workflows; test from clean workspace with no old outputs. AI semantic inference is not a substitute for deterministic data handling or actual visual validation.

## Implemented — M05.1 Reference Intelligence & Generation (accepted 2026-12-05)
Navattic (or any recorder) is a capture source only. The pipeline needs the captured screens and their recorded order; source titles, narration and chapters are optional context, never required.

```
extract.js  (deterministic, headless Chromium, offline)  → _internal/intelligence/evidence.{json,md}
AI author   (Claude, following factory/intel/AUTHORING.md) → story.json + knowledge.json
generate.js (deterministic validation + generation)        → _internal/flow.json, chapters.json, reference-knowledge.json, generation-report.md
build-demo.js / build-studio.js (unchanged, run by generate.js) → demo.html, studio.html
```
- **Evidence** (`factory/intel/extract.js`): renders each captured screen at its recorded viewport with all network blocked and inventories what is actually visible and not covered: sections (a heading and the largest container it titles), headings, charts, tables, navigation, tabs (with selected state), buttons, links (captured addresses), inputs, key text and values — each with its stable capture id, position and region. E-mail addresses are masked. Screen identity: page name, address path, selected tabs, headings, breadcrumb, open dialog.
- **Transition evidence**: for every recorded screen change, navigation-target candidates from (1) the recorded interaction on the last step of the screen visit (click beacons, click steps, and the step's anchor — recorders anchor the step on the clicked element), (2) a captured link to the next screen's address, (3) a control labelled like something that identifies the next screen and not the current one. Inner elements resolve to their enclosing clickable control; large panels are never click targets. Confidence: high when two kinds agree or the evidence is a recorded click or link; medium for a single anchor or label. No candidate → Next.
- **AI authoring** (`factory/intel/AUTHORING.md`; schemas `factory/schema/reference-story.v1` and `reference-knowledge.v1`): the author reads only the compact evidence (≈100–200 KB), never HAR bodies or previous outputs, and writes the storyline, chapters, step types, titles, business narration, explanation targets, optional spotlight, navigation targets, and reusable knowledge (products, scenario, capabilities with why/value, business value, screen purposes and key content, personalization opportunities, open questions).
- **Validation/generation** (`factory/intel/generate.js`): rejects stories that drop, reorder or invent screen visits, use targets not on the screen, put a navigation target anywhere but the last step of a visit (which would skip explanations), or use a navigation target without evidence for that transition; warns when a high-confidence click cue is unused. It places each beacon on the edge of its target that covers the least visible text, derives stable step ids from the story's step keys, and writes a separate reference folder (captures copied; originals untouched) with its own demo identity (`<source id>-ref`). The navigation beacon's action is Next, so it always lands on the recorded next screen.
- **Analyse once**: evidence is fingerprinted (captures, recorded sequence, mode, extractor version); `extract.js` skips work when unchanged, and `generate.js` refuses a story/knowledge written for other evidence. Normal builds never call the AI.
- **Explanation target vs navigation target**: the tooltip anchor (+ highlight, optional spotlight) explains a component; the beacon marks where the presenter clicks next. They are independent and often on the same step.

Command sequence for a recording folder (since M07.1 `recordings/demos/<id>`; everyday use: `factory.js reference <id>`, see WORKFLOWS.md):
```
node factory/intel/extract.js  --input recordings/demos/<id> --output <generated>/_internal/intelligence [--blind]
# AI author: follow factory/intel/AUTHORING.md → story.json, knowledge.json in the same folder
node factory/intel/generate.js --input recordings/demos/<id> --intel <generated>/_internal/intelligence --output <generated>
```

Player change (shared by every demo): a narration tooltip never hides a navigation beacon. Placement is unchanged unless the usual spot would cover a beacon; then the player tries the other sides and alignments, and as a last resort moves the tooltip the smallest distance that frees the beacon without covering more of the explained component. Verified: tooltip positions of the accepted 15- and 34-step demos are identical to before on every step in all four themes.

### Validation (M05.1, 2026-12-05)
Fixtures: `references/ref-poc-15step` and `references/ref-advanced-34step` (unchanged; checksums compared). Outputs: `review/m05.1/<id>-generated/` (demo.html, studio.html, `_internal/intelligence/`).
- **Blind test** (source titles, narration and chapters excluded): the evidence contains 0 source step titles, 0 narration sentences and 0 chapter titles. Each story was authored by a fresh AI session given only the evidence pack and AUTHORING.md.
- 15-step: 30 steps, 6 chapters, 12/12 visits in recorded order, MODAL 3 / TOOLTIP 27, 27 explanation targets, 9 navigation beacons out of 11 transitions (Next on 2, both without a reliable target, including the sign-in hand-over).
- 34-step: 54 steps, 6 chapters, 25/25 visits, MODAL 3 / TOOLTIP 51, 51 explanation targets, 20 beacons out of 24 transitions (Next on 4: 3 with no reliable target, 1 with a medium-confidence candidate the author did not use).
- Every navigation target agrees with the recorded interaction (9/9 and 20/20).
- Browser checks (`keynote`, `gallery`, `storyline`, `plain`; both demos; all pass):
  - every step renders and every explanation target is visible with its tooltip;
  - every beacon is on its element, visible and not covered;
  - every beacon click lands on the recorded next screen;
  - the screen sequence equals the recording;
  - no network requests and no page errors;
  - the Studio opens the generated reference.
- M01–M04 regressions with the changed player: player, shortcuts, href neutralisation, Studio editing, revert/import, preview, the save → build → reopen lifecycle and final offline HTML. All pass.
- **Not established by tests:** narration quality, storyline quality and visual quality need manual review.

### Limitations (M05.1)
- **Beacon covers text:** a few beacons overlap visible text, 1 of 9 on the 15-step demo and 2 of 20 on the 34-step demo. The least-overlap edge was chosen, but no edge was free.
- **Medium-confidence targets:** these rest on one anchor or label match and are recorded in the generation report.
- **Unverified assumptions:** a step such as "close the preview" is inferred from the screens; open questions are listed in knowledge.json.
- **Playwright Chromium is required** for extraction, which runs offline. The evidence pack is 100–200 KB of Markdown.
- **Personal names:** names shown in the captured product UI (owners, stewards, sign-in) remain visible on screen. Narration never repeats them.
- **Story changes:** a new story requires a new AI authoring pass. Editing the generated reference in the Studio works as for any demo; AI help for new steps is M05.2.

## Implemented — M05.2 AI Refinement & Validation (accepted 2026-12-05)
Refines part of an existing demo (reference or customer) at a natural-language request. It does not regenerate the demo, and the same AI rules apply as in M05.1.

**Workflow:** Edit in the Studio → **Save** (writes `edits/<id>.edits.json`) → ask Claude Code, for example "write the narration for my new steps" → Claude Code runs:
```
node factory/intel/refine.js brief --input <demo> [--missing | --steps 28,29 | --chapter 3] [--targets] [--request "…"]
# AI: follow factory/intel/REFINING.md → <demo>/_internal/intelligence/refinement/refinement.json
node factory/intel/refine.js apply --input <demo>        # writes the next revision, rebuilds demo.html + studio.html
```
No manual build is needed before or after.

- **Reads the latest saved edits file.** The demo it works on is the original flow plus the edits file, as `build-demo.js` and the Studio see it. The brief states the revision it used. Edits saved only in a browser (the Studio shows "browser only") are not visible to the command line, and the brief says so. Save to the edits file first. In browsers without file access, use Export edits into `<demo>/edits/`.
- **Brief** (`refinement/brief.md` + `brief.json`, deterministic):
  - the request and the whole current storyline;
  - each step in scope with its screen and its selected explanation target and beacons. A target picked in the Studio but not listed in the evidence is described by the listed items it contains or sits in;
  - the two steps before and after, navigation candidates when the next step changes screen, the screen's purpose, key content and capabilities from the knowledge, and the screen evidence of those screens only.
- **Scope:** `--missing` is the default. It selects steps with no narration or a placeholder title. `--steps` takes numbers or ids. `--chapter` covers the chapter title and its steps. Highlights and beacons change only with `--targets`.
- **Analyse once:** a demo with no evidence (an accepted reference, a future customer demo) is extracted once, offline, into its own `_internal/intelligence/`; later briefs reuse it. Nothing is read from other demos.
- **Apply** (deterministic):
  - **Rejects:**
    - steps or chapters outside the brief's scope;
    - fields other than title, narration and (with `--targets`) explanation target, navigation target and beacon position;
    - targets that are not on the step's screen;
    - e-mail addresses;
    - a brief or refinement written for an older revision, for example one taken before a later Studio save.
  - **Writes:** narration in the Studio's own form, in the edits layer `edits.steps[id]` (title, narration, selector, beacons). A navigation beacon keeps its id and action and gets the least-text edge, as in M05.1.
  - **Final check:** the demo before and after must differ only in the requested fields of the requested steps and chapter titles. Order, other steps, interactions and appearance must be unchanged; otherwise nothing is written.
- **Recovery and consistency:**
  - The previous revision is copied to `edits/history/<id>.edits.r<N>.json` before revision N+1 is written. `build-demo` also archives every revision it applies.
  - Each refinement is logged in `refinement/log/r<N+1>.json` (request, scope, changed steps, the AI's patch).
  - `_internal/intelligence/current-story.json` is rewritten as a snapshot of the demo as saved: chapters, steps, narration, targets with labels, and whether each step is original or added.
  - `reference-knowledge.json`, when present, links to that snapshot and receives any new key content.
  - The generation-time `story.json` stays as the record of the original AI authoring.
- **Studio:** studio.html is rebuilt with the refined revision. Opening or reloading it shows that revision, even when the browser still holds the previous one, because the newest revision wins. Saving from a Studio tab that stayed open on the old revision would overwrite the file. The refined revision stays recoverable in `edits/history/`.

### Validation (M05.2, 2026-12-05)
The test ran on an independent copy of the generated 34-step reference, `review/m05.2/ref-advanced-34step-refine-test/` (M05.1 outputs and accepted references unchanged; checksums compared).
1. **Studio edits**, automated as a user would work: three new steps (28 and 29 on the data-set Contains screen, 53 on the Retail Analytics Data overview), each with a picked explanation target and no narration. As in real use, the Studio picked the inner element under the click: #2580 and #2619 are not listed in the evidence; #6108 is. Also a manual title change on step 10. Save wrote revision 1.
2. **Brief** (`--missing`): exactly those 3 steps in scope, 52 KB. The unlisted targets were described by their contents, e.g. #2619 contains "Published" and sits inside the channel description.
3. **AI:** a fresh agent, given only REFINING.md and the brief, wrote the titles and narration ("Every field is a governed asset", "A published, approved definition", "One technical source behind the score").
4. **Apply:** revision 1 → 2, steps 28, 29 and 53 changed (title and narration), demo.html and studio.html rebuilt.
   - An independent comparison of the two revisions found: 57 steps in the same order; only those 3 steps differ, only in title and narration; chapters, every explanation target, every beacon and interaction, and the appearance are identical; the manual title on step 10 is kept.
   - Revision 1 is archived unchanged.
   - demo.html shows the new narration with tooltip and highlight on all 3 steps.
   - The Studio, with revision 1 still in browser storage, reopens at revision 2.
5. **Other requests and safeguards**, on a throw-away copy:
   - a chapter title only: 0 steps changed;
   - a highlight change with `--targets`: only that step's selector changed;
   - a step outside the scope, a target change without `--targets`, and a revision changed after the brief: all rejected with clear messages;
   - a demo without intelligence: evidence extracted once (≈6 s), reused next time (0.1 s).
- **Not established by tests:** the quality of refined narration needs manual review.

### Limitations and deferred (M05.2)
- **Command line only.** Refinement cannot read edits kept only in browser storage. Without File System Access (Safari, Firefox), Export edits is the way to share them.
- **Open Studio tab.** A tab left open on an older revision does not notice a refinement until it is reloaded.
- **Picked elements not in the evidence** are described by their neighbours. To use such an element as a new target, choose a listed id or pick it in the Studio.
- **Out of scope for refinement:** step type, step settings and adding or removing steps. Those stay in the Studio.
- **Deferred:** a natural-language skill wrapper (the M07 factory workflows), batch refinement across several demos, and a Studio-side indication that a newer file revision exists.

## Implemented — M06 Customer Demo Intelligence (accepted 2026-12-05)
"Generate a demo for <customer>" → Claude Code follows `factory/customer/CUSTOMER-DEMO.md`:
1. **Discovery:** one native interactive question set that asks only for what is missing: customer, audience, duration, storytelling style (product capability, persona-based, or "AI recommends"), persona (AI-created or described by the user), focus, objectives, website and context.
2. **Research:** public sources only. Facts carry a source and date; illustrative assumptions are kept separately. The result is saved in `customers/<slug>/customer.json`, which this customer's demos reuse.
3. **Selection:** `node factory/customer/customize.js library` summarises every reference in `references/demos/` with knowledge (scenario, products, personas, capabilities, chapters, personalizable content, full length). One clear match is used; several suitable references are offered; an uncovered scenario is reported with the closest journey and what is missing (no stitching).
4. **Pack, author, build:**
   - `pack` pins the reference revision (flow fingerprint, edits revision and hash, captures) and writes the AI's pack: request, customer facts, reference knowledge, full current storyline with step ids, screen changes with navigation candidates, an inventory of visible content strings (kind, screens, DOM occurrences), recurring hidden text and hidden person/organization names.
   - The AI writes `customer-story.json` (style, persona, scenario, chapters; steps `from` reference steps or new on an adjacent screen; titles, narration, optional explanation/navigation overrides) and `content-map.json` (entities: `from` → `to`, whole-word or exact, optional screens/except; element texts).
   - `build` validates and writes the customer demo.

**Validation in `build`:**
- **Rejected:**
  - reference steps out of order;
  - new steps on a non-adjacent screen;
  - navigation without a recorded route or candidate;
  - explanation targets not on the screen;
  - unknown audience and duration with any step omitted;
  - persona fields missing in persona style;
  - narration or titles that still use a reference name the screens no longer show;
  - e-mail addresses.
- **Navigation:** a recorded beacon is kept only where the next step shows the screen it led to; otherwise the presenter uses Next.
- **Warnings:** persona absent from a chapter; no "illustrative data" statement in the introduction; no scenario.

**Personalization of the captured product content** (`factory/customer/text.js`):
- Only text nodes and the attributes title, aria-label, placeholder, alt and value change, including shadow DOM. Markup, CSS, scripts, capture ids, layout and Informatica UI stay as captured.
- Lossless: a walk with no changes reproduces all 37 captures byte for byte.
- Matching is whole-word or exact, longest first, in one pass, scoped by screen or element. Every occurrence is logged in `replacements.json`.
- After personalization the screens are re-extracted (evidence of the customer demo itself). The report lists entities not found, visible reference names that remain, and product controls renamed.

**Independent customer demo** `outputs/demos/<customer>/<demo>/`:
- Contents: its own personalized captures, flow (`cust-…` id, stable `cs-…` step ids), chapters, evidence, `customer-knowledge.json` (the reference knowledge personalized through the same map, plus customer facts, persona, synthetic-content register, omitted steps), report, demo.html and studio.html (kind Customer).
- It never reads the reference again. Rebuilding it uses only its folder.
- Running `build` again reproduces from the pinned reference revision (byte-identical) and refuses if the reference was regenerated.
- Studio edits and AI refinement (`refine.js`, which now reads customer knowledge) work as for references.

**Entered values and private data (after review, 2026-12-05):**
- Search queries, form values and selected options live in input `value` attributes, which the screen evidence does not report.
- `text.js` now collects them deterministically. The pack lists them under "Entered and selected values", so the AI maps a query to match its personalized results.
- `build` reports every entered value before → after. It warns when one is unchanged although the content it matches was personalized (it caught stc's "sales" search beside telecom results).
- E-mail addresses in captured text or attributes are replaced automatically (content-map `email`, default `demo.user@example.com`); the capturing account's address was in a login field.
- The customer demo's source fingerprint now comes from its identity, pinned reference and step ids, not the content map. Content fixes and rebuilds therefore keep saved Studio edits valid (tested).
- Fixes applied:
  - stc: query "sales" → "revenue" on its 10 search screens; nothing else changed.
  - DEWA: the login field's address replaced.
  - Emirates NBD: rebuilt byte-identical.

### Validation (M06, 2026-12-05)
| Customer (public research) | Audience · duration · style | Reference selected | Result |
|---|---|---|---|
| stc, telecom, KSA | executive · 10 min · AI recommended capability | 34-step marketplace → catalog → lineage → quality | 30 steps, 5 chapters, ≈10 min; 25 mechanical steps omitted, 4 beacons → Next; 2,659 replacements (65 entities: data products, term + definition, domains, lineage sources, regions KSA/KW/BH, warehouse, people) |
| Emirates NBD, bank, UAE | business & stewards · 20 min · persona (AI-created: fictional regulatory reporting data steward) | same 34-step reference | 58 steps (54 kept + 4 persona moments), 6 chapters, ≈20 min; 3,359 replacements (99 entities: Exposure at Default, credit domains, core banking lineage, UAE/KSA/Egypt) |
| DEWA, utility, UAE | unknown · unknown · persona (role and objective from the user) | 15-step business glossary | all 30 steps kept (enforced); 855 replacements (32 entities + 19 element texts: utility glossary domains, term Customer Account with new definition, dashboard counts, catalog sources) |

- **Selection:** each run selected and justified its reference and named the alternative it would offer. An MDM / Customer 360 request has no covering reference: it would be reported as not covered, with the 15-step glossary named as the closest.
- **Browser** (keynote and gallery, all three demos): every card shows (30/30, 58/58, 30/30); explanation targets are visible; beacons are unobstructed and land on the next step (7/7, 20/20, 9/9); no network requests or page errors; the Studio opens each as a Customer demo.
- **Consistency:**
  - 0 mapped names not found.
  - Visible reference names that remain: 5, 1 and 0. All are substrings of new names ("Device Inventory Report") or a category heading.
  - No customer's names appear in another customer's demo.
  - No source person names remain in any customer demo. The capturing user's name and two owner names in hidden menus were caught by the new hidden-name section of the pack and mapped.
- **Independence**, tested on throw-away copies:
  - After a reference edit, the customer demo is unchanged on rebuild and on `build` again (byte-identical from the pinned revision).
  - A regenerated reference is refused.
  - A Studio edit on customer A changes only A.
  - The same captured element reads "Telecom…", "Banking…" and "Insurance…" in A, B and the reference.
  - The library references' captures are identical to the original captures.
- **Not established by tests:** narration quality, persona credibility and visual fit of the replaced texts need manual review.

### Limitations and deferred (M06)
- **Text that is not plain text** is not changed: text drawn in images or canvas charts, and chart geometry (a changed percentage keeps its slice size).
- **Long descriptions** split across several text nodes need phrase entities or element texts. Leftover generic words, e.g. "sales" in a description, are not detected automatically; review the screens.
- **Layout is fixed:** longer replacements may wrap or truncate, as the original labels do.
- **Quality scores and counts** stay as captured unless mapped, which keeps their arithmetic consistent.
- **Research quality** depends on what is reachable: one site returned HTTP 403, so Wikipedia was used and flagged in customer.json. Web search may not be available.
- **Interactive discovery** was validated by its instructions and supplied answers. A live interview is for the user to try.
- **Deferred (M07):** skill wrappers and full workflow automation, cross-product journeys, adopting a newer reference revision into an existing customer demo (today: create a new demo).

