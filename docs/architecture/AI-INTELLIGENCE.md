# AI intelligence: how AI and deterministic code share the work

Type: reference

The Product Experience Builder separates **meaning** from **bulk and safety**. Deterministic code turns recordings into compact,
fingerprinted evidence, validates every decision and builds the deliverables. The AI (Claude, following the standards in
`factory/standards/`) writes the story, the explanations, the research, the personalization and the guide content as small
JSON files that code then checks against the evidence. This document describes each intelligence workflow as implemented:
reference and customer demos (sections 1 to 6) and interactive guides (section 7). The architecture and the capability
overview are in [SOLUTION-GUIDE.md](SOLUTION-GUIDE.md); validation records of earlier measurements are kept in the history folder.

## 1. Reference generation: principles

Ingest authorized captures, inventory actual states and their visible semantic regions. Preserve original content, all meaningful recorded interactions and relative order. When an imported flow exists, use it as evidence; it is not necessarily an exhaustive recording. Do not invent missing states or assert all recorded clicks covered if only captures exist. If capture-only evidence is ambiguous, ask for minimal clarification or report unresolved target rather than invent. Keep every captured state available in the library. An unhighlightable action remains accessible via manual Next; no silent removal to satisfy QA. User-approved removals documented. Normal reference actions manual by default, no implicit shortening; routine transition cue may occur within same Next action without eliminating recorded interaction. The editor gives final control. Prepare reusable scenario knowledge from actual captured DOM and optional user context, including product capabilities, data hierarchy, labels/values, target refs, story beats and audience relevance. Use a documented schema and fingerprint, not previous generated outputs as format templates. Refresh when relevant capture/flow/content changes; avoid expensive repeated discovery.

**Optional supporting context.** Documents in a `context/` folder next to the HARs (or added later with `factory.js context <id> [<folder>]`) are kept unchanged; `factory/evidence/docs.js` extracts their text once into `<intel>/context/` (cached by sha256, index `context.md`). The AI author uses them per AUTHORING.md "Supporting context", with the screens as the source of truth, and records provenance in `context-notes.md` and lasting understanding in `knowledge.json`. Without documents the workflow is unchanged.

## 2. Customer workflow (principles)

1. Discovery: ask only missing essentials (customer, audience, desired duration/objective as appropriate); audience Executive, Business/Data steward, Technical, Mixed, Unknown. Native interactive questions when available; concise fallback. Optional website, business context, specific focus/avoidances, additional objectives, research permission; allow unknown/no preference. English default, avoid redundant questions; skip interview only if explicitly directed or all necessary inputs supplied. Test/edit commands don't require a customer interview.
2. Research: reliable public sources; verify organization/industry facts, keep provenance/date, distinguish known facts from illustrative assumptions. No invented internal systems, staff or claims. Reuse cached context only when appropriate; refresh if stale. Do not send sensitive capture data to external sources.
3. Scenario selection: use reference registry and semantic knowledge; one clear match auto-select, multiple genuinely suitable matches offer short choice, no match flag missing capture/new reference. Do not stitch unrelated journeys automatically. Keep complete independent A–Z journeys as reusable references.
4. Content discovery and personalization: use actual editable regions across screens and relationships; create coherent synthetic customer-relevant data hierarchy, terms, definitions, calculations, stakeholders/initials, dataset/system names, product and delivery labels, values and graph labels. Update recurring references consistently while preserving product controls and semantics. Real company facts grounded, all synthetic sample data disclosed. Natural-first writing: do not force industry phrases into generic UI comments. No simplistic uncontrolled global replace; scope patches by semantic identity, verify repeated/substring labels and no unintended control changes. Ensure example formulas and definitions agree. Preserve immutable source and independent demo-local content. Dashboard metrics/charts personalization remains to be validated; never claim unsupported changes.
5. Audience story: executive = business outcomes, trust, ownership, compliance and decisions; business/steward = capabilities and practical workflow; technical = relevant fields, options, rules and configuration; mixed balance; unknown defaults to full reference, no automatic skipping. Customer demos may omit entire irrelevant beats, not invent route or skip dependencies. Duration estimated from content, not fixed step count or speed rule; no artificial size ceiling. Explain meaningful regions, not click mechanics. Use captured existing enriched assets rather than creation tutorials by default; separate guide mode later.
6. QA and delivery: verify content/narration/graph consistency, source capture fidelity, all links/actions, independent output, offline HTML, editor and export. Report what changed, synthetic assumptions, omissions and limitations; deliver final standalone HTML and reproducible local source. User can revise without regenerating all content.

**Official product documentation (optional).** The Knowledge Bases of an item's own products (`factory.js knowledge search "<words>" --for <item>`; SOLUTION-GUIDE 2.1.8) let every AI step look up what a visible feature is and does. Standard: factory/standards/shared/PRODUCT-DOCS.md (screens stay the source of truth; search by judgement; findings retained in `product-docs.md`).

**Cross-reference composition.** When one reference is not enough, a customer demo may compose several, only after the user approves a composition plan: one sequential segment per reference, MODAL bridges at each product switch (no invented interactions or integrations), one persona and content map, all screens copied, references pinned and unchanged. Details: factory/standards/demos/CUSTOMER-DEMO.md 3a and rule 7.

## 3. Independence and reuse

Customer research may be shared across that customer's demos but each demo pins its own accepted reference revision and content. Reference edits do not silently modify existing customer demos, even on rebuild. New player changes can be adopted explicitly without changing approved content. No shared mutable pack as required dependency. Maintain self-contained schemas and workflows; test from clean workspace with no old outputs. AI semantic inference is not a substitute for deterministic data handling or actual visual validation.

## 4. Reference intelligence and generation (Reference Demos)

The recorder (Product Experience Capture) is a capture source only. The pipeline needs the captured screens and their recorded order; source titles, narration and chapters are left out of the evidence unless `reference <id> --with-source` asks for them.

```
extract.js  (deterministic, headless Chromium, offline)  → _internal/intelligence/evidence.{json,md}
AI author   (Claude, following factory/standards/demos/AUTHORING.md) → story.json + knowledge.json
generate.js (deterministic validation + generation)        → _internal/flow.json, chapters.json, reference-knowledge.json, generation-report.md
build-demo.js (run by generate.js) → demo.html   (the Studio only on request: factory.js studio <demo>)
```
- **Evidence** (`factory/evidence/extract.js`): renders each captured screen at its recorded viewport with all network blocked and inventories what is actually visible and not covered: sections (a heading and the largest container it titles), headings, charts, tables, navigation, tabs (with selected state), buttons, links (captured addresses), inputs, key text and values — each with its stable capture id, position and region. E-mail addresses are masked. Screen identity: page name, address path, selected tabs, headings, breadcrumb, open dialog.
- **Transition evidence**: for every recorded screen change, navigation-target candidates from (1) the recorded interaction on the last step of the screen visit (click beacons, click steps, and the step's anchor — recorders anchor the step on the clicked element), (2) a captured link to the next screen's address, (3) a control labelled like something that identifies the next screen and not the current one. Inner elements resolve to their enclosing clickable control; large panels are never click targets. Confidence: high when two kinds agree or the evidence is a recorded click or link; medium for a single anchor or label. No candidate → Next.
- **AI authoring** (`factory/standards/demos/AUTHORING.md`; schemas `factory/schema/reference-story.v1.schema.json` and `reference-knowledge.v1.schema.json`): the author looks at a numbered picture of every screen (`factory/demos/screens.js`), reads the brief and parts of the evidence, never raw recordings or previous outputs, learns the capabilities from the Knowledge Base, plans (storyline, each capability's weight in the story, every visit's point and treatment: explain, silent, skip), then writes the storyline, chapters, step types, titles, business narration, explanation targets, navigation targets, and reusable knowledge (products, scenario, capabilities with why/value, business value, screen purposes and key content, personalization opportunities, open questions).
- **Validation/generation** (`factory/evidence/generate.js`): rejects stories without a plan or `product-docs.md`, that drop a visit the plan does not mark `skip` (with a reason), reorder or invent screen visits, use targets not on the screen, put a navigation target anywhere but the last step of a visit (which would skip explanations), or use a navigation target without evidence for that transition; warns when a high-confidence click cue is unused. It places each beacon on the edge of its target that covers the least visible text, derives stable step ids from the story's step keys, and writes a separate reference folder (captures copied; originals untouched) with its own demo identity (`<source id>-ref`). The navigation beacon's action is Next, so it always lands on the recorded next screen.
- **Analyse once**: evidence is fingerprinted (captures, recorded sequence, mode, extractor version); `extract.js` skips work when unchanged, and `generate.js` refuses a story/knowledge written for other evidence. Normal builds never call the AI.
- **Explanation target vs navigation target**: the tooltip anchor (+ highlight) explains a component; the beacon marks where the presenter clicks next. They are independent and often on the same step.

Command sequence for a recording (everyday use: `factory.js reference <id>`, see the [User Guide](../user/USER-GUIDE.md)):
```
node factory/evidence/extract.js  --input library/<product>/recordings/demos/<id> --output <generated>/_internal/intelligence [--blind]
# AI author: follow factory/standards/demos/AUTHORING.md → story.json, knowledge.json in the same folder
node factory/evidence/generate.js --input library/<product>/recordings/demos/<id> --intel <generated>/_internal/intelligence --output <generated>
```

Player change (shared by every demo): a narration tooltip never hides a navigation beacon. Placement is unchanged unless the usual spot would cover a beacon; then the player tries the other sides and alignments, and as a last resort moves the tooltip the smallest distance that frees the beacon without covering more of the explained component. Verified: tooltip positions of the accepted 15- and 34-step demos are identical to before on every step in all four themes.

**Limitations.**
- **Beacon covers text:** a few beacons overlap visible text. The least-overlap edge is chosen, but sometimes no edge is free.
- **Medium-confidence targets:** these rest on one anchor or label match and are recorded in the generation report.
- **Unverified assumptions:** a step such as "close the preview" is inferred from the screens; open questions are listed in knowledge.json.
- **Playwright Chromium is required** for extraction, which runs offline. The evidence pack is 100–200 KB of Markdown.
- **Personal names:** names shown in the captured product UI (owners, stewards, sign-in) remain visible on screen. Narration never repeats them.
- **Story changes:** a new story requires a new AI authoring pass. Changes to a generated reference are the refinement in section 5.

## 4a. Reference Intelligence and Demo Generation Intelligence

Two separate responsibilities (decisions D-P14 and D-P16).

| | Reference Intelligence | Demo Generation Intelligence |
|---|---|---|
| Produces | The Reference Demo: one complete, reusable, audience-neutral master experience, good enough to present as it is | Demos derived from an approved reference |
| Decides | What the recording shows, the storyline, what each screen explains, the narration, which interactions are kept | The mode, and in an adapted mode the points, highlights, words and coverage for this audience |
| Business data | As captured (AUTHORING-21); contradictions are reported in `data_findings` | Personalizes it consistently; decides every proposed finding (CUSTOMER-DEMO-68) |
| Never | Depends on a customer, audience or duration | Invents screens, breaks the recorded navigation or changes its reference |

| Mode | The demo |
|---|---|
| **Standard** | The complete approved reference journey, personalized; any audience |
| **Executive** | Business outcomes, trust and decisions; fewer, richer steps |
| **Business** | Capabilities in daily work, for business users and stewards |
| **Technical** | How it works: rules, relationships and configuration, as deep as the recording |

Build once, validate once, personalize many times: generation reuses the reference's plan, capabilities, sources and data findings (the pack) instead of
analysing the recording again. The deterministic part is `factory/demos/generation.js`; the rules are CUSTOMER-DEMO-63 to 70.

## 5. Refinement of a demo (reference or customer)

Refines part of an existing demo (reference or customer) at a natural-language request. It does not regenerate the demo, and the same AI rules apply as in section 4.

**Workflow:** edit in the Studio, Save (writes `edits/<id>.edits.json`), then ask in words, for example "write the narration for my new steps". Claude Code runs:
```
node factory/demos/refine.js brief --input <demo> [--missing | --steps 28,29 | --chapter 3] [--targets] [--request "…"]
# AI: follow factory/standards/demos/REFINING.md → <demo>/_internal/intelligence/refinement/refinement.json
node factory/demos/refine.js apply --input <demo>        # writes the next revision, rebuilds demo.html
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
- **Studio (only where the user asked for one):** rebuild it with `factory.js studio <demo>`. Opening or reloading it shows that revision, even when the browser still holds the previous one, because the newest revision wins. Saving from a Studio tab that stayed open on the old revision would overwrite the file. The refined revision stays recoverable in `edits/history/`.

**Limitations and deferred.**
- **Command line only.** Refinement cannot read edits kept only in browser storage. Without File System Access (Safari, Firefox), Export edits is the way to share them.
- **Open Studio tab.** A tab left open on an older revision does not notice a refinement until it is reloaded.
- **Picked elements not in the evidence** are described by their neighbours. To use such an element as a new target, choose a listed id or pick it in the Studio.
- **Out of scope for refinement:** step type, step settings and adding or removing steps. Those stay in the Studio.
- **Not available:** batch refinement across several demos, and a Studio-side indication that a newer file revision exists.

## 6. Experience demo intelligence
Since Phase 2B a demo is for a customer, an industry, a use case or a product (SOLUTION-GUIDE 2.1.3); "customer" below means the
demo's context. Natural-language refinement of a built demo is `demo output refine` (REFINING-11, 12).

"Generate a demo for <customer>" makes Claude Code follow `factory/standards/demos/CUSTOMER-DEMO.md`:
1. **Discovery:** only missing, meaningful information (what it is for, audience, objective, duration, optional website and context). The mode and the storytelling style are recommended in the demo brief.
2. **Research:** public sources only. Facts carry a source and date; illustrative assumptions are kept separately. The result is saved in `experiences/<slug>/profile/customer.json`, which this customer's demos reuse.
3. **Selection:** `node factory/demos/customize.js library` summarises every reference in `library/<product>/references/demos/` with knowledge (scenario, products, personas, capabilities, chapters, personalizable content, full length). Each need is rated per reference (journey, glimpse, missing); the demo brief is always approved (6.1); an uncovered scenario is reported with the closest journey and what is missing.
4. **Pack, author, build:**
   - `pack` pins the reference revision (flow fingerprint, edits revision and hash, captures) and writes the AI's pack: request and mode, customer facts, reference knowledge (question, conclusions, capability roles, data findings, points and highlight areas), full current storyline with step ids, screen changes with navigation candidates, an inventory of visible content strings (kind, screens, DOM occurrences), recurring hidden text and hidden person/organization names.
   - The AI writes `customer-story.json` (style, persona, scenario, chapters; steps `from` reference steps or new on an adjacent screen; titles, narration, optional explanation/navigation overrides; Standard: only what is new) and `content-map.json` (entities: `from` → `to`, whole-word or exact, optional screens/except; element texts).
   - `build` validates and writes the customer demo.

**Validation in `build`:**
- **Rejected:**
  - reference steps out of order;
  - new steps on a non-adjacent screen;
  - navigation without a recorded route or candidate;
  - explanation targets not on the screen;
  - a mode other than the approved one; a Standard story that selects steps; a missing plan, capability decision or data-finding decision (adapted modes: plan; all modes: findings);
  - without a mode (older demos): unknown audience and duration with any step omitted;
  - persona fields missing in persona style;
  - narration or titles that still use a reference name the screens no longer show;
  - e-mail addresses.
- **Navigation:** a recorded beacon is kept only where the next step shows the screen it led to; the click of a left-out step on the same screen is recovered, and one on an earlier screen is suggested; otherwise the presenter uses Next (a jump).
- **Warnings:** persona absent from a chapter; no "illustrative data" statement in the introduction; no scenario.

**Personalization of the captured product content** (`factory/content/text.js`):
- Only text nodes and the attributes title, aria-label, placeholder, alt and value change, including shadow DOM. Markup, CSS, scripts, capture ids, layout and Informatica UI stay as captured.
- Lossless: a walk with no changes reproduces every capture byte for byte (tested).
- Matching is whole-word or exact, longest first, in one pass, scoped by screen or element. Every occurrence is logged in `replacements.json`.
- After personalization the screens are re-extracted (evidence of the customer demo itself). The report lists entities not found, visible reference names that remain, and product controls renamed.

**Independent customer demo** `experiences/<customer>/<product>/demos/<demo>/`:
- Contents: its own personalized captures, flow (`cust-…` id, stable `cs-…` step ids), chapters, evidence, `customer-knowledge.json` (the reference knowledge personalized through the same map, plus customer facts, persona, synthetic-content register, omitted steps), report, step changes against the reference (`changes.json`, used by `demo output review`), demo.html, and studio.html on request.
- It never reads the reference again. Rebuilding it uses only its folder.
- Running `build` again reproduces from the pinned reference revision (byte-identical) and refuses if the reference was regenerated.
- Studio edits and AI refinement (`refine.js`, which reads customer knowledge) work as for references.


**Entered values and private data:**
- Search queries, form values and selected options live in input `value` attributes, which the screen evidence does not report.
- `text.js` collects them deterministically. The pack lists them under "Entered and selected values", so the AI maps a query to match its personalized results.
- `build` reports every entered value before → after. It warns when one is unchanged although the content it matches was personalized (for example a search query left behind next to personalized results).
- E-mail addresses (L-192): the recorder's login addresses are private-map entries, so they never reach a deliverable. A content map written since L-192 has `"email": false`: business addresses stay as the Reference Demo shows them. A map without the field (written earlier) replaces every address with `demo.user@example.com`, as it always did, so approved customer demos rebuild unchanged. Reference Demos replace only mapped addresses.
- The customer demo's source fingerprint comes from its identity, pinned reference and step ids, not the content map. Content fixes and rebuilds therefore keep saved Studio edits valid (tested).

**Limitations.**
- **Text that is not plain text** is not changed: text drawn in images or canvas charts, and chart geometry (a changed percentage keeps its slice size).
- **Long descriptions** split across several text nodes need phrase entities or element texts. Leftover generic words, e.g. "sales" in a description, are not detected automatically; review the screens.
- **Layout is fixed:** longer replacements may wrap or truncate, as the original labels do.
- **Quality scores and counts** stay as captured unless mapped, which keeps their arithmetic consistent.
- **Research quality** depends on what is reachable: a site that refuses automated access is replaced by another source and flagged in customer.json. Web search may not be available.
- **Not available:** adopting a newer reference revision into an existing customer demo (today: create a new demo).

### 6.1 Reference selection and approval (mandatory)

The library is read in two views, from the existing reference metadata (no new analysis):
- `customer library --brief`: a shortlist of every eligible reference: title, length, products and capabilities with
  their depth (storyline steps; one or two steps are a glimpse, not a journey). About a third of the full view.
- `customer library --only <id>,<id>`: the full entries of the candidates: scenario, personas, chapters,
  personalizable content, edits revision, versions of the same recording.

The AI rates each need per reference and compares the suitable references concisely: storyline and journey, capability coverage and depth, unique versus
overlapping content, audience and duration fit, and limitations. It then recommends one reference, or a composition
(section 6.2), with the reason, and asks you once. You can choose another reference or ask for a composition. It asks even
when only one reference fits or you named one; it says plainly when no recording covers the request.

Your answer is recorded in `request.json` as `selection` (the mode and the approved references in order, each with its edits revision).
**Enforcement:** `customer pack` refuses without an approved selection, with references other than the approved ones
(or in another order), or when a reference has a newer edits revision than the approved one; then the AI shows what
changed and asks again. `customer build` checks the pinned references and revisions against the selection. Demos made
before this rule have no selection; they still build, but packing them again needs an approval.

### 6.2 Cross-reference composition (demos)

The AI recommends a composition when the references are relevant to the customer, complement each other and share one storyline (CUSTOMER-DEMO-16), with a **composition plan** (approving it
is also the reference selection: one question):
- the references and why each one;
- the capabilities included and excluded;
- the storyline and bridges;
- the limitations.

Nothing is built until **you approve it**. After approval:
- One sequential segment comes from each reference: in Standard the whole reference, in an adapted mode the relevant beats.
- A modal "bridge" opens every product switch (in Standard it replaces the summary before it and the introduction after it). Bridges tell the business story and never claim an integration
  or a click the screens don't show.
- One persona, terminology and content map run across all screens.
- All screens of the chosen references are copied, so the demo is independent. The references stay unchanged.

The build warns about orphaned lead-ins (a kept step whose click led into an omitted beat) and about repeated
explanations.

## 7. Guide intelligence (Interactive Product Guides)

Interactive Product Guides use their own intelligence path, independent of the Presales Demo business logic, on shared infrastructure (evidence, rendering, packing, player core, library). Standards: GUIDING.md, TASKS.md, COMPOSITION.md, with the shared WRITING.md, SAMPLE-CONTENT.md, BUSINESS-CONTENT.md and INTENT.md.

### 7.1 Reference Library and library metadata

Two concepts, kept apart: the **Task Catalog** is the recording-level discovery of available tasks
(`library/<product>/recordings/guides/<id>/_internal/catalog/`; discovery material, never playable), and the **Reference Library** is the
unified, searchable collection of validated Demo References and Guide References. A task enters the library only through
a validated Guide Reference (the library keeps the task as provenance).
- `factory.js library [--brief] [--demos|--guides] ["<words>"]` (`factory/library/library.js`): derived on every call from the
  reference folders, never stored, so it cannot drift after a refinement, rebuild or re-import. Per entry: kind, title,
  steps (the current storyline), products and capabilities (from the reference knowledge), revision, state, provenance and
  who depends on it.
- State: **validated** (built, and current), **needs build** (files changed since the last validated build), **not built**,
  **no knowledge**. A Guide Reference's content revision (story, guide, knowledge, maps, evidence) is stamped in its
  `source.json` `validated` field by every successful `guide build` (not `--check`). Demo References use their edits revision.
- Upstream changes (a changed Task Catalog, a missing recording) are shown as information on the entry.
- A Guide Reference holds its own recorded source (packed screen store and a slice of the recording's flow and catalog task), so builds, checks and the library do not read the recording. `dependents()` reports pins and the recording that it was created from.
- **Library metadata (AI):** `_internal/library.json` per reference (revision, summary, canonical product names,
  capabilities, `also_known_as` synonyms and acronyms), written once by an Opus subagent without touching the reference's own
  files, and valid while its `basis` (a hash of the reference's title, scenario, products and capabilities) is unchanged, so a rebuild,
  a text refinement or a new revision reuses it with no AI call; a semantic change makes it stale (the entry falls back to the knowledge, and the
  build, generation or refinement prints the hint). The AI writes the file without `basis` and `revision` from the one-line skeleton `library meta` prints (`schema_name: "library-meta"`, summary, products, capabilities, also_known_as); `library meta --apply` validates and stamps it.
  Superseded guides are hidden from the default listing (`--superseded` shows them) and stay in place with their dependents. Discovery by meaning is the AI reading `library --brief` / `--json`; the keyword search stays simple (every word
  must occur; no search engine, database or model router). `library meta [--check]`, `library uses <path>`.
- **Sample Content Intelligence (`factory/standards/shared/SAMPLE-CONTENT.md`):** "Preserve the product. Improve the content." Four dimensions
  (clean, consistent, contextual, enriched) over all visible business content, four classes (native labels, technical identifiers,
  configuration semantics, business sample values), decided by the AI in context. Guides: the recording's business
  world (`library/<product>/worlds/<recording>/world.json`) is applied by every build of its references, never copied; customer
  worlds (`experiences/<slug>/profile/world.json`) carry a customer's translations across guides (section 7.5). Demos may carry a
  baseline `_internal/content-map.json`, applied by the same engine before customer personalization (existing demos
  unchanged). Demos share the context's world since Phase 2B (`demos/content.js`).
- **Guide checks:** `factory.js check <guide id | folder> …` runs the whole technical and functional guide suite in one browser walk ([SOLUTION-GUIDE.md](SOLUTION-GUIDE.md) section 6): runtime checks, the Coach's step and semantic checks and its interaction journey. Product-UI completion markers do not exist; the panel checkmarks do.
- **Guide recordings build no playback on import** (the guide pipeline never uses it); `rebuild <recording>` builds it on demand.
- **Automatic Guide References (new recordings only):** after `guide discover --apply`, `guide plan <recording>` classifies each
  task: covered, decided, candidate (possible duplicate) or ready (`factory/guides/auto.js`). `plan` also writes `catalog/plan.md`: one consolidated plan
  (objective, steps, prerequisites, reused subtasks, candidates or earlier versions with a recommended action, unassigned steps)
  that the user reviews at the **mandatory Task Discovery Review**. After feedback and `guide plan <rec> --confirm` (stamps the
  catalog revision in `decisions.json`), `guide new` runs and generation continues without per-reference approvals; a changed
  catalog needs a new confirmation. The AI judges candidates (TASKS.md); `guide decide <rec> <task> --skip|--keep-both|--replace <id>` records the
  decision durably in the Task Catalog (`catalog/decisions.json`, also for "no reference created"). `guide new` refuses a covered
  task and an undecided candidate. The AI may record `--keep-both`; skipping or replacing a possible duplicate is refused unless `--by user` (the user decided).
  `--replace` creates a new reference and marks the old one superseded; nothing is removed.
- **Safe refinement:** `guide refine <id> --request "…"` → AI edits work copies → `--apply --check` validates them and
  shows the warnings without promoting → `--apply` builds and validates a temporary
  copy, then archives the previous revision in `_internal/history/` and promotes; on failure nothing changes
  (`factory/guides/guide-refine.js`). Lightweight protection: there is no removal command; regenerating an existing Demo Reference stops while customer
  demos pin it (`--accept-dependents`), `import` and `guide new` never overwrite.
- `customer library` stays the detailed comparison view for reference selection (section 6.1); its approval workflow is unchanged.

### 7.2 Task discovery and the Task Catalog

- **Task discovery and catalog**: one catalog per guide recording, in `library/<product>/recordings/guides/<id>/_internal/catalog/`
  (discovery material: never playable, never selectable as a guide). Discovery runs once per recording; any number of
  guides then select a task, so nobody writes a step range by hand.
  - `factory/guides/tasks.js` (deterministic, evidence only: no rendering, no product-specific strings):
    - Reads the recording's whole-recording evidence (`catalog/evidence/`, extractor v2, blind). It is reused through the
      extractor's own fingerprint check, so repeated runs render nothing.
    - Prints a one-line-per-step **outline** and the generic **boundary signals**: returns to the start screen, URL-family
      changes, dialogs opening and closing, tab changes on one object, and persistent header text that appears and then
      disappears.
    - `--steps a-b` prints the evidence of those steps only. The AI reads it only where a boundary, action or
      completion state is uncertain.
  - `factory/standards/guides/TASKS.md` is the AI standard. The AI writes `catalog.json` (id, title, goal, steps, requires,
    prerequisites, completion state and the texts it shows, declared overlaps, shared subtasks with their occurrences, and
    `unassigned` ranges with a reason).
  - `guide discover <recording> --apply` validates the catalog:
    - ranges are in bounds and ordered;
    - the completion step is the task's last step, and the screen shows the stated texts;
    - no progress marker that appeared during the task is still active on it;
    - subtasks lie inside their tasks;
    - overlaps are declared;
    - every step is in a task or `unassigned`;
    - no private data appears in the catalog text.

    It then stamps the recording fingerprint and a content **revision**, and writes the readable `catalog.md`.
  - **Private data is replaced before the AI sees it.**
    - Everything `tasks.js` prints has the recording's `catalog/private-map.json` applied (e-mails are masked).
    - `guide discover <recording> --private-check` checks the recorder's environment and the people in operational places (person columns such
      as owner, steward and created/modified by, the header user menu, person labels, the name and e-mail columns of a list of users, and the
      forms of a known person: initials, user names, short names), plus mapped values still visible after the map. Business content is never
      inspected (L-192). It reports values **masked** and otherwise only counts and locations. Product labels such as Log Out, tabs or headers
      are never mapped as people.
    - `--fix` adds synthetic replacements without printing them and gives a new map its privacy level (cautious; trusted or extended by the
      user's decision, `factory.js recording privacy`). Nothing else is printed until the people found are covered. It reuses a replacement only
      from recordings of the same user-declared organization scope (a shared host is no evidence of one organization, decision D-P4); every other recording gets its own.
    - The discovery outline also prints **product hints** (header and service labels, page-title segments, URL path areas, the existing
      product concepts); the catalog and world authors set the product from them and ask only when ambiguous (TASKS.md).
    - `guide new` copies the map into the guide, so the guide's screens, evidence and brief are sanitized the same way as the evidence the author reads.
  - **Selection in natural language.** `guide tasks ["<words>"]` ranks the tasks and shared subtasks of every catalog by
    words. `guide new --task "<words or id>" [--id x] [--from <recording>]` resolves the task. If several tasks fit, it
    lists them and writes nothing.
  - `guide new` requires the recording's business world, then writes `source.json` (recording, the catalog's step range,
    maps, and the **catalog pin**), the private map, an empty `content-map.json` (task values only; the world applies
    automatically) and the reference's own recorded source (`recording.json`, `screens/`). The author adds task values
    by `GUIDING.md` 5.
  - **Stale-source protection.** Every `guide brief` and `guide build` of a pinned guide checks the pin and stops, with
    the difference, when:
    - the catalog is stale against its recording;
    - the task is gone;
    - the task's steps moved.

    Only `--update-source` accepts a moved task (the story and guide must then match the new range), and a stale
    catalog is never accepted: run `guide discover` again. A new catalog revision with the same task is a notice only.
    Nothing is rebuilt silently, and an unpinned Guide Reference is never touched.
  - `status` lists the task catalogs (fresh or stale) and the guides made from each task.
  - Not covered: removal and re-import protection of recordings used by guides, and a guide spanning several tasks.

### 7.3 Guide References: two content layers, guide intelligence, build

- **Guide Reference: build once, validate once, reuse many times.**
  - A Guide Reference (`library/<product>/references/guides/<id>/`) is a validated guide: the approved workflow, learning steps,
    educational content, anchors and sample configuration (its content map).
  - Its `guide.html` plays directly, so general product guides need no separate output copy.
  - It is made from a guide recording (`library/<product>/recordings/guides/<id>/`). Its `source.json` pins the recording's step range
    and the evidence fingerprint, so its evidence and AI authoring are not repeated.
  - Guide References are created from the task catalog (`guide new`) or by guide intelligence regeneration; the accepted
    earlier version of a regenerated reference is kept in `archive/`.
  - A guide made from a catalog task also pins `catalog: { recording, revision, task, steps }` (see *Task discovery and
    catalog* below). Guides without a pin (the first one) are unaffected.
  - Guide outputs (`experiences/<context>/<product>/guides/<guide>/`, with or without a customer) pin their Guide References the
    same way: `_internal/compose/pins.json` (section 7, composition).
- **Two content layers:**
  - `story.json` is the faithful sequence: one step per recorded visit, validated by the unchanged reference generator.
  - `guide.json` (schema 2) is the learner layer. Per step it gives a role (intro, action, review, transition, done), the click target (default: the suggested meaningful control), a focus region, learning text and the internal reasons (`incidental`, `inferred`, `why`, `refs`); `content_choices` record each sample value (recorded → chosen, kind text/option/setting, step, dependencies). It also holds the groups (one learning objective, several consecutive actions, each on its own recorded state) and the task (goal, duration, prerequisites, outcome, next steps).
- **Guide intelligence**: deterministic code finds the facts, the AI writes the meaning, deterministic code validates.
  - `factory/evidence/anchors.js` (generic, reusable; demos may adopt it later with approval) measures on a rendered
    screen what a recorded interaction element really is: its meaningful control (the list item rather than its inner
    text, the visible check box rather than its hidden input), the field row (label + control), the open list and its
    options, the enclosing components, the selected elements and the titled sections (review regions).
  - `factory/guides/guide.js` slices the task's screens in two stages: **source** (private maps only: the pinned
    evidence the AI reads, with the recorded values) and **learner** (all maps, also the sample values). It derives
    per-visit **signals** (recorded interaction, suggested target and region, entered values, dialogs and navigation,
    loading states, selections without a recorded click, group candidates) and writes the **authoring brief**
    (`factory.js guide brief <id>` → `_internal/authoring/brief.md`, `signals.json`).
  - `factory/standards/guides/GUIDING.md` is the AI standard: learner steps by objective, transitions, inferred actions, groups
    across screen states, targets and regions, guide voice, learning content, sample content and supported option
    choices (KB, web and reasoning; NARRATION.md and PRODUCT-DOCS.md apply).
  - Signals also flag **preselected choices**: an option shown selected before a confirming click (Create, Select,
    OK). The default is not assumed to be right, and GUIDING.md asks for an explicit learner selection. The build
    warns when none is made, and also when learning content names terms that the step's screen does not show.
  - Signals also flag a **settled state**: a visit without a recorded interaction that shows the value entered on the
    previous visit, with that visit's recorded control still on screen (matched by kind, label and box, because
    capture ids are renumbered per capture; `evidence/lookup.js` `twinOn`). A typed value has no click, so the recording
    attached the next click to the screen captured before the value appears. The learner action for that click is
    shown on the settled visit (its default target), never hidden as a transition (GUIDING.md 1.3).
  - Validation (in the build): every recorded interaction maps to exactly one learner action on its visit or its
    settled visit (or is incidental with a reason; the last screen's interaction leads out of the task and is optional); every entered value appears in an
    instruction; **stale screen state:** a later step shown on a screen captured before an entered value appears, with
    the field visible in the same dialog state, is an error when the next visit is its settled state, a warning
    otherwise; inferred actions need a visible target and a visible effect; no redundant steps; groups are
    consecutive, one chapter, ≤ 6 actions, with an objective; content choices agree with the instruction, the open
    list (an option must be offered there and be the click target), dependent fields and the result screen, and the
    recorded value no longer shows; targets are visible, reachable and precise (≤ 25% of the screen); learner text
    limits, no internal references or private data. The report `_internal/report.md` lists the coverage, inferred
    actions, choices and learner steps.
  - **Instructor voice and configuration (GUIDING.md 5a):** guides teach the product and its business concepts, and never mention
    the recording or the authoring process (the build rejects such learner text). The author distinguishes native or standard
    items (documented, or the product's fixed UI), organization-defined (custom) items and sample data. Business terms such as
    data owner and data steward stay in titles and summaries. The instruction names the on-screen label, and an
    organization-defined item is explained once, naturally, where the learner meets it. No permissions or behaviour are
    invented, and an uncertain item is not classified. The build warns when a bold label that looks custom (`cus`, `custom`)
    has no explanation in its step or group.
- **Build** (`factory/guides/build-guide.js`, `factory.js guide build <id>`):
  1. Slices the task's step range of the recording in temporary folders (source and learner screens).
  2. Applies the guide's maps through the customer personalization engine: private data (also in hidden `data-*` attributes), then the sample values.
  3. Reuses the pinned evidence (source screens) when the extractor's fingerprint still matches. A changed recording or private map **stops** the build until `--update-source`. A sample-value change needs no new evidence or authoring.
  4. Validates both layers (above). The targets are measured on the learner screens with the shared offline renderer.
  5. Writes one offline `guide.html` containing only the task's screens, and the report.
  - Derived screens are cached in `.cache/guide-screens/`, and the anchor measurements in the shared render cache, so a rebuild takes about 10 s (about 2 minutes uncached).

### 7.4 Guide composition

- **What it is:** a standalone interactive guide made from one or several existing Guide References, generic or for a
  customer.
- **Independence:** this is the interactive-guide generation path, independent of the Presales Demo business logic.
  - It shares only generic infrastructure: `paths.js`, the Reference Library (`library.js`), and later rendering, the
    player core and packing.
  - Its own code: `factory/guides/compose.js` and the AI standard `factory/standards/guides/COMPOSITION.md`. It reuses the guide
    code (`guides/tasks.js` catalogs, `guides/guide.js` sources and evidence).
  - It neither calls nor extends the customer demo code (`factory/demos/customize.js`).
- **Discovery is task-oriented:** the tasks or a learning objective are required, a customer and instructions are
  optional, and there are no audience or duration questions.
- **`guide compose list`** is the composition view of every Guide Reference:
  - its task goal, chapters and learner steps, learner prerequisites and outcome;
  - its catalog task. An unpinned guide is matched by its step range;
  - the catalog relations between tasks (`requires`, "(Tn)" prerequisites), resolved to Guide References when one
    exists;
  - the catalog tasks that have no Guide Reference.
- **The plan:** `<output>/_internal/compose/request.json` (`guide-request` v1), written by the AI.
  - It holds the user's words, the objective, the optional customer and instructions, and each requested task with its
    coverage (`covered`, `partial`, `missing`, with notes).
  - It also holds the prerequisites (offered Guide References with `include`, and learner prerequisites), the
    sequence, an optional shared context, and the approval.
- **`guide compose check`** validates the plan and writes nothing:
  - the folder: `experiences/<context>/<product>/guides/<guide>/`: a guide with a customer must be in the customer's context (the folder that holds its profile), a guide without a customer names its own context (a kebab-case name that is not a customer's context);
  - the references are validated and not superseded;
  - the coverage notes, and that the sequence holds exactly the requested and included references;
  - catalog order and unoffered prerequisites (warnings), and recordings joined without captured navigation (note);
  - one unchanged reference means direct use;
  - an approval matches the sequence and the current revisions.

  It prints the plan for the single approval.
- **`guide compose pack`** handles an approved plan:
  - It verifies each reference: validated revision, and its sources reproduce the pinned evidence on this computer
    (`guides/guide.js` screens and evidence, read-only). A reference that fails is refused, and nothing is pinned.
  - It writes `pins.json` (reference, revision, evidence and recording fingerprints, steps, task) and `pack.md`.
  - `pack.md` holds the request, the coverage, and per task the goal, outcome, prerequisites, chapters and learner steps,
    content choices, sample world and knowledge sources. It also lists what crosses tasks: the recordings, values already
    shared, and the rule that no relationship is claimed unless the screens hold it.
- **Learning-journey selection (evidence-based, product-neutral):** `guide compose list` adds each reference's
  start and end application (the first part of the recorded page title of its first and last screen) and three
  kinds of relation:
  - catalog `requires` and "(Tn)" prerequisites;
  - **entry**: a reference that starts in one application and ends in the one another task starts in;
  - **mentioned**: a learner prerequisite that names another reference's title words, product name aside.

  `check` makes a catalog or entry reference that is neither in the sequence nor listed with
  `include: false`, a `reason` (`covered`, `unnecessary`, `excluded`) and `why` an error. It warns when such a reference
  comes later. A mentioned relation is a note for the AI to judge.
- **Writing standard:** `factory/standards/shared/WRITING.md`, used by GUIDING.md and COMPOSITION.md.
  - `factory/content/writing.js` checks it: Title Case, sentence case, product repetition; restated titles are listed.
  - Guide References: `guides/guide.js` validate adds warnings for task, chapter, step and group titles. Existing
    references keep validating, and their revisions don't change.
  - Composed guides: composition schema 2 adds `tasks` (title and one title per chapter). The build refuses a title
    that isn't Title Case. Titles may be rephrased (WRITING.md "Intelligent rephrasing"): the build lists each
    restated title ("original" → "new") for review and warns about titles over about 6 words. It warns when the
    introduction leaves out a task or a non-access prerequisite matches a task of the guide.
  - The Coach shows these titles. The template is not changed.
- **Educational intelligence** (shared by Guide References and every composed guide, generic or customer; the
  Presales Demo path is not involved):
  - Standards: GUIDING.md 3 (granularity around learning objectives), 4 (titles, bold only for native UI labels),
    **4a instruction versus example**, and the learning insights rules (implementation knowledge: why, options, best
    practices, considerations; no filler; not every step); WRITING.md "Intelligent rephrasing"; COMPOSITION.md titles.
  - Content model: optional `example` per learner action in guide.json (string or list; schema stays 2). The validator
    accepts entered values and content choices in the instruction **or** the example, rejects an example on a
    non-action, in bold or over 160 characters, and warns once when instructions still write sample values into the
    instruction.
  - The build derives `step.ui` (target labels, value labels, examples) for the Coach; composed guides carry it over
    unchanged. Existing guide content keeps validating; the warning shows what a refinement would improve.
  - **Capability, not scenario**: sample content stays in instructions, examples and insights. The summaries
    (goal, outcome, 2–4 consolidated achievements, prerequisites, next steps, opening and completion; composed
    introduction, transitions and completion) are concise and capability-oriented (WRITING.md "Summaries",
    `writing.js` `sampleHits`, `sentenceCount`, `MAKING`). References get warnings; composed text gets errors.
  - **Evidence interpretation** (`guides/guide.js` signals): a value is "Entered" only when its field was on the screen
    before the action (or the action is on it), the value changed and the input is rendered visibly afterwards.
    Restored searches, prefilled forms and hidden inputs are screen state. An `example` must be the action's own input or
    choice on the screens (error); a content choice linked to a step that doesn't enter or choose it warns; display-only
    content is `"kind": "display"` without a step.
  - **Guide titles** name the collective learning objective (WRITING.md "Guide titles"); a title that strings task
    titles together warns.
- **Dependencies:** `library uses` lists guide outputs whose `pins.json` pins a reference. The existing replace guard
  therefore protects pinned Guide References too.
- **Unchanged single references are used directly** (decision D-G3). A composed `guide.html` embeds the screens it needs, so it
  is standalone. Reference Bundles carry references between workspaces (contracts/bundle.md).
- **Composed build:** `guide compose build <dir> [--check]` (`factory/guides/build-composed.js`).
  - **Inputs:** the approved plan, `pins.json`, and the AI's connecting text `composition.json` (COMPOSITION.md 6: title,
    optional product, introduction lead and consolidated prerequisites, one transition per later task, completion title,
    lead and next steps). Word and count limits are checked.
  - **References are unchanged:** each must still have its pinned revision. Each is then validated by `prepare()` from
    `build-guide.js`, the same code as its own build: pinned evidence, the faithful story, and the learner layer
    (coverage, targets, content choices). This runs read-only. Any failure stops the build, and nothing is written.
  - **Merge (deterministic):** the flows and chapters are joined end to end. Every reference's learner steps, groups,
    recorded interactions, learning content and sample values are kept unchanged, and only the screens the tasks use are
    embedded. Each reference's own opening and completion are replaced:
    - the guide introduction stands on task 1's opening screen;
    - a task card stands on each later task's opening screen;
    - one completion summary stands on the last task's final screen.
  - **Coach (multi-task):** active only when `GUIDE.tasks` is present; single guides build identical guide data.
    - The header shows the tasks on the cards and the current task's chapters during its steps.
    - The task card shows the previous task's achievements, the transition, and the next task's own opening text.
    - The completion lists every task's achievements.
    - The runtime treats the task card (kind `task`) like the introduction and completion.
  - **Output:** `<dir>/guide.html` (shared player, Coach, guide runtime; offline) and `_internal/compose/build.json`
    (references, revisions, evidence, counts).
  - **Independence:** it uses only guide code and shared infrastructure (pack, reach, player assembly). Nothing in the
    Presales Demo workflow is called or changed.

### 7.5 Business context and scenario continuity

- **Purpose:** one coherent business story across a guide's tasks, generic or for a customer. The sample content on
  the screens and in the learning text belongs to one organization, one set of assets and one vocabulary. The product,
  its configuration, the recorded interactions and the approved educational content are unchanged.
- **Code:** `factory/guides/context.js` (guide path only), used by `guide compose pack|context|build`. Standard:
  `factory/standards/guides/COMPOSITION.md` 7.
- **Data:** `<output>/_internal/context/context.json` (`guide-context` v1, written by AI) holds:
  - the scenario (organization, unit, summary, fictional personas);
  - assets with stable ids (`type:name`), whose `values` map each baseline sample value of the references (or a
    recorded value they kept) to its context value, and whose `binds` name the baseline asset ids they stand for;
  - optional rewrites (`text[]`: example, learn, or a short scenario `note`), task framing (`tasks[].lead`), `keep`,
    `sources` and `limits`.
- **Derivation (deterministic, in memory; references are never written):** for each reference, `derive()` produces:
  - an **overlay content map** applied after the reference's own maps, on the learner screens only. Each entry uses the
    scope and match of its baseline entry, and typed prefixes follow the value they are typed into. The source screens
    and the pinned evidence are unchanged.
  - a **derived story and learner layer:** whole-word substitution of the sample values in instructions, examples,
    learning content and content choices, then the explicit rewrites. A changed option choice states that its list and
    dialogs are unchanged.
- **Validation:**
  - `prepare(dir, { check: true, overlay })` (build-guide.js) re-runs **every check of the reference** on the
    personalized screens: content choices on the result screens, examples, option lists (the evidence's labels read
    through the maps), native labels never mapped, private data (now including examples).
  - The trusted stamp includes the overlay key. A context-only change re-validates with evidence and signals reused.
  - Guide-level checks:
    - `check`: schema, ids, one identity per value, lengths, notes and leads;
    - `bindCheck`: every baseline value of a bound asset id has a context value;
    - `screenCheck`: no rebound value is left on the screens, and every displayed baseline or kept recorded business
      value is bound, kept, or in the `base` world;
    - `textCheck`: no rebound or foreign value is left in the learner text.

    Customer guides: errors. Generic guides: warnings for unbound values.
- **When a context is used:**
  - A customer guide requires one.
  - A generic guide from one coherent recording world needs none (decision 1, no AI work).
  - A generic guide from several recording worlds may keep one world as `base` and rebind the rest. The build warns
    when it has no context.
- **Inputs for the AI:** `_internal/context/context-pack.md` (written by `pack`, rewritten by `guide compose context`):
  the values each task actually shows (filtered on its cached learner screens), the content choices, examples, learning
  steps, kept recorded values, shared asset ids and existing contexts of the same owner. It contains no evidence and no
  screens (about 11 KB for three tasks).
- **Customer research:** `experiences/<slug>/profile/customer.json` (customer-context v1), shared with demos and reused across
  guides. The pack offers a refresh after about 90 days.
- **Outputs:** `guide.html`, plus `_internal/context/report.md` (scenario, assets per task, substitutions, rewrites,
  values kept, limits, checks) and a `context` summary in `build.json`.
- **Fast context tier and per-screen keys (efficiency):** the composed build runs the context-level
  checks (schema, identities, business content, typed lengths, private-data resemblance, derived learner text, task
  leads) first and stops on their errors; `--check --fast` stops after them (under a second) for authoring iterations,
  and a full `--check` or build always continues with the complete screen validation. Learner screens are cached per
  screen (`finalScreenKey` in `factory/guides/guide.js`): the key holds the screen bytes, the derivation version, the text
  engine's source and only the map entries that can reach that screen (scoped to it, or unscoped and occurring in the
  decoded screen or in a map's replacement output; private maps in full). Occurrence is memoized per screen. The source
  stage keeps its whole-map key (pinned evidence). A one-value change therefore revalidates only the screens it can reach.
- **Business content quality:** generated business values follow `factory/standards/shared/BUSINESS-CONTENT.md`
  (shared, product-neutral): written from the asset type, the field a value fills, the asset's `purpose` (required per
  asset) and the organization, never from the shape of the recorded or baseline value. `factory/content/business-content.js`
  classifies the field a value fills (from the content choices, or its shape) and lints it: category phrases ("Data
  quality rules for …"), restated names and policy descriptions without a requirement are errors; thin descriptions and
  generic comments warnings. Values kept from a `base` world are linted too. The pack labels every value with its field
  and a length budget (names close to baseline; descriptions about 180 characters). Presales Demos use the same
  checks (`demos/content.js`).
- **Scenario continuity:** tasks that naturally build on each other are joined into one
  scenario even when they were recorded separately, using the same value bindings (no new identity system):
  - **Entity plan:** optional `parent` and `relates` on context assets (existing asset ids, no loops), e.g. domain →
    subdomain → term, policy relates term. What each task creates and selects is derived from its content choices.
  - **Per-task scope:** `assets[].task_values: {"<reference>": {baseline: value}}` binds a value in that task only (it
    comes first in that task's map); one identity per value holds per task. Task-scoped values never enter the customer
    world (`worldValues` records global values only). `binds[].reference` now limits its bind rule to that task.
  - **Pack:** per task a "Continuity" line (creates, selects, current binding) and collision hints (the other names of
    each type on its screens); a "Scenario continuity" section (plan first, bind, safe-merge rules, stay independent when
    unsafe); with an existing context, the entity plan and only the new or changed tasks in full (`--all`: every task).
  - **Checks (context tier, also in `--check --fast`):** duplicate display (two baseline strings shown in one task under
    one name of one type: error, using the cached per-screen text); plan links (a task's chosen parent or related asset
    differs from the plan: error); text claims of a link no plan or earlier task backs (warning); a value that fills
    slots of different widths warns and suggests `task_values`.
  - **Validation key per task:** a task's derived key holds only the map entries that can occur in it, so a value added
    for another task does not re-validate it.
  - Safe to join: same asset type and hierarchy role, no duplicate name on that task's screens, no contradicting shown
    counts, children, dates, status or owner, the name fits the tightest slot; native, predefined and `SR_cus_` values
    stay as recorded. Otherwise the task stays independent and `limits` says so.
- **Extensibility:** stable asset ids and the shared customer profile are the basis for a future shared customer
  world (Demo-to-Guide, Presales Deep Dive). Nothing is shared with demos yet. The customer world is keyed by business identity
  (product, world, asset, field) with tenant isolation by declared organization scope ([../contracts/identity.md](../contracts/identity.md)).

### 7.6 Guide lifecycle: shared intake, output refinement and management

- **Shared intake** (`factory/standards/shared/INTENT.md`, both deliverables): read what the request says, never redirect it to
  another deliverable silently, discover references by meaning over the ranked library, ask at most once for genuinely
  missing essentials, one editable plan approved once, separate deliverables proposed when capabilities do not form one
  journey. Guides ask only for tasks or an objective (customer vs generic is an editable assumption; business area
  optional; duration estimated). Demos keep their own discovery (CUSTOMER-DEMO.md 1). The business logic of both paths
  stays independent.
- **Discovery** (`library.js`, shared): ranked by the share of the request's word stems in title, id, goal, products,
  capabilities, summary and also-known-as (inflections and generic words aside), plus recorded tasks without a Guide
  Reference (`candidates`, from the Task Catalogs). The AI then selects by meaning.
- **Plan** (`guides/compose.js`): optional `business_area`, `assumptions`, `separate`; `audience`, `experience`,
  `duration` refused; candidates for missing tasks; a product-coherence note or warning (names compared without vendor
  and deployment words); the changes since the approved plan (added, removed, order, revision) when a guide is updated;
  incremental re-pinning (unchanged references keep their pins).
- **Output-owned artifacts and task edits** (`guides/outputs.js`): request, pins, composition, context and
  `_internal/tasks/<reference-id>/` (story.json and/or guide.json for this output only, tied to the pinned revision).
  The composed build validates each task with the existing prepare overlay: task edits, then the guide context derived on
  top (`context.derive(c, ref, edits)`); a task edit for another revision is refused until re-based. References and
  shared customer worlds never change.
- **Revisions and rollback:** every successful composed build records the artifacts that produced it in
  `_internal/history/rNNN/` (deduplicated). `guide output rollback --to rNNN` restores and rebuilds with full validation;
  a failed rebuild leaves everything unchanged.
- **Refinement of outputs:** `guide output refine` prepares work copies (composition, context, tasks in scope) and a
  targeted brief; `--apply --check` swaps the work files in, runs the full composed check and always restores them (an
  interrupted swap is restored by the next command); `--apply` promotes only after a validated build. Task selection and
  order are plan updates (approval), not refinements.
- **Management:** `guide outputs ["<words>"]` and `guide output show|history`: state (validated, changed since the
  last build, not built), revision, customer, context, references pinned vs current (changed, superseded), task edits,
  pending refinement.
- **Re-basing a task edit:** after a plan update accepts a new reference revision, `guide output refine --task <id>`
  carries the edit over; an edit whose only change is its new `base_revision` is applied.
- **Archive and restore:** `guide output archive <dir>` moves the whole output to `archive/<date>/experiences/<context>/<product>/guides/<guide>` of the workspace
  (refused while a refinement is pending; a name clash gets a suffix, nothing is overwritten; `_internal/archived.json`
  records the origin). `guide output restore <archived dir>` moves it back when the original path is free. Discovery and
  `library uses` scan `experiences/`, so an archived output disappears from both; references and customer worlds are not
  touched. An archive folder packed by `tidy --compact` is expanded first (`tidy --expand`).
- **Recording intake (INTENT.md 1a):** a recording's purpose (guide or demo) is decided from the conversation, asked
  once when unclear together with a missing capture authorization; the product comes from the evidence (product hints).

