# Interactive Guide: approved presentation design (design reference)

Status: design exploration closed and approved by the user (2026-12-07). This folder is the design reference for the
upcoming Guide architecture assessment. It is a presentation prototype on 9 screens of the V2 POC; it is not the
production player and not a workflow. Open `index.html` (offline). Rebuild: `node review/guide-poc/playground/build.js`
(reads the V2 guide in `review/guide-poc/`, writes only `index.html`; `index.html` itself is self-contained and
keeps working after the V2 folders are removed). The left-edge "Design" tab and the other
layouts and styles stay available for reference; the approved defaults load without any parameter.

## Approved decisions
| Area | Decision |
|---|---|
| Layout | **Coach**: the captured screen on the left, a dedicated learning panel on the right, horizontal chapter tabs in the header (progress ring and step count on the right). |
| Guidance | **Smart cursor, Comet arrow** (chunky accent arrow, white rim). One continuous cursor for the whole guide. Micro tooltips off by default. |
| Cursor motion | Never disappears between steps: it holds its position while the next screen loads or a dialog opens, waits until the new target is resolved and visible (live element, clipped to its scroll containers, scrolled into view), then glides on a slight arc (eased, 420–1000 ms by distance) leaving a short fading trail. On arrival: a press plus a double ripple; then a gentle attention pulse every 2.8 s until the learner acts. It points at the step's own anchor (the clicked element, else the story's anchor) and rests just after the anchor's first line of visible text, past a following small icon (a chip's remove icon, an info icon), so it never covers the words; past the typed value in a field; on the arrow area of an empty list box. No region highlight is drawn with the cursor: the cursor and the panel carry the step. It follows scrolling and resizing at rest. A wrong click replays the approach. Reduced motion: it moves instantly, with no trail, ripple or pulse. |
| Step transitions | A new screen is prepared out of sight (loaded and already scrolled to its target), then fades in over the current one (0.32 s), which stays fully visible underneath: no washed-out dip and no visible jump. On the same screen, the captured page scrolls smoothly (eased, about 0.4–0.7 s) only when the target is not comfortably in view, and only the containers that clip it. The cursor waits during the scroll or fade, then glides. Reduced motion: instant. |
| Chapter navigation | Automatic: full names as tabs when they fit; otherwise compact tabs (only the current chapter keeps its name, the others show a number or a check); if still too wide, the compact tabs scroll horizontally with faded edges and the current chapter centred. No chapter switcher, no user setting. |
| Appearance | Light, Dark, System (follows the OS live). Preset accents (orange default, violet, blue, teal, rose, amber) plus a custom colour. Contrast is automatic: filled controls keep white text whenever the colour allows it (at least 3:1), with the fill darkened just enough for 4.5:1 (orange #e8590c → #c34b0a); only light colours such as amber or yellow use near-black text; accent-coloured text is darkened or lightened until it reaches 4.5:1 on the panel. Shell only: the captured product UI is never restyled. |
| Viewport | 12 px around the screen; the screen keeps its captured aspect ratio (fit, never stretched or cropped). The learning panel can be resized by dragging its edge (300–620 px; double-click resets). Optional **compact panel** (304 px). **Focus mode** hides the panel and shows a one-line strip with the step number, the instruction and its value, and navigation. **Focus zoom** magnifies around the target (about ×1.1–1.6, inside the same frame) and pans with the steps. |
| Controls | Three icon buttons in the panel header, each with a clear hover label: Zoom in / Zoom out (magnifier), Narrower / Wider panel (window with arrows), Hide the panel: focus mode (window with the panel pushed out); in focus mode only Zoom and Show the panel. Keys: ← →, Enter, Z, C, F. |
| Learning panel | Only what helps the learner: the instruction title, the instruction with value chips (typed values can be copied), the learning content (meaning, why it matters, tips, best practices, considerations), Back and Next. No chapter names, step counts or progress (the header has them), no checklists or summary cards, and no filler for empty space. Opening: goal, duration, prerequisites, Start. Completion: what you achieved, next steps, Back and Restart. |

## Reusable findings for the architecture assessment
Facts from building the playground; production decisions are still open.
- **Why the playground felt smoother than the full V2 guide.**
  - Partly the subset: 12 learner steps instead of 34, no loading screens, and one hand-made multi-action step. Several real actions were left out, so a faithful guide will be longer.
  - The rest comes from the runtime, all reusable:
    - the instruction always appears in the same place;
    - one continuous cursor carries attention from target to target;
    - screens are preloaded and crossfade, and consecutive steps on one screen do not reload;
    - targets are resolved live, clipped to their visible part and scrolled into view before guidance appears;
    - clicking the product advances, and a wrong click re-guides;
    - numbering skips transitional screens.
- **Runtime pieces worth taking into the shared player** (as options, not copies):
  - live target geometry with visible-part clipping (the player already has the visibility and reach kit);
  - the cursor controller (hold, wait for the target, arc glide with a trail, press, pulse, reduced motion);
  - automatic tab fitting (full, then compact, then scroll);
  - accent contrast derivation;
  - panel resize, compact and focus modes;
  - focus zoom (the player has focus zoom; the playground's crop-zoom shows the behaviour to keep: centred slightly left of the target so field labels stay visible).
- **Step-grouping groundwork (not implemented).**
  - The multi-action model: one screen with ordered actions, each with its own target, click, instruction and learning text, stepped through one by one, with numbered states (done, current, next).
  - The deterministic signal: consecutive steps on the same captured screen.
  - Candidate rules to assess: same form or dialog, no navigation in between, entries into neighbouring fields.
- **Kept out of the learner panel on purpose:** chapter checklist, next-chapter card, entered-values summary. They repeated what the header and the screen already show.

## Files
- `build.js`: packs the representative V2 screens with the shared capture packer (read-only on the V2 guide).
- `app.js`, `app.css`: the prototype runtime and styles.
- `shots.js`: screenshot helper used for the visual review.
- `index.html`: the generated reference.
