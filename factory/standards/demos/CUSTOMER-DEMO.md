# Experience demo workflow (customer, industry, use case, product)

Type: standard

Natural-language entry: "Generate a demo for <customer> …", "a demo for retail banks", "a demo about trusted lineage",
"a demo of what the catalog can do". The AI assistant runs these steps. Deterministic
code is `factory/demos/customize.js`. The assistant handles the interview, research, selection and the story.

## 1. Discovery (native interactive questions)
**CUSTOMER-DEMO-1** First collect what the request already says. Then ask **only** what is missing, in one question to the user:
one call, at most 4 questions. Every option allows "Other" for free text. Never ask again for anything
already given in this conversation or in `experiences/<slug>/profile/customer.json` (INTENT-2, INTENT-14).

| Input | Ask when missing | Options |
|---|---|---|
| What the demo is for | only when the request names none of: a customer, an industry, a use case, a product capability | A customer · An industry · A business use case · The product in general |
| Audience (who watches) | yes | Executive · Business users & data stewards · Technical · Mixed / unknown |
| Duration | yes | ~10 min · ~20 min · ~30 min · No limit / unknown |
| Storytelling style | yes | Let AI recommend (Recommended) · Product capability demo · Persona-based demo |
| Persona (persona style only) | if persona style and none given | Let AI create one (Recommended) · I'll describe it (Other) |
| Focus areas, meeting objectives, website, other context | optional: add as a 4th question only if a slot is free; otherwise accept what is given | No preference · Other |

**CUSTOMER-DEMO-2** The audience is who watches. The persona is whose business journey the demo follows, for example a
claims data steward. They are independent. Skip the interview only when every essential input is
given or the user says so. Testing or editing commands need no interview.

- **CUSTOMER-DEMO-51** **A customer is optional.** Never ask for one, and never invent one, when the request is for:

  | `experience.type` | The demo is for | Context folder and what is researched |
  |---|---|---|
  | `customer` | a named organization | `experiences/<customer>/`; sections 2 and 3 as written |
  | `industry` | organizations of an industry (and region) | `experiences/<industry>/`; the industry's typical challenges, terms and regulations |
  | `use-case` | one business need in any organization | `experiences/<use-case>/`; the need, its usual causes and its outcome |
  | `product` | what the product can do | `experiences/<product or theme>/`; product knowledge only, no industry research |

- **CUSTOMER-DEMO-52** **No irrelevant questions.** For an industry, use-case or product demo, ask neither for a website, a meeting
  objective nor a persona. Audience and duration are asked only when they change which capabilities are shown;
  with a clear focus and nothing said, use a mixed audience and the beats that serve the focus, and say so as an
  assumption in the selection question.

## 2. Research (reliable public sources)
- **CUSTOMER-DEMO-3** Use the customer's website (if given) and other reliable public sources: official sites, annual
  reports, regulators, reputable press. Use WebFetch or WebSearch. Never send capture content or private
  data to outside services (PRODUCT-DOCS-6); send only the customer's public name or URL.
- **CUSTOMER-DEMO-4** Record **facts** (with source URL and date) separately from **assumptions** (illustrative, e.g.
  likely data domains). Never invent internal systems, staff, figures or requirements (PRODUCT-DOCS-4).
- **CUSTOMER-DEMO-5** Research shapes the use case, persona and personalized content. It is not presented as such: the
  narration uses a fact only where it directly changes the meaning of a step (NARRATION-23).
- **CUSTOMER-DEMO-6** Save `experiences/<slug>/profile/customer.json`, which is reusable by this customer's demos. Refresh it when it
  is older than ~90 days.
```json
{ "schema_name": "customer-context", "schema_version": "1", "name": "", "slug": "", "website": "",
  "industry": "", "region": "", "researched_at": "YYYY-MM-DD",
  "facts": [{ "fact": "", "source": "URL", "retrieved": "YYYY-MM-DD" }],
  "assumptions": ["illustrative, not verified"], "notes": "" }
```
- **CUSTOMER-DEMO-53** Other contexts keep the same kind of knowledge in `experiences/<context>/profile/context.json`
  (`{ "schema_name": "experience-context", "schema_version": "1", "type", "name", "slug", "facts": [], "assumptions": [], "notes" }`;
  `pack` creates it). Research an industry or a use case only as far as the story needs it: typical, sourced facts;
  nothing about one organization.

## 3. Reference selection and approval (always, before generation)
**CUSTOMER-DEMO-7** Generation never starts without the user's explicit approval of the references, even when only one reference fits or
the user already named one. `pack` refuses a request without a recorded approval.
1. **CUSTOMER-DEMO-8** **Shortlist.** `node factory/factory.js customer library --brief` (products and capabilities with depth for every
   reference). Match the focus areas, objectives, audience and duration. Keep the relevant references only.
2. **CUSTOMER-DEMO-9** **Compare the candidates.** `node factory/factory.js customer library --only <id>,<id>` (full entries: scenario,
   personas, chapters, personalizable content). Read nothing else about the references. When several fit, give a concise
   comparison, a few lines each, no scores:
   - storyline and journey (who does what, chapters, full length versus the requested duration);
   - the requested capabilities it covers and their depth (steps; one or two steps is a glimpse, not a journey);
   - unique versus overlapping content with the other candidates;
   - audience fit and limitations (what it does not show, personalization limits).
   References marked "Same recording as" are versions of one journey: compare them as versions (edits, length).
3. **CUSTOMER-DEMO-10** **Recommend** the best reference, or a composition when no single reference covers the request (3a), with the reason
   in one or two sentences.
4. **CUSTOMER-DEMO-11** **Ask once** (one question to the user): the recommendation first (marked Recommended), then the other suitable
   references, then "Combine <a> + <b>" when that makes sense. The user may choose another reference or ask for a
   composition (then present the 3a plan and ask once more, only for that). With a single suitable reference, or when
   the user named one, still show the short summary (what it covers, depth, limitations) and ask for confirmation.
5. **CUSTOMER-DEMO-12** **Record the approval** with `node factory/factory.js approve <output> --statement "<the user's words>"` after the
   request names the chosen `reference` (or `references`). The engine writes `selection` (section 4) with the exact
   references and their current edits revisions; do not write it by hand. If a reference changes before `pack` (new
   edits revision), `pack` stops: show what changed and ask again.
- **CUSTOMER-DEMO-13** **No match:** say so plainly (e.g. "no captured journey covers MDM customer 360"), name the closest reference and
  what is missing, and suggest recording a new journey. Do not stitch unrelated journeys together.
- **CUSTOMER-DEMO-14** Only references with reference knowledge are eligible; others need the M05.1 pipeline first.
- **CUSTOMER-DEMO-15** **One reference is the normal case.** Recommend it whenever it meets the request sufficiently.

### 3a. Cross-reference composition (only with the user's approval)
**CUSTOMER-DEMO-16** When the request needs capabilities that no single reference covers and several references together do, recommend a
composition with a concise **composition plan**; the approval of this plan is the selection approval (one question):
- the references, in story order, and why each one;
- the capabilities included from each, and those excluded (with the reason);
- the proposed storyline: segments, bridges at each product switch, persona;
- the limitations: what the bridges may not claim (no captured link between the products), personalization limits.
  Check what each product really does before writing the bridges: local documentation and official web sources (PRODUCT-DOCS.md).

**CUSTOMER-DEMO-17** After approval write `"references": ["demo-reference:<a>", "demo-reference:<b>"]` (story order) in the request,
then record the answer with `factory.js approve`: it writes `"composition_approved": true` and the `selection` with
the same references. Never combine references without that approval. Composition happens in
the customer demo only; the references and other demos are not changed.

## 4. Request, pack, authoring, build
Demo folder: `experiences/<customer-slug>/demos/<demo-slug>/`. Write `_internal/customer/request.json`:
```json
{ "experience": { "type": "customer | industry | use-case | product", "name": "Retail banking" },
  "customer": "customer:<slug> (customer demos only)", "customer_name": "", "reference": "demo-reference:<id>",
  "audience": "executive | business | technical | mixed | unknown", "duration_minutes": 20,
  "style": "capability | persona | recommend", "persona": null, "focus": [""], "objectives": [""], "context": "",
  "selection": { "approved": true, "approved_on": "YYYY-MM-DD", "references": ["demo-reference:<id>"],
                 "revisions": { "demo-reference:<id>": 0 }, "note": "why, in the user's terms" } }
```
**CUSTOMER-DEMO-54** Without a customer, leave `customer` and `customer_name` out. Put the capabilities that matter in `focus`: the
request is then a selection, and the demo shows only the beats that serve it.

**CUSTOMER-DEMO-18** `selection` records the user's approval (section 3): `references` equals `reference` (or `references`, same order) and
`revisions` holds each one's approved edits revision. `pack` and `build` enforce it; never fill it without the user's answer (INTENT-18).
Then:
```
node factory/factory.js customer pack  experiences/<context>/demos/<demo>     # pins the reference, writes pack.md
# AI: read pack.md and follow "Authoring" below → customer-story.json + content-map.json (same folder)
node factory/factory.js customer build experiences/<context>/demos/<demo>     # validates, personalizes, builds
```
**CUSTOMER-DEMO-19** While authoring, check the story and content map in under a second (no rendering, nothing written) before the full
build: `node factory/factory.js customer build experiences/<context>/demos/<demo> --check`. It reports the story,
navigation, composition and content-map rules and warnings; names found on screens, remaining names, images and
entered values need the full build. Unchanged screens are not rendered again (cache `.cache/render/`), so a rebuild
after a story fix takes seconds.

**CUSTOMER-DEMO-20** Read `_internal/customer/report.md`. Fix any rejection or warning that matters, then rebuild. Run
`node factory/factory.js check experiences/<customer>/demos/<demo>` once (about a second per step, read-only): it reports
screens that do not load, script errors, network requests and tooltips or highlights cut off or covered. Present
`demo.html`, then summarise:
- what was personalized;
- the reference steps that were omitted;
- the illustrative assumptions;
- the content and data images kept as captured, and why (report: remaining industry-specific content, data images);
- the remaining limitations.

**CUSTOMER-DEMO-21** Later changes are refinements in plain words (REFINING.md), not a new generation. The user reviews and never edits by
hand; the Studio is built only when the user explicitly asks for it (`factory.js studio <demo>`).

## Authoring (AI): `customer-story.json` and `content-map.json`
**CUSTOMER-DEMO-22** Use only `pack.md`, this document, `factory/standards/demos/NARRATION.md` (the narration standard), `factory/standards/demos/PERSONALIZATION.md`
(the personalization standard) and, if needed, the reference's `_internal/intelligence/`
(evidence.md, and `product-docs.md` when it exists). Do not read other customer demos.

**CUSTOMER-DEMO-23** **Product knowledge** (`factory/standards/shared/PRODUCT-DOCS.md`): follow it (sources PRODUCT-DOCS-1,
authoritative first PRODUCT-DOCS-2). Typical uses:
- a technical audience's depth;
- a capability explained in correct, plain business terms;
- how the capability is used in this customer's industry;
- what each product does in a composition plan or bridge;
- a presales "does it support…" question (answer, and say whether any recording shows it).

**CUSTOMER-DEMO-24** Authoritative, version-appropriate sources and no unsupported claims (PRODUCT-DOCS-2, PRODUCT-DOCS-3,
PRODUCT-DOCS-4). Reuse the reference's
`product-docs.md` first, and record new product findings in `_internal/customer/product-docs.md`. Customer facts go
in `customer.json` (section 2).

### Storytelling style
- **CUSTOMER-DEMO-25** **Product capability demo:** present the captured capabilities directly, with their value for this
  customer. Chapters follow the capability arc.
- **CUSTOMER-DEMO-26** **Persona-based demo:** one realistic, fictional persona (role, objective, challenge, outcome)
  whose business journey shapes the chapters and the personalized content: the datasets, terms and
  stakeholders the persona works with. The persona appears where it carries the story: the
  introduction, chapter openings, decision moments and the summary. Tooltips explain the capability
  in neutral terms (NARRATION-25, NARRATION-26). Never use a real employee's name.
- **CUSTOMER-DEMO-27** **"recommend":** choose the style. Persona-based suits business and mixed audiences and journeys
  with a clear end-to-end task. Capability suits executives who want breadth, and technical audiences.
  State the choice and the reason in `story.rationale`.

### Business value and selection
- **CUSTOMER-DEMO-55** **Start from the need.** Write the context's business question first ("Can we trust the numbers we report?"). Keep the
  beats that answer it, in the reference's order; leave out capabilities that only fill time, and say which in the summary.
- **CUSTOMER-DEMO-56** **Each chapter earns its place:** it opens with the question it answers and ends with what is now possible.
- **CUSTOMER-DEMO-57** **The same screen, a different point.** An executive hears the decision it supports, a steward the work it
  saves, a technical audience how it works. Rewrite the point; never only swap names.
- **CUSTOMER-DEMO-58** **Presales, not training.** No instructions, learning objectives, exercises or "you will learn" (that is an Interactive Guide).
- **CUSTOMER-DEMO-59** **Without a customer,** speak to the situation ("a bank that reports to several regulators"), not to a named organization.
  Product demos stay neutral: what each capability does and why it matters anywhere.

### Audience and duration
- **CUSTOMER-DEMO-28** **Executive:** business outcomes, trust, ownership, compliance and decisions. Fewer, richer steps; omit
  whole beats that add mechanics but no value. Each tooltip: the capability in one clause, then the value (NARRATION-27).
- **CUSTOMER-DEMO-29** **Business users / stewards:** capabilities and the practical workflow: what each one does in their work (NARRATION-28).
- **CUSTOMER-DEMO-30** **Technical:** how it works (relevant fields, relationships, rules and configuration), with full
  functional depth, but still without listing the screen (NARRATION-29).
- **CUSTOMER-DEMO-31** **Mixed:** business framing, with a technical clause where it helps (NARRATION-30).
- **CUSTOMER-DEMO-32** **Unknown audience and duration, and no focus:** keep every reference step (enforced). Personalize the content and the narration only.
- **CUSTOMER-DEMO-33** **Duration** is estimated per step (NARRATION-31),
  because the presenter talks around concise narration. Reach the requested time by choosing which
  steps to keep, never by lengthening the text.

### `customer-story.json`
```json
{ "schema_name": "customer-story", "schema_version": "1",
  "title": "≤ 70 chars", "style": "capability | persona", "rationale": "why this style and scope",
  "persona": { "name": "", "role": "", "objective": "", "challenge": "", "outcome": "" },
  "scenario": { "title": "", "summary": "", "business_problem": "", "outcome": "" },
  "business_value": [""],
  "chapters": [ { "id": "ch-kebab", "title": "≤ 40 chars", "product": "product shown, optional (AUTHORING-30)", "concepts": ["<product>/<concept id>, optional"], "steps": [
    { "id": "kebab-id", "from": "<reference step id or null>", "screen": "<node_key, new steps only>",
      "type": "MODAL | TOOLTIP | INVISIBLE", "title": "", "narration": ["…"],
      "explain": "capture id or list of ids (optional override)", "navigate": "capture id (optional override)", "spotlight": false } ] } ] }
```
Rules (validated by `build`):
1. **CUSTOMER-DEMO-34** **Steps from the reference** (`from`) keep their reference order. Their screen, explanation target and
   beacons are inherited unless overridden. Omit only whole beats that do not serve the audience; never
   reorder screens or invent routes.
2. **CUSTOMER-DEMO-35** **New steps** (no `from`) are introductions, persona moments, chapter openings, bridges or summaries
   (MODAL), or an extra explanation (TOOLTIP with `explain`). Each needs `screen` equal to the screen of
   the step before or after it.
3. **CUSTOMER-DEMO-36** **Navigation:**
   - A recorded beacon is kept only where the next step shows the screen it led to in the reference.
     Otherwise the presenter uses Next, and a narration bridge should cover the jump.
   - `navigate` overrides it: only before a screen change the reference recorded, and only with a listed candidate.
   - `explain` must be an id listed on that screen.
4. **CUSTOMER-DEMO-37** **The first step** is a MODAL introduction that opens with the business objective or the persona's
   scenario, not a company description (NARRATION-24). It says the content is illustrative sample data, e.g. "The
   data shown is illustrative." **The last step** is a MODAL summary of the value for this customer,
   without guaranteed outcomes (NARRATION-16).
5. **CUSTOMER-DEMO-38** **Writing:** follow `factory/standards/demos/NARRATION.md` (NARRATION-1). Use only what the screens show (after
   personalization; PRODUCT-DOCS-5). Real customer facts come only from the facts list, and only where they change the
   meaning; anything else is framed generically. No e-mail addresses or personal data (NARRATION-18).
6. **CUSTOMER-DEMO-39** **Consistency:** narration and titles use the personalized names. The build rejects a narration that
   still uses a reference name the screens no longer show.
7. **CUSTOMER-DEMO-40** **Composed demos** (`references`, approved plan; the pack has a "Composition" section and screens numbered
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
8. **CUSTOMER-DEMO-41** **Selecting and excluding beats: no orphans, no repetition** (single and composed demos; the build warns):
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
                  "asset": "<type>:<id>, optional", "field": "name | description | alias | …", "type": "<product>/<concept id>, optional",
                  "match": "words | exact", "screens": ["node_key (optional: limit scope)"], "except": ["capture id"] } ],
  "elements": [ { "node_key": "", "id": "capture id", "to": "replacement text of that one element" } ],
  "images": [ { "alt": "original alt text (or \"id\": capture id)", "state": "empty", "screens": ["optional node_key"] } ],
  "source_terms": ["tell-tale words of the captured industry, reported where they remain"] }
```
`images` and `source_terms` are optional (PERSONALIZATION.md 3 and 4). The same format carries a reference's
baseline sample content and a recording world (`factory/standards/shared/SAMPLE-CONTENT.md`, with optional `keep` and `asset`).
**CUSTOMER-DEMO-42** When a reference has a baseline map, personalization starts from its baseline content, not the raw recorded values.
- **CUSTOMER-DEMO-43** **Choose data, not product UI or the configured model** (PERSONALIZATION.md 2, PERSONALIZATION-4). Choose datasets, data
  products, business terms and their definitions, domains and subdomains, stakeholders and their initials,
  record names and descriptions, related records, report names, metrics, values and graph labels. Keep
  the product's own names, menus, tabs, buttons, column headers, field labels, section names, relationship
  and entity types, custom option values and source-system definitions unchanged (PERSONALIZATION-4). Product controls touched
  are listed in the report.
- **CUSTOMER-DEMO-44** **Cover all reachable content:** the pack's "Content below the fold or in scrollable areas" is part of the
  demo (PERSONALIZATION-2). Review it screen by screen like the visible inventory.
- **CUSTOMER-DEMO-45** **One coherent world** (PERSONALIZATION-3):
  - Every recurring name maps to one replacement on all screens.
  - Related names stay related: a term "Sales Amount" in domain "Product Performance Data" and dataset
    "Sales & Returns Analytics" map to a term, domain and dataset that belong together for this industry.
  - Map longer names before relying on shorter ones. The build handles overlaps by trying the longest name first.
- **CUSTOMER-DEMO-60** **Business things have an identity.** Give the names and descriptions that carry the story an `asset`
  (`"business-term:approved-premium"`, the same id wherever the same thing appears), its `field` and, when a concept exists,
  its `type`. One asset keeps one name on every screen and in every composed reference (checked).
- **CUSTOMER-DEMO-61** **The context's world.** The pack lists the names this context already uses (its guides and demos). Reuse them for
  the same screens. A successful build adds the new names that have an `asset`; it never changes an existing one.
- **CUSTOMER-DEMO-62** **Quality of written content:** BUSINESS-CONTENT.md applies. Content of a declared asset that
  breaks it stops the build; other content is a warning.
- **CUSTOMER-DEMO-46** **`match`:**
  - `words` (default) replaces whole-word occurrences inside any text (descriptions, breadcrumbs).
  - `exact` replaces only a text that is exactly `from`. Use it for short or ambiguous strings,
    e.g. initials "WW", "Insurance" used as a term name, numbers.
  - Use `except` to protect a specific element.
- **CUSTOMER-DEMO-47** **Entered and selected values** (pack section of that name): search queries, filter selections and
  form fields must match the personalized results they produced. If results now show "Revenue …", a
  query "sales" becomes e.g. "revenue". Map them with `exact` in the case typed. Leave product settings
  (search type, zoom, page number) alone. E-mail addresses are replaced automatically by
  `"email": "fictional@address"` (default `demo.user@example.com`).
- **CUSTOMER-DEMO-48** **`elements`** rewrite one element's whole text, e.g. a description paragraph. The element must hold
  a single text; otherwise use entities.
- **CUSTOMER-DEMO-49** **Synthetic but realistic:**
  - Names, values and definitions fit the industry and region.
  - Plausible magnitudes, similar text length (layout is fixed), and no claims that this is the customer's data.
  - Person names are fictional, with consistent initials.
  - Replace the capturing user's own name or organisation where it appears (e.g. an org switcher).
- **CUSTOMER-DEMO-50** Read the pack's "Visible content inventory", "Long texts in full" and "Content below the fold" for exact spellings, and the
  counts showing where each string recurs. After the build, check the report for names "not found",
  reference names that "remain", remaining industry-specific content and the data images.
