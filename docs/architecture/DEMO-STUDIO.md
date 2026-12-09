# Demo Studio

Type: reference

What the Demo Studio does today, how its edits are stored and what is not available. Verified against
`factory/demos/studio/studio.js`, `factory/demos/studio/canvas.js` and `factory/demos/build-studio.js`. The requirements
the Studio was built to meet are in [../product/REQUIREMENTS.md](../product/REQUIREMENTS.md) (EDIT-01 to EDIT-04);
architecture overview: [SOLUTION-GUIDE.md](SOLUTION-GUIDE.md).

**Scope.** The Studio edits Presales Demos (Reference Demos and customer demos). Interactive Guides have no Studio: they are
refined in natural language (SOLUTION-GUIDE section 2.1.5). How much of the Studio Presales Demos keep, and "Studio on request
only", is revisited in Phase 2B ([../project/ROADMAP.md](../project/ROADMAP.md)); until then the Studio is unchanged.

## 1. What it is

- `studio.html` is built per demo by `factory/demos/build-studio.js` (and by `factory.js rebuild`, `reference`, `customer
  build`). It is an internal tool and is never shipped to customers: the customer-facing `demo.html` contains no editor
  code.
- **One renderer.** The edit canvas and Preview both run the shared player (the same code, themes and screens as
  `demo.html`). The edit canvas runs it in an edit mode that disables product-click actions and adds the pick agent
  `factory/demos/studio/canvas.js`. What you edit is what ships.
- **One Studio for both kinds.** The header shows the demo title and its kind, Reference or Customer (a demo that lives
  under `experiences/<customer>/demos/` is Customer). There is no demo-specific logic.
- **Offline and self-contained.** `studio.html` embeds every captured screen of the demo (shared assets stored once, see
  SOLUTION-GUIDE section 3.8), the player, the themes and the saved edits present at build time.
- **Captures are never changed.** Edits are a separate layer (section 4).

## 2. The workspace of the Studio

**Top bar.** Studio mark, demo title and kind, an **Edit / Preview** switch (Preview shows the real player; key `P`),
the number of changes and a status line, **Undo / Redo**, **Build demo**, **Save**, and a **⋯** menu.

**Left, Story.** Chapters and steps as a tree, with optional live thumbnails of each step's screen (toggle) and a
collapsible panel.
- Header actions **+ Chapter** and **+ Step** (a new step is placed after the current one).
- Chapter menu: rename (also by double-click), add step, add chapter after, move up or down, *delete chapter, keep its steps*
  (the steps join the previous chapter, or the next for the first) and *delete chapter and its N steps* (confirms first).
- Step menu: duplicate, change screen, move up or down, move to another chapter, start a new chapter here, delete.
- Drag and drop: steps before or after other steps, onto a chapter header (append) or into an empty chapter; chapters by their
  header. Empty chapters stay in the editor as drop targets and are hidden from the player.
- Step rows show a warning icon for missing narration, invisible steps without interactive elements and go-to actions
  whose target is gone.

**Centre, canvas.** The captured screen of the current step in the shared player. A bar with previous and next step, the
step count, the step title and screen name, a hint ("Click any element to inspect it") and a toggle that shows or hides
the narration and highlights on the canvas. Hovering an element outlines it; clicking selects it, including inside shadow
DOM and SVG. Links and actions never run while editing.

**Right, properties (tabs).**
- **Step:** *Content* (title, step type, narration in a small rich-text editor that round-trips to the player's own
  document format), *Tooltip anchor* (the element the card points at; optional), *Interactive elements*, *Settings*
  and *Screen* (change the step's screen).
- **Element:** what was picked on the canvas (tag, label, size, position, path) with buttons to use it as the tooltip
  anchor, a beacon or an outline.
- **Demo:** facts about the demo (title, kind, steps, screens, chapters, identity), the default appearance, saving and
  building, and a summary of the changes.

**Step types.** Tooltip (a narration card anchored to an element), Modal (a centred card over the dimmed screen) and
Invisible (no card; viewers continue by clicking an interactive element). The type does not dictate the number of elements.

**Interactive elements.** Each step can hold several. Each has a style (beacon, outline, or both), a target picked on the
screen, a beacon position (top, bottom, left, right or centre; edge positions put the beacon on that border of the
target; hidden for outline-only) and a click action: next, previous, go to a specific step, or finish the demo. Picking a
target stores the stable capture id plus a bounding-box fallback.

**Settings per step.** *Dim around the anchor* (modals always dim) and *Hide player navigation*. Other step and flow
settings are not available (section 6).

**Screen picker.** Adding a step or changing its screen opens a picker of every captured screen of the reference with live
thumbnails, the screen name, its size and how many steps use it. Changing a screen clears the step's anchor and interactive
elements (they belonged to the old screen); undo restores them.

**Safety.** Step ids are stable and never reused; new and duplicated steps get their own ids. Deleting steps lists every
click action that goes to them and rewrites those actions to "Go to next step". A demo always keeps at least one step.

**Keyboard.** Undo `Ctrl/⌘ Z`, redo `Shift Ctrl/⌘ Z` or `Ctrl/⌘ Y`, save `Ctrl/⌘ S`, duplicate step `Ctrl/⌘ D`, move a step
`Alt ↑/↓`, delete in the tree `Delete`, step navigation `↑ ↓ ← →` or `j`/`k`, Preview `P`, cancel picking or deselect `Esc`.
Shortcuts are inactive while typing in a field.

## 3. Save, reopen, rebuild

Per demo folder (`library/references/demos/<id>/` or `experiences/<customer>/demos/<demo>/`):
```
demo.html                 the presentation: one offline file, no editor code, no external files
studio.html               the internal editor
edits/<id>.edits.json     the saved edits (written by the Studio's Save)
edits/history/            each revision applied by a build, archived once
_internal/                original captures and flow, never modified
```
- **Save** increments the revision and writes `edits/<id>.edits.json`, plus a browser copy. In Chromium browsers (Chrome,
  Edge) the first Save asks once where to put the file (choose the demo's `edits/` folder); the handle is remembered per
  demo and later saves are silent. If the dialog is cancelled, or the browser cannot write files (Safari, Firefox), the
  Studio keeps a browser copy and says so ("browser only"); it explains how to keep a file (⋯ → Save to edits file, or
  Export edits). A browser copy is never the only record without saying so. The Factory cannot see edits that exist only
  in a browser.
- **Reopen.** `studio.html` embeds the edits file present when it was built. On open the Studio uses the newest revision
  among that file, this browser's copy and a remembered linked file, and tells you which one it opened. A fresh browser
  opens the saved edits from the file. Browser storage is keyed by demo id and source fingerprint.
- **Build demo** (top bar, ⋯ and the Demo tab) saves pending edits, then writes `demo.html` with the shared assembler
  `factory/runtime/player/assemble.js`, the same code the command line uses, so both produce the same file. Browsers without
  file access download `demo.html`. The Demo tab shows whether `demo.html` is older than the saved revision.
- **Command line:** `node factory/demos/build-demo.js --input <demo-dir>` rebuilds `demo.html` with the saved edits
  (validated: demo identity, source fingerprint, at least one step, references); `--original` builds the faithful
  original; `--edits <file>` uses another export; `--appearance <file>` overrides the appearance;
  `node factory/demos/build-studio.js --input <demo-dir>` refreshes the Studio. `factory.js rebuild <name>` does both.
  `demo.html` carries `<meta name="demo-source" content="<demo id>; edits revision N">`.
- **Export and import** (⋯): *Export edits* downloads `<slug>.edits.r<N>.json`; *Import edits* validates identity and
  revision. An exported edits file saved into the demo's `edits/` folder, or found in the Downloads folder, is installed by
  `factory.js inbox` (only if newer, with a rollback if the build rejects it).
- Edits files are full documents, not deltas: applying the same revision twice gives the same demo.

**Appearance files.** Demo tab → Default appearance → Export, Import, Reset (also in ⋯). `<id>.appearance.json` is
`{ schema_name: "demo-appearance", schema_version: "1", theme, accent, tooltip }`: no content and no demo identity, so one
look can be reused across demos. Import changes only appearance (undoable). The Studio uses the same Appearance component as
the player's ⋯ menu. There is no preset library.

## 4. The edits layer

`factory/runtime/edits.js` (shared by the Studio in the browser and `build-demo.js` in Node, so both produce the same
effective demo). Schema `demo-edits` v2:
- `structure.chapters[{ id, title, step_ids }]`: story order and membership;
- `added{}`: new and duplicated steps (their own ids; any captured screen);
- `steps{}`: per-step overrides (title, narration, appearance, settings, selector, beacons with an optional
  `beacon_position`, and `capture_id` / `node_key` for a screen change);
- `appearance`: theme, accent and tooltip style.

v1 files migrate automatically. `build-demo.js --edits` embeds only the screens the edited story uses and refuses edits
that leave no steps or belong to another demo or source version. Every revision a build applies is archived under
`edits/history/`; AI refinement writes the next revision the same way (AI-INTELLIGENCE.md section 5). A step reset returns it
to the reference; ⋯ → *Revert all changes* returns everything (undoable).

## 5. Player behaviors the Studio relies on

Shared with `demo.html`: manual navigation by default, original viewport preserved, a prepared next screen swapped without a
blank frame, blocked link navigation and form submits, automatic scrolling of targets into view, and tooltips that avoid
navigation beacons. Their description and the automatic-scrolling rules are in SOLUTION-GUIDE section 2.1.4.

## 6. Not available (deferred backlog, not blockers)

- Editing captured text, values and images in the Studio (the Element tab says so). Personalization changes captured
  content through the content map, not the Studio. The edits layer keeps room for it.
- Pacing: manual or automatic per step with a delay, autoplay, an intro screen.
- Advanced step settings: tooltip position and size, reset scroll, disable auto-scroll, scroll locks, completion marker;
  multiple dim regions and dim intensity.
- Flow-level player settings (next and back visibility, progress, skip, keyboard, smart-zoom defaults).
- Multi-select of steps, copying steps between demos, an edit history browser (revisions are archived as files).
- Direct file saving in Safari and Firefox (today: browser copy plus export).
- Studio for Interactive Guides (deferred indefinitely, decision D-S1).
- Phase 2B revisits what Presales Demos adopt from the guide path and "Studio on request only".

Design: the Studio's visual design follows the principle that a fresh enterprise UI must be approved by the user
(PRINCIPLES.md, "Presentation design"); English only, with Arabic and RTL out of scope.
