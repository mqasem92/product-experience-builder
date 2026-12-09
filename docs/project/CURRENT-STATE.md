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
- **Next: clean Demo reset.** The user wants all historical Demo test artifacts removed; the inventory is reported in the conversation and **nothing is
  deleted before the cleanup approval**. Then Phase 3 (fresh recordings, final demo quality acceptance; items in ROADMAP.md), on its own go-ahead.
- Live deliverables were not rebuilt; each adopts the runtime batch (deep link, page types) at its next build.
- All current recordings, references and outputs are development test assets (D-S1).

## Decisions waiting for the user
- **Approval of the Demo cleanup scope**, then the go-ahead for Phase 3.
- **Backups:** `C:\dev\df-backup-phase2-2026-12-09`, `C:\dev\df-backup-migration-2026-12-09`, `C:\dev\df-backup-organize-2026-12-09`. Phase 2 is accepted
  (the condition of D-P9 is met); they stay until the user decides.
- **Context name of the generic guide:** `experiences/data-governance-essentials/` (its own name, the default for a
  guide without a customer); rename on request.
- **Earlier open items:** the standalone POC folder `~/claude/navattic-capture-poc/`; real names in the two C360
  references (Phase 3); the Al Rajhi `executive-trusted-financing-data` re-approval (Phase 3); re-importing ref-poc and
  ref-advanced for icons; a Product 360 banking recording.

## Open lessons
See [LESSONS-LEARNED.md](LESSONS-LEARNED.md).
- L-21: Calibration leftovers after the 2026-12-07 check fixes
- L-39: Saudia guide test: six check gaps proposed to the user
- L-69: GLC closure: three small checks are still missing
- L-73: A world correction can cascade into the reference guide (design limitation; Twin Pines left unchanged, D-P7)

## Commands (`node factory/factory.js …`)
| Task | Command |
|---|---|
| Workspace (default `workspace/`) | `init [<folder>] [--use]` · `doctor [--fix] [--json]` · `workspace migrate [--apply]` · `status [--json]` · `inbox` |
| Recordings | `import <file> --id <id> [--authorization "…"]` · `recording list\|archive\|restore\|verify <id>` · `recording organization [<scope> --recordings a,b --statement "…"]` |
| Reference Demo | `reference <id>` → AI (`reference <id> --check`) → `reference <id> --generate` |
| Presales Demo (customer, industry, use case, product) | `customer library --brief` → `approve <dir> --statement "…"` → `customer pack <dir>` → AI → `customer build <dir> [--check]` |
| Demo outputs | `demo outputs` · `demo output show\|history\|refine\|rollback\|archive\|restore <dir>` · `studio <demo>` (only on request) |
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
