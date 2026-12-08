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

A selected option can belong to any class; judge what it is, not where it appears. When the class is uncertain, keep
the text and record why.

**Behaviour is preserved.** A replacement never implies a different field, dialog, validation or relationship than the
screens show (the `behavior` rule of GUIDING.md 5). Keep similar lengths: the layout is fixed.

## The recording world (`recordings/<kind>/<id>/_internal/catalog/content-map.json`)
- Written **once** per recording, in the existing content-map format (CUSTOMER-DEMO.md "`content-map.json`"), plus an
  optional `keep: [{ "text": "", "class": "native | technical | configuration | business", "why": "" }]` for deliberate
  decisions not to change a visible string.
- Guides: written right after the Task Discovery Review is confirmed (TASKS.md). Demos: during reference authoring.
- Inputs: the visible-strings inventory of the whole recording (private map applied), the task catalog and the product
  context. Never the raw evidence.
- An entry may carry an optional stable `asset` identity (e.g. `"asset": "system:analytics-lake"`) naming the business
  object it stands for, independent of its text.

## Each reference stays self-contained
A Guide or Demo Reference copies the world's entries that apply to its screens into its **own** `content-map.json` and
adds its own scoping (a typed value appears only after it is entered). Nothing is read from the recording world at build
time. Newly authored or explicitly refined Reference Demos get such a baseline map; existing references are not
regenerated. Customer personalization starts from the baseline content.

The checks (unmapped or differently mapped world entries, placeholder-looking text, a native label in a map) are
supplementary hints; the judgement is yours.

## Guide business context (C3) and the future shared customer context
- **Implemented for guides (C3):** a composed or customized guide carries one business context
  (`<output>/_internal/context/context.json`, factory/guides/COMPOSITION.md 7). Its assets have stable ids
  (`type:name`) and map the references' baseline values to context values. The Factory derives the screen and text
  replacements, so the baselines stay preserved. The `asset` field of the content maps is what lets one context asset
  bind the same business object in several references.
- **Not implemented:** one customer context shared by guides *and* demos (Presales Deep Dive, Demo-to-Guide). The guide
  context is designed for it: `customers/<slug>/customer.json` is already shared research, and a future shared world
  can be lifted from the `assets` of guide contexts without changing the content-map format.
