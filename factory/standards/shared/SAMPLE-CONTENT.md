# Sample content standard (guides and demos)

Type: standard

> Guides (C2.3): a content choice with a `step` is that step's own input or choice (the build warns otherwise).
> Business content that is only shown (recent items, a restored search, list rows) is `"kind": "display"` without a
> step: it may be improved on screen but never appears in instructions, examples or summaries.

**SAMPLE-CONTENT-1** **Preserve the product. Improve the content.** A recording shows the product with whatever values happened to be in the
tenant: keyboard mash, placeholders, test names. Learners and audiences see a clean, consistent, meaningful example
instead, while every product label, behaviour and relationship stays exactly as recorded.

## Scope: all visible business content
**SAMPLE-CONTENT-2** Not only the fields the task touches: entered values, pre-existing assets, dropdown and picker options, selected parents,
search results, table rows, relationship and graph views, breadcrumbs and content below the fold or in scroll areas.

## Four dimensions
- **SAMPLE-CONTENT-3** **Cleanliness:** no garbage, placeholder or unprofessional text.
- **SAMPLE-CONTENT-4** **Consistency:** one identity per asset on every screen and in every related reference. Recorded relationships stay
  true (a parent stays the parent, counts and links still match).
- **SAMPLE-CONTENT-5** **Contextual relevance:** all assets belong to one stated business context and fit the learning objective.
- **SAMPLE-CONTENT-6** **Enrichment:** meaningful names, descriptions and definitions written from the asset type and the field they fill
  (BUSINESS-CONTENT-1, BUSINESS-CONTENT-3, BUSINESS-CONTENT-7): a data set says what it holds and at what grain, a policy states its requirement,
  a term defines its concept. The recorded value is never a template.

## Four classes (decided in context, not by control type)
1. **SAMPLE-CONTENT-7** **Native product labels** (UI, asset and relationship types, predefined options and statuses): never changed.
2. **SAMPLE-CONTENT-8** **Technical identifiers** (scanned table and column names, source names, generated ids): kept by default. Change
   one only when it is clearly junk, then consistently, preserving its format and technical meaning. The class follows the field and the
   asset's role, never the spelling: a placeholder typed into a business field (`testDomain` as a domain's Name) is a business sample value
   and takes a business name (BUSINESS-CONTENT-14). Experience demos may also adapt scanned
   names that carry the source industry (PERSONALIZATION-18); guides keep this rule.
3. **SAMPLE-CONTENT-9** **Configuration semantics** (custom roles, attributes, workflows, option values the organization defined): kept, and
   taught as organization-defined (GUIDING.md 5a). Exception in a composed guide: COMPOSITION-52. Experience demos follow their own rule for the
   customer-configurable model (PERSONALIZATION-4, PERSONALIZATION-16).
4. **SAMPLE-CONTENT-10** **Business sample values** (asset names, descriptions, definitions, people placeholders, business options such as a
   chosen parent): improved along the four dimensions.

**SAMPLE-CONTENT-11** **Not every typed value is business content.** Judge each entered value (the coverage list marks them ENTERED with the field and
steps): a business sample value (an asset name, a description) is mapped; a technical identifier or an option selected from the
product's native list is kept; a **functional dependency** is a value that must stay identical to another value (a search
term that must find its result, a pre-existing asset picked in a picker, a configured role): map both sides together or keep
both, never one. Coverage marks likely dependencies (the same value shown as a result later, or already shown before it was
entered) for the author to decide. Entered values are never hidden by the region rule that treats navigation and tab labels as native.

**SAMPLE-CONTENT-12** **Typed sample values never name the organization.** The organization of the general world appears in no typed name,
description, alias or example (it leaks into learner text through "the example must match the screen"). Organization labels
as recorded on product screens (tenant, header) stay; a kept business value that names another world's organization is
rebound to this world. `--check` refuses both (the world's `organization` and the other worlds' of the same product, as
phrase and compact forms such as `TwinPines`, `twin_pines`).

**SAMPLE-CONTENT-13** A selected option can belong to any class; judge what it is, not where it appears. When the class is uncertain, keep
the text and record why. Experience demos first try to resolve the uncertainty with verified product knowledge (PERSONALIZATION-17).

**SAMPLE-CONTENT-14** **Behaviour is preserved.** A replacement never implies a different field, dialog, validation or relationship than the
screens show (the `behavior` rule of GUIDING.md 5, GUIDING-43). Keep similar lengths: the layout is fixed.

## The business world of a guide recording (`library/<product>/worlds/<recording>/world.json`, F1)
The single source of truth for the business content a recording shows: **every** business value on its screens
(entered values, pre-existing assets of the tenant such as the domains on a home page, their descriptions and alias
lists, search results, picker options, hierarchies, technical business names such as `DW_CLAIMS` or a path segment),
mapped to **one coherent fictional world** (the general world, used by generic guides), or kept with a class.
- **SAMPLE-CONTENT-15** Written **once** per recording by the AI (the strongest reasoning model available), right after the Task Discovery Review is confirmed (TASKS.md), before
  any Guide Reference. Inputs: `node factory/content/world.js --recording <id>` (every visible string that is neither mapped,
  kept, a native control label nor a date, with how many screens show it and their steps; entered values with their field and likely dependencies; it also prints the recording folder and the template world of the same tenant to start from), the task catalog, the product concepts
  (`knowledge/products/<product>/concepts.json`, PRODUCT-DOCS.md 5). Never the raw evidence.
- Format: the content-map format plus:
  ```json
  { "schema_name": "business-world", "schema_version": "1", "recording": "<id>", "product": "cdgc",
    "products": ["<further services, only when the recording shows several>"], "industry": "<the general world's industry>", "organization": "<its fictional organization>",
    "terms": ["<tell-tale words of the general world: industry words, organization and brand names>"],
    "entities": [{ "from": "<recorded>", "to": "<general world>", "match": "words", "asset": "domain:people",
                   "type": "asset-type:domain", "field": "name | description | alias | definition | owner | path | …", "technical": false }],
    "keep": [{ "text": "Actions, Sensitivity, Owner", "class": "native | technical | configuration | business", "why": "" }] }
  ```
  - **SAMPLE-CONTENT-16** `asset` (required): the stable identity of the business object (`<type>:<id>`), the same for its name, description
    and aliases. `type`: the product concept id. `field`: what the string is.
  - **SAMPLE-CONTENT-17** A recorded business value that already fits the general world is mapped **to itself** (`from` = `to`) with its
    `asset`, `type` and `field`: it is part of the world all the same, so customer contexts translate it. `keep` is for
    native labels, technical and configuration text, and business text without an identity.
  - **SAMPLE-CONTENT-18** `terms`: words that betray the general world when they survive in another context (its industry such as
    "insurance", "claims", "underwriting"; its organization and brand names). Customer and generic-context guides fail
    when one is still shown or written (remnants and hybrids such as "Insurance Travel Agency").
  - **SAMPLE-CONTENT-19** Technical names change only consistently and keep their convention (`DW_CLAIMS` → `DW_PATIENTS`, `twinPines` →
    `northwind`): the check refuses a changed form. Relationships stay true (a column keeps its table).
  - `keep` entries may list short values separated by commas, semicolons or line breaks (native labels: "Actions, Sensitivity, Owner"):
    each item of at most 4 words counts, and the whole text too; a sentence stays whole. The same rule reads every keep list (worlds,
    content maps, guide contexts, private maps; L-191). A text is either kept or mapped: an entry that replaces a kept text or item is an
    error, and a keep item that matches nothing on the screens is reported. In a private map a list item never exempts a person (TASKS-6).
- Check: `node factory/content/world.js --recording <id> --check` (schema, identities, one name per asset, native labels,
  technical form, terms, and **coverage**: no business string left unmapped or unkept).

## The business world of a demo recording (`kind: "demo"`, L-122)
The same file and format for a Reference Demo's recording, prepared **once** in the reference lifecycle (after `reference --generate`, beside
the review) so that every customer demo translates it instead of rediscovering the recorded world.
- **SAMPLE-CONTENT-21** A demo world is an **inventory of the recorded world**, not a general world: `"kind": "demo"`, every value maps to itself
  (`to` may be left out), and `organization`, `industry` and `terms` describe the world as recorded (its organization, industry, regulation and
  domain words). A customer demo must translate every text that carries a `terms` word, so `terms` holds only what betrays the recorded
  organization and industry, never product concepts or frameworks that may remain. When the recording shows a regulatory or business frame that a
  customer may adapt (a regulation, a standard, a business model), optional `frame_terms` lists its vocabulary as written (e.g. "EU AI Act",
  "Annex III", its tier labels): a customer demo whose approved frame adapts translates the texts that carry them (CUSTOMER-DEMO-87). Adding
  `frame_terms` later changes no reference. The reference keeps its captured data (AUTHORING-21,
  D-P13); nothing is applied to it. Demo worlds take no part in the agreement between guide worlds of the same tenant.
- **SAMPLE-CONTENT-22** **Every business text of every screen of the reference**, hidden and scrolled content included, long texts whole (up to
  4,000 characters): names, descriptions, record fields, people, related records, report and widget texts, questionnaire answers. Each has its
  `asset` (one identity for a thing's name, description and fields), `field` and, where a concept exists, its `type`. Product chrome and native
  labels are kept or left to the concepts. Input: `node factory/content/world.js --recording <id>` (the texts by screen in story order, each with
  its ref and capture id; `--part k/n` splits them for authors working side by side, each writing `world.part<k>.json` and checking it alone with
  `--check --part k/n`; part 1 also writes `kind`, `product`, `organization`, `industry` and `terms`). A text on most screens counts like any other
  (a packed screen holds hidden panes and trees too). A text is named by its `"ref"` instead of copied; a keep list may be
  `{ "refs": [...], "class", "reason" }`. Asset ids are `<type>:<the recorded name in kebab-case>`, so that parts written side by side agree.
- An entity may declare `"naming": "business" | "technical" | "code"` where its asset differs from the class of its product concept
  (BUSINESS-CONTENT-14); otherwise the concept gives it.
- **SAMPLE-CONTENT-23** **Derived forms** are declared, never translated by hand: an identifier or file name made from an asset's name is
  `"technical": true, "of": "<asset>"` (it follows the new name in its own case and separators); a text made of other texts (a name glued to
  its description in one cell) is `"parts": true` (its mapped parts are replaced inside it). An asset whose name the screens show only inside
  other texts (a task title, a file name) still gets its name entry, with `from` written as the record has it.
- Check: `world.js --recording <id> --check` merges the part files, resolves the refs, and checks schema, identities, derived forms and
  coverage against the reference's own screens (no recording needed, so it also works after a bundle import). The world travels with
  the reference in bundles. A regenerated reference is checked again (the command says so).

## References use the world; they never copy it
**SAMPLE-CONTENT-20** Every Guide Reference build applies the world of its recording automatically, before the reference's own
`content-map.json`. The reference's map holds only its task values (typed values, element texts, scoped entries such as
a value that appears only after it is typed); an entry for the same recorded string overrides the world. A string the
world lacks is added to the world (and every reference of the recording gets it), never patched into one reference.
Reference Demos keep their captured data; only the recorder's identity and environment are replaced (AUTHORING-21).

## Customer worlds (`experiences/<slug>/profile/world.json`, F1)
A customer guide's context translates general-world values into the customer's world (COMPOSITION.md 7). A validated
customer guide adds its translations to the customer world; the next guide for the customer (any recording, any
product) sees them as "known" in its context pack and reuses them. A guide that needs another value keeps it in its own
context and the build reports the difference: shared customer data never changes silently, and earlier guides are
never rebuilt by it.

## Guide business context (C3) and the future shared customer context
- **Implemented for guides (C3):** a composed or customized guide carries one business context
  (`<output>/_internal/context/context.json`, factory/standards/guides/COMPOSITION.md 7). Its assets have stable ids
  (`type:name`) and map the references' baseline values to context values. The Factory derives the screen and text
  replacements, so the baselines stay preserved. The `asset` field of the content maps is what lets one context asset
  bind the same business object in several references.
- **Customer demos (L-122):** a customer demo's content map translates the demo world by identity (CUSTOMER-DEMO-86); the
  translations it records in the customer world carry those identities. **Not implemented:** the Presales Deep Dive and
  Demo-to-Guide paths.
