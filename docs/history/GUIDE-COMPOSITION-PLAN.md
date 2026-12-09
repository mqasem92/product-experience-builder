# Guide Composition & Personalization plan (C1–C4)

Approved 2026-12-08, with the user's refinements. Each phase is accepted before the next starts. **C1, C2 and C2.1 accepted 2026-12-08. C2.2 (Coach template redesign) accepted
2026-12-08. C2.3 (educational intelligence) accepted 2026-12-08. C3 (business context) built 2026-12-08, awaiting review (D-G5). C4 and G4 have not started.**

## Goal
Users request a standalone interactive guide in natural language, built from one or several existing Guide References.
For example: "Create an interactive guide for Riyadh Municipality covering how to create a Business Domain, a Business
Term and a Data Governance Policy." No new recordings or Guide References are made for this.

## Principles (approved refinements)
1. **Two independent generation paths.**
   - Presales Demos and Interactive Guides share only generic infrastructure: the Knowledge Engine, evidence, rendering,
     the player core, asset packing, storage (`paths.js`), the Reference Library and reusable utilities.
   - Guide discovery, selection, composition, contextualization, educational authoring, validation and lifecycle stay in
     guide code (`factory/guides/`, `factory/guides/guide.js`, `build-guide.js`).
   - Guide code doesn't extend or call the customer demo workflow (`factory/demos/customize.js`, CUSTOMER-DEMO.md).
     It learns from it. Demo functionality stays protected.
2. **Task-oriented discovery.**
   - Guides are for people learning or carrying out implementation and operational tasks.
   - The tasks or a learning objective are required. Customer context and further instructions are optional.
   - No questions about audience, experience level or duration by default, and nothing already given is asked again.
   - The Factory recommends references, task order, prerequisites and missing coverage. One approval of the guide plan
     comes before generation.
3. **Composition and contextualization.**
   - Single-reference and multi-reference guides, generic and customer-specific.
   - Each reference keeps its own educational chapters and learner structure (no flattening into one chapter per task).
   - Every guide, generic ones included, gets one coherent shared business context across its tasks.
   - Examples, sample data, terminology and explanations are personalized intelligently, beyond text replacement, and
     enriched with the Knowledge Engine where relevant.
   - All essential recorded actions, valid configuration choices and actual product behaviour are preserved.
   - Navigation and relationships between tasks are never invented.
4. **Outputs and dependencies.**
   - Generic composed guides go in `outputs/guides/general/<guide>/`. Customer guides go in `outputs/guides/<customer>/<guide>/`.
   - A customized single reference produces an independent output. An unchanged single reference is used directly (its
     own `guide.html`).
   - Generated guides are standalone and can be refined independently, without changing their references.
   - G3.1b (Reference Independence) stays deferred. Outputs copy what they need, so they stay compatible with future
     distributable Reference Bundles.
   - The legacy Business Term pin stays untouched. Create Business Domain and Create Policy are the initial
     cross-recording test references.

## Phases
| Phase | Scope | Accepted when |
|---|---|---|
| **C1 Request, selection and coverage** | Guide discovery standard and skill. `guide compose list` gives the composition view of every Guide Reference (task, chapters, prerequisites, catalog relations, tasks without a guide). The AI drafts `request.json` (requested tasks → references, coverage, sequence, prerequisites). `guide compose check` validates it and prints the plan for the single approval. `guide compose pack` verifies and pins the approved references and writes the authoring pack. | Natural-language requests give correct plans, coverage and pins; missing coverage is named; nothing else changes |
| C2 Composed guide build | Copies each segment's learner screens into the output. Each reference's chapters and learner steps are reused unchanged. AI-written introduction, transitions between tasks and completion. Per-segment validation. Coach support for several tasks. | Domain + Policy (two recordings) play as one coherent guide; references unchanged |
| C2.1 Guide intelligence refinement | Foundational and supporting tasks in the learning journey, evidence-based: catalog relations, entry tasks from the recorded page titles, "mentioned" prerequisites as hints. They are included by default, or left out with a reason (covered, unnecessary, excluded), and `check` enforces this. Writing standard `factory/standards/shared/WRITING.md` (Title Case for guide, task and chapter titles; sentence case for steps and text; official names kept), checked by `content/writing.js`: warnings for Guide References, errors for composed titles. Composition schema 2 (task and chapter titles restated with the reference's own words). Educational checks: the introduction names every task, and no prerequisite is something the guide teaches. The Coach is not changed. | Representative requests give complete, ordered journeys; titles and text follow the standard; references unchanged |
| C3 Contextualization, Personalization & Educational Enrichment | One shared business context with stable `asset` identities across all tasks (generic or customer). Personalized examples, data, terminology and explanations, beyond replacement. Knowledge Engine enrichment. Re-validation on the personalized screens. | A customer guide (e.g. Riyadh Municipality) is consistent, faithful and reports its limits |
| C4 Quality and integration | Read-only checks for composed guides, library and status integration, independent refinement, Solution and User Guides, skill. | Checks pass; refinement never changes references |

Out of scope: Studio guide mode (G4), Learning Paths, Presales Deep Dive, assessments, G3.1b.

## C1 design (accepted 2026-12-08)
- **Standard:** `factory/standards/guides/COMPOSITION.md`: discovery, selection, sequence, prerequisites, coverage, the plan and its
  approval.
- **Skill:** `.claude/skills/interactive-guide/SKILL.md`.
- **Code:** `factory/guides/compose.js`, reached as `factory.js guide compose list|check|pack`.
- **Request:** `<output>/_internal/compose/request.json` (`guide-request` v1), written by the AI. Approval is recorded only
  after the user's answer.
- **Pins and pack:** `pack` verifies each reference before pinning it: validated revision, unchanged sources, pinned
  evidence reproducible on this computer. It then writes `_internal/compose/pins.json` and `pack.md`. A reference whose
  sources can't be verified is refused, never re-pinned.
- **Dependencies:** `library uses <reference>` lists guide outputs that pin it.

## C3 design (built 2026-12-08, awaiting review; D-G5)
- **Standard:** COMPOSITION.md 7. **Code:** `factory/guides/context.js`; hooks in `build-guide.js prepare({ overlay })`,
  `guides/guide.js` (option labels read through the maps; examples in the private-data check), `guides/build-composed.js`
  and `guides/compose.js` (`pack` and `context` write `_internal/context/context-pack.md`). Tests: `factory/test/context.test.js`.
- **Flow:** plan and approval (C1) → pack (pins + context pack) → one `factory-author` writes `context.json` (and adapts
  `composition.json`) → `guide compose build --check` → build → `factory.js check`.
- **Outputs (test assets):** generic `outputs/guides/general/domain-and-policy-shared-context` (Twin Pines Insurance;
  base world kept, the Domain task rebound) and customer `outputs/guides/riyadh-municipality/glossary-and-policy-foundations`
  (building permits scenario; 17 assets). Measurements: docs/VALIDATION-BASELINE.md "C3 measurements".
