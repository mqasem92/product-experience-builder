# G2 Guide Intelligence: implementation report (2026-12-07)

Status: **complete and accepted (2026-12-07, after visual and functional review).** G3 is not started (docs/G3-CHECKPOINT.md).
Architecture: GUIDE-ARCHITECTURE-PROPOSAL.md (G2 row, sections 2.2–2.9). Usage: SOLUTION-GUIDE 5.9, USER-GUIDE 11a.

## 1. What was built
| Part | File | Role |
|---|---|---|
| Anchor intelligence | `factory/evidence/anchors.js` (new) | Generic in-page measurement on the shared offline renderer: the meaningful control behind a recorded element, its field row, its open list and options, the enclosing components, the selected elements and the titled sections. Reusable for Demo Intelligence later, but not used by demos today. |
| Guide intelligence | `factory/guides/guide.js` (new) | Source and learner screen stages, pinned evidence, per-visit signals, the authoring brief, the learner-layer validation and the build report. Nothing in it is specific to CDGC. |
| AI standard | `factory/standards/guides/GUIDING.md` (new) | Learner steps by objective, transitions, inferred actions, groups across screen states, targets and regions, the guide voice, learning content, sample content and option choices, KB and web use. |
| Build | `factory/guides/build-guide.js` (refactored) | Uses guide.js. Evidence comes from the source screens (private maps only), so a sample-value change needs no re-extraction and no re-authoring. guide.json schema 2. Writes `_internal/report.md`. |
| Command | `factory.js guide brief <id> [--update-source]` | Pins the evidence and writes `_internal/authoring/brief.md` and `signals.json`. |

These stay **unchanged**: the player, `guide-runtime.js` (cursor, positioning and animation), the Coach template, `generate.js`, `extract.js`, `text.js`, `build-demo.js` and every demo template. The demo code is byte-identical to the pre-G2 snapshot (`archive/2026-12-07/g2-before/code-docs-before.tar.gz`).

## 2. First production test: Create a Business Term (recording steps 42–71, 30 visits)
- G1 was preserved first: `archive/2026-12-07/g2-before/cdgc-create-business-term/`, a verified identical copy that includes the playable `guide.html`.
- The Guide Reference was then regenerated in place:
  - Only `source.json` and `private-map.json` were kept.
  - `guide brief` produced the brief.
  - A fresh AI context authored the guide from GUIDING.md and the brief, without reading G1, the POC or the review folders. It used the Knowledge Engine: DGC Asset Management, Asset Reference, Bulk Import and Asset Discovery, October 2026. The web search tool failed in that session, so no web sources were used.
  - The AI iterated `guide build --check` until it passed.
- Validator gaps the AI reported were fixed in the code, not worked around in the content:
  - option rows in tables;
  - check-box settings;
  - aliases holding several values;
  - the last screen's click that leads out of the task;
  - visible inner text counted as the control's label.
- **Result:** `references/guides/cdgc-create-business-term/guide.html`, with the report in `_internal/report.md`.

## 3. Validation (technical; visual acceptance stays with the user)
- **Build:** passes. 35 faithful steps → 32 learner steps (26 actions, 4 reviews, intro, done). 3 transitions are skipped: page loading after Create, the subdomain list loading (it carries an incidental click on the list area), and the stakeholder dialog loading. 4 chapters, 5 groups.
- **Coverage:** all 27 recorded interactions in the task are mapped to exactly one learner action, or are incidental with a reason. Nine of them use a refined meaningful control instead of the raw recorded element, for example the list item for Business Glossary, the visible check box for Critical Data Element and the role list item. The last screen's Hierarchy click leads out of the task (recording step 72) and is not part of the guide.
- **Entered values:** all 6 detected values appear in their instructions.
- **Inferred actions:** none were needed.
- **Content choices:** 12, all consistent:
  - each value is in its instruction;
  - each option exists in its open list and is the click target;
  - the result screen shows each value;
  - no replaced recorded value remains.
- **One warning:** the select-user instruction names the **Users** list, while its check box has no label.
- **Runtime smoke:** the guide was stepped through with the keyboard and reached all 32 learner steps. The 3 transitions were skipped. There were 0 page errors and 0 network requests.
- **Demo regression:** the demo build code, player and templates are unchanged (byte comparison with the snapshot). Existing deliverables were not rebuilt.

## 4. Before and after (G1 manually authored POC content → G2 generated)
| | G1 (accepted) | G2 (regenerated) |
|---|---|---|
| Faithful steps / learner steps | 37 / 34 | 35 / 32 |
| Actions / reviews / transitions skipped | 27 / 5 / 3 | 26 / 4 / 3 |
| Groups (learning objectives) | 1 ("Complete the term details", 5 mixed field actions) | 5: start the term (3), set the parent subdomain (5, across the picker dialog), set the security level (2), define the value format (3), assign a data steward (5, across the dialog) |
| Click targets | recorded beacons; 4 hand-set overrides | the meaningful control chosen automatically for every action (9 refined from the recorded element), no hand-set override |
| Actions without a recorded click | 2, both without a click (the learner used Next): the Business Term type row (a default selection) and the Critical Data Element check box (its hidden input was not targetable) | 0: Business Term is the default selection, so the Create instruction names it; the check box is now a clickable action on its visible stand-in, covering the recorded click |
| Learning content | 602 words on 21 steps | 498 words on 19 steps |
| Sample values changed | 9 fields (Name → Active Headcount, Format Type → Number, Description, Business Logic, Examples, aliases, user, …) | 4 fields (Description, aliases, Examples, Format Description); Name, Reference ID, Security Level, Business Logic, Format Type, role and Parent kept, each with a reason |
| Validation of the content | targets visible; transitions | plus coverage, entered values, groups, redundancy, option lists, dependencies, result consistency, target precision |

## 5. Known limitations
- (Corrected in §7: the full Business Logic rule is visible on the later screens and is now in the instruction.)
- Option choices are supported only when the recorded screens stay valid for them. The `behavior` reason is required, but whether the product would show other fields cannot be checked offline.
- Entered values are detected in inputs. Rich-text fields (Description, Business Logic) are checked through the content choices and the result text.
- Selections without a recorded click are proposed only when the element was visible and unselected on the previous screen of the same page.
- An uncached check takes about 2 minutes; a cached one takes about 10 s.
- The Guide Reference's step range is still written into `source.json` by hand. Task discovery is G3.
- Open product question from authoring: the term shows **Published** right after Create, so the guide says that with an approval workflow it would start as a draft. Please confirm this for the tenant.

## 6. Rollback
1. Copy `archive/2026-12-07/g2-before/cdgc-create-business-term/` back over the Guide Reference.
2. Restore the code from `code-docs-before.tar.gz`.

The G1 guide then builds with the G1 code. With the G2 code it would need guide.json schema 2.

## 7. Targeted refinements after the user's review (2026-12-07)
Only the affected parts changed. Evidence, story structure, content map, groups and chapters were reused. No new
authoring agent was started and the recording was not re-analysed.
- **Auto-scroll and cursor (root cause):** the guide runtime had its own reveal logic. The Format Description and Critical Data Element regions are layout-only wrappers with no box of their own, so the runtime treated them as already visible and never scrolled. The cursor was then clamped to the bottom edge of the stage, near Format Type.
  - The runtime now uses the shared reach model (`capture/reach.js`, the one the player uses), inlined as `GUIDE_REACH`. It covers nested scroll containers.
  - It reveals the step's region and click target, and a wrapper is represented by its children.
  - It verifies visibility after scrolling, and places the cursor only on the target's visible part. When the target is not visible, the cursor steps away; it is never clamped. The Comet Arrow behaviour is unchanged.
- **Action intelligence:** a generic signal and warning for **preselected choices** (an option shown selected before a confirming Create, Select or OK). GUIDING.md §1.4 asks for an explicit selection. In this guide, the new step "Select Business Term" (visit 2, inferred from the selected row) comes before Create. The only other candidate was the parent row in the picker, which an earlier recorded click had already chosen, so it is excluded.
- **Educational intelligence:**
  - GUIDING.md now asks the guide to teach the product, to explain what the current screen shows, and to structure the content (`### Heading` sections, bullets, bold, at most one Tip). It allows richer content, up to about 100 words per step and 1,000–1,300 per guide.
  - A new build warning fires when learning content names terms that are not visible on the step's screen.
  - Content changes:
    - New context for the New menu.
    - The category explanation now sits on the AI Inventory screen, and the asset-type options on the Business Glossary screen, using the types' own descriptions.
    - Structured insights on 18 steps.
    - Learning content for 5 groups.
    - The full Business Logic rule in its instruction: it is visible on the later screens, which corrects G2 limitation 1.
  - Learning content is now 958 words.
- **Learning panel (Coach):**
  - a stable action area and a Learning insights card that stays in the same place and scrolls on its own;
  - contextual headings;
  - group context kept across sub-actions, and only changed content is replaced;
  - compact panel, focus mode and controls unchanged.
- **Completion and tabs:**
  - Completion now has a short lead, "What you achieved" (`task.achieved`) with check marks, and next steps that start with a verb. It shows over a veil like the introduction; the review steps stay unveiled.
  - Chapter tabs: a global `#app button { padding: 0; background: none }` rule overrode the tab padding, the active tab's background and the state colours. The tab rules now take precedence, with 12/18 px internal padding in every state.
- **Tests:** the guide was built and walked end to end in the browser with real mouse clicks on every click target, at 1512×860 and 1280×720.
  - The walk covered all 33 learner steps: every click target was visible (ratio 1.0), the cursor was on its visible part, and each click advanced the guide.
  - The insights card stayed at one position across all steps and groups.
  - The tab padding measured 12/18 px.
  - The veil showed only on the completion screen.
  - Format Description and Critical Data Element passed in zoom, compact panel and focus mode, and when going back.
  - There were 0 errors and 0 network requests.
- **Unchanged:** the demo player, the demo templates and all demos. Changed code: `player/guide-runtime.js`, the Coach theme, `build-guide.js`, `guides/guide.js`, `evidence/anchors.js` and `GUIDING.md`.
- **Remaining limitations:**
  - The browser walk is a session test script, not yet a `factory.js` check (planned with the G5 guide checks).
  - The "select the steward" instruction names the Users list while its check box has no label (a warning).
  - The insights card has a fixed share of the panel. Long grouped action lists scroll inside the action area.

## 8. Comfortable scroll positioning (2026-12-07)
- **Cause:** the guide used the player's least-distance reveal with a 12 px margin, so a scrolled target always stopped at the container's edge.
- **Change:** `capture/reach.js` gained an opt-in comfort mode (`reveal(el, touched, m, { comfort: true })`), which the guide runtime now uses for each step's region (the target with its context).
  - **Comfort zone:** each scroll container minus about 18% of its height (40–160 px), measured inside sticky or fixed bars. Nested containers are included.
  - A region already inside the zone does not scroll.
  - Otherwise its centre moves to the container's centre as far as the scroll limits allow. A region larger than the zone aligns its start near the zone's top.
  - The click target is then made visible only if it is not, using the least distance, so the region stays put.
  - Smooth scrolling and the cursor behaviour are unchanged.
- **Demos:** they keep the default least-distance behaviour, because the player's calls pass no options.
- **Tests:** a walk with real clicks at 1512×860 and 1280×720 found 0 problems on both sizes, with 0 errors and 0 network requests.
  - Every region was inside the comfort zone wherever scrolling was possible. For example, the form fields now sit about 330 px from both edges of a 697 px container, where they used to sit at the bottom edge.
  - No step scrolled when its region was already comfortably visible.
  - No target sat at an edge it could have been scrolled away from.
