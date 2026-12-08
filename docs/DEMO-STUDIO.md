# Demo Studio — experience requirements

## Player
Shared player for reference and customer. Opening starts at first step or optional intro; manual navigation by default, autoplay off. Original capture remains visible with unobtrusive floating controls; no persistent bulky navigation strips. Full-page original visual feel, uniform scaling, explicit optional fit mode. Next/Back, step/chapter jump, progress, restart, fullscreen, keyboard, optional skip and autoplay controls; keyboard shortcuts configurable or documented. Arrow keys and clicks should work unless focus is in editable controls. Step Back/jump stops automatic progress until user deliberately advances. Cancel old timers and stale preload results. Preserve normal scroll including nested containers, hover, cursor and selection; block actual link navigation, browser status bar source URLs, form submits, popups and external calls. Read-only or locally transient interactions must not corrupt later states. Do not mimic real backend operations.

## Authoring concepts
- Step type: Tooltip (anchored), Modal (standalone), Invisible (interaction only). Step type does not dictate number of elements. Separate explanation anchor and optional interaction targets; no valid anchor does not mean auto-advance or loss of step, Next still works.
- Step elements: beacon (dot/ripple), element outline, combined outline/beacon, hover tooltip, click trigger; multiple per step. Element-specific action, position/size where appropriate, selector and dim flag. Focus/zoom optionally smart, not forced per step; do not use unverified vendor semantics. Support explicit local Next/Previous/Go-to-step and finish; assess branches/flows later.
- Step settings: backdrop/dim independent from highlight, reset scroll, disable auto-scroll, horizontal/vertical lock, tooltip position/size, completion marker, manual/auto and delay, hide nav where appropriate. Preserve reference journey; normal actions manual unless explicitly edited. Automatic transitions visibly understandable without arbitrarily compressing content or imposing unnecessary wait. Completion marks state, not live action.
- Flow settings: next/back visibility, progress, skip, keyboard navigation, intro, autoplay, smart zoom, fullscreen, theme/branding. Keep step overrides and global defaults predictable. Global dim off during presentation should temporarily suppress stored per-anchor dim without destroying edits. Multiple selected dim regions remain visible via union of holes; no stacking multiple dark overlays. Dim intensity may be design option. Explain what toggles do.

## Editor experience
One shared studio with product canvas and right-side scrollable flow layers; selected step and element clearly identified. Add, duplicate, remove, drag/drop reorder, move up/down, select capture, add/remove multiple elements, change actions and settings; warn before deleting a step referenced by another action. No actual navigation when picking; visual hover outline and selection state including SVG/shadow targets, correct scroll/zoom coordinate mapping. Select and edit UI text, values, imagery when supported; preserve layout and exact captured styling. Scope patches to step/capture/demo explicitly, allow reset/undo; maintain original source. Preview immediately and toggle presentation mode without losing edits. Save locally with per-demo identity, export editable JSON or complete HTML, import safely and validate identity/revision. Browser-local storage not sole durable storage; HTML export must reopen independently offline with edits, not inherit unrelated browser state. Show unapplied changes and clear save/export feedback. No requirement to return to Claude just to export an edited HTML; factory import/update workflow can register approved edits for future reproducibility.

## Design approval gate
Prototype reference V4 is a behavioral baseline only. Claude should propose a fresh polished enterprise UI/UX with restrained colors, readable cards, compact controls and separate authoring mode. Do not copy prototype style, exact positions, colors or typography. Present designs for user approval before full implementation. Preserve product DOM rendering underneath independently of shell design. English only; Arabic and RTL are out of scope. No localization of Informatica UI.

## Essential browser tests
Same capture navigation must not reload. New capture swap must not flash blank or icon fallback. Test rapid forward/back/jump, stale timers, missing asset/load timeout, scroll and selection in nested/shadow DOM, link blocking including auxiliary/keyboard clicks, DIM per anchor and per element, multi-element click actions, keyboard focus, manual/auto settings, export/reopen and identity isolation. Test multiple viewport dimensions. Compare to original captured screens and obtain user acceptance; automated tests alone not enough.

## Implemented — M04 iteration 1 (2026-12-04)
- `studio.html` per demo, built by `factory/build-studio.js`; internal tool, never shipped to customers. The customer-facing `demo.html` contains no editor code.
- One renderer: the edit canvas and Preview both run the M02/M03 player (`STUDIO_EDIT` mode only disables product-click actions and adds the picker agent `factory/studio/canvas.js`).
- Edits are a separate `demo-edits` document (`factory/studio/edits.js`), applied over the original flow by the Studio and by `build-demo.js --edits`. Defaults for theme/accent/tooltip style use the shared `factory/player/appearance.js` form, the same one behind the player's ⋯ → Appearance.
- Durable storage is the demo's edits file `edits/<id>.edits.json` (since M04.3 written by Save); browser storage is a convenience copy keyed by demo id + source fingerprint.

## Implemented — M04.2 Steps & Chapters Management (accepted 2026-12-04)
- **Story panel** (sections and slides): header actions **+ Chapter** and **+ Step**; per chapter ⋯ menu (rename, add step, add chapter after, move up/down, *Delete chapter, keep its steps* — steps join the previous chapter, or the next for the first — and *Delete chapter and its N steps*, which confirms first); per step ⋯ menu (duplicate ⌘D, change screen, move up/down ⌥↑/⌥↓, move to another chapter, start a new chapter here, delete ⌫). Double-click a chapter title to rename. Hover a chapter for its "Add step" row; empty chapters stay in the editor as drop targets and are hidden from the player.
- **Drag and drop**: steps before/after other steps, onto a chapter header (append) or into an empty chapter; chapters by their header.
- **Screen picker**: adding a step or changing a step's screen opens a picker of every captured screen of the reference (live thumbnails of the original capture, name, size, how many steps use it); the current screen is the first, largest choice. Changing a screen clears the step's anchor and interactive elements (they belonged to the old screen); ⌘Z restores them.
- **Safety**: step ids are stable and never reused; new and duplicated steps get their own ids. Deleting steps lists every click action that goes to them and rewrites those actions to "Go to next step". A demo always keeps at least one step. Step rows show a warning icon for missing narration, invisible steps without interactive elements and broken go-to actions; the Step panel shows the same as a callout.
- **Discoverability**: short lead hints for Tooltip anchor, Interactive elements and each step type; dashed call-to-action buttons when there is no anchor or element; tooltips on all icon buttons; canvas hint "Click any element to inspect it".
- **Beacon position** per beacon: Top, Bottom, Left, Right, Centre (5-point control in the element card; hidden for outline-only). Edge positions put the beacon centre on that border of the target. Stored as `beacon_position` on the beacon (absent = centre, so existing demos are unchanged; a separate field because captured sources may carry an unrelated `position` object). Rendered by the shared player, so canvas, Preview and `demo.html` match in every theme, with scrolling, resize and focus zoom.
- **Edits schema v2** (`factory/studio/edits.js`): `structure.chapters[{id,title,step_ids}]`, `added{}` (new/duplicated steps), step overrides incl. `node_key`/`capture_id` (screen change) and beacons. v1 files migrate automatically. `build-demo.js --edits` embeds only the screens the edited story uses and refuses edits that leave no steps or belong to another demo/source version.

## Implemented — M04.3 Finalize & Validate (accepted 2026-12-04)

### Save, reopen, rebuild (same for reference and customer demos)
Per demo folder (`references/demos/<id>/`, `recordings/demos/<id>/` or `outputs/demos/<customer>/<id>/`):
```
demo.html                 final presentation: one offline file, no editor code, no external files
studio.html               internal editor (build-studio.js)
edits/<id>.edits.json     current saved edits (written by the Studio's Save)
edits/history/            each revision applied by build-demo.js, archived once
_internal/                original captures and flow — never modified
```
- **Save (⌘S)** increments the revision and writes `edits/<id>.edits.json`. In Chromium (Chrome/Edge) the first Save asks where to put the file once (choose the demo's `edits/` folder); the choice is remembered per demo and later saves are silent. If the dialog is cancelled, or the browser cannot write files (Safari/Firefox), Save keeps a browser copy and the Studio explains how to keep a file (⋯ → Save to edits file… / Export edits). A browser copy is never the only record without saying so (status shows "browser only").
- **Reopen**: `studio.html` embeds the edits file present when it was built; on open the Studio uses the newest revision of that file, the browser copy, or a remembered linked file (if the browser still grants access). A fresh browser profile opens the saved edits from the file.
- **Build demo** (top bar, also ⋯ and Demo tab) saves pending edits, then writes `demo.html` with the shared assembler `factory/player/assemble.js` — the same code the command line uses, so both produce byte-identical files. The button shows a dot while `demo.html` is older than the saved revision. Browsers without file access download `demo.html`.
- **Command line**: `node factory/build-demo.js --input <demo-dir>` rebuilds `<demo-dir>/demo.html` with the saved edits (validated: demo identity, source fingerprint, at least one step, references); `--original` builds the faithful original; `--edits <file>` uses another export; `node factory/build-studio.js --input <demo-dir>` refreshes the Studio with the saved edits. `demo.html` carries `<meta name="demo-source" content="<demo id>; edits revision N">`.
- Edits files are full documents, not deltas: applying the same revision twice gives the same demo (no double application).

### Appearance files
Demo tab → Default appearance → **Export… / Import… / Reset** (also in ⋯). `<id>.appearance.json` = `{ schema_name: "demo-appearance", schema_version: "1", theme, accent, tooltip }` — no content, no demo identity, so one look can be reused across demos. Import changes only appearance (undoable; Save keeps it). Command line: `build-demo.js --appearance <file>` (overrides the edits' appearance). Uses the shared Appearance component; no preset library.

### Original M04 scope review (REQUIREMENTS EDIT-01..04, "Editor experience" above)
| Requirement | Status |
|---|---|
| One shared studio for reference and customer; right-side properties; selected step/element identified | Done (M04.1); validated on both references, no demo-specific logic |
| Add, duplicate, remove, drag/drop reorder, move up/down, select capture; warn before deleting a referenced step | Done (M04.2) |
| Multiple elements per step; actions next/previous/go to step/finish; beacon/outline/both; beacon position | Done (M04.1–M04.2) |
| Step type, title, rich narration, anchor picking with hover/selection incl. shadow DOM, no navigation while picking | Done (M04.1) |
| Step settings: dim (backdrop), hide navigation | Done. Others (reset scroll, auto-scroll, locks, tooltip position/size, completion marker, manual/auto + delay) → backlog |
| Flow settings: theme/branding | Done (default appearance + appearance files). Next/back visibility, progress, skip, intro, autoplay, smart zoom defaults → backlog |
| Preview immediately with the real player, toggle without losing edits | Done; Preview, `demo.html` from the Studio and from the CLI use the same player and assembler |
| Undo/redo, reset (step, all), unsaved indicator, save/export feedback | Done |
| Save locally per demo identity; durable file; export JSON; import with identity/version checks | Done (M04.3: edits file is the durable record) |
| Export complete HTML without returning to Claude; reopens offline independently of browser state | Done (M04.3 Build demo) |
| Edit captured text, values, images (EDIT-03) | **Deferred** by decision. Architecture keeps room: per-step `patches` field and edits overrides keyed by stable `data-capture-id`, applied over unchanged captures |
| Global dim off temporarily suppresses per-anchor dim without destroying edits | Done (M03 D toggle) |
| Multiple dim regions as a union of holes; dim intensity | Backlog |

No blocking gaps found for the core editing workflow (edit → preview → save → reopen → rebuild).

### Deferred backlog (not blockers)
- Product content editing: captured text, values, images (EDIT-03).
- Pacing: manual/auto per step with delay, autoplay, intro screen.
- Advanced step settings: tooltip position/size, reset scroll, disable auto-scroll, scroll locks, completion marker; multiple dim regions; dim intensity.
- Flow-level player settings (next/back visibility, progress, skip, keyboard, smart-zoom defaults).
- Multi-select of steps; copy steps between demos; edit history browser (revisions are archived as files).
- `/apply-edits` and other natural-language workflow skills (M07 factory workflows); the commands above are the building blocks.
- Player (M05.1): tooltips avoid navigation beacons; placement elsewhere unchanged (see AI-INTELLIGENCE.md).
- Direct file saving in Safari/Firefox (today: browser copy + export/download).
- Importer: one 15-step capture keeps 42 `@font-face` URLs to the source platform's font CDN (fonts absent from the HAR). The capture's CSP (`font-src data:`) blocks them inside the browser — no request reaches the network — and the fonts fall back. Clean-up belongs to the importer (M01 code), not the editor.
