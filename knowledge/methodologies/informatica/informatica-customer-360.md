---
id: informatica-customer-360
title: MDM Customer 360
ecosystem: informatica
products: [customer-360, administrator]
prefix: C360
version: 0.3
status: draft
approved_by:
approved_on:
---

# MDM Customer 360 implementation methodology

## 1. Scope

**Outcome.** One trusted master record for each customer (person or organization), built from the organization's source systems. Each master value can be traced to its source, stewards keep the records correct, and consumers receive them as they need them.

**Products and services.**
- Customer 360 SaaS, configured in Business 360 Console.
- Administrator.
- Used when the scope needs them (not yet registered products):
  - Reference 360 (code lists);
  - Data Integration (ingress mappings, publishing taskflows);
  - Data Ingestion and Replication (streaming publication of events);
  - Application Integration (real-time processes).

**Assumptions.**
- One IDMC organization licensed for Customer 360 SaaS is the minimum.
- Separate development, test and production organizations are a recommended practice, not a product requirement.
- Ingress through jobs or Data Integration, and real-time publishing, need a Secure Agent.
- A sponsor, stewards and source owners can be named.

**Out of scope.**
- Non-customer domains.
- Changes to source and consuming applications.
- The on-premises MDM hub and migration from it.

## 2. Principles
1. Extend the delivered Person and Organization model; don't redesign it [PRACTICE].
2. Profile the sources before designing matching and data quality [PRACTICE].
3. Publish the match model before the initial load; data loaded earlier is not matched [DOC].
4. Tune matching in cycles with the stewards, on real data [PRACTICE].
5. Onboard one source at a time; the first source is the baseline [SME].
6. With several organizations, promote configuration by migration, not by rebuilding it [PRACTICE].
7. Keep preview features out of production [DOC].
8. Stewards and governance decide match outcomes, survivorship and code values [PRACTICE].

## 3. Phases

| Id | Phase | Purpose | Exit criteria |
|---|---|---|---|
| C360-P1 | Frame the customer master | Agree on value, scope and decision rights. | C360-D01, C360-D02, C360-D03, C360-D04 approved by the sponsor. |
| C360-P2 | Understand the source data | Base identity, trust and code decisions on evidence. | C360-D05, C360-D06, C360-D07, C360-D08, C360-D09 reviewed by the stewards. |
| C360-P3 | Prepare the platform | Make the organization, runtime and application ready. | C360-D12 ready; C360-D10 (if produced), C360-D11 (if produced), C360-D13 (if produced). |
| C360-P4 | Model the customer master | Configure model, source systems, data quality and security. | C360-D14, C360-D16, C360-D17, C360-D19 published; C360-D15 (if produced), C360-D18 (if produced), C360-D39 (if produced). |
| C360-P5 | Onboard sources and resolve identities | Load, match, merge and tune until the stewards trust the result. | C360-D20, C360-D21, C360-D22, C360-D23 accepted by the stewards; C360-D24 (if produced). |
| C360-P6 | Enable stewardship and consumption | Keep the master correct and deliver it to consumers. | C360-D28 approved; C360-D25 (if produced), C360-D26 (if produced), C360-D27 (if produced), C360-D29 (if produced), C360-D40 (if produced). |
| C360-P7 | Prove and go live | Accept, load production and switch on live integrations. | C360-D31, C360-D33 complete; C360-D30 (if produced), C360-D32 (if produced), C360-D34 (if produced). |
| C360-P8 | Operate and govern | Keep the master trustworthy as data and the product change. | C360-D35, C360-D36, C360-D37 running; C360-D38 (if produced). |

## 4. Tasks

### C360-P1 Frame the customer master

#### C360-T01 Define the business outcomes and use cases · mandatory
Objective: agreed outcomes and ranked use cases, with success measures.
Inputs: business strategy and current customer data problems.
Activities:
- The processes that need trusted customer data, and the problems to solve, are recorded [PRACTICE].
- Each success measure has an owner and a baseline [PRACTICE].
- Use cases are ranked so the first release delivers visible value [SME].
Deliverables: C360-D01 business case: outcomes, ranked use cases, success measures.
Done when: the sponsor approves the business case [PRACTICE].

#### C360-T02 Set the customer master scope · mandatory
Objective: the entities, relationships, hierarchies and capabilities in and out of this release.
Inputs: C360-D01.
Activities:
- Person, Organization or both are chosen from the delivered business entities [DOC].
- Relationships and hierarchies are declared in or out [DOC].
- Workflows, verification, enrichment, real-time integration and dashboards are declared in or out, and later releases outlined [SME].
Deliverables: C360-D02 customer master scope.
Done when: the sponsor and the governance lead approve the scope [PRACTICE].

#### C360-T03 Register the source and consuming systems · mandatory
Objective: every system that supplies or uses in-scope customer data, with owner and needs.
Inputs: C360-D02; the system landscape.
Activities:
- Each source has an owner, volume, change rate, hosting (on-premises or cloud) and delivery method [PRACTICE].
- Each consumer has an owner, the data it needs and its latency, batch or real time [PRACTICE].
- Systems that an available Customer 360 extension covers are marked [DOC].
Deliverables: C360-D03 source and consumer system register.
Done when: each system owner has confirmed its entry [PRACTICE].

#### C360-T04 Establish the governance and stewardship model · mandatory
Objective: named owners and stewards with clear decision rights.
Inputs: C360-D02.
Activities:
- A body decides definitions, code values, match outcomes and survivorship [PRACTICE].
- Owners and stewards for the in-scope entities are named [PRACTICE].
- Stewardship roles are mapped to Customer 360 roles, including who may change records without approval [DOC].
Deliverables: C360-D04 governance and stewardship model.
Done when: every role has a named holder and the governance lead approves the model [PRACTICE].

### C360-P2 Understand the source data

#### C360-T05 Profile each in-scope source · mandatory
Objective: evidence of completeness, validity, noise and duplication in each source.
Inputs: C360-D03; source extracts.
Activities:
- Names, identifiers, addresses, phones, emails and dates are profiled for completeness, valid values and cardinality [PRACTICE].
- Noise and shared values that could cause overmatching are listed [PRACTICE].
- Duplication within and across sources is estimated [SME].
Deliverables: C360-D05 source data profiles.
Done when: the stewards have reviewed a profile of every in-scope source [PRACTICE].
Product touchpoints: Profile a source with a data profiling task [SME].

#### C360-T06 Map the sources to the delivered customer model · mandatory
Objective: a source-to-model mapping and the list of model gaps.
Inputs: C360-D05; the Customer 360 data dictionary.
Activities:
- Each source attribute is mapped to a delivered field or field group, excluded, or listed as a gap justified by a use case [DOC].
- Each source's primary key is identified; every source record needs one [DOC].
- Fields that must be searchable, filterable or reportable are marked [DOC].
Deliverables: C360-D06 source-to-model mapping and gap list.
Done when: every in-scope attribute is mapped, excluded or listed, and the solution architect has reviewed it [PRACTICE].

#### C360-T07 Define the identity rules · mandatory
Objective: an agreed definition of when two records are the same customer.
Inputs: C360-D05, C360-D02.
Activities:
- The attribute combinations that identify the same person or organization are agreed as conceptual match rules [PRACTICE].
- Never-merge cases are recorded, such as household members or shared company phones [PRACTICE].
- Each rule has a merge strategy (automated or manual review), and each source a population [DOC].
Deliverables: C360-D07 identity rules.
Done when: the stewards and the governance lead sign off the rules [PRACTICE].

#### C360-T08 Define source trust for each field · mandatory
Objective: survivorship requirements: which source wins for each field, and why.
Inputs: C360-D05, C360-D06.
Activities:
- Sources are ranked per field or field group where several contribute, with the profiles as evidence [DOC].
- Whether user edits in Customer 360 must survive source updates is decided [DOC].
- Block survivorship and trust downgrades for invalid data are agreed [DOC].
Deliverables: C360-D08 survivorship requirements.
Done when: the stewards approve the requirements for every mastered field [PRACTICE].

#### C360-T09 Inventory code values and translations · mandatory
Objective: target values and source translations for every in-scope lookup field.
Inputs: C360-D06, C360-D05.
Activities:
- The in-scope lookup fields and their reference data are listed [DOC].
- Source codes are compared with the delivered values, and additions and translations are recorded [PRACTICE].
- Each code list has an owner [PRACTICE].
Deliverables: C360-D09 code value inventory.
Done when: each in-scope lookup field has an agreed value set and a translation for each source [PRACTICE].

### C360-P3 Prepare the platform

#### C360-T10 Set up separate environment organizations · optional
Objective: separate development, test and production organizations, so changes are proven before production.
Inputs: C360-D02; licence entitlements.
Activities:
- Sandbox, sub-organizations or additional organizations are created as the licence allows, with the right environment type [DOC].
- Organizations that will exchange MDM assets run the same build [DOC].
- Each organization has named administrators [PRACTICE].
Deliverables: C360-D10 environment organizations.
Done when: each organization is licensed for Customer 360 and reachable by its administrators [PRACTICE].
Product touchpoints: Create a sandbox organization.

#### C360-T11 Prepare the Secure Agent runtime and connections · conditional
Objective: a Secure Agent runtime and tested connections for every source and target that needs them.
Condition: a source is loaded by an ingress job or Data Integration rather than file import, a source is on-premises, or real-time publishing is in scope.
Inputs: C360-D03, C360-D10 (if available).
Activities:
- Secure Agents that can reach the sources are installed, in groups for availability [SME].
- The Business 360 FEP connection runs on a Secure Agent, not a Hosted Agent or serverless runtime [DOC].
- Every needed connection passes a test, with proxy and IP allow-list settings in place [PRACTICE].
Deliverables: C360-D11 runtime environments and tested connections.
Done when: every needed connection passes its test in the configuration organization [PRACTICE].
Product touchpoints: Install a Secure Agent; Create a Business 360 FEP connection.

#### C360-T12 Set up the Customer 360 application · mandatory
Objective: Customer 360 set up in a licensed organization, with configuration administrators.
Inputs: C360-D10 (if available); the Customer 360 licence.
Activities:
- The application setup runs in an organization licensed for Customer 360, once its prerequisites are met [SME].
- Administrators get the roles needed to configure in Business 360 Console and to migrate assets [DOC].
- Custom assets live in their own projects, not in the predefined ones [PRACTICE].
Deliverables: C360-D12 set-up Customer 360 application.
Done when: an administrator sees the predefined Person and Organization business entities [DOC].
Product touchpoints: Set up the Customer 360 application; Assign roles to a user.

#### C360-T13 Install a Customer 360 extension · conditional
Objective: pre-configured assets for a source or capability in scope.
Condition: the register (C360-D03) names a system or capability that an available extension covers.
Inputs: C360-D03, C360-D12.
Activities:
- The extension is requested; extensions are installed on request [DOC].
- Its model, integration and report assets are reviewed before custom work is designed [PRACTICE].
- Its assets are recorded against the gap list [PRACTICE].
Deliverables: C360-D13 installed extension and its asset list.
Done when: the extension's assets are visible and the gap list is updated [PRACTICE].
Product touchpoints: Request and install a Customer 360 extension.

### C360-P4 Model the customer master

#### C360-T14 Fit the business entity model to the scope · mandatory
Objective: a published Person and Organization model holding every mapped attribute.
Inputs: C360-D06, C360-D12, C360-D13 (if available).
Activities:
- Each gap is implemented as a custom field or field group on the predefined entities, or rejected [DOC].
- Search, filter and report properties and field descriptions are set [DOC].
- The model is published and checked on the record pages [PRACTICE].
Deliverables: C360-D14 customer data model, published.
Done when: every gap is implemented or rejected, and the model publishes without errors [PRACTICE].
Product touchpoints: Add a field group to a business entity; Make a field searchable; Publish a business entity.

#### C360-T15 Configure reference data · conditional
Objective: code lists and crosswalks with the agreed values and translations.
Condition: the inventory (C360-D09) needs values the delivered code lists lack, or crosswalks.
Inputs: C360-D09, C360-D12.
Activities:
- Reference 360 approver roles are assigned before code lists are created [DOC].
- Code lists, code values and crosswalks are created with unique, business-friendly names [DOC].
- Search is reindexed after picklist values change [DOC].
Deliverables: C360-D15 reference data.
Done when: every addition and translation in C360-D09 exists and the reference data steward approves it [PRACTICE].
Product touchpoints: Create a code list; Create a crosswalk.

#### C360-T16 Define the source systems · mandatory
Objective: each contributing system defined, so records and their trust can be told apart.
Inputs: C360-D03, C360-D12.
Activities:
- A source system is defined for each contributing system [DOC].
- User-created records belong to the predefined Informatica Customer 360 source system; file imports are assigned explicitly [DOC].
- Each source's primary key and last update date are agreed [DOC].
Deliverables: C360-D16 source system definitions.
Done when: every contributing system in C360-D03 has a definition [PRACTICE].
Product touchpoints: Define a source system.

#### C360-T17 Configure data quality rules · mandatory
Objective: rule associations that validate and standardize data on load and edit.
Inputs: C360-D14, C360-D05.
Activities:
- Profiling findings become validation and standardization rules [PRACTICE].
- Error remediation is enabled or disabled per business entity [DOC].
- Loads map the fields that carry rule associations, so their values are validated [DOC].
Deliverables: C360-D17 data quality configuration.
Done when: test records with known defects get the expected results, and a steward confirms [PRACTICE].
Product touchpoints: Configure a data quality rule association.

#### C360-T39 Configure contact data verification · conditional
Objective: addresses, emails and phones verified, with the outcome kept on each entry.
Condition: the scope (C360-D02) includes contact verification and the services are licensed.
Inputs: C360-D14, C360-D05.
Activities:
- Verification is configured for the in-scope contact field groups [DOC].
- Outcomes land in the delivered verification status fields [DOC].
- Steward handling of failed verification is agreed [PRACTICE].
Deliverables: C360-D39 contact verification configuration.
Done when: test entries return the expected verification statuses [PRACTICE].
Product touchpoints: Configure address verification.

#### C360-T18 Configure relationships and hierarchy models · conditional
Objective: relationship types and hierarchy models for connecting and organizing records.
Condition: the scope (C360-D02) includes relationships or hierarchies.
Inputs: C360-D02, C360-D14.
Activities:
- The needed relationship types are defined [DOC].
- Hierarchy models are configured; users can create only the relationships a model allows [DOC].
- The hierarchy load is decided; imported hierarchies need keys from one source system [DOC].
Deliverables: C360-D18 relationship types and hierarchy models.
Done when: a steward can create a sample relationship and hierarchy [PRACTICE].
Product touchpoints: Create a hierarchy model; Create a hierarchy.

#### C360-T19 Configure security and access · mandatory
Objective: users, roles and data access that match the governance model.
Inputs: C360-D04, C360-D14.
Activities:
- Customer 360 roles are assigned, or custom roles defined; custom-role users also get Business 360 Process Executor [DOC].
- Data access rules restrict data where governance requires, with unique names [DOC].
- Single sign-on and group mapping follow the identity provider [PRACTICE].
Deliverables: C360-D19 security configuration.
Done when: test users of each role can do exactly what C360-D04 allows [PRACTICE].
Product touchpoints: Create a custom role; Define a data access rule.

### C360-P5 Onboard sources and resolve identities

#### C360-T20 Configure and publish the match model · mandatory
Objective: a published match model implementing the identity rules, before any initial load.
Inputs: C360-D07, C360-D14, C360-D17.
Activities:
- A custom match model is created; the predefined model can't be edited [DOC].
- Rules become Directed AI match rules or an Adaptive AI model, with merge strategy and thresholds [DOC].
- At least one exact rule is included, and exact rules precede fuzzy ones [PRACTICE].
- The model is published before the first ingress job runs in the organization [DOC].
Deliverables: C360-D20 published match model.
Done when: the model is published before any initial load, and each rule traces to C360-D07 [DOC].
Product touchpoints: Create a match model; Configure a match rule; Publish a match model.

#### C360-T21 Configure and verify survivorship · mandatory
Objective: survivorship producing the master values the stewards expect.
Inputs: C360-D08, C360-D16.
Activities:
- Source ranking, survivorship rules and block survivorship implement C360-D08 [DOC].
- Informatica Customer 360 is ranked so user edits survive as governance requires [DOC].
- The interaction between trust downgrades and survivorship rules is checked [DOC].
Deliverables: C360-D21 survivorship configuration.
Done when: survivorship details of merged test records show the expected values, and a steward confirms [PRACTICE].
Product touchpoints: Rank source systems; Review survivorship details of a master record.

#### C360-T22 Build the load for each source · mandatory
Objective: a repeatable load that maps, translates and loads each source.
Inputs: C360-D06, C360-D16, C360-D17, C360-D20, C360-D11 (if available), C360-D15 (if available), C360-D18 (if available), C360-D39 (if available).
Activities:
- Each source loads by ingress job, Data Integration mapping or file import [DOC].
- Source primary key, population and readiness for matching are mapped [DOC].
- Source codes are translated before loading [PRACTICE].
- A sample is loaded and its rejected records explained before they expire [DOC].
Deliverables: C360-D22 load per source, with sample results.
Done when: each sample loads with an explained rejection count and appears as source records of master records [PRACTICE].
Product touchpoints: Create an ingress job; Import records from a CSV file; Download rejected records.

#### C360-T23 Tune match and merge with the stewards · mandatory
Objective: match and merge results that the stewards trust, through recorded tuning cycles.
Inputs: C360-D20, C360-D21, C360-D22, C360-D07.
Activities:
- Runs are analysed in the Match Analysis and Explainability dashboard [DOC].
- Stewards judge sampled record pairs per rule, recording false and missed matches [PRACTICE].
- Rules, thresholds and candidate selection are adjusted until no unexplained large cluster remains [DOC].
- Unmerge behaviour is checked on test cases [DOC].
Deliverables: C360-D23 tuned match model and tuning record.
Done when: the stewards and governance lead sign off against acceptance criteria agreed in advance [SME].
Product touchpoints: Run a match and merge job; Find large clusters; Unmerge a source record.

#### C360-T24 Build real-time inbound integration · conditional
Objective: a source that updates customer records as its changes happen.
Condition: the register (C360-D03) says a source must update the master in real time.
Inputs: C360-D03, C360-D23, C360-D11 (if available).
Activities:
- The pattern is chosen: extension, Application Integration process or MDM SaaS APIs [SME].
- Incoming records are checked against existing masters before new ones are created [PRACTICE].
- Real-time updates pass the same data quality rules as batch loads [SME].
Deliverables: C360-D24 real-time inbound integration.
Done when: a source change reaches the master within the agreed latency, validated [PRACTICE].
Product touchpoints: Update a Customer 360 record from an Application Integration process.

### C360-P6 Enable stewardship and consumption

#### C360-T25 Configure business events and approval workflows · conditional
Objective: workflows that route changes to approvers before they become master data.
Condition: the governance model (C360-D04) requires approval before some changes take effect.
Inputs: C360-D04, C360-D19.
Activities:
- Business events that trigger workflows are defined, single-step or multi-step [DOC].
- Approvers match the roles; nobody approves their own changes [DOC].
- Workflows are published so they can be migrated [DOC].
Deliverables: C360-D25 business events and approval workflows.
Done when: each requester role's test change creates the expected task and outcome [SME].
Product touchpoints: Define a business event; Review a task in the workflow inbox.

#### C360-T26 Tailor record pages and dashboards · optional
Objective: pages and dashboards that fit how stewards and business users work.
Inputs: C360-D14, C360-D01.
Activities:
- Custom pages with tabs, panels and sections are assigned to the application [DOC].
- Dashboards built from reports are shared with their users [DOC].
- The predefined match and usage dashboards are made available to stewards [DOC].
Deliverables: C360-D26 custom pages and dashboards.
Done when: the stewards confirm their daily tasks need no workarounds [PRACTICE].
Product touchpoints: Design a custom record page; Create a dashboard.

#### C360-T27 Publish master data to batch consumers · conditional
Objective: each batch consumer receives master data on its schedule.
Condition: the register (C360-D03) lists a batch consumer.
Inputs: C360-D03, C360-D23, C360-D11 (if available).
Activities:
- Egress jobs or publish business events jobs deliver the data [DOC].
- Each consumer agrees which identifiers it keeps, as merges and unmerges change business IDs [SME].
- Creates, updates, merges and deletes reach the consumer in a test run [PRACTICE].
Deliverables: C360-D27 batch publishing per consumer.
Done when: each batch consumer's owner accepts a test delivery [PRACTICE].
Product touchpoints: Create an egress job; Define a publish business events job.

#### C360-T40 Publish business events in real time · conditional
Objective: each real-time consumer receives master data changes as they happen.
Condition: the register (C360-D03) lists a real-time or near real-time consumer.
Inputs: C360-D03, C360-D23, C360-D11.
Activities:
- Publishing events are defined for the record actions consumers need [DOC].
- A streaming ingestion and replication task on a Secure Agent publishes them, within the message size limit [DOC].
- Each consumer's handling of merges and unmerges is agreed [SME].
Deliverables: C360-D40 real-time publishing per consumer.
Done when: each real-time consumer receives test events within the agreed latency [PRACTICE].
Product touchpoints: Define a publishing event; Create a streaming ingestion and replication task.

#### C360-T28 Prepare stewardship operations · mandatory
Objective: stewards who know their queues and how to resolve each exception.
Inputs: C360-D04, C360-D19, C360-D23, C360-D25 (if available).
Activities:
- Queues are defined: manual merge pairs, validation errors, enrichment exceptions, approval tasks [DOC].
- Decision rules cover merge, unmerge, override and excluding records from matching [DOC].
- Stewards are trained, and reports track the backlog [PRACTICE].
Deliverables: C360-D28 stewardship procedures.
Done when: stewards clear a realistic queue unaided, and the governance lead approves the procedures [PRACTICE].
Product touchpoints: Review record pairs for manual merge; Override a surviving value.

#### C360-T29 Enable enrichment from external data providers · conditional
Objective: records enriched from external providers under steward control.
Condition: the scope (C360-D02) includes enrichment from an external provider.
Inputs: C360-D02, C360-D17.
Activities:
- An administrator sets up the external data providers [DOC].
- Automatic enrichment or CLAIRE recommendations are chosen [DOC].
- Records with the Exception status from failed enrichment reach the stewards [DOC].
Deliverables: C360-D29 enrichment configuration.
Done when: test records are enriched as designed and exceptions reach the stewards [PRACTICE].
Product touchpoints: Enrich a record with CLAIRE recommendations.

### C360-P7 Prove and go live

#### C360-T30 Test at production volume · conditional
Objective: evidence that jobs finish within their windows at full volume.
Condition: a non-production organization is available (C360-D10 produced).
Inputs: C360-D22, C360-D23, C360-D03, C360-D10 (if available), C360-D27 (if available), C360-D40 (if available).
Activities:
- A production-sized data set is loaded through the real loads, in chunks where needed [PRACTICE].
- Job durations and queuing are measured against the windows [DOC].
- Match results at volume are checked for new large clusters and hotspots [DOC].
Deliverables: C360-D30 volume test results and production load plan.
Done when: every job meets its window, or the sponsor accepts a documented exception [PRACTICE].
Product touchpoints: Monitor jobs on the My Jobs page.

#### C360-T31 Run user acceptance · mandatory
Objective: formal acceptance that the master meets the use cases.
Inputs: C360-D01, C360-D28, C360-D30 (if available), C360-D26 (if available), C360-D29 (if available).
Activities:
- Each use case is tested end to end with the real roles [PRACTICE].
- Stewardship, workflows and publishing are tested with realistic cases [PRACTICE].
- Defects are resolved and accepted limitations recorded [PRACTICE].
Deliverables: C360-D31 acceptance sign-off.
Done when: the accountable business owners sign the acceptance [SME].

#### C360-T32 Promote the configuration to production · conditional
Objective: production configured exactly as tested, through migration.
Condition: configuration was built outside the production organization (C360-D10 produced).
Inputs: C360-D31, C360-D10 (if available).
Activities:
- Both organizations run the same build, with applications set up and users with export and import privileges [DOC].
- Assets migrate in order: entities and relationships, authorization, then business events [DOC].
- Rule-association, Data Integration and reference data assets migrate separately, with backups after upgrades [DOC].
Deliverables: C360-D32 production configuration.
Done when: test and production configurations show no unexplained difference [PRACTICE].
Product touchpoints: Export MDM assets; Import MDM assets.

#### C360-T33 Load production and run the first match and merge · mandatory
Objective: production master data loaded, matched, merged and checked.
Inputs: C360-D31, C360-D22, C360-D32 (if available), C360-D30 (if available).
Activities:
- The match model is published in production before the initial load [DOC].
- In a single organization, test loads are removed first, or keeping them is recorded [SME].
- Sources load in the planned order and chunks [SME].
- Stewards spot-check masters and survivorship before consumers start [PRACTICE].
Deliverables: C360-D33 production master data.
Done when: counts reconcile with the sources and the stewards sign the spot check [PRACTICE].
Product touchpoints: Run an ingress job; Run a match and merge job.

#### C360-T34 Switch on live integrations · conditional
Objective: incremental feeds and consumer publishing running in production.
Condition: a source supplies changes after the initial load, or a consumer receives master data.
Inputs: C360-D33, C360-D22, C360-D24 (if available), C360-D27 (if available), C360-D40 (if available).
Activities:
- Incremental loads are scheduled in production [SME].
- Real-time and publishing integrations start, and first events reach consumers [PRACTICE].
- Open defects and support move to operations [PRACTICE].
Deliverables: C360-D34 live integrations.
Done when: a full business cycle runs unattended and operations accepts the handover [PRACTICE].
Product touchpoints: Schedule an ingress job.

### C360-P8 Operate and govern

#### C360-T35 Monitor jobs and data quality · mandatory
Objective: a routine that catches failed jobs, rejections and quality drift early.
Inputs: C360-D33, C360-D34 (if available).
Activities:
- Jobs and rejected records are checked daily; rejected records are downloaded before they expire [DOC].
- Usage and match dashboards are watched for drift [DOC].
- Validation errors and the stewardship backlog are tracked with reports [DOC].
Deliverables: C360-D35 monitoring routine (final).
Done when: the routine has run for an agreed period with every incident closed [PRACTICE].
Product touchpoints: Monitor jobs on the My Jobs page; View the Usage Statistics dashboard.

#### C360-T36 Run the master data governance cycle · mandatory
Objective: governed, controlled changes to rules, code values and the model.
Inputs: C360-D04, C360-D28.
Activities:
- Stewardship metrics and recurring exceptions are reviewed regularly [PRACTICE].
- Changes follow the same path as the original configuration [PRACTICE].
- Matching is re-tuned when sources or populations are added [PRACTICE].
Deliverables: C360-D36 governance cycle records (final).
Done when: one change has gone from request to production through the cycle [PRACTICE].

#### C360-T37 Manage product releases · mandatory
Objective: monthly IDMC releases adopted without breaking the master.
Inputs: C360-D12, C360-D32 (if available).
Activities:
- Each release is reviewed for impact, and preview features stay out of production [DOC].
- Business applications are upgraded when a release requires it [DOC].
- Loads, match and publishing are regression-checked [SME].
Deliverables: C360-D37 release procedure (final).
Done when: one release has been absorbed with the procedure [PRACTICE].
Product touchpoints: Upgrade a business application.

#### C360-T38 Review outcomes against the business case · optional
Objective: evidence of whether the master delivers what it was built for.
Inputs: C360-D01.
Activities:
- Success measures are compared with their baselines [PRACTICE].
- Merge history and validation error reports serve as evidence [DOC].
- Findings feed the next release [PRACTICE].
Deliverables: C360-D38 outcome review (final).
Done when: the sponsor has reviewed the results [PRACTICE].
Product touchpoints: Create a dashboard.

## 5. Adaptation
- **Iterations.** C360-T22 and C360-T23 repeat per source, and C360-T23 per tuning cycle, under the same ids.
- **Entities.** A release may cover Person, Organization or both.
- **Single organization.** Without C360-T10, C360-T30 and C360-T32 drop out, and C360-T33 handles the test data.
- **Never adapted.** The match model is published before any initial load in every organization (C360-T20, C360-T33), and the stewards sign off match results (C360-T23).

## 6. Open questions for SME review
1. T01: Is ranking use cases to choose a first-release slice the norm? By which criteria?
2. T02, principle 5: Should a first release cover Person and Organization together or one at a time? Should sources be onboarded one at a time or loaded together for the first match? Who decides later releases?
3. T05: Is estimating duplication before a match model exists standard, and how? Which IDMC capability profiles the sources?
4. T05 (classification): Is profiling mandatory in every scope, even for one small source? It is kept mandatory here.
5. T10 (classification): Should separate environment organizations be mandatory whenever the licence provides them?
6. T11: Can one Secure Agent serve several organizations? Informatica sources disagree.
7. T12: Are the application setup prerequisites current (organization upgraded, Business 360 processes published)?
8. T23: Which acceptance criteria and stopping rule end match tuning?
9. T24: Which real-time inbound pattern is preferred, where is the API reference, and do real-time updates run the same rule associations?
10. T25 (classification): Are approval workflows active right after setup, or must business events be configured? Is the task rightly conditional?
11. T27, T40: How should consumers handle identifiers that merges and unmerges change?
12. T31: Who holds acceptance sign-off authority?
13. T30, T33: In a single organization, how is volume proven and test data removed?
14. T33: Is there a recommended initial load order and merge automation level?
15. T34: Do job schedules travel with MDM asset migration?
16. T37: What regression scope follows monthly releases? Should a pre-release organization be used?
17. T40 (scope check): Real-time publishing of business events takes the Secure Agent runtime of T11 (C360-D11) as a required input. T11's condition names real-time publishing in scope. Does a real-time or near real-time consumer in the register (T40's condition) always mean that? If not, which runtime does T40 use when T11 does not apply?

## 7. Change log
- 0.3 installed in the Product Experience Builder installation (METHODOLOGY-1); optional tasks are optional to execute and always included (METHODOLOGY-8); classification reviewed against it, no change; no requirement added, no SME question resolved; SME questions added for the dependencies the scope check reports as warnings (the warnings stay until SMEs answer)
- 0.2 simplified to standard 0.2; research moved to informatica-customer-360.research.md
- 0.1 draft, created by AI from official documentation, awaiting SME review
