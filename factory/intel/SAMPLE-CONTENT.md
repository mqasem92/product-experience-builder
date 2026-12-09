# Sample content standard (guides and demos)

> Guides (C2.3): a content choice with a `step` is that step's own input or choice (the build warns otherwise).
> Business content that is only shown (recent items, a restored search, list rows) is `"kind": "display"` without a
> step: it may be improved on screen but never appears in instructions, examples or summaries.

**Preserve the product. Improve the content.** A recording shows the product with whatever values happened to be in the
tenant: keyboard mash, placeholders, test names. Learners and audiences see a clean, consistent, meaningful example
instead, while every product label, behaviour and relationship stays exactly as recorded.

## Scope: all visible business content
Not only the fields the task touches: entered values, pre-existing assets, dropdown and picker options, selected parents,
search results, table rows, relationship and graph views, breadcrumbs and content below the fold or in scroll areas.

## Four dimensions
- **Cleanliness:** no garbage, placeholder or unprofessional text.
- **Consistency:** one identity per asset on every screen and in every related reference. Recorded relationships stay
  true (a parent stays the parent, counts and links still match).
- **Contextual relevance:** all assets belong to one stated business context and fit the learning objective.
- **Enrichment:** meaningful names, descriptions and definitions written from the asset type and the field they fill
  (factory/intel/BUSINESS-CONTENT.md): a data set says what it holds and at what grain, a policy states its requirement,
  a term defines its concept. The recorded value is never a template.

## Four classes (decided in context, not by control type)
1. **Native product labels** (UI, asset and relationship types, predefined options and statuses): never changed.
2. **Technical identifiers** (scanned table and column names, source names, generated ids): kept by default. Change
   one only when it is clearly junk, then consistently, preserving its format and technical meaning.
3. **Configuration semantics** (custom roles, attributes, workflows, option values the organization defined): kept, and
   taught as organization-defined (GUIDING.md 5a).
4. **Business sample values** (asset names, descriptions, definitions, people placeholders, business options such as a
   chosen parent): improved along the four dimensions.

**Not every typed value is business content.** Judge each entered value (the coverage list marks them ENTERED with the field and
steps): a business sample value (an asset name, a description) is mapped; a technical identifier or an option selected from the
product's native list is kept; a **functional dependency** is a value that must stay identical to another value (a search
term that must find its result, a pre-existing asset picked in a picker, a configured role): map both sides together or keep
both, never one. Coverage marks likely dependencies (the same value shown as a result later, or already shown before it was
entered) for the author to decide. Entered values are never hidden by the region rule that treats navigation and tab labels as native.

**Typed sample values never name the organization.** The organization of the general world appears in no typed name,
description, alias or example (it leaks into learner text through "the example must match the screen"). Organization labels
as recorded on product screens (tenant, header) stay; a kept business value that names another world's organization is
rebound to this world. `--check` refuses both (the world's `organization` and the other worlds' of the same product, as
phrase and compact forms such as `TwinPines`, `twin_pines`).

A selected option can belong to any class; judge what it is, not where it appears. When the class is uncertain, keep
the text and record why.

**Behaviour is preserved.** A replacement never implies a different field, dialog, validation or relationship than the
screens show (the `behavior` rule of GUIDING.md 5). Keep similar lengths: the layout is fixed.

## The business world of a guide recording (`references/worlds/<recording>/world.json`, F1)
The single source of truth for the business content a recording shows: **every** business value on its screens
(entered values, pre-existing assets of the tenant such as the domains on a home page, their descriptions and alias
lists, search results, picker options, hierarchies, technical business names such as `DW_CLAIMS` or a path segment),
mapped to **one coherent fictional world** (the general world, used by generic guides), or kept with a class.
- Written **once** per recording by the AI (Opus), right after the Task Discovery Review is confirmed (TASKS.md), before
  any Guide Reference. Inputs: `node factory/intel/world.js --recording <id>` (every visible string that is neither mapped,
  kept, a native control label nor a date, with how many screens show it and their steps; entered values with their field and likely dependencies; it also prints the recording folder and the template world of the same tenant to start from), the task catalog, the product concepts
  (`references/knowledge/<product>/concepts.json`, PRODUCT-DOCS.md 5). Never the raw evidence.
- Format: the content-map format plus:
  ```json
  { "schema_name": "business-world", "schema_version": "1", "recording": "<id>", "product": "cdgc",
    "industry": "<the general world's industry>", "organization": "<its fictional organization>",
    "terms": ["<tell-tale words of the general world: industry words, organization and brand names>"],
    "entities": [{ "from": "<recorded>", "to": "<general world>", "match": "words", "asset": "domain:people",
                   "type": "asset-type:domain", "field": "name | description | alias | definition | owner | path | …", "technical": false }],
    "keep": [{ "text": "Actions, Sensitivity, Owner", "class": "native | technical | configuration | business", "why": "" }] }
  ```
  - `asset` (required): the stable identity of the business object (`<type>:<id>`), the same for its name, description
    and aliases. `type`: the product concept id. `field`: what the string is.
  - A recorded business value that already fits the general world is mapped **to itself** (`from` = `to`) with its
    `asset`, `type` and `field`: it is part of the world all the same, so customer contexts translate it. `keep` is for
    native labels, technical and configuration text, and business text without an identity.
  - `terms`: words that betray the general world when they survive in another context (its industry such as
    "insurance", "claims", "underwriting"; its organization and brand names). Customer and generic-context guides fail
    when one is still shown or written (remnants and hybrids such as "Insurance Travel Agency").
  - Technical names change only consistently and keep their convention (`DW_CLAIMS` → `DW_PATIENTS`, `twinPines` →
    `northwind`): the check refuses a changed form. Relationships stay true (a column keeps its table).
  - `keep` entries may list short values separated by commas (native labels: "Actions, Sensitivity, Owner").
- Check: `node factory/intel/world.js --recording <id> --check` (schema, identities, one name per asset, native labels,
  technical form, terms, and **coverage**: no business string left unmapped or unkept).

## References use the world; they never copy it
Every Guide Reference build applies the world of its recording automatically, before the reference's own
`content-map.json`. The reference's map holds only its task values (typed values, element texts, scoped entries such as
a value that appears only after it is typed); an entry for the same recorded string overrides the world. A string the
world lacks is added to the world (and every reference of the recording gets it), never patched into one reference.
Reference Demos keep their own baseline maps (unchanged in F1).

## Customer worlds (`customers/<slug>/world.json`, F1)
A customer guide's context translates general-world values into the customer's world (COMPOSITION.md 7). A validated
customer guide adds its translations to the customer world; the next guide for the customer (any recording, any
product) sees them as "known" in its context pack and reuses them. A guide that needs another value keeps it in its own
context and the build reports the difference: shared customer data never changes silently, and earlier guides are
never rebuilt by it.

## Guide business context (C3) and the future shared customer context
- **Implemented for guides (C3):** a composed or customized guide carries one business context
  (`<output>/_internal/context/context.json`, factory/guides/COMPOSITION.md 7). Its assets have stable ids
  (`type:name`) and map the references' baseline values to context values. The Factory derives the screen and text
  replacements, so the baselines stay preserved. The `asset` field of the content maps is what lets one context asset
  bind the same business object in several references.
- **Not implemented:** using the customer world in customer demos (Presales Deep Dive, Demo-to-Guide). The format is
  neutral (general value → customer value with asset ids), so the demo path can read it later without changes here.
