# Product knowledge standard (all AI workflows)

Type: standard

The goal is to **enrich** the Factory's intelligence: combine every useful source and your own reasoning to understand
the product deeply and explain it accurately. Recorded evidence stays the source of truth for what the demo shows.

## 1. Sources
| Source | Role | Typical use |
|---|---|---|
| **Recorded screens** (evidence, captures, recorded navigation) | **Source of truth** for the demonstrated screens, elements, order, interactions and figures | what each step shows and where the presenter clicks. Never overridden |
| Supporting materials of the recording (`context/`) | The intended story of this journey | demo order, messaging, terminology (AUTHORING.md "Supporting context") |
| **Official documentation, the product's Knowledge Base** (optional, searched locally, see section 6) | **Preferred source** for official product knowledge: fast, offline, versioned | what a feature is and does, correct capability names and terms, how it works, options and configuration |
| **Web research** (WebSearch / WebFetch), fully available | Product *and* customer intelligence | newer releases and features, product pages, release notes, official blogs and community articles, solution and industry context, use cases, market and regulatory context, customer facts (CUSTOMER-DEMO.md 2) |
| Your own reasoning and product understanding | Synthesis | connecting capabilities to business value, structuring the story, choosing what matters for the audience |

**PRODUCT-DOCS-1** **Combine them whenever it helps.** The web is not a fallback. Use it alongside the Knowledge Base, for example:
- to confirm that a capability is current;
- to cover a topic the local index doesn't hold;
- to find how a capability is positioned for an industry;
- to research the customer.

The local documentation is usually the first stop for official product facts, because it is authoritative and cheap.

## 2. Quality rules
- **PRODUCT-DOCS-2** **Authoritative first.**
  - Product facts: the official sources of the product's ecosystem, as listed in the registry
    (`knowledge/ecosystems.json`, `official_sources`): the product's Knowledge Base first, then its documentation
    site, product pages, release notes and support articles. Example (Informatica): the local documentation,
    docs.informatica.com, Informatica product pages, release notes and the Informatica support knowledge base.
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
- **PRODUCT-DOCS-22** **Missing evidence is not a limitation.** A capability that a list, a guide or the Knowledge Base does not mention is
  unverified, not unsupported. State a limitation ("not supported", "only X", "cannot", "not documented" as a verdict) only with a positive
  authoritative statement: a sentence of the current guide, a product availability matrix, a release note. Reference lists (the source systems of a
  lineage, the supported versions) often lag the release notes: before concluding, search the release notes since the guide's edition and the
  source-specific guide. Unverified stays unverified: say what to test and how to tell, and record it as a gap (PLAYBOOK-25), never as a fact either way.
- **PRODUCT-DOCS-23** **Decide conflicts by version and edition.** When sources disagree, establish which product release and which edition or
  variant each one applies to (an older guide edition, a release note that adds a capability, a cloud edition against a private one, a server against a
  cloud service). Follow the newest authoritative statement for the release the work covers, and only where its edition applies; name the conflict and
  the source followed in the findings (`product-docs.md`, a playbook's `sources` or `_gaps`).
- **PRODUCT-DOCS-5** **Evidence wins for the demo.** Sources explain what the screens show. They never add screens, steps, elements,
  navigation, figures or integrations the recording doesn't show. When a source differs from the screens (names,
  labels, layout), follow the screens. A capability that sources describe but no recording shows may be mentioned in
  planning, clearly as "supported by the product, not shown in our recordings", with a suggestion to record it. It is
  never offered as a demo step.
- **PRODUCT-DOCS-6** **Privacy.** Web queries contain product terms and the customer's public name or URL only. Never send capture
  content, recording data or private information to outside services. The Knowledge Bases are local.

## 3. When to look things up (judgement, not a quota)
**PRODUCT-DOCS-7** There is no search per step or per chapter. Look things up when it clearly improves the result:
- you are unsure what a visible feature or term means (e.g. "trust score", "survivorship", "data collection");
- you need a capability's correct name, or its value explained in plain business terms (business audiences);
- you need how it works, i.e. rules, configuration, options, relationships (technical audiences, or a request for depth);
- an industry use case or regulation makes the value concrete for a customer;
- a composition plan or bridge needs what each product really does;
- a presales question asks whether the product supports something, or how recent a capability is;
- a personalization needs to know whether a shown item is customer-configurable (PRODUCT-DOCS-21).

Skip it when the evidence already makes the point clear, or for UI layout.

**PRODUCT-DOCS-21** **Knowledge also decides configurability.** Whether an item shown on a screen is product-defined or configurable by the customer
(a custom attribute and its options, a template's sections and questions, a dashboard, a custom role) is a product fact, not a guess from the screen.
Reuse first: the product concepts (`configurable`), the reference's and the context's `product-docs.md`. Search the Knowledge Base only when an adaptation
is wanted and nothing covers it, with one targeted `knowledge search --for <item>`. Cite the passage as the adaptation's `basis` (PERSONALIZATION-16) and record
the finding (PRODUCT-DOCS-13). Without a basis the item stays as captured (PERSONALIZATION-17).

## 4. Efficient use
- **PRODUCT-DOCS-8** **Reuse first.** Guides: the product concepts (section 5, shown in the brief). Demos: the demo's `product-docs.md`
  and, for customer demos, the pinned reference's. Look up only what is missing.
- **PRODUCT-DOCS-9** **Knowledge Base:** for a recording, reference, demo or guide, always
  `node factory/factory.js knowledge search "<specific product terms>" --for <item>` (the brief or pack gives the line): it searches the Knowledge Bases of the
  item's own products and nothing else. Narrow it with `--collection` or `--document` (example, Informatica: `--document C360`, when several guides
  repeat a passage). `knowledge read <ref> --for <item> --neighbors 1` only when a passage needs its context. Results are excerpts, best first; a low-relevance note is a hint
  only. For a question of the user that belongs to no item, the main session may use the MCP tools (`product-knowledge`), with `knowledge_bases` naming the product's own.
  These standards apply to what you write, whatever the server's own instructions say (sources are combined, PRODUCT-DOCS-1; no citations, PRODUCT-DOCS-18).
- **PRODUCT-DOCS-10** **Web:** a few targeted searches, and official pages first. Fetch a page only when its content matters.

## 5. Retain findings for reuse
**Guides (F1): shared product concepts, `knowledge/products/<product>/concepts.json`.** One file per product, reused by
business-world preparation, Guide Reference authoring, validation and guide composition (no per-reference copies):
```json
{ "schema_name": "product-concepts", "schema_version": "1", "product": "cdgc", "title": "Cloud Data Governance and Catalog",
  "knowledge": { "knowledge_base": "informatica", "version": 3, "checked_at": "2026-12-09" },
  "concepts": [ { "id": "asset-type:business-term", "name": "Business Term", "kind": "asset-type | feature | role | attribute | relationship | term",
                  "definition": "…", "native": ["Business Term", "Business Terms"], "fields": ["Name", "Description"], "naming": "business",
                  "relations": [{ "to": "asset-type:domain", "label": "is part of" }],
                  "configurable": { "value": true, "note": "what the customer can configure", "sources": [{ "doc": "…pdf", "page": 99, "ref": "…" }] },
                  "sources": [{ "doc": "CDGC_…pdf", "page": 12, "ref": "informatica:1e4acb8eb4-17ccdcef9e39" }, { "url": "https://docs.informatica.com/…", "retrieved": "2026-12-09" }] } ] }
```
- **PRODUCT-DOCS-11** The product's Knowledge Base is the authority for official facts; web sources add what it lacks (with URL and date).
- `native` lists the product's own labels for the concept: validators never treat them as business content.
- `naming` (optional; asset types and attributes): `business`, `technical` or `code`, the form the names of this kind of asset or the values of
  this field take (BUSINESS-CONTENT-14), decided from the concept's definition: a glossary or business asset is business, a scanned or system
  object technical, an identifier field a code. Leave it out where the concept holds both kinds; the entries then declare it.
- `configurable` (optional): whether the customer configures this kind of item (its labels, options, sections or content), with a short note and its
  sources. Set it only where the Knowledge Base states it (PRODUCT-DOCS-21); absent means unknown, not product-defined.
- `knowledge`: the Knowledge Base and version the concepts were checked against (`factory.js knowledge`). A newer installed version is reported,
  and concepts are reviewed when the product changed. A `ref` from another product's Knowledge Base is an error. Earlier files carry `generation` and
  `chunk` numbers: they stay valid (`factory.js knowledge read informatica:7838 --for <item>` shows such a passage).
- **PRODUCT-DOCS-12** Add a concept when a task needs it; keep definitions short and in your own words. Learner text never cites sources.

**Reference Demos and customer demos: `product-docs.md`** (unchanged):
**PRODUCT-DOCS-13** Write what you learned so later work reuses it instead of looking it up again:
- reference authoring, and refinement of a reference: `<reference>/_internal/intelligence/product-docs.md`;
- customer demos (authoring and refinement): `<demo>/_internal/customer/product-docs.md`. Customer facts still go
  into `experiences/<slug>/profile/customer.json`.

**PRODUCT-DOCS-14** Add a dated section and keep earlier ones. Write only findings you used or that clearly matter later:
```markdown
## 2026-12-07 · reference authoring · Knowledge Base informatica version 3
- **Survivorship and trust** (Master Data): trust scores and survivorship rules choose each field value of the
  master record when records merge. Used for: step merge-preview, chapter "Golden record".
  Source: C360_October2026_Customer360SaaS_en.pdf p.169 (informatica:1e4acb8eb4-17ccdcef9e39)
- **CLAIRE GPT for data discovery**: natural-language search over the catalog (release notes, 2026-10).
  Used for: planning only (not in the recording). Source: https://docs.informatica.com/… (retrieved 2026-12-07)
```
Each finding gives:
- the topic, as a short summary in your own words;
- what it was used for;
- the source: `file p.N` and the passage's `ref` for the local documentation, or URL and retrieval date for the web, with the
  version or date where known.

The Knowledge Base's version is in every search result. `factory.js doctor` reports a finding from another product's Knowledge Base. Lasting product
understanding also goes into `knowledge.json` (references), as before.

## 6. The local Knowledge Bases (optional)
- **What they are:** the official documentation of a product or platform, made searchable by an independent project and delivered as a package. A Knowledge Base belongs to the
  product whose id it has (`knowledge/ecosystems.json`; docs/contracts/ecosystems.md). A product without one uses web research and reasoning; **never another
  product's Knowledge Base**, even when a name sounds alike. An in-house application nobody documents publicly rests on
  its screens, the supporting documents and what the user says.
- A product's documentation also describes its connections to other products (a connector to another vendor's system). Say what the connection does; what the
  other product does is not this product's capability. "Not covered by the documentation" is said only after searching for it.
- **PRODUCT-DOCS-15** **If it is not installed:** the main session checks the Hub on demand before answering or starting authors (skill marketplace,
  "The on-demand check"). Published: offer it once; accepted, wait for it before answers or content that rest on it (INTENT-28). Not published, declined,
  or the Hub cannot be read: use web research and the other sources, and don't mention the absence. An authoring subagent never offers or installs one.
- **PRODUCT-DOCS-16** **Updates:** new versions arrive in `workspace/inbox/knowledge/` and are installed only with `factory.js knowledge`.

## 7. Writing with it
- **PRODUCT-DOCS-17** NARRATION.md applies unchanged. Knowledge makes the capability and its value precise. It doesn't make tooltips
  longer, more technical than the audience needs, or into feature lists.
- **PRODUCT-DOCS-18** No citations, document names, URLs or page numbers in titles, narration or deliverables. They belong in
  `product-docs.md` (and `customer.json` for customer facts).
- **PRODUCT-DOCS-19** Write for the audience. Don't copy source wording at length.
- **PRODUCT-DOCS-20** A concept or attribute that several asset types carry lists every asset type that carries it. Verify it against the ecosystem's official asset reference (Knowledge Base) and never scope it to the type of the task that was recorded.
