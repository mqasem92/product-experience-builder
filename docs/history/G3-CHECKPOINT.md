# Checkpoint for G3: Task discovery and catalog (prepared 2026-12-07)

**Status: G3 accepted 2026-12-07: see docs/G3-TASK-DISCOVERY-REPORT.md.** The text below is the original handoff, kept for the record. It said: G3 is not started. Start only when the user gives the
go-ahead, and begin with an assessment, not with implementation (CLAUDE.md).

## Where things stand
- **Accepted:** G1 (Coach runtime), G1.5 (Guide References and lifecycle folders) and G2 (Guide Intelligence), all on 2026-12-07. See docs/project/CURRENT-STATE.md and the G2 report docs/G2-GUIDE-INTELLIGENCE-REPORT.md.
- **The one Guide Reference:** `references/guides/cdgc-create-business-term/` (recording steps 42–71).
  - `guide.html` plays directly.
  - The build report is in `_internal/report.md`.
- **Its guide recording:** `recordings/guides/cdgc-implementation-walkthrough/`.
  - Earlier task analysis, which is input material and not a catalog: `_internal/guide-analysis/findings.md`. It covers T1–T6 and the shared subtasks "Select a parent" and "Assign a stakeholder".
- **Commands that work today:**
  - `factory.js guide brief <id>` produces the authoring brief.
  - The AI then writes the guide by `factory/standards/guides/GUIDING.md`.
  - `factory.js guide build <id> [--check] [--update-source]` validates and builds it.
- **G3 starting point:** a Guide Reference's step range is still written into `_internal/source.json` by hand. G3 removes that manual step.

## G3 scope (docs/GUIDE-ARCHITECTURE-PROPOSAL.md: phase table and section 2.1)
1. `factory/guides/tasks.js`: deterministic task-boundary signals from the evidence. They are generic, with no product-specific strings:
   - a return to a start screen;
   - a change of URL family;
   - a dialog opening and closing (subtasks);
   - tab changes on the same object (review);
   - the appearance and disappearance of a persistent marker text.

   It also prints an outline and validates a catalog with `--apply`:
   - ranges are in bounds and ordered;
   - each task ends on a completion screen;
   - subtasks lie inside their tasks;
   - overlaps exist only where declared.
2. `factory/standards/guides/TASKS.md`: the AI standard for task discovery. The AI reads the outline and signals first, and the detailed evidence only for uncertain visits (`--visits a-b`).
3. **The catalog** is stored in `recordings/guides/<id>/_internal/catalog/` (G1.5 layout, D-G3), not in a `guides/` folder. It holds `catalog.json` and a readable `.md`, carries the recording's `source_fingerprint` and is marked stale when the recording changes. It is discovery material only: never playable, never selectable as a guide.
4. **Commands:**
   - `guide discover <recording> [--apply]`;
   - `guide new <id> --from <recording> --task <task>`, which writes `source.json` from the catalog with no rediscovery;
   - a catalog section in `status`.
5. **Acceptance:**
   - T1–T6 and the two subtasks are found on the CDGC walkthrough;
   - a second guide (e.g. T1) is created from the catalog without rediscovery, then authored and built with the G2 workflow.

## Reuse (do not rebuild)
- The evidence extractor (`evidence/extract.js`) and its fingerprinted evidence.
- The G2 signals in `guides/guide.js`: dialogs, navigation, loading states, entered values, preselected choices and group candidates. They are the obvious base for boundary signals.
- `evidence/anchors.js` (Anchor Intelligence).
- `factory/platform/paths.js`, for every path.
- The Knowledge Engine, following `PRODUCT-DOCS.md`. Findings are retained per catalog in `product-docs.md`.

## Constraints that still apply
- Demos stay unchanged. Anchor Intelligence and Comfortable Scroll Positioning stay guide-only until a separate evaluation (docs/project/ROADMAP.md, "Reusable improvements").
- Keep the approved Coach design and cursor behaviour.
- Preserve the existing Guide Reference.
- Keep `review/guide-poc/` and the playground until the G5 cleanup is approved.
- Known limitations carried to G5 are listed in docs/project/ROADMAP.md. They are not part of G3.
- Stop after G3 and report: what and how, files, tests and results, limitations, and the docs updated (SOLUTION-GUIDE, USER-GUIDE, CURRENT-STATE and the skills).

## Suggested opening prompt for the new session
> Read docs/project/CURRENT-STATE.md and docs/G3-CHECKPOINT.md. Assess G3 (Task discovery and catalog) against
> docs/GUIDE-ARCHITECTURE-PROPOSAL.md and propose the implementation plan. Assessment only.
