# Implementation Methodology standard (DRAFT 0.2, superseded)

Superseded on 2026-12-18 by the PEB standards `factory/standards/playbooks/METHODOLOGY.md` and `PLAYBOOK.md` (branch `feature/implementation-playbook`), and the methodologies now live in `knowledge/methodologies/` of the PEB installation. This file is kept for reference.

Type: standard (draft for review: not in force; rule ids are provisional)

A methodology is a short, editable Markdown file that SMEs review and approve.
- It states **what** an implementation achieves, in **which order**, and **what each task produces**.
- It is not a manual. Product behaviour, configuration detail and technical explanations come from the Product Knowledge Base when a playbook is generated.
- The research behind the methodology is kept beside it, in a companion file, so the core file stays readable.

## 1. Files
- **METHODOLOGY-1** **Two files per methodology.**
  - `<id>.md`: the methodology, the single source of truth. Target length is about 100 words per task, so roughly 3,000–5,000 words.
  - `<id>.research.md`: supporting research, organized by task id. It holds:
    - the sources and page references;
    - the product facts behind each `[DOC]` marker;
    - conflicts between sources;
    - technical notes for the authors of playbooks.

  The research file informs SMEs and playbook authors. It is not approved and has no status.
- **METHODOLOGY-2** **One implementation journey per methodology.**
  - A journey may rely on several related product services, for example Administrator, Secure Agents and Data Integration. They are listed in the front matter.
  - Phases are the journey's own. Methodologies never share a phase list for the sake of uniformity.

## 2. Governance
- **METHODOLOGY-3** **Status:** `draft`, then `in-review`, then `approved`.
  - Only SMEs approve. The maintainer records the approvers and the date in the front matter; an AI never does.
  - A playbook may use a methodology that is not approved. Its plan then says so.
- **METHODOLOGY-4** **Version** uses `major.minor`.
  - Changing phases, mandatory tasks, inputs or deliverables is a major change, and it returns the file to `in-review`.
  - Wording and optional guidance are minor changes.
  - A playbook pins the id and version it used.
- **METHODOLOGY-5** **Stable ids.**
  - Formats: `<PREFIX>-P<n>` for phases, `<PREFIX>-T<nn>` for tasks, `<PREFIX>-D<nn>` for deliverables.
  - Ids are never reused. A removed item keeps its id, marked "(retired)".

## 3. Structure
```
--- front matter: id, title, ecosystem, products, prefix, version, status, approved_by, approved_on ---
# <Title> implementation methodology
## 1. Scope            outcome · products and services · scope conditions · assumptions · out of scope
## 2. Principles        at most 8 short lines
## 3. Phases            table: id · phase · purpose · exit criteria
## 4. Tasks             one ### per phase (optional Condition: line), one #### per task
## 5. Adaptation        what playbooks may and may not adapt, beyond the general rules (section 5 here)
## 6. Open questions for SME review
## 7. Change log
```

- **METHODOLOGY-6** **Task block.** Each field is one line, except Activities.

  ```
  #### CDGC-T19 Create domains and subdomains with their stakeholders · mandatory
  Objective: the result in one sentence.
  Condition: (conditional tasks only) a condition checkable from the project context.
  Inputs: CDGC-D18, CDGC-D07, CDGC-D05 (if available); external inputs in words.
  After: (only for an ordering that no input expresses) task ids.
  Activities:
  - 3 to 5 outcome-oriented lines, each ending with its basis marker.
  Deliverables: CDGC-D19 one-line description.
  Done when: observable conditions, and who confirms them.
  Product touchpoints: product tasks, phrased like guide titles.
  ```
  
  Dependencies follow from the inputs: a task depends on the producers of its inputs. Roles and durations are left out, and playbooks add them for their context.
- **METHODOLOGY-7** **Basis markers.** Every activity line and every Done-when condition ends with at least one marker:
  - `[DOC]` for a documented product requirement or behaviour;
  - `[PRACTICE]` for a recommended implementation practice, which is a choice;
  - `[SME]` for an assumption awaiting review. Each `[SME]` marker has a numbered question in section 6.

  Citations and detail go in the research file, under the task id. A practice is never written as a product requirement.

## 4. Classification
- **METHODOLOGY-8** Each task is classified as one of three kinds:
  - **Mandatory:** the product requires it, or the journey's outcome is impossible without it, in **every** scope.
  - **Conditional:** it applies when a stated condition holds, for example "sources are on-premises" or "the scope includes hierarchies".
    Most delivery practices whose need depends on scope belong here.
  - **Optional:** recommended, valuable, and safe to leave out.

  Genuine product prerequisites are strict, so they stay mandatory. Practices adapt to the project.
- **METHODOLOGY-13** **Scope conditions are named once.**
  - Section 1 lists the conditions that decide scope, as `` - `SOURCES` source systems are in scope ``.
  - A task's `Condition:` line, or a phase's, names one of them, for example `` Condition: `SOURCES` ``, or states a condition of its own in words.
  - A phase with a `Condition:` line is a **conditional phase**. All its tasks apply only when the condition holds. Inside the phase, their own classification still applies.
- **METHODOLOGY-9** **Nothing breaks when a task is left out.**
  - A mandatory task's input from a conditional or optional producer is marked `(if available)`.
  - A phase's exit criteria name only deliverables of mandatory tasks. Others are marked `(if produced)`, which covers every id before it in the same clause (up to `;`).
  - A task in a conditional phase counts as conditional for every task outside that phase.
  - Every deliverable has exactly one producer. A deliverable that no task uses is marked `(final)`.
  - Every input names a deliverable that exists, or an external input in words.

  `check-methodology.js` verifies these points, the ids, and the markers.

## 5. Adaptation (general rules, not repeated in each file)
- **METHODOLOGY-10** A playbook may make these changes without approval beyond the plan's:
  - leave out conditional tasks whose condition does not hold;
  - include or leave out optional tasks;
  - choose the scenario, names and examples;
  - set the number of iterations, such as sources, domains or tuning cycles;
  - write the steps inside a task;
  - order the independent tasks within a phase.
- **METHODOLOGY-11** A playbook must not change these:
  - phases and their order;
  - mandatory tasks;
  - inputs and deliverables;
  - the Done-when conditions.

  A plan that needs such a change states it as a **declared deviation**, with its reason, for the user's approval. The methodology file itself never changes this way.

## 6. Writing
- **METHODOLOGY-12** Write in plain English for consultants and SMEs (WRITING.md):
  - generic roles, never people;
  - no customer names;
  - product features named as the product documentation names them;
  - no click-level procedures, field lists, effort estimates or technical explanations, because the Knowledge Base supplies them during playbook generation.
