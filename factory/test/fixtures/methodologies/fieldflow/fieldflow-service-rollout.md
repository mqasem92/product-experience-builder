---
id: fieldflow-service-rollout
title: FieldFlow service rollout
ecosystem: fieldflow
products: [fieldflow-scheduling, fieldflow-mobile]
prefix: FF
version: 1.0
status: draft
approved_by:
approved_on:
---

# FieldFlow service rollout implementation methodology

A synthetic test methodology for a fictional field-service product. It describes no real product.

## 1. Scope
Outcome: technicians receive, schedule and close work orders in the product.

Products and services: FieldFlow Scheduling, FieldFlow Mobile.

Scope conditions:
- `MOBILE` technicians work offline on mobile devices
- `ERP` work orders come from an ERP system

Out of scope: billing.

## 2. Principles
- Configure what the service scope needs, nothing more.

## 3. Phases
| Id | Phase | Purpose | Exit criteria |
|---|---|---|---|
| FF-P1 | Prepare | agree the scope | FF-D01 approved; FF-D02 (if produced) |
| FF-P2 | Configure | set up the product | FF-D03 and FF-D04 ready; FF-D05, FF-D06 (if produced) |
| FF-P3 | Integrate | connect the ERP | FF-D07 and FF-D08 working |
| FF-P4 | Go live | validate and launch | FF-D10 live |

## 4. Tasks

### FF-P1 Prepare

#### FF-T01 Define the service scope · mandatory
Objective: the agreed service scope.
Inputs: the service catalogue.
Activities:
- Service types and regions in scope. [PRACTICE]
- Technician groups and their skills. [PRACTICE]
- Success measures for the rollout. [SME]
Deliverables: FF-D01 service scope.
Done when: the service owner approves the scope. [PRACTICE]

#### FF-T02 Assess current scheduling · optional
Objective: a view of how work is scheduled today.
Inputs: FF-D01.
Activities:
- Current scheduling rules. [PRACTICE]
- Known bottlenecks. [PRACTICE]
- Volumes per region. [PRACTICE]
Deliverables: FF-D02 scheduling assessment.
Done when: the service owner has reviewed the assessment. [PRACTICE]

### FF-P2 Configure

#### FF-T03 Set up users and roles · mandatory
Objective: every technician and dispatcher can sign in with the right role.
Inputs: FF-D01.
Activities:
- Users created for technicians and dispatchers. [DOC]
- Roles assigned by job. [DOC]
- Sign-in tested for each role. [PRACTICE]
Deliverables: FF-D03 users and roles.
Done when: one user of each role has signed in. [DOC]
Product touchpoints: Create a User; Assign a Role.

#### FF-T04 Configure service territories · mandatory
Objective: territories that match the regions in scope.
Inputs: FF-D01, FF-D02 (if available).
Activities:
- Territories created for each region. [DOC]
- Technicians assigned to territories. [DOC]
- Optional: territory colours for the dispatch board. [PRACTICE]
Deliverables: FF-D04 service territories.
Done when: every technician belongs to a territory. [DOC]
Product touchpoints: Create a Territory.

#### FF-T05 Enable offline mobile work · conditional
Objective: technicians can work without a connection.
Condition: `MOBILE`
Inputs: FF-D03.
Activities:
- Offline mode enabled for technician roles. [DOC]
- Data kept on the device limited to assigned work. [PRACTICE]
- Synchronization tested after reconnecting. [PRACTICE]
Deliverables: FF-D05 offline configuration.
Done when: a work order closed offline synchronizes. [DOC]

#### FF-T06 Design mobile forms · conditional
Objective: forms that technicians complete on site.
Condition: FF-T05 applies.
Inputs: FF-D05.
Activities:
- Form fields per service type. [PRACTICE]
- Required photos and signatures. [PRACTICE]
- Forms tested on a device. [PRACTICE]
Deliverables: FF-D06 mobile forms (final).
Done when: each service type has a tested form. [PRACTICE]

### FF-P3 Integrate
Condition: `ERP`

#### FF-T07 Connect the ERP · mandatory
Objective: a working connection to the ERP.
Inputs: FF-D03.
Activities:
- An integration user with the least access needed. [PRACTICE]
- The connection configured and tested. [DOC]
- Error notifications sent to the integration owner. [PRACTICE]
Deliverables: FF-D07 ERP connection.
Done when: a test call succeeds. [DOC]

#### FF-T08 Map work orders · mandatory
Objective: ERP work orders arrive as product work orders.
Inputs: FF-D07.
Activities:
- Fields mapped between the systems. [DOC]
- Status changes sent back to the ERP. [DOC]
- Duplicates prevented. [PRACTICE]
Deliverables: FF-D08 work order mapping.
Done when: a test work order travels both ways. [DOC]

### FF-P4 Go live

#### FF-T09 Validate end to end · mandatory
Objective: proof that the scope works.
Inputs: FF-D04, FF-D05 (if available), FF-D08 (if available).
Activities:
- Test scenarios per service type. [PRACTICE]
- Defects fixed or accepted. [PRACTICE]
- Sign-off recorded. [PRACTICE]
Deliverables: FF-D09 validation record.
Done when: the service owner signs off. [PRACTICE]

#### FF-T10 Launch · mandatory
Objective: technicians use the product for real work.
Inputs: FF-D09.
Activities:
- Launch date communicated. [PRACTICE]
- First week supported closely. [PRACTICE]
- Issues tracked to closure. [PRACTICE]
Deliverables: FF-D10 live service (final).
Done when: real work orders are closed in the product. [DOC]

## 5. Adaptation
No rules beyond the general ones.

## 6. Open questions for SME review
1. Which success measures matter most for a first rollout? (FF-T01)

## 7. Change log
- 1.0 synthetic fixture for engine tests
