# Current state (read first)

Type: state

One page, overwritten at each step. Updated 2026-12-11. Product: **Product Experience Builder** (PEB; repository and folder `product-experience-builder`, D-P18; Factory Engine in
`factory/`; INFA Demo Factory was the POC name). Documentation map: [docs/README.md](../README.md). Roadmap:
[ROADMAP.md](ROADMAP.md). The active phase has no plan document yet.

## Where we are
- **Accepted:** Presales Demo path M01–M08; Interactive Guides G1–G3, C1–C3; W1; F1; Phase 1 GLC; Phase 2A and 2B (D-P9, D-P11); the V5 demo experience and Reference Intelligence (D-P12, D-P15);
  Customer Demo Generation (D-P16, D-P17); Demo-to-Guide, Phase 4 (D-P19); Guide Discovery and Composition Intelligence (D-P21); product branding (D-P22).
- **Product Experience Capture (PXC) integration closed (2026-12-11, D-P23).** Every validation scenario is accepted, the last one the stc customer demo. `.pxcap` is the only recording format. Everything
  made from Navattic or HAR recordings was permanently removed (recordings, references, guides, demos, customer mappings, archives, caches), and so were their importer, the Capture Assistant and the
  `capture` command. The customers' researched profiles were kept. The integration is merged into `main`.
- **Performance Optimization milestone closed (2026-12-11, D-P24):** the user visually approved the regenerated stc demo. A customer demo takes about 13 min instead of 34 and 2.6M subagent tokens instead of 7.2M
  (one run; measurements and their limits in VALIDATION-BASELINE, history folder). Further optimizations stay in the backlog (ROADMAP items 13 and 17).
- **Product & Ecosystem Organization milestone closed (2026-12-11, D-P25);** the user visually approved the stc demo and the User Access guide after the move. The library and the experiences are organized by product (workspace layout 3);
  the live workspace is migrated (14 moves; backup `C:\dev\peb-backup-2026-12-11`, reversible with `workspace migrate --undo`). Products are confirmed on import.
- **Next:** nothing is started. The upcoming QA phase includes the end-to-end validation with a real non-Informatica recording and a real cross-product recording (only synthetic ones were
  tested). Reference bundles wait for the user's go-ahead.
- **Knowledge Bases milestone closed (2026-12-11, D-P26).** The retrieval runtime is part of the repository, Informatica version 3 and MuleSoft version 2 are installed, an item
  searches only its own products. The first engine is removed. Limitations and pending validation are in the QA backlog (ROADMAP item 18).

## What the workspace holds (local, not in Git; development test assets, D-S1)
All of it is under `informatica`: `library/informatica/…`, `experiences/<context>/informatica/…`.

| Recording (PXC) | Made from it |
|---|---|
| `marketplace-trusted-analytics-sharing` (demo) | the Reference Demo of the same name (68 steps) and the customer demo `stc/mobile-revenue-growth-marketplace` (r004, 68 steps; the one made with the optimized process, visually approved) |
| `cdgc-glossary-hierarchy` (guide) | `cdgc-glossary-domain`, `cdgc-glossary-subdomain`, `cdgc-glossary-business-term` |
| `idmc-admin-users-groups-roles` (guide) | `administrator-create-user`, `administrator-create-user-group`, `administrator-create-user-role`, and the composed guide `user-access-setup/set-up-user-access` (r002) |

## Standing notes
- Do not regenerate an approved reference, commit or push without the user's go-ahead. Do not redesign V5 or change Guides.
- Outputs adopt the product branding at their next build. Known limitations: ROADMAP.md, items 9 to 17. Every Demo and Guide QA cycle ends with a performance report (D-P20).
- L-89 (privacy detection) is best done before a new recording.
- The sign-in task of `cdgc-glossary-hierarchy` was skipped because a removed guide covered it; no guide covers it now.

## Decisions waiting for the user
- **Marketplace reference:** are "Daryl Malone (Deleted)" and "Alessia Cartwright" in `marketplace-trusted-analytics-sharing` real people? Until answered, do not share the reference outside. The stc demo replaces both.
- **Administrator references:** is the phone number of the existing user "Jamie L." in the users list a placeholder? Until answered, do not share `set-up-user-access` outside.
- **Outside the project, left untouched:** the backup `C:\dev\df-backup-organize-2026-12-09` (until Phase 3 is accepted), the migration backup `C:\dev\peb-backup-2026-12-11` (kept on the user's request) and the saved Navattic login in `%USERPROFILE%\.demo-factory`, which nothing uses any more.

## Open lessons
See [LESSONS-LEARNED.md](LESSONS-LEARNED.md).
- L-21: Calibration leftovers after the 2026-12-07 check fixes
- L-39: Saudia guide test: six check gaps proposed to the user
- L-69: GLC closure: three small checks are still missing
- L-73: A world correction can cascade into the reference guide (design limitation; Twin Pines left unchanged, D-P7)
- L-89: Privacy detection misses a signed-in person whose e-mail address is not recorded
- L-98: A screen rendered on an overloaded machine stays in the cache
- L-100: The world check rejects readable names for camelCase test names
- L-101: Discovery took a page counter for unfinished work
- L-102: Private values outside the mapped texts
- L-106: A hover label open during the recording stays on the screen
- L-107: A cleared picture leaves its heading and an empty box
- L-108: Corrections after a first build disagree with the customer's world

## Commands (`node factory/factory.js …`)
| Task | Command |
|---|---|
| Workspace (default `workspace/`) | `init [<folder>] [--use]` · `doctor [--fix] [--json]` · `workspace migrate [--apply\|--undo]` · `status [--json]` · `inbox` |
| Recordings | `import <file> --id <id> --products "…" [--authorization "…"]` · `recording classify <id>` · `recording list\|archive\|restore\|verify <id>` · `recording organization [<scope> --recordings a,b --statement "…"]` |
| Reference Demo | `reference <id>` → AI (`reference <id> --check`) → `reference <id> --generate` → `reference <id> --review` |
| Presales Demo (customer, industry, use case, product) | `customer library --brief` → `approve <dir> --statement "…"` → `customer pack <dir>` → AI → `customer build <dir> [--check]` |
| Demo outputs | `demo outputs` · `demo output show\|history\|refine\|review\|rollback\|archive\|restore <dir>` · `studio <demo>` (only on request) |
| Refinement, rebuild | `refine <demo> …` → AI → `refine <demo> --apply` · `rebuild <name\|all>` · `look <file> <demo>` |
| Guide References | `guide discover <recording>` → AI → `guide tasks` · `guide new --task "…"` · `guide brief <id>` → AI → `guide build <id> [--check]` |
| Guide outputs | `guide compose list` → plan → `guide compose check <dir>` → `approve <dir> --statement "…"` → `guide compose pack <dir>` → AI → `guide compose build <dir>` · `guide outputs` · `guide output show\|history\|refine\|rollback\|archive\|restore <dir>` |
| Library, evidence | `library ["<words>"] [--guides\|--demos] [--product <id>]` · `library meta [--check]` · `evidence <id> [--visits a-b]` |
| Checks, telemetry | `check <name\|id\|folder> [--force]` · `metrics` · `npm test` (engine tests and doc lint) |
| Knowledge | `setup` · `knowledge` (installs packages from `workspace/inbox/knowledge/`) · `knowledge rollback <id>` · `knowledge search "<words>" --for <item>` · `knowledge read <ref> --for <item>` |
| Housekeeping | `tidy [--apply]` · `cache [--evict\|--clear]` |

## Rules that matter every time
The permanent rules are in CLAUDE.md, the normative rules in `factory/standards/` (cite rule ids), the product
principles in [PRINCIPLES.md](../product/PRINCIPLES.md). Automated checks are technical only; the user gives visual acceptance.
