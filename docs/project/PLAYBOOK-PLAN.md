# Implementation Playbook phase plan

Type: state (the active phase plan; moves to the history folder on acceptance)

The owner authorized the phase on 2026-12-18 as a scoped exception to the Feature Freeze. Each milestone needs the owner's acceptance
before the next one starts. Work happens on the branch `feature/implementation-playbook`.
- It merges into `main` only after P4 is accepted, and then after each accepted milestone.
- Nothing is committed, pushed or merged without the owner's explicit authorization.

## Goal
The Implementation Playbook is the third experience type, beside Presales Demos and Interactive Guides. It is generated from an approved
implementation **methodology**, with these features:
- progressive outcomes;
- connected deliverables;
- a Case File;
- guided practice from the Guide library.

It is product-agnostic and data-driven: a new product's methodology is a data addition, never engine code.

## Accepted foundations
Since P1, the methodology standard and both methodologies are in the installation. The external prototype folder was removed at the V1 closure cleanup (2026-12-20); nothing outside the repository and the workspace is needed any more:
- **UI/UX:** the production playbook template (`factory/runtime/themes/playbook/`) is the design baseline: V3 (accepted in P4) over Concept A3 (accepted 2026-12-18). The concept prototypes were retired. Design exploration is closed.
- **Foundations** (PLAYBOOK-FRAMEWORK, CREATION-WORKFLOW, METHODOLOGY-STANDARD, ARCHITECTURE-PROPOSAL) and the GLO validation fixture are records in the documentation history (`playbook-foundations`); the standards in `factory/standards/playbooks/` and the methodologies in `knowledge/methodologies/` supersede them. The draft 0.1/0.2 methodologies and `check-methodology.js` (replaced by `factory.js methodology`) were retired.
- **The V1 playbooks** (Northgate Bank, general; Najmat Towers, customer-inspired) are in the real workspace: `experiences/general/informatica/playbooks/cdgc-implementation` and `experiences/tawal/informatica/playbooks/telecom-infrastructure-cdgc`, with their practice guides, sources and review evidence (`_internal/review/`); the accepted revisions (Northgate r015, Najmat r011) are their history `r001`.

## Decisions (owner, 2026-12-18)
1. **Methodologies live in the installation only:** `knowledge/methodologies/<ecosystem>/<id>.md` and `<id>.research.md`, versioned in git.
   - Drafts and approved methodologies sit together. Their status is in the front matter, and git history is the SME audit trail.
   - There is no workspace methodology library.
   - Adding or changing a methodology is a data change, never engine code.
2. **Practice uses one composed practice guide per playbook.** The existing guide composition builds it (collection mode, shared assets, optional business context), and it loads only when Practice Mode first opens. Guides as built are never embedded one by one.
3. **Branch policy:** `feature/implementation-playbook`, merged into `main` after P4 is accepted.
4. **The first validation is a general CDGC playbook covering the full first wave,** with nearly every conditional task included.
5. **Defaults:**
   - one authoring subagent per phase, at most four in parallel (amended by decision 26: up to seven phase authors plus the practice context author, concurrency chosen by size, complexity, capacity and cost);
   - the CDGC scenario aligned with its Guide References (Northgate Bank) where it fits; alignment is preferred, not mandatory;
   - no guide runtime change: a practice bridge added by the playbook build to its copy of the practice page reports the place and completion for both packages (P3);
   - packaging measured in P3: one file by default, a folder package on request. Confirmed at the P3 closure (decision 18).
6. **Draft methodologies** may be used for development and testing, with their status shown.
7. **Missing product knowledge** goes through the existing knowledge ecosystem.
8. **Customer playbooks are private project experiences,** never on the Hub or in bundles. (Amended by decision 24: customer-inspired playbooks, fictional organizations, no project documents.)

## Decisions added at P1 (owner, 2026-12-18)
9. **A comprehensive implementation coach for a beginner, by default.**
   - It covers prerequisites and environment readiness, configuration, validation, go-live and operations.
   - The intake asks nothing about experience level, depth or readiness.
   - Experienced users open tasks directly, skip optional work, or confirm an existing configuration as verified (PLAYBOOK-1, PLAYBOOK-2).
10. **Depth by kind of work** (PLAYBOOK-3 to PLAYBOOK-5):
    - external prerequisites: requirements, dependencies, responsibilities and readiness checks;
    - platform foundation: actionable setup;
    - product implementation: detailed instructions, decisions, alternatives, validation and troubleshooting.

    Every task covers what, why, how, when and how to verify, backed by evidence. Guide availability never decides coverage or depth. These rules live in the authoring standard, not in methodology files.
11. **Optional means optional to execute, not optional to include** (METHODOLOGY-8, METHODOLOGY-9, METHODOLOGY-14, PLAYBOOK-6 to PLAYBOOK-9).
    - Mandatory tasks form the required journey.
    - Conditional tasks state their applicability and join the required journey when it holds.
    - Optional tasks and optional activities are always included, can be skipped, and never block the required journey.
    - Progress counts the required journey only.
    - The six progress states of P1 were replaced at P2 (decision 14).
12. **Regression scope.** The engine tests, plus focused rebuilds and checks of representative healthy Demo, Guide and Composed Guide outputs.
    - The existing customer demos and other historical test outputs are not repaired or revalidated in this phase.
    - The P0 findings are recorded as L-141 to L-144.

## Decisions added at P2 (owner, 2026-12-18)
13. **A personal implementation coach.** A beginner follows the playbook alone, from prerequisites through implementation and verification. The experience is intuitive, self-explanatory and lightweight, with no project-management complexity (PLAYBOOK-1).
14. **The simplest progress model** (PLAYBOOK-2, PLAYBOOK-8, PLAYBOOK-9, PLAYBOOK-11).
    - The learner sets one fact per task: complete, or not. One "Mark as complete" action covers work done now and configuration already in place, and it can be undone.
    - Moving past a task leaves it incomplete. Navigation, reading and opening a practice guide never complete anything.
    - Optional tasks stay visible and documented, each with a short explanation of when and why it is needed, and never block the required journey.
    - "Not applicable" comes from the plan's scope, not from the learner.
    - Practice in simulation is a separate record (P3) and never counts as completion.
    - There are no status selectors, readiness questionnaires, verification forms or extra decision points.
15. **Personalization happens at generation time** (requirement R3).
16. **Deferred:** runtime data entry and an interactive implementation workbook.
17. **The P2 design direction is approved** (refinement round). Completion is task-level (the task header and the wrap-up; the footer only moves between steps); a labelled plan sidebar; only in-scope phases are numbered; Next follows the required tasks; the worked example shows the whole deliverable from step 1 and says exactly which step adds what. Preserve it; no further design round.

## Decisions added at the P3 closure (owner, 2026-12-18)
18. **Packaging: one file by default** (`single`), the existing folder package (`--package folder`) on request; no other packaging option. Measured in Chrome, Edge and Firefox (file://, single runs): every run passed (place kept, resume, Back, no network requests). A 16 MB playbook opens in 0.7–0.9 s in both packages; the first practice launch takes 2.0–2.8 s as one file and 1.6–2.0 s as a folder (50 MB: 3.3–4.4 s and 2.5–2.8 s); switching guides 1.6–3.3 s in both. One file cannot be separated from its practice and is the simplest to hand over; the folder saves about a second at first launch and a third of the memory (Chrome 16 MB: 575 against 394 MB while practising), which matters only for very large practice collections.
19. **The GLO methodology draft stays a validation fixture outside the installation** (since 2026-12-20 a record in the documentation history, `playbook-foundations/glo-fixture`). It is a renumbered subset of `informatica-cdgc` made to test practice on a small playbook; installing it would duplicate that methodology's tasks as a second source of truth.
20. **Concept A3 is the accepted design direction** for the Implementation Playbook (visual identity, appearance, navigation, task and step structure, notes, instruction language, practice presentation, progressive disclosure). P3.5 brings it into the production engine; the review findings A–F of A3 are its acceptance criteria.

## Decisions added at the P3.5 planning (owner, 2026-12-18)
21. **A minimal deliverables view replaces the Case File.** A3's per-step results and task Outcome replace the cumulative "This step adds" sheet (decision 17). The Playbook menu offers one "All deliverables" view that lists every task's outcome in one place; nothing else of the P2 Case File is kept.
22. **One more learner fact: answers to step applicability questions** (amends decision 14 and PLAYBOOK-8). An answer only shows or hides that step's work and the criteria tied to it. It never counts as progress, completes or blocks anything; task applicability stays decided by the plan.
23. **Durations are optional authored estimates.** A task may give an estimate (`minutes`); the homepage total shows only when every required task has one. P4 authors justify each estimate.

## Requirements recorded at the P1 closure (owner, 2026-12-18)
- **R1. Resolved scope validation (P2 plan check, used by P4).**
  - The plan's resolved scope is validated before generation (PLAYBOOK-10).
  - Every input of a required task needs one of these: a producer that is required in that scope, an "(if available)" marking, or an explicitly defined external source.
  - It is built on `methodology.js` `resolve()`.
  - The methodology check's scope warnings stay visible. They are recorded as SME questions: CDGC Q18 and Q19, Customer 360 question 17. Genuine dependencies are never weakened to remove a warning.
- **R2. Methodology-scoped Knowledge Base search (P4).**
  - `factory.js knowledge search "<words>" --for methodology:<id>` and `knowledge read <ref> --for methodology:<id>`.
  - Only the Knowledge Bases of the methodology's products are searched, as `--for <item>` does today for recordings, references and outputs.
  - Playbook authors and the playbook pack use it. Approved at the P1 closure; not implemented yet.

- **R3. Generation-time discovery and personalization (P4; amended by decision 24).**
  - One natural-language request produces a comprehensive playbook, and Claude takes responsibility for discovery and personalization.
  - Claude reuses customer profiles and existing context. There is no project-document intake (decision 24): context comes from the conversation and from research.
  - It analyses what is supplied before asking anything.
  - It researches and proposes business domains, organizational context, technology landscapes and implementation scenarios when they help.
  - It keeps supplied information, researched facts, illustrative scenarios and assumptions apart.
  - It asks only essential questions that materially change the implementation and that the available context cannot resolve. There is no mandatory questionnaire and no separate discovery-question framework, unless a genuine architectural need appears.
  - The user reviews and approves one consolidated plan.
  - The technology landscape shapes the instructions, prerequisites, configuration procedures and verification guidance, based on reliable product knowledge.

## Architecture
**Reused unchanged:**
- intake (INTENT.md), context profiles, document extraction;
- Knowledge Bases and `knowledge search --for`, product concepts;
- the library and its coverage search;
- guide composition (collection mode and business context);
- the writing, business-content and privacy checks;
- the ecosystem registry and branding;
- revisions, memo and metrics;
- `runtime/check.js` with a theme `check.js`.

**Extended (additive only):**
- `platform/layers.js`: a `playbooks` domain at the guides and demos level, so the layers test keeps the three domains apart.
- `platform/paths.js`: the logical ids `playbook-output:` and `methodology:<id>@<version>`.
- `library/manifest.js`: the `playbook-output` kind.
- `cli/approve.js`: the playbook plan.
- `bundle`: refuses playbook outputs.
- `doctor`: understands the new kinds.

**New:**
- factory/knowledge/methodology.js: the parser and check.
- factory/playbooks/: plan, skeleton, pack, build, outputs and refine.
- factory/runtime/themes/playbook/ and a light playbook runtime, from C3.
- factory/cli/playbooks.js.
- factory/standards/playbooks/: METHODOLOGY.md and PLAYBOOK.md.
- the skill implementation-playbook.
- a playbook contract in docs/contracts.

**How the domains meet.** The playbook domain never calls guide code. The CLI orchestrates the practice guide as an ordinary guide output, and the playbook pins the built output by its logical id.

**Generation:**
1. intake;
2. plan (code: scope conditions and coverage; AI: scenario and brief);
3. approval;
4. `playbook pack` (code: skeleton, Knowledge Base passages fetched once);
5. shared names (main session), with the practice composition built beside them;
6. phase authors, in parallel;
7. `build --check`;
8. one review and browser-check round, then one correction batch.

**Progressive outcomes** are typed deliverable blocks: table, list, fields and text. Each step's stage is a cumulative change set.

**Targets, to measure:**
- about 30–40 minutes of generation after approval for the general CDGC playbook;
- a main file of about 2 MB at most, without practice.

## Decisions added at the P4 approval (owner, 2026-12-19)
24. **P6 is removed in its former form; general, industry and customer-inspired creation are one P4 workflow** (CREATION.md 1). Project-document intake is removed. Customer research, anonymization (customer-inspired, never customer-represented), privacy enforcement and the Hub and bundle refusal are kept. P5 stays (MDM Customer 360 healthcare and cross-product portability).
25. **COMMUNICATION.md** is a shared standard, applied to playbook creation first; its adoption by the other workflows is a separate later milestone.
26. **Concurrency** (amends decision 5): up to seven phase authors plus the practice context author; the number is chosen by size, complexity, capacity and cost, not fixed.
27. **The research file may record verified factual findings and their sources** (informatica-cdgc.research.md); the methodology stays a draft; subjective SME questions are never resolved as facts; conflicts are recorded.
28. **P4 validation: two playbooks.** A general CDGC playbook (Northgate Bank, fictional; Oracle, SQL Server, Snowflake, Power BI and an integration layer for lineage) and a customer-inspired telecom-infrastructure playbook (a fictional organization, the customer never named), both in an isolated review workspace.
29. **Material and editorial changes.** A refinement reports per task whether what the learner configures changed (material: the learner's completion is asked again) or only the wording (editorial: progress kept), by a fingerprint of the instruction markup (PLAYBOOK-35).

## Decisions added at the P4 acceptance (owner, 2026-12-19)
29. **P4 accepted as Implementation Playbook V1:** design, experience, architecture and creation workflow. Merged into `main` after the full regression; non-critical improvements and the remaining knowledge gaps go to the backlog.
30. **A preview capability that the documentation says is not supported in production stays out of production scope** until production support is confirmed; its guidance stays available for evaluation on its own implementation path (Najmat: `erp-scope`, example `defer`).

## Milestones
| # | Scope | Acceptance |
|---|---|---|
| P0 | Branch; production baseline recorded and validated | **Accepted 2026-12-18** |
| P1 | Methodology Library: parser and check in the engine, `methodology list\|show\|check`, the standards METHODOLOGY.md and PLAYBOOK.md in `standards/playbooks/`, both drafts installed | Both check OK; negative fixtures; a synthetic non-Informatica methodology works with no code change. **Accepted 2026-12-18** |
| P2 | Playbook schema, skeleton, C3 theme and runtime, Case File, stages, build and browser checks, on a hand-authored synthetic fixture | Owner's visual acceptance of C3 parity; tests for conditional scope, dependencies and persistence. **Accepted 2026-12-18** (with the refinement round and two corrections) |
| P3 | Practice: coverage, the composed practice guide, the Practice Mode host, completion, packaging measured both ways in Chrome, Edge and Firefox | Packaging decided from the measurements; guide outputs unchanged against the baseline. **Accepted 2026-12-18** (one file by default, decision 18) |
| P3.5 | A3 production integration: the accepted A3 experience in the playbook template, runtime, contract, checks and standards (rendering and validation only; authoring and generation stay in P4) | A3 parity on Northgate content, the FieldFlow fixture and a large methodology fixture; review findings A–F; P0 regression unchanged; owner's visual and functional acceptance. **Accepted 2026-12-18** (the experience; Northgate review content is not a P4 deliverable) |
| P4 | General, industry and customer-inspired creation in one workflow (decision 24); COMMUNICATION.md; creation workflow skill, plan and approval, pack, authors, review, refinement, output lifecycle; **general CDGC playbook**. Authors and the review follow PLAYBOOK-16 to PLAYBOOK-21, including scope-neutral unconditional text (PLAYBOOK-21: objectives and outcomes hold for every applicability answer; conditional requirements only in the conditional step and its criteria) | Owner's acceptance; performance report; then merge into `main` |
| P5 | **MDM Customer 360 healthcare** industry playbook; registry entries for its services | No engine change needed; acceptance; performance report |
| Close | SOLUTION-GUIDE, USER-GUIDE, CURRENT-STATE, contract, ROADMAP, CLAUDE.md task table | Full regression |

**Regression in every milestone:**
- `npm test`, including the layers test;
- a rebuild of the P0 representative guides and demos in a temporary workspace copy (`FACTORY_WORKSPACE`), compared by hash with the baseline;
- `factory.js check` on them.

## P3.5 (accepted 2026-12-18)
Bring the accepted A3 experience into the production engine: rendering, validation, fixtures and checks. Authoring and generation of the richer content stay in P4. Reference: Concept A3 (design and interaction only; its hard-coded content and data patches are not carried over; the prototype was retired at the V1 closure cleanup).
- **Content model, `playbook` schema v2** (no v1 outputs need migrating): instruction markup in text fields (`{app}{nav}{btn}{field}{val}{opt}{see}{v:key}`, `?key:`); `step.repeat` (items with their values); `prerequisites[]` on tasks and steps with an optional `setup` procedure; `step.applies` (a learner-answered applicability question with the scenario's answer); `step.decision` (the scenario's choice among `alternatives`); `done` items optionally tied to a conditional step; optional note anchors (`at`: an action number) on `tip`, `troubleshoot` and `scene`; a `tree` deliverable block; optional `practice.note` (differences the index cannot see); optional `task.minutes` (decision 23). Everything else is derived: step labels, Before you start from inputs, applications from markup, repeat wording, practice values from the collection index, in-step and outcome results from step-tagged elements, scenario-only marks from the learner's answers.
- **Learner state v2** (same key): `complete`, `answers` (applicability, never progress), `pending` (a completed task whose answer added work: finding B), `items` (selected repeat item: finding C), `practice`, `at`. Appearance in `peb-playbook-look:<brand>`.
- **Template:** theme.css rewritten as the A3 token system (accent derived from the ecosystem brand, curated presets, light, dark and system, logo plate); theme.js evolved (model, state, addressing, settle and practice host kept; renderers replaced); `sources` stripped from the built page.
- **Deliverables view** (decision 21): one Playbook menu view listing every task's outcome, built from the existing deliverable blocks.
- **Practice:** the A3 strip and return bar; skipped-chapter recovery from the existing index; the bridge forwards an Escape the guide did not use (`{type:'key'}`); guide outputs unchanged.
- **Accepted 2026-12-18** with the owner's two final findings fixed (the drawer closed when the window widens; scope-neutral unconditional text, PLAYBOOK-21). Deferred to P4: authoring to the new content elements (PLAYBOOK-16 to PLAYBOOK-21), re-authoring the Northgate tasks 3 to 6 if Northgate is reused, a screen-reader review.
- **Acceptance:** findings A–F (optional tasks never in progress or next; a pending scope decision survives reload; resume keeps the repeat item; Escape from the simulation; practice integrity; responsive and large methodologies); check.js rewritten for the A3 page; FieldFlow extended to every new element; a synthetic vendor-free 8-phase, about 38-task fixture; Northgate converted outside the repository; P0 regression unchanged; owner's visual and functional acceptance.

## P0 baseline
The P0 baseline (rebuild hashes and its `regress.sh`) and the V1 closure regression logs are validation records in the documentation history (`regression/`), described in VALIDATION-BASELINE (Implementation Playbook V1). A later phase compares against a fresh copy of the real workspace, as the V1 closure did.
