# User-facing workflows and folders

Type: record

Approved naming preference: lowercase, no numeric prefixes; kebab-case IDs.

## Implemented layout 1 (the original workspace layout)
Everyday use: QUICK-START.md. One command, `node factory/factory.js`, wraps the existing tools; the Claude Code skills in `.claude/skills/` route natural-language requests to it. The layout is defined once in `factory/platform/paths.js`: lifecycle stages, each split into demos and guides (demo and guide recordings differ in purpose and content and are never shared).
```
QUICK-START.md                     everyday guide
inbox/demos/                       new demo recordings (HAR, ZIP or a folder of HARs, merged like a ZIP's contents) and exported Studio files
inbox/guides/                      new guide recordings (files directly in inbox/ are not processed)
recordings/demos/<id>/             imported demo recording as recorded: original/ (the HAR/ZIP, moved only after a verified import),
                                   demo.html + studio.html (playback), edits/, _internal/ (captures, original flow, import report)
recordings/guides/<id>/            imported guide recording, same shape (task catalog: _internal/catalog/)
references/demos/<id>/             Reference Demo (the customer library): demo.html, studio.html, edits/{<id>.edits.json, history/}, _internal/
references/guides/<id>/            Guide Reference: guide.html (directly playable), _internal/ (source, story, guide, knowledge, maps, evidence, authoring/ brief, report.md)
outputs/demos/<customer>/<demo>/   customer demo, same shape as a reference; _internal/customer/ holds its pin, pack, story, content map, report
outputs/guides/<owner>/<guide>/    guide outputs (owner: customer slug or general); composed and customer-personalized guides
customers/<slug>/customer.json     reusable public research (facts vs assumptions), shared by demos and guides
archive/<date>/                    everything set aside: processed inbox files, review artifacts, duplicates, migration backups. Never deleted automatically
factory/ docs/ .claude/            engine (incl. factory/platform/paths.js, asset-library, schema, themes), durable docs, skills and their permissions
root                               CLAUDE.md, README.md, QUICK-START.md only
```
- Ids are unique across demos and guides. The inbox subfolder gives a recording's kind; a file outside the inbox needs `import --demo` or `--guide` (ask the user when unclear).
- Stored links: customer demos pin references by repo-relative path (`pin.json`, `request.json`); references link to their recording by id (`generated.from_reference`), guides by id (`source.json` `recording`), edits by demo id and source fingerprint.
- Kept deliberately: the deliverable stays `demo.html` beside `studio.html`; recordings live apart from their reference (the playback copy keeps the user's own edits, ref-poc-15step r4); the two accepted library references keep their folder names `*-generated`; `factory.js reference <id>` reuses an existing reference folder of the same recording.

**Layout 2 (customer-centric; `factory.js init`, `factory.js workspace migrate`).** `library/{recordings,references}/<kind>/<id>/` and `library/worlds/<recording>/`; `customers/<customer>/{profile,demos,guides}/`; `general/guides/<guide>/`; `workspace.json` marks the layout. Items are named by logical ids (`guide-reference:<id>`, `customer:<slug>`, …). Both layouts work and the commands below are the same. Full reference: [contracts/workspace.md](../contracts/workspace.md); setup: [INSTALL.md](../user/INSTALL.md).

| Natural language request | Skill → command |
|---|---|
| I added a new recording to the inbox. / Create the reference demo. | `new-recording`: `factory.js inbox` → `import <file> --id <id>` (guide recordings: import only) → `reference <id>` → AI author (fresh subagent, `factory/standards/demos/AUTHORING.md`) → `reference <id> --generate` |
| Generate a demo for STC. | `customer-demo`: `factory/standards/demos/CUSTOMER-DEMO.md` with `factory.js customer library / pack / build` |
| Write the narration for my new steps / improve step 12 / chapter 3's title / move this highlight. | `refine-demo`: `factory.js inbox` (picks up exports) → `refine <demo> [--missing \| --steps 12,14 \| --chapter 3] [--targets]` → AI `refinement.json` (`factory/standards/demos/REFINING.md`) → `refine <demo> --apply` |
| Apply my latest edits. / I exported my Studio edits. | `demo-library`: `factory.js inbox`. It installs `*.edits.r<N>.json` from `inbox/demos/`, `~/Downloads` or the demo's own `edits/` folder (where the Studio suggests putting exports) when the revision is newer than the saved one, keeps the previous one in `edits/history/`, rebuilds, and rolls back if the build rejects the edits. Older or equal revisions are left untouched and reported |
| List available references/demos. / Where is X? | `demo-library`: `factory.js status` (kind, steps, edits revision, build state) · `factory.js customer library` |
| Rebuild this demo. | `demo-library`: `factory.js rebuild <name\|all>`. Re-applies the saved edits; never regenerates AI decisions |
| Apply this look. | `demo-library`: `factory.js look <appearance-file> <demo>` (new edits revision) |
| Clean up. | `demo-library`: `factory.js tidy` (dry run) → `tidy --apply` (moves to `archive/<date>/`) |

Demo names: any unique part of the folder path (`stc`, `emirates-nbd/steward`); a bare name means the reference or customer demo rather than its recording.

### Rules kept
Final HTML beside its source; temporary artifacts in the item's internal area or `archive/`; originals and edits are never overwritten (every replaced edits revision is kept in `edits/history/`); ingested inbox files move only after verification; no automatic deletion of original HARs. The handover material (START-HERE, MANIFEST, fixtures notes, technical-reference prototypes) is archived in `archive/2026-12-05/handover/`; nothing in the factory depends on it.

## Visual editing and persistence
Implemented (M04.3), per demo folder: open `studio.html` → edit → Preview → **Save** (writes `edits/<id>.edits.json`) → **Build demo** (writes the offline `demo.html`). Same from the command line: `node factory/demos/build-demo.js --input <demo-dir>` (applies the saved edits; `--original` ignores them; archives the applied revision in `edits/history/`) and `node factory/demos/build-studio.js --input <demo-dir>` (Studio reopens with the saved edits). Appearance files (`*.appearance.json`) carry only theme, accent and tooltip style and can be applied to any demo (`--appearance <file>`). Details: DEMO-STUDIO.md.

Original intent: Open HTML -> Edit -> choose steps/elements/content -> preview -> Export HTML directly (works offline) and/or export project JSON -> place JSON under correct `edits/` -> ask Claude to apply latest edits. Verify demo identity, base revision, content and action references; do not apply already-applied export again. Rebuild selected reference/customer only. Existing customers remain pinned and unchanged. Keep approved edit history recoverable and document what happened. Test full round trip for both types.

## M07.1 validation (2026-12-05, automated; visual acceptance is the user's)
On a copy of the 15-step recording dropped into `inbox/` (artifacts were in `archive/2026-12-05/m07.1-validation/`, removed in the G1.5 cleanup):
- **Import:** the inbox listed it; `import` built `recordings/m071-test` (15 steps, 12 captures, same as the accepted import, incl. the known 2 unresolved assets); the HAR moved to `original/` only after verification.
- **Reference:** `reference` extracted evidence with no `CHROME` set (auto-detected). With the accepted story and knowledge as the AI output, `--generate` produced a reference identical to `ref-poc-15step-generated` (same 30 steps and previews; only the source name differs). Regenerating a reference with Studio edits is refused without `--force`.
- **Studio exports:** r1 in `inbox/` installed and rebuilt, then archived; the same file again was recognised as already installed; an export with a wrong source fingerprint was rejected by the build and the previous edits were restored; r2 in a test `~/Downloads` was installed and the file left in place, and a rerun was silent; an older r1 was refused. A look file was applied as a new revision (r3; `demo-source` meta confirmed). `tidy --apply` filed exported copies in `edits/history/` (adopting a newer r4) and archived a scratch folder and `review/`.
- **Refine and customer:** `refine <demo> --missing | --steps 3,4` wrote briefs; `customer library` lists the new reference; `customer pack` pinned it.
- **Rebuild:** `rebuild all` reproduced every accepted reference and customer demo byte-identically. Two recording playback files changed once, because they had been built before the later tooltip-placement update; rebuilding again is identical. ref-poc-15step was rebuilt from its adopted r4 edits.
- **Browser:** the new reference demo and Studio, both recordings and the stc demo open without errors. Every demo from the 15-step recording (incl. the accepted DEWA demo) makes 42 attempts for two icons missing from that recording (e.g. the product favicon). The capture's Content-Security-Policy blocks all of them in the browser, and none reaches the network (verified with network interception).

### Limitations
- Edits kept only in a browser are invisible to the factory: Save to the file or Export. Downloads pickup only sees files named `<demo>.edits.r<N>.json`.
- AI steps (reference authoring, customer story and content map, refinement) still run in the Claude Code conversation. The skills orchestrate them, but they are not one-click.
- Re-importing the same recording under a new id gives a second, separate reference. The factory does not detect duplicate recordings.
- The skills are validated through their commands. The natural-language routing itself is untested until the user's real use (M07.2 / real-world testing).
- `archive/` grows (currently ~200 MB, mostly the M05.2 test copy and this validation). Emptying it is the user's decision.
- Chromium auto-detection covers Playwright's macOS install. Elsewhere, set `CHROME`.
