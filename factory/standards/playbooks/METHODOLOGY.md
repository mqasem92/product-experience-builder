# Implementation methodology standard

Type: standard

A methodology is a short, editable Markdown file that subject-matter experts (SMEs) review and approve. It says:
- **what** an implementation of a product achieves;
- **in which order**;
- **what each task produces**.

An Implementation Playbook is generated from it (PLAYBOOK.md). A methodology is not a manual. Product behaviour, configuration detail and
technical explanations come from the product's Knowledge Base and official documentation when a playbook is written (PRODUCT-DOCS.md). The
research behind a methodology sits beside it, in a companion file.

## 1. Files and location
- **METHODOLOGY-1** **Two files per methodology, in the installation only:**
  - `knowledge/methodologies/<ecosystem>/<id>.md`: the methodology, the single source of truth. Target length is about 100 words per task.
  - `knowledge/methodologies/<ecosystem>/<id>.research.md`: supporting research, organized by task id. It holds:
    - the sources and page references;
    - the product facts behind each `[DOC]` marker;
    - conflicts between sources;
    - technical notes for playbook authors.

  The research file informs SMEs and authors. It is not approved and has no status.
  - Drafts and approved methodologies sit together, and git history is the audit trail.
  - There is no workspace copy and no other format.
  - Adding or changing a methodology is a data change, never engine code.
- **METHODOLOGY-2** **One implementation journey per methodology.**
  - A journey may rely on several related product services. They are listed in the front matter as services of the methodology's ecosystem in `knowledge/ecosystems.json`.
  - Phases are the journey's own. Methodologies never share a phase list for the sake of uniformity.

## 2. Governance
- **METHODOLOGY-3** **Status:** `draft`, then `in-review`, then `approved`.
  - Only SMEs approve. The maintainer records the approvers and the date (`approved_by`, `approved_on`); an AI never does.
  - A playbook may use a methodology that is not approved. Its plan and its pages then say so.
- **METHODOLOGY-4** **Version** uses `major.minor`.
  - Changing phases, mandatory tasks, inputs or deliverables is a major change, and it returns the file to `in-review`.
  - Wording and optional guidance are minor changes.
  - A playbook pins `methodology:<id>@<version>`.
- **METHODOLOGY-5** **Stable ids.**
  - Formats: `<PREFIX>-P<n>` for phases, `<PREFIX>-T<nn>` for tasks, `<PREFIX>-D<nn>` for deliverables.
  - Ids are never reused. A removed item keeps its id, marked "(retired)". A removed task keeps its heading as `#### <PREFIX>-Tnn Title · retired`, followed by one line saying when and why, and `Deliverables:` naming its deliverables "(retired)"; it is no longer a task, and no input, After line or exit criterion may name it or its deliverables. A playbook plan pinned to the earlier version is re-pinned and approved again.

## 3. Structure
```
--- front matter: id, title, ecosystem, products, prefix, version, status, approved_by, approved_on ---
# <Title> implementation methodology
## 1. Scope            outcome · products and services · scope assessment · scope conditions · assumptions · out of scope
## 2. Principles        at most 8 short lines
## 3. Phases            table: id · phase · purpose · exit criteria
## 4. Tasks             one ### per phase (optional Condition: line), one #### per task
## 5. Adaptation        what playbooks may and may not adapt, beyond the general rules (section 5 here)
## 6. Open questions for SME review
## 7. Change log
```
The id is the file name. The first `<PREFIX>` segment is the methodology's own.

- **METHODOLOGY-6** **Task block.** Each field is one line, except Activities.

  ```
  #### CDGC-T19 Create domains and subdomains with their stakeholders · mandatory
  Objective: the result as one complete sentence ("Access policies are published, so that …"): playbooks show it on its own.
  Condition: (conditional tasks only) a condition checkable from the project context.
  Inputs: CDGC-D18, CDGC-D07, CDGC-D05 (if available); external inputs in words.
  After: (only for an ordering that no input expresses) task ids.
  Activities:
  - 3 to 5 outcome-oriented lines, each ending with its basis marker.
  - Optional: an activity that is safe to skip. [PRACTICE]
  Deliverables: CDGC-D19 one-line description.
  Done when: observable conditions, and who confirms them.
  Product touchpoints: product tasks, phrased like guide titles.
  ```

  Dependencies follow from the inputs: a task depends on the producers of its inputs. Roles and durations are left out; playbooks add them for their context.
- **METHODOLOGY-7** **Basis markers.** Every activity line and every Done-when condition ends with at least one marker:
  - `[DOC]`: a documented product requirement or behaviour;
  - `[PRACTICE]`: a recommended implementation practice, which is a choice;
  - `[SME]`: an assumption awaiting review. Each `[SME]` marker has a numbered question in section 6.

  Citations and detail go in the research file, under the task id. A practice is never written as a product requirement.

## 4. Classification: what is required, and what is optional to execute
- **METHODOLOGY-8** Each task is one of three kinds:
  - **Mandatory:** the product requires it, or the journey's outcome is impossible without it, in **every** scope. Genuine product prerequisites are strict.
  - **Conditional:** it applies when a stated condition holds, for example "sources are on-premises" or "the scope includes hierarchies". Most delivery practices whose need depends on scope belong here.
  - **Optional:** recommended and safe to skip. **Optional means optional to execute, not optional to include.**
- **METHODOLOGY-9** **Nothing breaks when a task is skipped or does not apply.**
  - A mandatory task's input from a conditional or optional producer is marked `(if available)`. The same holds for a conditional task's input from an optional producer.
  - A phase's exit criteria name only deliverables of mandatory tasks. Others are marked `(if produced)`, which covers every id before it in the same clause (up to `;`).
  - A task in a conditional phase counts as conditional for every task outside that phase.
  - Every deliverable has exactly one producer. A deliverable that no task uses is marked `(final)`.
  - Every input names a deliverable that exists in the same or an earlier phase, or an external input in words.
  - There is no dependency cycle.
- **METHODOLOGY-13** **Scope conditions are named once.**
  - Section 1 may list the conditions that decide scope, as `` - `SOURCES` source systems are in scope ``.
  - A task's or a phase's `Condition:` line names one of them (`` Condition: `SOURCES` ``) or states its own condition in words.
  - A phase with a `Condition:` line is a **conditional phase**: all its tasks apply only when the condition holds, and inside it their own kind still applies.
- **METHODOLOGY-15** **Scope assessment: are we using another capability, or implementing another solution?** (owner direction, 2026-12-19)
  - Section 1 classifies what the methodology touches. **Core**: the capabilities that achieve the primary implementation objectives. **Supporting**: capabilities of other products or services needed for a specific objective of this implementation, with only the configuration and integration that objective needs. **Separate implementations**: adjacent products or solutions with their own substantial objectives, configuration lifecycle, operating model, deliverables or adoption journey; they get their own methodology and playbook, and a playbook may recommend them in What's next (PLAYBOOK-50).
  - Decide with judgment and evidence, never by product names, licensing boundaries or the number of services involved. A methodology may cover several products when its requested scope explicitly requires that.
  - The same question applies when planning, authoring and reviewing a playbook: work that starts implementing a separate solution is moved out, keeping only the integration the current objective needs.
- **METHODOLOGY-14** **Optional activities.**
  - An activity that is safe to skip starts with `Optional:`.
  - A task keeps at least one activity that is not optional.
  - A Done-when condition never depends on an optional activity.

`factory.js methodology check` verifies METHODOLOGY-1 to METHODOLOGY-9, METHODOLOGY-13 and METHODOLOGY-14, the ids and the markers. Its errors stop a playbook plan. Its warnings are for the maintainer and SMEs.

It also simulates scopes: all conditions true, all false, and each condition alone true or false.
- A condition that only names a task ("CDGC-T12 applies") follows that task.
- A required task that would lose an input in a simulated scope is a warning. Conditions written in words may imply each other, which only SMEs can confirm. The fix is to confirm the implication, or to mark the input `(if available)`.

## 5. Adaptation (general rules, not repeated in each file)
- **METHODOLOGY-10** A playbook may do these things without approval beyond its plan's:
  - mark conditional tasks and phases whose condition does not hold as not applicable;
  - recommend skipping optional tasks or activities for its context. They stay in the playbook;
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
  - no click-level procedures, field lists, effort estimates or technical explanations; the Knowledge Base supplies them, and PLAYBOOK.md sets their depth.
