# Current state (read first)

Type: state

One page, overwritten at each step. Updated 2026-12-12 (L-124). Product: **Product Experience Builder** (PEB; repository and folder `product-experience-builder`, D-P18; Factory Engine in
`factory/`; INFA Demo Factory was the POC name). Documentation map: [docs/README.md](../README.md). Roadmap:
[ROADMAP.md](ROADMAP.md). The active phase has no plan document yet.

## Where we are
- **Accepted and closed:** Presales Demos, Interactive Guides and their lifecycles, Demo-to-Guide (D-P19), Guide Discovery and Composition Intelligence (D-P21), product branding (D-P22), Product
  Experience Capture as the only recording source (D-P23), Performance Optimization (D-P24), organization by product (D-P25), Knowledge Bases (D-P26).
- **Reference Bundles, the Product Experience Hub and the onboarding: completed on 2026-12-11 (D-P27).** The Hub is a private GitHub repository; it distributes two
  Knowledge Packages and no bundle yet.
- **Clean production workspace (2026-12-11, D-P28):** all development test content was removed; the library is empty and ready for production recordings. The Knowledge Bases stay installed.
- **Current phase: Feature Freeze.** Real-world QA is next and not started. It includes the end-to-end validation with a real non-Informatica recording and a real cross-product recording (only synthetic ones
  were tested), a Mac, and colleagues installing for real.

## Standing notes
- Feature freeze: no new features; changes only for quality, reliability, performance, installation and usability.
- Outputs adopt the product branding at their next build. Known limitations: ROADMAP.md, items 9 to 18. Every Demo and Guide QA cycle ends with a performance report (D-P20).
- **Generation performance (closed 2026-12-12):** the performance plan (PERF-8, A1–A10) is implemented; the deterministic Recording-to-Reference benchmark went from 26.3 to 10.8 min with identical output (VALIDATION-BASELINE). The benchmark recording and reference were removed; the owner's re-recording became the first production run, with its performance report (VALIDATION-BASELINE, 2026-12-12). Deferred: ROADMAP item 13.
- **Recorder intent (accepted 2026-12-12, L-120 closed):** Focus Markers are strong guidance (AUTHORING-43, GUIDING-62, REVIEW-11); the evidence tells partly visible regions apart and gives off-screen marks their content; a shared classification drives a build-check warning and the review's per-mark list. Independent end-to-end validation: the owner's re-recording generated fresh in a new session, all 18 marks highlighted, no review **must**, browser check passed; visually approved by the owner (measurements in VALIDATION-BASELINE; minor findings in ROADMAP item 19).
- **Customer Personalization Intelligence & Performance (implemented 2026-12-12, committed locally 5edac7c, not pushed):** four personalization classes and the configured-model rule (PERSONALIZATION-4, 15 to 20), the regulatory and business frame in the brief (CUSTOMER-DEMO-83), the split pack, `customer find`, multi-text replacement, source-world and configuration lists in `check.md`, per-screen check memos, per-round telemetry. **End-to-end result (2026-12-12):** the owner's fresh regeneration of the MoT executive demo (r002) was accepted for quality and personalization depth (L-121 closed; the approved r002 is the quality benchmark), but took 40 min 58 s after approval and 22.9M subagent tokens (VALIDATION-BASELINE). **Next:** customer generation wall-clock (L-122, ROADMAP 20): **implemented 2026-12-12, not committed** (demo recording business worlds, world-backed customer pack and map, completeness gate, bundles); the world of the approved reference cdgc-ai-governance-regulation is prepared (1,176 entities, 953 kept texts; additive). Focused validation V0 passed; committed 7d34786 (not pushed). V1 (owner's MoT run) regressed: 50 min, EU evidence section kept. **Simplification (L-123, implemented 2026-12-12, focused validation accepted, committed locally, not pushed):** record-owned world parts (`pack/parts/U<k>.md`, configuration in part 1), brief `names` (core names and an adapted frame's key labels) applied by the engine, flagged-only gate (`terms`, optional world `frame_terms` when the frame adapts, identifiers and derived forms), `--check --part <k>`; world designer, prose split, keep-with-reason for neutral content, completeness round and fresh-corrector default removed; the approved reference's world gained `frame_terms` (additive). Focused validation on a scratch copy (VALIDATION-BASELINE, L-123). Pending: a clean MoT Executive Overview generation in the benchmark workspace against r002, then a different recording.
- **Second production reference (2026-12-12, visually accepted):** `cdmp-cdgc-marketplace-governance` (Data Marketplace + CDGC; 70 screens, 70 steps, 7 chapters; business world prepared) in the benchmark workspace. The owner's review found a player defect in recorded typing: fixed and closed (L-124, a new journey check carries it); step 52's highlight narrowed to the two certified rows. End-to-end lifecycle testing continues in the benchmark workspace; no development or generation until the owner asks.
- **First production reference (2026-12-12, approved):** `cdgc-ai-governance-regulation` (Informatica CDGC; 43 screens, 53 steps, 8 chapters) and its recording are in the workspace library. Keep both; do not regenerate the reference.
- What a workspace holds, and its open decisions, are in its own `workspace/NOTES.md` (local, never in Git).

## Open lessons
See [LESSONS-LEARNED.md](LESSONS-LEARNED.md).
- L-21: Calibration leftovers after the 2026-12-07 check fixes
- L-39: Saudia guide test: six check gaps proposed to the user
- L-69: GLC closure: three small checks are still missing
- L-73: A world correction can cascade into the reference guide (design limitation; Twin Pines left unchanged, D-P7)
- L-98: A screen rendered on an overloaded machine stays in the cache
- L-100: The world check rejects readable names for camelCase test names
- L-101: Discovery took a page counter for unfinished work
- L-102: Private values outside the mapped texts
- L-106: A hover label open during the recording stays on the screen
- L-107: A cleared picture leaves its heading and an empty box
- L-108: Corrections after a first build disagree with the customer's world
- L-122: Customer generation is bound by sequential AI output, not by the engine
- L-123: The world-backed customer workflow hid the configuration and added layers instead of removing them

## Commands (`node factory/factory.js …`)
| Task | Command |
|---|---|
| Workspace (default `workspace/`) | `init [<folder>] [--use]` · `doctor [--fix] [--json]` · `workspace migrate [--apply\|--undo]` · `status [--json]` · `inbox` |
| Recordings | `import <file> --id <id> --products "…" [--authorization "…"]` · `recording classify <id>` · `recording list\|archive\|restore\|verify <id>` · `recording organization [<scope> --recordings a,b --statement "…"]` |
| Reference Demo | `reference <id>` → AI (`reference <id> --check`) → `reference <id> --generate` → `reference <id> --review` |
| Presales Demo (customer, industry, use case, product) | `customer library --brief` → `approve <dir> --statement "…"` → `customer pack <dir>` → AI → `customer build <dir> [--check]` · `customer find <dir> "<words>" [--shown]` |
| Demo outputs | `demo outputs` · `demo output show\|history\|refine\|review\|rollback\|archive\|restore <dir>` · `studio <demo>` (only on request) |
| Refinement, rebuild | `refine <demo> …` → AI → `refine <demo> --apply` · `rebuild <name\|all>` · `look <file> <demo>` |
| Guide References | `guide discover <recording>` → AI → `guide tasks` · `guide new --task "…"` · `guide brief <id>` → AI → `guide build <id> [--check]` |
| Guide outputs | `guide compose list` → plan → `guide compose check <dir>` → `approve <dir> --statement "…"` → `guide compose pack <dir>` → AI → `guide compose build <dir>` · `guide outputs` · `guide output show\|history\|refine\|rollback\|archive\|restore <dir>` |
| Library, evidence | `library ["<words>"] [--guides\|--demos] [--product <id>]` · `library meta [--check]` · `evidence <id> [--visits a-b]` |
| Checks, telemetry | `check <name\|id\|folder> [--force]` · `metrics` · `npm test` (engine tests and doc lint) |
| Inbox, bundles | `sync` · `bundle list\|inspect\|create\|import\|approve\|retire\|delete` (docs/user/BUNDLE-GUIDE.md) |
| Knowledge | `setup` · `knowledge` (installs packages from `workspace/inbox/knowledge/`) · `knowledge rollback <id>` · `knowledge search "<words>" --for <item>` · `knowledge read <ref> --for <item>` |
| Housekeeping | `tidy [--apply]` · `cache [--evict\|--clear]` |

## Rules that matter every time
The permanent rules are in CLAUDE.md, the normative rules in `factory/standards/` (cite rule ids), the product
principles in [PRINCIPLES.md](../product/PRINCIPLES.md). Automated checks are technical only; the user gives visual acceptance.
