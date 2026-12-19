# Research: Data Governance and Catalog implementation methodology

Companion to `informatica-cdgc.md` (version 0.3). This file is not approved and has no status (METHODOLOGY-1). It holds:
- the citations behind each `[DOC]` marker, by task id;
- product facts and technical notes for playbook authors;
- the sources behind the `[PRACTICE]` markers;
- the reasons for each classification;
- conflicts and gaps.

Research was done on 2026-12-17 by AI against the local Knowledge Base and official Informatica web pages.

## Sources

### Knowledge Base
`informatica`, version 3 (local). The release of each guide is in its file name.

| Short name | File | Release |
|---|---|---|
| DGC Intro | DGC_2026July_IntroductionAndGettingStarted_en.pdf | July 2026 |
| DGC Asset Management | DGC_October2026_AssetManagement_en.pdf | October 2026 |
| DGC Asset Reference | DGC_October2026_AssetReference_en.pdf | October 2026 |
| DGC Asset Discovery | DGC_October2026_AssetDiscovery_en.pdf | October 2026 |
| DGC Bulk Import | DGC_October2026_BulkImportAssets_en.pdf | October 2026 |
| DGC Technical Assets | DGC_2026October_UnderstandingTechnicalAssets_en.pdf | October 2026 |
| DGC Profiling | DGC_October2026_DataProfilingForAssets_en.pdf | October 2026 |
| DGC Data Quality | DGC_April2026_DataQualityForAssets_en.pdf | April 2026 |
| DGC Access Handbook | DGC_July2026_MetadataAccessControlHandbook_en.pdf | July 2026 |
| DGC Data Access Mgmt | DGC_2026October_DataAccessManagement_en.pdf | October 2026 |
| DMP Setup | DMP_October2026_SetUpDataMarketplace_en.pdf | October 2026 |
| DMP Intro | DMP_October2026_IntroductionAndGettingStarted_en.pdf | October 2026 |
| IICS Org Admin | IICS_October2026_OrganizationAdministration_en.pdf | October 2026 |
| IICS Runtime | IICS_October2026_RuntimeEnvironments_en.pdf | October 2026 |
| IICS Agent Services | IICS_October2026_SecureAgentServices_en.pdf | October 2026 |
| IDMC Glossary | IDMC_October2026_(IDMC)GlossaryOfTerms_en.pdf | October 2026 |
| CDI CLAIRE Copilot | CDI_October2026_(CLAIRE)CopilotForDataIntegration_en.pdf | October 2026 |

Product concepts (read-only, checked against Knowledge Base version 3 on 2026-12-13):
- `knowledge/products/cdgc/concepts.json` ("CDGC concepts");
- `knowledge/products/administrator/concepts.json` ("Administrator concepts").

### Web: official Informatica sources (retrieved 2026-12-17)
- W1 Success Portal, CDGC learning path, Plan: https://success.informatica.com/learning-path/cloud-data-governance-and-catalog/plan.html
- W2 Prepare: https://success.informatica.com/learning-path/cloud-data-governance-and-catalog/prepare.html
- W3 Discover: https://success.informatica.com/learning-path/cloud-data-governance-and-catalog/discover.html
- W4 Data Quality: https://success.informatica.com/learning-path/cloud-data-governance-and-catalog/data-quality.html
- W5 Curate: https://success.informatica.com/learning-path/cloud-data-governance-and-catalog/curate.html
- W6 Enrich: https://success.informatica.com/learning-path/cloud-data-governance-and-catalog/enrich.html
- W7 Rollout: https://success.informatica.com/learning-path/cloud-data-governance-and-catalog/rollout.html
- W8 Data Governance Implementation Framework (FUN-003): https://success.informatica.com/success-accelerators/implementation-framework.html
- W9 Value Accelerator, Cloud Data Governance: https://success.informatica.com/success-accelerators/value-accelerator---cloud-data-governance.html
- W10 Business Glossary Design and Management Practices (FUN-010): https://success.informatica.com/success-accelerators/business-glossary-design-and-management-practices.html
- W11 Onboarding Assets from Data Catalog to Data Marketplace: https://success.informatica.com/success-accelerators/onboarding-assets-from-data-catalog-to-data-marketplace.html
- W12 Data Governance Taxonomy and Naming Conventions: https://success.informatica.com/success-accelerators/taxonomy---naming-conventions.html (seen in a search summary only; the page was not opened)

What each web source contributed:
- **W1 Plan:**
  - steps: readiness assessment, define pilot use case, use-case finalization, org provisioning and admin user, metadata access control;
  - "think big, but start small";
  - quick-win projects with measurable success criteria.
- **W2 Prepare:** install the Secure Agent; set up source connections; define data classification; define glossaries (taxonomy of domains and subdomains); define business data (data sets, systems); create workflow events; assign data owners or stakeholders; define roles ("every user or group has at least one role").
- **W3 Discover:** metadata extraction; data classification; glossary association; relationship discovery; custom metadata models; connection assignment; data lineage; browse assets.
- **W4 Data Quality:** data profiling, data observability, define rules, scorecards.
- **W5 Curate:** stakeholder notifications on rule status changes; accept or reject inferred relationships; curate glossaries and classifications; workflow approvals; bulk import curation.
- **W6 Enrich:** comments, ratings and certification; bulk export; bulk import to modify or delete; custom fields; audit and change history.
- **W7 Rollout:**
  - "Monitor Usage": adoption, asset growth, enrichment, support tickets;
  - "Measure Business Impact": faster impact and root cause analysis, fewer risk events, trust.
- **W8:**
  - phases: discovery, planning, install and setup, design and framework, MVP execution, user enablement, user adoption;
  - roles: Data Governance Lead, Data Governance Architect, Informatica Administrator;
  - an implementation tracker and a RASIC. Advisory only.
- **W9:**
  - one primary use case to reach first value;
  - prerequisites: org access, and IDMC/CDGC basics training completed;
  - participants: governance lead, platform administrator, architect, data steward or analyst.
- **W10:**
  - structure of domains, subdomains, terms and metrics;
  - roles and an initial intake and approval workflow for glossary management;
  - prerequisites: a defined operating model and an initial asset inventory.
- **W11:** prerequisites: CDGC and Data Marketplace enabled, a Secure Agent running; best practices before publishing CDGC content to Data Marketplace.
- **W12:** business-friendly, searchable names; no duplicates; names neither too technical nor too vague.

## Classification rationale (METHODOLOGY-8)

Each task was tested against three scopes: a small first-use-case catalog, glossary-only, and a full governance program.

| Task | 0.1 | 0.2 | Reason |
|---|---|---|---|
| T01 Use cases | mandatory | mandatory | Every scope needs a declared scope and success criteria. CDGC-D01 also carries the scope decision that the conditions use. |
| T02 Operating model | mandatory | mandatory, SME Q1 | Stakeholder roles and access design (T07, T19) depend on the role mapping in every scope. The size of the forum is the delivery-dependent part. |
| T03 Source inventory | mandatory | conditional | Not needed when the scope is glossary-only. |
| T04 Environments | conditional | conditional | Unchanged. |
| T05 Readiness | optional | optional | Recommended, but safe to leave out. Nothing consumes it. |
| T06 Users and roles | mandatory | mandatory | Product prerequisite: access to the service is provided by the organization administrator [DGC Intro p.8]. |
| T07 Access control | mandatory | mandatory | Product prerequisite: least privilege, and access only through access policies [DGC Access Handbook p.6]. Predefined policies must be assigned for cataloging and governance tasks [DGC Asset Management p.21-22]. |
| T08 Runtime | mandatory | conditional, SME Q3 | Needed only when sources are in scope. Whether it is needed for every source type is open. |
| T09 Connectivity | mandatory | conditional | Only with sources in scope. |
| T10 Custom attributes | conditional | conditional | Unchanged. |
| T11 CLAIRE | optional | optional | Unchanged. |
| T12 Classifications | conditional | conditional | Unchanged. The condition now refers to scanned sources. |
| T13 Scan | mandatory | conditional | Glossary-only has no scans. |
| T14 Validate metadata | mandatory | conditional | Same reason as T13. |
| T15 to T17 | conditional, conditional, optional | unchanged | Unchanged. |
| T18 to T20 Glossary | mandatory | mandatory, SME Q15 | Present in all three scopes. Whether a catalog-only scope also exists is asked in Q15. |
| T21, T22 | conditional | conditional | Unchanged. |
| T23 | optional | optional | Unchanged. |
| T24 Systems and Data Sets | mandatory | conditional | They are created from catalog sources and technical assets, which glossary-only does not have. |
| T25 Term linking | mandatory | conditional | Needs scanned data elements. |
| T26, T27 | conditional | conditional | Unchanged. |
| T28 Acceptance | mandatory | mandatory | Every scope ends with use case acceptance. Its inputs from conditional tasks are marked "(if available)". |
| T29 Workflows | mandatory | conditional | The product does not require workflows to publish. Without a workflow, or when a workflow is disabled, the asset page shows Publish and moves the asset from Draft to Published [DGC Asset Management p.90-91]. A ticket is created only "if the administrator has configured a workflow" [DGC Bulk Import, Submit Ticket column, e.g. p.124]. Condition: the operating model requires approval. |
| T30 Stewardship routine | mandatory | mandatory, SME Q12 | The outcome includes owned, maintained content, so the task is needed in every scope. Whether a throw-away pilot needs it is delivery-dependent. |
| T31 Catalog operations | mandatory | conditional | Only with sources in scope. Access reviews could stand alone, but they are folded in here. |
| T32 Bulk curation | optional | optional | Unchanged. |
| T33 Enablement | mandatory | mandatory | The outcome includes users working with the catalog. |
| T34 Measure | mandatory | mandatory, SME Q14 | It closes the success criteria of T01. Whether a pilot can skip it is delivery-dependent. |
| T35 Data Marketplace | conditional | retired (0.5) | Retired: Data Marketplace is a separate implementation (METHODOLOGY-15). |
| T36 Next wave | mandatory | conditional | Applies only when the program continues beyond the first wave. |

Consequence: CDGC-P3 has no mandatory task, because it applies only when sources are in scope. The checker warns about this, and the warning is accurate.

No tasks were merged or split in 0.2. Four activity lines were folded or dropped for length:
- T06: the role register line was dropped;
- T07: the two testing lines were merged;
- T27: the Data Quality Failure ticket owner line was dropped (its fact is kept under T27 below);
- T08 and T13: some touchpoints were shortened.

## Findings by task

### CDGC-T01 Define the use cases and success criteria
- [PRACTICE] Start small with a pilot use case and measurable criteria [W1]. One primary use case for first value [W9].

### CDGC-T02 Establish the governance operating model
- [DOC] Data owner and data steward are business responsibilities. The product does not predefine them; organizations model them as their own roles. [CDGC concepts, role:data-owner, role:data-steward]
- [DOC] Stakeholder roles are created from user roles in Metadata Command Center and are used in access policies. [DGC Asset Management p.9]
- [PRACTICE] Use a RASIC and the core roles: governance lead, architect, administrator. [W8] Plan intake and approval for the glossary. [W10]
- Example of a policy-approval workflow, with a Payroll Manager, Finance Director and Accounting Manager, in DGC Asset Management p.90-92. Useful for scenario writing.

### CDGC-T03 Inventory the sources and select the first wave
- [DOC] Each source type has its own list of extracted objects and its own lineage level (data set or data element). Examples: SAP HANA p.55-56, dbt p.14-15, SSAS p.37-38, Qlik Sense p.49-50. [DGC Technical Assets]
- [DOC] The technical assets shown depend on extraction settings, enabled capabilities, profiling filters and job schedules. [DGC Asset Management p.37]
- [PRACTICE] An initial asset inventory is a prerequisite of glossary design. [W10]

### CDGC-T04 Decide the organization and environment strategy
- [PRACTICE] Use separate parent organizations for development, test and production, ideally on different PODs, with sub-organizations below them. [IICS Org Admin p.22] Use different organizations per environment. [IICS Org Admin p.63, source control best practices]
- [DOC] Sandbox and additional production organizations share no assets, connections, runtime environments or users. Assets can be exported and imported between them. They inherit licences from production. [IICS Org Admin p.27-28]
- [DOC] Environment type settings, and the option "Deny parent organization access to this sub-organization". [IICS Org Admin p.20]
- Gap: the Knowledge Base does not say which Data Governance and Catalog artifacts (catalog sources, policies, workflows, glossary) can be promoted between organizations. See Q2.

### CDGC-T05 Assess readiness
- [PRACTICE] Readiness assessment [W1]. Basics training as a prerequisite [W9].

### CDGC-T06 Provision users, user groups and user roles
- [DOC] Administrator steps: create users, user groups and roles; assign them; grant minimum asset and feature privileges. [DGC Asset Management p.7-8]
- [DOC] Roles can be assigned directly or through groups. [DGC Asset Management p.9] A user holds the roles assigned directly plus all roles of their groups. [Administrator concepts, role-inheritance]
- [DOC] Predefined roles: Data Access Owner, Governance Administrator, Governance Owner, Governance User. They cannot be modified, renamed or deleted. [DGC Asset Management p.15]
- [DOC] Governance Owner defaults: Access, Export, Import, Participate in Change Approvals and Preview Data are enabled; Force Delete, Manage Tickets and Manage Workflow Tasks are disabled. [DGC Asset Management p.19-20]
- [DOC] Feature privileges: Participate in Change Approvals (take part in approvals, add stakeholders, configure workflows in Metadata Command Center); Manage Workflow Tasks; View Usage Metrics; View Restricted Metrics. [DGC Asset Management p.14]
- [DOC] Without Access Data Governance And Catalog Application, the other privileges of the service have no effect. [Administrator concepts, term:access-application]
- [DOC] Users open Data Governance and Catalog from My Services. [DGC Intro p.8-9]
- [PRACTICE] Use a formal role-creation process with naming conventions, and document each role. [DGC Access Handbook p.21] Every user or group has at least one role. [W2]

### CDGC-T07 Design and publish metadata access control
- [DOC] Least privilege: everything is denied, and access policies are the controlled exceptions. [DGC Access Handbook p.6]
- [DOC] The layered model: Administrator (users, groups, roles), then Metadata Command Center (access policies, stakeholder roles), then Data Governance and Catalog (what users see). [DGC Access Handbook p.7]
- [DOC] Policy types: user role, stakeholder role and user group policies. [DGC Asset Management p.10; DGC Access Handbook p.14-15]
- [DOC] Predefined policies cannot be modified, but they can be disabled and cloned. They must be assigned to perform cataloging and governance tasks. [DGC Asset Management p.21-22]
- [DOC] Publish, then enable. [DGC Asset Management p.8; DGC Access Handbook p.21]
- [DOC] Permissions that later tasks need:
  - Create on System and Data Set, and Manage Access to assign stakeholders [DGC Asset Management p.40-42];
  - Read on the Profiling and Data attribute groups [DGC Asset Reference p.129-130].
- [PRACTICE] "Less is more": start with a few policies; coordinate the role experts; review regularly. [DGC Access Handbook p.21]
- Worked example, "Restrict access to draft business assets": a Technical Owner stakeholder role and cloned policies. [DGC Access Handbook p.26-28]
- [DOC] Attribute-value access, for example only authorized users see draft assets. [DGC Access Handbook p.8-9]

### CDGC-T08 Install and configure the runtime environment
- [DOC] The Metadata Foundation Application "extracts metadata from the configured source systems ... and uploads the extracted metadata to Metadata Command Center through the Secure Agent". [IICS Agent Services p.10-11]
- [DOC] The Metadata Platform Service performs profiling. "Profiling fails if there is no active Metadata Platform Service present in the runtime environment of Metadata Command Center." [IICS Agent Services p.11, p.69]
- [DOC] Use a Secure Agent group for on-premises data, or for cloud access without the Hosted Agent. [IICS Runtime p.12-13]
- [DOC] Installation and registration with an install token, which is valid for 24 hours. [IICS Runtime p.25-27] Exclude `<install dir>/apps` from security scans. [IICS Runtime p.132-133]
- [PRACTICE] Use separate groups per department or environment. [IICS Runtime p.12-13]
- [PRACTICE] Install the Secure Agent first in the Prepare stage. [W2]
- Gap: no Knowledge Base passage says whether a cloud catalog source can be extracted without a customer-managed agent (serverless or Hosted Agent). See Q3.

### CDGC-T09 Prepare source connectivity
- [DOC] The Data Access Management prerequisites list "In Administrator, connect cloud data platform sources", then "In Metadata Command Center, create and configure your ... sources". [DGC Data Access Mgmt p.12-13] This is the only Knowledge Base statement linking Administrator connections to catalog sources. It is written for cloud data platforms.
- [DOC] For a flat file connection on a multi-agent shared group, every agent must reach the directory. [IICS Runtime p.17]
- [PRACTICE] Source connection setup [W2]. Connection assignment in Metadata Command Center for lineage [W3].
- Web search snippet (docs.informatica.com, page not fetched): the Manage Lineage Settings privilege allows assigning connections to catalog sources and linking catalog sources.
- Gap: the source permissions for each catalog source type are in the Metadata Command Center per-source guides, which are not in the Knowledge Base. See Q4.

### CDGC-T10 Configure custom attributes and layouts
- [DOC] Custom attributes are created in Metadata Command Center; this needs the Manage Custom Attributes privilege. [DGC Asset Management p.12, p.73]
- [DOC] A default value does not appear on assets that existed before the attribute was created. [DGC Asset Management p.73-76]
- [DOC] Layouts for preview panes and asset pages are customized by an administrator and assigned to user groups or roles. [DGC Asset Management p.117-118]
- [DOC] Template columns follow the configured fields. [DGC Bulk Import p.148-149]
- [PRACTICE] Custom fields configuration [W6].

### CDGC-T11 Enable CLAIRE generative AI services
- [DOC] CLAIRE generative AI services are disabled by default. For Data Governance and Catalog they enable: generated names and descriptions, automatically generated lineage, suggested data quality rules and natural-language search. [IICS Org Admin p.97]
- [DOC] They are enabled in Administrator > Settings. The organization is responsible for reviewing outputs. [CDI CLAIRE Copilot p.8]
- [DOC] Generate with CLAIRE drafts glossary descriptions when enabled. [CDGC concepts, feature:claire-description]

### CDGC-T12 Define data classifications
- [DOC] Predefined sensitivity levels are High, Medium and Low, and administrators can customize them. [DGC Asset Reference p.136-137]
- [DOC] Data element and data entity classifications, inferred by the Data Classification capability. [DGC Asset Reference p.120-121, p.134]
- [DOC] Manage Data Classifications lets users create and manage classification inclusion rules. [DGC Asset Management p.12]
- [PRACTICE] Define data classification in the Prepare stage, before scanning. [W2]

### CDGC-T13 Register and scan the first-wave catalog sources
- [DOC] Technical assets reach the catalog only through catalog sources configured by the organization administrator in Metadata Command Center. Business assets can be imported with a template. [DGC Intro p.11]
- [DOC] Scans run on the configured schedule. The first scan can bring a large number of assets; later scans send incremental changes. [DGC Intro p.11]
- [DOC] Capabilities named in the Data Governance and Catalog guides:
  - Data Profiling [DGC Asset Reference p.129];
  - Data Quality [DGC Data Quality p.17];
  - Data Classification [DGC Asset Reference p.134];
  - Glossary Association [DGC Asset Reference p.134];
  - lineage-based propagation [DGC Asset Management p.66].
- [DOC] Stakeholders in technical hierarchies propagate by default. Propagation controls appear only on the topmost asset. [DGC Asset Management p.38]
- [DOC] The Governance Administrator role has create, read, update, delete, run and set permission on Catalog Source Configurations. [DGC Asset Management p.16-17]
- [DOC] Catalog source job: one task per configured capability. [IDMC Glossary p.10]
- Web search snippet (page not fetched): catalog source creation is "Step 1. Register a catalog source", then "Step 2. Configure capabilities".

### CDGC-T14 Validate the extracted technical metadata
- [DOC] Objects extracted per source type. [DGC Technical Assets]
- [DOC] Visible technical assets depend on access policies. [DGC Asset Reference p.117]

### CDGC-T15 Profile the first-wave sources
- [DOC] Profiling scope follows the catalog source parameters, and filters can limit it, for example to three of six schemas. [DGC Asset Reference p.129-130]
- [DOC] Prerequisites: CRUD and Execute on the Profiling attribute group; Read on the Data attribute group; View Data Classifications to see classifications; the profiling parameters configured on the catalog source. [DGC Profiling p.8]
- [DOC] Profiling runs after a catalog source job. Data profiles with rules are run on technical data sets, or on business data sets linked to a source mapplet. [DGC Profiling p.5-7, p.9-10]
- [DOC] Statistics: distinct, null and blank values, patterns, inferred types, value frequencies. [DGC Profiling p.5]
- [DOC] Metadata Platform Service properties, such as parallel tasks and batch size. [IICS Agent Services p.69-71]

### CDGC-T16 Establish cross-source lineage
- [DOC] Linked lineage: rule-based linking, or automated CLAIRE linking with an auto-accept threshold, configured in Metadata Command Center. [DGC Asset Discovery p.150-151]
- [DOC] Stakeholders of the source or target catalog source curate the links. Rule-based links are auto-accepted. Non-stakeholders see only accepted links. [DGC Asset Discovery p.152-153]
- [DOC] Lineage flows: data flow, control flow, orchestration flow. [DGC Asset Discovery p.142-143] Manual lineage is available for manual data elements. [DGC Asset Discovery p.133]
- [PRACTICE] Connection assignment [W3].
- [DOC] Verified 2026-12-19 (P4): lineage is available for File System assets that connect to Informatica PowerCenter, Informatica Cloud Data Integration and Microsoft SQL Server Integration Services. [DGC Understanding Technical Assets p.21-22]
- [DOC] Verified 2026-12-19 (P4): Databricks catalog sources can retrieve the lineage captured by Unity Catalog, which retains lineage data for 90 days; to improve wildcard lineage to files, perform connection assignment and run the Databricks catalog source again. [DGC Understanding Technical Assets p.16-17]
- Fact, not a methodology decision: scanning each database alone catalogs it; cross-system lineage needs the integration or reporting layer scanned as well (above). Whether a first wave must include such a source stays the SME question it is.

### CDGC-T17 Discover relationships between data sets
- [PRACTICE] Relationship discovery finds similar columns and table relationships [W3]. Accept or reject inferred relationships [W5].
- Gap: no Knowledge Base passage describes the relationship discovery capability. The search returned low relevance. See Q7.

### CDGC-T18 Design the glossary structure and naming conventions
- [DOC] Subdomain parents can be a Business Term, Subdomain, Domain or Metric. [DGC Asset Reference p.56-57] Business term and metric parents can be set through the same four columns. [DGC Bulk Import p.84-85, p.91-92]
- [DOC] Term relationship types: is Related to, is Variant of, is the Parent of, is Identified by, is Classified by, is Described by; plus "System is a Strategic source for". [DGC Asset Discovery p.110-111]
- [PRACTICE] Taxonomy of domains and subdomains [W2]. Glossary structure and roles [W10]. Naming conventions [W12].
- Community note, not authoritative: a domain is usually the parent, with subdomains or terms under it, and hierarchies are optional. (network.informatica.com question "How and when do you use hierarchies versus relationships on business terms", seen in a search summary)

### CDGC-T19 Create domains and subdomains with their stakeholders
- [DOC] Stakeholders: assigning them requires Manage Access. [DGC Asset Management p.40-42; CDGC concepts, feature:stakeholders]
- [DOC] Propagate Stakeholders and Append Stakeholders. Append requires Propagate. Disabling them removes inherited stakeholders, and a propagation job updates the children. [DGC Asset Management p.44-46]
- [DOC] Asset group rule: a child takes the parent's group or a child group of it. A parent cannot take a group assigned to its children. [DGC Bulk Import p.84-85]

### CDGC-T20 Define business terms and metrics for the first use cases
- [DOC] Glossary attributes: Description (up to 1 MB), Alias Names, Examples, Format Type, Business Logic, Critical Data Element and Reference ID. [CDGC concepts, attribute:*]
- [DOC] Lifecycle values are Draft, In Review, Published and Obsolete. With a workflow, a new asset starts in Draft. [CDGC concepts, feature:lifecycle; DGC Asset Management p.90-91]
- [DOC] Search with filters. [CDGC concepts, feature:search]

### CDGC-T21 Bulk load existing glossary content
- [DOC] Privileges: Import for bulk import; Export for exporting search results; Read on the Role asset to download a template; Create, Delete, Manage Access, Read and Update through access policies. [DGC Bulk Import p.6-7]
- [DOC] Faster imports: at most 500 rows and 2,000 updates; up to 500 workflow assets at a time; no relationship or stakeholder sheets. [DGC Bulk Import p.6-8]
- [DOC] New assets can be created as Draft or Published, but not In Review. [DGC Bulk Import p.7-8]
- [DOC] Submit Ticket column: Yes creates a ticket; No creates none and "the asset will remain in Draft status"; blank creates a ticket. A ticket applies only if a workflow is configured. [DGC Bulk Import p.124, p.100, p.137, among others]
- [DOC] Informatica recommends the predefined templates. Own Excel, CSV or zip files need manual mapping. [DGC Bulk Import p.146-148]
- [DOC] The import sequence is randomized, so reference IDs do not follow row order. [DGC Bulk Import p.148-149]
- [DOC] Stakeholder names with more than two words: use the user name or e-mail address. [DGC Bulk Import p.149]
- [DOC] Job Monitoring lists import jobs and their summaries. [CDGC concepts, feature:job-monitoring]

### CDGC-T22 Document policies and regulations
- [DOC] Regulation, Policy, Policy Type (Conduct Standards, Data Standards, Technical Standards, Business Rule, AI Guardrail) and Effective Date. The is Regulating relationship. [CDGC concepts]

### CDGC-T23 Model the organizational context
- [DOC] Business Area, Legal Entity, Geography, Process (Process Map tab, is Predecessor To) and Project. [CDGC concepts]
- [DOC] Contextual relationships, for example a policy "Is Related to" a process. [DGC Asset Discovery p.103-104]

### CDGC-T24 Represent source systems and data sets in business terms
- [DOC] Create a System from a catalog source. This creates an automatic relationship, fills the Catalog Sources section, and needs Create on System and Manage Access. [DGC Asset Management p.41-42]
- [DOC] Create a Data Set from a technical asset. Its parent is a System or AI System. A source mapplet can support multi-source profiling. [DGC Asset Management p.40-41]
- [DOC] "is a Strategic Source for". [DGC Asset Discovery p.110-111]
- [PRACTICE] Define business data (data sets, systems). [W2]

### CDGC-T25 Link business terms to technical assets
- [DOC] Glossary Association associates terms automatically or recommends them. [DGC Asset Reference p.134]
- [DOC] Enable Auto-Acceptance with a confidence threshold. In the example, a threshold of 86% auto-accepts a match at 88%. Accepted glossaries become the business name. Ties are resolved alphabetically. [DGC Asset Management p.56-57, p.61-62]
- [DOC] Actions: Accept; Decline; Accept and save as Business Name; Accept and Decline other recommendations; bulk accept or decline. [DGC Asset Management p.57-59]
- [DOC] The Curation Center filters by status, type and source, including lineage-based propagation, intelligent glossary association and Gen AI. [DGC Asset Management p.78-79]
- [DOC] Bulk curation uses the Glossaries: Accepted, Rejected and Remove columns. A removed glossary may be recommended again by a later sync. [DGC Bulk Import p.154-155]
- [DOC] With Automatic Assignment, a technical asset's name and description follow the glossary when it changes. [DGC Asset Management p.61-62]

### CDGC-T26 Curate data classifications
- [DOC] Inferred classifications appear as Accepted and can be declined. Lineage-based propagation gives Accepted or Recommended. [DGC Asset Reference p.134; DGC Asset Management p.66]
- [DOC] Bulk curation uses the Data Classifications: Accepted, Rejected and Remove columns. [DGC Bulk Import p.154-155]

### CDGC-T27 Bring data quality scores into the catalog
- [DOC] Enable the Data Quality capability for the catalog source before running rules. [DGC Data Quality p.17]
- [DOC] A rule template references a rule specification in the data quality application and is associated with a glossary asset. Without a glossary association, it runs on nothing. [DGC Data Quality p.27-29]
- [DOC] Rule template fields: Criticality (default Medium), Automation (cannot be disabled after saving), Target (default 90), Threshold (default 70), Frequency (Daily, Weekly or Monthly; default Weekly). [DGC Asset Reference p.34]
- [DOC] Running a rule manually requires: the Data Quality option enabled; Execute permission on rule occurrences; being a stakeholder; the occurrence Published. Scores are calculated only in the Published state. [DGC Data Quality p.30-31]
- [DOC] A Data Quality Failure ticket remediates poor scores. [DGC Asset Management p.94-95]
- [DOC] Scores show on the Data Quality tab of glossary and technical assets, with lineage overlays. [DGC Data Quality p.35-37]
- [PRACTICE] Profiling, observability, rules and scorecards [W4].

### CDGC-T28 Validate the end-to-end use cases
- [PRACTICE] Validate and document use cases [W9].

### CDGC-T29 Configure approval workflows
- [DOC] Administrators define workflows in Metadata Command Center, by asset type and conditions (hierarchies, relationships, asset groups, attributes, stakeholder roles). [DGC Asset Management p.90]
- [DOC] For a newly created asset, stakeholders must be assigned before publishing starts the workflow. Where workflows are disabled or invalidated, the Publish button moves the asset from Draft to Published. [DGC Asset Management p.90-91] This is why T29 is conditional.
- [DOC] Ticket types: Approval Request for Create, for Change, for Lifecycle Change (between Published and Obsolete), for Periodic Review; Data Quality Failure. [DGC Asset Management p.94-95]
- [DOC] Minimum privileges for tickets:
  - Access to Metadata Command Center and to Data Governance and Catalog;
  - Participate in Change Approvals, and being a stakeholder;
  - Delete permission to reject creates;
  - Read and Update on the Unpublished Changes attribute group to reject changes.
  [DGC Asset Management p.93, p.110]
- [DOC] The administrator adds the user role as a stakeholder in the workflow. [DGC Asset Management p.110]
- [DOC] Configure workflow events. [DGC Data Access Mgmt p.12-13]
- [PRACTICE] Create workflow events [W2]. An initial intake and approval workflow [W10].
- [DOC] Verified 2026-12-19 (official help): the End of a Reject or Discard action is Discard Draft, which deletes the draft; a previously published copy remains, so a rejected change keeps the published version. An End of Draft keeps the ticket open (rework, not rejection). [MCC help, Configuring_a_workflow_event: https://onlinehelp.informatica.com/IICS/prod/MCC/en/metadata-command-center-administration/Configuring_a_workflow_event.html]
- [DOC] Verified 2026-12-19 (official help): the End of a periodic review is Discard Draft, Obsolete or Published; of a lifecycle change, Obsolete or Published. Task owners list only roles with Participate in Change Approvals; Assign to requestor is not allowed for a periodic review; a due date is at most 14 days. [same page]
- [DOC] Verified 2026-12-19 (official help): the predefined workflows (Single, Two and Three Step Approval) cannot be modified. Managing workflows needs Manage Workflows plus an access policy such as the predefined Governance Administrator Stakeholder. [MCC help, Predefined_workflows and Privileges_for_workflows]

### CDGC-T30 Run the stewardship routines
- [DOC] Ticket Manager, Workflow Inbox and Job Monitoring are in the header. [DGC Intro p.9-10] Manage Workflow Tasks and Manage Tickets. [DGC Asset Management p.14]
- [DOC] Notifications for workflow tasks are consolidated hourly. A newly added stakeholder gets only new task notifications. [DGC Asset Management p.110-111]
- [DOC] The system creates Approval Request for Periodic Review tickets. [DGC Asset Management p.94-95] Review dates exist on assets. [CDGC concepts, attribute:review-dates]
- [DOC] Comments and ratings. [CDGC concepts, feature:comments]
- [PRACTICE] Collaboration and audit through the History tab [W6]. Stakeholder notifications [W5].
- Gap: the Knowledge Base does not say how a periodic review interval is configured. See Q12.
- [DOC] Verified 2026-12-19 (official help, not in the Knowledge Base): a periodic review event schedules its tickets with Repeat Monthly or Never, and "Ticket should be triggered prior to days" from 0 to 27. This answers the configuration part of Q12; the expert question (which review interval a first wave should use) stays open. [MCC help, Configuring_a_workflow_event: https://onlinehelp.informatica.com/IICS/prod/MCC/en/metadata-command-center-administration/Configuring_a_workflow_event.html]

### CDGC-T31 Operate the catalog
- [DOC] Deleting a catalog source removes its technical assets. Purging one keeps the source visible but loses enrichment. Purging also deletes the associated rule occurrences. [DGC Asset Reference p.117; DGC Data Quality p.17-18]
- [DOC] Change Secure Agent service properties only when Global Customer Support instructs it. [IICS Agent Services p.10-11]
- [PRACTICE] Conduct regular role reviews. [DGC Access Handbook p.21]
- [DOC] Verified 2026-12-19 (official help): a catalog source's Metadata Change Option is Retain, Deprecate (objects become Obsolete until a Purge Obsolete Objects job) or Delete. [MCC help, Creating_a_catalog_source]
- [DOC] Verified 2026-12-19 (official help): with IDMC metadata enabled, the catalog reads the mappings, mapping tasks and taskflows of the same organization without configuring an IDMC catalog source; that catalog source is the alternative for another organization. [MCC help, IDMC_metadata]

### CDGC-T32 Curate assets in bulk
- [DOC] Export search results, modify them and re-import. Removals count as updates. [DGC Bulk Import p.6, p.154-155]
- [DOC] Curation Center. [DGC Asset Management p.78-79]

### CDGC-T33 Enable and onboard users
- [DOC] Dashboards and widgets; shared dashboards; saved searches. [DGC Intro p.9-10]
- [PRACTICE] User enablement and adoption phases [W8].
- QuickLook browser extension guide: DGC_July2026_InformaticaQuickLookBrowserExtension_en.pdf. Not researched in detail. See Q13.

### CDGC-T34 Measure adoption and value
- [DOC] An administrator enables usage analytics on the Configure page in Metadata Command Center. Data is collected from activation. A daily job updates it. Disabling purges the data. [DGC Asset Discovery p.62-63]
- [DOC] User Adoption dashboard widgets: Total Users, Total User Roles, User Login Trend, Unique Users, Growth and Activity. [DGC Asset Discovery p.65-66]
- [DOC] View Usage Metrics and View Restricted Metrics. [DGC Asset Management p.14]
- [PRACTICE] Monitor Usage and Measure Business Impact [W7].

### CDGC-T35 Publish governed assets to Data Marketplace (retired in 0.5)
Kept for the record and for a future Data Marketplace methodology; no playbook uses it.
- [DOC] Connecting needs the Technical Administrator or Data Marketplace Administrator role; the View Set up page and Configure and Manage Data Marketplace privileges; and Read on the Custom Catalog Source asset type. Toggle the integration in Setup > Integration. [DMP Setup p.6-7]
- [DOC] Activate asset types. Newly scanned custom catalog source types appear disabled. The configuration persists between scans. [DMP Setup p.7-8]
- [DOC] Once added to a data collection, the asset page in Data Governance and Catalog shows that it is published. [DMP Setup p.8]
- [DOC] Administrator tasks: categories, terms of use, usage types, cost centers and delivery targets. [DMP Intro p.28-29]
- [PRACTICE] Onboarding CDGC to Data Marketplace [W11].

### CDGC-T36 Plan the next wave
- [PRACTICE] Build incremental value over time [W1].

## Principles
- P2: least privilege [DGC Access Handbook p.6].
- P6: delete and purge behaviour [DGC Asset Reference p.117].
- P7: usage metrics are collected from activation [DGC Asset Discovery p.62-63].

## Out of scope: evidence
- Data Access Management prerequisites [DGC Data Access Mgmt p.11-13].
- Catalog source accelerators need Informatica Professional Services [IDMC Glossary p.10].

## Conflicts
1. **Preview Data privilege.**
   - DGC Data Quality (April 2026, p.37-38) lists it as a prerequisite for previewing rows.
   - DGC Asset Management (October 2026, p.14) says it is deprecated from July 2026.
   - The newer source is preferred.
2. **Lifecycle names.**
   - DGC Asset Management p.90-91 also uses "In Progress", "Approved", "Rejected" and "Deleted" in the workflow narrative.
   - The product concepts and the Bulk Import template use Draft, In Review, Published and Obsolete.
   - Playbooks should use the asset lifecycle values.
3. **Bulk import lifecycle and workflows.**
   - New assets can be imported as Published [DGC Bulk Import p.7-8].
   - With a workflow configured and Submit Ticket set to No, the asset "will remain in Draft status" [p.124].
   - These are not contradictory, but the interaction matters for the initial load. See Q9.
4. **Ordering.**
   - The Success Portal Prepare stage [W2] puts glossary definition, workflow events and owner assignment before the Discover (scanning) stage.
   - This methodology runs the glossary in parallel and makes workflows conditional, configured in P6.
   - See Q16.
5. **Where users get user roles.**
   - The Data Access Management guide says "In Metadata Command Center, assign one or more users to the Data Access Owner and Stakeholder roles" [p.11-12].
   - Other guides assign user roles in Administrator.
   - This is out of scope here, and noted only for completeness.

## Gaps
- The Metadata Command Center guides (Administration, Catalog Source Configuration, per-source guides) are not in the Knowledge Base. docs.informatica.com returned HTTP 403 to automated fetching. Statements about catalog source configuration therefore rest on what the Data Governance and Catalog guides say about Metadata Command Center, plus the Success Portal.
- The CDGC Runbook article on knowledge.informatica.com (https://knowledge.informatica.com/s/article/CDGC-Runbook?language=en_US) returned no content and was not used.
- The Knowledge Base has no passage on: relationship discovery; periodic review configuration; promoting Data Governance and Catalog content between organizations; source permissions per catalog source type.
- Duration and effort are not covered by any source. They are left to SMEs (METHODOLOGY-12).
