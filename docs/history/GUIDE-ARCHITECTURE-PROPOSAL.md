# Interactive Product Guides: production architecture proposal

Status: **architecture approved by the user on 2026-12-07, with the refinements below** (section 0a).
- G1 (Production Coach Runtime) is complete and accepted (2026-12-07).
- G1.5 (Guide References and lifecycle folders) is complete and accepted (2026-12-07): docs/GUIDE-REFERENCES-AND-LAYOUT-PLAN.md and D-G3. It **supersedes the folder structure of section 5 and decision 10.2** (one shared recordings folder). 
- G2 (Guide Intelligence) is complete and accepted (2026-12-07): docs/G2-GUIDE-INTELLIGENCE-REPORT.md. Limitations carried to G5: docs/project/ROADMAP.md. G3 starts from docs/G3-CHECKPOINT.md. G3's catalogs live in `recordings/guides/<id>/_internal/catalog/` (G1.5), not in a `guides/` folder.
  Deviation from section 2: `check.js --guide` stays planned; the guide checks run in the build (`guides/guide.js`).
- G3–G5 are planned and not available yet.
Basis:
- the current Factory code (as of 2026-12-07);
- the V2 POC (`review/guide-poc/_poc`);
- the approved Coach playground and its `DESIGN.md` (D-G1);
- the task analysis `recordings/guides/cdgc-implementation-walkthrough/_internal/guide-analysis/findings.md`.

The playground and the POC stay untouched until the production integration has been validated.

## 0. Recommendation in one paragraph
A guide is a **third deliverable type** next to Reference demos and Customer demos. It is not a second product.
- **Same pipeline:** recording → evidence → AI meaning → deterministic validation → flow → the one shared player and the one Studio.
- **Two layers of content:**
  - the *faithful layer*: `story.json`, validated by the unchanged `generate.js` rules (every recorded visit, in order, nothing invented);
  - the *learner layer*: `guide.json`, a sidecar that groups, classifies, targets and teaches.

  The POC already proved this split works.
- **Coach** becomes a player template of a separate *guide* family.
- **The playground runtime moves into one optional player module:** cursor, crossfade, live targets, tab fitting and panel modes. It stays off for demos.
- **Guides read their screens from the recording:** nothing is copied, and only the task's screens are packed into the offline file.
- **A task catalog per recording** makes tasks reusable across guides.

## 0a. Approved refinements (binding, 2026-12-07)
- **Transitions:** purely transitional and loading screens are **skipped by default**. Every meaningful interaction and recorded dependency is preserved (2.3).
- **Recordings:** ~~one shared `recordings/` directory with purpose labels (5)~~. Superseded by D-G3: `recordings/demos/` and `recordings/guides/`.
- **Coach** is a dedicated Guide Template. Guide behaviour is isolated from the demo templates (3).
- **Demo templates:** the new runtime improvements are **not** applied to them without separate approval (3).
- **Grouping by learning objective (2.2):**
  - A learner step is defined by a shared learning objective, not by identical screens or screen families.
  - It may span several related recorded states, dialogs and navigation actions, always in their recorded order.
- **Task discovery (2.1):** the compact outline first. Detailed evidence is read selectively, only where boundaries, actions or completion states are uncertain.
- **Dependency protection and caching (2.9):**
  - recordings referenced by guides are protected;
  - catalogs and knowledge are cached by revision;
  - nothing is silently rebuilt against an incompatible source revision.
- **Configuration refinement (2.6):** dependent fields, available options and recorded behaviour are validated, not only text replacement.
- **Learner-layer coverage (2.5a):** validated independently of `story.json`. Every essential action is preserved, and every omitted incidental action is justified.
- **Studio (4):** a sample value change that needs a rebuild is acceptable for now.

## 1. Shared intelligence: reused, extended, new
| | Component | Use for guides |
|---|---|---|
| **Reused as is** | `import-har.js`, Capture Assistant, `inbox`, `status`, `tidy` | Import is identical. A recording is a recording. |
| | `evidence/docs.js`, Knowledge Engine, `PRODUCT-DOCS.md` | Same source rules. Findings are kept in `product-docs.md` (per catalog, reused by every guide of that recording). |
| | `NARRATION.md` (no invention, claims, private data) | Binding for guides. Only the *voice* section is replaced by the guide voice (instruction first, second person, the value to enter). |
| | `generate.js` validation | Unchanged. It validates the guide's `story.json` for the selected task range (visits in order, targets exist, navigation only to candidates). |
| | `content/text.js` (content map: `personalize`, `entered`) | Value refinement and private-data replacement on the guide's screens, exactly as in customer demos and the POC `sanitize.js`. |
| | `platform/pack.js`, `nesting.js`, `reach.js`, `render.js` | Packing, unnesting, reachability and visibility, offline assets. |
| | `build-demo.js` player, `assemble.js`, focus zoom, double-buffered frames, `edits.js`, `build-studio.js`, `check.js` | One player and one Studio. Extended through options and the template family (below). |
| **Extended** | `extract.js` | Adds a generic **signals** block per visit (URL change, dialog opened or closed, same screen as before, no target, entered value from `text.entered()`) and a compact **outline** (one line per visit) for task discovery. The existing evidence format and fingerprint stay as they are; the signals are additive. |
| | `generate.js` | Two input options only: a **visit range** of a recording (the task) and **screens by reference** (no copy). The rules are unchanged. |
| | `build-demo.js` / `loadThemes` | A `family` field per template (`demo` default, `guide`). Demos embed only demo templates, guides only Coach. Existing demo output stays byte-identical. |
| | `edits.js` (demo-edits v2 → v3) | An optional `guide` section (learner-layer overrides). v2 files keep loading unchanged. |
| | `refine.js` | The brief includes the learner layer, with scopes such as `--steps`, `--missing` and `--values` for guides. |
| | `check.js` | `--guide` checks: every learner target resolves, is visible and is reachable, the cursor rest point is on screen, and values are consistent. |
| **New** | `guides/tasks.js` + `standards/guides/TASKS.md` | Deterministic task signals and catalog validation, plus the AI instructions for task discovery. |
| | `guides/guide.js` + `standards/guides/GUIDING.md` | Validates `guide.json` against the evidence and the story, and writes the learner data into the flow. Adds the AI instructions for guide authoring (educational content, grouping, values, anchors). |
| | `player/guide-runtime.js` | The approved runtime from the playground, as one module loaded only by the guide family. |
| | `themes/coach/` | `shell.html`, `theme.css`, `theme.js`: the approved Coach presentation. |
| | `.claude/skills/product-guide` | Guide workflows, distinct from the demo skills. |

No rule is duplicated. `GUIDING.md` references `NARRATION.md` and `PRODUCT-DOCS.md` instead of restating them, and `guide.js` calls the shared helpers in `evidence/lookup.js` (`itemOn`, `selectorFor`, reach).

## 2. Guide intelligence
### 2.1 Task discovery (deterministic first, AI for meaning)
1. `tasks.js` computes **boundary signals** from the evidence. They are generic, with no product-specific strings:
   - return to a start screen;
   - URL family change, e.g. from a "new" route to an object route;
   - dialog open and close (subtasks);
   - tab changes on the same object (review);
   - first appearance and disappearance of a persistent marker text (for example "unsaved changes"), detected as text that appears on consecutive screens and then vanishes.
2. The AI reads the **outline** of the recording plus these signals first. Where a boundary, an action or a completion state is uncertain, it reads only that part of the detailed evidence: `tasks.js --visits 12-18` prints the evidence of those visits, with no full-evidence dump. It writes `catalog.json`. Per task:
   - id, title, goal and visit range;
   - prerequisites and completion state;
   - the shared subtasks it contains.

   For the CDGC walkthrough these are T1–T6, plus "Assign a stakeholder" and "Select a parent".
3. `tasks.js --apply` validates the catalog:
   - ranges are in bounds and ordered;
   - each task ends on a screen that shows its completion state;
   - subtasks lie inside their tasks;
   - overlaps are only where declared.
4. The catalog is **reusable**: any number of guides select a task, a subtask or a sequence of tasks from it. Discovery runs once per recording.

### 2.2 Faithful steps, learner steps (grouping)
- `story.json` keeps **one step per recorded visit** of the selected range. That keeps the existing guarantee and makes it impossible to lose an action.
- `guide.json` defines the **learner steps**, each a reference to one or more consecutive visits:
  - `action`: one interaction (target, instruction, value, learning);
  - `group`: several ordered actions in one form or dialog, shown as one panel step with numbered actions (done, current, next);
  - `review`: explain a region (no click; Next advances);
  - `transition`: a loading or intermediate state (not numbered, no panel change);
  - `intro`, `done`.
- **Grouping follows a learning objective.** Example: "assign the data steward" means Add Stakeholders → the dialog opens → choose the role → choose the user → OK.
  - A group may span several recorded states, dialogs and navigation actions, kept in their recorded order. Each action keeps its own state and target.
  - Deterministic signals only *propose* candidates and limits: same form or dialog, dialog open to close, consecutive entries, no completion marker in between.
  - The AI decides by objective. The validator requires that a group:
    - is contiguous in the recorded order;
    - lies within one chapter;
    - has one stated objective;
    - has no more than about 6 learner actions.
- **Challenge to the playground:**
  - The playground showed all four grouped actions on the *last* screen state. That screen already displays the values the learner is about to enter.
  - Production should keep **each action on its own recorded state**. Same-layout states crossfade invisibly, so the learner still sees one calm step, and fidelity is kept.

### 2.3 Loading and transition states
- `tasks.js` proposes `transition` for visits that have:
  - no target, or a wait;
  - a near-empty screen or a skeleton;
  - a dialog that is still loading;
  - a screen that differs from the next one only by loading content.

  The AI confirms each one.
- **Runtime:**
  - **Skipped by default** (approved): the cursor holds, the panel keeps the previous instruction, and the next learner screen crossfades in directly.
  - Showing transition screens briefly stays a per-guide option for later; it is not built.
- **No action lost:** if a transition visit carries a recorded click, the validator requires it to be attached to a learner action, or explicitly marked `incidental` with a reason (a focus click, for example).

### 2.4 Missing interactions
- A snapshot is taken per recorded interaction, so a click can be missing. Example: Add Stakeholders in T1 and T2.
- `guide.json` may add an **inferred action**, but only when all of these hold:
  - the target exists and is reachable on the preceding recorded screen;
  - the next screen confirms the effect (the dialog);
  - a reason is given.

  It carries `inferred: true` internally and is never shown to the learner. Inferred actions are listed in the build report for review.

### 2.5a Learner-layer action coverage (independent of story.json)
- `story.json` proves the faithful sequence. The learner layer is checked **on its own**, against the evidence's recorded interactions: every transition with a recorded target, every entered value, and every dialog open and close.
- **Essential** interactions must each map to exactly one learner action, in order: they change state, enter or choose a value, open or confirm a dialog, or navigate.
- An interaction may be omitted only as **incidental**, and only with a reason. Examples: a focus click, a scroll, a duplicate click on the same control.
- A missing interaction that the next state depends on must be added as an inferred action (2.4).
- The report lists the coverage: essential mapped, incidental omitted with reasons, inferred.

### 2.5 Educational content
- `GUIDING.md` is the guide authoring standard. It is built from the POC V2 brief and the approved panel rules (D-G1). Per learner action:
  - **title**;
  - **instruction** with the value (one sentence);
  - optional **learn** content: meaning, why it matters, tip, best practice, consideration.
- The task carries:
  - goal, duration and prerequisites;
  - outcome and next steps;
  - completion state.
- Rules:
  - No filler. No internal labels, citations or page numbers in learner text.
  - The Knowledge Engine first for official facts; web where it adds value.
  - The evidence is the source of truth for screens.
- Validation is deterministic:
  - length limits;
  - a value chip appears in its instruction;
  - no private names;
  - no empty learn blocks;
  - every learner action has an instruction.

### 2.6 Content and configuration refinement (sample values, security level, format type, criticality)
- **One refinement source:** the guide's `content-map.json` (the existing format), plus `guide.json.content_choices` (recorded → chosen → why).
- **Consistency is checked across screens, instructions and results.** For every chosen value:
  - (a) the instruction's value chip equals the chosen value;
  - (b) every later screen in the range shows it, checked through `text.js` on the personalized captures;
  - (c) when the choice is *another option of an open list* (security level, format type, criticality), that option must exist in the list on that recorded screen. The cursor targets it, and the later screens show it through the content map.
- **Fields that `entered()` cannot read** (rich text, chips) are matched by their rendered text on later screens. Any value the build cannot confirm is reported, never ignored.
- **Configuration validation, beyond text replacement:**
  - (d) **Available options:** a chosen option must be one the recorded list actually offers on that screen. A value that is not offered is rejected.
  - (e) **Dependent fields:** declared dependencies must stay consistent. For example, a Format Type determines a meaningful Format Description and example values, and a criticality flag needs a matching security level and description.
    - Dependencies are declared in `content_choices` (`depends_on`).
    - The validator checks that every dependent field was reviewed together with its driver, and shows the same value on all screens.
  - (f) **Recorded behaviour:** a choice must not need a screen state that was never recorded. Examples: an option that would reveal extra fields, or a different dialog.
    - In that case the recorded value is kept, or the choice is rejected with a reason.
    - Changing the value never changes which screens or transitions exist.

### 2.7 Anchors and cursor targets
- Per action:
  - `target`: the click target. Defaults to the recorded anchor; it can be refined to the meaningful control.
  - `anchor`: for review steps, the region to explain.
- The runtime rest point uses the approved logic in `anchorPoint`:
  - after the first visible text line;
  - past small icons;
  - past the typed value;
  - on the caret area of an empty list box.
- The validator requires each target to:
  - exist on that visit's screen;
  - be reachable (reach.js, scroll areas allowed);
  - not be hidden;
  - have a visible box.

  Label-less targets get a warning together with their nearest label.
- `check.js --guide` resolves every target in the real player and reports any target that is outside the frame or covered.

### 2.8 Knowledge Engine, web and reasoning
- The catalog's `product-docs.md` keeps the findings per recording: procedure, permissions, states (Draft, Submit), inheritance. Every guide of that recording reuses it. Authoring adds lookups only for what is new.
- Same rules as references: authoritative and version-appropriate sources, no unsupported claims.

### 2.9 Dependency protection and revision-aware caching
- **Each guide pins its sources** in `_internal/source.json`:
  - the recording id, plus a **screens fingerprint** of its range: the extractor's own fingerprint (recorded sequence and screen file hashes after the maps), cheap to recompute without rendering;
  - the catalog revision;
  - the knowledge revision (the `product-docs.md` hash).
- **On build:**
  - Unchanged fingerprint: the cached evidence is reused, with no extraction.
  - Changed fingerprint: the build **stops** with the difference. Re-validation needs an explicit `--update-source`, which re-extracts and re-validates the story and the learner layer. There is never a silent rebuild against an incompatible revision.
- **Catalogs** carry the recording fingerprint they were made from. A changed recording marks the catalog stale; it is not regenerated automatically.
- **Recordings referenced by guides are protected:** `status` shows which guides use them. Any removal, re-import or move of such a recording is refused and lists the dependent guides.

## 3. Presentation and runtime
- **Coach is a template of the `guide` family** (`themes/coach/`). It is not offered in demo theme switchers, and demo templates are not offered in guides.
- **One player, no separate engine.** `build-demo.js` keeps loading, frames, reveal, focus zoom and packing. Guide builds add `player/guide-runtime.js`, which is the playground's `app.js` ported to the `DemoPlayer` API:
  - the cursor controller (hold, wait, arc glide, trail, press, pulse, reduced motion);
  - live rect union clipped to scroll ancestors;
  - `anchorPoint`;
  - prepare-then-crossfade and smooth same-screen scroll;
  - click-to-advance and wrong-click replay;
  - `fitTabs`, contrast-derived accent, panel resize, compact and focus modes, crop zoom.
- **Needed player hooks.** These are small, additive, and off by default:
  - (a) a "prepare" callback before a new frame is shown;
  - (b) smooth scroll in `revealElements`, as an option;
  - (c) click-to-advance on a given capture id, which already exists for beacons;
  - (d) the panel layout reserving stage space, which the POC currently patches.

  The four POC string patches become real options; none stays a patch.
- **Improvements reusable later by demo templates, without changing their appearance:**
  - visible-part clipping for highlights and tooltips;
  - preload plus crossfade;
  - contrast-safe accent fill for filled buttons. This changes the look, so it is offered as a separate decision, not applied silently.
  - the cursor as an optional guidance style.

  Each one stays off for demos until the user asks for it.
- **Offline packaging:** unchanged. One self-contained `guide.html` with only the task's screens (shared parts packed), no network.

## 4. Studio
The same `studio.html`, with a guide mode whenever the flow carries a learner layer:
- **Learner step list:** groups and transitions are visible; you can group or ungroup consecutive visits, and mark or unmark transitions.
- **Action editor:** title, instruction with value chips, learn content (the small markdown set), and an inferred flag shown as a notice.
- **Target and anchor picking:** on the canvas, the existing beacon picker becomes the cursor target and anchor picker. The live Coach preview shows the cursor rest point.
- **Chapters:** the existing structure editing.
- **Refinements:** a list of content choices (recorded → chosen). A changed value is saved to the content map. Its screen replacement is applied on the next `factory.js rebuild`, because personalization runs in Node. The Studio marks it "applied after rebuild"; the Studio-side preview of value replacement still needs to be assessed.
- **Edits** use demo-edits v3 `guide` overrides: the same Save, Export and inbox install, the same history. Preview and output run the same runtime and the same edits merge, so they stay consistent.

## 5. Library and workflows
### Folder structure
**Superseded (G1.5, D-G3).** The current layout: `recordings/guides/<id>/` (task catalogs in its `_internal/catalog/`),
Guide References in `references/guides/<id>/`, customer guides in `outputs/guides/<customer>/<guide>/`; see
docs/GUIDE-REFERENCES-AND-LAYOUT-PLAN.md. The original proposal, for the record:
```
recordings/<id>/                 all source recordings, one copy each (unchanged layout)
  recording.json                 NEW, optional: purpose = presales | guide | both (shown in status)
references/<id>/                 presales reference demos (unchanged)
demos/<customer>/<demo>/         customer demos (unchanged)
customers/<slug>/                (unchanged)
guides/
  catalogs/<recording-id>/       task catalog of one recording: catalog.json, catalog.md (readable list),
                                 evidence/ (extract output), product-docs.md
  <guide-id>/                    one generated guide
    guide.html  studio.html
    _internal/ source.json       recording id + task id(s) + visit range + catalog fingerprint
               story.json guide.json content-map.json knowledge.json
               flow.json chapters.json  edits/   (no previews: screens are read from the recording)
```
**Challenge:** do not split recordings into two physical folders. A recording used for a presales reference and for guides would be duplicated, or would have to move. One `recordings/` folder with a purpose label keeps one copy and stays clear in `status`. References keep their copied previews as today; there is no migration.

### Commands (proposed; all under `factory.js guide`, so they don't mix with the demo commands)
| Say | Command | Steps |
|---|---|---|
| "Import this recording for guides" | `import "<file>" --id <id> --purpose guide` | Same import. The label is the only difference. |
| "Find the tasks in <recording>" | `guide discover <rec>` → AI (TASKS.md) → `guide discover <rec> --apply` | Builds the catalog and lists the tasks. |
| "Create a guide for <task>" | `guide new <rec> <task…> [--id]` → AI (GUIDING.md) → `guide build <guide>` | Writes a brief limited to the task's evidence, then validates and builds `guide.html` and `studio.html`. |
| "Improve step 4 of the term guide", "use Confidential instead" | `refine <guide> --steps 4 / --values` → `refine <guide> --apply` | Changes only what was asked; edits are preserved. |
| "Rebuild the guide" | `rebuild <guide>` (existing command, kind detected) | No AI. |
| "What guides do we have" | `status` (a new Guides section with the catalog per recording) | |
| "Remove the term guide" | `guide remove <guide>` | Asks first; refuses when Studio edits exist unless confirmed. It never touches recordings or catalogs. |

A new skill, `product-guide`, carries these workflows. `new-recording`, `customer-demo` and `refine-demo` only mention that guides exist.

## 6. Quality and performance
- **Backward compatibility:**
  - Demo builds keep their template set; acceptance needs byte-identical `demo.html` for an existing reference rebuilt into a temp folder.
  - Edits v2 load unchanged.
  - No existing demo or reference needs a rebuild.
  - Recordings and approved demos are only read.
- **Tokens:**
  - Discovery reads the outline (one line per visit), not the full evidence.
  - Authoring reads only the task's range of evidence.
  - Product docs are reused from the catalog.
  - Refinements are scoped.
  - Rebuilds use no AI.
- **Storage:**
  - No preview copies for guides.
  - Catalog evidence is small JSON.
  - The guide HTML contains only its screens.
- **Regeneration:** a new guide from an existing catalog reuses the catalog and product docs. A catalog change does not touch existing guides, because each guide pins the catalog fingerprint.
- **Validation:**
  - *Task completeness*: every visit in range is accounted for; no recorded click is unassigned; inferred actions are justified.
  - *Content consistency*: values match across instructions, screens and results; no private names; length rules.
  - *Target accuracy*: exists, reachable, visible box; `check.js --guide` in the real runtime.
  - *Learner experience*: no step without an instruction; transitions not numbered; the cursor resolves on every learner step; smoke check of transitions.

  Visual acceptance stays with the user.

## 7. Implementation phases (each one accepted before the next)
| Phase | Scope | Acceptance |
|---|---|---|
| **G1 Production runtime** | `themes/coach`, `player/guide-runtime.js`, template families, opt-in player extension points, the guide build path, and the existing POC V2 content migrated as the test guide. The build path reads screens from the recording, applies the maps in memory, and reuses evidence by fingerprint. | The V2 guide in production looks and behaves like the playground (user review). For an existing reference rebuilt to temp, only the inert extension points differ, and demo behaviour is unchanged (step-through comparison, `check.js`). No existing deliverable is rebuilt. |
| **G2 Faithful guide intelligence** | `guide.js` validator, `GUIDING.md`, transitions, grouping across states, inferred actions, value consistency. The full "create a business term" task regenerated faithfully (all ~30 visits). | No recorded action is missing. Transitions don't interrupt. Grouped steps feel like one step. Content reviewed by the user. |
| **G3 Task discovery and catalog** | `tasks.js` (signals and outline derived from the existing evidence: `extract.js` is unchanged, see the G3 report), `TASKS.md`, `guide discover/tasks/new`, `status` section, the catalog in the guide recording's `_internal/catalog/`. | T1–T6 and the two subtasks are found on the CDGC walkthrough. A second guide (e.g. T1) is created from the catalog without rediscovery. |
| **G4 Studio guide mode** | Learner list, action editor, target and anchor picking, grouping, refinements, edits v3. | An edit in the Studio equals the rebuilt output. v2 edits still load. |
| **G5 Quality and documentation** | `check.js --guide`, `refine` for guides, `guide remove`, the `product-guide` skill, SOLUTION-GUIDE, USER-GUIDE, CURRENT-STATE. After acceptance, POC and playground cleanup with your approval. | Docs match the implementation; the cleanup is approved. |

## 8. Risks
- **Size of `build-demo.js` (1,693 lines).** The runtime goes into its own module; the player gets only hooks.
- **Hidden demo regressions.** The guide family and the options are off by default, with a byte-identical rebuild check.
- **Grouping across states.** If two states differ visibly, the crossfade shows it. The fallback is splitting the group, decided per candidate.
- **Inferred actions may be wrong.** They need on-screen evidence plus confirmation by the next screen, and are listed for review.
- **Value consistency in rich-text fields.** Rendered-text matching covers it; anything unconfirmed is reported.
- **Private data in pickers and headers.** The content map is mandatory for guides, and the validator scans the learner text.
- **Long guides can mean large files.** Pack sharing already applies; size is reported at build.
- **Template confusion.** Families are separated in code and in the Studio.

## 9. Limitations (by design)
- A guide is a click-through simulation on recorded states: the learner clicks the highlighted control to advance. Typed values are shown and can be copied, but are not typed.
- Only recorded screens can be used. An action is inferred only when its target is on a recorded screen.
- No branching, quizzes, scoring or LMS export (SCORM/xAPI): deferred.
- Approved future enhancements, documented only and out of the G1–G5 scope: Presales Deep Dive (Demo-to-Guide; strategic), Intelligent Learning Paths, Interactive Knowledge Assessment. See the enhancement backlog in docs/project/ROADMAP.md. The G1–G5 design keeps the stable screen and step identifiers and the shared player that Demo-to-Guide would need.
- No live product access. Guides are offline like every deliverable.

## 10. Decisions
1. Transition screens are skipped by default (approved).
2. ~~One `recordings/` folder with purpose labels (approved).~~ Superseded by D-G3 (separate demo and guide recordings).
3. The runtime improvements stay guide-only. Adopting them in demo templates needs separate approval (approved).
