# Ecosystems contract: products, knowledge and Knowledge Bases

Type: reference (contract)

The Product Experience Builder is product-agnostic. Informatica is the first supported ecosystem; Salesforce, MuleSoft
and other enterprise products are intended future ecosystems. Everything product-specific is data or knowledge, never
engine code.

## Registry: `knowledge/ecosystems.json` (engine data, schema `ecosystems` v1)
```json
{ "schema_name": "ecosystems", "schema_version": "1",
  "ecosystems": [{ "id": "informatica", "title": "Informatica", "products": ["administrator", { "id": "cdgc", "title": "Data Governance and Catalog", "names": ["CDGC"] }],
    "product_name_words": ["informatica", "cloud", "idmc", "saas"],
    "official_sources": ["…"] }] }
```
- An entry is a **product or platform**: its `id` is the folder name in the library (workspace contract, layout 3).
- `products`: its **services or modules**, metadata only: a plain id, or `{ id, title, names, family }`: `names` are the other names its pages, documentation and users give it
  (official former names, abbreviations), `family` the product family it belongs to (descriptive; the engine does not use it). The ids are used by recording worlds (`world.json` `product`) and product concepts
  (`knowledge/products/<product>/concepts.json`). A service id is **unique across all ecosystems** and is never an ecosystem id; within one ecosystem no title or name belongs to two services
  (`factory/test/ecosystems.test.js` checks both). Registering a service needs no concepts: they are written on demand, when an item first needs them.
- `services_reviewed` (optional): `{ "<Knowledge Base id>": { "version": N, "checked_at": "YYYY-MM-DD" } }`, the version of each of its Knowledge Bases the services were last
  reviewed against (Maintenance below).
- `product_name_words`: words in recorded product names that do not identify a product (vendor, deployment,
  platform). Used to decide whether two recorded product names are the same product.
- `official_sources`: the ecosystem's authoritative sources, in order of preference (PRODUCT-DOCS standard).
- `hosts` (optional): the web domains of the ecosystem's products. A recorded screen belongs to the ecosystem whose domain (or a subdomain of it) is in its address.
- `brand` (optional): the look of the ecosystem's demos and guides: `accent` (`#rrggbb`), `logo` (an official SVG, WebP or PNG in `knowledge/brands/`, never
  recolored), `logo_height` (pixels on a demo's opening page; the other places follow) and `ground`: where the logo stands on white, `none`, `dark` (dark
  theme) or `tinted` (also on a demo's tinted opening and completion pages). `brandOf(captures)` picks the ecosystem most of the used screens come from. No match: no logo,
  the template's own accent.
- An empty `products` list is fine: the application is recognized by its hosts and needs no concepts, Knowledge Base or brand.
- `knowledge_bases` (optional): the ids of its Knowledge Bases, or `{ "id": …, "services": […] }` for one that belongs to some of its services only. Left out: the one with the entry's own id.

Read through `factory/platform/ecosystems.js`. An unknown
major schema version is refused. A test (`factory/test/ecosystems.test.js`) keeps vendor names out of engine code.

**A new service of a registered ecosystem** is registered when the user confirms a recording's products with its name: `--products "<ecosystem>:<service>=<Name>"` on
`import` or `recording classify` adds `{ "id", "title" }` to that ecosystem's `products`, in the registry that holds the ecosystem (this file for a built-in one, written as one added
line; the workspace's for a private application). Without a name, a service the registry lacks is refused, so a recording never carries an unregistered service. Service ids stay
unique across ecosystems. Reviewing the registry against a newer Knowledge Base (Maintenance, below) is the maintainer's task; `doctor` marks that warning as such.

**Private applications** (a customer's own portal, an application of one installation) are registered in the workspace, `library/ecosystems.json` (same schema; written by
`import --products "id=Name"`), with their web addresses. They never enter the repository and cannot replace an entry of the registry. Their concepts, when there are any, are in
`library/<id>/concepts/<service>/concepts.json`.

## Classification of a recording (the only place products are stated)
`<recording>/_internal/classification.json`, schema `product-classification` v1:
```json
{ "schema_name": "product-classification", "schema_version": "1", "products": [{ "id": "informatica", "services": ["cdgc"] }], "confirmed_at": "…" }
```
- `factory/capture/classify.js` detects it from the recorded web addresses and page titles (a page's service: a title part that is a service's title or name, in the page's own
  ecosystem only; as titles also carry the user's asset names, a page naming several services takes the one at the place where the pages of its web address that name one service put it (first part,
  last part or inside), else the first, the last, inside; how often a service appears and the order of the registry never decide); the **user confirms** it, and `import --products` writes it. Without a
  confirmation nothing is imported. `recording classify <id> [--products "…"]` shows or corrects it (and moves what belongs elsewhere).
- Everything else is derived (`factory/library/products.js`): a reference has the products its own screens show, an experience those of its references, and folders, library
  search (`--product`) and item manifests (`products`) follow. A recording that nobody confirmed counts as detected.

## Isolation
- A recording sees the concepts and native labels of its own services only; a world names its `product` and, when it has several, `products`.
- `knowledgeBases` (`platform/ecosystems.js`) gives products their own Knowledge Bases or none; everything that searches for an item goes through it (`factory.js knowledge search --for <item>`).
- A brand comes from the ecosystem most of the used screens belong to; an unregistered application has none.

## Maintenance: reviewing the registry when a Knowledge Base changes
The registered services of Informatica and MuleSoft were discovered from their Knowledge Bases (the document catalog: collections, document titles and doc-set names;
targeted searches only where a name was unclear). When a new version of an ecosystem's Knowledge Base is installed, `doctor` warns that its registry entry was reviewed against an
earlier version. The maintainer then, once per update:
1. Compares the new catalog with the registered services: new doc sets or document-title prefixes (a new product or service), renamed ones ("formerly …"), retired ones.
2. Registers a confirmed product or service (`id`, `title`, `names`, `family`); adds a confirmed former name or abbreviation to `names`; never changes or reuses an id (recordings,
   concepts and bundles name it). A retired service stays registered. Connectors, features, editions, templates, accelerators and developer kits are not services.
3. Leaves a doubtful candidate for the product owner's decision, runs the tests (`npm test`), and sets `services_reviewed` to the new version.

## Product knowledge (per product)
`knowledge/products/<product>/concepts.json` (schema `product-concepts` v1): concepts with ids, names, native labels,
definitions and sources (`doc` and `page` with `ref`, a passage of a Knowledge Base of the same product; or `url` and `retrieved`). Reference metadata cites product-qualified concept ids (`<product>/<concept id>`) in the
optional `concepts`, `creates`, `requires` and `roles` fields (an explicit list, `unknown` or `not-applicable`).

## Onboarding another product
Nothing is required: an unknown application is imported, named by the user and used at once. To enrich it (validated with synthetic recordings only):
1. Register the product in `knowledge/ecosystems.json` (shared), or keep its private entry.
   Add its `hosts`, `brand` and logo file: every later build of its demos and guides is then branded.
2. Add product knowledge: `knowledge/products/<product>/concepts.json`, and optionally a Knowledge Base:
   a package whose id is the product's.
3. Capture journeys with a supported capture provider (today: Product Experience Capture, `factory/capture/pxcap/`), import,
   prepare references, validate.

No engine change is expected for these steps. A new capture provider is an adapter that writes the recording contract
(`docs/contracts/recording.md`). Cross-product validation, with Salesforce and MuleSoft as candidates, is part of the
Multi-product & Production Readiness phase.

## Knowledge Bases
Prepared by an independent project (Product Experience Knowledge), consumed and never built here.
- **Package:** `<id>-v<N>.kb.zip` with `manifest.json` and `index.sqlite`; it arrives in `workspace/inbox/knowledge/`, portable and the only interface between the two projects.
- **Runtime:** `knowledge/runtime/`: the Knowledge Engine wheel (1.0.0, built from commit 30684db of that project) with its locked dependencies. `factory/platform/knowledge.js` is the only module that starts it
  (`KB_HOME` = `knowledge/bases`, `KB_MODEL` = `knowledge/runtime/model`). A new engine version: replace the wheel, `uv lock --project knowledge/runtime`, then `setup`.
- **Commands used:** `kb install | rollback | status | search | read | fetch-model`; MCP server `product-knowledge` (`.mcp.json`).
- **Isolation:** docs/architecture/SOLUTION-GUIDE.md 2.1.8.
