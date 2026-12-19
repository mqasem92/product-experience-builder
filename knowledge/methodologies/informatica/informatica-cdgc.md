---
id: informatica-cdgc
title: Data Governance and Catalog
ecosystem: informatica
products: [cdgc, administrator]
prefix: CDGC
version: 0.5
status: draft
approved_by:
approved_on:
---

# Data Governance and Catalog implementation methodology

## 1. Scope
**Outcome.** The first use cases are governed: an owned business glossary; where sources are in scope, scanned technical metadata linked to it, with classification, lineage and quality as needed; working stewardship; users onboarded; success measured.

**Products and services.**
Data Governance and Catalog (`cdgc`) with Metadata Command Center; Administrator (`administrator`) with Secure Agents and connections; an integrated data quality application for CDGC-T27.

**Scope assessment** (METHODOLOGY-15).
- Core: Data Governance and Catalog with Metadata Command Center: the catalog, the glossary, stewardship and access control.
- Supporting: Administrator for users, roles, runtime environments and connections; a data quality application only to bring its scores into the catalog (CDGC-T27).
- Separate implementations, each with its own methodology: Data Marketplace (publishing governed data to consumers as data collections), Data Access Management, AI governance, data quality rule design, master data management. A playbook may recommend them in What's next.

**Scopes.** Tasks are classified across three scopes: a small first-use-case catalog (a few sources, one use case); glossary-only (no scanned sources); a full governance program (several use cases, sources and domains, with approval workflows).

**Assumptions.** IDMC cloud service with an active licence and an organization administrator; a named sponsor and data governance lead; source owners can grant access where sources are in scope.

**Out of scope.** Data Marketplace implementation; Data Access Management; AI governance; building data quality rule specifications; catalog source accelerators and custom metadata models; migration from other tools beyond bulk loading glossary content.

## 2. Principles
1. Start from a few use cases with measurable success criteria, and grow in waves. [PRACTICE]
2. Access is denied until access policies grant it, so the access design comes before content work. [DOC]
3. Name owners before content: governed assets need stakeholders. [PRACTICE]
4. Cataloging (CDGC-P3) and the glossary (CDGC-P4) may run in parallel. Linking them (CDGC-P5) needs both. [PRACTICE]
5. Automation recommends and people curate. Plan curation for every automated capability you enable. [PRACTICE]
6. Treat catalog source changes as controlled changes: deleting or purging a catalog source loses enrichment. [DOC]
7. Measure adoption from the start: usage metrics exist only from activation. [DOC]

## 3. Phases
| Id | Phase | Purpose | Exit criteria |
|---|---|---|---|
| CDGC-P1 | Mobilize and scope | Agree the use cases, the governance roles and the scope | CDGC-D01 and CDGC-D02 approved by the sponsor; CDGC-D03 (if produced) and CDGC-D04 (if produced) agreed |
| CDGC-P2 | Set up the platform and access | Make users, access control and connectivity ready for governed work | CDGC-D06 and CDGC-D07 tested with a user of each role; CDGC-D08 (if produced) and CDGC-D09 (if produced) tested |
| CDGC-P3 | Catalog the first sources | Bring in-scope technical metadata into the catalog | CDGC-D13 (if produced) scanned and CDGC-D14 (if produced) confirmed |
| CDGC-P4 | Build the business glossary and ownership model | Describe the use cases in business language, with owners | CDGC-D18 approved; CDGC-D19 and CDGC-D20 published with stakeholders |
| CDGC-P5 | Connect and validate | Link meaning, classification and quality to the data; accept the use cases | CDGC-D28 signed off by the accepting owners; CDGC-D24 (if produced) and CDGC-D25 (if produced) complete |
| CDGC-P6 | Operationalize stewardship | Make governance repeatable | CDGC-D30 running with owners; CDGC-D29 (if produced) and CDGC-D31 (if produced) live |
| CDGC-P7 | Adopt, measure and expand | Put the catalog into daily use and prove its value | CDGC-D33 and CDGC-D34 reviewed by the sponsor; CDGC-D36 (if produced) approved |

CDGC-P3 and CDGC-P4 both start after CDGC-P2. In a glossary-only scope, CDGC-P3 is left out entirely.

## 4. Tasks

### CDGC-P1 Mobilize and scope

#### CDGC-T01 Define the use cases and success criteria · mandatory
Objective: Use cases are prioritized, each with measurable success criteria and an accepting owner, and the scope is declared.
Inputs: business drivers, pain points and regulatory obligations.
Activities:
- Prioritized use cases with the business questions the catalog must answer. [PRACTICE]
- One primary use case for the first wave. [PRACTICE]
- A declared scope: whether source systems are in scope, and which capabilities. [PRACTICE]
- Measurable success criteria, and an accepting owner for each use case. [PRACTICE]
Deliverables: CDGC-D01 use case charter: use cases, business questions, scope, success criteria and accepting owners.
Done when: the sponsor has approved the charter. [PRACTICE]

#### CDGC-T02 Establish the governance operating model · mandatory
Objective: Governance roles, decision rights and lifecycle conventions are agreed, so that the configuration can reflect them.
Inputs: CDGC-D01; existing governance policies and committees.
Activities:
- Governance roles such as data owner and data steward, which the product does not predefine, with decision rights. [DOC]
- A mapping of each governance role to user roles and stakeholder roles. [DOC]
- Lifecycle conventions: who creates, changes, approves and publishes each asset type. [PRACTICE]
- A governance forum and a responsibility matrix, sized to the scope. [SME]
Deliverables: CDGC-D02 governance operating model: roles, role mapping, lifecycle conventions and forum.
Done when: the sponsor and the data governance lead have approved it. [PRACTICE]

#### CDGC-T03 Inventory the sources and select the first wave · conditional
Objective: The first wave of supported sources is agreed, each source with an owner and a scope.
Condition: source systems are in scope (CDGC-D01).
Inputs: CDGC-D01; architecture documentation.
Activities:
- Candidate sources listed with location (cloud or on premises) and owner. [PRACTICE]
- A supported catalog source type confirmed for each, with its extracted objects and lineage. [DOC]
- A first wave that covers the primary use case end to end, including integration or BI layers. [PRACTICE]
- Scope and capabilities per source: schemas, profiling, data quality, classification, glossary association. [DOC]
Deliverables: CDGC-D03 source inventory and first-wave selection.
Done when: each first-wave source has a supported type, a consenting owner and a scope. [PRACTICE]

#### CDGC-T04 Confirm the organization and environment readiness · mandatory
Objective: The one designated IDMC organization is ready for the implementation, and every change follows an agreed, safe change practice.
Inputs: CDGC-D03 (if available); licence entitlements; the change management policy.
Activities:
- The designated organization confirmed, with the administrator access the implementation team needs. [PRACTICE]
- Licences and services confirmed for the scope: Data Governance and Catalog with Metadata Command Center, and the applications the scope needs, such as data quality. [DOC]
- A safe change practice agreed inside the organization: who approves configuration changes, how a change is first tried on a small scope, and how it is reversed. [PRACTICE]
- Optional: separate organizations only where the change policy requires testing outside production or the approved scope requires them; sandbox organizations share no assets, connections, runtime environments or users. [DOC]
Deliverables: CDGC-D04 environment readiness record: the designated organization, access, licences and services, the change practice, and the organization plan where separate organizations are used.
Done when: the platform owner has confirmed the readiness and the data governance lead has agreed the change practice. [PRACTICE]
Product touchpoints: Organization licences and services in Administrator; Create a Sandbox Organization and Create a Sub-organization, only where separate organizations are used.

#### CDGC-T05 Assess readiness · optional
Objective: Gaps in skills, access, sponsorship and infrastructure are known, and each one has an action.
Inputs: CDGC-D01.
Activities:
- Preparedness assessed with Informatica's readiness guideline. [PRACTICE]
- Basics training of the implementation team confirmed. [PRACTICE]
- Gaps recorded with owners and due points. [PRACTICE]
Deliverables: CDGC-D05 readiness assessment (final).
Done when: the data governance lead has assigned an action to every gap. [PRACTICE]

### CDGC-P2 Set up the platform and access

#### CDGC-T06 Provision users, user groups and user roles · mandatory
Objective: Every participant has an account, the right user groups and at least one role.
Inputs: CDGC-D02; participant list; identity provider details where single sign-on is used.
Activities:
- Users (or single sign-on) and user groups for people who need the same access. [DOC]
- Predefined roles assigned where they fit: Governance Administrator, Governance Owner, Governance User. [DOC]
- Custom roles with the minimum privileges where the operating model needs them. [DOC]
- Feature privileges that later tasks need, for example Import, Export and Participate in Change Approvals. [DOC]
Deliverables: CDGC-D06 users, user groups and user roles, with a role register.
Done when: a sample user of each role opens Data Governance and Catalog. [DOC]
Product touchpoints: Add a User; Create a User Group; Create a Custom Role.

#### CDGC-T07 Design and publish metadata access control · mandatory
Objective: Access policies and stakeholder roles are published, so that each role has exactly the access it needs.
Inputs: CDGC-D02, CDGC-D06.
Activities:
- Stakeholder roles created from user roles and linked to the asset types they govern. [DOC]
- Predefined access policies assigned, or cloned into custom policies where they do not fit. [DOC]
- Permissions that later tasks rely on, such as Create, Manage Access and Read on Profiling. [DOC]
- A small first set of policies, published, enabled and tested per role. [PRACTICE]
Deliverables: CDGC-D07 access control design: stakeholder roles, access policies, asset groups and test results.
Done when: test users can do their planned tasks and see nothing outside their scope. [DOC]
Product touchpoints: Create a Stakeholder Role; Create an Access Policy.

#### CDGC-T08 Install and configure the runtime environment · conditional
Objective: A Secure Agent group, newly installed or an existing one, runs the metadata services the first wave needs and reaches every first-wave source.
Condition: source systems are in scope (CDGC-D01).
Inputs: CDGC-D03, CDGC-D04 (if available); machines and network routes to the sources.
Activities:
- Secure Agent machines placed where they can reach the sources. [SME]
- Secure Agents installed and registered in a new Secure Agent group, or an existing group reused where it reaches the sources, with its readiness verified instead of a new installation. [DOC]
- The metadata extraction service running, plus profiling where in scope. [DOC]
- A decision on separate agent groups per environment or workload. [PRACTICE]
Deliverables: CDGC-D08 runtime environment with its services running.
Done when: the group runs the required services and reaches every first-wave source. [DOC]
Product touchpoints: Install a Secure Agent; Create a Secure Agent Group.

#### CDGC-T09 Prepare source connectivity · conditional
Objective: Every first-wave source has a tested connection with suitable credentials.
Condition: source systems are in scope (CDGC-D01).
Inputs: CDGC-D03, CDGC-D08; service accounts from the source owners.
Activities:
- Service accounts with metadata read, plus data read where profiling or classification is in scope. [SME]
- Connections created in Administrator on the Secure Agent group, and tested. [DOC]
- A connection register for later connection assignment. [PRACTICE]
Deliverables: CDGC-D09 tested connections and connection register.
Done when: every first-wave connection tests successfully. [PRACTICE]
Product touchpoints: Create a Connection; Test a Connection.

#### CDGC-T10 Configure custom attributes and layouts · conditional
Objective: The asset types carry the extra properties that the operating model needs.
Condition: CDGC-D02 needs asset properties beyond the system attributes, or role-specific layouts.
Inputs: CDGC-D02, CDGC-D07.
Activities:
- The extra properties agreed, with their values and whether each is mandatory. [PRACTICE]
- Custom attributes created in Metadata Command Center before content is loaded. [DOC]
- Asset page, preview and grid layouts assigned to roles or groups. [DOC]
Deliverables: CDGC-D10 custom attributes and layouts.
Done when: the attributes appear on the asset types and in the import templates. [DOC]
Product touchpoints: Create a Custom Attribute; Customize an Asset Page Layout.

#### CDGC-T11 Enable CLAIRE generative AI services · optional
Objective: A decision on CLAIRE generative AI is recorded, and its services are enabled if the decision is to use them.
Inputs: CDGC-D02; the organization's AI usage policy.
Activities:
- The dependent features reviewed, such as generated descriptions and lineage. [DOC]
- Approval under the AI policy, including review of CLAIRE output. [PRACTICE]
- The services enabled in Administrator, which are off by default. [DOC]
Deliverables: CDGC-D11 CLAIRE decision and settings (final).
Done when: the decision is recorded and, if enabled, CLAIRE drafts a description. [DOC]
Product touchpoints: Enable CLAIRE Generative AI Services.

### CDGC-P3 Catalog the first sources
Condition: source systems are in scope (CDGC-D01).

#### CDGC-T12 Define data classifications · conditional
Objective: Classifications and sensitivity levels exist for the data that the use cases must protect or find.
Condition: CDGC-D01 includes identifying sensitive or regulated data in scanned sources.
Inputs: CDGC-D01, CDGC-D02; the data protection policy.
Activities:
- The kinds of data to classify, and their sensitivity levels. [DOC]
- Classifications and inclusion rules prepared in Metadata Command Center. [DOC]
- Curation owners and the acceptance rule for inferred classifications. [PRACTICE]
Deliverables: CDGC-D12 data classification set.
Done when: the compliance officer has approved the set. [PRACTICE]
Product touchpoints: Create a Data Element Classification; Create a Data Classification Rule.

#### CDGC-T13 Register and scan the first-wave catalog sources · mandatory
Objective: Each first-wave source is scanned as a catalog source, with its capabilities, stakeholders and schedule.
Inputs: CDGC-D03, CDGC-D08, CDGC-D09, CDGC-D12 (if available).
Activities:
- A catalog source per first-wave source, with scope filters and the agreed capabilities. [DOC]
- Stakeholders on each catalog source, propagating to its child assets. [DOC]
- A successful first job; later scans are incremental. [DOC]
- A scan schedule matched to how often each source changes. [SME]
Deliverables: CDGC-D13 configured and scanned catalog sources.
Done when: every first-wave job completed and its technical assets appear in the catalog. [DOC]
Product touchpoints: Create a Catalog Source; Run a Catalog Source Job.

#### CDGC-T14 Validate the extracted technical metadata · mandatory
Objective: The scanned technical metadata is confirmed to cover the agreed scope.
Inputs: CDGC-D03, CDGC-D13.
Activities:
- Extracted data sets and data elements compared with the scope in CDGC-D03. [PRACTICE]
- Expected object types per source type confirmed. [DOC]
- Visibility checked as a user of each role. [DOC]
- Filters corrected, and accepted gaps recorded. [PRACTICE]
Deliverables: CDGC-D14 validated technical metadata baseline.
Done when: the source owners confirm coverage or accept the gaps. [PRACTICE]
Product touchpoints: Browse the Data Catalog; View a Technical Asset.

#### CDGC-T15 Profile the first-wave sources · conditional
Objective: Profiling statistics are available for the data elements that the use cases need.
Condition: CDGC-D01 needs content statistics or data quality, and the source owners allow reading data.
Inputs: CDGC-D13.
Activities:
- Profiling parameters and filters limited to the schemas the use cases need. [DOC]
- The profiling service active in the runtime environment. [DOC]
- Profiling permissions granted to the people who manage and view profiles. [DOC]
- Profiling run after the catalog source job, with data profiles for deeper statistics. [DOC]
Deliverables: CDGC-D15 profiling configuration and first results (final).
Done when: authorized users see profiling statistics on the in-scope data elements. [DOC]
Product touchpoints: Configure Data Profiling for a Catalog Source; Create a Data Profile.

#### CDGC-T16 Establish cross-source lineage · conditional
Objective: Lineage across the first wave answers the traceability questions of the use cases.
Condition: CDGC-D01 needs lineage or impact analysis, and the first wave includes integration or BI sources.
Inputs: CDGC-D01, CDGC-D09, CDGC-D13.
Activities:
- The lineage level each source type provides, checked. [DOC]
- Connections assigned so that lineage resolves between catalog sources. [SME]
- Rule-based or CLAIRE linking of catalog sources where lineage is still incomplete. [DOC]
- Generated catalog source links curated by their stakeholders. [DOC]
Deliverables: CDGC-D16 cross-source lineage for the use case paths.
Done when: the data owner has reviewed lineage for each traceability question. [PRACTICE]
Product touchpoints: Link Catalog Sources for Lineage; Curate Catalog Source Links.

#### CDGC-T17 Discover relationships between data sets · optional
Objective: Inferred relationships are curated, so that they help impact analysis and reuse.
Inputs: CDGC-D13.
Activities:
- Relationship discovery enabled where similar or related data sets matter. [SME]
- Inferred relationships accepted or rejected. [PRACTICE]
- The reasons for the relationships kept, recorded. [PRACTICE]
Deliverables: CDGC-D17 curated inferred relationships (final).
Done when: no inferred relationship in scope is left unreviewed. [PRACTICE]
Product touchpoints: Accept or Reject an Inferred Relationship.

### CDGC-P4 Build the business glossary and ownership model

#### CDGC-T18 Design the glossary structure and naming conventions · mandatory
Objective: The glossary taxonomy, naming conventions and content standard are agreed.
Inputs: CDGC-D01, CDGC-D02; existing glossaries, data dictionaries and KPI catalogs.
Activities:
- A domain and subdomain taxonomy aligned with business functions and owners. [PRACTICE]
- A rule for hierarchy versus typed relationships between terms. [SME]
- Naming conventions: business-friendly, searchable, no duplicates. [PRACTICE]
- A content standard per asset type, and an intake process for new term requests. [PRACTICE]
Deliverables: CDGC-D18 glossary design.
Done when: the data governance lead and the domain owners have approved it. [PRACTICE]

#### CDGC-T19 Create domains and subdomains with their stakeholders · mandatory
Objective: The domain hierarchy of the first use cases exists, and each node has owners and stewards.
Inputs: CDGC-D07, CDGC-D18.
Activities:
- Domains and subdomains created according to CDGC-D18. [DOC]
- Stakeholders assigned with their stakeholder roles, which needs Manage Access. [DOC]
- Stakeholder propagation decided per domain. [DOC]
- Asset groups assigned where the access design uses them. [DOC]
Deliverables: CDGC-D19 domain hierarchy with stakeholders.
Done when: every first-wave domain and subdomain has an owner and a steward. [PRACTICE]
Product touchpoints: Create a Business Domain; Create a Subdomain; Assign Stakeholders to an Asset.

#### CDGC-T20 Define business terms and metrics for the first use cases · mandatory
Objective: Business terms and metrics that answer the business questions of the use cases are published.
Inputs: CDGC-D01, CDGC-D18, CDGC-D19.
Activities:
- A term and metric list derived from the business questions and reports. [PRACTICE]
- Terms and metrics written to the content standard under the right subdomain. [DOC]
- Related terms and metrics linked where it helps understanding. [DOC]
- Terms reviewed and published under the lifecycle conventions. [DOC]
Deliverables: CDGC-D20 published business terms and metrics with stakeholders.
Done when: every business question maps to a published, findable term or metric. [PRACTICE]
Product touchpoints: Create a Business Term; Create a Metric; Find a Business Term with filters.

#### CDGC-T21 Bulk load existing glossary content · conditional
Objective: Existing approved glossary content is loaded into the hierarchy in a controlled import.
Condition: approved glossary content exists outside the product.
Inputs: CDGC-D18, CDGC-D19, CDGC-D10 (if available); existing glossary files.
Activities:
- Import and export privileges granted. [DOC]
- Content mapped to the latest predefined template, with parents, stakeholders and relationships. [DOC]
- The lifecycle of imported assets and ticket submission decided. [SME]
- Imports in batches, with the job summary checked and rejected rows fixed. [DOC]
Deliverables: CDGC-D21 imported glossary content with reconciliation (final).
Done when: the imported counts reconcile and the stewards have spot-checked the result. [PRACTICE]
Product touchpoints: Bulk Import Business Terms; Download an Import Template.

#### CDGC-T22 Document policies and regulations · conditional
Objective: The policies and regulations that govern the in-scope data are recorded and linked to what they regulate.
Condition: CDGC-D01 has a regulatory or policy compliance objective.
Inputs: CDGC-D01, CDGC-D19; policy and regulation texts.
Activities:
- Regulations with their key clauses. [DOC]
- Policies with their type and effective date. [DOC]
- Policies related to the terms, domains, data sets or systems they regulate. [DOC]
- A policy owner assigned as stakeholder. [PRACTICE]
Deliverables: CDGC-D22 policies and regulations, linked.
Done when: the compliance officer can trace each objective from regulation to governed assets. [PRACTICE]
Product touchpoints: Create a Regulation; Create a Policy.

#### CDGC-T23 Model the organizational context · optional
Objective: Business context assets show who uses the data, where, and in which processes.
Inputs: CDGC-D18, CDGC-D19.
Activities:
- Optional: business areas as a hierarchy. [DOC]
- Legal entities and geographies. [DOC]
- Key processes as process maps, and the projects that change governed data. [DOC]
- Context assets related to domains, terms, policies and data sets. [DOC]
Deliverables: CDGC-D23 organizational context assets (final).
Done when: the context assets named in CDGC-D18 exist and are related. [PRACTICE]
Product touchpoints: Create a Business Area hierarchy; Create a Legal Entity; Create a Geography; Create a Process Map.

### CDGC-P5 Connect and validate

#### CDGC-T24 Represent source systems and data sets in business terms · conditional
Objective: Systems and Data Sets give the scanned sources and tables a business layer.
Condition: source systems are in scope (CDGC-D01).
Inputs: CDGC-D14, CDGC-D19.
Activities:
- A System created from each first-wave catalog source. [DOC]
- Data Sets created from the technical data sets the use cases rely on. [DOC]
- Strategic source systems marked for key terms. [DOC]
- Stakeholders on every System and Data Set. [DOC]
Deliverables: CDGC-D24 Systems and Data Sets linked to catalog sources.
Done when: every first-wave source has a System and every use-case table a Data Set. [PRACTICE]
Product touchpoints: Create a System; Create a Data Set.

#### CDGC-T25 Link business terms to technical assets · conditional
Objective: The published terms are linked to the data elements that hold their data, and the links are curated.
Condition: source systems are in scope (CDGC-D01).
Inputs: CDGC-D13, CDGC-D14, CDGC-D20.
Activities:
- Glossary association run after the terms are published, with an auto-acceptance threshold. [DOC]
- CLAIRE recommendations accepted or declined, on asset pages or in the Curation Center. [DOC]
- Manual associations where no recommendation appears, in bulk for volume. [DOC]
- A decision on lineage-based propagation of associations. [SME]
Deliverables: CDGC-D25 curated term-to-data-element associations.
Done when: every critical term is linked and no recommendation in scope is pending. [PRACTICE]
Product touchpoints: Accept CLAIRE Glossary Recommendations; Associate a Business Term with a Data Element.

#### CDGC-T26 Curate data classifications · conditional
Objective: The classifications and sensitivity of the in-scope data elements are reviewed.
Condition: CDGC-T12 applies.
Inputs: CDGC-D12, CDGC-D14.
Activities:
- Inferred classifications reviewed. [DOC]
- Wrong inferences declined and missing classifications added. [DOC]
- Propagated recommendations reviewed where propagation is on. [DOC]
- Sensitivity checked against the data protection policy. [PRACTICE]
Deliverables: CDGC-D26 curated classifications and sensitivity.
Done when: the compliance officer has signed off a sample check. [PRACTICE]
Product touchpoints: Curate Data Classifications of a Data Element.

#### CDGC-T27 Bring data quality scores into the catalog · conditional
Objective: Data quality scores are shown on the critical terms and their data elements.
Condition: CDGC-D01 includes data quality, and an integrated data quality application holds the rule specifications.
Inputs: CDGC-D20, CDGC-D25; rule specifications in the data quality application.
Activities:
- The Data Quality capability enabled for the catalog sources. [DOC]
- Rule templates on glossary assets, with dimension, criticality, target, threshold and frequency. [DOC]
- Automation decided per template, knowing that it cannot be switched off later. [DOC]
- Rule occurrences published, since scores are calculated only when Published. [DOC]
Deliverables: CDGC-D27 rule templates, rule occurrences and first scores.
Done when: scores show against target and threshold on the critical terms. [DOC]
Product touchpoints: Create a Data Quality Rule Template; View Data Quality Scores of a Business Term.

#### CDGC-T28 Validate the end-to-end use cases · mandatory
Objective: The accepting owners confirm that each first use case works in the catalog.
Inputs: CDGC-D01, CDGC-D20, CDGC-D24 (if available), CDGC-D25 (if available), CDGC-D16 (if available), CDGC-D22 (if available), CDGC-D26 (if available), CDGC-D27 (if available).
Activities:
- Each business question walked through with its owner, from term to data as far as in scope. [PRACTICE]
- Access confirmed by testing as users of each role. [PRACTICE]
- Gaps fixed, or moved to the next wave with the owner's agreement. [PRACTICE]
Deliverables: CDGC-D28 use case acceptance record.
Done when: each accepting owner has signed off, or recorded conditions. [PRACTICE]
Product touchpoints: Find a Business Term with filters; View the Lineage of a Data Element.

### CDGC-P6 Operationalize stewardship

#### CDGC-T29 Configure approval workflows · conditional
Objective: Live workflows route the creation and change of governed assets to their stakeholders.
Condition: CDGC-D02 requires approval before assets of a given type are published or changed.
Inputs: CDGC-D02, CDGC-D07, CDGC-D19.
Activities:
- A workflow design per governed asset type: steps, stakeholder roles and conditions. [SME]
- Workflows and workflow events configured in Metadata Command Center. [DOC]
- Stakeholder user roles added to the workflows, with the minimum privileges for tickets. [DOC]
- Create, change, reject and lifecycle changes tested. [PRACTICE]
Deliverables: CDGC-D29 configured and tested approval workflows.
Done when: a test change per governed type reached Published, and a rejection behaved as designed. [DOC]
Product touchpoints: Create a Workflow; Approve a Workflow Ticket.

#### CDGC-T30 Run the stewardship routines · mandatory
Objective: A stewardship routine runs, with owners for requests, tickets, reviews and feedback.
Inputs: CDGC-D02, CDGC-D20, CDGC-D29 (if available).
Activities:
- An intake and change routine for glossary content, using tickets where workflows exist. [PRACTICE]
- Ownership of the Workflow Inbox and Ticket Manager queues, and of task reassignment. [DOC]
- A periodic review of governed assets. [SME]
- Comments, ratings and the History tab used for feedback and audit. [DOC]
Deliverables: CDGC-D30 stewardship operating routine (final).
Done when: one full cycle has run with no request left unowned. [SME]
Product touchpoints: Work a Ticket in the Workflow Inbox; Comment on an Asset.

#### CDGC-T31 Operate the catalog · conditional
Objective: A catalog operations routine keeps the metadata current and the jobs healthy.
Condition: source systems are in scope (CDGC-D01).
Inputs: CDGC-D07, CDGC-D13.
Activities:
- Catalog source jobs, and import and export jobs, monitored, with failures handled. [DOC]
- Change control for catalog sources, because delete and purge lose enrichment. [DOC]
- Secure Agents and their services maintained. [DOC]
- Regular access reviews. [PRACTICE]
Deliverables: CDGC-D31 catalog operations runbook (final).
Done when: the runbook has an owner and one cycle has run. [PRACTICE]
Product touchpoints: Monitor Catalog Source Jobs; Monitor an Import Job.

#### CDGC-T32 Curate assets in bulk · optional
Objective: Large-scale enrichment runs efficiently through export, editing and re-import.
Inputs: CDGC-D25.
Activities:
- Search results exported and enriched in the file. [DOC]
- The file re-imported, and the job summary checked. [DOC]
- The Curation Center used to work recommendations by status, type and source. [DOC]
Deliverables: CDGC-D32 bulk curation results (final).
Done when: the re-import completed without unresolved errors. [PRACTICE]
Product touchpoints: Export Assets from Search; Re-import Exported Assets.

### CDGC-P7 Adopt, measure and expand

#### CDGC-T33 Enable and onboard users · mandatory
Objective: The target users can find and understand governed data for their tasks.
Inputs: CDGC-D01, CDGC-D06, CDGC-D28.
Activities:
- Role-based enablement for business users, stewards and administrators. [PRACTICE]
- Shared dashboards and saved searches for the use cases. [DOC]
- Users onboarded in groups through user groups and roles. [DOC]
- Optional: the QuickLook browser extension for users who work in BI tools. [SME]
Deliverables: CDGC-D33 enabled user community.
Done when: the target groups are onboarded and their members have signed in. [PRACTICE]
Product touchpoints: Create a Dashboard; Save and Share a Search.

#### CDGC-T34 Measure adoption and value · mandatory
Objective: A scorecard measures the implementation against the success criteria of CDGC-D01.
Inputs: CDGC-D01, CDGC-D33.
Activities:
- Usage analytics activated early, since data is collected only from activation. [DOC]
- View Usage Metrics granted to the people who report. [DOC]
- Adoption, asset growth, enrichment and tickets tracked. [PRACTICE]
- Business impact assessed against each success criterion. [PRACTICE]
Deliverables: CDGC-D34 adoption and value scorecard.
Done when: the sponsor has reviewed the scorecard against every success criterion. [SME]
Product touchpoints: Enable Usage Analytics; View the User Adoption Dashboard.

#### CDGC-T35 Publish governed assets to Data Marketplace · retired
Retired in 0.5: Data Marketplace is a separate implementation with its own configuration, operating model and adoption journey (METHODOLOGY-15). Its deliverable retires with it; neither id is reused.
Deliverables: CDGC-D35 published data collections (retired).

#### CDGC-T36 Plan the next wave · conditional
Objective: The next use cases, sources and domains are planned and approved.
Condition: the program continues beyond the first wave.
Inputs: CDGC-D03 (if available), CDGC-D28, CDGC-D34.
Activities:
- Lessons, open gaps and the scorecard reviewed with the sponsor. [PRACTICE]
- Next use cases, sources and domains selected, growing incrementally. [PRACTICE]
- Operating model, access design and workflows updated where the first wave showed gaps. [PRACTICE]
Deliverables: CDGC-D36 next-wave plan (final).
Done when: the sponsor has approved the plan. [PRACTICE]

## 5. Adaptation
Beyond the general rules:
- A playbook may run CDGC-P3 and CDGC-P4 in parallel.
- In a glossary-only scope, CDGC-P3 and the source-related conditional tasks are left out.
- A playbook may activate usage analytics (CDGC-T34) as early as CDGC-P2.
- Data Access Management and AI governance need their own methodology.

## 6. Open questions for SME review
- **Q1 (CDGC-T02)** What forum and responsibility matrix suit a small first wave versus a full program?
- **Q2 (CDGC-T04)** When does a first wave need separate organizations rather than a change practice inside one organization? Which artifacts can be promoted between organizations?
- **Q3 (CDGC-T08)** Is a Secure Agent needed for every catalog source type, or only for on-premises sources? This sets CDGC-T08's condition.
- **Q4 (CDGC-T09)** Do all catalog source types use Administrator connections? Which read permissions do you request?
- **Q5 (CDGC-T13)** Recommended scan schedules and first-scan limits per source type?
- **Q6 (CDGC-T16)** Is connection assignment needed for all cross-source lineage, or only some source types?
- **Q7 (CDGC-T17)** Is relationship discovery worth it in a first wave, and where?
- **Q8 (CDGC-T18)** Your rule for term hierarchy versus typed relationships?
- **Q9 (CDGC-T21)** Import approved content as Published without tickets, or through workflows? Workflows before the initial load?
- **Q10 (CDGC-T25)** Lineage-based propagation in a first wave? Starting auto-acceptance threshold?
- **Q11 (CDGC-T29)** Which asset types go under workflow first, with how many steps?
- **Q12 (CDGC-T30)** Is a stewardship routine mandatory even for a pilot that may not continue? Periodic review interval per asset type?
- **Q13 (CDGC-T33)** Is the QuickLook browser extension part of standard enablement?
- **Q14 (CDGC-T34)** Is measuring adoption mandatory in every scope, or optional for a pilot?
- **Q15 (scope)** Is catalog-only (no glossary) a variant of this journey? If yes, CDGC-T18 to T20 become conditional.
- **Q16 (order)** The Success Portal sets glossary, workflows and owners before scanning; here they run in parallel or later. Right?
- **Q17 (structure)** Should profiling and data quality be a phase of their own?
- **Q18 (CDGC-T27, scope check)** Bringing data quality scores into the catalog uses the term links of CDGC-T25, which applies only when source systems are in scope. Does a data quality scope always imply source systems in scope? If not, is CDGC-D25 an "(if available)" input of CDGC-T27, or does the task need another source of links?
- **Q19 (withdrawn in 0.5)** CDGC-T35 was retired, so the question about its inputs no longer applies.

## 7. Change log
- 0.5 CDGC-T35 (Data Marketplace) retired with CDGC-D35: Data Marketplace is a separate implementation (owner decision, P4 final refinement round, 2026-12-19); Data Marketplace left the products and the licence activity of CDGC-T04, and the scope section gained a scope assessment (METHODOLOGY-15). Every objective is now a complete sentence, which a playbook can show on its own. CDGC-T08 may reuse an existing Secure Agent group. Removing a task is a major change (METHODOLOGY-4); the file stays draft (never in review) and the version moves within 0.x. Q19 withdrawn. No other id changed
- 0.4 CDGC-T04 changed from a conditional organization and environment strategy into a mandatory readiness task: one designated organization by default, with access, licences, services and a safe change practice confirmed; separate organizations became an optional activity (owner decision, P4 correction round, 2026-12-19). A mandatory task changed, which METHODOLOGY-4 counts as a major change; the file stays draft (it was never in review) and the version moves within 0.x. The condition "the change policy requires testing outside production, or sandbox, additional or sub-organizations are licensed" is gone; plans pinned to 0.3 must drop it. Q2 reworded and still open; no other task, input or deliverable id changed
- 0.3 installed in the Product Experience Builder installation (METHODOLOGY-1); optional tasks are optional to execute and always included (METHODOLOGY-8); two activities marked optional (METHODOLOGY-14); no requirement added, no SME question resolved; SME questions added for the dependencies the scope check reports as warnings (the warnings stay until SMEs answer)
- 0.2 simplified to standard 0.2; research moved to informatica-cdgc.research.md
- 0.1 draft, created by AI from official documentation, awaiting SME review
