# Implementation Playbook authoring standard

Type: standard

An Implementation Playbook coaches a person who may have **no prior experience with the product** through a complete implementation. It covers the journey from the first prerequisites and environment readiness through configuration, validation and go-live to ongoing operations.

It is generated from a methodology (METHODOLOGY.md). The methodology decides the phases, tasks, inputs and deliverables. This standard decides how the playbook teaches them. Generation, the template and the creation workflow are added in later milestones of the phase plan. These rules apply to them from the start.

## 1. Purpose and default
- **PLAYBOOK-1** **Beginner-friendly and comprehensive by default.**
  - Every playbook assumes a learner new to the product, and a complete implementation within the methodology's scope.
  - The intake never asks about experience level, implementation depth or environment readiness.
- **PLAYBOOK-2** **Experienced users move freely.**
  - Any task can be opened directly.
  - An optional task or activity can be skipped.
  - An existing configuration can be confirmed as already in place and verified.
  - None of these needs a different playbook.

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
  - every optional task and optional activity, documented so that the learner can discover it, skip it or return to it later. A plan may recommend skipping it for its context; it is never left out.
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

## 4. Progress states
- **PLAYBOOK-8** **Each task and activity has one state.** The states are never confused with each other:

  | State | Meaning | Applies to |
  |---|---|---|
  | Not started | nothing done yet | all |
  | In progress | started, not finished | all |
  | Completed | carried out in this implementation, confirmed by the learner | all |
  | Already in place | existed before, and the learner confirms that they verified it | all |
  | Skipped | the learner chose not to do it | optional tasks and activities only |
  | Not applicable | its condition does not hold for this scope | conditional tasks and phases only |

  Practising in simulation is recorded apart from these states. It never counts as completed or in place.
- **PLAYBOOK-9** **Progress counts the required journey only.**
  - The required journey is the mandatory tasks plus the conditional tasks that apply.
  - Completed and already in place count as done. Skipped and not applicable never count, and never block.
  - Optional work is reported separately, as done, skipped or open.
