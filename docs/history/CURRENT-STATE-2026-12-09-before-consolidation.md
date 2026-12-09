# Current state (read first)

One page. Guides: [USER-GUIDE.md](USER-GUIDE.md) (workflows and prompts) and [SOLUTION-GUIDE.md](SOLUTION-GUIDE.md)
(architecture and capabilities). History: docs/project/ROADMAP.md. Migration: docs/history/MIGRATION-windows-2026-12-08.md. Updated 2026-12-09 (F1 Factory Foundation built, awaiting acceptance).

## F1 Factory Foundation (built 2026-12-09, awaiting the user's acceptance; not committed)
- **Plan and checkpoint:** docs/FOUNDATION-PLAN.md (stages S1–S12, decisions, execution log). Measurements:
  docs/VALIDATION-BASELINE.md "F1". Lessons: docs/project/LESSONS-LEARNED.md (2026-12-09 entries).
- **What changed:** packed screen store as the storage form (`platform/store.js`); Guide References hold their own
  recorded source (`_internal/recording.json`, `_internal/screens/`) and work with the recordings archived; one business
  world per recording (`references/worlds/<recording>/world.json`, `content/world.js`) applied by every build; customer
  worlds (`customers/<slug>/world.json`); shared product concepts (`references/knowledge/cdgc/concepts.json`,
  `knowledge/concepts.js`); shared cache manager with budgets (`cache.js`, `factory.js cache`); recording archive and
  restore (`platform/archive.js`, `factory.js recording …`, `tidy --compact`); parallel rendering and parallel task
  validation; personalization and check fixes (SOLUTION-GUIDE 7a).
- **Regenerated test assets:** CDGC concepts (77), 2 worlds, 7 Guide References (0 warnings), library metadata, and the
  test guides `outputs/guides/general/data-governance-essentials`, `outputs/guides/riyadh-municipality/glossary-and-policy-foundations`,
  `outputs/guides/saudia/data-governance-and-catalog-essentials`. The previous references are kept in
  `archive/2026-12-09/f1-references-before/`; superseded catalog files in `archive/2026-12-09/f1-superseded/`.
- **Storage:** guide recordings archived (5.2 GB → 160 MB, verified); old archive folders packed (4.52 GB → 438 MB);
  cache 27.3 GB → about 120 MB. Demo recordings and the Presales Demo path are unchanged.
- **For review:** the customer worlds contain a few workaround keys authors added before the engine fixes ("Close …",
  "policy and claims warehouse", list items); the guide plans' approvals cite the F1 instruction (no separate plan
  question was asked).

## Session handover (2026-12-08)
- **Where we are:** Guide Composition C1–C2.3 accepted. **W1 Development & Validation Efficiency complete (accepted
  2026-12-08):** Round 1 (E1 + E2: telemetry, validation tiers, settle signals, one parallel browser suite) and Round 2
  (E3 + E4: incremental validation with trusted stamps, selective evidence, targeted refinement briefs, the shared
  `factory-author` agent, automatic subagent usage). Measured: a guide `--check` with nothing changed 64 → 5.7 s, a
  content edit 65 → 8.9 s, a composed `--check` 77 → 4.6 s, an unchanged browser check 32–179 s → under 1 s, browser
  validation of the C2.3 outputs 10.9 min → 2.7 min, author evidence for 4 visits 210 → 29 KB (docs/VALIDATION-BASELINE.md).
  W1's token savings were measured in C3 (docs/VALIDATION-BASELINE.md "C3 measurements"). Latest commit: see `git log -1` on `main` (pushed to
  https://github.com/mqasem92/infa-demo-factory).
- **Strategic direction (DECISIONS.md D-S1):** every recording, reference, demo and guide in this workspace is a
  development test asset. Build a reliable, intelligent, efficient, portable Factory Engine first (clean installation
  without recordings, references or outputs); the production library comes later, across several products. Improve
  reusable intelligence instead of correcting outputs; natural-language refinement over Studio editing. Guide Studio
  deferred indefinitely; Demo Studio kept, not prioritized.
- **C3 — Guide Contextualization & Personalization: accepted 2026-12-09** (D-G5,
  COMPOSITION.md 7, SOLUTION-GUIDE 5.9b). One business context per guide (`<output>/_internal/context/context.json`):
  assets with stable ids map baseline values to context values; the Factory derives the overlay map and the derived
  learner layer and re-validates every task on its personalized screens. References are never changed. Review outputs:
  generic `outputs/guides/general/domain-and-policy-shared-context/guide.html` (Twin Pines Insurance) and customer
  `outputs/guides/riyadh-municipality/glossary-and-policy-foundations/guide.html` (building permits; profile
  `customers/riyadh-municipality/customer.json`); reports in each `_internal/context/report.md`. Review refinement (2026-12-09): business content is generated from asset
  type and field semantics (`factory/standards/shared/BUSINESS-CONTENT.md`, `business-content.js`), and both contexts were revised. Efficiency (2026-12-09, approved proposals 1–2): `guide compose build <dir> --check --fast`
  runs the context-level checks in under a second for authoring iterations; per-screen learner cache keys re-derive only
  the screens a changed value can reach (a one-value change: full check 11 s instead of about 140 s). **C3 accepted
  2026-12-09.** Next: a comprehensive customer guide generation test (real-world content quality, scalability and
  performance); then **Shared Intent & Discovery Intelligence** (assessment first), then **C4 Guide
  Output Refinement & Management**. Later, by the user's choice: G3.1b, W3
  architecture inventory and capability catalog, W4 Presales Demo reassessment (fresh recordings from the user; no
  deletion before a reviewed dependency audit), W5 Knowledge Engine, W6 storage and portability.
- **W1 limitations and deferred optimizations:** ROADMAP W1 "Deferred" (cache storage growth, Demo Reference
  stamps, main-session token tracking, R9).
- **Deferred observations and gaps:** ROADMAP W2 (alias screen-state fidelity, scope-aware outcomes, validation gaps,
  technical limitations). None blocks the accepted milestones.
- **Start a new session by reading:** this file, then docs/project/ROADMAP.md (workstreams), docs/project/DECISIONS.md (D-S1, D-G4,
  D-G2), docs/architecture/SOLUTION-GUIDE.md and docs/user/USER-GUIDE.md as needed; guide standards in `factory/standards/guides/GUIDING.md`,
  `WRITING.md`, `SAMPLE-CONTENT.md` and `factory/standards/guides/COMPOSITION.md`.

## Checkpoint
- **Accepted:** M01–M06 (capture, player, design, Studio, reference intelligence and refinement, customer demos),
  the M07.1 integrated workflow and **M08 Performance & Optimization** (2026-12-06).
- **Not started:** M07.2. Don't start it, or any other milestone, without the user's go-ahead.
- **Knowledge Engine integration** (2026-12-07): installed (generation 2, 57 documents), MCP verified for the main
  session and subagents. First real end-to-end test with a new recording is next.
- **Automatic target scrolling:** complete and visually accepted (2026-12-07). The player and Studio scroll step
  targets into view; evidence extractor version 2 lists controls reachable by scrolling as `(scroll area)`. Every
  reference and customer demo runs this runtime. The temporary test copy was removed after approval.
- **Pending the user's review:** cross-reference composition (the composed Al Rajhi demo is accepted visually), the
  personalization standard and optional supporting context.
- **Asset Size Optimization + Capture Assistant Integration:** complete and accepted (2026-12-07).
  - Shared assets in deliverables (`platform/pack.js`): all `demo.html` 461 → 94 MB, and screens stay byte-identical.
  - Optional Capture Assistant: `factory.js capture login | capture "<url>" --id x [--reference]`. The session profile
    `~/.demo-factory/navattic-profile` is protected by the Keychain.
  - The test artifacts and the old POC profile (mock keychain) were removed after approval.
- **Interactive Product Guides** (2026-12-07):
  - **Architecture approved, with refinements:** docs/GUIDE-ARCHITECTURE-PROPOSAL.md (phases G1–G5).
  - **G1, Production Coach Runtime: complete and accepted (2026-12-07).** The final refinement widened the spacing of the chapter tabs (Coach only).
  - **G1.5, Guide References and lifecycle folders: complete and accepted (2026-12-07, after visual review).**
    Plan and decisions: docs/GUIDE-REFERENCES-AND-LAYOUT-PLAN.md, D-G3. Layout defined once in `factory/platform/paths.js`:
    `inbox/`, `recordings/`, `references/`, `outputs/`, each with `demos/` and `guides/`. Migration verified file by
    file (record, journal, backups and rollback in `archive/2026-12-07/g1.5-migration/`); no deliverable was rebuilt.
  - **G2, Guide Intelligence: complete and accepted (2026-12-07, after visual and functional review)** (docs/G2-GUIDE-INTELLIGENCE-REPORT.md, refinements §7–8).
    Limitations carried to G5 and the reusable improvements for demos (Anchor Intelligence, Comfortable Scroll
    Positioning; not adopted by demos) are listed in docs/project/ROADMAP.md.
  - **G3, Task discovery and catalog: complete and accepted (2026-12-07, visually and functionally)** (docs/G3-TASK-DISCOVERY-REPORT.md).
    Catalog of `cdgc-implementation-walkthrough` (6 tasks, 3 shared subtasks) in its `_internal/catalog/`; second guide
    `references/guides/cdgc-create-domain/guide.html` (T1) created with `guide new`.
    **Educational correction (GUIDING.md 5a):** native or standard, custom and illustrative configuration are distinguished;
    both guides were corrected in place (no regeneration; the temporary backup was removed after approval).
    **G3.1 Reference Library Intelligence:** plan approved 2026-12-07 (G3.1a → b → c, each reviewed before the next).
    **G3.1a accepted.** **G3.1c built, awaiting your review** (G3.1b Reference Independence deferred; Guide References still need
    their recording to rebuild): automatic generation plan, duplicate candidates and durable decisions (`guide plan|decide`),
    safe `guide refine`, library metadata (`library meta`), lightweight replace protection, the Continuous Intelligence
    Improvement workflow (docs/project/LESSONS-LEARNED.md). G4 is deferred; the existing Demo Studio is unchanged.
    Built: `factory/evidence/anchors.js` (generic anchor intelligence), `factory/guides/guide.js` (signals, brief, validation),
    `factory/standards/guides/GUIDING.md` (AI standard), `factory.js guide brief <id>`. The Create Business Term Guide Reference
    was regenerated by a fresh AI context; G1 is kept in `archive/2026-12-07/g2-before/` (with a code snapshot).
  - **G1.5 housekeeping** (2026-12-07): about 7.4 GB reclaimed in total. Audit: stale guide-screen cache entries (0.62 GB), leaked temporary guide builds (1.88 GB, cause fixed), `.DS_Store` files. Final cleanup after acceptance: removed the failed Unity Retail trial imports (3.6 GB), the unused saved-page asset matches (568 MB), the M07.1 validation copy (127 MB) and the M05 review copies (70 MB), all without active dependencies; the archived original HARs were compressed losslessly (576 → 63 MB, verified). `archive/` 5.75 GB → 0.82 GB.
    - Guide Reference: `references/guides/cdgc-create-business-term/guide.html` (G2, accepted; report `_internal/report.md`). Its guide recording: `recordings/guides/cdgc-implementation-walkthrough`.
    - Authoring: `factory.js guide brief <id>` → AI by `factory/standards/guides/GUIDING.md` → `factory.js guide build <id> [--check] [--update-source]` (`factory/guides/build-guide.js`).
    - Coach is a Guide Template (`factory/runtime/themes/coach/`, `theme.json` family "guide"). Demos never embed it.
    - Runtime: `factory/runtime/player/guide-runtime.js`, loaded only into guides through opt-in `DemoPlayer.host()` extension points.
    - Screens are read from the recording. The content maps are applied in a temporary folder, and derived screens are cached in `.cache/guide-screens/`.
    - The evidence (source screens: private maps only) is pinned by fingerprint. A changed recording or private map stops the build; a sample-value change is re-validated without new evidence.
  - **Design reference, kept until the full guide integration is accepted (G5 cleanup, with approval):** `review/guide-poc/playground/` and the POC (`review/guide-poc/`, D-G1).
  - Approved future enhancements, not scheduled: see the Enhancement backlog in docs/project/ROADMAP.md.
- **Guide Factory calibration + full-cycle retest** (2026-12-07): improvements implemented (anchors, validation precision, TASKS.md
  granularity/orientation, SAMPLE-CONTENT.md, mandatory Task Discovery Review `guide plan --confirm`, no playback build on guide import,
  demo baseline content-map). `cdgc-guide-recording-2` was archived by provenance (6 references, catalog, decisions) to
  `archive/2026-12-07/guide-recording-2-v1/` (rollback) and re-imported from the raw capture. Task Discovery Review confirmed by the user
  (T2 skipped); five new guides built from the recording (cdgc-create-policy, cdgc-find-business-term, cdgc-create-system,
  cdgc-create-data-set, cdgc-sign-in-open-cdgc) with the recording world (`catalog/content-map.json`). **Visually accepted by the user (content, granularity, context, experience);** a fix round followed (data set Parent value, screen flashing, picker scroll jumps, green markers removed, private-map and privacy check, validation gaps) and all 7 guides were rebuilt. The user reports it as fine; `archive/2026-12-07/guide-recording-2-v1/` stays the rollback.
- **Original HAR compression** (2026-12-07): complete and accepted (2026-12-07). Imports store originals as
  verified lossless `.har.gz`; the importer reads them transparently with unchanged fingerprints. The existing
  originals were compressed: 663 → 96 MB (the ZIP stays as it is).
- **Reference Selection & Approval** (2026-12-07): complete and accepted (2026-12-07). Every customer demo needs
  the user's approval of its references (CUSTOMER-DEMO.md 3), recorded in `request.json` `selection`; `customer pack`
  and `build` enforce the approved references and edits revisions.
- **Migration to Windows + private GitHub: accepted (2026-12-08, including your visual acceptance)** (docs/history/MIGRATION-windows-2026-12-08.md).
  - **Primary workspace:** `C:\dev\demo-factory-next` (Windows). Private repository https://github.com/mqasem92/infa-demo-factory (branch `main`).
  - **Cross-platform evidence fingerprint** (`evidence/extract.js`): a canonical gzip OS byte plus a stored `content_fingerprint`.
    Existing pins are unchanged.
  - **Isolated legacy pin:** `cdgc-create-business-term`, left untouched by your decision. A build or composition pack
    refuses it until it is resolved.
- **Guide Reference creation and validation:** completed (your confirmation, 2026-12-08).
- **Guide Composition & Personalization** (docs/GUIDE-COMPOSITION-PLAN.md; plan C1–C4 approved 2026-12-08 with your refinements):
  - **C1 (request, selection, coverage): accepted 2026-12-08.**
    - Skill `/interactive-guide`, standard `factory/standards/guides/COMPOSITION.md`, commands `guide compose list | check | pack`.
    - Example plans (approval pending; review artifacts): `outputs/guides/riyadh-municipality/glossary-and-policy-foundations`
      and `outputs/guides/general/catalog-a-data-warehouse`.
  - **C2 (composed guide build): accepted 2026-12-08.**
    - `guide compose build <dir> [--check]` (`factory/guides/build-composed.js`), composition text by COMPOSITION.md 6.
    - Multi-task Coach support (task cards, per-task chapter tabs, overall completion); single guides unchanged.
    - C2 review artifact: `outputs/guides/general/glossary-domain-and-policy/` (superseded by the C2.1 guide; its plan
      predates the C2.1 rules; remove after approval).
  - **C2.1 (guide intelligence refinement): accepted 2026-12-08.**
    - Foundational tasks are found from evidence (catalog relations, entry tasks) and included by default or left out
      with a reason. Writing standard `factory/standards/shared/WRITING.md` with checks; composition schema 2; educational checks.
    - **Review guide:** `outputs/guides/general/glossary-domain-and-governance-policy/guide.html` (Sign In and Open
      Data Governance and Catalog → Create a Glossary Domain → Create a Governance Policy; 63 learner steps).
    - Test plans (approval pending): `general/get-started-find-business-term`, `general/register-system-and-data-set`;
      the Riyadh plan was revised (sign-in included).
    - The 7 Guide References show Title Case warnings for their task and chapter titles. Correcting them (guide refine)
      is your decision.
  - **C2.2 (Coach template redesign): accepted 2026-12-08.** The approved design is the production Coach
    (`factory/runtime/themes/coach/`; runtime unchanged; docs/project/DECISIONS.md D-G2). Rebuilt with it:
    `references/guides/cdgc-create-policy/guide.html` and `outputs/guides/general/glossary-domain-and-governance-policy/guide.html`.
    Other guides adopt it when rebuilt (`guide build <id>`, `guide compose build <folder>`). The design playground was removed.
  - **C2.3 (Educational Intelligence): accepted 2026-12-08** (DECISIONS.md D-G4). Instruction versus example
    (`example`, build-derived `step.ui` rendered by the Coach), evidence-filtered learner input and example relevance
    (GUIDING.md 0, 4a), capability-oriented summaries and guide titles (WRITING.md "Summaries", "Guide titles"),
    `guide refine --apply --check`. Test outputs: `references/guides/cdgc-sign-in-open-cdgc` (7cd24f521775),
    `cdgc-create-domain` (fc81375ee754), `cdgc-create-policy` (6dfe56afd8f2) and
    `outputs/guides/general/glossary-domain-and-governance-policy/guide.html` ("Structure and Govern Business Data").
    The other references keep pre-C2.3 content (they validate; warnings show what a regeneration would improve).
  - **C3 (business context and personalization): accepted 2026-12-09** (D-G5; docs/GUIDE-COMPOSITION-PLAN.md "C3 design").
    `guide compose context <dir>` writes the context pack; `guide compose build` applies and validates the context.
    The Riyadh plan was revised to Sign-in → Domain → Policy (Business Term reported missing; legacy pin not repaired).
  - **Not started:** C4 lifecycle, refinement, quality and integration.
    G3.1b pending; G4 Guide Studio deferred indefinitely (D-S1).
  - Guides are an independent path: no dependency on the customer demo workflow.
- **W1 Round 1, E1 + E2 (accepted 2026-12-08):** run telemetry (`factory/platform/metrics.js`, `factory.js metrics`,
  `.metrics/runs.jsonl`), validation tiers (SOLUTION-GUIDE 8a, PRINCIPLES 8), settle signals in the player
  (`DemoPlayer.busy`) and guide runtime (`GuideRuntime.active.settled`; a timeout is a failure), one parallel browser suite
  `factory.js check <name|path> … [--jobs N]` (guides: runtime + Coach step/semantic checks + journey,
  `factory/runtime/themes/coach/check.js`; demos unchanged in scope), data-level raw-bold check in the guide build. The C2.3
  scratchpad scripts are replaced. Existing deliverables were not rebuilt: they are checked with the earlier fixed waits
  until their next rebuild.
- **W1 Round 2, E3 + E4 (accepted 2026-12-08):** incremental validation (`factory/platform/memo.js`,
  `.cache/memo`: keys = content + engine fingerprint of all Factory code): trusted validation stamps in the guide build
  (single, refinement, composed), evidence and signals reused while the screens are unchanged, screen identity in the
  render cache, browser `check` reuses a passing unchanged page (`--force`), `npm test` (node:test invalidation tests).
  AI efficiency: `.claude/agents/factory-author.md` (one Opus authoring agent used by all skills), `factory.js evidence
  <id> --visits a-b | --find`, `guide refine … --steps` (targeted request.md), automatic subagent usage via the
  `SubagentStop` hook (`factory/platform/metrics.js hook`). Token savings are measured on the next real authoring task.
- **M08 backlog** (not scheduled; each needs approval): parallel
  rendering, a two-stage composition pack, reuse of a customer world, personalization caching, branding and
  advanced guide features.

## Rules that matter every time
- Product knowledge (factory/standards/shared/PRODUCT-DOCS.md): the local Knowledge Engine (MCP `informatica-docs`) is preferred
  for official facts, web research is fully available, and the AI combines sources and reasoning by judgement. Recorded
  screens stay the source of truth for what is shown; findings go in `product-docs.md`.
- Navattic HAR recordings only. Offline deliverables, English only, no real personal data in narration.
- Customer demos: never generate before the user approves the reference selection, even for one or a named reference
  (CUSTOMER-DEMO.md 3). One reference is the normal case; combine only via an approved composition plan (3a).
- Don't change original references unless asked. Customer demos are independent.
- Automated checks are technical only; the user gives visual acceptance.
- Temporary review artifacts (test copies, screenshots) are removed once the user approves the results.
- Fix once, detect next time: after fixing a reusable technical issue, extend the existing checks to catch it in
  future demos where practical (PRINCIPLES.md 7).
- Validate by scope and reuse unchanged results; never weaken a check (PRINCIPLES.md 8). Prefer proven libraries,
  built-in platform features and existing tools over custom infrastructure; evaluate them first (PRINCIPLES.md 9).
- Authoring subagents: the `factory-author` agent (Opus) with a short task message; selective evidence
  (`factory.js evidence`); usage is recorded automatically.

## Commands (`node factory/factory.js …`)
| Task | Command |
|---|---|
| Overview | `status` · `inbox` |
| Recording → reference | `import <file> --id <id>` (kind from `inbox/demos/` or `inbox/guides/`; `--demo`/`--guide` for a file elsewhere) → `reference <id>` → AI authoring → `reference <id> --generate` |
| Supporting documents | `context <id> [<folder>]` |
| Customer demo | `customer library --brief` (→ `--only a,b`) → your approval → `customer pack <dir>` → AI → `customer build <dir> [--check]` |
| Refinement | `refine <demo> [--steps …|--chapter n|--missing] [--targets]` → AI → `refine <demo> --apply` |
| Rebuild, look | `rebuild <name|all>` · `look <file> <demo>` |
| Technical check (demos, guides) | `check <name|guide id|folder> … [--size WxH] [--focus] [--jobs N] [--force]` (a passing unchanged page is reused); validate by tier (SOLUTION-GUIDE 8a) |
| Telemetry | `metrics [--since d] [--last n]` (subagent usage recorded automatically; `metrics note …` only without the hook) |
| Selective evidence, engine tests | `evidence <guide id|reference> [--visits a-b] [--find "words"]` · `npm test` (cache invalidation) |
| Product documentation | `knowledge` (install or update from `knowledge-updates/`; status). Update workflow: USER-GUIDE 2a |
| Reference Library (G3.1a) | `library [--brief] [--demos|--guides] ["<words>"]`: derived, validated Demo and Guide References (the Task Catalog is the recording-level task discovery: `guide tasks`) |
| Automatic guides, refinement (G3.1c) | `guide plan <rec>` → `guide decide <rec> <task> --skip\|--keep-both\|--replace <id>` → `guide new` · `guide refine <id> --request "…" [--steps a..b]` / `--apply` · `library meta [--check]` · `library uses <path>` |
| Guide tasks (G3) | `guide discover <recording> [--private-check [--fix] | --steps a-b | --apply]` → AI (`standards/guides/TASKS.md`) · `guide tasks ["<words>"]` · `guide new --task "<words>" [--id x]` |
| Guide Reference | `guide brief <id>` → AI (`standards/guides/GUIDING.md`) → `guide build <id> [--check] [--update-source]` → `references/guides/<id>/guide.html` |
| Guide composition (C1–C3) | `guide compose list` → AI plan (`standards/guides/COMPOSITION.md`) → `guide compose check <outputs/guides/…/g>` → your approval → `guide compose pack <…>` (pins, pack.md, context pack) → AI `composition.json` + `context.json` (customer or several worlds) → `guide compose build <…> [--check [--fast]]` (`--fast`: context-level checks while authoring; the full check before delivery) → `<…>/guide.html` · `guide compose context <…>` rewrites the context pack |
| Capture (optional) | `capture login` · `capture "<url>" --id x [--guide] [--reference]` → `inbox/demos/` (or `inbox/guides/`) |
| Housekeeping | `tidy [--apply] [--clear-cache] [--originals]` (`--originals`: compress original HARs in `recordings/` and `archive/` only) |

## Library and demos
- **Reference Demos** (`references/demos/`):
  - idmc-platform-overview (CDGC, marketplace, lineage, DQ);
  - cdgc-unity-retail (CDGC governance, lineage, data quality, privacy, Marketplace ordering and observability; retail
    sample data; 115 steps; captured with the Capture Assistant POC; product docs used via the Knowledge Engine);
  - mdm-c360-foundation and mdm-c360-with-context (the same recording; the second has documents);
  - the *-generated references used by the M06 demos.
- **Customer demos:** `outputs/demos/{stc, emirates-nbd, dewa, al-rajhi-bank}/…`.
  - Al Rajhi: executive-trusted-financing-data, experimental-product-360, persona-customer-360 and
    end-to-end-idmc (composed; accepted visually).
- **Player:** all demos were rebuilt on 2026-12-07 with the current player (sticky bars, tooltips, automatic target
  scrolling). Existing evidence stays at extractor version 1 until a reference is extracted again.

## Open decisions (the user's)
- The standalone POC folder `~/claude/navattic-capture-poc/` (code and its output, outside the project) can be
  archived or deleted; the Factory doesn't use it.
- Real company and person names in the two C360 references.
- `outputs/demos/al-rajhi-bank/executive-trusted-financing-data`: `customer build` now stops because idmc-platform-overview's
  captures were rebuilt (2026-12-05 14:57) after the demo was pinned. Its built files are unaffected; a re-pack needs
  your reference approval.
- Built files keep informational old paths until their next rebuild: customer `demo.html` metadata and every
  `studio.html` "save into …/edits/" hint (no functional effect; approved decision 3). A rebuild refreshes them.
- Kept on purpose (your decision, G1.5 cleanup): `archive/2026-12-05/idmc-before-asset-recovery/` (645 MB, rollback of the
  asset fix), `.cache/pack/` (241 MB), `archive/2026-12-07/g1.5-migration/` (rollback), `review/guide-poc/` with the
  design playground (1.8 GB, until the guides are fully accepted). Measured on 2026-12-08: `archive/` is 4.3 GB (it
  includes the guide-recording-2 rollback) and `.cache/guide-screens` is 33.5 GB, derived and not migrated.
- Re-import ref-poc and ref-advanced to recover icons, and the AG Grid icons HAR.
- A real Product 360 banking recording (planned).
