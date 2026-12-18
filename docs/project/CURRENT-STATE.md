# Current state (read first)

Type: state

One page, overwritten at each step. Updated 2026-12-15 (L-140: product text and pictures protected in customer demos, awaiting acceptance; L-139 awaiting acceptance). Product: **Product Experience Builder** (PEB; repository and folder `product-experience-builder`, D-P18; Factory Engine in
`factory/`; INFA Demo Factory was the POC name). Documentation map: [docs/README.md](../README.md). Roadmap:
[ROADMAP.md](ROADMAP.md). Active phase plan: [PLAYBOOK-PLAN.md](PLAYBOOK-PLAN.md) (Implementation Playbook, a scoped exception to the Feature Freeze, on the branch `feature/implementation-playbook`).

## Where we are
- **Accepted and closed:** Presales Demos, Interactive Guides and their lifecycles, Demo-to-Guide (D-P19), Guide Discovery and Composition Intelligence (D-P21), product branding (D-P22), Product
  Experience Capture as the only recording source (D-P23), Performance Optimization (D-P24), organization by product (D-P25), Knowledge Bases (D-P26).
- **Reference Bundles, the Product Experience Hub and the onboarding: completed on 2026-12-11 (D-P27).** The Hub is a private GitHub repository; it distributes two
  Knowledge Packages and, since 2026-12-13, two Reference Bundles (Customer 360 Foundation v1, AI Governance & Regulation with Informatica CDGC v1).
- **Clean production workspace (D-P28; cleaned again on 2026-12-13):** after the benchmark QA cycle all test recordings, references, demos, guides, customer profiles, business worlds,
  archives of test content and caches were removed, and the benchmark workspace was deleted at the owner's request. Cleared again on 2026-12-13 for the consumer lifecycle test (verified backup: C:/dev/peb-backup-2026-12-13, with SHA256SUMS.txt): no recordings, references, worlds, experiences, bundle files or caches; `bundles/HISTORY.md` keeps the publishing history; the Knowledge Bases (informatica v3, mulesoft v2) and their
  package archives stay installed; `.metrics` keeps the performance history. Since then the workspace holds the two installed Demo References and their worlds (`c360-foundation-readiness`, `cdgc-ai-governance-regulation`), the research profiles of Aramco and MOHAP, and the accepted Aramco demo `ai-governance-energy` (r003). The source recordings stay outside the workspaces (the owner's downloads and the 2026-12-11 backup).
- **Bundle-owned lifecycle (D-P29, implemented 2026-12-13):** a focused usability exception to the freeze. The bundle id is the identity; installing a version makes the
  library follow it (automatic update and withdrawal; one question only for the user's own content or another bundle's version); `bundle remove|restore`, `library remove|restore`;
  next versions from installed bundles, numbered after the Hub's (`--after`); privacy reviews in `bundles/HISTORY.md`. 250 engine tests pass. The Hub holds two published v1
  bundles (`c360-foundation-v1`, `cdgc-ai-governance-v1`) and the workspace is empty for the test. **Next:** the owner's clean consumer lifecycle test with the published bundles.
- **Customer demo performance (L-133, implemented 2026-12-13):** after the MOHAP customer demo (AI Governance reference from the bundle; approved, kept as the quality and performance baseline) took 49 minutes: `customer prepare <reference>` (started in the background during discovery; pack 8.7 s after it), the build's content render shared with the evidence (evidence 25.7 → 7.2 s), part checks without re-personalizing every screen (3.5 s side by side), the context world kept current by a demo's later builds and a complete `adopt`, shared names settled before parallel authoring, reviewer batching (CUSTOMER-DEMO-70). 251 engine tests pass. **Next:** the owner generates a demo for another customer from the same imported reference.
- **Customer-Inspired Personalization (D-P30, implemented 2026-12-13):** customer demos and customer guides are inspired by the customer, never represent it:
  no customer name, researched fact or claim on screen; the organization described by its kind; a persona with a first name only (CUSTOMER-DEMO-88). `factory/content/inspired.js` refuses the
  name in the story, content map and guide context; the built page carries no customer metadata. The template owns a fixed illustrative statement on the wider opening and completion card
  (demo-experience.md). The earlier customer demos (Aramco, MOHAP), their customer worlds and review copies were test artifacts and were removed; research profiles kept. 254 engine tests pass;
  the template browser check passes at 1512x860 and 1024x600. Template visually accepted by the owner (2026-12-13); confirmed by the approved Aramco demo (2026-12-13).
- **Customer demo optimization milestone (L-135, implemented 2026-12-13):** completeness and consistency moved to authoring time: every text that
  carries the source world has one owner part (0 unowned on both references), wider gate and lint (frame family, translations, unscoped values, HTML codes, story names),
  brief names follow the brief, record names reach the story, `customer fix` for batched review corrections, `customer find --screen`, Standard reads only the screens it writes.
  258 engine tests pass. Confirmed by the approved Aramco demo (2026-12-13; L-135 closed).
- **Industry portfolio (L-136, D-P31): accepted on 2026-12-13.** One mind makes the shared decisions, parallel authors execute them: the main session plans the
  inventory's record names in the context's core business, identifier stems, people and frame labels in request `names` from `pack/world.md`; part authors write only their
  records' texts. The owner tested and visually approved a fresh end-to-end Aramco demo (`experiences/aramco/informatica/demos/ai-governance-energy`, r003, Full Product
  Journey, 54 steps): about 25 of 39 use cases in the energy core business (previous run 2), 3 cross-part review fixes (about 9), one review batch without a recheck, subagents
  9.2M tokens (12.6M), generation 28.2 min after approval (previous run 23.0 min; session 31.2 min). This run also confirms L-135 and D-P30 (customer name on no screen).
  Three-run comparison in VALIDATION-BASELINE; the non-blocking follow-ups (identifier stems, sort order of renamed records, frame-gate label matching, and others) and the demo's
  content limitations are in the ROADMAP backlog (item 21). The quality and performance cycle (D-P29, L-133, D-P30, L-135, D-P31) is closed and committed on 2026-12-13; the project returns to Feature Freeze. Still pending: the consumer lifecycle test (L-132). After this
  engine update every installation rebuilds its existing Demo References once (`factory.js rebuild <reference>`, INSTALL.md "Update") so they carry the D-P30 template.
- **Two blocking engine fixes from real Guide Reference work (2026-12-13; confirmed by 12 Guide References from `cdgc-part-2` and `cdgc-part-3`,
  approved by the owner on 2026-12-13; nine CDGC concepts added for them):** L-138, a capture whose Excel Online screens declare
  82 web fonts (about 640 MB per screen) imports: the preview writer leaves out the fonts no style on the screen names and encodes files on first use
  (`cdgc-part-3`: 121 steps, Excel screens 19.6 MB, browser font check clean). L-137, discovery's progress marker is a text a persistent label gains
  and loses, so an object's name or a list counter no longer blocks a task's end (also closes L-101; the intended `cdgc-part-2` plan validates in a copy).
  261 engine tests pass. Follow-ups (missing concepts, check gaps the authors reported) are in the workspace notes.
- **Asset-type-aware, semantic naming (L-139, implemented 2026-12-14, awaiting the owner’s visual acceptance; not committed):** BUSINESS-CONTENT-14: a name’s form follows its naming class (business names in words, technical identifiers in their convention, codes in their pattern); the class is semantic (declared on the entry, inherited through the asset’s identity, else the `naming` of its product concept; never a label or the spelling), checked by one shared `nameForm` in business worlds, guide contexts and customer demos. Repaired: worlds `cdgc-part-1/2/3` (“Sales Performance”, “Branch Performance”), Guide References business domain, subdomain, business term, metric (refined) and bulk import (rebuilt), the Aramco guide r002 (“Refining Operations”, “Crude Processing”) and its customer world; 43 concepts classified; the three approved customer demos declare their technical stems (metadata only). 264 engine tests pass; L-100’s camelCase part closed. **Next:** the owner’s visual check of the four refined references and the Aramco guide.
- **Product text and pictures protected (L-140, implemented 2026-12-15, awaiting the owner's acceptance):** found on a customer demo for an energy producer built from a retail marketplace reference: a one-word record rename ("Product" → "Materials") changed the product's own labels ("Materials 360"), the context world remembered it, and record pictures of the source world stayed. Now: a word-level replacement never changes the product's own text, decided by element role and ownership (`native.js` `productText`; CUSTOMER-DEMO-89), refused by `--check` and the build; the context world prunes the building demo's own unused entries (`prune`; other demos and `adopt` untouched); data-image decisions are `empty` or `keep` with a reason, validated, and an undecided record picture or an entry that matched no picture stops the build (PERSONALIZATION-9, `imageRuleErrors`). 268 engine tests pass (4 new in `product-text-guard.test.js`); the energy customer demo that exposed it (no engine, standards or reference change) re-checked: 45 steps, no false positive, defect reintroduced and refused. Open (backlog): titles shortened to the recorded length without a warning; `--check --part` without the story file.
- **Implementation Playbook phase (authorized 2026-12-18; scoped exception to the Feature Freeze):** the third experience type, on the branch `feature/implementation-playbook` ([PLAYBOOK-PLAN.md](PLAYBOOK-PLAN.md)). P0 and **P1 Methodology Integration accepted on 2026-12-18:** standards METHODOLOGY.md and PLAYBOOK.md (`factory/standards/playbooks/`), methodologies in the installation (`knowledge/methodologies/`: CDGC and Customer 360, draft 0.3), `factory/knowledge/methodology.js`, `factory.js methodology`. P0 findings recorded as L-141 to L-144. **P3 (guided practice) accepted on 2026-12-18 and pushed to the feature branch:** one practice guide per playbook (a collection guide output whose build now writes `_internal/compose/collection.json`), step links with coverage for the author (`factory/playbooks/practice.js`), Practice Mode in the template with a bridge (`runtime/themes/playbook/practice-bridge.js`), practice recorded apart from completion, packaging `single` (default) or `folder` (`--package`), measured in Chrome, Edge and Firefox (one file is the default, plan decision 18); contract section 5, PLAYBOOK-12 to PLAYBOOK-15, L-147, L-148. **Design direction: Concept A3 accepted on 2026-12-18** (outside the repository, `C:\dev\peb-playbook-prototype\p35\concept-a3\`); **P3.5 (A3 production integration) accepted on 2026-12-18 and pushed to the feature branch; A3 is the production playbook experience:** schema `playbook` v2 (instruction language, prerequisites with setup, `applies`, repeat, decisions, note anchors, tree blocks, `minutes`, `practice.note`; `validate.js`, `skeleton.js`), the build strips `sources` and `_`-fields and adds the pre-paint appearance script (`look.js`), the template rewritten as A3 (`theme.css`, `theme.js`, `shell.html`; learner state v2 with v1 migration; All deliverables; required-only progress), Escape forwarding in `practice-bridge.js`, the browser check rewritten for the A3 page, FieldFlow fixture v2 and a 38-task scale generator; contract sections 3 to 5, PLAYBOOK-8 amended (decision 22), PLAYBOOK-16 to PLAYBOOK-21 (PLAYBOOK-21: unconditional text holds for every applicability answer; applied in P4 authoring and review); decisions 21–23 implemented; the owner's two final findings fixed (the drawer closes when the window widens past the narrow layout, with a check; scope-neutral Northgate wording). Validation at acceptance: npm test 285/285; the seven P0 baseline rebuilds SAME (known L-141..L-144 unchanged); browser checks Northgate 104/104, folder 104/104, FieldFlow 107/107, scale 64/64. Review builds stay outside the repository. The Northgate review content proves the experience only: it is not a complete implementation playbook (its tasks 3 to 6 are converted P3 content; P4 authors real playbooks). **Next: P4 (creation workflow and the general CDGC playbook), awaiting discussion and the owner's authorization.** **P2 (template, runtime and build) accepted on 2026-12-18 and pushed to the feature branch:** `factory/playbooks/` (plan, scope validation, skeleton, validation, build), `runtime/themes/playbook/` (from Concept C3), `factory.js playbook skeleton|check|build`, synthetic fixtures (FieldFlow; a generated scale fixture, 38 tasks since P3.5), contract `docs/contracts/playbook.md`.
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
- L-100: World comparison has no organization scope (its camelCase part is closed by L-139)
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
- L-132: The bundle lifecycle followed references instead of bundles (implemented, D-P29; awaiting the consumer lifecycle test)
- L-141: No existing customer demo can be rebuilt since L-140 (historical test outputs; not repaired in the playbook phase)
- L-142: A refined Guide Reference keeps an out-of-date manifest
- L-143: The browser check reports private data in an approved composed guide
- L-144: The C360 Foundation Reference Demo fails three journey checks

## Commands (`node factory/factory.js …`)
| Task | Command |
|---|---|
| Workspace (default `workspace/`) | `init [<folder>] [--use]` · `doctor [--fix] [--json]` · `workspace migrate [--apply\|--undo]` · `status [--json]` · `inbox` |
| Recordings | `import <file> --id <id> --products "…" [--authorization "…"]` · `recording classify <id>` · `recording list\|archive\|restore\|verify <id>` · `recording organization [<scope> --recordings a,b --statement "…"]` |
| Reference Demo | `reference <id>` → AI (`reference <id> --check`) → `reference <id> --generate` → `reference <id> --review` |
| Presales Demo (customer, industry, use case, product) | `customer prepare <reference>` (background, during discovery) · `customer library --brief` → `approve <dir> --statement "…"` → `customer pack <dir>` → AI → `customer build <dir> [--check]` · `customer find <dir> ["<words>"] [--shown] [--screen S<n>]` · `customer fix <dir> <corrections.json>` (review corrections in one batch) |
| Demo outputs | `demo outputs` · `demo output show\|history\|refine\|review\|rollback\|archive\|restore <dir>` · `studio <demo>` (only on request) |
| Refinement, rebuild | `refine <demo> …` → AI → `refine <demo> --apply` · `rebuild <name\|all>` · `look <file> <demo>` |
| Guide References | `guide discover <recording>` → AI → `guide tasks` · `guide new --task "…"` · `guide brief <id>` → AI → `guide build <id> [--check]` |
| Guide outputs | `guide compose list` → plan → `guide compose check <dir>` → `approve <dir> --statement "…"` → `guide compose pack <dir>` → AI → `guide compose build <dir>` · `guide outputs` · `guide output show\|history\|refine\|rollback\|archive\|restore <dir>` |
| Library, evidence | `library ["<words>"] [--guides\|--demos] [--product <id>]` · `library meta [--check]` · `evidence <id> [--visits a-b]` |
| Checks, telemetry | `check <name\|id\|folder> [--force]` · `metrics` · `npm test` (engine tests and doc lint) |
| Inbox, bundles | `sync` · `bundle list\|inspect\|create\|import\|approve\|retire\|delete` (docs/user/BUNDLE-GUIDE.md) |
| Knowledge | `setup` · `knowledge` (installs packages from `workspace/inbox/knowledge/`) · `knowledge rollback <id>` · `knowledge search "<words>" --for <item>` · `knowledge read <ref> --for <item>` |
| Playbooks (in development) | `playbook skeleton <dir>` · `playbook check <dir>` · `playbook build <dir> [--package single|folder]` |
| Methodologies (read-only) | `methodology [list] [--json]` · `methodology show <id> [--json]` · `methodology check [<id>|<file>]` |
| Housekeeping | `tidy [--apply]` · `cache [--evict\|--clear]` |

## Rules that matter every time
The permanent rules are in CLAUDE.md, the normative rules in `factory/standards/` (cite rule ids), the product
principles in [PRINCIPLES.md](../product/PRINCIPLES.md). Automated checks are technical only; the user gives visual acceptance.
