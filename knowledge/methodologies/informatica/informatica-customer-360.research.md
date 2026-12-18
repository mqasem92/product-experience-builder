# MDM Customer 360: research notes

This file supports `informatica-customer-360.md` (version 0.3). It is not approved and has no status (METHODOLOGY-1).

It holds:
- the citations behind each `[DOC]` marker;
- product facts and technical notes for playbook authors;
- the conflicts and gaps found in the sources;
- the reasons for the classifications.

Research was done on 2026-12-17 for version 0.1 and carried over unchanged.

## Sources

**Knowledge Base:** `informatica`, version 3.

| Short name | File | Release |
|---|---|---|
| C360 SaaS | C360_October2026_Customer360SaaS_en.pdf | October 2026 |
| MDM SaaS | MDE_July2026_Multidomain(MDM)SaaS_en.pdf | July 2026 (shared MDM SaaS behaviour; cited where the Customer 360 guide has no equivalent passage) |
| Ref 360 | Ref360_October2026_Reference360_en.pdf | October 2026 |
| User Admin | IICS_October2026_UserAdministration_en.pdf | October 2026 |
| Org Admin | IICS_October2026_OrganizationAdministration_en.pdf | October 2026 |
| CDI Connections | CDI_October2026_Connections_en.pdf | October 2026 |
| CDI Asset Mgmt | CDI_October2026_AssetManagement_en.pdf | October 2026 |
| SI Streaming | SI_October2026_StreamingIngestionAndReplication_en.pdf | October 2026 |
| IDMC Glossary | IDMC_October2026_(IDMC)GlossaryOfTerms_en.pdf | October 2026 |

**Official web sources** (retrieved 2026-12-17). The Business 360 Console help is not in the Knowledge Base.

| Key | Source |
|---|---|
| W1 | Business 360 Console help, "Configuring match and merge": https://onlinehelp.informatica.com/IICS/prod/b360/en/ff-b360-configure-match/Configuring_match_and_merge.html |
| W2 | Business 360 Console help, "Rules and guidelines for survivorship": https://onlinehelp.informatica.com/IICS/prod/b360/en/gg-b360-configure-survivorship/Rules_and_guidelines_for_survivorship.html |
| W3 | Business 360 Console help, "Welcome" (configuration areas): https://onlinehelp.informatica.com/IICS/prod/b360/en/bb-b360-introduction/Welcome.html |
| W4 | Business 360 Console help, "Prerequisites for migrating assets": https://onlinehelp.informatica.com/IICS/dev/b360/en/js-b360-migrate-assets/Prerequisites_for_migrating_assets.html (development help path; no production path was found) |
| W5 | Informatica Tech Tuesdays, "Customer 360 Best Implementation Practices", 2023-08-29, Informatica Professional Services: https://www.informatica.com/content/dam/informatica-cxp/techtuesdays-slides-pdf/Customer 360 Best Implementation Practices.pdf. Vendor practice guidance, older than the guides. |
| W6 | Informatica Tech Tuesdays, "MDM SaaS Onboarding: Essential Steps for a Seamless Implementation", 2025-01-07, Customer Success Architects: https://success.informatica.com/content/dam/informatica-cxp/techtuesdays-slides-pdf/MDM%20SaaS%20Onboarding%20-%20Essential%20Steps%20for%20a%20Seamless%20Implementation.pdf. Vendor practice guidance. |
| W7 | Business 360 Console help, "Guidelines for migrating assets": https://onlinehelp.informatica.com/IICS/prod/b360/en/js-b360-migrate-assets/Guidelines_for_migrating_assets.html |
| W8 | Business 360 Console help, "Defining publish business events jobs": https://onlinehelp.informatica.com/IICS/prod/b360/en/hh-b360-define-jobs/Defining_publish_business_events_jobs.html |
| W9 | Business 360 Console help, "Publishing business events in real time": https://onlinehelp.informatica.com/IICS/prod/b360/en/ii-mdmconfig-define-business-events/Publishing_business_events_in_real_time.html |

Two further Informatica pages were tried and returned 404, so they are not used: the "MDM SaaS Match and Merge Best Practices" deck and the Success Portal "mdm match tuning" page.

## Changes from 0.1 to 0.2

**Splits (new ids)**
- **C360-T39 Configure contact data verification**, split from C360-T17. Verification depends on a licence and on scope, while validation and standardization rules apply in every scope. In 0.1 one mandatory task held a licence-dependent activity.
- **C360-T40 Publish business events in real time**, split from C360-T27. Real-time publishing needs other services and a different runtime: Data Ingestion and Replication streaming tasks and a Secure Agent (W9). Batch publishing uses egress or publish business events jobs (W8). Each has its own condition.

**Merges:** none. Each task still produces a distinct deliverable that a later task consumes.

**Retitled, with the same intent widened to every scope**
- C360-T10, from "Set up the organizations for each environment" to "Set up separate environment organizations".
- C360-T14, from "Extend the delivered business entity model" to "Fit the business entity model to the scope". A scope that needs no extension still confirms the fit and publishes.
- C360-T21, "Configure and verify survivorship".
- C360-T22, from "Build the batch ingress" to "Build the load for each source". File import counts as a load.

**Classification changes (METHODOLOGY-8)**

| Task | 0.1 | 0.2 | Reason |
|---|---|---|---|
| C360-T10 Separate environment organizations | mandatory | optional | Separate organizations are a recommended practice (Org Admin p.22 recommends separate development, test and production organizations). The product requirement is a single licensed organization (C360 SaaS p.11), which is covered in C360-T12. Asked as SME question 5. |
| C360-T11 Secure Agent runtime and connections | mandatory | conditional | A Secure Agent is required by the Business 360 FEP connection (CDI Connections p.180) and by real-time publishing (W9). It is also required when a source is on-premises. File import in the application (C360 SaaS p.172, p.189) needs no Secure Agent, so a single file-fed source can go without one. |
| C360-T30 Test at production volume | mandatory | conditional | Possible only with a non-production organization. In a single organization, volume is proven by the production load in C360-T33. Asked as SME question 13. |
| C360-T32 Promote the configuration to production | mandatory | conditional | Migration exists only when more than one organization is used (W4, W7). |
| C360-T34 Switch on live integrations | mandatory | conditional | A scope with a one-off load and Customer 360 as the system of entry has no feeds or consumers to switch on. |

**Kept mandatory after review**
- **C360-T05 Profile each in-scope source.** This is a practice (W5, W6), but the mandatory identity, trust and data quality tasks rely on its evidence in every scope. Asked as SME question 4 rather than decided by assumption.
- **C360-T25 Configure business events and approval workflows** stays conditional. Whether approval is active after setup is unverified, so it stays an [SME] item (question 10).

**Exit criteria and inputs**
- Every non-mandatory deliverable in a phase's exit criteria is marked "(if produced)".
- Every input from a weaker producer is marked "(if available)".

**Checked scopes**
1. A single file-fed source, Person only. Skips C360-T10, T11, T13, T15 (if codes match), T18, T24, T25 (if no approval), T26, T27, T29, T30, T32, T34 (if no feed), T38, T39 and T40. Every remaining mandatory task still has its inputs. The match model is still published before the first load (C360-T20 feeds C360-T22).
2. Multiple sources. C360-T22 and C360-T23 iterate per source, and C360-T08 ranking applies.
3. Hierarchies and real-time consumers. C360-T18 and C360-T40 apply, and C360-T11 then applies because real-time publishing is in its condition. C360-T40 takes C360-D11 as a required input, which is safe because its condition implies C360-T11's.

## Research by task

### Scope and principles
- **Customer 360 licence:** "To use Customer 360 SaaS, your organization must have the appropriate license." [C360 SaaS p.11]
- **Configuration in Business 360 Console:**
  - The Designer role creates MDM SaaS assets, defines the data model and source systems, defines and monitors ingress and egress jobs, and configures data quality, match and merge, survivorship, business events and global settings [User Admin p.54].
  - Configuration areas: data model, data quality, match and merge, survivorship, business events, hierarchy models, jobs and custom pages [W3].
- **Principle 3:** configure and publish the match model after the data model and before the ingress job for the initial load runs. If it is published afterwards, data already in the data store isn't matched [W1].
- **Principle 7, preview features not supported in production:**
  - saving drafts (October 2026) [MDM SaaS p.19-20];
  - the task inbox and ticket manager (April 2026) [C360 SaaS p.228];
  - localized picklist search (October 2026) [C360 SaaS p.74].
- **Principles 2, 4 and 8:**
  - profiling for sparsity, valid values and cardinality, and tuning through multiple iterations [W5];
  - governance councils, profiling of data quality, and data stewards defining acceptable values [W6].
- **Principle 6:** create assets in development and migrate them to higher environments, using export and import to keep internal IDs consistent [Ref 360 p.98; W4].

### C360-T02
- Customer 360 delivers the predefined Person and Organization business entities [C360 SaaS p.12].
- Relationships connect records; hierarchies depend on configured hierarchy models [C360 SaaS p.12-13, p.204].

### C360-T03
- Extensions are packages of pre-configured assets installed on request, for example the Salesforce extension, which syncs in batches or real time [C360 SaaS p.13].
- The hosting note follows from the Secure Agent rules under C360-T11.
- W5 lists volume inputs used in design: initial load, daily change rate and records matched against.

### C360-T04
System-defined Customer 360 roles [User Admin p.55]:
- **Customer 360 Analyst:** changes trigger a review that a Customer 360 Manager must approve.
- **Customer 360 Manager:** approves and rejects; edits without approval.
- **Customer 360 Data Steward:** any task, including edits without approval and running jobs.
- **MDM Business User:** view only.

### C360-T05
- Practice sources: W5 ("Profile data sources for sparsity, valid values, and cardinality", "cleanse noise words") and W6 ("Profile Data Quality"; a CDI consultant "Performs Data Profiling on source data" and presents it).
- Large clusters form when many records share values, such as 5,000 employees with the same organization phone and address [C360 SaaS p.129-130].
- The Knowledge Base has no Cloud Data Quality or Data Profiling guide for MDM sources. The profiling tool is SME question 3.

### C360-T06
- The data dictionary for Person and Organization: fields, field groups, lookups and reference data [C360 SaaS p.17-42].
- Source Primary Key is a required system field [C360 SaaS p.188].
- **Searchable, facetable and reportable fields:**
  - search and filter rely on searchable and facetable fields;
  - reports use only fields configured as reportable [MDM SaaS p.121, p.239-240];
  - exported search results contain only searchable and filter fields [C360 SaaS p.71].

### C360-T07
- Merge strategy per rule (manual or automated) and thresholds per strategy [C360 SaaS p.118-119].
- **Population:**
  - a match model has a default population that a load can override;
  - the Population Name field improves match accuracy for regional name and address conventions [C360 SaaS p.188, p.197].
- W5 has an example ruleset: name fuzzy plus an exact identifier, email, phone or address, with conservative thresholds.

### C360-T08
From W2 unless noted:
- Survivorship configuration includes source system ranking and survivorship rules.
- "To ensure that changes you make from the user interface survive, assign Informatica Customer 360 the highest source rank." Otherwise UI deletions may not persist.
- Block survivorship takes precedence over its fields and nested field groups.
- Deduplication criteria for field groups apply before survivorship and ranking.
- For relationship attributes, the most recently updated value survives.
- Survivorship rules take precedence over data quality rules that downgrade trust.
- Invalid data, such as an empty picklist or a wrong data type, lowers the trust score [C360 SaaS p.165].

### C360-T09
- Lookup fields and their reference data are listed in the data dictionary, for example DocumentType, Country, PhoneType and CompanyType [C360 SaaS p.21-42].
- Practice: "Finalize the Lookup Code values" [W6]; "Code Value translation - Reference 360 code lists, cross-walks" [W5].

### C360-T10
- Sandbox and additional production organizations share no assets, connections, runtime environments or users, but assets can be exported and imported between them [Org Admin p.27-28].
- Practice: separate parent organizations for development, test and production, ideally on different PODs [Org Admin p.22].
- Environment type is set per organization, with no functional difference between types [Org Admin p.20].
- Migration across PODs waits until both are on the same build [W4].

### C360-T11
- The Business 360 FEP connection must use a Secure Agent: "Ensure that you don't select a Hosted Agent or serverless runtime environment" [CDI Connections p.180].
- The Business 360 Events connection allows a Secure Agent, Hosted Agent or serverless runtime [CDI Connections p.179]. Real-time publishing through a streaming task still requires a Secure Agent [W9].
- W6 says existing customers must migrate ingress and egress batch jobs to FEP, so ingress jobs run through FEP and need a Secure Agent.
- Practice in W6:
  - Secure Agent groups for high availability and load balancing;
  - sizing guidance (16-32 GB RAM, 250 GB disk);
  - proxy JVM options;
  - IP allow-listing per POD.
- **Conflict, SME question 6:** W6 says "For each org, we need to have separate Secure agent server. It cannot be shared." Org Admin p.12-13 says a parent organization can share runtime environments with sub-organizations.

### C360-T12
- Business 360 Console roles [User Admin p.54]:
  - full access needs Admin, Designer and MDM Designer;
  - MDM Designer exports and imports assets when the user also has Designer;
  - Job Executor runs ingress and egress jobs.
- Setup prerequisites and practice are from W6 (2025), so they may have changed (SME question 7):
  - org upgraded to the latest release;
  - Business 360 processes in Application Integration published;
  - "Yes, Set Up Application";
  - avoid the predefined projects Business360, Reference360 and Customer360 for custom assets.
- The predefined Person and Organization business entities appear after setup [C360 SaaS p.12].

### C360-T13
- Extensions are installed on request. They synchronize third-party sources in batches or real time, consolidate, validate and enrich records, manage relationships, and generate reports [C360 SaaS p.13].

### C360-T14
- Predefined models can be customized, or new ones defined [W3].
- Field descriptions help CLAIRE Copilot interpret prompts [MDM SaaS p.239-240].
- Searchable, facetable and reportable properties: see C360-T06.

### C360-T15
- Before code lists or crosswalks are created, assign the predefined roles: Business Steward for code lists and crosswalks, Planner for hierarchies. Otherwise the workflow is incomplete and actions are blocked [Ref 360 p.81].
- Configuration process [Ref 360 p.96-97]:
  1. create reference data sets and code lists;
  2. model attributes and rules, and configure the approval workflow;
  3. onboard code values;
  4. create crosswalks and value mappings;
  5. build hierarchies;
  6. export;
  7. monitor.
- Practices: business-friendly unique names, data sets organized by domain, unique code values [Ref 360 p.97].
- A code list used in a picklist field of a business application can't be deleted [Ref 360 p.109].
- Updated or localized picklist values show in search only after records are updated or reindexed [C360 SaaS p.74].
- Migrate reference data with the import and export APIs to keep internal IDs; matching uses internal ID, then alias, then name [Ref 360 p.98-99].

### C360-T16
- Source system definition is a Designer task [User Admin p.54].
- Predefined source systems [C360 SaaS p.189-190]:
  - Default, used by other business applications;
  - Informatica Customer 360, used for records created in Customer 360;
  - file imports land in Default unless changed, and their records can't then be saved in Default.
- Source Last Updated Date: older dates are rejected unless Force Record Update is used [C360 SaaS p.188-190].

### C360-T17
- **Error remediation, per business entity:**
  - records carry a Valid or Validation Error status;
  - with it enabled, records with errors can still be submitted;
  - with it disabled, they can't [C360 SaaS p.44-45, p.81-82].
- Fields that have data quality rule associations must be mapped for their values to be validated on import [MDM SaaS p.161-162].
- Rule association statuses: Success, Validation Error, Exception, Not Run, Recommendation Made, Outdated [C360 SaaS p.85-86].
- Practice: rules for lengths, allowed values, noise words, capitalization, date ranges and advanced CDQ rules [W5].

### C360-T39
- The Email, Phone and Address field groups carry Validation Status, Validation Message and Enriched Indicator. Enriched Indicator shows whether the address verification service verified the entry [C360 SaaS p.23-24, p.35-36, p.39-40].
- W5 shows address validation through DaaS and CDQ rules in the ingress pattern.
- **Gap:** how verification is configured is in the Business 360 Console help and was not retrieved. The licence dependency is stated as a condition, not as a [DOC] fact.

### C360-T18
- Relationship records link records in the same or different business entities [MDM SaaS p.192-194].
- Hierarchy models are configured by the administrator; users can create only the relationships they allow [C360 SaaS p.13, p.205-206].
- A hierarchy import needs the hierarchy key, root, parent and child source keys, all from one source system [C360 SaaS p.177-178].
- When a process hierarchy job runs for a hierarchy, other jobs on the same hierarchy queue [C360 SaaS p.256].

### C360-T19
- Customer 360 roles [User Admin p.55].
- Business 360 Process Executor is required for users with custom roles [User Admin p.54].
- **Data access rules:**
  - names must be unique across organizations;
  - migration overwrites rules with the same name;
  - configure all rules in the source organization first [W7].
- SAML role and group mapping, with auto-provisioning defaults, applies across IDMC. It is documented in Ref 360 p.94-95 (cited only as practice).

### C360-T20
From W1 unless noted:
- Use the predefined match model or a custom one; the predefined model can't be edited, but it can be copied.
- Publish before the initial load ingress (hard rule).
- Recommended: at least one exact match rule.
- Directed AI rules (rank-based and threshold-based, exact or fuzzy) and Adaptive AI models [C360 SaaS p.114-119].
- Practice from W5:
  - exact rules before fuzzy, high hits first;
  - exact field segmentation acts as a filter;
  - match partitions by country;
  - separate rulesets for daily, weekend and real-time runs.

### C360-T21
- Trust and survivorship rules: see C360-T08 [W2].
- Survivorship details on the Source Records page show the trust score and survivorship criteria [C360 SaaS p.165, p.168-169].
- An override sets the highest trust score, which doesn't decay, until the override is removed [C360 SaaS p.165-166].

### C360-T22
- Ingress is "the process that imports data from source systems into the Business 360 data store" [IDMC Glossary p.22-23].
- File import: import all data, match and import selected data, or match and export [C360 SaaS p.172].
- **System fields:**
  - Source Primary Key (required);
  - Population Name;
  - NotReadyForMatch (True excludes the record from matching) [C360 SaaS p.188];
  - records can be enabled or disabled for matching [C360 SaaS p.95].
- Rejected records are kept for seven days; up to 10,000 skipped records can be seen in the session log [C360 SaaS p.254-255].
- **Queuing:**
  - load step above 1,000 records, transform above 100,000, index for search above 10,000, generate match keys above 5,000;
  - ingress and egress jobs queue at 25 concurrent per POD or 5 per organization [MDM SaaS p.226; C360 SaaS p.256].
- W5 describes the patterns: Data Integration mappings with DQ rules into FEP, a Kafka micro-batch, and chunking initial loads through Application Integration.

### C360-T23
- **Match Analysis and Explainability dashboard:**
  - tabs: Overview, Outcome, Source Systems, Match Model, Large Clusters, Match Keys Hotspot;
  - "fine-tune the match model and gain trust in the quality of the match results" [C360 SaaS p.96-100, p.114-133].
- Large clusters: "fine-tune the match model configuration to prevent their formation because unmerging these source records is an expensive process" [C360 SaaS p.129-130].
- Match key hotspots point to overmatching; fine-tune the candidate selection criteria [C360 SaaS p.127-129].
- **Unmerge:**
  - by default, unmerged records don't merge back automatically;
  - they can merge back in specific cases (edits that create patch records, merges with other records, manual merges) [C360 SaaS p.168].
- Bulk edit fails for master records with more than 1,000 contributing source records [C360 SaaS p.256-257].
- The match report was limited to 100,000 pairs, with larger extracts through support [W5, 2023; may be outdated].

### C360-T24
- Extensions synchronize in batches or real time [C360 SaaS p.13].
- W5 shows a near real-time pattern: an Application Integration lookup by business ID or exact match, then routing to a micro-batch ingress.
- **Gap:** the MDM SaaS REST API reference was found in neither the Knowledge Base nor the web searches (SME question 9).

### C360-T25
- Business events trigger workflows; you configure the events, roles and actions, the workflow, approvers and default task properties [W3].
- Multi-step workflows such as MDM Two Step Approval and MDM Four Step Approval repeat enrichment and validation at each step [C360 SaaS p.241].
- Users can't approve their own changes [C360 SaaS p.241-242]. Tasks expire 365 days after creation, and approvers can send tasks back [C360 SaaS p.232-233].
- Native workflows that aren't published can't be exported. The authorization asset migrates before business event assets [W7].
- **Open, SME question 10:** the Analyst role implies Manager approval [User Admin p.55], but whether a workflow is active by default after setup is not documented in the sources used.

### C360-T26
- Custom pages with tabs, panels and sections are assigned to applications [W3].
- Dashboards can be shared [C360 SaaS p.96].
- The predefined Match Analysis and Explainability and Usage Statistics dashboards are made available through the administrator [C360 SaaS p.96-97].

### C360-T27
- An egress job exports records from the Business 360 data store to external targets; its metrics appear on the Usage Statistics dashboard [C360 SaaS p.140].
- A publish business events job runs the Data Integration taskflow you create, through a publish process that is an Application Integration asset. It publishes create, update and delete events to targets that Cloud Data Integration supports [W8].
- Merges and unmerges change business IDs, as an unmerge event shows [C360 SaaS p.92-93].

### C360-T40
- Real-time publishing [W9]:
  1. a Secure Agent runtime with Data Integration, streaming and the Business 360 Events connector enabled;
  2. a Business 360 Events source connection and a streaming target connection;
  3. a publishing event in Business 360 Console;
  4. a streaming ingestion and replication task in Data Integration;
  5. monitoring in Operational Insights.
- Targets include Kafka, Amazon S3 and flat files.
- The maximum message size is 100 MB per job. Bigger payloads aren't published, and later jobs are blocked [SI Streaming p.11].

### C360-T28
- **Queues:**
  - record pairs for manual review and pending review [C360 SaaS p.99-100];
  - validation error and Exception filters [C360 SaaS p.68-69];
  - workflow inbox tasks [C360 SaaS p.228-233].
- Merge, unmerge and override [C360 SaaS p.165-170]. Excluding records from matching uses NotReadyForMatch [C360 SaaS p.95].
- Reports cover records with validation errors and merge history [C360 SaaS p.157-159].

### C360-T29
- Enrichment through CLAIRE recommendations needs external data providers set up by an administrator, for example D-U-N-S numbers or GLEIF [MDM SaaS p.19-20; C360 SaaS p.56-59].
- Rule associations can show recommendations or enrich automatically [C360 SaaS p.241].
- Failed enrichment leaves the Exception status [C360 SaaS p.56-57, p.68-69].

### C360-T30
- Queuing thresholds and concurrency: see C360-T22 [MDM SaaS p.226; C360 SaaS p.256].
- Hotspots and large clusters [C360 SaaS p.127-133].
- Match and merge job analysis shows durations, including fuzzy match time [C360 SaaS p.100-102].
- W5 mentions a "Chunking Process" that breaks up the initial load and a "Daily match & merge - results within 12 hours" scenario at hundreds of millions of records.

### C360-T32
From W4 and W7 unless noted:
- **Prerequisites:**
  - licensed business applications set up in the target;
  - org versions match;
  - same build across PODs;
  - users with export and import privileges in both organizations.
- **Order:** business entities and relationships before authorization configurations; back up all assets after an upgrade.
- **Separate migration:**
  - a business entity export doesn't include its rule-association assets;
  - organizations with partly migrated rule associations can't migrate;
  - licences aren't verified during migration.
- Data Integration asset migration covers mappings, tasks, taskflows, connections, runtime environments and schedules [CDI Asset Mgmt p.31-32].
- Reference data migration: see C360-T15 [Ref 360 p.98-99].
- **Gap:** none of these pages says whether master data records migrate. The methodology assumes data is loaded from the sources in each organization.

### C360-T33
- The hard rule is W1.
- Single organization:
  - the Match Trend section lists batch jobs that reset matched records and purge data, so purge capabilities exist [C360 SaaS p.99-100];
  - the exact procedure was not researched (SME question 13).

### C360-T34
- Data Integration schedules are migratable assets [CDI Asset Mgmt p.31-32].
- A web search summary said schedules aren't included in some exports. This was not verified on a page, so it is SME question 15.

### C360-T35
- My Jobs shows job details, metrics and rejected-record downloads (kept seven days) [C360 SaaS p.254-256].
- The Usage Statistics dashboard shows ingress, egress, match and merge job metrics [C360 SaaS p.140-141].

### C360-T37
- Some capabilities need the latest Customer 360 version, for example CLAIRE Copilot prerequisites [C360 SaaS p.263-266].
- Preview features: see the principles.
- W5 notes monthly releases.

### C360-T38
- Reports on validation errors and merge history [C360 SaaS p.157-159].

## Conflicts and gaps
- **Missing help:** the Business 360 Console help is not in the Knowledge Base. The local guides refer to it for the data model, match configuration, jobs, security and migration, so those facts come from the online help (W1-W4, W7-W9).
- **Secure Agent sharing:** W6 and Org Admin p.12-13 disagree (C360-T11).
- **Dashboard access:** C360 SaaS p.140 says Usage Statistics metrics are visible regardless of role. C360 SaaS p.96-97 says users must contact their administrator to see predefined dashboards.
- **Version spread:**
  - the Multidomain MDM SaaS guide is July 2026 and the other guides October 2026;
  - W5 (2023) predates the FEP migration that W6 (2025) describes.
- **Registry:** Reference 360, Data Integration, Data Ingestion and Replication and Application Integration are not registered in knowledge/ecosystems.json.
- **Not found anywhere searched:**
  - the MDM SaaS REST API reference;
  - how verification is configured;
  - whether MDM job schedules migrate;
  - whether workflows are active by default.
