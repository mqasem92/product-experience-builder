# Guide References and lifecycle folder layout: assessment and migration plan

Status: **implemented as G1.5; complete and accepted (2026-12-07).** G2 has not started.
This plan supersedes the earlier "one shared recordings/ with purpose labels" decision (GUIDE-ARCHITECTURE-PROPOSAL §0a; D-G3).
Approved decisions (§8): (1) the G1 guide is the first Guide Reference, no duplicate output; (2) task catalogs stay within
their source recordings; (3) the seven customer demos are not rebuilt (informational legacy paths stay in their HTML);
(4) the stray screenshot is archived, not deleted; (5) a recording imported from outside the inbox needs an explicit
`--demo`/`--guide` (Claude asks when unclear). Capture defaults to `inbox/demos/` (`--guide` for guides).
Migration record, journal, backups and rollback: `archive/2026-12-07/g1.5-migration/` (§9 below).

## 1. Findings from the codebase (facts)

| Area | Today | Effect of the new layout |
|---|---|---|
| `factory/factory.js` | Hard-codes `recordings/`, `references/`, `demos/<customer>/<demo>`, `guides/`, `inbox/`. Affected: `demos()`/status, inbox, import, reference, look, tidy, compressOriginals, capture target and collision check, guide. | Every top-level path changes. This is the main code change. |
| `factory/demos/customize.js` | `library()` reads `references/`. Pins store `path.relative(ROOT, dir)`, e.g. `references/<id>`. The `request.json` selection is compared with the pins. | Library root moves to `references/demos/`. Stored pin paths must be rewritten. |
| `factory/guides/build-guide.js` | Reads `recordings/<src.recording>`. The guide folder is `guides/<id>`. | Moves to `recordings/guides/` and `references/guides/`. |
| `factory/demos/build-studio.js:34` | `kind = dir.split(sep).includes('demos') ? 'Customer' : 'Reference'` | **Breaks:** `references/demos/…` would be labelled "Customer". It must use the real lifecycle folder instead. |
| `factory/capture/navattic/recover-assets.js:427` | Scans `recordings/*` | It would treat `demos` and `guides` as recordings, so it needs the kind level. |
| Capture Assistant | Writes `inbox/<id>.har` and checks for collisions in `recordings/` and `references/` | Target becomes `inbox/demos/` or `inbox/guides/`, and the collision check covers both kinds. |
| Stored paths in 7 customer demos | Found in `_internal/customer/pin.json`, `request.json`, `pack.md`, `report.md`; `_internal/flow.json` (`generated.reference(s)`); `_internal/intelligence/customer-knowledge.json`; and the embedded metadata of `demo.html`/`studio.html` | The JSON and MD files are rewritten by an exact prefix. The embedded HTML strings are informational only (see §5). |
| Fingerprints | `source_fingerprint`, `edits_sha`, previews hash (file name + size), evidence fingerprint (versions, runs, file hashes, context) | **None contains a path.** All stay valid after the move. |
| Links between items | A reference links to its recording through `generated.from_reference = <recording id>`. Guide `source.json` stores `recording: <id>`. Edits are matched by `demo_id` plus `base_fingerprint`. | These are id-based and unchanged, as long as ids stay unique across kinds. |
| Caches (`.cache/render`, `pack`, `guide-screens`) | Content-addressed | Path-independent, so they stay valid. |
| Studio in the browser | Storage key `demo-studio:<flow id>:<fingerprint>`. The chosen **edits folder handle** is kept in IndexedDB. | Browser-held edits survive the move. The folder handle points to the old place, so the user re-chooses the edits folder once per demo. |
| Docs and skills | About 110 path mentions across 15 docs, 4 skills, CLAUDE.md and the memory | Rewritten as part of the migration. |
| Size | recordings 5.2 GB, references 434 MB, demos 352 MB, guides 15 MB, all on one volume | Moves are renames: instant, with no copies. |

## 2. Proposed architecture

**A Guide Reference is the validated, reusable unit.** It is built once and validated once. It plays directly, and it is the base for all later reuse.

- **Contents:** `references/guides/<id>/guide.html` (playable) and `_internal/`, which holds:
  - `source.json`: the recording id, step range, maps and pinned evidence fingerprint;
  - `story.json` (the faithful layer);
  - `guide.json` (the learner layer: workflow, steps, groups, educational content, anchors);
  - `knowledge.json` and `product-docs.md`;
  - `content-map.json`, the **sample configuration**;
  - `private-map.json`;
  - `evidence/`;
  - the generated `flow.json` and `chapters.json`.
- **Reuse without repeating AI work:**
  - A personalized guide pins its Guide Reference by path and fingerprint, the same pattern as customer demo pins.
  - The reference's maps apply first, then a customer map on top.
  - AI writes only the customer layer: values, wording, context. The evidence, story and learner layer are reused. The evidence is not analysed again.
  - Future Presales Deep Dive shortcuts and Learning Paths refer to Guide References by id the same way. That is design intent only and is not implemented.
- **Task catalogs are discovery material, not references.** They are AI-assisted, revision-pinned outlines of candidate tasks in one guide recording. They live with that recording:
  - Location: `recordings/guides/<id>/_internal/catalog/` (`catalog.json` with the recording's `source_fingerprint`, plus an outline `.md`).
  - They are never playable and never selectable as a guide. A task becomes a Guide Reference only through `guide build` validation.
- **Backend:**
  - One small new module, `factory/platform/paths.js`, is the single source of the layout. It provides the lifecycle roots per kind, `kindOf(dir)`, and resolution of stored repo-relative paths. `factory.js`, `customize.js`, `build-guide.js`, `build-studio.js`, `recover-assets.js` and the capture target use it instead of literal folder names.
  - No other code moves. The player, themes, capture, intel (extract/generate), `content/text.js`, the Studio and the Knowledge Engine stay shared and unchanged.
  - Guide-only code for G2 (discovery, catalogs) goes in a new `factory/guide/` folder when G2 starts, not now.
- **No compatibility layer.** Old paths are not read after migration. The one-time migration rewrites the stored paths instead.

## 3. Final folder structure

```
inbox/
  demos/                 demo recordings (HAR/ZIP, optional context/); exported Studio edits and looks
  guides/                guide recordings (task-focused captures, optional context/)
recordings/
  demos/<id>/            imported demo recordings (original/, _internal/, demo.html, studio.html)
  guides/<id>/           imported guide recordings; _internal/catalog/ = task catalogs (discovery only)
references/
  demos/<id>/            Reference Demos (the customer library)
  guides/<id>/           Guide References: validated, directly playable product guides (guide.html)
outputs/
  demos/<customer>/<demo>/      customer demos (unchanged inside)
  guides/<customer>/<guide>/    customer-personalized guides (G-later; pinned to a Guide Reference)
customers/<slug>/        shared customer intelligence (demos and guides), unchanged
knowledge-updates/ · archive/ · .cache/ · review/ · factory/ · tools/ · docs/   unchanged
```

- General product guides are the Guide References themselves, so `outputs/guides/` never duplicates them.
- `outputs/demo-with-guides/` and `outputs/learning-paths/` are reserved names, documented as future only and not created.
- Ids stay unique across demos and guides; import and capture check both kinds. This keeps edits matching and `source.json` links unambiguous.
- Files placed directly in `inbox/` are not processed. The inbox command says which subfolder to use. Exported Studio edits are still found in `inbox/demos/` and `~/Downloads`.

## 4. Command changes (concise)

| Command | Change |
|---|---|
| `import <file> --id <id> [--guide]` | A file in `inbox/guides/` becomes a guide recording. A file in `inbox/demos/` or given by path is a demo recording unless `--guide` is given. |
| `reference <id>` | Demo recordings only. |
| `capture <url> --id <id> [--guide]` | Writes to `inbox/demos/` or `inbox/guides/`. |
| `guide build <id> [--check] [--update-source]` | Builds `references/guides/<id>`. Personalized guides follow in a later milestone. |
| `customer pack/build outputs/demos/<customer>/<demo>` | Path only. Behaviour is unchanged. |
| `status` | Grouped by lifecycle: Demo recordings, Guide recordings, Reference Demos, Guide References, Customer demos (later also Customer guides). |
| `tidy` | Walks the new roots. |

## 5. Migration plan (one-time, after approval)

1. **Prepare.**
   - The user saves or exports any Studio edits that exist only in the browser. This is a precaution; the browser keys survive the move anyway.
   - Confirm `inbox/` is empty: today it holds only `README.md`.
   - Close any open Studio tabs.
2. **Code first, nothing moved.** Add `factory/platform/paths.js` and switch the listed modules to it. Fix the `build-studio` kind detection.
3. **Dry run** of a one-time migration script, kept under `archive/<date>/migration/` after use rather than in `factory/`. It prints:
   - every rename;
   - every stored-path rewrite (file, old → new, count);
   - a before-manifest: path, size and sha256 of every file except originals, which get size only.
4. **Apply.**
   - Renames:
     - `recordings/{cdgc-unity-retail, idmc-platform-overview, mdm-c360-foundation, mdm-c360-with-context, ref-advanced-34step, ref-poc-15step}` → `recordings/demos/`
     - `recordings/cdgc-implementation-walkthrough` → `recordings/guides/` (G1's source; it has no Reference Demo)
     - `references/*` (6) → `references/demos/`
     - `demos/<customer>/<demo>` (7) → `outputs/demos/<customer>/<demo>`
     - `guides/cdgc-create-business-term` → `references/guides/cdgc-create-business-term` (G1 is a validated product guide, so it becomes the first Guide Reference)
     - `inbox/README.md` → per-kind READMEs
   - Exact-prefix rewrites `references/<id>` → `references/demos/<id>` and `demos/<c>/<d>` → `outputs/demos/<c>/<d>`, in the customer-demo JSON and MD files listed in §1.
   - The originals of rewritten files are saved in `archive/<date>/migration/` together with a move journal. Rollback is the journal in reverse.
   - Nothing is rebuilt. Fingerprints, edits, history and previews are untouched.
   - `review/guide-poc` and the playground stay where they are.
5. **Embedded HTML metadata.**
   - The 7 customer `demo.html`/`studio.html` files contain the old reference path as an informational string. Nothing at runtime reads it: Studio keys and edits matching use the flow id and fingerprint.
   - Recommendation: leave the files untouched, and let the string refresh at the next normal rebuild. Rebuilding all 7 now would only change that string.
6. **Docs, skills and memory.**
   - Update SOLUTION-GUIDE, USER-GUIDE, CURRENT-STATE, WORKFLOWS, CUSTOMER-DEMO.md, QUICK-START, ARCHITECTURE, AI-INTELLIGENCE, DEMO-STUDIO and CLAUDE.md.
   - Update the new-recording, customer-demo, demo-library and refine-demo skills.
   - Add a DECISIONS entry that supersedes the shared recordings folder, and update GUIDE-ARCHITECTURE-PROPOSAL §0a/§2.
   - Update the project memory.
   - Historical entries keep their wording.

## 6. Risks and mitigations

| Risk | Mitigation |
|---|---|
| A stored path is missed, so a customer demo cannot be rebuilt | The dry run lists every rewrite. `customer build --check` on all 7 demos is an acceptance gate. A grep for old prefixes must return nothing outside archive and history. |
| Reference demos are labelled "Customer" in the Studio | `kindOf()` from `paths.js` replaces the substring test. Verified on one reference Studio build in a temp dir. |
| The Studio "Save" folder handle points to the old place | One-line note in the report: re-choose the `edits` folder on the first Save. Edits held in the browser are unaffected. |
| The migration is interrupted half way | Moves are same-volume renames recorded in a journal, and the script is re-runnable and idempotent. Rollback reverses the journal and restores the saved JSON. |
| Id clash between a demo and a guide recording | Import and capture check both kinds. Today there are no clashes. |
| Old bookmarks or open tabs to deliverables | Mentioned in the report. The files themselves are unchanged. |
| Docs drift | The doc and skill update is part of the same change, followed by a grep check. |

## 7. Validation criteria (acceptance)

1. **Manifest:** after migration every file has the same size and sha256 under its new path, except the listed rewritten files. Those differ only by the expected path prefix (checked by diff).
2. `status` lists the same items, regrouped:
   - 6 demo recordings and 1 guide recording;
   - 6 Reference Demos and 1 Guide Reference;
   - 7 customer demos.
3. `customer build outputs/demos/<c>/<d> --check` passes for all 7 pinned demos without a rebuild.
4. `guide build cdgc-create-business-term --check` passes with evidence "up to date". No re-extraction and no AI work.
5. Rebuilding one Reference Demo and one customer demo into a temp dir gives output identical to the existing deliverable, apart from the embedded path string. `check.js` passes.
6. The Studio of a reference is labelled Reference. An exported edits file in `inbox/demos/` installs into the right demo. A dummy file in `inbox/guides/` is classified as a guide recording (dry check only).
7. `references/guides/cdgc-create-business-term/guide.html` opens and plays: no errors, no network. **Visual acceptance stays with the user.**
8. There are no old-layout paths in `factory/`, skills, current docs or CLAUDE.md.

## 8. Decisions needed from you

1. Approve the G1 guide moving to `references/guides/` as the first Guide Reference. No separate output copy is kept.
2. Approve task catalogs in `recordings/guides/<id>/_internal/catalog/`.
3. Leave the embedded path strings in the 7 customer HTML files until their next rebuild? This is the recommendation; the alternative is to rebuild them now.
4. Move the stray `references/idmc-platform-overview-studio.png` to `archive/` during the migration?
5. Should a recording given by path, outside the inbox, default to a demo recording unless `--guide` is given?

## 9. Implementation results (G1.5, 2026-12-07)

- **Code:** new `factory/platform/paths.js`. These now use it: `factory.js`, `demos/customize.js`, `build-guide.js`, `build-studio.js` (the "Customer" label now comes from `outputs/`, not from a `demos` substring), `recover-assets.js` and the capture target. Comments and usage text were updated in `build-demo.js` and `evidence/docs.js`. `build-guide.js` now removes its temporary folder even when a build stops with an error.
- **Migration:** a dry run, then the apply. 22 same-volume renames; 46 files rewritten, holding 92 stored paths (pins, requests including the `selection.revisions` keys, `flow.json`, `captures-manifest.json` `composed_from`, customer knowledge, and the pack, report and refinement-brief notes). Verification: 2,678 files byte-identical at their new paths, and 46 rewritten exactly as planned. The stray screenshot is in `stray/`. The empty legacy folders `demos/` and `guides/` were removed.
- **Not rebuilt:** every deliverable HTML file is unchanged. Test rebuilds ran in temporary folders only:
  - With the new code, `demo.html` is byte-identical to the pre-migration code's output for a Reference Demo, a customer demo and a recording.
  - `studio.html` is identical apart from the embedded edits-folder hint (an informational path).
  - `guide.html` is byte-identical to the accepted one.
- **Validation:**
  - `status` lists the same 21 items, regrouped:
    - 6 demo recordings and 1 guide recording;
    - 6 Reference Demos and 1 Guide Reference;
    - 7 customer demos.
  - `customer build --check`: 6 of 7 pass. `executive-trusted-financing-data` stops exactly as before the migration (the known pending re-pack).
  - `guide build --check` passes with the evidence reused.
  - `check` passes on a reference, a customer demo and the guide recording.
  - The inbox classifies items by subfolder, and installs an edits export into the right demo.
  - Guards work: a file outside the inbox needs `--demo` or `--guide`; a conflicting flag is refused; a used id is refused across both kinds; `reference` refuses a guide recording.
  - The guide plays from `references/guides/`: no errors, no network.
  - No old-layout paths remain in the code, the skills or the current docs.
- **Rollback:** `archive/2026-12-07/g1.5-migration/README.md`. All 22 moves are reversible and all 46 backups are present; the code and docs are in `code-docs-before.tar.gz`.

## 10. Acceptance and final cleanup (2026-12-07)
- G1.5 accepted after the user's visual review.
- **Audit cleanup** (disposable): 0.62 GB of guide-screen cache entries no guide uses; 1.88 GB of temporary guide-build folders that failed builds had left behind (cause fixed in `build-guide.js`); 52 `.DS_Store` files; an empty archive folder; empty Playwright temp profiles.
- **Final cleanup** (approved, no active dependencies: no references from code, recordings, references, customer demos or the asset library; the M07.1 test HAR was a byte-identical copy of the ref-poc original):
  - removed: `archive/2026-12-07/failed-import/` (3.6 GB), `archive/2026-12-05/asset-library-saved-page-matches/` (568 MB), `archive/2026-12-05/m07.1-validation/` (127 MB), `archive/2026-12-05/review/` (70 MB);
  - compressed with the existing verified mechanism (`tidy --apply --originals`, which now also covers plain HARs in `archive/`): the two archived Unity Retail HARs, 576 → 63 MB.
- `archive/` went from 5.75 GB to 0.82 GB. About 7.4 GB was reclaimed in total.
- Kept by decision: the asset recovery backup, `.cache/pack/`, this migration's rollback record, `review/guide-poc/` and the design playground.
