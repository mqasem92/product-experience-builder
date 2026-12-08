# Customer demo workflow (M06)

Natural-language entry: "Generate a demo for <customer> …". Claude Code runs these steps. Deterministic
code is `factory/customer/customize.js`. Claude Code handles the interview, research, selection and the story.

## 1. Discovery (native interactive questions)
First collect what the request already says. Then ask **only** what is missing with `AskUserQuestion`:
one call, at most 4 questions. Every option allows "Other" for free text. Never ask again for anything
already given in this conversation or in `customers/<slug>/customer.json`.

| Input | Ask when missing | Options |
|---|---|---|
| Customer | always required | free text via Other |
| Audience (who watches) | yes | Executive · Business users & data stewards · Technical · Mixed / unknown |
| Duration | yes | ~10 min · ~20 min · ~30 min · No limit / unknown |
| Storytelling style | yes | Let AI recommend (Recommended) · Product capability demo · Persona-based demo |
| Persona (persona style only) | if persona style and none given | Let AI create one (Recommended) · I'll describe it (Other) |
| Focus areas, meeting objectives, website, other context | optional: add as a 4th question only if a slot is free; otherwise accept what is given | No preference · Other |

The audience is who watches. The persona is whose business journey the demo follows, for example a
claims data steward. They are independent. Skip the interview only when every essential input is
given or the user says so. Testing or editing commands need no interview.

## 2. Research (reliable public sources)
- Use the customer's website (if given) and other reliable public sources: official sites, annual
  reports, regulators, reputable press. Use WebFetch or WebSearch. Never send capture content or private
  data to outside services; send only the customer's public name or URL.
- Record **facts** (with source URL and date) separately from **assumptions** (illustrative, e.g.
  likely data domains). Never invent internal systems, staff, figures or requirements.
- Research shapes the use case, persona and personalized content. It is not presented as such: the
  narration uses a fact only where it directly changes the meaning of a step (NARRATION.md).
- Save `customers/<slug>/customer.json`, which is reusable by this customer's demos. Refresh it when it
  is older than ~90 days.
```json
{ "schema_name": "customer-context", "schema_version": "1", "name": "", "slug": "", "website": "",
  "industry": "", "region": "", "researched_at": "YYYY-MM-DD",
  "facts": [{ "fact": "", "source": "URL", "retrieved": "YYYY-MM-DD" }],
  "assumptions": ["illustrative, not verified"], "notes": "" }
```

## 3. Reference selection and approval (always, before generation)
Generation never starts without the user's explicit approval of the references, even when only one reference fits or
the user already named one. `pack` refuses a request without a recorded approval.
1. **Shortlist.** `node factory/factory.js customer library --brief` (products and capabilities with depth for every
   reference). Match the focus areas, objectives, audience and duration. Keep the relevant references only.
2. **Compare the candidates.** `node factory/factory.js customer library --only <id>,<id>` (full entries: scenario,
   personas, chapters, personalizable content). Read nothing else about the references. When several fit, give a concise
   comparison, a few lines each, no scores:
   - storyline and journey (who does what, chapters, full length versus the requested duration);
   - the requested capabilities it covers and their depth (steps; one or two steps is a glimpse, not a journey);
   - unique versus overlapping content with the other candidates;
   - audience fit and limitations (what it does not show, personalization limits).
   References marked "Same recording as" are versions of one journey: compare them as versions (edits, length).
3. **Recommend** the best reference, or a composition when no single reference covers the request (3a), with the reason
   in one or two sentences.
4. **Ask once** with `AskUserQuestion`: the recommendation first (marked Recommended), then the other suitable
   references, then "Combine <a> + <b>" when that makes sense. The user may choose another reference or ask for a
   composition (then present the 3a plan and ask once more, only for that). With a single suitable reference, or when
   the user named one, still show the short summary (what it covers, depth, limitations) and ask for confirmation.
5. **Record the approval** in request.json `selection` (section 4) with the exact references and their current edits
   revisions (shown in the library entry; none = 0). If a reference changes before `pack` (new edits revision), `pack`
   stops: show what changed and ask again.
- **No match:** say so plainly (e.g. "no captured journey covers MDM customer 360"), name the closest reference and
  what is missing, and suggest recording a new journey. Do not stitch unrelated journeys together.
- Only references with reference knowledge are eligible; others need the M05.1 pipeline first.
- **One reference is the normal case.** Recommend it whenever it meets the request sufficiently.

### 3a. Cross-reference composition (only with the user's approval)
When the request needs capabilities that no single reference covers and several references together do, recommend a
composition with a concise **composition plan**; the approval of this plan is the selection approval (one question):
- the references, in story order, and why each one;
- the capabilities included from each, and those excluded (with the reason);
- the proposed storyline: segments, bridges at each product switch, persona;
- the limitations: what the bridges may not claim (no captured link between the products), personalization limits.
  Check what each product really does before writing the bridges: local documentation and official web sources (PRODUCT-DOCS.md).

After approval write `"references": ["references/demos/<a>", "references/demos/<b>"]` (story order), `"composition_approved": true`
and the `selection` with the same references. Never combine references without that approval. Composition happens in
the customer demo only; the references and other demos are not changed.

## 4. Request, pack, authoring, build
Demo folder: `outputs/demos/<customer-slug>/<demo-slug>/`. Write `_internal/customer/request.json`:
```json
{ "customer": "customers/<slug>", "customer_name": "", "reference": "references/demos/<id>",
  "audience": "executive | business | technical | mixed | unknown", "duration_minutes": 20,
  "style": "capability | persona | recommend", "persona": null, "focus": [""], "objectives": [""], "context": "",
  "selection": { "approved": true, "approved_on": "YYYY-MM-DD", "references": ["references/demos/<id>"],
                 "revisions": { "references/demos/<id>": 0 }, "note": "why, in the user's terms" } }
```
`selection` records the user's approval (section 3): `references` equals `reference` (or `references`, same order) and
`revisions` holds each one's approved edits revision. `pack` and `build` enforce it; never fill it without the user's answer.
Then:
```
node factory/customer/customize.js pack  --output outputs/demos/<customer>/<demo>     # pins the reference, writes pack.md
# AI: read pack.md and follow "Authoring" below → customer-story.json + content-map.json (same folder)
node factory/customer/customize.js build --output outputs/demos/<customer>/<demo>     # validates, personalizes, builds
```
While authoring, check the story and content map in under a second (no rendering, nothing written) before the full
build: `node factory/customer/customize.js build --output outputs/demos/<customer>/<demo> --check`. It reports the story,
navigation, composition and content-map rules and warnings; names found on screens, remaining names, images and
entered values need the full build. Unchanged screens are not rendered again (cache `.cache/render/`), so a rebuild
after a story fix takes seconds.

Read `_internal/customer/report.md`. Fix any rejection or warning that matters, then rebuild. Run
`node factory/factory.js check outputs/demos/<customer>/<demo>` once (about a second per step, read-only): it reports
screens that do not load, script errors, network requests and tooltips or highlights cut off or covered. Present
`demo.html` and `studio.html`, then summarise:
- what was personalized;
- the reference steps that were omitted;
- the illustrative assumptions;
- the content and data images kept as captured, and why (report: remaining industry-specific content, data images);
- the remaining limitations.

Later changes go through the Studio and AI refinement (`factory/intel/refine.js`, see
docs/AI-INTELLIGENCE.md), not through a new generation.

## Authoring (AI): `customer-story.json` and `content-map.json`
Use only `pack.md`, this document, `factory/intel/NARRATION.md` (the narration standard), `factory/customer/PERSONALIZATION.md`
(the personalization standard) and, if needed, the reference's `_internal/intelligence/`
(evidence.md, and `product-docs.md` when it exists). Do not read other customer demos.

**Product knowledge** (`factory/intel/PRODUCT-DOCS.md`): combine the local official documentation (the
`informatica-docs` tools, preferred for official product facts), reliable web sources (product pages, release notes,
industry use cases and regulations) and your reasoning wherever it enriches the demo. Typical uses:
- a technical audience's depth;
- a capability explained in correct, plain business terms;
- how the capability is used in this customer's industry;
- what each product does in a composition plan or bridge;
- a presales "does it support…" question (answer, and say whether any recording shows it).

Prefer authoritative, version-appropriate sources and make no unsupported claims. Reuse the reference's
`product-docs.md` first, and record new product findings in `_internal/customer/product-docs.md`. Customer facts go
in `customer.json` (section 2).

### Storytelling style
- **Product capability demo:** present the captured capabilities directly, with their value for this
  customer. Chapters follow the capability arc.
- **Persona-based demo:** one realistic, fictional persona (role, objective, challenge, outcome)
  whose business journey shapes the chapters and the personalized content: the datasets, terms and
  stakeholders the persona works with. The persona appears where it carries the story: the
  introduction, chapter openings, decision moments and the summary. Tooltips explain the capability
  in neutral terms (NARRATION.md). Never use a real employee's name.
- **"recommend":** choose the style. Persona-based suits business and mixed audiences and journeys
  with a clear end-to-end task. Capability suits executives who want breadth, and technical audiences.
  State the choice and the reason in `story.rationale`.

### Audience and duration
- **Executive:** business outcomes, trust, ownership, compliance and decisions. Fewer, richer steps; omit
  whole beats that add mechanics but no value. Each tooltip: the capability in one clause, then the value.
- **Business users / stewards:** capabilities and the practical workflow: what each one does in their work.
- **Technical:** how it works (relevant fields, relationships, rules and configuration), with full
  functional depth, but still without listing the screen.
- **Mixed:** business framing, with a technical clause where it helps.
- **Unknown audience and duration:** keep every reference step (enforced). Personalize the content and the narration only.
- **Duration** is estimated per step (about 25 s per tooltip, 40 s per modal, 8 s per click-only step),
  because the presenter talks around concise narration. Reach the requested time by choosing which
  steps to keep, never by lengthening the text.

### `customer-story.json`
```json
{ "schema_name": "customer-story", "schema_version": "1",
  "title": "≤ 70 chars", "style": "capability | persona", "rationale": "why this style and scope",
  "persona": { "name": "", "role": "", "objective": "", "challenge": "", "outcome": "" },
  "scenario": { "title": "", "summary": "", "business_problem": "", "outcome": "" },
  "business_value": [""],
  "chapters": [ { "id": "ch-kebab", "title": "≤ 40 chars", "steps": [
    { "id": "kebab-id", "from": "<reference step id or null>", "screen": "<node_key, new steps only>",
      "type": "MODAL | TOOLTIP | INVISIBLE", "title": "", "narration": ["…"],
      "explain": "capture id (optional override)", "navigate": "capture id (optional override)", "spotlight": false } ] } ] }
```
Rules (validated by `build`):
1. **Steps from the reference** (`from`) keep their reference order. Their screen, explanation target and
   beacons are inherited unless overridden. Omit only whole beats that do not serve the audience; never
   reorder screens or invent routes.
2. **New steps** (no `from`) are introductions, persona moments, chapter openings, bridges or summaries
   (MODAL), or an extra explanation (TOOLTIP with `explain`). Each needs `screen` equal to the screen of
   the step before or after it.
3. **Navigation:**
   - A recorded beacon is kept only where the next step shows the screen it led to in the reference.
     Otherwise the presenter uses Next, and a narration bridge should cover the jump.
   - `navigate` overrides it: only before a screen change the reference recorded, and only with a listed candidate.
   - `explain` must be an id listed on that screen.
4. **The first step** is a MODAL introduction that opens with the business objective or the persona's
   scenario, not a company description. It says the content is illustrative sample data, e.g. "The
   data shown is illustrative." **The last step** is a MODAL summary of the value for this customer,
   without guaranteed outcomes.
5. **Writing:** follow `factory/intel/NARRATION.md`. Show the product, explain the capability,
   communicate the value; don't narrate the screen. Use only what the screens show (after
   personalization). Real customer facts come only from the facts list, and only where they change the
   meaning; anything else is framed generically. No e-mail addresses or personal data.
6. **Consistency:** narration and titles use the personalized names. The build rejects a narration that
   still uses a reference name the screens no longer show.
7. **Composed demos** (`references`, approved plan; the pack has a "Composition" section and screens numbered
   across all references):
   - **Select, don't concatenate.** Choose the journeys and capabilities that serve the request from each
     reference (whole beats; rule 1 applies inside each reference).
   - **One sequential segment per reference**, in the request's order. Every reference contributes at least one step.
   - **Every product switch opens with a new MODAL bridge step** on the screen of a neighbouring step. A beacon
     never leads from one reference to another; the presenter uses Next.
   - **Bridges tell the story, not an integration.** Connect the business thread ("the analytics are only as
     trusted as the customer records behind them"). Never claim a click, data flow, lineage or integration
     between the products that the screens do not show.
   - **One world:** one persona, one terminology and one content map for all screens. A name that appears in
     several products maps to the same replacement everywhere.
8. **Selecting and excluding beats: no orphans, no repetition** (single and composed demos; the build warns):
   - **Lead-ins belong to their beat.** A step whose recorded click leads into a beat you omit (e.g. "follow
     the flow layer by layer" leading into an excluded product, "delivery path confirmed" leading into an
     excluded chat) loses its purpose. Omit it with the beat, or fold its point into a neighbour.
   - **Keep what made steps distinct.** The reference often explains one element in two steps that differ only
     by their specifics (named fields vs. the count of elements; the whole flow vs. one layer). When rewriting
     narration for the customer, keep those specifics (personalized), or merge the steps into one.
   - **New openings don't repeat transitions.** A persona or chapter-opening MODAL must not restate the
     question or transition an adjacent reference step already makes; trim the reference step to its action.
   - **Read the final storyline once in order** before building: no two neighbouring steps make the same point.

### `content-map.json`: personalize the product content (scoped, not a global search and replace)
```json
{ "schema_name": "content-map", "schema_version": "1",
  "entities": [ { "kind": "dataset | business term | domain | system | person | initials | organization | metric | value | other",
                  "from": "visible reference text", "to": "customer text",
                  "match": "words | exact", "screens": ["node_key (optional: limit scope)"], "except": ["capture id"] } ],
  "elements": [ { "node_key": "", "id": "capture id", "to": "replacement text of that one element" } ],
  "images": [ { "alt": "original alt text (or \"id\": capture id)", "state": "empty", "screens": ["optional node_key"] } ],
  "source_terms": ["tell-tale words of the captured industry, reported where they remain"] }
```
`images` and `source_terms` are optional (PERSONALIZATION.md 3 and 4). The same format carries a reference's
baseline sample content and a recording world (`factory/intel/SAMPLE-CONTENT.md`, with optional `keep` and `asset`).
When a reference has a baseline map, personalization starts from its baseline content, not the raw recorded values.
- **Choose data, not product UI or the configured model** (PERSONALIZATION.md 2). Choose datasets, data
  products, business terms and their definitions, domains and subdomains, stakeholders and their initials,
  record names and descriptions, related records, report names, metrics, values and graph labels. Keep
  Informatica product names, menus, tabs, buttons, column headers, field labels, section names, relationship
  and entity types, custom option values and source-system definitions unchanged. Product controls touched
  are listed in the report.
- **Cover all reachable content:** the pack's "Content below the fold or in scrollable areas" is part of the
  demo. Review it screen by screen like the visible inventory.
- **One coherent world:**
  - Every recurring name maps to one replacement on all screens.
  - Related names stay related: a term "Sales Amount" in domain "Product Performance Data" and dataset
    "Sales & Returns Analytics" map to a term, domain and dataset that belong together for this industry.
  - Map longer names before relying on shorter ones. The build handles overlaps by trying the longest name first.
- **`match`:**
  - `words` (default) replaces whole-word occurrences inside any text (descriptions, breadcrumbs).
  - `exact` replaces only a text that is exactly `from`. Use it for short or ambiguous strings,
    e.g. initials "WW", "Insurance" used as a term name, numbers.
  - Use `except` to protect a specific element.
- **Entered and selected values** (pack section of that name): search queries, filter selections and
  form fields must match the personalized results they produced. If results now show "Revenue …", a
  query "sales" becomes e.g. "revenue". Map them with `exact` in the case typed. Leave product settings
  (search type, zoom, page number) alone. E-mail addresses are replaced automatically by
  `"email": "fictional@address"` (default `demo.user@example.com`).
- **`elements`** rewrite one element's whole text, e.g. a description paragraph. The element must hold
  a single text; otherwise use entities.
- **Synthetic but realistic:**
  - Names, values and definitions fit the industry and region.
  - Plausible magnitudes, similar text length (layout is fixed), and no claims that this is the customer's data.
  - Person names are fictional, with consistent initials.
  - Replace the capturing user's own name or organisation where it appears (e.g. an org switcher).
- Read the pack's "Visible content inventory" and "Content below the fold" for exact spellings, and the
  counts showing where each string recurs. After the build, check the report for names "not found",
  reference names that "remain", remaining industry-specific content and the data images.
