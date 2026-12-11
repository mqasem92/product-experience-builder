# Current state (read first)

Type: state

One page, overwritten at each step. Updated 2026-12-11. Product: **Product Experience Builder** (PEB; repository and folder `product-experience-builder`, D-P18; Factory Engine in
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

- **Customer Demo Generation cycle closed (2026-12-10):** the work items of D-P16 (L-91) and Packages A (safe files, L-92), B (narration, continuity, Standard flexibility, D-P17) and C
  (discovery, reuse, speed, L-93 to L-95) are **accepted**. Real demos approved: two for Almarai and `mobily/device-sales-marketplace`.
- **Mobily validation (2026-12-10):** visually approved by the user: adaptive discovery, persona-led storytelling, part of a reference, and non-consecutive sections (reference steps 1-12 and
  41-52) joined into one Marketplace journey (24 steps, about 9 minutes). Built in Business mode, because Standard always keeps the whole reference.
- **Not yet measured:** the time the shared customer world saves has not been measured independently; Mobily was a new customer, so it could not show it.
- The Executive Almarai demo shows its own names where they differ from the adopted ones, until it is rebuilt.

- **Demo-to-Guide (Phase 4) accepted and closed (2026-12-11):** visually approved by the user. "Explore How" in the V5 demo, guide collections, one Yes/No question in discovery
  (CUSTOMER-DEMO-76 to 81, COMPOSITION-76, D-P19), and unused stylesheet pictures left out of deliverables. Validation demo: `almarai/trusted-product-data-journey-guides`, a copy; the
  approved Almarai demo without guides is unchanged. Remaining Studio, matching and personalization limitations wait for the dedicated QA cycles: ROADMAP.md, item 12.
- **Reference Intelligence cycle closed (2026-12-10, L-96):** meaningful screen coverage, narration planning, product switches and the approved writing style are **accepted**. The revised
  `idmc-platform-overview` (51 steps, 12 silent) is visually approved and replaces the 52-step version, which is in `workspace/archive/2026-12-10/`. Demos made from the earlier version keep it.

## In progress: Product Experience Capture (PXC) integration (branch `pxc-integration`, not merged)
Implemented (2026-12-11): native `.pxcap` import, recorded actions and scroll positions, and author intent (Focus Markers and notes) across Reference Demos, Guides and Customer Demos
(AUTHORING-43, GUIDING-62, TASKS-24, CUSTOMER-DEMO-82; contracts recording.md and pxcap.md). **Next:** the user's new recordings, end-to-end validation, visual approval. Only then the
permanent retirement of Navattic, HAR and their capture tools, as a separate commit. No merge or push without the user's approval. Open lessons: L-89, L-98.
**First PXC Reference Demo (2026-12-11):** `marketplace-trusted-analytics-sharing` (68 steps, 7 chapters), generated, reviewed and checked; **waits for the user's visual review**. Performance measured: ROADMAP, item 13
(recommendations, none approved).
**First PXC guides (2026-12-11):** two recordings, `cdgc-glossary-hierarchy` and `idmc-admin-users-groups-roles`, became six Guide References, built and checked; they **wait for the user's visual review**:
`cdgc-glossary-domain`, `cdgc-glossary-subdomain`, `cdgc-glossary-business-term` (they supersede `cdgc-create-domain`, `cdgc-create-subdomain`, `cdgc-create-business-term`; nothing was removed and no
guide output changed) and `administrator-create-user`, `administrator-create-user-group`, `administrator-create-user-role` (new product: Administrator). On approval, discovery's privacy gate now honors the
map's `keep` list (L-99). Performance: ROADMAP item 13, PERF-9 to PERF-13.
**Guide Discovery and Composition Intelligence (2026-12-11, accepted; D-P21, L-103, L-104):** the first composed guide from PXC references, `user-access-setup/set-up-user-access` **r002** (generic; role, group,
user), is visually approved. Tasks that build on each other share their entities in every composed guide, generic or customer, whatever the recording order or product; discovery asks generic or
customer-specific when the request does not say it. Remaining limitations: ROADMAP item 15. Four earlier guides would be stopped at their next build; they are **not** repaired, because the legacy cleanup
removes all Navattic and HAR based assets. Its early screens still showed later names until L-105 (fixed; the same revision was rebuilt).
**Product branding (2026-12-11; D-P22):** each build adds the ecosystem's logo and accent, found from the recorded web addresses (`knowledge/ecosystems.json`, `knowledge/brands/`). The design is approved. Only
`user-access-setup/set-up-user-access` was rebuilt; other outputs adopt it at their next build. Committed on `pxc-integration`, not merged or pushed.
Every Demo and Guide QA cycle now ends with a performance report (D-P20).

## Standing notes
The remaining sample-data, privacy and empty-content findings are in the ROADMAP backlog.
Do not regenerate existing demos or references for the new narration style. Do not regenerate an approved reference, commit or push without the user's go-ahead. L-89 (privacy
detection) is best done before a new recording. Do not redesign V5 or change Guides. Known limitations: ROADMAP.md, items 9 to 12 and 15; one engine test ("world coverage", `tasks-world.test.js`)
fails now and then, when a temporary file of `memo.test.js` disappears during the run.

## Decisions waiting for the user
- **Marketplace reference:** are "Daryl Malone (Deleted)" and "Alessia Cartwright" in `marketplace-trusted-analytics-sharing` real people? Until answered, do not share that demo outside.
- **Administrator references:** is the phone number of the existing user "Jamie L." in the users list a placeholder? Until answered, do not share `set-up-user-access` outside.
- **IDMC privacy findings:** `idmc-platform-overview` still shows a signed-in person's name, a user name in a chat, a person-like customer name and internal-looking addresses (ROADMAP backlog). The user checks them before sharing it outside.
- **MDM sample data:** are the e-mail addresses (some at real company domains) and the user name in `mdm-c360-basic-readiness` synthetic? Until answered, do not share that demo outside.
- **Backup:** `C:\dev\df-backup-organize-2026-12-09` stays until Phase 3 is accepted.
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
- L-98: A screen rendered on an overloaded machine stays in the cache
- L-100: The world check rejects readable names for camelCase test names
- L-101: Discovery took a page counter for unfinished work
- L-102: Private values outside the mapped texts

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
