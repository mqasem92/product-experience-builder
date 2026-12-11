# Product knowledge standard (all AI workflows)

Type: standard

The goal is to **enrich** the Factory's intelligence: combine every useful source and your own reasoning to understand
the product deeply and explain it accurately. Recorded evidence stays the source of truth for what the demo shows.

## 1. Sources
| Source | Role | Typical use |
|---|---|---|
| **Recorded screens** (evidence, captures, recorded navigation) | **Source of truth** for the demonstrated screens, elements, order, interactions and figures | what each step shows and where the presenter clicks. Never overridden |
| Supporting materials of the recording (`context/`) | The intended story of this journey | demo order, messaging, terminology (AUTHORING.md "Supporting context") |
| **Official documentation, the ecosystem's Knowledge Engine** (its MCP tools; optional, registered in `knowledge/ecosystems.json`, see section 6) | **Preferred source** for official product knowledge: fast, offline, versioned | what a feature is and does, correct capability names and terms, how it works, options and configuration |
| **Web research** (WebSearch / WebFetch), fully available | Product *and* customer intelligence | newer releases and features, product pages, release notes, official blogs and community articles, solution and industry context, use cases, market and regulatory context, customer facts (CUSTOMER-DEMO.md 2) |
| Your own reasoning and product understanding | Synthesis | connecting capabilities to business value, structuring the story, choosing what matters for the audience |

**PRODUCT-DOCS-1** **Combine them whenever it helps.** The web is not a fallback. Use it alongside the Knowledge Engine, for example:
- to confirm that a capability is current;
- to cover a topic the local index doesn't hold;
- to find how a capability is positioned for an industry;
- to research the customer.

The local documentation is usually the first stop for official product facts, because it is authoritative and cheap.

## 2. Quality rules
- **PRODUCT-DOCS-2** **Authoritative first.**
  - Product facts: the official sources of the product's ecosystem, as listed in the registry
    (`knowledge/ecosystems.json`, `official_sources`): the ecosystem's Knowledge Engine first, then its documentation
    site, product pages, release notes and knowledge base. Example (Informatica): the local documentation,
    docs.informatica.com, Informatica product pages, release notes and the Informatica Knowledge Base.
  - Customer facts: the customer's own and regulators' publications.
  - Then reputable industry and press sources.
  - Community posts and blogs support understanding. They are not proof of a capability.
- **PRODUCT-DOCS-3** **Versions matter.** Enterprise cloud products change often (example: IDMC changes monthly). Note the release or date of a source (the local guides carry it in their
  file names, e.g. `October2026`). Prefer the version closest to the recording. Don't present a feature from a newer
  release as shown when the recording predates it. When sources conflict, prefer the newer authoritative one, and
  note the conflict.
- **PRODUCT-DOCS-4** **No unsupported claims.** Every product statement in narration must be supported by the screens or by an
  authoritative source, and must stay within NARRATION.md "Claims and figures" (NARRATION-12 to NARRATION-18). If you can't verify something, leave
  it out or frame it generically.
- **PRODUCT-DOCS-5** **Evidence wins for the demo.** Sources explain what the screens show. They never add screens, steps, elements,
  navigation, figures or integrations the recording doesn't show. When a source differs from the screens (names,
  labels, layout), follow the screens. A capability that sources describe but no recording shows may be mentioned in
  planning, clearly as "supported by the product, not shown in our recordings", with a suggestion to record it. It is
  never offered as a demo step.
- **PRODUCT-DOCS-6** **Privacy.** Web queries contain product terms and the customer's public name or URL only. Never send capture
  content, recording data or private information to outside services. The Knowledge Engine is local.

## 3. When to look things up (judgement, not a quota)
**PRODUCT-DOCS-7** There is no search per step or per chapter. Look things up when it clearly improves the result:
- you are unsure what a visible feature or term means (e.g. "trust score", "survivorship", "data collection");
- you need a capability's correct name, or its value explained in plain business terms (business audiences);
- you need how it works, i.e. rules, configuration, options, relationships (technical audiences, or a request for depth);
- an industry use case or regulation makes the value concrete for a customer;
- a composition plan or bridge needs what each product really does;
- a presales question asks whether the product supports something, or how recent a capability is.

Skip it when the evidence already makes the point clear, or for UI layout.

## 4. Efficient use
- **PRODUCT-DOCS-8** **Reuse first.** Guides: the product concepts (section 5, shown in the brief). Demos: the demo's `product-docs.md`
  and, for customer demos, the pinned reference's. Look up only what is missing.
- **PRODUCT-DOCS-9** **Knowledge Engine:** specific product terms, with the collection or document filters its tools offer (example,
  Informatica: `collection` "Master Data", "Governance", "Marketplace" or "Integration Cloud", or `document` "C360"). Use `k` 3–5 and `max_tokens` about 1500,
  and `read_chunk` only when a passage needs its context.
- **PRODUCT-DOCS-10** **Web:** a few targeted searches, and official pages first. Fetch a page only when its content matters.

## 5. Retain findings for reuse
**Guides (F1): shared product concepts, `knowledge/products/<product>/concepts.json`.** One file per product, reused by
business-world preparation, Guide Reference authoring, validation and guide composition (no per-reference copies):
```json
{ "schema_name": "product-concepts", "schema_version": "1", "product": "cdgc", "title": "Cloud Data Governance and Catalog",
  "knowledge": { "generation": 2, "checked_at": "2026-12-09" },
  "concepts": [ { "id": "asset-type:business-term", "name": "Business Term", "kind": "asset-type | feature | role | attribute | relationship | term",
                  "definition": "…", "native": ["Business Term", "Business Terms"], "fields": ["Name", "Description"],
                  "relations": [{ "to": "asset-type:domain", "label": "is part of" }],
                  "sources": [{ "doc": "CDGC_…pdf", "page": 12, "chunk": "7838" }, { "url": "https://docs.informatica.com/…", "retrieved": "2026-12-09" }] } ] }
```
- **PRODUCT-DOCS-11** The ecosystem's Knowledge Engine is the authority for official facts; web sources add what it lacks (with URL and date).
- `native` lists the product's own labels for the concept: validators never treat them as business content.
- `knowledge.generation`: the Knowledge Base index generation the concepts were checked against
  (`factory.js knowledge`). A newer installed generation is reported, and concepts are reviewed when the product changed.
- **PRODUCT-DOCS-12** Add a concept when a task needs it; keep definitions short and in your own words. Learner text never cites sources.

**Reference Demos and customer demos: `product-docs.md`** (unchanged):
**PRODUCT-DOCS-13** Write what you learned so later work reuses it instead of looking it up again:
- reference authoring, and refinement of a reference: `<reference>/_internal/intelligence/product-docs.md`;
- customer demos (authoring and refinement): `<demo>/_internal/customer/product-docs.md`. Customer facts still go
  into `experiences/<slug>/profile/customer.json`.

**PRODUCT-DOCS-14** Add a dated section and keep earlier ones. Write only findings you used or that clearly matter later:
```markdown
## 2026-12-07 · reference authoring · Knowledge Engine generation 2
- **Survivorship and trust** (Master Data): trust scores and survivorship rules choose each field value of the
  master record when records merge. Used for: step merge-preview, chapter "Golden record".
  Source: C360_October2026_Customer360SaaS_en.pdf p.169 (chunk 7838)
- **CLAIRE GPT for data discovery**: natural-language search over the catalog (release notes, 2026-10).
  Used for: planning only (not in the recording). Source: https://docs.informatica.com/… (retrieved 2026-12-07)
```
Each finding gives:
- the topic, as a short summary in your own words;
- what it was used for;
- the source: `file p.N` and chunk id for the local documentation, or URL and retrieval date for the web, with the
  version or date where known.

The Knowledge Engine generation comes from `node factory/factory.js knowledge` (or `status`). Lasting product
understanding also goes into `knowledge.json` (references), as before.

## 6. The local Knowledge Engine (optional)
- **What it is:** an independent project that indexes the official documentation of one ecosystem. Whether one exists,
  its folder and its MCP server name are read from the ecosystem registry (`knowledge/ecosystems.json`,
  `knowledge_engine`; `factory/platform/ecosystems.js`). Example (Informatica, the first ecosystem): installed in
  `knowledge/bases/informatica-kb/`, MCP server `informatica-docs` with the tools `search_docs`, `read_chunk`, `list_documents`.
  A product whose ecosystem has no Knowledge Engine uses web research and reasoning; never another ecosystem's engine. An in-house application nobody documents publicly rests on
  its screens, the supporting documents and what the user says.
- **PRODUCT-DOCS-15** **If it is unavailable:** use web research and the other sources. Don't mention its absence.
- **PRODUCT-DOCS-16** **Updates:** new versions arrive in `workspace/inbox/knowledge/` and are installed only with `factory.js knowledge`.

## 7. Writing with it
- **PRODUCT-DOCS-17** NARRATION.md applies unchanged. Knowledge makes the capability and its value precise. It doesn't make tooltips
  longer, more technical than the audience needs, or into feature lists.
- **PRODUCT-DOCS-18** No citations, document names, URLs or page numbers in titles, narration or deliverables. They belong in
  `product-docs.md` (and `customer.json` for customer facts).
- **PRODUCT-DOCS-19** Write for the audience. Don't copy source wording at length.
- **PRODUCT-DOCS-20** A concept or attribute that several asset types carry lists every asset type that carries it. Verify it against the ecosystem's official asset reference (Knowledge Engine) and never scope it to the type of the task that was recorded.
