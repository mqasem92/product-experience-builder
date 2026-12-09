# Current state before Phase 2A-6 (2026-12-09)

Type: record

The CURRENT-STATE page as it stood before the documentation governance of Phase 2A-6 (docs/project/DOCS.md).

---

# Current state (read first)

One page. Roadmap: [ROADMAP.md](ROADMAP.md) ("Active roadmap" is authoritative). Guides: [USER-GUIDE.md](USER-GUIDE.md)
(workflows and prompts) and [SOLUTION-GUIDE.md](SOLUTION-GUIDE.md) (architecture and capabilities). The previous, longer
version of this page (full milestone checkpoint and the 2026-12-08 handover) is kept in
[history/CURRENT-STATE-2026-12-09-before-consolidation.md](history/CURRENT-STATE-2026-12-09-before-consolidation.md).
Updated 2026-12-09 (F1 and GLC, including its closure cycle, accepted by the user; Phase 2 not started).

## Where we are
- **Accepted:** M01–M06, M07.1, M08 (Presales Demo path); G1–G3, G3.1a, C1–C3 (Interactive Guides); W1 efficiency;
  **F1 Factory Foundation** (2026-12-09, including G3.1c; docs/history/FOUNDATION-PLAN.md); **Phase 1 Interactive Guide
  Lifecycle Completion (GLC), including its closure cycle** (accepted by the user 2026-12-09; docs/history/GLC-PLAN.md;
  SOLUTION-GUIDE 5.9c; COMPOSITION.md 7–8).
- **GLC acceptance (2026-12-09):** the user-led end-to-end test (recording `cdgc-create-subdomain` captured, discovered
  and generated as a Guide Reference; the Saudi Ministry of Sport customer guide planned, built, extended with the
  governance policy and refined) and the user's visual review. The final Ministry of Sport guide **r003** (one scenario:
  Sports Facilities → Facility Licensing → Active Facility License → governance policy, task-scoped values only) is
  accepted.
  - Closure cycle after the 12-concern review (LESSONS-LEARNED top entry): A intake (INTENT.md 1a; `capture` requires
    `--guide|--demo`; product hints) · B business vs native values (private check person areas and tenant-scoped reuse,
    entered values in world coverage, organization names in the world check) · C scenario continuity (`task_values`,
    `parent`/`relates`, Continuity lines and collision hints, duplicate-display and plan-link checks) · D efficiency
    (author method, paths in briefs, metadata skeleton, fingerprint without tests, changed-tasks-only pack,
    `compose context --all`) · E output management (re-base fix, archive/restore, fixture tests). Validation: 59/59
    engine tests, the four guide outputs pass the full check, r003 passes the browser check (131 steps).
  - Known limits kept: recorded dates are never changed (the Ministry of Sport subdomain shows Dec 9, the term under it
    Dec 6); the term-name length warning in the policy task's term column.
  - **Open decision (the user's):** the world check found a "Twin Pines" description in all three recording worlds;
    unchanged, because fixing it changes accepted references' worlds.
- **Next phases (each only with the user's go-ahead):** Phase 2 Architecture & Capability Catalog and Engine
  Consolidation · Phase 3 Presales Demo Lifecycle Reassessment · Phase 4 Multi-product & Production Readiness · Phase 5
  Production Reference Library.
- All current recordings, references and outputs are development test assets (D-S1).

## F1 closure (2026-12-09)
- **Test fixtures sanitized:** recorded people's names, the capture e-mail addresses and the tenant host in
  `factory/test/fixtures/` replaced by synthetic values (the only git-tracked copies of recorded data); new
  `fixtures.test.js` fails on non-example e-mail addresses, tenant or capture-service addresses and recorded e-mail
  fields in any fixture. One recorded family name removed from a code comment and a lesson.
- **Customer-world workaround keys removed** where the engine now handles them: "Close …" labels (both worlds) and the
  lowercase and slug forms of the Saudia warehouse and profile names. Verified: the Saudia full check passes without
  them and its rebuilt guide is byte-identical. Kept on purpose: "HR", "HC", "AE" (alias list items, real translations).
- **Removed after a dependency check:** `archive/2026-12-09/f1-references-before/` (197 MB), the superseded recording
  `content-map.json` and `world-notes.md`, `review/guide-poc/` (1.8 GB; its two design documents preserved in
  `docs/design-history/`). Kept: the recordings' `product-docs.md` in `archive/2026-12-09/f1-superseded/` (knowledge),
  every original recording and archive, the accepted outputs.
- **Cache budgets** from measurements (53/48/11/6 MB used): guide-screens 1000, pack 600, render 250, memo 150 MB
  (raise in `.cache-settings.json`).
- **Moved to Phase 2:** stable asset identity and cross-world isolation, product-concept placement and versioning,
  broader engine organization. No issue found that blocks GLC or its acceptance test.

## GLC acceptance test
Done and accepted on 2026-12-09 (see "Where we are"). Its scope and test plan are in docs/history/GLC-PLAN.md.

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

- Guide outputs change only through their own artifacts (plan, composition, context, task edits); Guide References and
  the shared customer worlds are never changed by an output; plan changes need the user's approval (INTENT.md 6).
- Test fixtures (git-tracked) hold synthetic data only (`fixtures.test.js`).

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
| Capture (optional) | `capture login` · `capture "<url>" --id x --guide\|--demo [--reference]` (one flag required) → `inbox/demos/` (or `inbox/guides/`) |
| Housekeeping | `tidy [--apply] [--clear-cache] [--originals]` (`--originals`: compress original HARs in `recordings/` and `archive/` only) |
| Discovery (both kinds, GLC) | `library "<words>" [--guides\|--demos]`: ranked by word stems, plus recorded tasks without a Guide Reference |
| Guide outputs (GLC) | `guide outputs ["<words>"]` · `guide output show\|history <dir>` · `guide output refine <dir> --request "…" [--task n] [--steps a..b]` → AI edits `_internal/refine/work/` → `--apply --check` → `--apply` (or `--discard`) · `guide output rollback <dir> --to rNNN` · `guide output archive <dir>` / `restore <archived dir>` · `guide compose context <dir> --all` |
| Cache, recordings (F1) | `cache [--evict\|--clear [type…]]` · `recording list\|archive\|restore\|verify <id>` · `tidy --compact` |

## Library and outputs
- **Guide References** (`references/guides/`, regenerated in F1, independent of their recordings): cdgc-sign-in-open-cdgc,
  cdgc-find-business-term, cdgc-create-domain, cdgc-create-business-term, cdgc-create-policy, cdgc-create-system,
  cdgc-create-data-set. Worlds `references/worlds/`, concepts `references/knowledge/cdgc/concepts.json`.
- **Guide outputs:** `outputs/guides/general/data-governance-essentials`,
  `outputs/guides/riyadh-municipality/glossary-and-policy-foundations`,
  `outputs/guides/saudia/data-governance-and-catalog-essentials` (customer worlds in `customers/<slug>/world.json`).
- **Reference Demos** (`references/demos/`): idmc-platform-overview, cdgc-unity-retail, mdm-c360-foundation,
  mdm-c360-with-context, ref-advanced-34step-generated, ref-poc-15step-generated. **Customer demos:**
  `outputs/demos/{stc, emirates-nbd, dewa, al-rajhi-bank}/…` (Phase 3 reassesses the demo path; outputs are disposable
  test artifacts).
- Guide recordings are archived (`recording restore <id>` brings them back, verified); demo recordings are active.

## Open decisions (the user's)
- The standalone POC folder `~/claude/navattic-capture-poc/` (outside the project) can be archived or deleted.
- Real company and person names in the two C360 references (Phase 3).
- `outputs/demos/al-rajhi-bank/executive-trusted-financing-data` needs a reference re-approval to re-pack (Phase 3).
- Kept on purpose: `archive/2026-12-05/idmc-before-asset-recovery/` (rollback of the asset fix, packed),
  `archive/2026-12-07/g1.5-migration/` (rollback record).
- Re-import ref-poc and ref-advanced to recover icons; a real Product 360 banking recording (planned; Phase 3/4).

## Start a new session by reading
This file, then docs/project/ROADMAP.md (Active roadmap), docs/history/GLC-PLAN.md, docs/project/DECISIONS.md, and SOLUTION-GUIDE / USER-GUIDE
as needed; standards in `factory/intel/` (INTENT, GUIDING, WRITING, SAMPLE-CONTENT, BUSINESS-CONTENT, PRODUCT-DOCS)
and `factory/standards/guides/COMPOSITION.md`.
