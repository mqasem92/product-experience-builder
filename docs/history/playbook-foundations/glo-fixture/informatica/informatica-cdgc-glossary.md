---
id: informatica-cdgc-glossary
title: Business glossary first wave
ecosystem: informatica
products: [cdgc]
prefix: GLO
version: 0.1
status: draft
approved_by:
approved_on:
---

# Business glossary first wave implementation methodology

A development subset of `informatica-cdgc` (version 0.3) for testing guided practice in Implementation Playbooks. It keeps the glossary tasks CDGC-T18 to CDGC-T22 and the use case validation of CDGC-T28, restricted to the glossary, with the same activities, basis markers, deliverables, done-when conditions and product touchpoints, renumbered. The work that `informatica-cdgc` places before the glossary (use cases, operating model, access control) is an external input here.

## 1. Scope
**Outcome.** The first use case is described in business language: an owned domain hierarchy, published business terms and metrics, and, where compliance is an objective, the policies and regulations that govern them, accepted by the use case's owner.

**Products and services.** Data Governance and Catalog (`cdgc`), with Metadata Command Center for the access setup it relies on.

**Scope conditions.**
- `BULK` approved glossary content exists outside the product
- `POLICY` the use case has a regulatory or policy compliance objective

**Assumptions.** An IDMC organization with Data Governance and Catalog licensed; users, user roles, stakeholder roles and access policies already set up; an agreed use case charter and governance operating model.

**Out of scope.** Catalog sources and scanning; linking terms to technical assets; data quality; approval workflows; stewardship routines; user onboarding.

## 2. Principles
1. Start from one use case and its business questions, and grow in waves. [PRACTICE]
2. Name owners before content: governed assets need stakeholders. [PRACTICE]
3. Design the structure and the naming rules once, before creating assets. [PRACTICE]

## 3. Phases
| Id | Phase | Purpose | Exit criteria |
|---|---|---|---|
| GLO-P1 | Design | Agree the glossary structure, naming and content rules | GLO-D01 approved |
| GLO-P2 | Build the glossary | Create the owned hierarchy and the business content of the first use case | GLO-D02 and GLO-D03 complete; GLO-D04 (if produced) and GLO-D05 (if produced) complete |
| GLO-P3 | Validate | Confirm with the use case's owner that the glossary answers its questions | GLO-D06 signed off by the accepting owners |

## 4. Tasks

### GLO-P1 Design

#### GLO-T01 Design the glossary structure and naming conventions · mandatory
Objective: an agreed glossary taxonomy, naming conventions and content standard.
Inputs: the use case charter with its business questions and accepting owners; the governance operating model with its roles and lifecycle conventions; existing glossaries, data dictionaries and KPI catalogs.
Activities:
- A domain and subdomain taxonomy aligned with business functions and owners. [PRACTICE]
- A rule for hierarchy versus typed relationships between terms. [SME]
- Naming conventions: business-friendly, searchable, no duplicates. [PRACTICE]
- A content standard per asset type, and an intake process for new term requests. [PRACTICE]
Deliverables: GLO-D01 glossary design.
Done when: the data governance lead and the domain owners have approved it. [PRACTICE]

### GLO-P2 Build the glossary

#### GLO-T02 Create domains and subdomains with their stakeholders · mandatory
Objective: the domain hierarchy of the first use case, each node with owners and stewards.
Inputs: GLO-D01; the published access control design with its stakeholder roles.
Activities:
- Domains and subdomains created according to GLO-D01. [DOC]
- Stakeholders assigned with their stakeholder roles, which needs Manage Access. [DOC]
- Stakeholder propagation decided per domain. [DOC]
- Asset groups assigned where the access design uses them. [DOC]
Deliverables: GLO-D02 domain hierarchy with stakeholders.
Done when: every first-wave domain and subdomain has an owner and a steward. [PRACTICE]
Product touchpoints: Create a Business Domain; Create a Subdomain; Assign Stakeholders to an Asset.

#### GLO-T03 Define business terms and metrics · mandatory
Objective: published business terms and metrics that answer the use case's business questions.
Inputs: GLO-D01, GLO-D02; the use case charter with its business questions.
Activities:
- A term and metric list derived from the business questions and reports. [PRACTICE]
- Terms and metrics written to the content standard under the right subdomain. [DOC]
- Related terms and metrics linked where it helps understanding. [DOC]
- Terms reviewed and published under the lifecycle conventions. [DOC]
Deliverables: GLO-D03 published business terms and metrics with stakeholders.
Done when: every business question maps to a published, findable term or metric. [PRACTICE]
Product touchpoints: Create a Business Term; Create a Metric; Find a Business Term with filters.

#### GLO-T04 Bulk load existing glossary content · conditional
Objective: existing approved glossary content loaded into the hierarchy in a controlled import.
Condition: `BULK`
Inputs: GLO-D01, GLO-D02; existing glossary files; custom attributes, where configured.
Activities:
- Import and export privileges granted. [DOC]
- Content mapped to the latest predefined template, with parents, stakeholders and relationships. [DOC]
- The lifecycle of imported assets and ticket submission decided. [SME]
- Imports in batches, with the job summary checked and rejected rows fixed. [DOC]
Deliverables: GLO-D04 imported glossary content with reconciliation (final).
Done when: the imported counts reconcile and the stewards have spot-checked the result. [PRACTICE]
Product touchpoints: Bulk Import Business Terms; Download an Import Template.

#### GLO-T05 Document policies and regulations · conditional
Objective: the policies and regulations that govern the in-scope data, linked to what they regulate.
Condition: `POLICY`
Inputs: GLO-D02; the use case charter with its compliance objective; policy and regulation texts.
Activities:
- Regulations with their key clauses. [DOC]
- Policies with their type and effective date. [DOC]
- Policies related to the terms, domains, data sets or systems they regulate. [DOC]
- A policy owner assigned as stakeholder. [PRACTICE]
Deliverables: GLO-D05 policies and regulations, linked.
Done when: the compliance officer can trace each objective from regulation to governed assets. [PRACTICE]
Product touchpoints: Create a Regulation; Create a Policy.

### GLO-P3 Validate

#### GLO-T06 Validate the glossary with its first users · mandatory
Objective: the accepting owners confirm that the glossary answers the first use case's business questions.
Inputs: GLO-D03, GLO-D05 (if available); the use case charter with its business questions and accepting owners.
Activities:
- Each business question walked through with its owner, from the question to a published term or metric. [PRACTICE]
- Access confirmed by testing as users of each role. [PRACTICE]
- Gaps fixed, or moved to the next wave with the owner's agreement. [PRACTICE]
Deliverables: GLO-D06 use case acceptance record (final).
Done when: each accepting owner has signed off, or recorded conditions. [PRACTICE]
Product touchpoints: Find a Business Term with filters.

## 5. Adaptation
Beyond the general rules:
- This subset is for development and testing. A real implementation uses `informatica-cdgc`, where the external inputs above are deliverables of earlier tasks.

## 6. Open questions for SME review
- **Q1 (GLO-T01)** Your rule for term hierarchy versus typed relationships? (CDGC Q8)
- **Q2 (GLO-T04)** Import approved content as Published without tickets, or through workflows? Workflows before the initial load? (CDGC Q9)

## 7. Change log
- 0.1 development subset derived from `informatica-cdgc` 0.3 (CDGC-T18 to T22 and CDGC-T28 restricted to the glossary), for testing guided practice
