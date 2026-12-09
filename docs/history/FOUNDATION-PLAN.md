# Factory Foundation — Master Implementation Plan (F1)

Approved direction: user, 2026-12-09 ("Factory Foundation — Architecture, Intelligence & Efficiency"). One cycle,
executed autonomously in dependency order with a validation checkpoint per stage. This file is the durable checkpoint:
each stage records its status, so work can resume safely.

Out of scope: Shared Intent & Discovery, C4, Presales Demo reassessment, bundles/packaging/distribution, the full
capability catalog. Presales Demo: smoke tests only; its engine, recordings and evidence are preserved.

## Baseline (measured 2026-12-09, before F1)
- Workspace: `.cache` 27–28.6 GB (guide-screens 28.6 GB, 3,276 files, no eviction), `recordings/` 8.5 GB (originals
  197 MB; guide previews 2.6 + 1.5 GB at about 19 MB per screen; raw DOM captures about 3.8 GB), `archive/` 4.3 GB,
  `references/` 533 MB, `outputs/` 441 MB, Knowledge Engine 197 MB.
- Duplication: pack.js reduces 30 recorded screens from 541 MB to 12 MB (about 45×).
- Saudia 6-task customer guide: about 33 min end to end; authoring agent 18.6 min (75% waiting on full checks),
  3.02M tokens processed, 25.8k output; pack 169 s; full check 219–527 s; build 45 s; browser check 241 s.
- Consistency: 60 distinct source-world strings and 32 learner texts left on the Saudia guide (pre-existing tenant
  content never inventoried; learner fields partly personalized; hybrid replacement inside unknown strings).

## Architecture decisions (single sources of truth)
| Content | Source of truth | Notes |
|---|---|---|
| Recorded screens of a reference | the reference's own packed screen store (`_internal/screens/`) | pack.js format; recordings not needed after preparation |
| Pre-existing and recording-wide business content | the business world `references/worlds/<recording>/world.json` (content-map format, extended) | complete inventory, asset ids, concept-typed fields, tell-tale terms, technical-name rename flags; applied by every build (no copies in references) |
| Task-specific values (typed values, element texts, scoping) | the reference's `content-map.json` | overrides the world for the same string |
| Customer translations of world assets | `customers/<slug>/world.json` (asset id → values) | append-only from builds; overrides stay in a guide's context and are reported; `general` holds the fictional world of generic guides |
| Guide scenario, task-created assets, leads, rewrites | the guide's `_internal/context/context.json` | prefilled from the customer world at pack time (self-contained copy) |
| Product knowledge retained from the Knowledge Base | `references/knowledge/<product>/concepts.json` | cited, versioned by the KB bundle; replaces per-reference product-docs.md |
| Rebuildable data | `.cache/` (shared cache manager) | budgets, eviction, locks; the Factory works after deleting it |

## Stages
| # | Stage | Validation checkpoint | Status |
|---|---|---|---|
| S1 | Screen store (`platform/store.js` on pack.js): save/open/expand, global content-addressed parts resolver, `readCapture` and `pack()` skeleton-aware, extract.js expansion | lossless round trip on every recorded screen; unit tests; demo build smoke | done |
| S2 | Shared cache manager (`factory/platform/cache.js`): inventory, report, budgets, oldest-first eviction, active-operation protection; guide screens cached as packed skeletons; `tidy` integration | unit tests; cache report; eviction under budget | done |
| S3 | Product concepts (`knowledge/concepts.js`, PRODUCT-DOCS.md): shared retention, KB-version staleness, native labels to validators | unit tests | |
| S4 | Business world and contextual consistency: world location and format, effective content map (world ⊕ reference), removal of world copies and the 6d consistency checks; customer world; all learner fields; hybrid protection; tell-tale terms; fast-tier gaps (old value inside new, organization in leads, native names, shared budgets, prerequisite overlap) | unit tests | |
| S5 | Reference independence: reference-held screens, recording slice, shown strings; builds and composition never read `recordings/`; catalog pin checked at authoring only | build with `recordings/` renamed | |
| S6 | Performance: occurrence-filtered and skeleton personalization, per-task overlay keys, parallel task preparation, pack from prepared data, browser-check review | unit tests; telemetry | |
| S7 | Cleanup of obsolete mechanisms and compatibility code | tests | |
| S8 | Clean regeneration: remove test guide references and guide outputs; CDGC concepts, 2 business worlds, 7 Guide References (Opus authors, no engine edits while they run) | every reference passes its build | |
| S9 | Recording lifecycle: archive and restore with manifest (verified before removal); old-archive audit and cleanup; stale cache cleanup | restore round trip; storage after | |
| S10 | Test guides: general (7 tasks), Riyadh Municipality, Saudia (7 tasks) | full checks, browser checks | |
| S11 | Acceptance: recordings unavailable, cache cleared, cold and warm timings, tokens, consistency scan, demo smoke | measured results | |
| S12 | Documentation and final report; stop for acceptance (no commit) | | |

## Execution log
- S1 done: factory/platform/store.js; readCapture, pack() and extract.js expand skeletons. Round trip of all 433 recorded
  screens (2 guide + 6 demo recordings): 4.66 GB → 105 MB, 0 content mismatches. store.test.js 3/3. Reference Demo
  rebuild (mdm-c360-foundation): every screen-data line identical (only player-script lines differ: the demo.html was built
  with an older player).
- S2 done: factory/platform/cache.js (report, budgets in .cache-settings.json, LRU eviction after each command, active-operation
  guard, clear); factory.js cache [--evict|--clear]; tidy uses it. cache.test.js 2/2. Guide screens are personalized as
  skeletons and cached as skeletons; equivalence verified on all 158 screens of the 7 references (output and hit counts identical).
- S5 core: references hold recording.json (flow/manifest slice + catalog task snapshot) and screens/ (store), created on
  first use from the recording; evidence identity of guides is content-based (extract.js --content-id); compose and
  library fall back to the reference's snapshot. cdgc-create-domain: cold build 11 s, warm check 1 s.
- S3 module: factory/knowledge/concepts.js; S4 module: factory/content/world.js (effective map world ⊕ reference, customer
  world, coverage inventory: 802 / 215 candidate strings on the two recordings, warm 3 s).
- S4: derive and textCheck walk every learner-visible field (walkText); tell-tale terms (world "terms") checked on
  screens and in text; customer world prefill (pack) and append-only recording after a validated customer build;
  Saudia gaps: (1) occurrences inside the chosen value are not leftovers, (2) native labels and all-caps samples,
  (3) organization names may frame leads, (4) smallest budget for a value shared by fields, (5) "existing asset"
  prerequisites, (6) via tell-tale terms. Standards updated: SAMPLE-CONTENT, GUIDING 5, PRODUCT-DOCS 5, TASKS, COMPOSITION 7.
  world.test.js 4/4; npm test passing.
- S6: render pool (FACTORY_RENDER_JOBS, default min(6, CPUs/2)); occurrence-filtered compile; lazy page HTML.
  Measured before the pool: cold check of the 7 references 637 s (signals and validation renders dominate: 225
  page loads for create-policy), warm 7 references see below.
- S7: coach theme pre-C2.3 instruction path removed (every built step carries ui); comments of pack.js and extract.js
  reworded. Kept (Reference Demo path, preserved): check.js fixed-wait settle for demos built before the settle signal,
  extract.js gzip-OS canonical fingerprint (Reference Demo pins).
- S9 code: factory/platform/archive.js + factory.js recording list|archive|restore|verify (verified restoration before
  removal; metadata and catalog stay active).
- Old-archive audit: archive/2026-12-07/guide-recording-2-v1 3.4 GB (superseded import of recording 2, includes its
  original HAR), 2026-12-05/idmc-before-asset-recovery 645 MB, handover 67 MB, knowledge-updates 36 MB, inbox HARs 63 MB.
- S8 plan (same 7 tasks): walkthrough T1 (create-domain), T4 (create-business-term); recording-2 T1 (policy), T3 (find
  term), T4 (system), T5 (data set), T6 (sign in). The walkthrough catalog predates the confirmation gate: confirmed
  with by = "F1 regeneration (user-authorized 2026-12-09)". The two recordings share one tenant (114 shared business
  strings): one general world, the second world written with the first as input.

### S8 progress (2026-12-09)
- Product concepts: references/knowledge/cdgc/concepts.json (77 concepts, cited; check OK). Worlds: cdgc-guide-recording-2 (163 entities, 26 changed) and cdgc-implementation-walkthrough (101 entities, 54 shared, same values); both checks pass with the tightened coverage.
- Engine fixes from author feedback applied between agent runs (no edits while agents ran): coverage rules, e-mail masking, tell-tale identifier parts, concepts kinds, private placeholders across recordings, extraction memory, tidy --compact regex, context draft from customer worlds, archive.js NUL escape.
- Old archives compacted: 4.52 GB → 438 MB (17 folders, verified). Old references kept in archive/2026-12-09/f1-references-before/ (to compact after acceptance).
- 7 references recreated by guide new (T4 walkthrough: keep-both decision recorded); briefs regenerated; authors next.

### S8–S11 results (2026-12-09)
- S8: 7 references authored in parallel (Opus), all checks clean after generic fixes; library metadata written.
- S9: guide recordings archived (verified by full restoration); old archives compacted; superseded catalog files set aside.
- S10: three test guides (general 7 tasks, Riyadh 4 tasks, Saudia 7 tasks) built; customer worlds created (190 and 207 translations).
- S11: offline (recordings unavailable) and from an empty cache: everything validated and built, cold 559 s, warm 28 s
  (docs/VALIDATION-BASELINE.md F1). Browser suite, demo smoke and archive restore: see the final report.
- S12: documentation updated; final report given; stopped for acceptance (no commit).

### Acceptance and closure (2026-12-09)
- F1 quality accepted by the user after the visual review (Saudia guide). Closure done: fixtures sanitized, redundant
  customer-world keys removed (Saudia rebuild byte-identical), obsolete F1 archives and review/guide-poc removed,
  cache budgets from measurements, G3.1c accepted within F1, ROADMAP and CURRENT-STATE consolidated (D-R1).
