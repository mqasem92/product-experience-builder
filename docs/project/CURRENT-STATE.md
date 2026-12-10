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
  Intelligence (D-P12) are **fully approved**, with the regenerated Reference Demo `idmc-platform-overview` (57 steps, 7 chapters). Reference Demos keep
  their captured data (D-P13) and are separate from Demo Generation Intelligence (D-P14, not started). Its 66-step predecessor is kept for comparison
  in `workspace/archive/2026-12-10/idmc-platform-overview-baseline/`. The workspace is local and not in Git.
- Live deliverables were not rebuilt; each adopts the runtime batch (deep link, page types) at its next build.
- All current recordings, references and outputs are development test assets (D-S1).

- **Reference Intelligence calibration milestone accepted (2026-12-10, D-P15):** `mdm-c360-basic-readiness` V3 (6 chapters, 25 steps). Its earlier versions were removed; no
  further MDM calibration is planned. `idmc-platform-overview` was **not** rebuilt or re-authored: its story follows the standards of D-P12 and its page still holds the
  earlier demo runtime. A copy passed the check on the new runtime.

## Next: the user reviews `idmc-platform-overview`
The user reviews that demo's experience before anything else starts. Do not overwrite, rebuild or regenerate it without their go-ahead. After that, at their choice:
1. Bring it to the current runtime (a rebuild; story unchanged) and, separately, to the current intelligence (a new story, kept beside the approved one).
2. Validate the intelligence on a recording of **another product**, without hints (the real independent proof; MDM has shaped the rules). Method: the `new-recording` skill.
3. Demo Generation Intelligence, on its own go-ahead.
Do not redesign V5 or change Guides. Known limitations: ROADMAP.md, item 9.

## Decisions waiting for the user
- **Privacy of `mdm-c360-basic-readiness`:** a private user name shows on its history screens, unmasked (a content map would also replace e-mail addresses: should that be
  optional?), and the people and real company names are to be confirmed as sample data. Not to be shared outside until decided.
- **Inbox:** the view HAR of that recording is still in `workspace/inbox/demos/` (it adds nothing).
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

## Commands (`node factory/factory.js …`)
| Task | Command |
|---|---|
| Workspace (default `workspace/`) | `init [<folder>] [--use]` · `doctor [--fix] [--json]` · `workspace migrate [--apply]` · `status [--json]` · `inbox` |
| Recordings | `import <file> --id <id> [--authorization "…"]` · `recording list\|archive\|restore\|verify <id>` · `recording organization [<scope> --recordings a,b --statement "…"]` |
| Reference Demo | `reference <id>` → AI (`reference <id> --check`) → `reference <id> --generate` → `reference <id> --review` |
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
