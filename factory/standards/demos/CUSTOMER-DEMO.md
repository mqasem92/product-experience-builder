# Experience demo workflow (customer, industry, use case, product)

Type: standard

Natural-language entry: "Generate a demo for <customer> …", "a demo for retail banks", "a demo about trusted lineage",
"a demo of what the catalog can do". The AI assistant runs these steps. Deterministic
code is `factory/demos/customize.js`. The assistant handles the interview, research, selection and the story.

**CUSTOMER-DEMO-88** **Customer-inspired, never customer-represented** (D-P30; every experience type). Research makes the demo deeply relevant: the industry, the
business operations, the priorities and the use cases it suggests (an energy company: predictive maintenance, refinery operations, HSE, demand forecasting; a
ministry of health: patient safety, hospital capacity, clinical AI). What the audience sees is an illustrative scenario of an organization like the customer,
never the customer itself:
- **The customer's name stays internal** (profile, research, request, folders). No screen, title, narration, record, asset or identifier shows it, its
  brand or a word built on it. The organization is described by its kind ("a global energy enterprise"); records and assets get names that describe what they
  are in that industry ("Enterprise AI Governance Council", `industrial_demand_forecast`). The build refuses the customer's name anywhere in the demo.
- **No researched fact in the demo:** no statistic, corporate claim, programme or initiative of the customer, in any words. Sources stay in the profile.
- **Nothing implies the customer's real organization:** its systems, employees, policies, practices, data, regulatory obligations or compliance status. The
  story speaks of what an organization like this can do ("This dashboard illustrates how an energy enterprise can keep visibility across its AI initiatives").
- **Product and regulation stay accurate and grounded** (PRODUCT-DOCS.md, CUSTOMER-DEMO-83): explain what the product does and what a regulation says, never
  what the customer does about it.
- **The template states that the demo is illustrative** (a fixed disclaimer on the opening and completion pages); the story does not repeat it.

These are principles, not naming patterns or sentences to copy: the words adapt to the industry, the product, the audience and the storytelling style.

## 1. Discovery (four interactive questions, then one brief)
**CUSTOMER-DEMO-1** Ask these questions in this order, with these words and only these options. Skip a question that the request, the conversation or the context's profile already
answers (INTENT-2); when all four are settled, go straight to the demo brief.

| # | Question | Options | Recorded as |
|---|---|---|---|
| 1 | **Who is this demo for?** | Customer-specific · Industry-specific · Generic Demo | `experience.type`: `customer`, `industry`; generic is `use-case` (a business need) or `product` (what the product can do), judged from the content and never asked |
| 2 | **What would you like to demonstrate?** | Select from the Reference Library · Describe what I want to demonstrate | `reference` or `references`, `needs` |
| 3 | **What type of demo experience do you prefer?** | Full Product Journey · Executive Overview · Business Demonstration · Technical Deep Dive | `mode`: `standard`, `executive`, `business`, `technical` |
| 4 | **How would you like to present the story?** | Persona-led · Product-led · Use Case-led | `style`: `persona`, `capability`, `use-case` |

5. **Interactive guides** (CUSTOMER-DEMO-76): one Yes or No.
6. **Demo brief and approval** (CUSTOMER-DEMO-11).

- **CUSTOMER-DEMO-71** **The questions** (presented as COMMUNICATION-4 says). Questions 1 to 4 have one answer each, except the Reference Library choice. A follow-up comes right after the
  answer that needs it, before the next question, and only for what is still unknown:
  - **Question 1:** Customer-specific: the customer's name. Industry-specific: the industry. Generic Demo: nothing. Offer existing contexts as options; another name is typed in the tool's own free-text answer.
  - **Question 2, Reference Library:** the actual references (`factory.js library --demos`) by their real titles, each with a few words on what it shows, several may be chosen. More
    than fit in one question continue in a second one of the same call. **Never show or name the references before the user chooses the Reference Library**, except after a request that asked what is available: discovery
    then came first (INTENT-29), the references chosen there answer question 2, and question 2 is not asked.
  - **Question 2, Describe:** the objectives, products or capabilities, with a few of the library's products or capabilities as suggestions (not references) and free text. Then find the suitable references or a
    combination yourself (section 3) and propose them in the brief.
  - **Question 4, Persona-led:** the user gives the persona and scenario, or the author proposes them in the brief.
- **CUSTOMER-DEMO-75** **Nothing else is asked.** "AI recommended" is never an option; a user who asks for a recommendation in words gets one in the brief. Duration, website and
  other business context are used when given, never asked by default.
- **CUSTOMER-DEMO-76** **Interactive guides.** Just before the brief, ask: **"Would you like to include related interactive guides in your demo?"** Yes · No. Skip it when
  the user already said so, or when no Guide Reference covers anything the demo shows (the brief then says so). Never ask which guides: you choose them (section 4a) and name them in the brief, so
  the brief's approval covers them. Keep the answer in the request (`"guides": true` or `false`).
- **CUSTOMER-DEMO-2** **Not asked:** the audience and the mode. The experience type says both (Full Product Journey: mixed; the others: executives, business users,
  technical people); an audience the user names is used (`audience`). The persona is whose journey the demo follows, not who watches.
- **CUSTOMER-DEMO-72** **Persona-led:** the user may give the persona and the scenario; otherwise propose a fictional one, with its scenario, in the brief (`persona` in the request).
- **CUSTOMER-DEMO-63** **The mode says how the reference is used.** The user approves it with the demo brief.

  | Experience type | `mode` | The demo |
  |---|---|---|
  | Full Product Journey | `standard` | The complete approved reference journey and its clicks. The content is personalized; words and highlights may adapt to the context and the storytelling style. Any audience |
  | Executive Overview | `executive` | Business outcomes, trust and decisions |
  | Business Demonstration | `business` | Capabilities in daily work |
  | Technical Deep Dive | `technical` | How it works, as far as the recording shows it |

  Executive, business and technical are **adapted** modes. A technical demo cannot go deeper than the recording: when the request needs more, say so in the brief.
  The mode decides coverage and the depth of explanation, never the quality of personalization: every shown screen, silent ones included, is personalized
  to the same depth (PERSONALIZATION-3).

- **CUSTOMER-DEMO-51** **A customer is optional.** Never insist on one, and never invent one.

  | `experience.type` | The demo is for | Context folder and what is researched |
  |---|---|---|
  | `customer` | a named organization | `experiences/<customer>/`; sections 2 and 3 as written |
  | `industry` | organizations of an industry (and region) | `experiences/<industry>/`; the industry's typical challenges, terms and regulations |
  | `use-case` | one business need in any organization | `experiences/<use-case>/`; the need, its usual causes and its outcome |
  | `product` | what the product can do | `experiences/<product or theme>/`; product knowledge only, no industry research |

- **CUSTOMER-DEMO-52** **No irrelevant questions.** Testing or editing commands need no discovery.

## 2. Research (reliable public sources)
- **CUSTOMER-DEMO-3** Use the customer's website (if given) and other reliable public sources: official sites, annual
  reports, regulators, reputable press. Use WebFetch or WebSearch. Never send capture content or private
  data to outside services (PRODUCT-DOCS-6); send only the customer's public name or URL.
- **CUSTOMER-DEMO-4** Record **facts** (with source URL and date) separately from **assumptions** (illustrative, e.g.
  likely data domains). In the brief, mark each one *you told us*, *sourced* or *assumed*. Facts inform the scenario and stay internal
  (CUSTOMER-DEMO-88); prefer primary sources (the organization, a regulator, a report); an encyclopedia or a news summary is background only. Never invent internal systems, staff, figures or requirements (PRODUCT-DOCS-4).
- **CUSTOMER-DEMO-5** Look for what the recorded capabilities can answer: priorities, programmes, obligations. Research shapes the use case, persona and personalized content. It is never shown: no fact, statistic or claim
  of the customer appears in the demo (CUSTOMER-DEMO-88).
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
   reference). Write down what the demo must answer (the **needs**), from the objective, the focus and the research. Search results match
   words: judge coverage by meaning. Keep the relevant references only.
2. **CUSTOMER-DEMO-9** **Compare the candidates.** `node factory/factory.js customer library --only <id>,<id>` (full entries: scenario,
   personas, chapters, personalizable content). Read nothing else about the references. When several fit, give a concise
   comparison, a few lines each, no scores:
   - storyline and journey (who does what, chapters, full length versus the requested duration);
   - the requested capabilities it covers and their depth (steps; one or two steps is a glimpse, not a journey);
   - unique versus overlapping content with the other candidates;
   - audience fit and limitations (what it does not show, personalization limits).
   **CUSTOMER-DEMO-64** Rate every need for every candidate: `journey` (shown and explained from start to result), `glimpse` (seen in passing) or
   `missing`. A glimpse is never presented as coverage.
   References marked "Same recording as" are versions of one journey: compare them as versions (edits, length).
3. **CUSTOMER-DEMO-10** **Recommend** the best reference, or a composition (3a), with the reason in one or two sentences.
4. **CUSTOMER-DEMO-11** **Ask once, with one demo brief** that says everything in a page: context and needs, references and their coverage per need, experience type, storytelling style (with the
   persona and scenario, or the use case), expected length (Standard: the reference's full length; say when it exceeds the requested time), facts and assumptions (internal: they shape the scenario, the demo never shows them), how the organization is described (CUSTOMER-DEMO-88), the
   industry portfolio in one line (the core business areas the inventory will show and the share left to generic functions, CUSTOMER-DEMO-86), the
   regulatory and business frame (CUSTOMER-DEMO-83), and limits. It includes the proposed storyline in a few lines. What you chose yourself is marked as such. One question to the user: the recommendation first (marked Recommended), then the other suitable
   references, then "Combine <a> + <b>" when that makes sense. The user may choose another reference or ask for a
   composition (then present the 3a plan and ask once more, only for that). With a single suitable reference, or when
   the user named one, still show the short summary (what it covers, depth, limitations) and ask for confirmation.
5. **CUSTOMER-DEMO-12** **Record the approval** with `node factory/factory.js approve <output> --statement "<the user's words>"` after the
   request names the `mode`, the `needs` and the chosen `reference` (or `references`). The engine writes `selection` (section 4) with the exact
   references and their current edits revisions; do not write it by hand. If a reference changes before `pack` (new
   edits revision) or the mode is another one, `pack` stops: show what changed and ask again.
- **CUSTOMER-DEMO-83** **The frame, proposed in the brief** (no extra question; PERSONALIZATION-19). When the references carry a regulation, a sector or a
  business model of their own world, the brief says which frame the demo uses: `keep` the captured one, `add` a relevant local or international one beside it,
  or `adapt` to it, naming the frameworks and their reliable (preferably primary) sources. It separates three things, each marked *you told us*, *sourced* or
  *assumed*: verified customer facts, the illustrative configuration (configurable items the demo adapts, PERSONALIZATION-16) and the synthetic business
  scenario. The approved frame goes in the request (`frame`). A configured category is not kept merely because it was captured: the frame decides. The
  frame describes the regulation accurately; the scenario's compliance status is illustrative, never the customer's practice or obligation (CUSTOMER-DEMO-88).
- **CUSTOMER-DEMO-13** **No match:** say so plainly (e.g. "no captured journey covers MDM customer 360"), name the closest reference and
  what is missing, and suggest recording a new journey. Do not stitch unrelated journeys together.
- **CUSTOMER-DEMO-14** Only references with reference knowledge are eligible; others need the M05.1 pipeline first.
- **CUSTOMER-DEMO-15** **One reference is the starting point,** and enough when it tells the customer's story fully. Compare it with a composition whenever another
  reference adds something the customer cares about.

### 3a. Cross-reference composition (only with the user's approval)
**CUSTOMER-DEMO-16** Recommend a composition when all three hold: **customer relevance** (each reference answers a need this customer has),
**complementary capabilities** (each shows as a journey what the other lacks or only touches) and **storyline coherence** (one business question runs through
both). A missing essential capability is the strongest case, not the only one. When the thread is weak or the journeys overlap, recommend one reference or
separate demos. Give a concise **composition plan**, part of the demo brief (one question):
- the references, in story order, and why each one;
- the capabilities included from each, and in an adapted mode those excluded (with the reason);
- the proposed storyline: segments, bridges at each product switch, persona;
- the limitations: what the bridges may not claim (no captured link between the products), personalization limits.
  Check what each product really does before writing the bridges: local documentation and official web sources (PRODUCT-DOCS.md).

**CUSTOMER-DEMO-17** After approval write `"references": ["demo-reference:<a>", "demo-reference:<b>"]` (story order) in the request,
then record the answer with `factory.js approve`: it writes `"composition_approved": true` and the `selection` with
the same references. Never combine references without that approval. Composition happens in
the customer demo only; the references and other demos are not changed.

## 4. Request, pack, authoring, build
Demo folder: `experiences/<customer-slug>/<product>/demos/<demo-slug>/`. Write `_internal/customer/request.json`:
```json
{ "experience": { "type": "customer | industry | use-case | product", "name": "Retail banking" },
  "customer": "customer:<slug> (customer demos only)", "customer_name": "", "reference": "demo-reference:<id>",
  "mode": "standard | executive | business | technical",
  "needs": [{ "need": "what the demo must answer", "coverage": { "demo-reference:<id>": "journey | glimpse | missing" }, "note": "" }],
  "audience": "optional: executive | business | technical | mixed", "duration_minutes": null,
  "style": "capability | persona | use-case", "persona": null, "focus": [""], "objectives": [""], "context": "",
  "frame": { "approach": "keep | add | adapt", "frameworks": ["…"], "sources": ["URL"], "note": "" },
  "names": [{ "from": "recorded name (optional: the core names settled in the brief; CUSTOMER-DEMO-86)", "to": "new name", "naming": "technical (identifier stems; optional, BUSINESS-CONTENT-14)" }],
  "selection": { "approved": true, "approved_on": "YYYY-MM-DD", "references": ["demo-reference:<id>"], "mode": "standard",
                 "revisions": { "demo-reference:<id>": 0 }, "note": "why, in the user's terms" } }
```
**CUSTOMER-DEMO-54** Without a customer, leave `customer` and `customer_name` out. Put the capabilities that matter in `focus`: the
an adapted demo shows only the beats that serve it. `frame` is optional (CUSTOMER-DEMO-83); without it the captured frame is kept.

**CUSTOMER-DEMO-18** `selection` records the user's approval (section 3): `references` equals `reference` (or `references`, same order), `mode` equals the request's and
`revisions` holds each one's approved edits revision. `pack` and `build` enforce it; never fill it without the user's answer (INTENT-18).
Then:
```
node factory/factory.js customer pack  experiences/<context>/<product>/demos/<demo>     # pins the reference, writes pack.md, pack/shared.md, pack/screens/S<n>.md
# AI: read pack.md and follow "Authoring" below → customer-story.json + content-map.d/U<k>.json (CUSTOMER-DEMO-86)
node factory/factory.js customer build experiences/<context>/<product>/demos/<demo>     # validates, personalizes, builds
```
**CUSTOMER-DEMO-86** **Translate the reference's business world, record by record** (SAMPLE-CONTENT-21 to -23, L-122). `pack` needs the world of
each reference's recording, prepared once with the reference (it names the command when it is missing; `--without-world` continues the old way,
slower). `pack` writes `pack/parts/U<k>.md`, whole records divided by size (one part for a small world, so one author; at most five; related
records, such as a use case and its model, in one part): every text of a record that a screen shows, hidden and scrolled ones included, with the
terms that carry the source world marked; the shown texts that run a record's name into more words; and, in part 1, the configuration that carries
the source world with the other configuration beside it. `pack/world.md` indexes the records by type: their names, the screens that show them, their
profile (what the recording classifies them as) and their part.
**One mind makes the shared decisions, parallel authors execute them (L-136): the industry portfolio.** After the approval, the main session plans,
from `pack/world.md`, the brief and the profile, every decision that more than one text depends on, and writes it in request `names`
(`[{ "from": "<recorded text>", "to": "…" }]`): the record names of the inventory (use cases, agents, models, systems, data sets, business areas,
legal entities, domains), the identifier stems and words built on the recorded world's terms ("retail_demo", "enriched_sales_…"; each with
`"naming": "technical"`, and any name whose asset is technical though its concept is not), the people, and,
when the frame adapts, its key labels (risk tiers, the frame's name). It then runs `pack` again (everything is reused: seconds) and `--check` once
(seconds) for the lists that renaming puts out of name order, before the authors start.
- **The planned industry dominates where the viewer looks.** Each record keeps its kind and profile (type, risk tier, stage, the decisions it
  supports), so counts, charts and registers stay true, and gets a name of what such a record is in the context's core business (for an energy
  enterprise: exploration, production, refining, pipelines, maintenance, process safety; for a hospital: care pathways, clinical operations). Records
  shown on many screens and those the story opens come first. Generic enterprise functions (HR, finance, IT) remain where a real organization of this
  kind would have them, as a minority. A record bound by a recorded value (a search the story types, a list sorted by name) keeps a fitting name,
  or the value follows it.
- The brief's core names (CUSTOMER-DEMO-88) are the first entries; the rest of the portfolio follows them, in their spirit, without a new question.
- **A name is written whole, never as one common word that the product also uses** (CUSTOMER-DEMO-89, L-140): a record that the recording calls
  "Product" or "Customer" is renamed by its identity (`asset`, `field`) or by a name long enough to be its own, never by a bare word that a product
  label, a heading or another name also contains. The build refuses a word-level entry that reaches the product's own text.
- `pack` prints how many record names the brief decides ("Industry portfolio: n of m") and the shared names it has not decided yet; a part file
  lists any still open, and its author keeps them as recorded. `pack` also prints the author briefs, ready to give. The brief owns its names: run
  `pack` again after changing one and `content-map.json` follows (the earlier name is kept in `was`; texts already written take the new name, and the
  check refuses a story that still says the earlier one). Decide names before the authors start all the same: a late change costs a check round.
**Every text that carries the source world has one owner (L-135):** besides its records, a part lists the other texts on its screens that carry the
source world (a kept label of the source frame, a search summary that names a record) and each record's own configured values. `pack` reports the texts
without an owner: always 0.
Side by side:
- **Story author:** `customer-story.json` from pack.md and the screen files it needs, with the names of `content-map.json`; it writes no content map.
  The engine gives the story each record's new name, so recorded record names need no rewrite. The storyline in pack.md marks **[rewrite: …]** each
  step whose recorded title or narration names the recorded world or the frame the brief replaces: those are rewritten (the check refuses them as written).
- **One part author per `U<k>.md`:** `content-map.d/U<k>.json`: the texts of its records, written for the planned industry, never a shared
  decision (a record's or a shared term's name). Records whole (PERSONALIZATION-15): `{ "ref": "<ref>", "to": "…" }` for one
  text, `{ "asset", "field", "to" }` for every text of that field; a record the brief renames is written for its new name. A text that fits the
  planned industry as written gets no entry. A glued text:
  `{ "from": "<exact text>", "to": "…" }`. Configuration (PERSONALIZATION-16, PERSONALIZATION-19): `{ "from", "to", "class": "configured",
  "basis" }`, a whole-text replacement; one record's own configured value adds its `asset` and applies on that record's pages only. Names of
  records outside the part stay as recorded: the engine gives every translated text the new names, and derives technical forms and composite texts.
- Entries with `from`, `elements` and `images` work as before and win over the world.

**CUSTOMER-DEMO-89** **A replacement never changes the product's own text** (L-140). A word-level entry (a brief name or a content-map entity that is not `exact`
and not tied to one element) must not reach text that belongs to the product: a UI element of the evidence (a control, a heading, a section title) or a native
label of the product's concepts, that no record of the business world owns (`content/native.js` `productText`: decided by the element's role and by who owns the
text, never by a word list). "Product" renamed for a record must leave "Product 360", "Data Product Summary" and "Show Preview" alone. `--check` and the build
refuse it, naming the entry, the text and its screens. Fix it by scoping the entry to its record (`asset` and `field`, `match: "exact"`), or, when the product
lets the customer configure that label, declare it `class: "configured"` with its `basis` (PERSONALIZATION-16). The context's world keeps only what the demo's
latest build produces: an earlier entry of this demo that the build no longer uses is removed (another demo's entries are never touched).

**CUSTOMER-DEMO-87** **What must change, and what may stay.** With a world-backed map, the build refuses a text on a shown screen (hidden and
scrolled text counts) that carries the source world: one of the world's tell-tale `terms`, or, when the approved frame adapts, one of its `frame_terms`
(the recorded frame's vocabulary) and, for a text left as captured, its family (the abbreviation that leads a term, "EU" of "EU AI Act", and the
numbered references of its kind, "Annex IV", "Art 4a"). Refused: such a text left as captured, and a translation that still names the source world.
It also refuses a story title or narration that names the recorded world's organization or brand, or a frame term the brief replaces, as written,
and a new text with an HTML character code ("&amp;": the recording may store one; write the character), and the own texts of a record the brief
renames left as captured (the texts that say what it is: description, purpose, problem, solution, objective, intended use or summary, 80 characters or
more; a hybrid; generic fields such as oversight, data handling, rules and thresholds may stay). A deliberate exception is `"keep": [{ "ref", "reason" }]`.
Content that fits the planned industry as written stays without a reason; check.md counts the record names kept as recorded, by type. `--check` lists both in check.md, the texts that must change and those left for review, with the
part that owns each; `--check --part <k>` gives a part author its own (the map's rules, the texts no screen shows and its texts still in the source
world, in seconds; applying the map to every screen and check.md come with the check without `--part`, run once all parts are in). It also warns when renaming puts a name-sorted list out of order: choose names
that keep the order. The gate finds what still carries the source world; whether a record agrees with itself, with other records and with the story
is the reviewer's judgment (CUSTOMER-DEMO-70).

**CUSTOMER-DEMO-19** While authoring, check the story and content map (no rendering) before the full
build (a few seconds): `node factory/factory.js customer build experiences/<context>/<product>/demos/<demo> --check`. It reports the story,
navigation, composition and content-map rules and warnings, and every name that no screen shows. It also applies the content map
to every screen and writes `check.md` next to it: each replacement, the texts that keep a source term, the entered values, and the replaced names that are still
anywhere, hidden text included; the texts on shown screens still in the source world (PERSONALIZATION-20); and the configuration adapted with its basis
(PERSONALIZATION-16). Only pictures and layout need the full build. Iterate with `--check`, then run **one** full build per authoring or correction round.
Unchanged screens are not rendered again (cache `.cache/render/`), so a rebuild after a story fix takes seconds.

**CUSTOMER-DEMO-20** Read `_internal/customer/report.md`. Fix any rejection or warning that matters, then rebuild. Review it once (CUSTOMER-DEMO-70), then run
`node factory/factory.js check experiences/<customer>/<product>/demos/<demo>` once, after the corrections, at the same time as the
review pictures of the corrected steps (about a second per step, read-only): it reports
screens that do not load, script errors, network requests and tooltips or highlights cut off or covered. Present
`demo.html`, then summarise:
- what was personalized, the frame used and the configuration adapted (with its basis);
- the reference steps that were omitted, and the jumps that remain;
- the data findings and what was done about each;
- the illustrative assumptions;
- the content and data images kept as captured, and why (report: remaining industry-specific content, data images);
- the remaining limitations.

**CUSTOMER-DEMO-21** Later changes are refinements in plain words (REFINING.md), not a new generation. The user reviews and never edits by
hand; the Studio is built only when the user explicitly asks for it (`factory.js studio <demo>`).

### 4a. Interactive guides ("Explore How", after a Yes to CUSTOMER-DEMO-76)
- **CUSTOMER-DEMO-77** **Match steps, not titles.** For each demo step, ask what the viewer sees and might want to do themselves: the asset on the screen, what is explained about it, what the
  user does with it. A guide belongs to a step only when it teaches that. Shared words are not enough, and neither is the same product. Read the screens or their
  text when the narration does not settle it. Only validated Guide References and existing guides; never invent one.
- **CUSTOMER-DEMO-78** **The asset stays the context.** On the Overview, Contents, Lineage, Relationships or Data Quality tab of one asset, the guides of that asset type apply on all of them. One guide may serve
  many steps and one step several guides; a step with none is normal.
- **CUSTOMER-DEMO-79** **Reuse first.** A guide of this context that already teaches the task, in a world that fits the demo, is used as it is. A demo without a customer uses the references' own worlds.
  All others go into one collection (COMPOSITION.md 9), personalized in **one** run with one `context.json`, after the demo is built, so that its names are known. Its values follow the demo: same people, same assets where the meaning is the same.
- **CUSTOMER-DEMO-80** **The mapping** is `_internal/customer/guides.json`:
  `{ "schema_name": "demo-guides", "schema_version": "1", "guides": [{ "page": "guide-output:<context>/<guide>", "id": "<guide of the collection>", "steps": ["<step id of _internal/flow.json>"], "why": "" }] }`.
  `page` may also be another guide output or a Guide Reference; `id` is only for a collection. The next `customer build` puts the guides inside `demo.html`.
- **CUSTOMER-DEMO-81** **Report** the guides, their steps and what each step shows that the guide teaches, and any step a viewer might ask about that no guide covers.

## Authoring (AI): `customer-story.json` and `content-map.json`
**CUSTOMER-DEMO-22** Use only the pack (its "How to work" section says how the content map is applied and where the reference's pictures are), this document, `factory/standards/demos/NARRATION.md` (the narration standard), `factory/standards/demos/PERSONALIZATION.md`
(the personalization standard) and, if needed, the reference's `_internal/intelligence/`
(evidence.md, and `product-docs.md` when it exists). Do not read other customer demos.

**CUSTOMER-DEMO-85** **Read the pack plan-first.** The pack is split, all in `_internal/customer/`: `pack.md` (compact: storyline, screens, capabilities, findings), `pack/shared.md`
(texts that recur across screens) and `pack/screens/S<n>.md` (one per screen: its texts grouped by element with capture ids, an element of several text nodes
with its nodes in order, long texts in full). Adapted modes: read `pack.md`, write the plan, then read `pack/shared.md` and only the screen files of the kept
steps, silent paths included. Standard reads `pack.md` and `pack/shared.md`, then the screen files of the steps it writes itself (opening, closing,
bridges, the steps marked **[rewrite: …]** and those it chooses to adapt): the other steps keep the recorded words with the content map applied. To
locate a text, use `node factory/factory.js customer find <demo> "<words>" [--shown] [--screen S<n>]` (captured and personalized texts, with screen
number, capture id, before and after; `--screen` alone lists one screen) instead of searching files by hand.

**CUSTOMER-DEMO-23** **Product knowledge** (`factory/standards/shared/PRODUCT-DOCS.md`): follow it (sources PRODUCT-DOCS-1,
authoritative first PRODUCT-DOCS-2). Typical uses:
- a technical audience's depth;
- a capability explained in correct, plain business terms;
- how the capability is used in this customer's industry;
- what each product does in a composition plan or bridge;
- a presales "does it support…" question (answer, and say whether any recording shows it);
- whether a shown item is customer-configurable (PERSONALIZATION-17), cited as the `basis` of the adaptation.

**CUSTOMER-DEMO-24** Authoritative, version-appropriate sources and no unsupported claims (PRODUCT-DOCS-2, PRODUCT-DOCS-3,
PRODUCT-DOCS-4). Reuse the reference's
`product-docs.md` first, and record new product findings in `_internal/customer/product-docs.md`. Customer facts go
in `customer.json` (section 2).

### Storytelling style
- **CUSTOMER-DEMO-25** **Product-led** (`capability`): present the captured capabilities directly, with their value for this
  customer. Chapters follow the capability arc.
- **CUSTOMER-DEMO-26** **Persona-led** (`persona`): one realistic, fictional persona with a first name only (role, objective, challenge, outcome), introduced as a
  hypothetical character ("Imagine Nora, an AI governance lead at a global energy enterprise"), never as an employee of the customer,
  whose business journey shapes the chapters and the personalized content: the datasets, terms and
  stakeholders the persona works with. The audience follows the persona's question to its answer
  (NARRATION-25, NARRATION-26; no messages between chapters, NARRATION-3). Never use a real employee's name. People in sample records keep realistic,
  fictional full names.
- **CUSTOMER-DEMO-73** **Use Case-led** (`use-case`): one business need, from its problem to its outcome. Chapters follow the questions the need raises, and "teams" or
  "the business" carry the story, without a persona.
- **CUSTOMER-DEMO-27** **Recommend the style** in the demo brief when the user asks you to choose it. Persona-led suits journeys with a clear end-to-end task, Use Case-led a
  business need that several people share, Product-led breadth and technical audiences.
  State the choice and the reason in `story.rationale`.

### Standard
- **CUSTOMER-DEMO-66** **The complete journey.** Every reference step, in order, with its click. Titles, narration and highlights are the reference's unless the story adapts them. Write only what is new in
  `customer-story.json`: `opening` and `closing` (the introduction and the summary, framed for this context), one entry in `bridges` between two references,
  and `data`; there is no `chapters`. The build adds the rest and applies the content map's names to the reference's words.
  - Adapt a step (`steps`, by reference step id) where it serves the personalization or the storytelling style: its `title` and `narration`, or the highlight (`explain`, with
    `because`) when another area now shows the point. Keep the step's point. Silent steps, order and clicks never change. A step that already reads well keeps its words.
  - **Several references:** each one in full. The first one's summary and the next one's introduction become one bridge, which closes the first part's
    thought and opens the next part's question; no journey step is lost. CUSTOMER-DEMO-40 says what a bridge may not claim.

### Adapted modes: the plan
- **CUSTOMER-DEMO-67** **Adapt, never just filter.** Look at the reference's pictures and the pack's points and areas first. Then decide, in this order: the question this
  audience brings, the point each capability makes for them, the highlight that shows that point, the words, and last what to leave out. The same screen may carry
  another point, highlight and narration. Record it in `plan`: the `need`, and for every capability a `treatment`: `lead`, `support` (both with their `point`),
  `silent` or `leave out` (an essential one with `because`). A step without its own title or narration keeps the reference's words. A silent step's
  screen is still shown: it is personalized like every other (CUSTOMER-DEMO-63).

### Business value and selection
- **CUSTOMER-DEMO-55** **Start from the need.** Write the context's business question first ("Can we trust the numbers we report?"). Keep the
  beats that answer it, in the reference's order; leave out capabilities that only fill time, and say which in the summary.
- **CUSTOMER-DEMO-56** **Each chapter earns its place:** it opens with the question it answers and ends with what is now possible.
- **CUSTOMER-DEMO-57** **The same screen, a different point.** An executive hears the decision it supports, a steward the work it
  saves, a technical audience how it works. Rewrite the point; never only swap names.
- **CUSTOMER-DEMO-58** **Presales, not training.** No instructions, learning objectives, exercises or "you will learn" (that is an Interactive Guide).
- **CUSTOMER-DEMO-59** **Speak to the situation** ("a bank that reports to several regulators"), never to a named organization, with or without a customer
  (CUSTOMER-DEMO-88).
  Product demos stay neutral: what each capability does and why it matters anywhere.

- **CUSTOMER-DEMO-82** **What the recording's author marked** (pack, where the recording had marks): their emphasis and notes, and what the reference made of them. Weigh
  them with the capabilities' roles: keep, adapt to this customer's need and audience, or drop what does not serve it. A note is guidance, not a fact or a text to copy; this
  demo's context comes first. Nothing needs reporting.
- **CUSTOMER-DEMO-84** **The reference's personalization notes describe the reference's world.** Its opportunity notes (pack, "Personalization opportunities") are
  guidance: honour the real dependencies they name (links, counts, typed values that must match), but an assumption of the reference's world (its industry,
  its regulation, "must stay a prohibited practice under <regulation>") is no constraint. The approved brief and its frame decide (CUSTOMER-DEMO-83).

### Audience and duration
- **CUSTOMER-DEMO-28** **Executive:** business outcomes, trust, ownership, compliance and decisions. Fewer, richer steps; omit
  whole beats that add mechanics but no value. Each tooltip: the capability in one clause, then the value (NARRATION-27).
- **CUSTOMER-DEMO-29** **Business users / stewards:** capabilities and the practical workflow: what each one does in their work (NARRATION-28).
- **CUSTOMER-DEMO-30** **Technical:** how it works (relevant fields, relationships, rules and configuration), with full
  functional depth, but still without listing the screen (NARRATION-29).
- **CUSTOMER-DEMO-31** **Mixed:** business framing, with a technical clause where it helps (NARRATION-30).
- **CUSTOMER-DEMO-32** **Unknown audience and duration, and no focus:** recommend Standard. (A demo made before the modes keeps every reference step, enforced.)
- **CUSTOMER-DEMO-33** **Duration** is estimated per step (NARRATION-31),
  because the presenter talks around concise narration. An adapted mode reaches the requested time by choosing which
  steps to keep, never by lengthening the text. Standard keeps its length: tell the user.

### `customer-story.json`
```json
{ "schema_name": "customer-story", "schema_version": "1",
  "title": "≤ 70 chars", "style": "capability | persona | use-case", "rationale": "why this style and scope",
  "persona": { "name": "", "role": "", "objective": "", "challenge": "", "outcome": "" },
  "scenario": { "title": "", "summary": "", "business_problem": "", "outcome": "" },
  "business_value": [""],
  "data": { "D1": { "action": "corrected | avoided | kept", "note": "" } },
  "plan": { "need": "", "capabilities": [{ "capability": "id in the pack", "treatment": "lead | support | silent | leave out", "point": "", "because": "" }] },
  "chapters": [ { "id": "ch-kebab", "title": "≤ 40 chars", "product": "product shown, optional (AUTHORING-30)", "concepts": ["<product>/<concept id>, optional"], "steps": [
    { "id": "kebab-id", "from": "<reference step id or null>", "screen": "<node_key, new steps only>",
      "type": "MODAL | TOOLTIP | INVISIBLE", "title": "", "narration": ["…"],
      "explain": "capture id or list of ids (optional override)", "navigate": "capture id (optional override)", "jump": "why Next works here, optional", "spotlight": false } ] } ] }
```
Standard (no `plan`, no `chapters`): `"opening": { "title": "", "narration": [""] }, "closing": { … }, "bridges": [{ "title": "", "narration": [""] }], "steps": { "<reference step id>": { "title": "", "narration": [""], "explain": ["capture id"], "because": "why the highlight changes" } }` (all optional).
Rules (validated by `build`):
1. **CUSTOMER-DEMO-34** **Steps from the reference** (`from`) keep their reference order. Their screen, explanation target and
   beacons are inherited unless overridden. Omit only whole beats that do not serve the audience; never
   reorder screens or invent routes.
2. **CUSTOMER-DEMO-35** **New steps** (no `from`) are introductions, bridges between references or summaries
   (MODAL, NARRATION-3), or an extra explanation (TOOLTIP with `explain`). Each needs `screen` equal to the screen of
   the step before or after it.
3. **CUSTOMER-DEMO-36** **Navigation:**
   - A recorded beacon is kept only where the next step shows the screen it led to in the reference.
     Otherwise the presenter uses Next.
   - **CUSTOMER-DEMO-69** **Continuity is a judgement.** The audience follows a real route through the product, so prefer the recorded path over a jump. For each screen change choose the direct click (the control is on the kept screen; the build
     recovers or suggests it), a silent path (keep the steps between as INVISIBLE) or a bridged jump (the next explanation connects, and `jump` says why it
     works). No limit on silent clicks: a path is too long when it adds nothing to the point, and a jump too abrupt when the audience would ask how we got here.
   - `navigate` overrides it: only before a screen change the reference recorded, with a listed candidate or the click of a left-out step whose control is on this screen.
   - `explain` must be an id listed on that screen.
4. **CUSTOMER-DEMO-37** **The first step** is a MODAL introduction that opens with the business objective or the persona's
   scenario, not a company description (NARRATION-24). It needs no illustrative-data sentence: the template shows a fixed disclaimer on the opening
   and completion pages (CUSTOMER-DEMO-88). **The last step** is a MODAL summary of the value for an organization like this one,
   without guaranteed outcomes (NARRATION-16).
5. **CUSTOMER-DEMO-38** **Writing:** follow `factory/standards/demos/NARRATION.md` (NARRATION-1). Use only what the screens show (after
   personalization; PRODUCT-DOCS-5). No customer name or researched fact (CUSTOMER-DEMO-88). No e-mail addresses or personal data (NARRATION-18).
6. **CUSTOMER-DEMO-39** **Consistency:** narration and titles use the personalized names. The build rejects a narration that
   still uses a reference name the screens no longer show.
7. **CUSTOMER-DEMO-40** **Composed demos** (`references`, approved plan; the pack has a "Composition" section and screens numbered
   across all references):
   - **Select, don't concatenate** (adapted modes; Standard: CUSTOMER-DEMO-66). Choose the journeys and capabilities that serve the request from each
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
   - **New openings don't repeat transitions.** An opening or bridge MODAL must not restate the
     question or transition an adjacent reference step already makes; trim the reference step to its action.
   - **Read the final storyline once in order** before building: no two neighbouring steps make the same point.

9. **CUSTOMER-DEMO-68** **Data findings.** The pack numbers what the reference found wrong in its sample data. For each *proposed* one on a shown screen, `data` says
   `corrected` (through the content map), `avoided` (the story does not rely on it) or `kept`, and the summary reports it. Private ones are corrected.

### Review (once, before presenting)
**CUSTOMER-DEMO-70** `node factory/factory.js demo output review <dir>` pictures only what differs from the approved reference and lists every step in `steps.md`.
An **adapted** step is checked in full; a **personalized** one for whether its words and highlight still fit the new data; an **unchanged** one was approved with the reference.
A fresh reviewer who did not write the story looks at four things:
- **Relevance:** does the demo answer the needs of the brief, for this audience?
- **Personalization:** one world on every screen, words that match what the screen shows, nothing of the reference's names left.
- **Industry relevance:** where the viewer looks (the records the story opens, the first rows, the dashboard, search results), the context's core
  business dominates, as the portfolio planned; generic functions stay a credible minority. A record name, description or identifier that still reads as
  the recorded industry is a finding, also without a source term (check.md: record names kept as recorded, by type).
- **Contextual coherence** (PERSONALIZATION-15 to PERSONALIZATION-20): records adapted whole, not only renamed; the frame consistent and sourced; each
  configuration adaptation based and coherent with counts, sort orders and other screens; technical metadata consistent across data elements, glossary and
  lineage; silent screens included; no record that contradicts itself, another record or the story (a rejected initiative described as approved). The
  reviewer also reads `check.md`'s "For review" and "Configuration adapted" sections, and judges what legitimately stays.
- **Pictures and product labels:** look at the rendered pictures (not the lists): no record picture of the source world is left (a product photo of another industry, a dashboard image with the recorded brands), and the product's own names and labels read as the product writes them ("Product 360", its tabs and buttons). L-140.
- **Audience adaptation:** would an executive, a steward or a specialist hear their own point, and does the highlight show it?
- **Continuity:** silent paths, jumps and bridges, read in order.

One review, one correction round. Must-fix findings are corrected; others only when simple and safe.
**Review efficiently (L-133, L-135):** look at each picture once, while reading `steps.md`; collect every finding first; then apply them together
and run one check. Do not fix and recheck finding by finding. The check's "Must follow the customer's world" section already names each text that
still carries the source world, with its part; the review list holds only the rest.
**Correction routing:** the reviewer, or the main session, writes the content findings into one corrections file and runs
`node factory/factory.js customer fix <demo> <corrections.json>`: `[{ "text": "<as the screen shows it, or as recorded>", "to": "…", "screen": "S<n>" },
{ "keep": "<text or ref>", "reason": "…" }]`. The engine finds each text, changes the entry that makes it in the file that owns it (or adds one to
the owning part), refuses what is ambiguous (a short text on several screens needs `"screen"`, or `"everywhere": true`) and runs one check. Story
wording is corrected in `customer-story.json` first, so the same check covers it. Structural findings (selection, plan, order) go to the story author. A material change
(a record rewritten, the frame changed, a step re-planned) gets one targeted recheck by a fresh reviewer, given only the changed steps; a local wording
fix needs none. One full build per round.

### `content-map.json`: personalize the product content (scoped, not a global search and replace)
```json
{ "schema_name": "content-map", "schema_version": "1",
  "entities": [ { "kind": "person | initials | organization | system | metric | value | other, or the kind of item in this product (dataset, business term, report, employee, …)",
                  "from": "visible reference text", "to": "customer text",
                  "asset": "<type>:<id>, optional", "field": "name | description | alias | …", "type": "<product>/<concept id>, optional",
                  "match": "words | exact", "screens": ["node_key (optional: limit scope)"], "except": ["capture id"],
                  "class": "configured (optional: a configured label or option)", "basis": "<knowledge citation, with class configured>",
                  "naming": "business | technical | code (optional; BUSINESS-CONTENT-14: otherwise inherited from the world asset or its concept)" } ],
  "elements": [ { "node_key": "", "id": "capture id", "to": "replacement text of that one element",
                  "texts": ["or: the element's text nodes, one-for-one in order"] } ],
  "images": [ { "alt": "original alt text (or \"id\": capture id)", "state": "empty", "screens": ["optional node_key"] } ],
  "source_terms": ["tell-tale words of the source world (industry, organization, regulation), reported where they remain"] }
```
`images`, `source_terms`, `texts`, `class` and `basis` are optional (PERSONALIZATION.md 2 to 4). The same format carries a reference's
baseline sample content and a recording world (`factory/standards/shared/SAMPLE-CONTENT.md`, with optional `keep` and `asset`).
- **CUSTOMER-DEMO-43** **Choose by class** (PERSONALIZATION.md 2, PERSONALIZATION-4). Personalize data values and illustrative technical metadata:
  record names and every text of a shown record (PERSONALIZATION-15), related records, people and their initials, report names, metrics, values, graph
  labels, scanned table and column names (PERSONALIZATION-18). Keep the native UI and the product-defined model (system attribute labels, predefined
  options, fixed sections, built-in types). Adapt the customer-configurable model only under PERSONALIZATION-16, declared with `class` and `basis`.
  A reference's baseline map is the starting point, not the raw recorded values.
- **CUSTOMER-DEMO-45** **One coherent world** (PERSONALIZATION-2, PERSONALIZATION-3, PERSONALIZATION-15). All reachable content counts: below the fold,
  scrollable, hidden. One business thing keeps one name everywhere and in every composed reference (an `asset` identity, checked); related names stay
  related; the names this context already uses (listed in the pack) are reused for the same screens, and a successful build adds the new ones without
  changing an existing one. Synthetic but realistic: names, values and definitions fit the industry and region, magnitudes plausible, lengths similar
  (the layout is fixed), people fictional with consistent initials, the capturing user's own name or organization replaced; never the customer's name and
  never a claim that this is the customer's data (CUSTOMER-DEMO-88).
- **CUSTOMER-DEMO-74** **Start from the context's own mapping.** When an earlier demo of this context used the same recording, `pack` starts `content-map.json` with every
  replacement it made, and lists only what that does not cover. Keep those entries, add what this story needs, and change one only when it is wrong. When the user prefers
  one demo's mapping, `factory.js customer adopt <demo>` makes it the context's own; built demos do not change.
- **CUSTOMER-DEMO-46** **Scope of an entry.** `words` (default up to 120 characters) replaces whole-word occurrences inside any text; `exact` only a text
  that is exactly `from` (short or ambiguous strings, numbers, configured labels); `screens` and `except` narrow it. Entered and selected values (search
  queries, filters, form fields; pack section of that name) match the personalized results they produced: `exact`, in the case typed; product settings
  stay; business e-mail addresses stay (a new map has `"email": false`; the recorder's address is already replaced by the recording's private map; a map
  written before L-192 has no field and replaces every address with `demo.user@example.com`). `elements` rewrite one element's whole text, or its text
  nodes one-for-one (`texts`): the DOM, styles and interaction targets stay. The screen files (`pack/screens/S<n>.md`, `pack/shared.md`) give exact
  spellings and capture ids; `customer find` locates a text.
- **CUSTOMER-DEMO-62** **Quality of written content:** BUSINESS-CONTENT.md applies to what a translation adds; it keeps the form of the text it
  translates (a recorded short value is not a thin description). Form means the kind and length of text, not its case: a name follows
  BUSINESS-CONTENT-14 (a business name in words, a technical identifier in its system's convention). A new defect in a declared asset stops the build; other content is a warning.
