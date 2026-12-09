# Interactive Guide Lifecycle Completion (GLC) — Master Implementation Plan

Approved scope: user, 2026-12-09 (Phase 1 of the revised roadmap). One implementation cycle (SI + C4), then a separate
user-led end-to-end acceptance test with a new CDGC Subdomain recording. **Accepted by the user on 2026-12-09**, including the closure cycle after the 12-concern review (docs/project/CURRENT-STATE.md).
This file is now a record.

## Audit: what exists and is reused (no parallel architecture)
| Need | Existing mechanism (reused) | Gap closed by GLC |
|---|---|---|
| One searchable library of both reference kinds | `library.js` (derived on every call, demos + guides, metadata, dependents) | all-words filter only → ranked, stem-based discovery incl. goals, also-known-as, catalog candidates |
| Guide coverage, prerequisites, plan, approval | `guides/compose.js` (list, check, pack; approval pinned to revisions) | intent fields (business area, assumed context, separate deliverables), plan diff vs the approved plan, alternatives for missing tasks, product coherence note, incremental re-pin |
| Demo discovery and selection | `standards/demos/CUSTOMER-DEMO.md`, `customize.js library`, selection approval | unchanged (only the shared intake rules point to it) |
| Customer research | `customers/<slug>/customer.json` (shared), customer worlds | unchanged |
| Refinement with validation and history | `guide-refine.js` (references: work copies, validate, promote, history) | outputs had none → same pattern on guide outputs |
| Output-specific learner layer | the C3 overlay of `build-guide.js prepare` (derived story + guide + map, validated like the reference) | task edits of an output feed that overlay (references never change) |
| Validation reuse | memo stamps keyed by content (overlay key) | — |

## Design decisions
1. **Shared intake standard** `factory/standards/shared/INTENT.md`: deliverable type from the user's words (never redirected
   silently; ask only when genuinely ambiguous), provided fields never asked again, path-specific essentials
   (Guides: tasks or objective only; customer vs general stated as an editable assumption in the plan; business area
   optional; duration estimated; Demos: CUSTOMER-DEMO.md discovery unchanged), semantic selection by the AI over the
   ranked library, one consolidated editable plan, separate deliverables proposed when capabilities do not form one
   journey. Guide and Demo business logic stay in their own standards.
2. **Output-owned artifacts** (`outputs/guides/<owner>/<guide>/_internal/`): `compose/request.json`, `pins.json`,
   `composition.json`, `context/context.json` and new **task edits** `tasks/<reference-id>/{story,guide}.json` +
   `edit.json` (base revision). Task edits replace the reference's story/learner layer for this output only; the guide
   context is derived on top of them; validation is unchanged (prepare overlay). A task edit is tied to the pinned
   reference revision: a re-pin requires re-basing it (reported, never silent).
3. **Output revisions**: every successful build records the artifacts that produced it in `_internal/history/rNNN/`
   (deduplicated by content). Rollback restores a revision's artifacts and rebuilds with full validation (a new
   revision). The last validated `guide.html` is only replaced by a build that passed.
4. **Output refinement** (`guide output refine`): prepare (work copies of composition, context and the tasks in scope +
   a targeted brief) → AI edits work files only → `--apply --check` (files swapped in, full composed check, always
   swapped back) → `--apply` (validated build, revision recorded; on failure the previous files are restored). Task
   selection and order go through the plan (management), because they need the user's approval.
5. **Output management** (`guide outputs`, `guide output <dir>`, `history`, `rollback`): status from the artifacts,
   pins, references and history; plan updates through `guide compose check` (diff vs approved plan) → approval →
   `guide compose pack` (unchanged references keep their pins without re-verification) → composition/context updates →
   build.

## Stages
| # | Stage | Checkpoint | Status |
|---|---|---|---|
| 0 | F1 closure (fixtures, workaround keys, obsolete artifacts, cache budgets, docs) | npm test; Saudia rebuild byte-identical | done |
| 1 | Output artifacts, task-edit overlay, revisions (`guides/outputs.js`, build-composed, build-guide `--context`, context.derive) | unit tests; existing outputs check unchanged | done |
| 2 | Output refinement (prepare/apply/check/discard) | functional check on a temporary output copy (removed after) | done |
| 3 | Output management (list, inspect, history, rollback, plan diff, incremental pack) | unit tests; list/inspect on the 3 outputs | done |
| 4 | Shared intent and discovery (INTENT.md, ranked library discovery, request intent fields, alternatives, product coherence) | unit tests; compose check on existing plans | done |
| 5 | Skills, standards, architecture and user docs; readiness checklist | consistency scan | done |

## Execution log
- Stage 0 done (2026-12-09): see docs/project/CURRENT-STATE.md "F1 closure".
- Stage 1 done: `factory/guides/outputs.js` (task edits, overlay, artifacts, revisions, rollback, status); build-composed
  uses the overlay for every task (task edits, then the context), refuses task edits for another revision, records a
  revision after each validated build; build-guide `--context` takes task edits; `context.derive(c, ref, edits)`.
- Stage 2 done: `guide output refine` prepare / `--apply --check` / `--apply` / `--discard` (swap with guaranteed
  restore). Functional check on a temporary copy of the generic guide (removed afterwards): build r001 (51 s, cold after
  engine edits) → refinement of a learning insight (policy task) and the completion title: check passed and files
  restored (55 s), apply 7 s → r002 → an invalid target refused, guide.html and artifacts unchanged → rollback to r001
  (r003, 7 s), one-step rollback to r002 (r004) → plan change (task removed and reordered) listed and approval refused.
- Stage 3 done: `guide outputs`, `guide output show|history|rollback`; plan changes in `guide compose check`;
  incremental `guide compose pack` (all 7 pins kept without re-verification; pins.json untouched when unchanged).
- Stage 4 done: factory/standards/shared/INTENT.md; ranked stem-based `library` discovery with recorded-task candidates;
  request fields business_area, assumptions, separate (audience, experience, duration refused); candidates for missing
  tasks; product-coherence note (names normalized).
- Stage 5 done: skills interactive-guide and customer-demo; COMPOSITION.md 1, 4 and 8; GUIDING.md refinement;
  SOLUTION-GUIDE 5.9c; USER-GUIDE; ROADMAP and CURRENT-STATE consolidated; DECISIONS D-R1, D-R2; lessons.
- Tests: npm test 39/39 (outputs.test.js 6, fixtures.test.js 1 new). Not done by design: a new end-to-end generation
  (the user-led acceptance test), regeneration of accepted guides.
