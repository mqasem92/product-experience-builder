# Implementation Playbook Framework (DRAFT 0.2)

Type: reference (draft for review: proposed, not accepted)

The Implementation Playbook is the third experience type of Product Experience Builder, beside Presales Demos and Interactive
Guides. It is product-agnostic: products and their methodologies are data.
- Provisional baselines: the Concept C3 prototype for the UI and UX, and CREATION-WORKFLOW.md for the creation process.

## 1. Purpose
An Implementation Playbook coaches the people who implement a product, so that they deliver it with confidence. At any moment it tells them:
- **where they are**;
- **what to do now**;
- **what comes next**;
- **how their implementation outcomes are evolving**.

| | Presales Demo | Interactive Guide | Implementation Playbook |
|---|---|---|---|
| Answers | "Why this product?" | "How do I do this task in the product?" | "How do I implement this product, end to end?" |
| Unit | a story of screens | a product task, click by click | a phase, a task, a step of a whole implementation |
| Governed by | the recording | the recording | an approved **methodology**; product facts from the Knowledge Base |
| Audience | the customer | product users and learners | implementation consultants and the customer's project team |

A playbook is not a documentation website, a project-management tool, a consulting report or a video library.

## 2. Principles
1. **Methodology-governed.**
   - Phases, mandatory tasks, inputs and deliverables come from a methodology (METHODOLOGY-STANDARD.md).
   - Claude adapts details to the context, within METHODOLOGY-10 and METHODOLOGY-11, and never changes the methodology silently.
2. **Knowledge-backed.** The methodology says *what*. The Product Knowledge Base and official documentation supply product behaviour, configuration and technical detail at generation time (PRODUCT-DOCS).
3. **Story-driven.** One organization, one cast and one problem carry the whole implementation.
4. **Action-first, one step at a time.** Every step is something to do.
5. **Connected, progressive outcomes.** Each step advances a deliverable, each completed task hands it on, and later tasks build on it.
6. **Honest provenance.** The learner can always tell where content comes from and whether an activity was guidance, practice or real (section 8).
7. **Practice where the product task happens,** reusing the Guide library.
8. **Offline and private.** A self-contained offline deliverable: no live product connection, no tracking, no credentials. Packaging is still open (ARCHITECTURE-PROPOSAL.md, O1).
9. **Completion is explicit.** Navigating never completes anything.
10. **Scales without changing shape,** from four tasks to sixty, for any product.

## 3. Hierarchy
```
Methodology  (per implementation journey; versioned; draft → in-review → approved)
  └─ Playbook  (one per context: general, industry or customer; pins the methodology version)
       └─ Phase   a stage, with exit criteria                        id from the methodology (CDGC-P2)
            └─ Task   one outcome; inputs and deliverables           id from the methodology (CDGC-T05)
                 └─ Step   one action; one outcome stage              id from the playbook (CDGC-T05.s2)
```
- A playbook includes every mandatory task, every conditional task (applicable or marked not applicable for its scope) and every optional task and activity. Optional means optional to execute, not optional to include (since P1: PEB `factory/standards/playbooks/PLAYBOOK.md`, PLAYBOOK-6 to PLAYBOOK-9).
- Steps (2–6 per task, plus a wrap-up) are written per playbook, within the task's activities.

## 4. Task anatomy
Every task presents the same parts in the same places. Layout stability is part of the C3 baseline.

| Part | Content | Source |
|---|---|---|
| Header | phase, task title, objective, where and with whom the work happens | methodology and playbook |
| Scene | one character, one story line | playbook scenario |
| Inputs ("Bring with you") | deliverables from earlier tasks, with their provenance | Case File, else the scenario's example |
| Steps | a named step sequence, shown one at a time | playbook |
| Progressive outcome | the deliverable as far as this step has taken it | pre-authored stage states |
| Wrap-up | the final deliverable, the Done-when conditions, the completion action | methodology and playbook |
| Sources | citations for product statements | Knowledge Base, official documentation |

**Step kinds** decide presentation, never layout:
- **Guidance:** a business or consulting activity, with an example and an optional tip.
- **Product activity:** done in the product. Guided practice appears when the Guide library covers it.
- **Technical instruction:** precise written configuration, with tables and values.

## 5. Deliverables and the flow between tasks
- A methodology deliverable has one producer task. Its consumers name it as an input (METHODOLOGY-9).
- **When a task is completed,** its final deliverable goes into the Case File. Consumers then show it as an input with its provenance.
- **Before the producer is completed,** a consumer shows the scenario's example of that deliverable, labelled as an example. Any task can still be opened.
- **An input marked `(if available)`** whose producer the plan left out is shown as not part of this implementation, or is omitted. It never blocks the task.

## 6. Progressive outcomes
- Each step has a pre-authored outcome stage: a valid state of the deliverable after that step.
- A stage uses only what earlier steps established. The last stage equals the deliverable.
- What a step added is highlighted, and earlier parts fold away (C3).
- No runtime AI and no backend are needed. A deterministic check verifies:
  - one stage per step;
  - the last stage matches the deliverable;
  - each stage builds on the one before.

## 7. The Case File
The learner's running record of the implementation:
- task status;
- the final deliverables of completed tasks;
- practice records;
- user confirmations.

It feeds later inputs and gives the overview of the implementation.
- **Storage:** browser-local storage, kept with the playbook file. This is enough to start, subject to practical offline testing: browsers treat locally opened files differently, so the test must cover the browsers people use.
- **Start over** clears the Case File after an inline confirmation.

## 8. Provenance: where content comes from, and what was done
There are two separate dimensions, and both are always visible.

**Content source** (any value, example or statement):

| Source | Meaning | Shown to the learner as |
|---|---|---|
| **Customer-supplied fact** | from the user or authorized project documents (customer playbooks only) | "From your project" |
| **Researched fact** | from official product documentation or public research | a cited statement (Sources) |
| **Synthetic example** | invented for the scenario, plausible and illustrative | "\<Organization\> example" or "Example" |
| **Assumption** | inferred to complete the picture; to be confirmed | "Assumed: confirm with your team" (customer playbooks) |

**Activity state** (what the learner has done):

| State | Meaning | Label |
|---|---|---|
| Guidance | read and understood | none (the default) |
| **Practiced in simulation** | completed the guided practice | "Practiced in simulation" |
| **Confirmed by you** | the learner confirms that they did it in their own environment | "Confirmed by you" |

Rules:
- The playbook never connects to the product and never claims that something real happened. Only an explicit confirmation records it.
- Practice never counts as implementation.
- A practice guide's own sample values are named as such. Practice Mode shows the playbook's values beside the guide.

## 9. Reuse of existing libraries
| Library | Use |
|---|---|
| Methodology Library | the source of phases, tasks, inputs and deliverables; pinned by id and version |
| Product Knowledge: Knowledge Bases, web research, `concepts.json` | product behaviour, configuration detail, terminology and citations, for the playbook's own products |
| Guide library: Guide References | product touchpoints are matched by meaning to Guide References (INTENT-10, INTENT-11) |
| Context profiles (`experiences/<context>/profile/`) | research and context reused, never repeated |
| Business content standards and worlds | the scenario's organization, people and systems |

Practice uses these rules:
- **Covered** touchpoint: guided practice in Practice Mode, from the existing guide, embedded as built.
- **Not covered:** reliable written implementation guidance. The learner sees **no** missing-guide notice. Coverage gaps appear only in the plan and in the generation report, for the maintainer.
- **Personalization:** where a guide should carry the playbook's context, use the existing guide composition with business context, not a separate personalization engine. In the first release guides are embedded as built, with their own sample values.

## 10. Contexts
These reuse the existing context model (INTENT-12, INTENT-13):
- **General.** A fictional organization with a product-wide scope: the reusable enablement playbook.
- **Industry.** A fictional organization of that industry. No customer is named.
- **Customer.** A **private project experience**.
  - It may use authorized project information and supplied system metadata, labelled "From your project" (section 8).
  - It is never published through the Hub, never distributed in a bundle, and never used as general reference content.
  - The rule that customer demos only take inspiration from the customer (D-P30) continues to govern demos and guides. Project playbooks are a stated exception, for private delivery use (ARCHITECTURE-PROPOSAL.md, decided direction 4).
