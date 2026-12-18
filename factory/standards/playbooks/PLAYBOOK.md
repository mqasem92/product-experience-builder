# Implementation Playbook authoring standard

Type: standard

An Implementation Playbook coaches a person who may have **no prior experience with the product** through a complete implementation. It covers the journey from the first prerequisites and environment readiness through configuration, validation and go-live to ongoing operations.

It is generated from a methodology (METHODOLOGY.md). The methodology decides the phases, tasks, inputs and deliverables. This standard decides how the playbook teaches them. Generation, the template and the creation workflow are added in later milestones of the phase plan. These rules apply to them from the start.

## 1. Purpose and default
- **PLAYBOOK-1** **A personal implementation coach: beginner-friendly and comprehensive by default.**
  - Every playbook assumes a learner new to the product, and a complete implementation within the methodology's scope.
  - A beginner can follow it alone, from the prerequisites through implementation to verification.
  - The intake never asks about experience level, implementation depth or environment readiness.
  - The experience stays intuitive, self-explanatory and lightweight.
  - It has no project-management features: no assignments, due dates, status workflows, sign-off forms, readiness questionnaires or verification forms.
- **PLAYBOOK-2** **Experienced users move freely.**
  - Any task can be opened directly, and the learner can move past a task without completing it.
  - Something already configured is simply marked complete.
  - None of these needs a different playbook or an extra question.

## 2. Depth: what, why, how, when, and how to verify
- **PLAYBOOK-3** **Every task tells the learner five things:**
  - what to do;
  - why;
  - how;
  - when it applies;
  - how to verify the result.

  Depth follows the kind of work:
  - **External prerequisites** (licences, network access, accounts, systems owned by others): the requirement, its dependencies, who is responsible, and how to verify readiness. They are not step-by-step instructions for systems outside the product.
  - **Platform foundation** (organizations, users, roles, runtime environments, connections): actionable setup and configuration guidance.
  - **Product implementation:** detailed practical instructions, with:
    - the configuration decisions to make;
    - the relevant alternatives and when to choose each;
    - how to validate the result;
    - troubleshooting of the problems that commonly occur, where they matter.
- **PLAYBOOK-4** **Evidence-backed.**
  - Product behaviour, settings, limits and procedures come from the product's Knowledge Base and official documentation (PRODUCT-DOCS.md), cited in the task's sources.
  - The methodology's research file shows where to look.
  - A recommended practice is presented as a recommendation, never as a product requirement (METHODOLOGY-7).
  - What the sources do not establish is not written as fact.
- **PLAYBOOK-5** **Guide availability never decides coverage or depth.**
  - Every task and activity of the methodology's scope is taught whether or not an Interactive Guide covers it.
  - Where a guide covers a product activity, guided practice is offered beside the written instruction, never instead of it.
  - Where no guide exists, the written instruction is complete enough to perform the activity in the product.
  - The learner never sees a notice that a guide is missing. Coverage is reported only in the plan and the generation report.

## 3. Mandatory, conditional and optional
- **PLAYBOOK-6** **What a playbook contains** (METHODOLOGY-8):
  - every mandatory task, as part of the required journey;
  - every conditional task with its applicability criterion stated. It belongs to the required journey when its condition holds for the scope, and is shown as not applicable otherwise;
  - every optional task and optional activity, fully documented so that the learner can discover it, skip it or return to it later. Each optional task says in one or two sentences when and why someone needs it. A plan may recommend skipping it for its context; it is never left out.
- **PLAYBOOK-7** **Optional work never blocks the required journey.**
  - Completing a phase, a task or the implementation never requires an optional task or activity.
  - Inputs from optional work are used when available (METHODOLOGY-9).
- **PLAYBOOK-10** **The resolved scope is validated before generation.**
  - Once the plan decides which conditions hold, every input of every required task needs one of these:
    - a producer that is required in that scope;
    - an "(if available)" marking;
    - an explicitly defined external source.
  - An input without one of these stops the plan. It is never left to a warning.
  - The methodology check's scope warnings (METHODOLOGY-9) are the open questions that this validation settles for one concrete scope.

## 4. Progress: one action, no status selectors
- **PLAYBOOK-8** **The learner completes a task with one action.**
  - "Mark as complete" is available on every task, whether the learner did the work now or it was already in place, and can be undone.
  - Moving to another task never completes anything, and neither does reading a task or opening a practice guide.
  - There are no other learner-set states: no "skipped", "in progress" or "already in place" selectors.
  - The learner keeps one more fact, apart from completion and never counted as it: a practice guide finished in simulation (Practice Mode).
  - "Not applicable" is not a learner state for a task. The plan decides it from the scope (PLAYBOOK-6).
  - **Amendment (decision 22):** a step may ask the learner whether it is part of their work (`applies`: one plain question, what Yes means, help when unsure, the scenario's own answer). The answer only shows or hides that step's work and the "done when" conditions tied to it. It never counts as progress, never completes or blocks anything, and never changes a task's applicability. Use it only for work that depends on a fact of the learner's organization the plan cannot decide (for example, whether part of the content is restricted); the task keeps at least one step that always applies. When an answer adds work to a completed task, the learner chooses: reopen it, or keep it complete.
- **PLAYBOOK-9** **Progress counts the required journey only.**
  - The required journey is the mandatory tasks plus the conditional tasks that apply.
  - Optional tasks are counted apart and never block the journey or its completion.
  - Progress and the learner's place are kept in the browser and restored when the playbook is opened again.
- **PLAYBOOK-11** **Examples and the learner's own results are never confused.**
  - Worked examples and deliverables are labelled as the scenario organization's example.
  - A completed task says that the learner completed it, and when.
  - The playbook holds no data of the learner's own: there is no data entry in this version.
  - It never claims that anything happened in the product. Practice in simulation is named as practice.

## 5. How a task reads
- **PLAYBOOK-16** **The instruction language: name what the learner meets in the product, the same way everywhere.**
  - Mark each thing by its kind: `{app:}` an application, `{nav:A > B}` a place to go, `{btn:}` a button or link, `{field:}` a field or section, `{val:}` a value to enter, `{opt:}` an option to choose, `{see:}` what the product shows when it worked, `{v:key}` the current item's value in a repeated step. `**bold**` is for a concept worth emphasis, never for a control.
  - Titles carry no markup. The template draws each kind consistently and derives the legend (How to read instructions) from the playbook's own first example of each kind.
  - The lead is the first paragraph of the instruction: one or two sentences on what the step achieves. Later paragraphs explain.
- **PLAYBOOK-17** **Before you start: what to bring and what must be in place.**
  - What to bring is derived from the task's inputs and outside inputs; it is never written twice.
  - A prerequisite is a fact the learner can check ("You can create domains"), with how to tell, and either what to ask for or a short setup of its own (who can do it, minutes, parts). Put a prerequisite on the step that needs it when only that step does; list several in the order they must be done.
  - Product facts in prerequisites and setups follow PLAYBOOK-4.
- **PLAYBOOK-18** **Repeated work is written once.**
  - When the same actions apply to several items of the worked example (domains, territories), write them once with `repeat` and `{v:}` values; the learner moves through the items as tabs. The items are the worked example's, so their values appear in the task's deliverables.
  - Actions that differ per item are guarded with `?key:`; work that does not need per-item values is a single line naming the items.
- **PLAYBOOK-19** **Notes stand beside the line they explain.**
  - Why it matters, tips, troubleshooting and the scenario's voice are margin notes. Anchor a note to the action it explains (`at`); without an anchor it stands beside the lead (troubleshooting beside the check).
  - Keep a note to a few sentences; a note never carries a step the learner must do.
- **PLAYBOOK-20** **Time and the worked example in one place.**
  - `minutes` on a task is an honest estimate of the work, including workshops. The overview totals it only when every required task has one.
  - All deliverables (Playbook menu) shows every task's outcome as the scenario's worked example, beside which tasks the learner marked complete (decision 21). It is not a record of the learner's own work (PLAYBOOK-11).
- **PLAYBOOK-21** **Unconditional text holds for every answer.**
  - A task's `objective`, the outcome text and every `done` item without a `step` stay true whatever the learner answers to the task's applicability questions (`applies`). Write "…, and access restricted where your organization needs it", not "…, and customer records restricted".
  - Conditional requirements belong only in the conditional step's instructions and in `done` items tied to that step (`{ text, step }`); the page shows or hides them with the answer.
  - The scenario's worked example may still show the scenario's own answer (for example a restricted domain): it is marked as the scenario's and never stated as the learner's outcome.
  - The check cannot judge meaning; the author (P4) and the review verify it for every task with an `applies` step.

## 6. Guided practice
- **PLAYBOOK-12** **Practice rehearses a step; the step stays complete without it.**
  - A product step may link one guide of the playbook's practice guide (contract section 5), with one or two sentences on what the learner rehearses and how it prepares the step.
  - The instruction never mentions guides, simulations or practice: the template presents practice, and the written instruction is complete enough to do the work without it (PLAYBOOK-5).
- **PLAYBOOK-13** **Relevance decides, never availability.**
  - Link a guide only when it teaches what the step asks the learner to do in the product. A loosely related guide is not linked because it exists.
  - A guide that teaches only a later part of the step's activity starts at that chapter.
  - Practice coverage (links, product touchpoints, product steps without practice) is for the author, in the check and the build. The learner never sees a missing guide.
- **PLAYBOOK-14** **One practice guide per playbook, built by guide composition.**
  - The practice guide is a collection of the linked guides, from approved Guide References, with no guide that no step links.
  - When the playbook's scenario differs from the guides' sample values, the existing guide business context can personalize the practice guide; no other personalization mechanism is used. Otherwise the template tells the learner which values are the simulation's own and which match the worked example, and the link's `note` (at most 30 words) says what else differs, such as the simulated environment's own users or roles.
- **PLAYBOOK-15** **Practice is a separate record.**
  - Opening a guide records nothing but the learner's place and the parts seen. A guide counts as practised when its completion page is reached after every part from the linked one was seen; a learner who skipped parts is offered the first missing one and can always return.
  - Practice never completes a task and never changes progress; practising again never undoes completion.
