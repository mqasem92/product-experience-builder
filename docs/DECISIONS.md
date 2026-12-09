# Agreed decisions log

Records explicit product and technical decisions made during development. Each entry notes what was decided, the reason, and what it rules out going forward.

---

## Roadmap reconciliation — 2026-12-09

### D-R1: Revised overall roadmap and the guide lifecycle cycle
**Decision:** after F1 (quality accepted 2026-12-09) the roadmap is consolidated into: F1 (closure), Phase 1 Interactive
Guide Lifecycle Completion (GLC: Shared Intent & Discovery + Guide Output Refinement & Management in one cycle, then a
separate user-led end-to-end acceptance test), Phase 2 Architecture & Capability Catalog and Engine Consolidation, Phase 3
Presales Demo Lifecycle Reassessment, Phase 4 Multi-product & Production Readiness, Phase 5 Production Reference Library
(docs/ROADMAP.md "Active roadmap"). G3.1c is recorded as implemented and accepted within F1.
**Why:** W1, C3 and F1 delivered much of the older workstreams; the historical structure duplicated scope.
**Rules out:** packaging, distribution, MCP platform architecture, browser-extension integration and web applications in
the active roadmap; redesigning ingestion, task discovery, reference generation, worlds or concepts inside GLC; marking
GLC accepted before the user-led test and visual review.

### D-R3: GLC accepted; scenario continuity across separately recorded tasks
**Decision:** F1 and Phase 1 GLC, including its closure cycle, are accepted (user, 2026-12-09, after the end-to-end test
and the visual review of the final Saudi Ministry of Sport guide r003). A composed guide establishes one business
scenario across tasks that naturally build on each other, even when they were recorded separately, through the existing
bindings: an entity plan (`parent`, `relates`) and task-scoped values (`task_values`) where a global value would
duplicate a name on a task's screens; tasks are joined only when it is safe and otherwise stay independent.
**Why:** recording independence should not by itself cause business isolation; the user reconsidered the earlier limit.
**Rules out:** fabricated product behavior or rebuilt UI to force a link; changing recorded dates or counts; writing
task-scoped values into shared customer worlds. Customer-world keying by asset and world identity, cross-world isolation
and relations in recording worlds stay in Phase 2.

### D-R2: Guide outputs own their refinements
**Decision:** a guide output is refined through its own artifacts (composition, context, task edits tied to the pinned
reference revision), validated in full before it replaces the last validated guide, and recorded as revisions with
rollback; task selection and order are plan changes approved by the user (docs/GLC-PLAN.md).
**Why:** refinement must not change source references or shared customer worlds, and no Studio is developed.
**Rules out:** editing Guide References or customer worlds from an output; silent re-pinning.

---

## M00 decisions — 2026-12-04

### D1: Asset storage format
**Decision:** Binary asset files in `_internal/assets/<sha256>.<ext>` (not base64 in JSON).
**Why:** Inspectable, diff-able, avoids inflating JSON files; assets can be opened directly for debugging.
**Rules out:** Embedding raw asset bytes in the captures manifest or capture JSON files.

### D2: Target browser for renderer
**Decision:** Modern Chrome/Edge (≥ 90) as primary target. Declarative Shadow DOM (`shadowrootmode="open"`) may be used without a programmatic fallback for M01/M02.
**Why:** Demo presentation is on modern enterprise laptops; confirmed Chrome/Edge are standard; declarative shadow DOM is the cleanest approach and V4 proved it works.
**Rules out:** Mandatory Firefox ≤ 122 or Safari ≤ 16.3 compatibility in the renderer for M01/M02. If broader support becomes a requirement, revisit with programmatic `attachShadow()` fallback.

### D3: Schema approval process
**Decision:** Draft a minimal concrete JSON Schema before writing importer code; get explicit approval before implementation. Schemas reside in `factory/schema/`. Any schema change that affects the canonical format requires approval before the importer is updated.
**Why:** Prevents schema churn across milestones; ensures importer/renderer/editor share one validated contract.
**Rules out:** Implicitly evolving the schema through implementation without review.

### D4: HAR sanitization boundary
**Decision:** Retain from HAR: snapshot JSON (`c.navattic.com/api/nk_*`), captures inventory, `projectFlowsWithDocuments` flow/steps, `themeOrDefault` — with user/account fields removed from JSON responses. Retain static assets (`nv_static/*`, `image-resize`). Discard entirely: `auth/session`, all `app.navattic.com/api/auth/*`, app JS bundles, ingest/analytics, workspace/CRM properties, scheduler fields in steps (Calendly, HubSpot, Marketo, Pardot, `enhancedForm*`, `videoAvatar`, `voiceover`, `transcript`).
**Why:** These discarded fields carry no capture or flow data. Scheduler/CRM fields are vendor-specific live-service integrations irrelevant to our offline demo. Retaining them would be noise and a potential data hygiene risk.
**Rules out:** Mapping scheduler/CRM step fields to our canonical model; re-using vendor auth responses in any form.

---

## Verified fixture facts — 2026-12-04

| File | Contents | Verified |
|---|---|---|
| `fixtures/first poc demo file.har` | 12 unique nodekeys, 13 captures, 15 steps, 1920×945 | ✓ |
| `fixtures/adnaced poc demo har file.zip` | `_preview_app.navattic.com.har` (113,402,468 B) + `_editor_app.navattic.com.har` (39,629,119 B) | ✓ |
| `fixtures/app.navattic.com.har` | Single Relationships capture (earliest POC) | **absent** — not a blocker for M01 |

HAR data model confirmed: snapshot responses at `c.navattic.com/api/nk_*`, flow/captures via `app.navattic.com/api` GraphQL, selector fields (`nv_id`, `cssSelector`, `dimensions`), beacon actions, `multilingualTipTapContent`. PII (personal email, user ID) present in auth/session and workspace GraphQL responses; will be stripped by importer.

## Approved M01 schema — 2026-12-04

Four JSON Schema (Draft 7) files in `factory/schema/`:
- `captures-manifest.v1.schema.json` — top-level index of captures + asset registry
- `capture.v1.schema.json` — per-capture normalized snapshot envelope + DOM tree
- `flow.v1.schema.json` — ordered steps, selectors, beacons, settings; PII-stripped
- `import-report.v1.schema.json` — diagnostics, counts, unresolved assets, sanitization totals

Format version identifier: `schema_version: "1"`, `schema_name: "<type>"`.
Old POC format identifier (`infa-capture-studio-v3`) is a different incompatible format; importer/validator must reject it.

## V4 technical approach confirmed as M02 blueprint — 2026-12-04

The V4 prototype established the correct renderer pattern:
- Each capture stored as gzip+base64 HTML string; decoded on demand via `DecompressionStream`
- Rendered as `iframe.srcdoc` with restrictive CSP (`default-src 'none'`, assets as `data:` URIs) and `sandbox="allow-same-origin"`
- Shadow DOM via declarative `shadowrootmode="open"`; elements located by `data-capture-id` traversing shadow roots
- Double-buffering: hidden buffer iframe prepared and swapped atomically; same-capture reuse skips reload
- Font/image readiness awaited (`doc.fonts.ready` + `img.decode()`) before swap

This is the reference implementation pattern; the new renderer must be written cleanly, not copied from V4.

---

## Interactive Guide presentation design — 2026-12-07

### D-S1: Strategic direction: Engine first (2026-12-08)
**Decision:** all existing recordings, references, demos and guides are development test assets. The priority is a
reliable, intelligent, efficient and portable Factory Engine that supports a clean installation without recordings,
references or outputs; the production reference library is built later across several Informatica products. Improve
reusable intelligence over correcting individual outputs; prefer natural-language refinement to Studio editing. Guide
Studio (G4) is deferred indefinitely; the Demo Studio is kept but not prioritized. Workstreams: docs/ROADMAP.md
"Strategic direction and workstreams"; proposed next priority W1 Development & Validation Efficiency.
**Why:** the user's direction at the close of C2.3, after observing the cost of output-by-output correction and of
repeated validation cycles.

### D-G5: Guide business context (C3, approved 2026-12-08; built, awaiting review)
**Decision:** every guide tells one business story through a guide-owned context (`<output>/_internal/context/context.json`,
COMPOSITION.md 7): assets with stable ids map the references' baseline values to context values; the Factory derives an
overlay map for the learner screens and a derived story and learner layer, and re-validates every task on its
personalized screens. References and evidence are never changed. The user's decisions: (1) reuse a coherent existing
world without AI work (one recording world: no context; several: `base` keeps one); (2) consistent identities across
tasks, without claiming unrecorded links; (3) concise scenario framing (task leads and the introduction may name the
organization; summaries stay capability-oriented, never overstated); (4) customer profiles `customers/<slug>/customer.json`
are reused across guides (and shared with demos), refreshed after about 90 days or on request; (5) the legacy Business
Term reference is not repaired: the customer test uses Sign-in, Domain and Policy.
**Why:** coherent, realistic guides without regenerating references, with validation reused from the reference checks.
**Rules out:** editing references or their maps for a customer; calling the customer demo workflow; sharing one world
with demos (deferred: Demo-to-Guide).

### D-G4: Educational intelligence (C2.3, accepted 2026-12-08)
**Decision:** guides teach a product capability, not the recorded scenario. Instructions separate the mandatory action
from the scenario's `example` (GUIDING.md 4a); the build classifies instruction labels from the evidence (`step.ui`)
and the Coach renders data, not wording. Only evidenced learner input counts as entered (field present before, value
changed, visibly rendered after); an example must be the action's own input or choice; incidental screen content is
display content. Summaries (goal, outcome, 2–4 achievements, prerequisites, next steps, opening, transitions,
completion) are concise, capability-oriented and free of sample content (WRITING.md "Summaries"); composed-guide titles
name the collective learning objective. References get warnings, composed text errors.
**Why:** the user's review of three regeneration rounds (C2.3 report and round 2).

### D-G2: Coach template redesign (C2.2, accepted 2026-12-08)
**Decision:** one unified Coach for single-task and composed guides, from the approved design playground (review only,
removed after acceptance; the production template `factory/themes/coach/` is now the reference): full-page opening, task transitions and completion; a narrow learning panel on the left
and the live screen on the right; a header with the current task, the active task's chapters and one compact progress;
a Contents drawer for the whole hierarchy; a "Before you start" dialog; the learning panel of the user's reference
screenshots (title, segmented action progress, one "Do this now" / "Check on the screen" card, "Also in this step", one
Learning Insights flow with tips as a quiet callout); one highlight per instruction (the control), neutral chips for typed
values; accents with computed contrast, Light/Dark/System; focus zoom, hide/show panel, fullscreen, keyboard, restart.
**Supersedes in D-G1:** the layout (panel side and chapter tabs), the viewport controls (no resizable panel, compact panel
or focus mode; hide/show panel instead), the learning panel and the copy-value buttons. The cursor and guidance of D-G1 stay.
**Why:** the user reviewed the playground over several rounds and approved the final design; the learning panel follows
the user's reference screenshots.

### D-G1: Approved guide presentation (design exploration closed)
**Decision:**
- **Layout:** Coach is the guide layout. The captured screen sits beside a dedicated learning panel, with horizontal chapter tabs that adapt automatically: full names, then compact, then horizontal scroll.
- **Guidance:** a continuous Comet-arrow cursor. It holds its position during screen transitions, waits for a resolved and visible target, then glides with a fading trail, presses once, and pulses gently while waiting. Micro tooltips are off by default.
- **Appearance:** Light, Dark or System, with preset or custom accent colours and automatic contrast. This styles the presentation shell only.
- **Viewport:** the panel is resizable, with an optional compact panel, focus mode and focus zoom. The captured aspect ratio is always preserved.
- **Learning panel:** only the instruction title, the instruction with its example values, the learning content, and Back and Next.

The full specification and the reusable findings are in `docs/design-history/COACH-DESIGN-PLAYGROUND.md` (the playground itself was removed in the F1 closure, 2026-12-09); that specification is the design reference.
**Why:** The user reviewed three layout concepts, seven guidance styles and six cursor designs in the playground, and approved this combination.
**Rules out:**
- Storyline or Keynote as the guide layout.
- Floating tooltip boxes as the primary guidance.
- A chapter switcher menu.
- Progress checklists or summary cards in the learning panel.
- Restyling the captured product UI.
This decision sets the design only. The production Guide architecture, step grouping and player integration still need their own assessment and approval.

### D-G2: Guide architecture approved (2026-12-07)
**Decision:**
- Guides are a third deliverable type, built on the shared player. The architecture is in docs/GUIDE-ARCHITECTURE-PROPOSAL.md, with the refinements in its section 0a.
- **Two content layers:**
  - a faithful `story.json`, validated by the unchanged reference generator;
  - a learner layer `guide.json`, validated on its own.
- **Coach** is a dedicated Guide Template (template family "guide"). Guide behaviour runs only through opt-in player extension points, and the runtime improvements are not applied to demo templates without separate approval.
- **Transitional and loading screens** are skipped by default.
- **Recordings:** ~~one shared `recordings/` directory with purpose labels~~ (superseded by D-G3: separate demo and guide recordings). Guides read screens from their recording; nothing is copied.
- **Delivery:** phases G1–G5, each accepted before the next.

**Why:** The user reviewed the proposal and approved it with these refinements.
**Rules out:**
- a separate guide engine;
- screen copies per guide;
- silent rebuilds against a changed source;
- grouping by identical screens alone.

### D-G3: Guide References and lifecycle folders (G1.5, 2026-12-07)
**Decision:**
- **Guide References:** build once, validate once, reuse many times. A Guide Reference (`references/guides/<id>/`) holds the approved workflow, learning steps, educational content, anchors and sample configuration. Its `guide.html` plays directly, so general product guides have no duplicate output. Personalized guides, Presales Deep Dive and Learning Paths will reuse Guide References without repeating evidence analysis or AI authoring.
- **Task catalogs** are discovery material, kept within their source guide recording (`_internal/catalog/`), and are distinct from validated Guide References.
- **Folders by lifecycle:** `inbox/`, `recordings/`, `references/` and `outputs/`, each with `demos/` and `guides/`. Demo and guide recordings differ in purpose and content: there is no shared recordings folder. Customer demos stay organized by customer (`outputs/demos/<customer>/<demo>/`); customer-personalized guides will use `outputs/guides/<customer>/<guide>/`.
- **One layout definition:** `factory/paths.js`. No compatibility layer for the old paths; the one-time migration rewrote the stored paths.
- **Kind on import:** from the inbox subfolder; a recording outside the inbox needs an explicit `--demo` or `--guide`, and the user is asked when it is unclear. Ids are unique across both kinds.
- **Existing deliverables are not rebuilt** for the migration. Informational old paths inside their HTML stay until their next rebuild; nothing reads them.
- `outputs/demo-with-guides/` and `outputs/learning-paths/` are future considerations only.

**Why:** The user approved the assessment (docs/GUIDE-REFERENCES-AND-LAYOUT-PLAN.md) and its decisions.
**Rules out:** a shared recordings folder; copies of general guides in `outputs/`; task catalogs as playable or selectable guides; reading the old layout.
