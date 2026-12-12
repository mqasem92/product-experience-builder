# Current state (read first)

Type: state

One page, overwritten at each step. Updated 2026-12-13 (benchmark QA cycle closed). Product: **Product Experience Builder** (PEB; repository and folder `product-experience-builder`, D-P18; Factory Engine in
`factory/`; INFA Demo Factory was the POC name). Documentation map: [docs/README.md](../README.md). Roadmap:
[ROADMAP.md](ROADMAP.md). The active phase has no plan document yet.

## Where we are
- **Accepted and closed:** Presales Demos, Interactive Guides and their lifecycles, Demo-to-Guide (D-P19), Guide Discovery and Composition Intelligence (D-P21), product branding (D-P22), Product
  Experience Capture as the only recording source (D-P23), Performance Optimization (D-P24), organization by product (D-P25), Knowledge Bases (D-P26).
- **Reference Bundles, the Product Experience Hub and the onboarding: completed on 2026-12-11 (D-P27).** The Hub is a private GitHub repository; it distributes two
  Knowledge Packages and no bundle yet.
- **Clean production workspace (D-P28; cleaned again on 2026-12-13):** after the benchmark QA cycle all test recordings, references, demos, guides, customer profiles, business worlds,
  archives of test content and caches were removed, and the benchmark workspace was deleted at the owner's request. The library is empty; the Knowledge Bases (informatica v3, mulesoft v2) and their
  package archives stay installed; `.metrics` keeps the performance history. The source recordings stay outside the workspaces (the owner's downloads and the 2026-12-11 backup).
- **Current phase: Feature Freeze, real-world QA.** First benchmark QA cycle **closed on 2026-12-13**: a real cross-product recording (Data Marketplace + Data Governance and Catalog) taken through
  reference, three customer demos (Executive, Full Product Journey, Technical Deep Dive) and a guide recording into four Guide References and a composed guide, all visually approved by the owner
  (results, session totals and generation times in VALIDATION-BASELINE; outstanding findings in the ROADMAP backlog). Still to come: a real non-Informatica recording, a Mac, and colleagues installing for real.

## Standing notes
- Feature freeze: no new features; changes only for quality, reliability, performance, installation and usability.
- Outputs adopt the product branding at their next build. Known limitations: ROADMAP.md, items 9 to 20, and its backlog. Every Demo and Guide QA cycle ends with a performance report (D-P20).
- **Generation performance (closed 2026-12-12):** the performance plan (PERF-8, A1–A10) is implemented; the deterministic Recording-to-Reference benchmark went from 26.3 to 10.8 min with identical output (VALIDATION-BASELINE). The benchmark recording and reference were removed; the owner's re-recording became the first production run, with its performance report (VALIDATION-BASELINE, 2026-12-12). Deferred: ROADMAP item 13.
- **Recorder intent (accepted 2026-12-12, L-120 closed):** Focus Markers are strong guidance (AUTHORING-43, GUIDING-62, REVIEW-11); the evidence tells partly visible regions apart and gives off-screen marks their content; a shared classification drives a build-check warning and the review's per-mark list. Independent end-to-end validation: the owner's re-recording generated fresh in a new session, all 18 marks highlighted, no review **must**, browser check passed; visually approved by the owner (measurements in VALIDATION-BASELINE; minor findings in ROADMAP item 19).
- **Customer Personalization Intelligence & Performance (accepted):** four personalization classes and the configured-model rule (PERSONALIZATION-4, 15 to 20), the regulatory and business frame in the brief (CUSTOMER-DEMO-83), the split pack, `customer find`, `check.md` lists, per-round telemetry (L-121). Customer generation wall-clock (L-122) and its simplification (L-123: record-owned world parts, brief `names`, flagged-only gate, `--check --part <k>`) were **accepted end to end on 2026-12-13**: three Zain KSA demos of the second recording in 10.7 to 13.8 min of generation (approval to the final build; target 15 to 20 min); the MoT acceptance run took 26.5 min (L-121: 41 min) and was accepted by the owner for overall quality, with reservations about configuration personalization. First-time customer generation performance and configuration personalization stay in the ROADMAP backlog.
- **Player typing (L-124, closed 2026-12-12):** a recorded entry is typed in the view of its click; a presenter journey check carries it.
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
- L-125: The Task Discovery Review approval was asked as plain text
- L-126: The private-data check missed a display name whose user name it had replaced, and one initials entry stood for two people
- L-127: Small inconsistencies found while authoring the cdgc-guide-part-1 guides
- L-128: A customer demo skipped the interactive guides question because a filtered library listing showed no Guide References
- L-129: The chapter menu showed product ids instead of readable product names
- L-130: The first Technical Deep Dive showed where technical-mode intelligence needs refinement
- L-131: The browser check reports a settle timeout without naming the step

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
