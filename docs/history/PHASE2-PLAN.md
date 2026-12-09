# Phase 2: Modular Architecture, Engine Consolidation & Future Readiness (plan and checkpoint)

Type: record

**Status:** approved by the user on 2026-12-09 ("Phase 2: Final Implementation Approval"). **Phase 2A was accepted
on 2026-12-09 (D-P9).** **Phase 2B was accepted on 2026-12-10 (D-P11).**
This file is the durable plan and resume point. Update the checkpoint section after every completed step.

## Objectives
- **2A Architecture & Foundation Consolidation:** a modular, portable, documented engine with unchanged accepted results.
- **2B Presales Demo Capability Adoption:** the applicable Guide-path mechanisms in the Demo path (real adoption).
- Future capabilities (Demo-to-Guide, packages, shared libraries, other capture providers, MCP, web, learning paths,
  assessment, multi-product) only get the agreed low-cost preparations. Do not build them.

## Guardrails (from the approval)
- F1 and GLC results are the baseline. Golden hashes, a verified backup and a dependency inventory come before any
  structural change; there is also a documented recovery procedure.
- Run a dry run before moving real content, and verify integrity and dependency resolution afterwards. Never remove
  originals before verification and acceptance, and never silently regenerate or overwrite accepted artifacts.
- Byte-identical comparison where behavior must not change; a meaningful diff with its reason where a change is intended.
- Focused tests per change and full regression at stage gates. Browser checks only when runtime or visible output can
  change. No stale validation reuse.
- Identity never relies only on name plus type. Keep product, tenant, world, asset, field and customer-level mappings
  distinct.
- Metadata reflects verified evidence; when a value is unknown or does not apply, the metadata says so explicitly.
- Extension rule: unknown optional sections are kept. Required dependencies, unsupported mandatory capabilities and
  incompatible schema versions are never ignored.
- Stop and discuss when you hit a material deviation, an unplanned destructive change, an unresolvable regression, a
  scope change, or an uncovered decision with material implications.
- No commit or push without explicit approval. No Phase 3.

## Stages
| Stage | Content | Gate | Status |
|---|---|---|---|
| 2A-0 Baseline | Golden hashes, rebuild-determinism check, verified backup, dependency inventory, recovery procedure, deep-link and page-type verification | Recorded | done |
| 2A-1 Platform | Shared utilities (json, hash, html escape, browser launch), result type, `paths` owns `_internal`, pack/store cycle, per-component fingerprints | Byte-identical | done |
| 2A-2 Engine modules | `cli/` split, `content/` (text engine, one native-label rule), `evidence/`, `runtime/` assembler, standards with rule ids and client-neutral wording, thin skills, generic approve command, `--json` on integration-facing commands, concept metadata (concepts, creates, requires, roles) in library meta | Byte-identical; world coverage unchanged | done (rule ids and thin skills in 2A-6) |
| 2A-3 Capture contract | Recording contract and validator, provenance and authorization note, Navattic HAR provider split, private check on previews, `recover-assets.js` decision | Re-import identical | done |
| 2A-4 Identity and workspace | Logical ids, reference and output manifests (customer-world hash, extension rule), `FACTORY_WORKSPACE`, `init`/`doctor`, concepts to `knowledge/products/`, customer-centric layout, migration with dry run | Portability scenarios | done (portability simulated on one machine) |
| 2A-5 Customer-world identity | Asset identity keying (product, tenant, world, asset, field), tenant-scoped consistency, world migration, Twin Pines correction (evidence-based, diff reported) | Guides rebuild identical (or explained diff) | done (Twin Pines left unchanged: D-P7) |
| 2A-6 Documentation governance | Four doc types, templates, DECISIONS and LESSONS restructure, lesson absorption, CLAUDE.md routing, history move, doc lint, INSTALL, contracts, capability catalog, backlog reconciliation | Doc lint; **user checkpoint 2A** | done; closure cycle done (live migrated to layout 2); **Phase 2A accepted 2026-12-09** |
| 2B Demo capability adoption | Authoring brief and fast loop, signals, anchors and comfort scroll, concepts, business-content lint, customer worlds and asset ids, composed-demo continuity, chapter ids and concepts, output lifecycle, Studio on request, store and recording archive, stamps, telemetry, tests, pilot regeneration | **User checkpoint 2B** | accepted 2026-12-10 |
| Final | Architecture, capability catalog, documentation, validation status | **Final Phase 2 acceptance** | pending |

## Roadmap (user decision 2026-12-09)
F1 accepted → Phase 1 GLC accepted → **2A** → **2B** → 3 Presales Demo Lifecycle Validation & Calibration → 4 Demo-to-Guide
Experience Composition → 5 Multi-product & Production Readiness → 6 Production Reference Library. Learning Paths,
Knowledge Assessment and the other deferred enhancements stay in the backlog with no committed order.

## Checkpoint (resume here)
- **2026-12-10: Phase 2B implemented, technical pilot done.** Evidence: decision D-P11; the Phase 3 list: the roadmap.
- **2026-12-09: Phase 2A accepted by the user** (D-P9): visual review passed, Knowledge Engine MCP server verified after the
  restart. The verified backups stay until Phase 2 is fully accepted.
- 2026-12-09: plan approved; this file was written.
- 2A-0: verified backup done; golden rebuild of the baseline engine running in the scratch copy (see Baseline).
- 2A-2 module move done: platform/, capture/ (navattic/), evidence/, content/, knowledge/, library/, guides/,
  demos/, runtime/, standards/ (git mv; requires and path mentions rewritten). Layering fixes: runtime/player/core.js
  and runtime/inputs.js extracted verbatim from demos/build-demo.js (guides no longer use demos); runtime/edits.js
  (demo edits model, used by library); capture/recording.js (tenantOf); library/catalog.js (catalog reading);
  evidence/generate.js (shared story → flow generator; callers build). Test factory/test/layers.test.js enforces it.
- 2A-1 done: platform/util.js (readJSON, loadJSON, sha256, reEscape; 21 copies replaced; browser-side and differing
  HTML escapes kept on purpose), platform/browser.js (Playwright loading, one Chromium launch), platform/parts.js
  (part resolution; removes the pack/store cycle; parts.json now stores relative paths, old absolute ones still read),
  platform/layers.js + per-component fingerprints in platform/memo.js (+ .css/.html now counted). npm test 62/62.
- Golden: smoke set (1 Guide Reference, 1 composed guide, 1 demo + Studio) byte-identical with the moved engine;
  full golden rebuild with the moved engine: identical 50/50 (_baseline/rebuild-moved-engine.json). Validation stamp
  reuse during it checked: the stamps were written by this session's own cold builds (19:22 local = 16:22 UTC), with
  the then-current engine; not stale.
- CLI split done: factory.js is a 69-line dispatcher over factory/cli/ (common, workspace, demos, guides, knowledge,
  capture); handlers moved verbatim; 14/16 read-only command outputs byte-identical, the rest explained (the bug fix,
  metrics timing). Bug fixed: the duplicate `recording` function broke `reference <id>` and `context <id>` (now
  findRecording); regression test factory/test/cli.test.js.
- 2A-3 (capture contract) done: docs/contracts/recording.md; capture/recording.js validate() (all 9 recordings pass;
  every import validates its output before reporting success); capture/preview.js = the provider-independent preview
  writer moved verbatim out of the Navattic importer (re-import of 2 recordings with the baseline and the new
  importer: byte-identical except imported_at); optional provenance.authorization in captures-manifest v1
  (`--authorization "…"` on import, capture and the importer); the private-data e-mail check reads the normalized
  previews instead of Navattic capture trees (identical counts on every recording). npm test 70/70.
- paths own _internal: PATHS.internal(dir, …) and PATHS.INTERNAL; 117 hard-coded joins in 25 files rewritten (codemod
  with balanced-argument parsing); no '_internal' literal outside platform/paths.js.
- One native-label rule: content/native.js (strict for guide validation, broad for world classification; strict ⊆
  broad verified on every recording; test factory/test/native.test.js). Merging the two strengths into one set would
  change accepted results, so both are kept, with one owner. World coverage and checks byte-identical.
- Generic approve command: `factory.js approve <folder> --statement "<the user's words>" [--json]` (factory/cli/approve.js)
  records guide plan approvals and customer demo selections (+ composition) with the items and revisions the engine
  verified; COMPOSITION.md, CUSTOMER-DEMO.md and both skills now use it (no hand-written approval JSON). Test approve.test.js.
- `--json`: status, recording list, guide output show (text output byte-identical); library, guide outputs, compose
  list, plan, approve already had it.
- Golden after all of the above: identical 50/50 (_baseline/rebuild-2a2n.json in the backup folder); every guide
  validated cold with the new engine. npm test 76/76.
- Concept metadata (future readiness): optional library.json fields concepts, creates, requires (product-qualified
  concept ids "<product>/<concept id>", checked against references/knowledge/<product>/concepts.json) and roles; each
  a list, "unknown" or "not-applicable"; absent = not assessed (a note in `library meta --check`, never an error); not
  part of the stamp basis, so adding them never makes metadata stale. Filling them is AI authoring from evidence (2B /
  Phase 3), not done here. Test library-concepts.test.js. npm test 79/79.
- Standards client-neutral (no AskUserQuestion, Claude Code, Opus or subagent names; the skills keep them as the
  Claude Code adapter). **Plan adjustment:** rule ids and thin skills move to 2A-6, because they belong to the
  documentation governance design (lessons are absorbed into rule ids). Same phase, before user checkpoint 1.
- 2A-2 done except the items moved to 2A-6.
- 2A-4 started: two roots in platform/paths.js (ENGINE = installation; WORKSPACE = $FACTORY_WORKSPACE, else
  factory.local.json "workspace", else ENGINE). Engine files (factory/ scripts, tools/informatica-kb, knowledge-updates)
  via PATHS.engine(); content, .cache and .metrics in the workspace. Default unchanged (npm test 79/79).
- Portability scenario 2 passed: the live engine rebuilt the scratch workspace (C:\dev\df-phase2-work) through
  FACTORY_WORKSPACE from a neutral folder: 0 failures, 50/50 deliverables identical, telemetry in that workspace.
- Identity fix: a customer demo keeps its flow id (step ids and Studio edits derive from it). Finding: all 7 existing
  customer demos already had ids that today's path formula would not reproduce (created under an earlier layout), so a
  `customer build` re-run would have re-keyed them; `rebuild` was unaffected (it uses the stored flow).
- platform/paths.js layout-aware (layout 1 = no workspace.json, unchanged; layout 2 = customer-centric), logical ids
  (idOf, resolveId, legacyId, keyOf, store = id in layout 2), owners(kind), contentRoots(), label() for cache keys.
  Call sites updated (library dependents, guide outputs, compose `where`, tidy, approve, customize, brief texts).
- Product concepts copied into the installation: knowledge/products/cdgc/concepts.json (identical; the workspace
  original references/knowledge/ is kept until acceptance). concepts check refuses customer names and e-mail addresses.
- factory/cli/setup.js: `init [<folder>] [--use]`, `doctor [--json]`, `workspace migrate [--apply] [--json]`.
  Live workspace: doctor clean (384 stored references resolve); migrate dry run: 47 moves, 429 values in 63 files,
  0 problems (it also found path-keyed maps the first inventory missed: approval revisions, context task values).
- Migration test on a verified copy of the live content (C:\dev\df-migrate-test, 8,155 files identical before):
  applied cleanly; doctor clean in layout 2; changed files = exactly the 63 in the journal; all 50 deliverables
  byte-identical (moved, never rewritten); customer profiles identical. Rebuild of the migrated copy with the live engine: 0 failures; 24 of 50
  deliverables identical, 26 differ by exactly one embedded stored-path string each (verified token by token, no
  other difference): Studio's own folder (references, recordings, customer demos) and a customer demo's reference
  provenance, now written as a logical id. These are the expected, explained diffs of the plan.
- Found during the migration test: rewriting stored references changes a guide output's artifact hash (→ "changed
  since the last build"). Fix: the hash reads stored references in one notation (ids written as layout 1 paths), so
  un-migrated outputs hash exactly as before and migrated ones hash as before the migration. Manifests designed
  (docs/contracts/workspace.md); tests factory/test/workspace.test.js (5, pass).
- Hash fix applied (PATHS.canonicalText; guides/outputs.js artifactsHash): live outputs hash exactly as before;
  migrated outputs hash as their live originals; after a fresh migration the 4 outputs keep their states (validated
  r003 stays validated).
- Item manifests (library/manifest.js; factory-manifest v1): written after a successful guide, composed-guide or demo
  build (outside every revision and artifact hash) and by `doctor --fix` (idempotent); `doctor` reports missing
  manifests, required items absent from the workspace, a changed entry and a manifest of another folder. All 25 items
  build manifests in both layouts with every requirement resolving.
- Portability (simulated on this machine; a second physical machine is not tested):
  (1) clean installation (tracked + new files only) + `init --use`: workspace created, factory.local.json recorded,
  doctor clean; fixed on the way: `--use` was not a recognized flag; the Knowledge Engine check reported a generation
  without an installed index; doctor on an installation without content suggested a migration instead of `init`.
  (2) passed (above). (3) copied migrated workspace: doctor clean, output states preserved. (4) engine update: the
  golden set was built by the accepted engine (820e63f) and rebuilt identically by the Phase 2 engine on the same
  workspace. (5) one Guide Reference copied into a fresh workspace: doctor names exactly the missing world; after
  copying the world and recording it lists as validated with the same revision.
- npm test 86/86 (workspace.test.js 7).
- Clean installation + copied migrated workspace: the installation copy (C:\dev\df-clone-test) rebuilt every
  deliverable: 0 failures, 50/50 byte-identical to the live engine's rebuild of the same migrated workspace.

### 2A-5 (2026-12-09, in progress)
- Business identity (content/identity.js; docs/contracts/identity.md): { product, tenant_host, world, asset, field };
  same() = same product, asset and field in the same world or tenant host. Evidence: captures hold no organization id,
  so tenant_host (the capture host, region-level) is the only tenant scope and is stated as such. Privacy placeholders
  are identified by the placeholder. Values without an asset id: identity null (explicit, never reused automatically).
- Measured: 232 general values across the Guide References; one text with two identities ("Customer Number": a term
  name in cdgc-guide-recording-2, a subdomain example in cdgc-create-subdomain).
- Customer world v2 (entries keyed by identity), v1 still read (identity null) and kept in its form until
  `workspace migrate` (now also the customer-world step, journaled, v1 kept in _migration/). Context pack: known only for
  the same identity; same text with another identity and v1 text-only entries listed separately; the draft prefills
  identity matches only. Dry run on the live workspace: Riyadh 188 → 188 entries (181 with identity, 7 without),
  Ministry of Sport 199 → 200 (189 / 10; Customer Number split), Saudia 203 → 203 (191 / 12). On the copy: applied;
  a customer guide rebuild adds 0 translations (customer world unchanged) and its guide.html is byte-identical.
- doctor warns about v1 customer worlds. Tests: identity.test.js (4).
- Twin Pines correction prepared and verified on the scratch copy only (C:\dev\df-migrate-test; script kept in
  C:\dev\df-backup-phase2-2026-12-09\_corrections\twinpines.js): two typed descriptions name the general world's
  organization (pre-existing world-check errors, identical with the accepted engine):
  domain:human-resources description (3 worlds) → "Workforce concepts used to hire, pay, train and retain employees and
  agents."; term:customers description (cdgc-guide-recording-2) → "A person or organization that holds, or has applied
  for, an insurance policy, identified by a customer number." Every stored occurrence changes as one exact token (no
  other line changes): 3 worlds, 3 current customer contexts (keys), 3 customer worlds (entry values; identity
  unchanged) and cdgc-create-domain's authored guide.json (example and chosen value; without it the reference fails
  validation: the content choice is no longer shown). Result: cdgc-create-domain rebuilds and validates; its page
  differs only by the corrected sentence (8 occurrences); its revision changes 31339886ff82 → ee0bed84298d, so all four
  guide outputs need the user's re-approval of that revision before they rebuild (GLC guard; verified). Not applied to
  the live workspace: **decision for user checkpoint 1**.

### 2A-6 (2026-12-09)
- Documentation governance (docs/project/DOCS.md): four document types with a Type line; 11 accepted plans and reports moved to
  the history folder (git mv); ROADMAP reconciled to the user's phase order (state; records preserved in history);
  CURRENT-STATE one page; CLAUDE.md routing table (permanent rules unchanged); doc lint factory/test/docs.test.js.
- Standards: rule ids in all 13 standards, dedupes by citation, skills and factory-author cite ids (Sonnet agent).
- Reference docs: SOLUTION-GUIDE section 2a at the time, now 3.5 (Phase 2A architecture), USER-GUIDE section 0, INSTALL, CAPABILITY-CATALOG,
  README and QUICK-START (Sonnet agent; the original SOLUTION-GUIDE preserved verbatim in history).
- Records: DECISIONS (15 decisions, duplicate D-G2 resolved as D-G0, D-G5 status corrected, D-P2 added) and
  LESSONS-LEARNED (73 lessons: 68 absorbed, 5 open, listed in CURRENT-STATE; PRODUCT-DOCS-20 added; principles 10–19
  absorb the former "Rules learned"). Doc lint 7/7; npm test 97/97. **Phase 2A complete: user checkpoint 1.**
- CLI usage line completed (approve, init, doctor, workspace migrate, capture flags).
- **Final golden rebuild with the final engine** (layout 1 scratch workspace): 0 failures, 50/50 byte-identical to the
  accepted engine (after every 2A code change; the later usage-text edit does not touch build output).

## 2A-4 design (identity and workspace)
- **Logical ids** (stable across layouts, folders and machines): demo-reference:<id>, guide-reference:<id>,
  recording:<demos|guides>/<id>, world:<recording>, customer:<slug>, demo-output:<customer>/<slug>,
  guide-output:<owner>/<slug> (owner = customer slug or general), concepts:<product>; "@<revision>" where pinned.
  platform/paths.js resolves id ⇄ folder for the workspace's layout; resolveStored() reads ids and, for compatibility,
  legacy workspace-relative paths.
- **Layout v2** (customer-centric; the workspace records its layout in workspace.json, absent = v1, today's layout):
  inbox/{demos,guides}/ · library/recordings/<kind>/<id>/ · library/references/<kind>/<id>/ · library/worlds/<recording>/ ·
  customers/<slug>/profile/ (customer.json, world.json) · customers/<slug>/demos/<demo>/ · customers/<slug>/guides/<guide>/ ·
  general/guides/<guide>/ · archive/ (existing dated sets stay as they are and stay restorable; new archives item-first:
  archive/<kind>/<id>/<date>/). Product concepts move into the installation: knowledge/products/<product>/concepts.json
  (git-tracked, outside the engine fingerprint; the guide validation key already includes the concepts file's hash).
- **Stored references to rewrite** (inventory 2026-12-09, live workspace): guide outputs: compose request (sequence,
  requested, prerequisites, approval.references), pins, composition (tasks, transitions), build, context (tasks, text,
  assets.binds, sources), and the same files in every history revision, plus revision.json references; customer demos:
  request (reference/references, customer), pin, flow generated.reference(s), customer-knowledge (reference(s), request),
  captures-manifest composed_from; one guide step ref to the concepts file; ARCHIVED.json archive paths.
- **Identity risk found:** a customer demo's flow id is sha(folder path) (demos/customize.js), and its step ids and
  Studio edits derive from it; a move followed by `customer build` would change every id. Fix before migrating: keep
  the existing flow id, derive new ones from the logical id. (Guide flow ids are already path-independent.)
- **Manifests** (<item>/manifest.json, new file, additive): schema factory-manifest v1: id, kind, revision, entry
  (guide.html / demo.html, relative), pins (logical ids with revisions), customer world hash (outputs), schema versions
  of the item's files, engine version; unknown optional sections kept, required ones never ignored.
- **Migration** (`factory.js workspace migrate --dry-run | --apply`): plan of every move and every rewritten stored
  reference; applies only to a verified copy first (scratch), then rebuild comparison; deliverables are not rebuilt by
  the migration (accepted artifacts stay as they are). Embedded strings that will differ when a deliverable is rebuilt
  later (explained diff): customer demo provenance (flow generated.reference), Studio's embedded folder path.
- **init / doctor:** init creates an empty v2 workspace and checks Node, Chromium, the Knowledge Engine; doctor checks a
  workspace (layout, ids resolve, manifests, contracts, orphaned references).
- **Portability scenarios** (simulated on this machine; a second physical machine is not tested): (1) clean clone + init;
  (2) the engine builds a workspace elsewhere (FACTORY_WORKSPACE); (3) a copied workspace rebuilds identically;
  (4) an engine update leaves the workspace untouched; (5) one reference copied into another workspace is registered
  from its manifest.

### Phase 2A closure cycle (2026-12-09, user request "Phase 2A Final Closure"; complete, accepted 2026-12-09)
- **Identity:** Product Experience Builder in active documents, CLAUDE.md, skills, the engine header comments, package
  description and the generator tag of built pages (D-P3). Internal identifiers (`factory/`, package name) unchanged.
- **Live migration (D-P5):** verified backup `C:\dev\df-backup-migration-2026-12-09` (8155 files, sha256-identical);
  dry run reviewed (47 moves, 429 stored references in 63 files, three customer worlds to schema 2); applied with a
  journal; doctor clean (384 references), 25 manifests written; 8089 files identical, 66 changed as journaled, 0
  missing, 50/50 deliverables byte-identical; guide output states unchanged. Leftovers moved into the backup folder.
  Layout 2 is the default for new workspaces; the location stays configurable (`FACTORY_WORKSPACE`, `factory.local.json`).
- **Tenant isolation (D-P4):** a shared host is no evidence; sharing only within declared organization scopes
  (`recording organization`, `organizations.json`); approved mappings and continuity preserved; tests in
  identity.test.js and tasks-world.test.js (isolated child processes). Twin Pines descriptions unchanged (D-P7, L-73).
- **Product-agnostic (D-P6):** ecosystem registry `knowledge/ecosystems.json` read by `platform/ecosystems.js`;
  setup, knowledge, concepts, evidence/docs and compose no longer name the vendor; claim nouns of the context check
  come from the plan's asset types. Contract docs/contracts/ecosystems.md lists the Knowledge Engine requirements.
- **Gaps verified:** orchestration lives in the CLI and skills, standards are client-neutral; reference transfer
  (workspace.test.js); guide output manifests carry the customer-world sha256 (demos carry the customer id; they do not
  use the world); versioned schemas refuse a newer major version; product-scoped concept metadata (2A-2); chapter and
  step addressing with a minimal deep link `#step=<id>` (docs/contracts/addressing.md); data-driven page types
  (`PAGES`/`isPage` in guide-runtime.js); customer demo id regression test (demo-identity.test.js).
- **Runtime batch landed** (below): deep link, page types, path-free embedded comments, Studio hint, generator tag.
- **Final rebuild with the final engine** (`C:\dev\df-final-verify`, a mirror of the migrated live workspace): 0
  failures; all 50 deliverables differ from the accepted engine's rebuild only in the runtime batch and in the
  journaled path and logical-id tokens (aggregated line diff, every distinct line reviewed). Browser checks: a
  reference demo, a customer demo, a Guide Reference and a composed customer guide passed (Coach journey 26/26);
  deep link 7/7 cases. Engine edits after that rebuild (header comments, messages) verified byte-neutral by
  rebuilding a guide and a demo (sha256 identical).
- **Follow-ups found and fixed:** `library uses <path>` now matches the logical id (test added); doctor reads the
  Node minimum from package.json engines; user-facing messages and usage comments name the workspace's layout
  (`PATHS.outputHint`); guide output archive mirrors the workspace path; tests no longer write to the live workspace (L-75).
- **Documentation consolidated** by audience (docs/README.md map): product/, user/, architecture/, contracts/,
  project/, history/. WORKFLOWS merged into USER-GUIDE; ARCHITECTURE merged into SOLUTION-GUIDE (both kept in history).
  Doc lint 8/8 (new: embedded code names no doc path); npm test 106/106.
- **Not done (by instruction):** no Phase 2B work, no Salesforce/MuleSoft support, no commit or push. Live
  deliverables were not rebuilt; each adopts the runtime batch at its next build.

### Phase 2A final workspace organization (2026-12-09, user request; complete, accepted 2026-12-09)
- **Lifecycle workspace (D-P8):** user content in `workspace/` (default; `FACTORY_WORKSPACE` and `factory.local.json`
  still override): `inbox/` (demos, guides, knowledge), `library/`, `experiences/<context>/` (`profile/` for a customer,
  `demos/`, `guides/`), `archive/`, `.cache/`, `.metrics/`. No top-level customer or general folders; a guide without a
  customer names its own context; a customer guide lives in the customer's context (`guide compose check`). Logical
  ids unchanged in form; the one generic guide became `guide-output:data-governance-essentials/data-governance-essentials`.
- **Knowledge:** `knowledge/` holds ecosystems.json, products/ and the installed knowledge base
  `knowledge/bases/informatica-kb` (moved from tools/; registry and .mcp.json updated; Python environment recreated
  with uv; `factory.js knowledge` verified generation 2). Packages arrive in `workspace/inbox/knowledge/` and are
  archived to `workspace/archive/<date>/knowledge/`. The independent Knowledge Engine project is untouched;
  multi-product knowledge bases are assessed later (ROADMAP Phase 5).
- **Engine:** `platform/paths.js` (default root, experiences, contexts, `customerSlugs`, `knowledgeInbox`, layout 1
  generic guide → own context), `workspace migrate` takes a layout 1 single-folder installation straight into
  `workspace/` (verified on a synthetic installation: moves, ids, knowledge packages, telemetry in the new place),
  `init` creates the new folders, compose context rule, knowledge CLI paths, pack cache in the workspace (L-78).
- **Live relocation:** verified backup `C:\dev\df-backup-organize-2026-12-09` (8181 files, sha256-identical); one-off
  journaled relocation of the interim layout (22 moves, one stored id; journal in the backup folder); 8180 files
  identical, 1 changed as journaled, 0 missing; doctor clean (384 references); read-only workflows checked (status,
  guide outputs, library uses, customer library).
- **Focused validation:** a Guide Reference and a demo (demo.html, studio.html) built in a new-layout workspace are
  byte-identical to the final-engine rebuild; the Ministry of Sport composed guide passes `compose check` and
  `compose build --check` there. npm test 108/108 in a temporary workspace (factory/test/env.js); doc lint 8/8.
  No full rebuild was repeated (not technically necessary).
- **Done:** Claude Code restarted; the informatica-docs MCP server works from its new folder (confirmed by the user).

## Runtime batch (one intended, browser-checked change to embedded runtime code; every deliverable changes; landed in the closure cycle)
Player, theme and Studio code is embedded in every built page, so these wait and land together:
- path mentions in embedded comments (player/assemble.js, guide-runtime.js, coach theme files, build-demo.js player
  template: capture/pack.js, player/guide-runtime.js, check.js) and the Studio hint "node factory/build-demo.js";
- provenance labels embedded through flow.json: generated.by 'factory/intel/generate.js' (now evidence/generate.js) and
  'factory/customer/customize.js' (now demos/customize.js; written at the next customer build);
- one shared "special page" test instead of the repeated /intro|done|task/ regex (future page types are additive);
- the addressing contract (open at a chapter or step id), if adopted (see Baseline: no deep link exists today).

## Findings during Phase 2
- Bug (since F1): factory.js declares function recording twice; the later command handler shadows recording(id), so
  `factory.js reference <id>` and `factory.js context <id>` stop with the recording usage message. Fixed by the CLI
  split (2A-2) with a regression test.
- recover-assets.js has a legitimate recovery use (harvest assets from a supplementary HAR into the importer's asset
  library); retained under capture/navattic/.

## Baseline
- Backup: C:\dev\df-backup-phase2-2026-12-09 (full working folder incl. .git, without node_modules, .cache, .venv);
  verified: 8,372 content files byte-identical (manifest _baseline/source.json in the backup folder).
- Scratch copy for rebuilds: C:\dev\df-phase2-work (baseline engine). Clean engine checkout of 820e63f:
  C:\dev\df-base-820e63f (git worktree, engine only; remove with `git worktree remove` at the end).
- Tool: factory/test/baseline.js (manifest and compare).
- Golden rebuild with the accepted engine (scratch copy, no AI): every Guide Reference, composed guide and demo
  rebuilt without failure (12 guide files, 38 demo and Studio files). Hashes: _baseline/rebuild-baseline-engine.json.
  - All 12 guide deliverables are byte-identical to the accepted files.
  - 14 of 50 files identical overall. The accepted demo and Studio files on disk predate later shared engine changes
    (G1.5 layout paths in embedded customer metadata, the G2 reveal kit's opt-in comfort function) and the
    macOS → Windows zlib difference; a rebuild today differs from them (verified by decompressed comparison).
    They stay untouched. **The 2A golden reference is the rebuild with the accepted engine**; 2B rebuilds demos
    with a diff report.
- Dependency inventory: no absolute workspace paths in content JSON. Repo-relative paths are stored in guide outputs
  (request, pins, composition, context, build, history revisions) and customer demo internals (request, pin, flow
  generated.reference, customer-knowledge, captures-manifest composed_from). Archive manifests hold source paths.
- Runtime: the player reads only appearance parameters (theme, accent, tooltip, mode); no chapter or step deep link.
  Demo steps have stable ids (recording step ids), guide steps are keyed by id; demo chapters have no ids. Coach page
  types are list-driven (kind intro, task, done) but tested by a regex repeated in runtime and theme.
- Recovery procedure: engine = git (820e63f + working changes); content = copy the needed folders back from the backup
  and compare with baseline.js against _baseline/source.json.
