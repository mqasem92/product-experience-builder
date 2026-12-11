# Ecosystems contract: products, knowledge and the Knowledge Engine boundary

Type: reference (contract)

The Product Experience Builder is product-agnostic. Informatica is the first supported ecosystem; Salesforce, MuleSoft
and other enterprise products are intended future ecosystems. Everything product-specific is data or knowledge, never
engine code.

## Registry: `knowledge/ecosystems.json` (engine data, schema `ecosystems` v1)
```json
{ "schema_name": "ecosystems", "schema_version": "1",
  "ecosystems": [{ "id": "informatica", "title": "Informatica", "products": ["administrator", { "id": "cdgc", "title": "Data Governance and Catalog", "names": ["CDGC"] }],
    "product_name_words": ["informatica", "cloud", "idmc", "saas"],
    "official_sources": ["…"],
    "knowledge_engine": { "dir": "knowledge/bases/informatica-kb", "mcp_server": "informatica-docs", "optional": true } }] }
```
- An entry is a **product or platform**: its `id` is the folder name in the library (workspace contract, layout 3).
- `products`: its **services or modules**, metadata only: a plain id, or `{ id, title, names }` with the names its pages use in their titles. The ids are used by recording worlds (`world.json` `product`) and product concepts
  (`knowledge/products/<product>/concepts.json`).
- `product_name_words`: words in recorded product names that do not identify a product (vendor, deployment,
  platform). Used to decide whether two recorded product names are the same product.
- `official_sources`: the ecosystem's authoritative sources, in order of preference (PRODUCT-DOCS standard).
- `hosts` (optional): the web domains of the ecosystem's products. A recorded screen belongs to the ecosystem whose domain (or a subdomain of it) is in its address.
- `brand` (optional): the look of the ecosystem's demos and guides: `accent` (`#rrggbb`), `logo` (an official SVG, WebP or PNG in `knowledge/brands/`, never
  recolored), `logo_height` (pixels on a demo's opening page; the other places follow) and `ground`: where the logo stands on white, `none`, `dark` (dark
  theme) or `tinted` (also on a demo's tinted opening and completion pages). `brandOf(captures)` picks the ecosystem most of the used screens come from. No match: no logo,
  the template's own accent.
- An empty `products` list is fine: the application is recognized by its hosts and needs no concepts, Knowledge Engine or brand.
- `knowledge_engine`: an optional, independent Knowledge Engine: its installation folder and MCP server name.

Read through `factory/platform/ecosystems.js`. An unknown
major schema version is refused. A test (`factory/test/ecosystems.test.js`) keeps vendor names out of engine code.

**Private applications** (a customer's own portal, an application of one installation) are registered in the workspace, `library/ecosystems.json` (same schema; written by
`import --products "id=Name"`), with their web addresses. They never enter the repository and cannot replace an entry of the registry. Their concepts, when there are any, are in
`library/<id>/concepts/<service>/concepts.json`.

## Classification of a recording (the only place products are stated)
`<recording>/_internal/classification.json`, schema `product-classification` v1:
```json
{ "schema_name": "product-classification", "schema_version": "1", "products": [{ "id": "informatica", "services": ["cdgc"] }], "confirmed_at": "…" }
```
- `factory/capture/classify.js` detects it from the recorded web addresses and page titles; the **user confirms** it, and `import --products` writes it. Without a
  confirmation nothing is imported. `recording classify <id> [--products "…"]` shows or corrects it (and moves what belongs elsewhere).
- Everything else is derived (`factory/library/products.js`): a reference has the products its own screens show, an experience those of its references, and folders, library
  search (`--product`) and item manifests (`products`) follow. A recording that nobody confirmed counts as detected.

## Isolation
- A recording sees the concepts and native labels of its own services only; a world names its `product` and, when it has several, `products`.
- `engineOf` gives a product the Knowledge Engine of its own ecosystem or none.
- A brand comes from the ecosystem most of the used screens belong to; an unregistered application has none.

## Product knowledge (per product)
`knowledge/products/<product>/concepts.json` (schema `product-concepts` v1): concepts with ids, names, native labels,
definitions and sources. Reference metadata cites product-qualified concept ids (`<product>/<concept id>`) in the
optional `concepts`, `creates`, `requires` and `roles` fields (an explicit list, `unknown` or `not-applicable`).

## Onboarding another product
Nothing is required: an unknown application is imported, named by the user and used at once. To enrich it (validated with synthetic recordings only):
1. Register the product in `knowledge/ecosystems.json` (shared), or keep its private entry.
   Add its `hosts`, `brand` and logo file: every later build of its demos and guides is then branded.
2. Add product knowledge: `knowledge/products/<product>/concepts.json`, and optionally a Knowledge Engine for the
   ecosystem.
3. Capture journeys with a supported capture provider (today: Product Experience Capture, `factory/capture/pxcap/`), import,
   prepare references, validate.

No engine change is expected for these steps. A new capture provider is an adapter that writes the recording contract
(`docs/contracts/recording.md`). Cross-product validation, with Salesforce and MuleSoft as candidates, is part of the
Multi-product & Production Readiness phase.

## Knowledge Engine boundary
The Knowledge Engine is an independent project, consumed and never built here. The Factory knows only its folder, its
MCP server name, its manifest (`manifest.json`: index generation) and the `rag` commands used by `factory.js knowledge`.
Today one engine is installed (Informatica, 57 documents). Requirements for multi-product knowledge, to be assessed in
the Knowledge Engine project, are listed in docs/architecture/SOLUTION-GUIDE.md (Extensibility).
