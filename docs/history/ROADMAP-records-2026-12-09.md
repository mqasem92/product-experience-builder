# Roadmap records (until 2026-12-09)

Type: record

The full ROADMAP as it stood before the Phase 2A-6 documentation governance (docs/project/DOCS.md): the milestone records,
workstreams W1–W6, carried-over G5 items, acceptance tests by milestone and the reporting format. The active roadmap
is docs/project/ROADMAP.md.

---

# Roadmap and milestone gates

## Active roadmap (user decision 2026-12-09, after the F1 reconciliation)
This section is authoritative. The milestone table, the workstreams W1–W6 and the summaries below are kept as records;
each now points to the phase that carries its remaining scope. English only; Arabic and RTL are permanently out of scope.

| Phase | Scope | Status |
|---|---|---|
| **F1 Factory Foundation** | packed screen store, Guide References independent of their recordings, business worlds, product concepts, customer worlds, shared cache manager, recording archive/restore, performance; G3.1c (automatic generation plan, decisions, `guide refine`, library metadata) recorded as implemented and accepted within F1 | **Accepted 2026-12-09** (quality accepted after visual review); closure done 2026-12-09 (docs/history/FOUNDATION-PLAN.md, CURRENT-STATE "F1 closure"). Fresh-recording lifecycle verification of G3.1c done in the accepted GLC test |
| **Phase 1 Interactive Guide Lifecycle Completion (GLC)** | Shared Intent & Discovery Intelligence (SI) + Guide Output Refinement & Management (C4), one cycle (docs/history/GLC-PLAN.md) | **Accepted 2026-12-09** after the user-led end-to-end test (new CDGC Subdomain recording → Saudi Ministry of Sport guide → extend → refine → manage), the closure cycle and the user's visual review (final guide r003) |
| **Phase 2 Factory Architecture & Capability Catalog, Engine Consolidation** | As-is inventory and lean capability catalog (W3); stable asset identity and cross-world isolation (customer worlds keyed by source strings today); product-concept placement and versioning (today under git-ignored `references/`); personalization rule set review (`content/text.js`); per-component engine fingerprint; broader engine organization; Knowledge Engine traceability (W5) | Not started |
| **Phase 3 Presales Demo Lifecycle Reassessment** | W4 with fresh recordings; demo reference independence and demo recording archiving (F1 mechanisms); business-content standard and worlds for demos; anchors and comfortable scrolling evaluated for demos; demo validation stamps; Knowledge Engine use verified on the demo path; old demo test assets reset only after a reviewed dependency audit | Not started (needs the user's fresh recordings) |
| **Phase 4 Multi-product & Production Readiness** | a second product's recordings, cross-product worlds and concepts, clean installation from git plus data, portability (absorbs M07/M07.2 and the W6 portability items) | Not started |
| **Phase 5 Production Reference Library** | the production library across products, only after Phases 2–4 are stable and validated | Not started |

**Principles (unchanged):** Engine first; independent Presales Demo and Interactive Guide intelligence, shared mechanisms
where genuinely reusable; the user reviews, never edits by hand; natural-language refinement of final outputs; no new
Studio development (Guide Studio G4 deferred indefinitely); continuous performance improvement without compromising
quality; production library only after sufficient stability. No phase starts without the user's go-ahead.

**Outside the active roadmap:** packaging and distribution (reference bundles), MCP platform architecture,
browser-extension integration, future web applications. Approved future guide enhancements stay in the backlog below.

## Milestone records

**Checkpoint before the reconciliation (record):** M01–M06 accepted and complete (M04 2026-12-04; M05.1, M05.2 and M06 2026-12-05). **M07.1 Factory Workflow Integration approved (2026-12-05); M08 Performance & Optimization complete (accepted 2026-12-06); M07.2 not started.** Short summary: docs/project/CURRENT-STATE.md. English only; Arabic and RTL are permanently out of scope.

M07.1 summary (implemented, pending acceptance): one cohesive local workflow over the existing tools.
- Everyday guide: `QUICK-START.md`. Skills `.claude/skills/{new-recording, customer-demo, refine-demo, demo-library}`. One command `node factory/factory.js` (status · inbox · import · reference · refine · customer · look · rebuild · tidy); it finds the local Chromium itself.
- Layout (superseded on 2026-12-07 by the G1.5 lifecycle layout, docs/architecture/WORKFLOWS.md): `inbox/` → `recordings/<id>/` (original moved in only after a verified import) → `references/<id>/` → `demos/<customer>/<demo>/`; `archive/<date>/` for everything set aside (never deleted). Details: docs/architecture/WORKFLOWS.md.
- Studio→Claude: Save writes the edits file (unchanged); exports in `inbox/` or `~/Downloads` are installed automatically when newer, with history and rollback.
- Migration: the two imported fixtures moved from `references/` to `recordings/`, the original HAR/ZIP from `fixtures/` to `recordings/<id>/original/` (checksums identical); the user's accepted ref-poc-15step edits r4 (stored only as an export copy) adopted as its saved edits; `review/` archived. Library references, customer demos and all ids unchanged; rebuild of every accepted reference and customer demo byte-identical.
- Validation and limitations: docs/architecture/WORKFLOWS.md (M07.1 validation).
- Integrated workflow approved by the user (2026-12-05). Final cleanup: handover material (START-HERE.md, MANIFEST.json, fixtures/, technical-references/, original handover README) archived to `archive/2026-12-05/handover/`; README.md rewritten as a short project overview; QUICK-START.md corrected (first Build demo asks for the location; Save-to-file and Export paths).
Asset fix (2026-12-05, between M07.1 and M07.2; not a milestone): IDMC MDM icons, images and sprites recovered from the recording's own Navattic HARs, through generic importer fixes (app.navattic.com host alias, refs embedded in attribute values, non-symbol `<use>` targets with namespaced ids, live URLs in `<style>` text reported and blanked, exact copies win over reconstructions). `recover-assets.js harvest` takes a supplementary cache-disabled Navattic HAR for assets never requested during recording. `references/idmc-platform-overview` was re-rendered with edits r2 unchanged. Details: docs/architecture/CAPTURE-SPECIFICATION.md 2a; the previous data is in `archive/2026-12-05/idmc-before-asset-recovery/`. ref-poc and ref-advanced not re-imported yet (they would improve, see report).
Player refinement (2026-12-05, pending the user's visual review; not a milestone):
- Keynote controls are hidden by default behind a floating button with a progress ring, fixed in the bottom-right corner. The compact dock opens from there; it is closed with its close button or `C`. Opening K or the menu from the keyboard opens the dock too.
- The product keeps its full size, with no space reserved.
- The Appearance **Mode** setting (Dark/Light, formerly "Tooltips"; stored as `tooltip`, so the format is unchanged) applies to the whole keynote presentation UI: dock, button, tooltips, modals, menus, popovers, panels and backdrop. The product capture is never restyled.
- The player scrolls a beacon target that lies below the visible part of a scrollable panel into view.
- The previous keynote/storyline CSS is in `archive/2026-12-05/dock-before/`.
- Keyboard fix: shortcuts stopped working while focus was in a field of the captured product. Those replica fields are static, so they no longer block shortcuts. A step change also gives focus back to the presentation. Typing in the player's own fields (search) and in the Studio is unchanged.
Narration standard (2026-12-05; approved by the user; refined: no company introductions or customer facts for their own sake; demos open with the business objective or persona scenario; no absolute claims, guaranteed outcomes or time-saving promises; Al Rajhi now at edits r6 and title "Al Rajhi Bank: Trusted Retail Financing Data"):
- `factory/standards/demos/NARRATION.md` is shared by reference authoring (AUTHORING.md), customer demos (CUSTOMER-DEMO.md) and refinement (REFINING.md). "Show the product, explain the capability, communicate the value. Don't narrate the screen." Its numbers are guidelines.
- Lightweight warnings only (`common.js` `narrationNotes`/`personaNotes`).
- Duration is estimated per step (tooltip 25 s, modal 40 s, click-only 8 s).
- Pilot: the Al Rajhi demo, edits r5 (titles and narration of all 39 steps; targets, structure and personalized content unchanged; r4 kept in history). Other demos are not modified.

Personalization standard (2026-12-05, pending the user's review; tested on `demos/al-rajhi-bank/experimental-product-360` only):
- `factory/standards/demos/PERSONALIZATION.md` holds the shared principles, referenced from CUSTOMER-DEMO.md: personalize the data, preserve the product. Native UI and the configured business model (field labels, sections, tabs, relationship and entity types, custom option values, source systems and their badges) stay. Data values change. Industry-specific leftovers are reported, not forced.
- `factory/demos/discover.js` renders captures offline and lists every reachable text (visible, below the fold, in scrollable panels) and the data images. Pack: new sections "Content below the fold or in scrollable areas" and "Data images". Build: leftover reference names and `source_terms` are checked on all reachable content.
- Content-map `images: [{ alt|id, state: "empty" }]` switches a data image to the product's own empty state. This applies only when the capture's stylesheet styles the page without the image's container and that container holds nothing else. Otherwise the picture is cleared in place (`visibility:hidden` on the `<img>`, same box, no layout change). Both cases are reported.
- Backward-compatible: without the new keys the personalized captures are byte-identical (verified on a copy of the stc demo). Reference evidence and `extract.js` are unchanged.

M08 Performance & Optimization, items 1–2 (2026-12-06; accepted with M08):
- **Fast check:** `customize.js build --check` (or `factory.js customer build <demo> --check`) validates the story, navigation, composition and content map with all their warnings in about 0.3 s. Nothing is rendered or written.
- **Shared rendering with a content-addressed cache:** `factory/capture/render.js` loads each capture once and runs every scan on that page (evidence inventory, content discovery, image guard). Results are stored in `.cache/render/`, keyed by capture HTML, viewport, scan source code and argument, page preparation and browser. Changed content or changed scan logic gives a new key, so results never go stale. Deleting `.cache/` is always safe. Used by `extract.js` (references, customer demos, refinement's first extraction), `discover.js` (pack and build) and the image guard. The customer build renders each personalized screen once for both evidence and the content check.
- **Hotspot fix:** the HTML walker in `text.js` lower-cased the whole capture for every `<style>`/`<script>` tag; it now does so once per walk (same results).
- **Measured on the composed Al Rajhi demo** (52 screens, 78 steps):

  | Run | Before | After |
  |---|---|---|
  | Customer build | 221 s | 61 s cold; 9 s unchanged or story-only rebuild |
  | Pack | 67 s | 31 s cold; 1.7 s warm |
  | Reference evidence (`idmc-platform-overview`, 54 screens) | 28 s | 29 s cold; 0.4 s warm |
  | Check | n/a (full build) | 0.3 s |

- **Same results:** personalized captures, flow, knowledge and replacements are byte-identical. Evidence differs only by ±1 px geometry, which two cold runs of the old extractor also show. The content check now also sees 37 animated order counters on marketplace screens: the settle time was unified at 250 ms (the extractor's value), and the old 200 ms consistently missed them.
- **Not changed:** refinement apply and Studio rebuilds (no rendering; already seconds). Personalization itself (about 5 s) is not cached.
- Builds print `Timing: …` per stage.

M08 low-risk improvements (2026-12-06; accepted with M08):
- **`factory.js check <demo> [--size WxH] [--focus]`** (`factory/runtime/check.js`, read-only): plays every step offline and reports screens that do not load, script errors, attempted network requests and, on tooltip steps, tooltips outside the window, highlights covered by sticky product UI and target tops scrolled out of view; then opens the Studio. Exit code 1 on an issue. It is a technical check, not visual acceptance. About 80 s for 78 steps, 30 s for 31.
- **Smaller refinement brief** (`refine.js`): the steps before and after are given by number and title (their narration is in the storyline above); screen purpose and capabilities appear once per screen. The full screen evidence is copied in only with `--targets`; otherwise the brief lists the `## Screen <node>` sections of `evidence.md` to read when needed. On `mdm-c360-with-context` (24 steps in scope): 217 KB → 58 KB; with `--targets` 193 KB; 2 steps: 36 KB → 17 KB.
- **Pack cleanup** (`customize.js pack`): composite labels whose parts are all listed on their own (table header rows, facet names with counts) are no longer repeated, and hidden names are listed once. Composed Al Rajhi pack 154.8 → 152.0 KB (37 of 145 composites), persona pack 62.2 → 61.2 KB. Every single-text entry, button and below-the-fold text is kept; the build's "not found" and "remain" checks are unchanged. The rest of the pack had no real redundancy.
- **Pack screen labels:** the inventory numbered captured screens that no storyline step uses as "S0". They are now shown as "screen(s) outside the storyline" (available in the Studio), and recorded moves through such screens are no longer listed as navigation candidates (`navigate` cannot use them).
- **M08 accepted by the user (2026-12-06).** M08 backlog (not scheduled; each needs approval): parallel rendering, a two-stage composition pack, reuse of a customer's personalized world across its demos, personalization caching, branding and optional advanced guide features.
- **`docs/project/CURRENT-STATE.md`**: one page with the checkpoint, the commands and the open decisions, read first (CLAUDE.md). `tidy` shows the `.cache/` size; `tidy --clear-cache` removes it (derived data only).

Navattic Capture Assistant POC (2026-12-07; independent project `~/claude/navattic-capture-poc/`; superseded by the integration in Stage 2 above):
- An authorized flow URL and one manual login (in a plain browser) give a complete, importer-compatible HAR. Unity
  Retail: 28–45 s; 84 steps; 82 screens byte-identical to the manual HAR; 338 of 341 assets (the other 2 are 404 on
  Navattic's CDN).
- Used for the Unity Retail reference; the manual HARs are archived in `archive/2026-12-07/inbox-replaced-by-capture-poc/`.
- Before integration: more test recordings, then investigate output size, assets duplicated across screens and the
  exclusion of large stylesheet-only images (README there).

Original HAR compression (2026-12-07; **complete, accepted by the user 2026-12-07**; test recordings removed):
- After a verified import, `factory.js import` stores the original HAR(s) as `.har.gz` (gzip 9), and removes the plain
  file only after the archive decompresses to identical bytes. This covers manual recordings and the Capture Assistant
  (`capture --reference` runs the same import). ZIPs are left as they are.
- The importer and `recover-assets.js harvest` read `.har.gz` transparently, with the uncompressed name and fingerprint.
- Existing originals are compressed with `tidy --apply --originals`: 8 HARs 663.2 → 95.8 MB, each verified against
  its import fingerprint. Re-imports from `.har.gz` reproduce the fingerprints; the generated demos are unchanged.

Reference Selection & Approval (2026-12-07; **complete, accepted by the user 2026-12-07**; temporary test demo removed):
- Customer demo generation always starts with an approved reference selection, even for a single suitable or named
  reference. The AI shortlists with `customer library --brief`, reads the candidates' full entries with `--only`,
  compares them concisely (storyline, capability coverage and depth, unique and overlapping content, audience fit,
  limitations), recommends one reference or a composition, and asks once. A composition plan's approval is the
  selection approval.
- Recorded as `request.json` `selection` (references in order, edits revisions). `customer pack` refuses without it,
  for other references or order, and for a newer edits revision; `customer build` checks the pins against it. Existing
  demos are unchanged and still build.
- No scoring and no new infrastructure: existing library metadata only (the shortlist is about a third of the full view).

Asset Size Optimization + Capture Assistant Integration (one milestone, two stages; **complete, accepted by the user 2026-12-07**; test artifacts and the old POC profile removed):
- **Stage 1, shared assets in deliverables:**
  - **Cause:** each screen embedded every stylesheet, font, icon and image it used, so a demo repeated them per
    screen. Unity: 224 MB of style blocks with 5.7 MB distinct, 155 MB of embedded assets with 2 MB distinct.
  - **Fix:** `factory/platform/pack.js` stores each embedded asset (also inside stylesheets), then each repeated
    `<style>` block, once per file. The player and the Studio put them back on load, byte-identical (verified at
    build for every screen). Results are cached in `.cache/pack/`. No asset is excluded by size, and deliverables stay
    standalone and offline.
  - **Also fixed:** a player race in which a preload still loading could replace the screen a jump had asked for.
    The jump then waited 10 s, or showed the wrong screen.
  - **Results:**
    - Unity `demo.html` 183.4 → 26.5 MB; all 13 demos 461 → 94 MB; all `studio.html` 581 → 119 MB.
    - Unity build: 3–8 s first time, 0.4 s when unchanged (0.6 s before); memory at most 1.3 GB (2.0 GB before).
      Rebuilding all demos takes 21 s first time and about 7 s when unchanged.
    - Unity playback: first screen 0.8 → 0.26 s; screen change median 216 → 91 ms, worst 10 s → 0.15 s.
  - **Regression:** all 13 demos rebuilt, with no story, edit or revision changes.
    - `check`: same results as before.
    - All 341 screens byte-identical in the browser.
    - The Studio's "Build demo" output is identical to the command line's.
- **Stage 2, Capture Assistant integrated:**
  - `factory/capture/navattic/assistant.js` reuses the POC's method unchanged: the editor is read once, read-only,
    and snapshots and assets come from the public CDN, paced.
  - Three ways in: a manual HAR in `inbox/` as before, `factory.js capture "<url>" --id x` into the inbox, and
    `--reference` to continue with import and evidence.
  - **Security:** the user logs in in a normal window (`capture login`). The profile `~/.demo-factory/navattic-profile`
    (mode 700) uses the macOS Keychain: Playwright's mock keychain, which uses a fixed key, is switched off. Credentials
    are never handled, and the automated window never shows a login page.
  - **Validation before the inbox, in a private temporary folder:** complete flow and screens, a sanitization audit (no
    cookies, headers, credential fields or e-mail addresses in API data), and a trial import. Then the HAR is placed
    atomically. A failure places nothing, and nothing is overwritten.
  - **The 2 MB stylesheet-image exclusion is removed.** In Unity that image (9.6 MB embedded) is used by no element on
    any screen. All assets are kept, and shared packing stores it once.
  - **Live test on Unity Retail, 2026-12-07:** 84 steps, 82 screens, 339/341 assets (the 2 missing are product
    favicons that return 404 on Navattic), 50 s, trial import passed. With `--reference`: import and evidence in
    about 4 minutes. The approved story then generated a 36.1 MB reference, and the check was clean with every screen
    identical.

Automatic target scrolling (2026-12-07; **complete, visually accepted by the user 2026-12-07**):
- One shared visibility and reach model (`factory/capture/reach.js`) for the player, the Studio and evidence
  extraction. It follows CSS containing blocks, so a positioned dropdown is no longer reported as hidden by a clipped
  toolbar.
- On step entry the player scrolls the main target, then the click targets, into view: innermost scrollable panel
  first, both axes, minimal distance, sticky bars cleared, smooth and then placed. The direction pill is a fallback
  only. Only panels a viewer can scroll are moved (`overflow: hidden` is a mask).
- Studio: step selection and "Show on screen" use the same reveal.
- Evidence extractor version 2: controls reachable by scrolling are listed as `(scroll area)` and can be click
  targets. Existing references keep their evidence until they are extracted again.
- `factory.js check` reports targets still out of view after scrolling. All references and customer demos were rebuilt
  with this runtime (no story, edit or revision changes). Before: 17 reveal issues across 13 demos; after: 0.

Knowledge Engine integration (2026-12-07; pending the user's end-to-end test):
- The independent Informatica Knowledge Engine (official documentation: 57 guides, 9,474 passages, generation 2) is
  installed in `tools/informatica-kb/` and registered as the project MCP server `informatica-docs` (`.mcp.json`; the
  three read-only tools are allowed in `.claude/settings.json`). The Factory consumes the prebuilt index only.
- `factory.js knowledge`: installs a runtime bundle (`uv sync --frozen`, internet only the first time) or applies an
  index update with the engine's own verified, atomic `rag apply-update`. It archives the package from
  `knowledge-updates/` only after `rag verify`, and leaves a rejected package in place. `status` shows the installed
  generation.
- `factory/standards/shared/PRODUCT-DOCS.md`, the product knowledge standard for all AI workflows (revised 2026-12-07):
  - screens are the source of truth for what is shown;
  - the local documentation is preferred for official product facts;
  - web research is fully available for product and customer intelligence, combined with the other sources and
    reasoning;
  - authoritative, version-appropriate sources; no unsupported claims;
  - look things up by judgement, never per step or chapter;
  - findings retained in `product-docs.md`;
  - no citations in narration.
  AUTHORING, REFINING, CUSTOMER-DEMO, NARRATION, the four skills, CLAUDE.md and both guides are updated.
- Validation:
  - `rag verify` passes;
  - a CLI search answers in about 0.9 s including the model load;
  - the MCP protocol (initialize, tools/list, search_docs, read_chunk) answers in 0.44 s;
  - a headless Claude Code session retrieved passages both directly and from a general-purpose subagent;
  - a broken install attempt (missing `tools/`) left the package in place.
  No engine pipeline code changed; existing demos and references are untouched.

Cross-reference composition (2026-12-05, pending the user's review; no composed customer demo generated yet):
- A customer demo may combine several references: request `"references": [ … ]` (story order) plus `"composition_approved": true`, written only after the user approved a composition plan (CUSTOMER-DEMO.md 3a). One reference stays the normal case; `"reference"` works unchanged.
- `customize.js`: pack pins every reference (`pin.json` becomes a list) and writes one pack with a Composition section, per-reference knowledge with capability depth, and screens numbered across all references. Build enforces one sequential segment per reference, every reference used, a new MODAL bridge at each product switch, and no beacon across references. It rejects references that share screens or steps (same recording). It copies all screens of every reference (full Studio flexibility), merges the captures manifest, records `generated.references`, and reports per-reference coverage.
- Library: capability depth (steps in the current storyline) and "Same recording as" for alternative versions of one journey.
- Unchanged: player, Studio, refinement, references and existing customer demos. Single-reference build of a DEWA copy: 24 of 25 files byte-identical, and `evidence.json` differs only in its `created_at` timestamp.
- Not implemented: interleaving references (several segments per reference).
- Review fix (Al Rajhi end-to-end demo, 80 → 78 steps): orphaned lead-ins of excluded beats, rewritten narration that lost what distinguished two steps on one element, and persona openings repeating reference transitions. CUSTOMER-DEMO.md rule 8 now covers this, and the build warns on (a) a kept step whose recorded click led into an omitted step and (b) consecutive steps on the same element.

Highlight and tooltip placement fix (2026-12-05, after the Al Rajhi C360 review; pending the user's visual check):
- Player (`build-demo.js`): the highlight, beacon highlight and tooltip placement use only the part of the target that is really visible, excluding product UI painted over it (sticky tab bars, headers). A step scrolls its target's panel so the target's top shows when that panel can scroll. Tooltips stay inside the stage and the browser window; long narration scrolls inside the tooltip. One extra placement 400 ms after a step opens catches late layout changes. All demos adopt it at their next rebuild.
- Personalization: the empty image state is used only where it does not move content under sticky or fixed product UI (`discover.js layoutGuard`); otherwise the picture is cleared in place. The root cause in the Al Rajhi C360 demo was a removed logo container that shortened the record header under a sticky tab bar whose position was frozen in the capture.
- Check: `/tmp/m08/ui.js <demo> [WxH]` (FOCUS=1 for focus zoom) lists, per tooltip step, a tooltip outside the window, a highlight covered by product UI, and a hidden target top. Al Rajhi C360: 14–18 issues before the fix, 0 after (1512×860; 1280×720 with focus zoom).

Optional supporting context (2026-12-05, after the C360 experiment; pending the user's review):
- Supporting documents (demo script, readiness guide, product docs: PDF, Word, RTF, HTML, text, Markdown) go in a `context/` folder next to the HAR files. `factory.js inbox` reports them; the import keeps them with the original (`recordings/<id>/original/<rec>/context/`).
- `factory.js reference <id>` runs `factory/evidence/docs.js` after the evidence step: text is extracted locally once (pdftotext → PyMuPDF → textutil) into `<intel>/context/` (`*.txt`, `index.json` with sha256, so unchanged documents are not re-read; `context.md` for the AI). No documents → nothing happens; `--blind` skips it.
- The AI author follows AUTHORING.md "Supporting context": screens stay the source of truth; documents inform story order, terminology, meaning and value; lasting understanding goes into `knowledge.json`, provenance into `context-notes.md`. REFINING.md uses the same context when present.
- Enrich an existing reference without a new recording: `factory.js context <recording-id> [<folder>]` moves the documents into `recordings/<id>/context/`, extracts them into the reference's intelligence folder, then regenerate (`reference <id>` + AI + `--generate`; with Studio edits ask before `--force`) or refine selected steps.
- No new generation mode. Existing references and demos are unchanged (none has a `context/` folder).
M04.3 summary (accepted): Save writes the demo's edits file `<demo>/edits/<id>.edits.json` (Chromium File System Access: chosen once, later saves silent; other browsers save in the browser and export); `build-studio.js` and `build-demo.js` read that file automatically (`--original` ignores it; each applied revision is archived under `edits/history/`); the Studio's **Build demo** writes the final single-file offline `demo.html` with the same shared assembler as the command line (`factory/runtime/player/assemble.js`, byte-identical output); appearance files (`*.appearance.json`) export/import in the Demo tab and apply at build with `--appearance`. Details and deferred backlog: docs/architecture/DEMO-STUDIO.md.

M06 summary (accepted 2026-12-05): customer demos come from the Reference Library.
- Workflow: discovery with native questions (only what is missing) → public research → reference selection → audience- and style-adaptive story (product capability or persona-based) → scoped personalization of the captured product content → independent customer demo folder `demos/<customer>/<demo>/` (demo.html, studio.html; Studio and AI refinement compatible).
- Instructions: `factory/standards/demos/CUSTOMER-DEMO.md`; deterministic part: `factory/demos/customize.js` (library | pack | build), `factory/content/text.js`.
- Accepted generated references now live in `references/` as the library.
- After review: entered values (search queries, filters, form fields) are inventoried, mapped and checked for consistency with personalized results; e-mail addresses in captures are replaced automatically.
- Details, validation and limitations: docs/architecture/AI-INTELLIGENCE.md.

M05.2 summary (accepted 2026-12-05): the AI refines part of a saved demo, for a reference or a customer demo.
- Workflow: Edit in the Studio → Save → ask Claude Code. `factory/demos/refine.js brief` → AI writes `refinement.json` per `factory/standards/demos/REFINING.md` → `refine.js apply`. The apply step writes the next edits revision, archives the previous one, and rebuilds demo.html and studio.html.
- It changes only what the request covers and works from the latest saved edits file.
- Validated on `review/m05.2/ref-advanced-34step-refine-test`. Details: docs/architecture/AI-INTELLIGENCE.md.

M05.1 summary (accepted 2026-12-05): reference generation works without source titles, narration or chapters.
- Pipeline: `factory/evidence/extract.js` (deterministic, offline evidence) → AI author (`factory/standards/demos/AUTHORING.md`) → `factory/demos/generate.js` (validation and generation). It produces a separate editable reference demo: storyline, chapters, step types, business narration, explanation targets, evidence-backed navigation beacons and reusable knowledge for M06.
- Fixture outputs are in `review/m05.1/`. Accepted after manual review.
- Details, validation and limitations: docs/architecture/AI-INTELLIGENCE.md.
M04.2 summary (accepted): add/rename/delete (keep or with steps)/reorder chapters; add/duplicate/delete/reorder/move steps with menus, keyboard and drag and drop; visual screen picker for new steps and changing a step's screen; safe deletes (go-to actions rewritten, listed first); issue warnings; contextual hints; per-beacon position Top/Bottom/Left/Right/Centre (`beacon_position`, default centre) in canvas, Preview and `demo.html`; edits schema v2 (structure, added steps; v1 migrates).
M04.1 Iteration 1 detail: Build: `node factory/demos/build-studio.js --input references/ref-advanced-34step` → `references/ref-advanced-34step/studio.html` (internal editor, separate from the customer-facing `demo.html`; works for any reference or `demos/...` folder). Layout: top bar (Edit/Preview, change count + save status, Undo/Redo, Save, ⋯ Export/Import/Revert all); left Story panel (collapsible chapters → screen blocks with live thumbnails → steps; chapter rename, start chapter at step, merge into previous); centre canvas (the real capture via the shared player in edit mode: clicks select elements, never run actions or navigate; hover/selection outlines incl. shadow DOM; labelled markers for the tooltip anchor and each interactive element; overlays toggle); right panel tabs Step (title, type Tooltip/Modal/Invisible, rich narration, anchor with Pick/Locate, interactive elements Beacon/Outline/Beacon + outline with click action Next/Previous/Go to step/Finish, Dim and Hide navigation, screen info), Element (selected element → set as anchor / add beacon / add outline; content editing placeholder) and Demo (info, default appearance using the same Appearance form as the player, change summary). Preview runs the presentation player (same player, themes and controls) on the current edits, starting at the selected step; leaving Preview returns to the step reached. Edits: independent patch layer `factory/demos/studio/edits.js` (`demo-edits` v2 since M04.2: demo id + source fingerprint, revision, step overrides keyed by stable step id, chapters keyed by step id, appearance) shared by the Studio and `build-demo.js --edits <file>`; originals and captures never modified; undo/redo; Save = local draft per demo identity (restored on reopen), Export edits = durable JSON; edits for another demo or source version are rejected. Keys: ↑/↓ steps, P preview, Esc cancel/clear, ⌘Z/⇧⌘Z, ⌘S. Not yet: DOM text/value/image editing, tooltip position/size, manual/auto pacing, flow settings, HTML export from the Studio, `/apply-edits` workflow.
M03 summary (accepted): Themes: **keynote** (default; live presentations), **storyline** (guided walkthroughs/training; story panel collapsed, `S`), **gallery** (embedding/self-guided tours), **plain** (M02 shell, URL only). Every `demo.html` embeds all themes; open with `?theme=<name>` (optional `&accent=RRGGBB`, `&tooltip=light`) or switch live from ⋯ → Appearance. Live switching never reloads captures or changes the step: the stage (both capture frames) sits outside the theme shell and is kept over the shell's `#stage-slot`; theme scripts register through `DemoPlayer.scope` so a switch removes them cleanly. Shared controls (`factory/runtime/player/controls.{js,css}`), toolbar: Restart, Focus zoom, Narration, Full screen, ⋯ (Dimming, Search all steps, Appearance, Keyboard shortcuts). Focus zoom (Z or button) is presenter-toggled: smooth zoom (≈0.5 s, max 2.5×) to the union of the step target and its beacons, about half the stage, room left for narration; steps without a target (modals) zoom 1.5× on the centre; follows the next target on the same screen, resets on a new screen; Esc or Z exits. Manual percentage zoom, wheel/pinch zoom and pan were removed. Chapters: each theme's own chapter/step label (`[data-pc-chapters]`; Keynote dock label) opens a compact anchored list of chapter titles; step search is secondary (`/` or the list's last row). Dimming (D) is a presenter override of per-step `settings.backdrop` spotlight only (modal backdrops stay); step data is unchanged. Beacon: exact 12 px circle with a single ripple, shared by all themes (fixed oval caused by default button padding). Keynote tooltips: dark or light. Shortcuts: → ← Space PageUp/PageDown, R/Home, Z, K, /, N, D, F, ?, Esc (+ S in Storyline). Keyboard works after clicking inside the product and is ignored while typing. Chapters are content, not theme: `references/ref-advanced-34step/chapters.json` (provisional); without a file a chapter starts at every MODAL step. Appearance choices are not saved (presets deferred to M04). English only (Arabic/RTL out of scope); autoplay and auto-zoom deferred.
M02 summary: M02 player (`factory/demos/build-demo.js`, V4-aligned runtime): live `data-capture-id` targeting with Shadow DOM search and bounding-box fallback; overlay repositioned on scroll/resize; target/beacon clicks run configured actions; dimming only per `settings.backdrop`; measured tooltip placement; native hover/cursor/scroll preserved; links neutralized at load (`href` moved to `data-capture-href`, computed cursor kept) so no original URL shows in the status bar and no navigation, form submit or auxclick reaches the product. Note: this machine's managed Google Chrome blocks DevTools remote debugging by policy, so automated pages close after a few seconds (earlier misattributed to step 27). Automation uses Playwright's bundled Chromium instead; normal manual use of Chrome is unaffected.
Earlier detail: M01 delivered: five engine bugs fixed (RC1–RC5), CSS mojibake fix, symbol-level cross-sprite matching, auto-enrichment. Advanced fixture: 162 assets, 25 captures, 1385/1406 SVG icons (98.5%). 15-step fixture: 78 assets, 12 captures, 396/428 SVG icons (92.5%). Genuinely unrecoverable: `edit`/`status/info` symbols, icon font files (browser-cached, absent from HAR). M02: `factory/demos/build-demo.js` implemented — double-buffer iframe player, same-capture step reuse, background preload, MODAL/TOOLTIP/INVISIBLE overlays, offline standalone HTML output.

| Milestone | Deliverable / acceptance gate | Status |
|---|---|---|
| M00 | Handover review; verify fixture facts, authorization, architecture and plan; no implementation | **Complete** |
| M01 | Minimal source adapter and normalized capture importer; reproduce a single original graph screen offline with asset diagnostics | **Complete (visually accepted 2026-12-04)** |
| M02 | Multi-capture renderer/player: full-page scaling, correct anchors, natural interactions, seamless forward/back/jump and no external navigation | **Complete (accepted 2026-12-04)** |
| M03 | Fresh UI/UX design exploration and visual approval of presentation shell and editor | **Complete (accepted 2026-12-04)** |
| M04 | Universal studio: steps/elements/settings, selection, content editing, persistence/export; both reference and customer round trip | **Complete (accepted 2026-12-04).** Content editing (EDIT-03), pacing/autoplay and advanced settings deferred (see DEMO-STUDIO.md backlog) |
| M05 | Reference intelligence: capture-only and flow import, full faithful coverage, editable reference, reusable knowledge schema/registry | **Complete** (M05.1 reference intelligence & generation; M05.2 AI refinement & validation; accepted 2026-12-05) |
| M06 | Customer intelligence: discovery, verified research, selection, coherent synthetic personalization and audience adaptation, independent export | **Complete** (accepted 2026-12-05) |
| M07 | Factory workflows, clean workspace, multiple products and audience validation; no dependencies on old demos | M07.1 accepted; the rest **absorbed into Phase 4** |
| M08 | Performance & optimization: fast checks, shared rendering and cache, technical check command, smaller AI briefs (English only) | **Complete (accepted 2026-12-06).** Remaining ideas in the M08 backlog below |
| G1 | Interactive guides: production Coach runtime on the shared player, Guide Template family, guide build path (docs/history/GUIDE-ARCHITECTURE-PROPOSAL.md) | **Complete (accepted 2026-12-07).** G2 waits for G1.5 |
| G1.5 | Reusable Guide References and lifecycle folders (`inbox/ recordings/ references/ outputs/` × `demos/ guides/`), `factory/platform/paths.js`, one-time verified migration, housekeeping audit (docs/history/GUIDE-REFERENCES-AND-LAYOUT-PLAN.md, D-G3) | **Complete (accepted 2026-12-07).** Cleanup: about 7.4 GB reclaimed |
| G2 | Guide intelligence: anchor intelligence (`evidence/anchors.js`), signals, brief and validation (`guides/guide.js`), `GUIDING.md`, the Create Business Term Guide Reference regenerated (docs/history/G2-GUIDE-INTELLIGENCE-REPORT.md) | **Complete (accepted 2026-12-07, after visual and functional review).** Refinements: structured learning insights, explicit preselected choices, comfortable scroll positioning. G3 not started; checkpoint docs/history/G3-CHECKPOINT.md |
| C1–C2.3 | Guide composition: request, selection and coverage (C1), composed build (C2), guide intelligence (C2.1), unified production Coach (C2.2), educational intelligence (C2.3) (docs/history/GUIDE-COMPOSITION-PLAN.md) | **Complete (all accepted 2026-12-08)** |
| C3 | Contextualization and personalization (customer and shared business context), business content intelligence, fast context checks | **Complete (accepted 2026-12-09)** (D-G5) |
| F1 | Factory Foundation (docs/history/FOUNDATION-PLAN.md) | **Accepted 2026-12-09**; G3.1c accepted within F1 |
| SI + C4 | Shared Intent & Discovery Intelligence + Guide Output Refinement & Management: **Phase 1 GLC** (docs/history/GLC-PLAN.md) | **Accepted 2026-12-09** |
| G3.1b | Reference independence (Guide References rebuild without their recording) | **Superseded by F1** for guides; demo references: Phase 3 |
| G3.1c | Automatic generation plan, decisions, safe refine, library metadata | **Implemented and accepted within F1** (2026-12-09); fresh-recording lifecycle verification pending (GLC acceptance test) |
| G4 | Guide Studio | **Deferred indefinitely** (decision D-S1) |

M01/M02 can use a minimal neutral harness; do not lock final UI/UX before M03. Scope each milestone narrowly and use one prompt at a time. Do not start implementing several milestones simultaneously. Technical reports must specify exact test inputs, results, unsupported cases and visual acceptance status; update docs after each approved change.

## Strategic direction and workstreams (2026-12-08, decision D-S1; record — remaining scope now in the active roadmap above)
All current recordings, references, demos and guides are **development test assets**, not the production reference
library. The priority is a reliable, intelligent, efficient and portable **Factory Engine** that installs cleanly without
any recordings, references or outputs. The production library is built later, across several Informatica products, once
the Engine is stable. Improve reusable intelligence rather than correcting individual outputs; prefer natural-language
refinement to manual Studio editing. Guide Studio (G4) is deferred indefinitely; the existing Demo Studio is kept but not
prioritized. No workstream starts without the user's go-ahead.

### W1 Development & Validation Efficiency (complete: Round 1 and Round 2 accepted 2026-12-08; open optimizations → Phase 2 and continuous)
- **Round 1 (E1 + E2, accepted 2026-12-08):** telemetry (`factory.js metrics`), validation tiers, settle signals
  (timeouts fail), one parallel browser suite in `factory.js check` (Coach checks in `factory/runtime/themes/coach/check.js`),
  data-level raw-bold check in the guide build, development standards (PRINCIPLES 8). Measurements:
  docs/history/VALIDATION-BASELINE.md "W1 Round 1 results".
- **E3 (accepted 2026-12-08):** content-addressed memo with the engine fingerprint (`factory/platform/memo.js`), trusted
  validation stamps (guide build, refinement, composed build), evidence/signals/screen memo, incremental browser
  `check` (`--force`), `npm test`. Instead of a separate `check --auto`, unchanged targets are simply reused.
- **E4 (accepted 2026-12-08):** `factory-author` agent, `factory.js evidence --visits/--find`, `guide refine --steps`
  brief, refinement reading list in GUIDING.md, automatic subagent usage (SubagentStop hook). Token savings: measured on
  the next real authoring task. Measurements: docs/history/VALIDATION-BASELINE.md "W1 Round 2 results".
- **Token measurement done in C3** (docs/history/VALIDATION-BASELINE.md "C3 measurements"): a three-task context cost one
  author with an 81–99k peak context; no reference was re-authored.
- **Deferred (limitations and optimization opportunities; each needs the user's decision):**
  - **Cache storage:** `.cache/` (render cache, memo) grows; old entries stay after a code change until `tidy
    --clear-cache` (6.2 GB measured, mostly render results). Possible: age- or size-based pruning.
  - **Demo Reference caching:** trusted stamps cover the guide path and the browser check; `reference --generate` and
    customer builds are not stamped (customer builds keep their M08 caching).
  - **Main-session token tracking:** only subagent usage is recorded; the main session's tokens are visible in Claude
    Code's `/usage` and `/context` only.
  - Cold runs after any Factory code change are as slow as before (the engine fingerprint invalidates everything by
    design); a per-component fingerprint could keep unrelated results valid.
  - Compose pack timing not measured after Round 2.
- **Backlog (R9, not scheduled; each needs the user's decision):** deterministic prefill of the mechanical guide.json
  fields; shared product knowledge across references of a recording or product; parallel cold rendering.
- **Objective:** shorter, cheaper development iterations with the same confidence at milestone acceptance.
- **Rationale:** in C2.3 about 10 of the 12 minutes of each validation round re-ran template regression on content-only
  changes, and AI regeneration cost about 100–140k tokens per reference. Baseline: docs/history/VALIDATION-BASELINE.md (actual
  measurements, estimates and unavailable metrics kept apart, with the recommendations).
- **Scope:** tiered validation by change scope (content / template-runtime / milestone); targeted and incremental testing;
  one combined browser pass (functional + semantic panel; today scratchpad scripts, to become a documented project tool);
  evidence and render cache reuse (skip unchanged screens in `check.js`); safe reuse of validated reference stamps (the
  composed build re-validates pinned references in full); parallel execution where independent; targeted AI briefs and
  context optimization; time and token monitoring per run.
- **Dependencies:** none; touches build-guide, build-composed, check.js and the test scripts.
- **Known limitations:** no timing or token telemetry exists yet; session totals were unavailable in the baseline.

### W2 Remaining Guide milestones (SI + C4 → Phase 1 GLC; the deferred observations below stay a backlog)
- **C3 efficiency (approved 2026-12-09):** (1) the fast context tier (`--check --fast`; a full check runs it first)
  and (2) per-screen learner cache keys are **implemented**; the process lesson (no Factory code change while authoring
  agents run) is adopted. **Backlog:** profile and memoize the learner validation per screen (a cold check is still
  about 2 minutes); small, check-driven revisions in the main session instead of a fresh agent.
- **C3** accepted 2026-12-09. Known limitations: a context-only change re-validates each affected task
  (a one-value change about 10 seconds; a cold check about 2 minutes); text inside canvas and data images are not personalized; option values of recorded
  lists stay native (only business options such as a related asset name change); the Domain and Policy tasks come from
  different recordings, so the shared domain name never appears in the policy task; the asset-id binds need recordings
  with a world (the walkthrough references bind by value). Next: **Shared Intent & Discovery Intelligence** (scope to be
  assessed and approved), then **C4** Guide Output Refinement & Management;
  **G3.1b** reference independence (pending); **G4** Guide Studio (deferred).
- **Deferred C2.3 observations (not blockers):**
  - *Screen state fidelity:* in the Domain guide the alias values appear only after the stakeholder assignment, not right
    after the alias-entry action. Same family as the Subdomain Name issue (2026-12-09): a typed value has no click, so
    the next snapshot already shows the stakeholder dialog and no captured screen shows the aliases before it. The
    settled-state rule and the stale-state check (SOLUTION-GUIDE 5.9, GUIDING.md 1.3) fix the variant where such a screen
    exists; this variant can only be fixed by re-recording (click on neutral space after typing). Not investigated further
    by the user's decision; the Domain reference is unchanged.
  - *Scope-aware educational writing:* don't overstate outcomes ("Your governance foundation is in place" after a few
    governance tasks). Needs a standard and possibly a check.
  - *Validation gaps* from the C2.3 reports: table-column controls are matched against the row's first cell; controls with
    a dynamic label (calendar month heading) have no pattern; native options and roles in summaries are flagged as sample
    content while plain words ("data standard") are not caught; the prerequisite check matches keywords; refinements
    cannot persist Knowledge Engine findings to `product-docs.md`; the product-name rule and check disagree for chapters
    whose object is the product; completion-title case is unspecified; restated titles are not listed when a reference
    already uses the role-based name; the private-data check does not scan `example`; the learning-content word target
    does not scale for short tasks; no rule for documentation that conflicts with the observed state (Draft vs Published);
    neighbouring groups may repeat context.
  - *Technical limitations:* hero preview hidden at ≤ 960 px; the hero cursor only when the next target is on the shown
    screen; `cdgc-create-business-term` has an isolated legacy pin (source changed); other references keep pre-C2.3
    content until regenerated; `outputs/guides/general/glossary-domain-and-policy` needs a re-pin approval to rebuild.

### W3 Factory Architecture & Capability Catalog (→ Phase 2)
- **Objective:** a coherent, documented Engine before the production library.
- **Scope:** an actual As-Is architecture inventory first, then a To-Be proposal; a catalog of every intelligence and
  technical capability (purpose, responsibilities, inputs, outputs, dependencies, consumers, implementation files,
  status, validation criteria); a clean intelligence folder structure; consolidate genuinely reusable capabilities
  without unnecessary abstraction; share technical mechanisms (rendering, evidence, anchors, reach, packing), not
  path-specific decision logic; keep the Presales Demo and Interactive Guide business intelligence independent.
- **Dependencies:** informs W4–W6; no refactoring before the inventory is reviewed.

### W4 Presales Demo Lifecycle Reassessment (→ Phase 3)
- **Objective:** high-quality generated Demo References without manual Studio editing.
- **Scope:** a clean reset of the old demo test recordings, references, customer outputs, catalog entries, fingerprints
  and related state, protecting the Engine, the Knowledge Engine, shared dependencies and Guide assets. **No deletion
  before a dependency and cleanup audit is reviewed.** Three fresh test recordings prepared by the user are ingested as
  new recordings. Assess which Guide lessons apply to demos (evidence interpretation, anchor intelligence, comfortable
  scrolling, instruction versus example, summaries); improve demo reference intelligence, storytelling, semantic
  targeting, grouping, composition, content, workflow, template and UX.
- **Candidate from C3 (user's note, 2026-12-08):** apply the business content standard (factory/standards/shared/BUSINESS-CONTENT.md,
  `business-content.js`) to customer demo personalization and reference baseline maps, so demo content is generated from
  asset type and field semantics rather than adapted from recorded samples. Needs its own evaluation (demo behaviour).
- **Dependencies:** W3 inventory recommended first; the user's recordings.

### W5 Knowledge Engine (concept retention done in F1; traceability → Phase 2; demo-path verification → Phase 3)
- Keep the knowledge-first, not knowledge-only approach (factory/standards/shared/PRODUCT-DOCS.md).
- **Observed utilization (C2.3):** every guide regeneration subagent queried the Knowledge Engine and recorded chunk
  references in step `refs`; findings made during a refinement could not be persisted to `product-docs.md` (work-copy
  scope). Utilization in the Presales Demo path is not verified.
- **Future:** retrieval traceability, source validation, knowledge reuse across references, retrieval performance and
  persistence of refinement findings; verify the demo path during W4.

### W6 Storage, Reference Independence & Portability (guides done in F1; demos → Phase 3; clean installation and portability → Phase 4; bundles outside the roadmap)
- **F1 Factory Foundation (accepted 2026-12-09; docs/history/FOUNDATION-PLAN.md):** packed screen store,
  Guide References independent of their recordings, guide recording archive and restore, compacted archives, shared
  cache manager with budgets; business worlds and product concepts. Remaining here: Demo Reference independence and
  archiving of demo recordings (W4 scope), bundles and packaging (deferred by the user), clean-installation test.
- A measured storage and duplication audit (2026-12-08: `archive/` 4.3 GB, `.cache/guide-screens` 33.5 GB derived).
- Keep compressed original sources; archive processed recordings after reference approval where safe; make approved Demo
  and Guide References independently usable without raw recordings (G3.1b); assess compressed reference bundles, shared
  asset storage and lightweight catalog search.
- Separate Engine, Knowledge, Recordings, References, Outputs and Archives; support a clean installation, selected
  reference bundles and full authoring workspace migration.
- Compact standalone HTML outputs, ideally about 20 MB where practical (today 14–17 MB for the C2.3 guides).
- Validate portability and clean installation before the production reference library.

### Preserved backlog
Advanced learning paths, interactive knowledge assessment, Demo-to-Guide integration, shared customer context, branding
and multi-product testing (below and in the M08 backlog), plus M07.2.

## Enhancement backlog: Interactive Product Guides (approved future enhancements, not scheduled)
These enhancements were approved by the user on 2026-12-07 as **requirements only**. None is implemented, and none is part of the current G1–G5 scope (docs/history/GUIDE-ARCHITECTURE-PROPOSAL.md). Each needs its own design and approval before any work starts.

1. **Presales Deep Dive (Demo-to-Guide)**, *a strategic future architectural consideration*:
   - optional generation of customer-contextualized guides alongside customer demos;
   - dynamic, contextual guide shortcuts based on the current demo screen;
   - a browsable product guide library;
   - a seamless return to the exact demo state.

   Architecture note: G1–G5 should not close this path off. Guides and demos already share one player, one recording library and stable screen and step identifiers. A later design would add a screen-to-guide index and a state handover between the demo and the guide.
2. **Intelligent Learning Paths:** AI-generated learning tracks that organize the available interactive guides by product, role, learning objective, logical sequence and prerequisites.
3. **Interactive Knowledge Assessment:** optional AI-generated end-of-guide quizzes, scenario-based questions, visual challenges, explanatory feedback, and links back to the relevant learning steps.
4. **Shared customer context** (requirement recorded 2026-12-07, documentation only): Customer Guide Generation, Presales Deep Dive and multi-reference composition share **one customer context** (asset identities, terminology, synthetic data and relationships) across all personalized Demo and Guide References, whatever their baseline contexts. Baseline references stay preserved. The only measure taken now: content-map entries may carry an optional stable `asset` identity (factory/standards/shared/SAMPLE-CONTENT.md), so today's format stays compatible. No composition is implemented.

### Carried over to G5 (known limitations accepted with G2; record — resolved since: the browser walk is `factory.js check`, step ranges come from task discovery; G5 itself is absorbed by F1 and GLC)
- the browser walk with real clicks (session test script) becomes a `factory.js` guide check.
- the "select the steward" label warning (a check box without a label).
- long grouped action lists scroll inside the fixed action area.
- option choices cannot be verified offline against fields the product would show for them.
- a Guide Reference's step range is written into `source.json` by hand (task discovery is G3).

## Reusable improvements for future Demo Factory evaluation (not scheduled)
Built and accepted for guides in G2, generic by design, **not used by demos**. Adopting either one in demos changes demo behaviour, so it needs its own evaluation and approval.
1. **Anchor Intelligence** (`factory/evidence/anchors.js`): finds the control a recorded element really belongs to (the list item rather than its inner text, the visible check box rather than its hidden input), its field row, the open list and its options, the enclosing components, the selected elements and the titled sections. Candidate uses: beacon and highlight targets in reference authoring, refinement `--targets`, and checks for customer content choices.
2. **Comfortable Scroll Positioning** (`factory/capture/reach.js`, opt-in `reveal(el, touched, m, { comfort: true })`): a step's region is centred in a comfort zone of each scroll container (nested containers and sticky bars included). There is no scrolling when the region is already comfortable. The player keeps its least-distance default until this is evaluated.

## Acceptance tests by milestone
- M01: parse advanced ZIP (confirms 25 unique preview snapshots, 32 capture records, 34 steps) and `first poc demo file.har` (12 unique nodekeys, 13 capture records, 15 steps). Note: single-screen Relationships HAR (`app.navattic.com.har`) is absent; use one screen from 15-step fixture as single-screen test. Verify real DOM, SVG geometry, shadow DOM, icon font encoding, exact asset resolution, report unresolved assets. Render offline with no vendor runtime. No previous output dependencies.
- M02: reproduce accepted V4 behavior on 25 captures/34 steps. Open `references/ref-advanced-34step/demo.html` and `references/ref-poc-15step/demo.html` in browser. Test: rendered screens match M01 previews, no white flash on transitions, same-capture steps don't reload (verify via fast forward/back through consecutive same-screen steps), forward/back/keyboard nav, MODAL steps show centered dialog, TOOLTIP steps show narration near target element, INVISIBLE steps show beacons only, step counter and progress bar update, rapid navigation does not break state. User visual acceptance required.
- M03/M04: new designs approved, editor layers on right, accurate picking, multiple elements/dim, settings, add/reorder/remove, manual/auto/back, direct HTML export and editable JSON, reopen fresh browser, no cross-demo leak.
- M05: new authorized capture-only journey and existing flow journey; no fabricated steps, coverage ledger, edit reference and preserve original; no reliance on POC files or old outputs for schema.
- M06: at least two independent customer variants on same reference, executive/business/technical/unknown behavior as applicable; coherent synthetic content including graph and form labels; verify no stale reference edits or shared pack leakage; duration/focus appropriate.
- M07: isolated clean-slate copy containing only shared code/docs/assets and new authorized sources; generate through natural language, verify folder routing, source retention, reproducible edits, test Marketplace/CDGC/MDM plus additional product when available. Preserve existing outputs and backup outside active workspace.

## Reporting format
Implementation report: scope, what/how, modified files, reusable workflow/usage, exact tests/results, observed visual status, limitations and pending items, updated checkpoint. If technical approach changes, explain tradeoff and seek approval first. No promise of production readiness from a POC. No need for CI infrastructure until justified.
