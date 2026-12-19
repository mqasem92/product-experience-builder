# Research: Business glossary first wave methodology

Companion to `informatica-cdgc-glossary.md` (version 0.1). Not approved, no status (METHODOLOGY-1). The facts below are taken from `informatica-cdgc.research.md` (version 0.3, researched 2026-12-17) for the tasks this subset keeps, and checked again against the local Knowledge Base on 2026-12-18.

## Derivation
| Subset | Source task | Change |
|---|---|---|
| GLO-T01 | CDGC-T18 | Inputs CDGC-D01 and CDGC-D02 become external inputs in words |
| GLO-T02 | CDGC-T19 | Input CDGC-D07 (access control) becomes an external input in words |
| GLO-T03 | CDGC-T20 | Input CDGC-D01 becomes an external input in words |
| GLO-T04 | CDGC-T21 | Condition named `BULK`; CDGC-D10 (if available) becomes "custom attributes, where configured" |
| GLO-T05 | CDGC-T22 | Condition named `POLICY`; CDGC-D01 becomes "the use case charter with its compliance objective" |
| GLO-T06 | CDGC-T28 | Restricted to the glossary: the catalog inputs (CDGC-D16, D24 to D27) and the lineage touchpoint are left out |

## Sources

### Knowledge Base
`informatica`, version 3 (local).

| Short name | File | Release |
|---|---|---|
| DGC Intro | DGC_2026July_IntroductionAndGettingStarted_en.pdf | July 2026 |
| DGC Asset Management | DGC_October2026_AssetManagement_en.pdf | October 2026 |
| DGC Asset Reference | DGC_October2026_AssetReference_en.pdf | October 2026 |
| DGC Asset Discovery | DGC_October2026_AssetDiscovery_en.pdf | October 2026 |
| DGC Bulk Import | DGC_October2026_BulkImportAssets_en.pdf | October 2026 |
| DGC Access Handbook | DGC_July2026_MetadataAccessControlHandbook_en.pdf | July 2026 |

Product concepts: `knowledge/products/cdgc/concepts.json` ("CDGC concepts").

### Web: official Informatica sources (from the parent research)
- W1 Success Portal, CDGC learning path, Plan: https://success.informatica.com/learning-path/cloud-data-governance-and-catalog/plan.html
- W2 Prepare: https://success.informatica.com/learning-path/cloud-data-governance-and-catalog/prepare.html
- W9 Value Accelerator, Cloud Data Governance: https://success.informatica.com/success-accelerators/value-accelerator---cloud-data-governance.html
- W10 Business Glossary Design and Management Practices (FUN-010): https://success.informatica.com/success-accelerators/business-glossary-design-and-management-practices.html
- W12 Data Governance Taxonomy and Naming Conventions: https://success.informatica.com/success-accelerators/taxonomy---naming-conventions.html (seen in a search summary only)

## Findings by task

### GLO-T01 Design the glossary structure and naming conventions (CDGC-T18)
- [DOC] A domain is a subject matter area under which many terms can be organized. [DGC Asset Reference p.51-52]
- [DOC] Subdomain parents can be a Business Term, Subdomain, Domain or Metric. [DGC Asset Reference p.56-57; DGC Bulk Import p.77-78] Business term and metric parents use the same four columns. [DGC Bulk Import p.84-85, p.91-92]
- [DOC] Term relationship types: is Related to, is Variant of, is the Parent of, is Identified by, is Classified by, is Described by; plus "is a Strategic source for" from System. [DGC Asset Discovery p.110-111]
- [DOC] Keyword search matches asset name, alias name, business name, description and reference ID. [DGC Asset Discovery p.10-11] This is why alias names matter in the naming conventions.
- [PRACTICE] Taxonomy of domains and subdomains [W2]. Glossary structure, roles and an intake process [W10]. Business-friendly, searchable names, no duplicates [W12].

### GLO-T02 Create domains and subdomains with their stakeholders (CDGC-T19)
- [DOC] Create: Home page > New > asset type; Create permission through access policies; Manage Access to assign stakeholders. [DGC Asset Management p.28-30]
- [DOC] A new asset with a parent that propagates stakeholders inherits them. [DGC Asset Management p.29-30]
- [DOC] Propagate Stakeholders and Append Stakeholders in the Modify Stakeholders dialog box; Append requires Propagate; disabling removes inherited stakeholders; a propagation job updates the children. [DGC Asset Management p.44-46]
- [DOC] Stakeholder roles are created from user roles in Metadata Command Center. [DGC Asset Management p.9; DGC Access Handbook p.10]
- [DOC] Asset group rule: a child takes the parent's group or a child group of it. [DGC Bulk Import p.47, p.157]
- Data owner and data steward are organization-defined stakeholder roles, not predefined by the product. [CDGC concepts]

### GLO-T03 Define business terms and metrics (CDGC-T20)
- [DOC] Business term attributes: Description (up to 1 MB), Alias Names, Security Level, Business Logic, Examples, Format Type (Text, Number, Decimal, Percentage, Fraction, Date, Time, Date and time; default Text), Format Description, Critical Data Element. [DGC Asset Reference p.61-62] The metric has the same set, with Business Logic as its calculation. [DGC Asset Reference p.66-68]
- [DOC] A metric is the definition of the measurement of a business result. [DGC Asset Reference p.66-67]
- [DOC] Relationships: Relationships tab > add icon > Add Relationships > Select Assets > Assign Relationships > Finish. [DGC Asset Discovery p.125-126]
- [DOC] Lifecycle: Draft, In Review, Published, Obsolete. Without a workflow, or when it is disabled, the asset page shows Publish, which moves the asset from Draft to Published. [DGC Asset Management p.90-91]
- [DOC] Search filters by asset type and lifecycle; dynamic filters such as Critical Data Element. [DGC Asset Discovery p.11]

### GLO-T04 Bulk load existing glossary content (CDGC-T21)
- [DOC] Privileges, template download (New > Import Assets > Download Import Template), limits for faster imports. [DGC Bulk Import p.6-8, p.147-148]
- [DOC] Lifecycle column default Published; do not set In Review through import. [DGC Bulk Import p.38-39]
- [DOC] Submit Ticket column. [DGC Bulk Import p.124]

### GLO-T05 Document policies and regulations (CDGC-T22)
- [DOC] A regulation documents the important clauses of a major legislation and connects to Policy and Geography assets. [DGC Asset Reference p.103-104]
- [DOC] A policy is an internal collection of rules and guidance. Policy Type: Conduct Standards, Data Standards, Technical Standards, Business Rule (default), AI Guardrail. [DGC Asset Reference p.83-84]
- [DOC] Policy is Regulating Domain, Subdomain, Metric, Data Set, System, Report, Classification. [DGC Asset Discovery p.116-117]
- [DOC] A policy regulating a business term is shown in the relationship example: the policy "is Regulating" the term, as an inbound relationship on the term. [DGC Asset Discovery p.105]
- [DOC] Regulation is Related to Policy, Legal Entity; Regulation is the Parent of Regulation. [DGC Asset Discovery p.120-121]

### GLO-T06 Validate the glossary with its first users (CDGC-T28)
- [PRACTICE] Validate and document use cases [W9].
- [DOC] Search, filters, comments (+ Start a new Thread, @ to tag stakeholders). [DGC Asset Discovery p.11; DGC Asset Management p.86-89]

## Gaps
- The Metadata Command Center guides are not in the Knowledge Base (parent research).
