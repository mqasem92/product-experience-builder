# Current state (read first)

Type: state

One page, overwritten at each step. Updated 2026-12-10. Product: **Product Experience Builder** (Factory Engine in
`factory/`; INFA Demo Factory was the POC name). Documentation map: [docs/README.md](../README.md). Roadmap:
[ROADMAP.md](ROADMAP.md). The active phase has no plan document yet.

## Where we are
- **Accepted:** Presales Demo path M01–M08; Interactive Guides G1–G3, C1–C3; W1; F1 Factory Foundation; Phase 1 GLC
  with its closure cycle; **Phase 2A (D-P9) and Phase 2B (D-P11): Phase 2 is accepted as an implementation milestone (2026-12-10)**.
- **Phase 2 result:** layered engine, recording contract, content in `workspace/`, tenant isolation, ecosystem registry; Presales Demos for customers,
  industries, use cases and products, with an authoring brief, concepts, content checks, shared worlds, an output lifecycle and the Studio only on request.
- **Clean Demo reset done (2026-12-10):** the Demo library was emptied before Phase 3.
  Guides, Guide References, guide recordings, worlds, customer profiles and knowledge are unchanged.
- **Phase 3 in progress; first half accepted (2026-12-10).** The V5 demo experience (`docs/contracts/demo-experience.md`) and the calibrated Reference
  Intelligence (D-P12) are **fully approved**. Reference Demos keep their captured data (D-P13) and are separate from Demo Generation Intelligence
  (D-P14, D-P16). The workspace is local and not in Git.
- Live deliverables were not rebuilt; each adopts the runtime batch (deep link, page types) at its next build.
- All current recordings, references and outputs are development test assets (D-S1).

- **Reference Intelligence calibration milestone accepted (2026-12-10, D-P15):** `mdm-c360-basic-readiness` V3 (6 chapters, 25 steps). Its earlier versions were removed; no
  further MDM calibration is planned.

- **Reference Demo approved (2026-12-10):** `cdq-customer-profiling` (Data Profiling; 24 steps, 4 chapters), the first recording of another product. Afterwards, on the user's approval:
  automatic privacy sanitization shared by Demos and Guides (`factory/content/privacy.js`), default decisions (INTENT-21), and the fixes of L-84 to L-88. The demo was rebuilt with its
  story unchanged; no other deliverable was rebuilt.

- **Reference Demo approved (2026-12-10):** `idmc-platform-overview`, regenerated from its original recording with the normal workflow by a fresh author and reviewer (52 steps, 6 chapters,
  about 25 minutes; engine and standards unchanged during the run). It replaces the 57-step version; the earlier versions were removed. The old demo's five text corrections were left
  out (D-P13); its name masking was kept.

- **Reference generation performance accepted (2026-12-10):** the eight approved improvements and the must-fix/should-fix policy (L-90). Validated on the approved
  `idmc-platform-overview` without changing it: the same highlights on all 52 steps, the same built content; pictures 117 s → 36 s (9 s after two changed steps, 2 s when nothing changed), check 106 s → 39 s,
  rebuild 8 s → 2 s. A whole generation is estimated at 15 to 16 minutes (25 before); the next real one measures it. No further optimization is planned.

- **Customer Demo Generation Intelligence accepted (2026-12-10):** all five work items (D-P16, L-91): modes with inherited reference content, demo brief and coverage, reference
  intelligence in the pack, continuity, change-focused review. Tested on synthetic demos and by rule checks with the real references; no real demo has been generated with it yet.

## Next: test the complete Customer Demo workflow, in a fresh session
The user runs this test independently. Until they start it, do not generate a pilot or propose a demo brief. Do not regenerate a reference without the user's go-ahead. L-89 (privacy
detection) is best done before a new recording. Do not redesign V5 or change Guides. Known limitations: ROADMAP.md, items 9 and 10; one engine test ("world coverage", `tasks-world.test.js`)
fails now and then, when a temporary file of `memo.test.js` disappears during the run.

## Decisions waiting for the user
- **IDMC sample data:** `idmc-platform-overview` still shows a user name in a chat, a person-like customer name and some internal-looking addresses. The user checks them before sharing it outside.
- **MDM sample data:** are the e-mail addresses (some at real company domains) and the user name in `mdm-c360-basic-readiness` synthetic? Until answered, do not share that demo outside.
- **Backup:** `C:\dev\df-backup-organize-2026-12-09` stays until Phase 3 is accepted.
- **Guide check on older guides:** `check` stops with "R.isPage is not a function" on the four existing guide outputs, built before Phase 2A.
  The guides themselves are fine; a rebuild or a small fix in the coach template's check resolves it.
- **Context name of the generic guide:** `experiences/data-governance-essentials/` (its own name, the default for a
  guide without a customer); rename on request.
- **Earlier open items:** the standalone POC folder `~/claude/navattic-capture-poc/`.

## Open lessons
See [LESSONS-LEARNED.md](LESSONS-LEARNED.md).
- L-21: Calibration leftovers after the 2026-12-07 check fixes
- L-39: Saudia guide test: six check gaps proposed to the user
- L-69: GLC closure: three small checks are still missing
- L-73: A world correction can cascade into the reference guide (design limitation; Twin Pines left unchanged, D-P7)
- L-89: Privacy detection misses a signed-in person whose e-mail address is not recorded

## Commands (`node factory/factory.js …`)
| Task | Command |
|---|---|
| Workspace (default `workspace/`) | `init [<folder>] [--use]` · `doctor [--fix] [--json]` · `workspace migrate [--apply]` · `status [--json]` · `inbox` |
| Recordings | `import <file> --id <id> [--authorization "…"]` · `recording list\|archive\|restore\|verify <id>` · `recording organization [<scope> --recordings a,b --statement "…"]` |
| Reference Demo | `reference <id>` → AI (`reference <id> --check`) → `reference <id> --generate` → `reference <id> --review` |
| Presales Demo (customer, industry, use case, product) | `customer library --brief` → `approve <dir> --statement "…"` → `customer pack <dir>` → AI → `customer build <dir> [--check]` |
| Demo outputs | `demo outputs` · `demo output show\|history\|refine\|review\|rollback\|archive\|restore <dir>` · `studio <demo>` (only on request) |
| Refinement, rebuild | `refine <demo> …` → AI → `refine <demo> --apply` · `rebuild <name\|all>` · `look <file> <demo>` |
| Guide References | `guide discover <recording>` → AI → `guide tasks` · `guide new --task "…"` · `guide brief <id>` → AI → `guide build <id> [--check]` |
| Guide outputs | `guide compose list` → plan → `guide compose check <dir>` → `approve <dir> --statement "…"` → `guide compose pack <dir>` → AI → `guide compose build <dir>` · `guide outputs` · `guide output show\|history\|refine\|rollback\|archive\|restore <dir>` |
| Library, evidence | `library ["<words>"] [--guides\|--demos]` · `library meta [--check]` · `evidence <id> [--visits a-b]` |
| Checks, telemetry | `check <name\|id\|folder> [--force]` · `metrics` · `npm test` (engine tests and doc lint) |
| Knowledge, capture | `knowledge` (installs packages from `workspace/inbox/knowledge/`) · `capture login` · `capture "<url>" --id x --guide\|--demo [--authorization "…"]` |
| Housekeeping | `tidy [--apply]` · `cache [--evict\|--clear]` |

## Rules that matter every time
The permanent rules are in CLAUDE.md, the normative rules in `factory/standards/` (cite rule ids), the product
principles in [PRINCIPLES.md](../product/PRINCIPLES.md). Automated checks are technical only; the user gives visual acceptance.
