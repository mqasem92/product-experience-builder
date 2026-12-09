# Requirements and acceptance matrix

Type: reference

Priority: P0 foundation, P1 core authoring/intelligence, P2 later polish. Priorities are proposed sequencing, not a license to omit requirements. Validate each milestone independently.

| ID | Requirement | Priority | Acceptance evidence |
|---|---|---|---|
| CAP-01 | Import authorized HAR with content, ZIP or multiple HARs; recognize snapshot and metadata types, decode base64/UTF-8, retain provenance | P0 | Known fixtures parsed; invalid/truncated/missing bodies reported |
| CAP-02 | Normalize actual DOM, namespaces, shadow DOM, style, assets, text and form state; retain stable element identifiers | P0 | Original graphs, logo, font and controls visually match fixture; editable DOM |
| CAP-03 | Exact asset match first, compatible sprite fallback and reusable verified asset library; report unresolved assets | P0 | No silent blanks/substitute icons; asset coverage report and visual comparison |
| CAP-04 | Source-independent canonical format; no proprietary player runtime in output | P0 | Independent standalone page, no external calls, adapter boundaries |
| CAP-05 | Import captures and available flow; if flow missing infer only grounded sequence/actions, surface ambiguity | P1 | Capture-only test; repeated same URL states kept distinct |
| PLAY-01 | Full-page faithful default, uniform scaling, original viewport preserved, optional fit alternative | P0 | 1920×945 and 1728×929 fixtures, multiple host sizes; no stretch or unexpected reflow |
| PLAY-02 | Reuse same capture; preload next state and seamless swap, keep visible old state until ready | P0 | Forward/back/jump, rapid clicks, same-capture change; no flash or stale race |
| PLAY-03 | Natural safe interaction; suppress source navigation, visible original URLs and submissions | P0 | Scroll nested panels; hover, selection, buttons; no external navigation via click, keyboard, auxiliary click, forms; network blocked |
| PLAY-04 | Guided Next/Back, target clicks, chapters/jump, keyboard, progress, fullscreen, restart, autoplay and safe exploration | P1 | Back remains on selected step, no auto-forward, keyboard not hijacked while editing |
| PLAY-05 | Smart zoom, independent dim, element outline/ripple, multiple anchors and unobtrusive readable narration | P1 | Zoom/dim toggles, multi-hole dim, accurate targets while scrolling/resizing |
| EDIT-01 | Universal visual editor for both demo types, right-hand layers, add/duplicate/delete/reorder steps, switch capture | P1 | User can edit without touching internals; same capture supports multiple steps |
| EDIT-02 | Edit step type, title, narration, anchors, elements, target selection, actions, manual/auto and settings | P1 | Visible target outline; independent settings; multi-element test |
| EDIT-03 | Edit captured text, values and images where supported, scoped changes, undo/reset and preview | P1 | Change selected text without damaging graph/style or other demos; no live mutation of source |
| EDIT-04 | Save/restore; export standalone HTML and editable project/JSON; import/apply with identity/version checking | P1 | Close/reopen/export and fresh-browser round trip; no duplicate application or cross-demo leakage |
| REF-01 | Preserve all captured states and meaningful recorded interactions in order, no silent skip or shortening | P1 | Coverage ledger; unresolved targets remain manual via Next; approved removals recorded |
| REF-02 | Original content by default; reusable semantic knowledge, source fingerprint and approved reference | P1 | Reference generated with no previous output files; edit/refingerprint refresh |
| CUST-01 | Discovery, public research, scenario choice, audience and duration | P1 | Missing inputs asked once; optional site/context; multiple candidate scenarios offered |
| CUST-02 | Coherent contextual synthetic content across screens/graphs/forms/labels and narration | P1 | Banking and telecom variants consistent, original immutable, no misleading internal customer claims |
| CUST-03 | Audience-aware scope and pacing, independent content/edits and export | P1 | Executive/business/technical/unknown examples; rebuild old demo without change to approved content |
| OPS-01 | Simple folder layout, natural language and skills, inventory, asset report, deterministic regeneration | P1 | Fresh workspace end-to-end; clean inbox, deliverable beside source, clear edit path |
| QA-01 | Structural, offline, visual, interaction, import/export and independence checks | P0/P1 | Actual browser tests and user visual acceptance; known gaps reported |
| GUIDE-01 | Interactive Product Guides, equal in importance to Presales Demos: Guide References for one task, composition from several, customer business context, natural-language refinement with rollback | P1 | Guides validated in full before they replace the last validated version; deliverables offline and independent; the user's visual acceptance |
| ECO-01 | Product-agnostic engine: ecosystems, products, official sources and Knowledge Engines as data; engine code names no vendor | P1 | Ecosystem registry and test that engine code names no vendor; onboarding another product needs no engine change (validated in the Multi-product phase) |
| ISO-01 | Tenant isolation: a shared host is no evidence of one organization; sharing only within a user-declared organization scope | P0 | Identity contract; every recording world isolated until a scope is declared; tests |
| FUT-01 | Branding, performance, Demo-to-Guide, Learning Paths, Knowledge Assessment (English only; Arabic/RTL out of scope) | P2 | Separate design and validation; no premature implementation |

## Feature coverage limits
The advanced fixture exercised Tooltip, Modal and Invisible steps, seven beacon entries and two hover tooltips (prior analysis), multiple elements, backdrop, navigation actions and theme. Triggers, zoom/focus, scroll settings and completion fields were observed but not all populated; the player implements some of these in its own way. Their exact vendor semantics are not established. Implement our desired behavior, not a claim of full vendor equivalence. Avoid unsupported action silently mapped to Next; expose it in import report. No arbitrary fixed step count, size cap or duration per step.
