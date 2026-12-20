# Lessons log

Type: record

Each lesson is `### L-<n>: <title> (<date>)` with **Cause**, **Resolution** and either **Absorbed in** (the standard
rule ids, checks or tests that now carry it) or **Status:** open (listed in docs/project/CURRENT-STATE.md). An absorbed lesson is
closed: agents follow the rule or the check, not this record. Format: docs/project/DOCS.md. The earlier free-form entries, the
POC evidence and the historical background are in docs/history/LESSONS-LEARNED-history-2026-12-09.md.

## Continuous Intelligence Improvement (permanent workflow, demos and guides)
User feedback is an input to the reusable layer, not only to one output. For each piece of feedback:
1. **Fix the output** the user pointed at (safely: guide refine / demo refine; never overwrite the last validated version).
2. **Classify the cause:** one-off content · gap in a standard (AUTHORING, NARRATION, GUIDING, TASKS, REFINING, PRODUCT-DOCS) ·
   missing or weak deterministic check · knowledge gap (product-docs, knowledge).
3. **Fix a reusable cause once.** Generalize or replace an existing rule before adding one; no scenario-, customer- or
   product-specific rules in standards (those belong in `product-docs.md` or the reference knowledge); extend an existing
   check instead of adding a script. Keep each standard short.
4. **Check the other references** only by running the existing checks; do not regenerate validated references unless asked.
5. **Log it** below as the next numbered lesson: `### L-<n>: <short title> (<date>)` with `**Cause:**` (cause class and
   cause), `**Resolution:**` (what changed) and `**Absorbed in:**` (the rule ids, checks or tests that now carry the fix),
   or `**Status:** open` when neither a rule nor a check or test carries it yet (then list it in docs/project/CURRENT-STATE.md
   "Open lessons"). A one-off needs no lesson. Ids are never renumbered or reused.

## Lessons

### L-1: Guides taught custom roles as product features (2026-12-07)
**Cause:** standard gap: nothing separated native, organization-defined and illustrative content.
**Resolution:** the native / custom / illustrative classification became part of the guide standard.
**Absorbed in:** GUIDING-47, GUIDING-48, GUIDING-53, TASKS-12

### L-2: Library search matched any single word (2026-12-07)
**Cause:** missing check: the search accepted a match on one word, and `--brief` swallowed the search words.
**Resolution:** library `find` requires every word; the flag list of the CLI was corrected. Discovery later ranks by word stems.
**Absorbed in:** `factory/library/library.js`, `factory/test/outputs.test.js` ("discovery: ranked by word stems")

### L-3: The cursor did not move on overview screens (2026-12-07)
**Cause:** build normalization and missing check: `explain` anchors carried a `#` prefix that the reads did not strip.
**Resolution:** the guide reads strip `#`, `explain` is validated, the runtime falls back to the focus.
**Absorbed in:** GUIDING-19, GUIDING-20, `factory/guides/guide.js`

### L-4: One continuous workflow was split into several guides (2026-12-07)
**Cause:** standard gap: no granularity rule, and sign-in and service navigation were left unassigned.
**Resolution:** one task is one learning objective; orientation is a task too.
**Absorbed in:** TASKS-13, TASKS-14

### L-5: Junk and inconsistent sample values stayed on pre-existing assets, options and parents (2026-12-07)
**Cause:** standard gap: sample content was judged only on the fields a task touched.
**Resolution:** sample content standard with four dimensions, four classes and the recording world; the guide rule on sample content was rewritten.
**Absorbed in:** SAMPLE-CONTENT-1, SAMPLE-CONTENT-2, SAMPLE-CONTENT-3, SAMPLE-CONTENT-4, SAMPLE-CONTENT-5, SAMPLE-CONTENT-6, GUIDING-41

### L-6: False-positive warnings from imprecise guide checks (2026-12-07)
**Cause:** weak check: preselected rows chosen on an earlier visit, labels in sibling cells, "describes clicks" on guide steps and inferred-action proof were flagged wrongly.
**Resolution:** the guide checks were made precise without weakening a rule.
**Absorbed in:** GUIDING-14, `factory/guides/guide.js`

### L-7: Guide import built the recording's demo and studio needlessly (2026-12-07)
**Cause:** avoidable work: the playback of a long guide recording ran out of memory and was never needed.
**Resolution:** the import skips the playback for guide recordings; `rebuild <recording>` builds it on demand.
**Absorbed in:** `factory/cli/demos.js`, `factory/cli/common.js`

### L-8: Guides were generated without the user seeing the task plan (2026-12-07)
**Cause:** missing checkpoint in the workflow.
**Resolution:** a Task Discovery Review; `guide plan --confirm` gates `guide new`.
**Absorbed in:** TASKS-19, TASKS-20, TASKS-22

### L-9: An edit HAR recorded the flow request without its response body (2026-12-07)
**Cause:** capture limit (Unity Retail CDGC): Chrome drops bodies in long DevTools sessions (296 bodies were missing). A view HAR alone carries every screen, so a short editor session is enough for the flow.
**Resolution:** the importer names this cause and the re-export steps instead of only reporting "no flow".
**Absorbed in:** retired with the HAR importer (D-P23)

### L-10: The demo and studio build of a 138-step guide recording ran out of memory (2026-12-07)
**Cause:** tool limit (end-to-end test).
**Resolution:** child scripts get a 12 GB heap; the avoidable cause is L-7.
**Absorbed in:** `factory/cli/common.js`

### L-11: Task discovery rejected a header title that disappears under every dialog (2026-12-07)
**Cause:** missing check (end-to-end test): a marker that returns each time a dialog closes was read as a progress marker.
**Resolution:** `tasks.js` ignores such a marker.
**Absorbed in:** `factory/guides/tasks.js`

### L-12: `--private-check --fix` mapped product labels to people (2026-12-07)
**Cause:** missing check (end-to-end test): column headers, the breadcrumb "Top Level" and an all-caps type were mapped as people. A role shown in a cell can still need a manual removal from the map.
**Resolution:** `tasks.js` skips headers, breadcrumb and header labels and all-caps labels.
**Absorbed in:** TASKS-6, `factory/test/tasks-world.test.js` ("private check: … native labels are not")

### L-13: Discovery flagged a result term's breadcrumb as an active progress marker (2026-12-07)
**Cause:** missing check (retest); the earlier gap that `--private-check` covered picker labels only was closed with L-14.
**Resolution:** `tasks.js` skips markers found in the completion screen's breadcrumb.
**Absorbed in:** `factory/guides/tasks.js`

### L-14: A product label was mapped to a person in the private map (2026-12-07)
**Cause:** missing check: the person-shape test accepted any two-word Title Case label, the label protection covered only table headers and breadcrumbs, and people outside picker tables were added by hand.
**Resolution:** `--private-check` covers every screen (person columns, the header user menu, avatar initials, e-mail, mapped values still visible after the map), protects UI verbs, all-caps text, tabs, headings, column headers and repeated control labels from ever being mapped as people, and reports product labels already in the map.
**Absorbed in:** TASKS-6, `factory/test/tasks-world.test.js` ("private check: a person-shaped value under a stakeholder / created-by label is a person")

### L-15: The Parent field still showed a recorded value (66 per-element replacements) (2026-12-07)
**Cause:** missing coverage and weak check: replacements did not reach field values, tooltips or option labels, and the guide check did not scan what the learner sees.
**Resolution:** element entries also replace field values, tooltips and option labels; the guide check errors when a replaced recorded value is still shown; a header heading is native only unless the world or a content choice names it. The Data set guide went from 66 element entries to one entity.
**Absorbed in:** SAMPLE-CONTENT-14, `factory/content/text.js`, `factory/guides/guide.js`, `factory/test/text.test.js`

### L-16: Screen flashing on data-element selection (2026-12-07)
**Cause:** runtime: every new screen replayed the product's 400 ms entrance animation.
**Resolution:** `still()` in the guide runtime finishes one-off animations (spinners keep running).
**Absorbed in:** `factory/runtime/player/guide-runtime.js`, `factory/runtime/check.js` (guide runtime checks)

### L-17: Abrupt scroll jumps in pickers (2026-12-07)
**Cause:** runtime: captures load at scroll 0, so a scrolled panel snapped back on the next screen of the same page. Dashboard scrolling was verified unchanged; nested scrolling is not covered.
**Resolution:** the panel keeps its position (matched by capture id, else tag, class and position) and any further scroll eases in.
**Absorbed in:** `factory/runtime/player/guide-runtime.js`, `factory/runtime/check.js` (a panel scrolled on the previous screen does not jump back)

### L-18: Green completion markers over the product UI (2026-12-07)
**Cause:** design: markers drawn over the captured product.
**Resolution:** removed with their CSS; the learning-panel checkmarks stay.
**Absorbed in:** `factory/runtime/check.js` (nothing but the cursor over the product on completion), docs/project/DECISIONS.md D-G1 (no restyling of the product UI)

### L-19: The customer pack listed raw names when a baseline map exists (2026-12-07)
**Cause:** missing coverage.
**Resolution:** `customize.js` maps evidence labels through the baseline.
**Absorbed in:** `factory/demos/customize.js`

### L-20: Validation gaps: inferred effects, lone-option menus, "Selected" and avatar rows, date formats, half-typed values, capped inventory, hidden control names (2026-12-07)
**Cause:** weak checks.
**Resolution:** `guide.js` made precise without weakening rules; the brief inventory ranks and summarises instead of dropping.
**Absorbed in:** GUIDING-7, GUIDING-14, `factory/guides/guide.js`

### L-21: Calibration leftovers after the 2026-12-07 check fixes (2026-12-07)
**Cause:** weak checks. Resolved: inferred-action proof, the preselected-row check, the "describes clicks" warning on guide steps, bare focus ids and sample data that exists before the task (recording world). Still open: the "Users" label warning on cdgc-create-business-term and a "wfm" placeholder hint (dialog text nothing maps or keeps); customer outputs are not rebuilt with the widened `text.js` attribute coverage.
**Resolution:** the resolved items are absorbed (GUIDING-14, GUIDING-20, SAMPLE-CONTENT-1); the open ones were not changed.
**Status:** open

### L-22: Windows migration: all guide pins reported "source changed" on identical data (2026-12-08)
**Cause:** platform-dependent fingerprint: compressed bytes were hashed, including the gzip OS byte; a cache that was not migrated hid it. The legacy cdgc-create-business-term pin stays (D-G5, decision 5).
**Resolution:** `extract.js` hashes the canonical OS byte and stores a decompressed-content fingerprint; never fingerprint compressed bytes (docs/history/MIGRATION-windows-2026-12-08.md "Windows results").
**Absorbed in:** PRINCIPLES 15, `factory/evidence/extract.js`, `factory/test/memo.test.js`

### L-23: W1: validation rounds re-ran the whole browser regression after content-only changes (2026-12-08)
**Cause:** missing process standard, avoidable work and missing telemetry: three separate browser walks over the same steps with fixed sleeps, test scripts rewritten in the scratchpad each session, no timing data. Telemetry corrected the baseline: a cached guide build check takes 1.7–51 s.
**Resolution:** validation tiers; settle signals in the player and the guide runtime (timeouts fail); one parallel suite with template-supplied checks; the raw-bold check moved into the build; `factory.js metrics`.
**Absorbed in:** PRINCIPLES 8, `factory/runtime/check.js`, `factory/runtime/themes/coach/check.js`, `factory/platform/metrics.js`

### L-24: The composed Domain + Policy guide left out the sign-in task and used inconsistent title casing (2026-12-08)
**Cause:** standard gap and missing check: selection matched requested tasks literally, and there was no naming standard.
**Resolution:** foundational references (catalog relations, entry tasks found from recorded page titles) are included by default or left out with a reason, and `guide compose check` enforces it; the writing standard with checks (Guide References warn, composed titles error); composition schema 2 restates titles with the reference's own words. No product-specific rule.
**Absorbed in:** COMPOSITION-10, COMPOSITION-22, WRITING-1, WRITING-2, WRITING-7, `factory/content/writing.js`

### L-25: W1 Round 2: every check recomputed unchanged inputs (2026-12-08)
**Cause:** avoidable work: evidence, signals and validation (30–60 s) and passing pages were recomputed; authoring subagents read whole evidence and story files for local edits. In-process caches of multi-MB screens exhausted the heap.
**Resolution:** a content-addressed memo with an engine fingerprint and trusted stamps; `factory.js evidence`, `guide refine --steps`, the `factory-author` agent; memoize by file identity on disk, not in process.
**Absorbed in:** PRINCIPLES 8, PRINCIPLES 14, `factory/platform/memo.js`, `factory/test/memo.test.js`

### L-26: C2.2 learning panel: three creative variations were rejected (2026-12-08)
**Cause:** process: the user supplied reference screenshots after exploration.
**Resolution:** when the user gives a visual reference, reproduce it closely instead of exploring; ask for the reference when it is announced but missing.
**Absorbed in:** PRINCIPLES 17

### L-27: C2.2 production Coach: anything over the product needs its own layer (2026-12-08)
**Cause:** architecture: the player keeps the live stage in its own layer over `#stage-slot`, above the template; a moved iframe reloads.
**Resolution:** anything drawn over the product (popovers, drawers, dialogs, floating bars) belongs in a top layer above the stage; the stage is never moved in the DOM, only the slot.
**Absorbed in:** PRINCIPLES 17

### L-28: C2.3: the Coach guessed emphasis from verbs and instructions treated scenario values as requirements (2026-12-08)
**Cause:** missing model.
**Resolution:** instructions separate the action from the scenario's `example`, and the build classifies bold labels from the evidence (target control, sample value) so the template renders data, not wording.
**Absorbed in:** GUIDING-27, GUIDING-28, GUIDING-29, GUIDING-31, `factory/guides/guide.js`

### L-29: C2.3 refinement: `guide refine --apply` promoted on the first passing build (2026-12-08)
**Cause:** tool gap: warnings could not be iterated. The "no bold" warning also fired when the example itself is the click target.
**Resolution:** `--apply --check` validates without promoting; the warning is skipped when the step has an example or a content choice.
**Absorbed in:** COMPOSITION-67, `factory/test/outputs.test.js` ("failing refine --apply: the last validated guide … stay unchanged")

### L-30: C2.3 round 2: an incidental restored search stayed in a guide through three regenerations (2026-12-08)
**Cause:** evidence and check gap: an early brief counted any changed field value as learner input (no visibility or field-presence test); the first author linked it as a content choice; the validator required every linked choice in the step's text without checking the step enters it, and refinements kept the choice values.
**Resolution:** evidence-filtered "Entered" values, examples must be the action's own input or choice, unsupported linked choices warn, display content kind.
**Absorbed in:** GUIDING-5, GUIDING-6, GUIDING-7, GUIDING-31, `factory/guides/guide.js`

### L-31: C2.3 round 2: summaries described the recorded scenario and composed text narrated composition decisions (2026-12-08)
**Cause:** missing standard and check.
**Resolution:** "Summaries" and "Guide titles" in the writing standard; shared checks in `writing.js` for sample content, length and making-of narration.
**Absorbed in:** WRITING-11, WRITING-12, WRITING-13, `factory/content/writing.js`

### L-32: C2.3 session: validation rounds were slow and shell-escaping mistakes cost fix cycles (2026-12-08)
**Cause:** process: about 10 of 12 minutes per round re-ran template regression after content-only changes; patch scripts quoted in the shell broke.
**Resolution:** validate by change scope; write patch scripts as files; check a new rule against the whole library before making it an error.
**Absorbed in:** PRINCIPLES 8, PRINCIPLES 16

### L-33: C3: short parts of list examples stayed unpersonalized and both authors rewrote them by hand (2026-12-08)
**Cause:** engine gap: alias lists ("HR, Human Capital, HC") and initials were not substituted.
**Resolution:** examples and content choices are substituted as whole values, list part by list part (any length); prose keeps whole words of 3+ characters.
**Absorbed in:** `factory/test/context.test.js` ("values as a whole: short parts of a list example or choice follow the context")

### L-34: C3: the standard let task leads name the organization but the check flagged it as a sample value (2026-12-08)
**Cause:** standard and check mismatch.
**Resolution:** leads may name the organization (decision 3), never an asset; the check exempts the organization only.
**Absorbed in:** COMPOSITION-60, `factory/guides/context.js`

### L-35: C3: the bind check required values that the context pack did not show (2026-12-08)
**Cause:** check gap: map entries absent from the task's screens were required.
**Resolution:** a bound asset's value is required only where a screen of the task shows it; the pack lists shown values and the room left in each step's learning content.
**Absorbed in:** COMPOSITION-44, `factory/test/continuity.test.js` ("effective bindings: the validation key keeps only values that can occur in the task")

### L-36: C3: a customer persona reused a family name of real people replaced by the private map (2026-12-08)
**Cause:** missing check: a recorded family name inside a fictional username escaped the exact-string private check.
**Resolution:** context values and personas must not contain a word (5+ letters) of the private data the references replace, also as a username without its initial; the Riyadh personas were renamed.
**Absorbed in:** COMPOSITION-49, `factory/test/context.test.js` ("check: a context value that resembles private data replaced in the references is refused")

### L-37: C3 session: inline comments and shell-quoted patch scripts broke code twice (2026-12-08)
**Cause:** process.
**Resolution:** edit code with the Edit tool; never append a `//` comment after code on a shared line.
**Absorbed in:** PRINCIPLES 16

### L-38: C3 review: generated descriptions copied the shape of the baseline placeholders (2026-12-08)
**Cause:** missing standard and check: "Data quality rules for …", "Business concepts for …"; a policy description stated no requirement.
**Resolution:** the business content standard (asset type by field semantics, purpose first, the baseline is never a template) with the `business-content.js` lint (errors: category phrases, restated names, policies without a requirement); the pack labels each value with its field and budget; kept base-world values are linted too.
**Absorbed in:** BUSINESS-CONTENT-2, BUSINESS-CONTENT-3, BUSINESS-CONTENT-9, BUSINESS-CONTENT-10, BUSINESS-CONTENT-11, `factory/content/business-content.js`, `factory/test/context.test.js` ("business content: category phrases, restated names and policies without a requirement are refused")

### L-39: Saudia guide test: six check gaps proposed to the user (2026-12-09)
**Cause:** check gaps: (1) a context value that still contains its own baseline value as a whole word ("Agent" → "Travel Agent") passed the fast tier and failed only in the full check (about 4–9 minutes each); (2) the composition-text sample check flags native asset type names and case-insensitive column names ("Data Set", "NAME"); (3) task leads naming the context organization are warned although COMPOSITION-60 allows it; (4) a value shared by fields with different budgets gets the larger one; (5) the prerequisite-overlap warning fires on an existing asset a "relate to" task needs; (6) the author kept a recorded business-named option from another fictional world and no check flagged a kept value naming the baseline organization.
**Resolution:** none recorded as complete; item 6 was addressed by the world check of the F1 closure (SAMPLE-CONTENT-12); the others were not confirmed fixed.
**Status:** open

### L-40: C3 efficiency: a one-value context change re-derived every learner screen (2026-12-09)
**Cause:** cache design: the learner-screen cache key covered the whole map, and the overlay emits values absent from a task's baseline unscoped ("wherever shown"), so per-screen scoping alone still invalidated every screen of the other tasks.
**Resolution:** per-screen keys with an occurrence test (memoized per screen; a first unmemoized version cost 46 s and was replaced), verified byte-identical outputs; the fast context tier catches context errors in under a second. No Factory code change while authoring agents run.
**Absorbed in:** PRINCIPLES 16, `factory/test/context.test.js` ("learner screen cache key: changes only when an entry that applies to the screen changes")

### L-41: C3 revision: checks that ran only in the slow task validation (2026-12-09)
**Cause:** check gaps: a typed description over 160 characters (the example cap) failed only there; a comment with commas was read as a list; the making-of rule fired on "recorded" in a business definition; unchanged names had no rule.
**Resolution:** the typed-length limit is checked with the context, comments are classified before lists, values are not tested for making-of narration, unchanged names go to `keep`.
**Absorbed in:** COMPOSITION-46, COMPOSITION-51, `factory/test/context.test.js` ("business content: a comment with list-like commas is a comment; typed descriptions keep the example limit")

### L-42: cdgc-create-subdomain import: the private check passed while the signed-in user's name was still visible (2026-12-09)
**Cause:** check gap: the user's display name (a button in the Overview stakeholder/owner area), its short form and avatar initials stayed visible; `--fix` mapped only the header name and a user name; the tenant's earlier recordings had these entries added by hand.
**Resolution:** the check covers person values in stakeholder and owner buttons and `--fix` reuses the same tenant's mappings (GLC closure, L-66).
**Absorbed in:** TASKS-6, `factory/test/tasks-world.test.js` ("private check: forms of a mapped person (initials, user name, short name) are flagged wherever they show")

### L-43: cdgc-create-subdomain world: the typed subdomain name never appeared in world coverage (2026-12-09)
**Cause:** check gap: the native filter treated header headings and dialog buttons (picker rows) as product labels, which also hid typed business names; the name was added by hand.
**Resolution:** typed and entered values stay in coverage regardless of role, with each string's step range and adjacent field label (GLC closure, L-66).
**Absorbed in:** SAMPLE-CONTENT-11, `factory/test/tasks-world.test.js` ("world coverage: an entered value is listed with its field and steps")

### L-44: cdgc-create-subdomain guide: concepts described attribute concepts as business-term-only (2026-12-09)
**Cause:** knowledge gap: Security Level, Examples and Business Logic are carried natively by subdomains too.
**Resolution:** fixed in `concepts.json` from the Knowledge Engine asset reference; attribute concepts list every asset type that carries them.
**Absorbed in:** PRODUCT-DOCS-20

### L-45: cdgc-create-subdomain guide: a typed world description named the fictional organization (2026-12-09)
**Cause:** check gap: the guide's example (which must match the screen) put the organization in learner text and no check flagged it.
**Resolution:** typed values never name the organization, and the world check flags it (GLC closure).
**Absorbed in:** SAMPLE-CONTENT-12, `factory/test/tasks-world.test.js` ("world check: typed values and business keeps never name the organization")

### L-46: Subdomain guide visual review: the Name field was empty on "Open the parent picker" (2026-12-09)
**Cause:** recording timing, evidence hint, rule gap and missing check: a typed value has no click, so the recording attached the next click to the screen captured before the value shows; the brief called the screen that shows it "still loading", the coverage rule pinned the click to its own visit, and no check compared a step's screen with earlier entries. The Domain alias issue is the same family (its variant has no settled screen; re-record). Task Discovery evidence of archived recordings also failed (previews removed by the archive).
**Resolution:** settled-state signal (control matched by kind, label and box, because capture ids are renumbered per capture), the interaction may be carried on its settled visit, a stale-state check (error when a settled screen exists, warning otherwise); `extract.js` reads archived previews from the archive store, read-only.
**Absorbed in:** GUIDING-13, `factory/guides/guide.js`, `factory/test/twin.test.js`, `factory/test/archive.test.js`

### L-47: F1 storage: 27.6 GB of cache and 4.7 GB of previews held about 1% distinct content (2026-12-09)
**Cause:** storage design: each screen embeds its stylesheets and images.
**Resolution:** the deliverable packer became the storage form (`platform/store.js`); guide screens are personalized and cached as skeletons (equivalence verified on 158 screens); a shared cache manager with budgets and eviction.
**Absorbed in:** PRINCIPLES 14, `factory/test/store.test.js`, `factory/test/cache.test.js`

### L-48: F1: evidence extraction and the private-data check ran out of memory on a 137-screen recording (2026-12-09)
**Cause:** scaling bug: all previews were read at once.
**Resolution:** `extract.js` hashes one page at a time and renders lazily; `render.js` releases lazy pages after hashing.
**Absorbed in:** PRINCIPLES 14, `factory/evidence/extract.js`, `factory/capture/render.js`

### L-49: F1: packing every screen of a recording at once ran out of memory (2026-12-09)
**Cause:** implementation (137 screens of about 20 MB).
**Resolution:** the store packs one screen at a time; the renderer reads each page's HTML only when it loads it.
**Absorbed in:** PRINCIPLES 14, `factory/platform/store.js`, `factory/test/store.test.js`

### L-50: F1: guide evidence pins hashed compressed preview bytes, so a lossless storage change "changed the source" (2026-12-09)
**Cause:** identity design.
**Resolution:** guide evidence is identified by content (`extract.js --content-id`); the Reference Demo path keeps its file identity.
**Absorbed in:** PRINCIPLES 15, `factory/evidence/extract.js`

### L-51: F1: tell-tale words were missed inside technical names such as TWIN_CUSTOMER (2026-12-09)
**Cause:** check gap.
**Resolution:** `tellTale` also reads identifier parts as words.
**Absorbed in:** SAMPLE-CONTENT-18, `factory/guides/context.js`

### L-52: F1 concepts author: the concepts check accepted any kind (2026-12-09)
**Cause:** check gap.
**Resolution:** the concepts check enforces the documented kinds and the id prefix.
**Absorbed in:** `factory/knowledge/concepts.js`, `factory/test/library-concepts.test.js`

### L-53: F1 Saudia review: insurance remnants and hybrids on a customer guide (2026-12-09)
**Cause:** architecture and check gaps: pre-existing tenant content was never inventoried; the world was copied partially into references; learner fields outside a whitelist; a replacement inside an unknown string.
**Resolution:** one business world per recording applied by every build (`references/worlds`, the world coverage check), customer worlds, every learner field walked, tell-tale terms checked on screens and text; Saudia gaps 1–6 fixed generically.
**Absorbed in:** SAMPLE-CONTENT-17, SAMPLE-CONTENT-18, SAMPLE-CONTENT-20, `factory/test/world.test.js` ("context: every learner-visible field is walked …"), `factory/content/world.js`

### L-54: F1 process: engine edits made with inline heredoc scripts lost regex backslashes and apostrophe escapes (2026-12-09)
**Cause:** tooling.
**Resolution:** use the Edit tool for code with regexes or quotes; heredoc scripts only for plain text.
**Absorbed in:** PRINCIPLES 16

### L-55: F1 closure: engine test fixtures carried real people, e-mail addresses and the tenant host into tracked files (2026-12-09)
**Cause:** missing check: fixtures copied from live references (`references/` is not versioned, `factory/test/` is).
**Resolution:** fixtures replaced by synthetic values; the fixtures test fails on non-example e-mail addresses, tenant or capture-service addresses and recorded e-mail fields; scan tracked files before a commit.
**Absorbed in:** `factory/test/fixtures.test.js`, PRINCIPLES 18

### L-56: F1 closure: authors added workaround keys to append-only customer worlds while engine gaps existed (2026-12-09)
**Cause:** process: the worlds keep every key for later guides.
**Resolution:** fix the engine first; remove a workaround only after the full check passes without it and the rebuilt output is byte-identical (Saudia verified).
**Absorbed in:** PRINCIPLES 16

### L-57: F1: engine tests read live test references, so regenerating them broke 4 tests (2026-12-09)
**Cause:** test design.
**Resolution:** `factory/test/fixtures/guides` (authored JSON only, 1 MB); engine tests never depend on regenerable assets.
**Absorbed in:** PRINCIPLES 18, `factory/test/fixtures.test.js`

### L-58: F1 world authors: weak coverage rules (2026-12-09)
**Cause:** weak coverage rules: about 90 keep entries for dates and counters, frequent business strings never listed, one long item silently voiding a keep list, a short keep label covering any longer string, e-mail addresses reported as business content.
**Resolution:** a wider date, relative-time and counter filter; strings on most screens listed and warned; a warning for a keep list read as one sentence; substring coverage only for phrases and technical fragments; e-mail addresses masked as the pipeline does.
**Absorbed in:** SAMPLE-CONTENT-11, SAMPLE-CONTENT-17, `factory/content/world.js`, `factory/test/world.test.js`

### L-59: F1: the same recorded person had different placeholders in two recordings of one tenant (2026-12-09)
**Cause:** missing reuse.
**Resolution:** `tasks.js --private-check --fix` reuses another recording's replacement for the same value and reports differences; the walkthrough map was aligned.
**Absorbed in:** TASKS-6, `factory/test/tasks-world.test.js` ("private map reuse: replacements are shared only between recordings of the same tenant")

### L-60: F1 reference authors (7): check and engine gaps (2026-12-09)
**Cause:** check and engine gaps: the bold check could not be satisfied for controls without a label (person rows, unlabelled table inputs); kept native options counted as sample content; "Name" collided with the column NAME; the brief listed native labels as business content and showed no node keys; a world value ending in punctuation was not replaced in run-together text.
**Resolution:** `guide.js` (unlabelled targets, native kept options, case-sensitive technical values, brief filters and node keys), the `text.js` whole-word pattern used everywhere, guide standard rules for kept options, long typed values, row targets and the word budget by task size, scratch subfolders for `factory-author`, the lifecycle concept corrected from the docs.
**Absorbed in:** GUIDING-37, GUIDING-45, GUIDING-46, `factory/guides/guide.js`, `factory/test/text.test.js` ("a value ending in punctuation matches in run-together text")

### L-61: F1 customer guides (Riyadh, Saudia): workaround keys entered the shared customer worlds (2026-12-09)
**Cause:** engine and check gaps: authors added workaround keys ("Close <asset>" tab labels, table names inside catalog paths, asset ids in internal choice reasons); the leftover check ignored a value's exact match; the private-data resemblance rejected "Administration" and a vendor host; a generic guide from two recordings of one tenant warned about two worlds. The keys already saved in customers/riyadh-municipality and customers/saudia `world.json` remain (append-only; review with the user).
**Resolution:** `text.js` (exact values behind UI verbs, technical names as tokens of technical strings), `context.js` (choice reasons are internal, the value's own match, e-mail domains and short username fragments excluded), `build-composed.js` (one general world needs no context; kept configuration options are not sample content).
**Absorbed in:** COMPOSITION-34, COMPOSITION-46, `factory/test/text.test.js` ("an exact asset name also follows behind a product action label"), `factory/test/context.test.js`

### L-62: GLC: product names recorded per reference vary, so a product-coherence check saw two products (2026-12-09)
**Cause:** generalization: "Informatica Data Governance and Catalog" and "Data Governance and Catalog" were compared as different.
**Resolution:** names are compared without vendor, deployment and abbreviation words (`compose.js`). A canonical product-name list belongs to Phase 2.
**Absorbed in:** `factory/guides/compose.js`

### L-63: GLC: `guide compose pack` rewrote pins.json with a new timestamp even when every pin was kept (2026-12-09)
**Cause:** implementation: an unchanged guide read as "changed since the last build".
**Resolution:** artifacts that define a revision are written only when their content changes.
**Absorbed in:** `factory/test/outputs.test.js` ("revisions: a build records its artifacts once")

### L-64: GLC closure: intake defaulted to a Demo and left authorization and product identity undefined (2026-12-09)
**Cause:** standards gap: a bare recording URL defaulted to a Demo (`capture` kind `opt.guide ? guides : demos`), authorization "confirm" had no definition, product identity had no rule. A default may never stand in for a decision the user's intent makes.
**Resolution:** the purpose is decided from the conversation and asked once together with a missing authorization; the product comes from evidence; `capture` requires `--guide` or `--demo`; `guide discover` prints product hints.
**Absorbed in:** INTENT-5, INTENT-6, INTENT-7, INTENT-8, TASKS-3

### L-65: GLC closure: business versus native values were classified from partial signals (2026-12-09)
**Cause:** check gap, one cause with three symptoms (closes the three open cdgc-create-subdomain proposals L-42, L-43, L-45): evidence-based classification ignored signals the engine already records. Private check: a person in a stakeholder or owner button had no "person context", initials depended on an already-mapped full name, and `--fix` reused replacements across all recordings. World coverage: a typed asset name became "native" through its own breadcrumb (nav-region rule). Organization names: the world check's term loop was empty. The new check found a "Twin Pines" description in all three recording worlds (not changed: the user's decision, see L-73).
**Resolution:** `tasks.js` (label-above and label-left person areas, derived forms of every mapped name, tenant-scoped reuse); `world.js` (entered values bypass the region rule but not concepts' native labels, technical identifiers or selected options; `ENTERED` and `LIKELY DEPENDENCY` markers; the organization in typed or kept business values is checked).
**Absorbed in:** SAMPLE-CONTENT-11, SAMPLE-CONTENT-12, `factory/test/tasks-world.test.js`, `factory/test/native.test.js`

### L-66: GLC closure: tasks recorded separately could not share one business scenario (2026-12-09)
**Cause:** mechanism and standards gap: values were global per guide (`binds[].reference` documented as "one task only" but never applied), so a source string shared by tasks could not show the planned entity in one task without duplicating a name in another, and the composition standard told authors that tasks from different recordings never show each other's assets.
**Resolution:** `task_values`, the `parent` and `relates` entity plan, pack continuity lines and collision hints, duplicate-display and plan-link checks (context tier), per-task validation keys. Demonstrated on the Ministry of Sport guide (r003, task-scoped values only, no customer-world change).
**Absorbed in:** COMPOSITION-45, COMPOSITION-46, COMPOSITION-53, COMPOSITION-54, COMPOSITION-55, COMPOSITION-56, `factory/test/continuity.test.js`

### L-67: GLC closure: efficiency measured on authoring runs (2026-12-09)
**Cause:** avoidable work: 94–96 % of subagent tokens are cache re-reads; wall clock is Opus output and cold full checks; authors searched for paths and re-read standards; the engine fingerprint included tests, so test edits invalidated stamps.
**Resolution:** paths and the template world printed for authors; the `factory-author` method (read once, paths given, no unnamed shared files, research only for missing facts); the `library meta` skeleton; the fingerprint excludes `factory/test/`; a changed-tasks-only context pack.
**Absorbed in:** `factory/test/memo.test.js` ("engine: a change to any Factory runtime code or JSON file changes the fingerprint; tests and fixtures do not"), PRINCIPLES 8

### L-68: GLC closure: a task edit re-based onto a new revision without content change was refused (2026-12-09)
**Cause:** test gap and one defect in output management.
**Resolution:** fixed; fixture tests for failed apply, rollback and re-base; `guide output archive|restore`.
**Absorbed in:** COMPOSITION-64, COMPOSITION-65, COMPOSITION-75, `factory/test/outputs.test.js` ("re-base: …", "rollback: …", "archive: …")

### L-69: GLC closure: three small checks are still missing (2026-12-09)
**Cause:** check gaps, small and not fixed: the safe-merge rule "dates do not contradict" has no check (the pack could list displayed creation dates per task); a context asset that no task displays any longer is not reported; the existing private-check false positive on group names in the walkthrough recording (steps 78–80).
**Resolution:** none yet.
**Status:** open

### L-70: Customer demo flow ids were derived from the folder path (2026-12-09)
**Cause:** identity design: all 7 existing customer demos had flow ids that an earlier layout created, so a `customer build` re-run under the new layout would have re-keyed their steps and orphaned Studio edits.
**Resolution:** an existing flow id is kept; the rule is one function (`factory/demos/identity.js`, used by `factory/demos/customize.js`). Phase 2A closure: regression test added; all 7 existing customer demos keep their flow ids.
**Absorbed in:** `factory/test/demo-identity.test.js`, docs/contracts/addressing.md (stable identifiers)

### L-71: Rewriting stored references in a workspace migration changed guide outputs' artifact hashes (2026-12-09)
**Cause:** identity design: the artifact hash covered the stored notation, so guide outputs read "changed since the last build".
**Resolution:** a notation-independent hash (`PATHS.canonicalText` in `factory/platform/paths.js`, used by `artifactsHash` in `factory/guides/outputs.js`).
**Absorbed in:** PRINCIPLES 15, `factory/test/workspace.test.js` ("content hashes are notation-independent")

### L-72: Identity by text alone: customer worlds keyed translations by the general value text (2026-12-09)
**Cause:** identity design: one text can stand for two business objects.
**Resolution:** business identity (`factory/content/identity.js`, customer world v2): product, world, asset and field.
**Absorbed in:** `factory/test/identity.test.js`, docs/contracts/identity.md

### L-73: A world correction can cascade into the reference guide (2026-12-09)
**Cause:** design: the Twin Pines descriptions are repeated in an authored `guide.json`, so correcting a world also requires the reference's `guide.json`, which changes its revision and needs re-approval of every output that pins it.
**Resolution:** user decision D-P7 (Phase 2A closure): the Twin Pines descriptions stay unchanged; accepted guide revisions are not invalidated for sample-text corrections. The cascade itself (text repeated in an authored guide.json) remains a design limitation to address with reference refinement in a later phase.
**Status:** open (design limitation; no correction planned now)

### L-74: A shared application host was treated as tenant evidence (2026-12-09)
**Cause:** identity and privacy design: business identities, person placeholders (private-map reuse in `guide discover --private-check --fix`) and template worlds were shared between recordings captured from the same host, but a regional or shared host serves many unrelated organizations (user review, Phase 2A closure).
**Resolution:** conservative recording-world isolation; sharing only within a user-declared organization scope (`factory.js recording organization <scope> --recordings a,b --statement "…"`, organizations.json). The host stays informational. Existing private maps and customer translations are preserved.
**Absorbed in:** docs/contracts/identity.md, `factory/content/identity.js`, `factory/test/identity.test.js`, `factory/test/tasks-world.test.js` (private map reuse)

### L-75: Tests wrote temporary items into the live workspace with fixed layout paths (2026-12-09)
**Cause:** test gap: after the live workspace became layout 2, two tests built layout 1 paths by hand and their cleanup removed only the profile folder, leaving empty customer folders in the live workspace.
**Resolution:** tests resolve paths through PATHS and remove the whole temporary owner; the organization test runs in its own temporary workspace (FACTORY_WORKSPACE). Live content verified unchanged after the suite (8178 files).
**Absorbed in:** `factory/test/outputs.test.js`, `factory/test/world.test.js`, `factory/test/tasks-world.test.js`

### L-76: Code embedded in built pages named documentation paths (2026-12-09)
**Cause:** coupling: runtime comments cited docs/… paths, so reorganizing the documentation would have changed every deliverable or left stale paths inside them.
**Resolution:** embedded comments cite decisions and contracts by name; a lint keeps doc paths out of embedded code.
**Absorbed in:** `factory/test/docs.test.js` ("code embedded in built pages names no documentation path")

### L-77: Vendor-specific knowledge lived in engine code (2026-12-09)
**Cause:** product-agnostic design gap: the Knowledge Engine folder was hardcoded in four engine files and vendor words in the product-name comparison, so another ecosystem would have needed engine changes.
**Resolution:** ecosystem registry as data (knowledge/ecosystems.json, `factory/platform/ecosystems.js`); the guide continuity check derives link nouns from the guide plan's asset types as well.
**Absorbed in:** docs/contracts/ecosystems.md, `factory/test/ecosystems.test.js`

### L-78: Code assumed the installation folder is the workspace (2026-12-09)
**Cause:** coupling: the screen-asset cache (`platform/pack.js`, `platform/parts.js`) was hardcoded to `<installation>/.cache/pack`, and the engine tests resolved their fixtures against the workspace root, which only worked while the installation folder was also the workspace. Moving user content into `workspace/` exposed both.
**Resolution:** the pack cache uses the workspace cache (`PATHS.cache('pack')`); every `npm test` run gets a temporary workspace root (`factory/test/env.js`, with a link to the engine's `factory/` for the fixtures), so no test reads or writes the user's workspace or leaves files in the installation folder (supersedes the partial fix of L-75).
**Absorbed in:** `factory/test/env.js`, `factory/test/workspace.test.js` (default workspace root, context rule), package.json test script

### L-79: A valid story was mistaken for a good one (2026-12-10)
**Cause:** standard gap and missing check: the author worked from text lists, without seeing the screens or planning; every recorded screen had to become a step; areas such as groups, untitled panels and grids were never offered as targets; "Warnings: none" read as quality.
**Resolution:** the author sees numbered pictures of every screen, learns the capabilities, plans every visit (explain, silent, skip) and looks again; layout regions are offered; the recorder's editorial content is left out; one independent review on pictures of the built demo; contradictory sample data is listed with proposals.
**Absorbed in:** AUTHORING-5, AUTHORING-31 to AUTHORING-38, REVIEW-1 to REVIEW-5, `factory/demos/screens.js`, `factory/evidence/generate.js`, `factory/test/demos.test.js`

### L-80: A recorded multi-line entry was shown empty (2026-12-10)
**Cause:** runtime gap: the recording stores the text of a multi-line field in an attribute that browsers ignore, so the demo showed an empty field and the step seemed to lack its input.
**Resolution:** the demo runtime and the authoring pictures show the recorded text. The Guide runtime is unchanged (it may have the same gap).
**Absorbed in:** `factory/runtime/player/demo-runtime.js`, `factory/demos/screens.js`

### L-81: Correct steps, but not what an architect would say (2026-12-10)
**Cause:** standard gap: the plan asked what a screen contains, not what it adds for the viewer; the highlight was chosen before the point, so a target that was
hard to find changed the point or widened it; the review judged each step for accuracy, treated priorities as taste, and its corrections were not looked at again
(one of them caused a defect).
**Resolution:** the plan states what is new for the viewer on each visit, and "nothing" is a good answer; point before highlight; context by judgement, with contrasting
examples; consistent focus; the review reads the story first and rechecks the changed steps; a step can highlight several elements or none.
**Absorbed in:** AUTHORING-22, AUTHORING-33 to AUTHORING-41, REVIEW-1, REVIEW-6 to REVIEW-9, `factory/runtime/player/anchor.js` (frames), `factory/evidence/generate.js`, `factory/test/demo-runtime.test.js`, `factory/test/demos.test.js`

### L-82: The brief gave wrong or missing facts (2026-12-10)
**Cause:** missing check: product concepts were matched by everyday words, so another product's concepts were offered; screens captured while loading were not noticed;
table rows and the page's content were not offered as areas; `evidence <id>` failed when a recording and its reference share an id.
**Resolution:** concepts follow the product the pages name; a loading screen is recognised from the next screen (the same view with more content and usable controls); rows and
the page's content are listed; the command finds the reference's evidence.
**Absorbed in:** `factory/demos/brief.js`, `factory/demos/screens.js`, `factory/cli/workspace.js`, `factory/test/demos.test.js`

### L-83: A correction of the standards overshot (2026-12-10)
**Cause:** standard gap: the rules of L-81 ranked novelty over importance and leaned towards saying less; the review mostly removed; nothing named what a story cannot
do without, so essential explanations were lost. Page-sized highlights, newly offered, were never drawn by the player, and nothing reported it.
**Resolution:** capabilities get a role in the story, judged and not listed; arrivals are explained, moves are not; the review starts with what is missing, and no fix may
trade an important point for a lesser one; overlapping highlight rules were merged; every highlight is drawn with an even line, and the check and the review report a missing one.
**Absorbed in:** AUTHORING-22, AUTHORING-33, AUTHORING-36, REVIEW-3, REVIEW-6, REVIEW-10, `factory/runtime/themes/presenter/check.js`, `factory/demos/review.js`, `factory/test/demo-runtime.test.js`, `factory/test/demos.test.js`

### L-84: Privacy replacement covers visible text only (2026-12-10)
**Cause:** engine gap: in the Reference Demo `cdq-customer-profiling` the baseline content map replaced a real organization and person name in the visible text,
but the built page still held the organization name in a hidden attribute (`data-testid`) on 15 screens. It was found by a manual search; no check reported it.
The same replacement also overwrote every e-mail address, including synthetic ones.
**Resolution:** the Guides' detector and hidden-attribute replacement became one shared module; the recorder's identity, e-mail address, organization and internal hostnames are
replaced automatically before authoring; a Reference Demo replaces only mapped addresses; `check` fails on a value left in a built page.
**Absorbed in:** `factory/content/privacy.js`, `factory/runtime/check.js`, `factory/test/privacy.test.js`, AUTHORING-21, INTENT-21

### L-85: Content at the end of a long captured table cannot be highlighted (2026-12-10)
**Cause:** engine gap: `factory/demos/screens.js` listed only the table rows visible without scrolling (the first suspicion, a limit in the extractor, was wrong).
**Resolution:** rows that scrolling reaches are listed too, after the visible ones, and the brief names them. The approved step 22 keeps its highlight.
**Absorbed in:** `factory/demos/screens.js`, `factory/demos/brief.js`

### L-86: A click was marked while the screen was still being explained (2026-12-10)
**Cause:** engine gap: the explanations on one screen share one recorded click, and its marker was drawn on all of them.
**Resolution:** the marker appears with the last explanation; the template's check reports an earlier one.
**Absorbed in:** `factory/runtime/player/demo-runtime.js`, `factory/runtime/themes/presenter/check.js`

### L-87: Steps edited after the review's recheck were not looked at again (2026-12-10)
**Cause:** standard gap: the recheck covered the correction round only.
**Resolution:** the review ends when no step has changed since it was last looked at.
**Absorbed in:** REVIEW-9, `.claude/skills/new-recording/SKILL.md`

### L-88: An instruction named a folder that no longer exists (2026-12-10)
**Cause:** check gap: the documentation test covered document names, not engine paths.
**Resolution:** the test also checks engine files and folders named in active documents.
**Absorbed in:** `factory/test/docs.test.js`

### L-89: Privacy detection misses a signed-in person whose e-mail address is not recorded (2026-12-10)
**Cause:** engine gap: `factory/content/privacy.js` confirms a person through the login e-mail address. `idmc-platform-overview` records none, so only the organization was replaced
before authoring, and the author saw the name on three screens. The built page is clean only because an earlier name map was still there.
**Resolution:** with L-115 (avatars) and, on 2026-12-12, without a login: a user-menu name that is also a person area's value, a person area's name that begins the menu's label, and the name a greeting addresses (a first name: the one known full name it begins, or the greeting replaced as a whole text). Validated on synthetic screens and on the AI Governance recording (unchanged detection); the original recording was removed (D-P28).
**Absorbed in:** `factory/content/privacy.js` (`detect`, `GREET`), `factory/test/privacy.test.js`

### L-90: Reference generation spent most of its time waiting and repeating (2026-12-10)
**Cause:** engine and standard gaps, measured on `idmc-platform-overview` (25 minutes, 11 million tokens): the review pictures were taken one by one with fixed waits and all again in every round; the
check walked alone; unchanged screens were packed and masked again; the rule of L-87 asked for another round after every wording fix; optional findings caused new errors; a separate agent wrote
the library metadata; and the generation ran in a conversation that was already long.
**Resolution:** parallel pages that wait for the settle signal; only changed steps are pictured again; unchanged screens are reused; the reviewer's own wording closes the review; optional
findings only when simple and safe; a warning for large highlights and a list of usable areas; the author writes the metadata; a fresh session for each generation.
Found on the way: `--generate` on its own did not apply a missing privacy map, and the check could miss the moving cursor on a busy machine; both are fixed.
**Absorbed in:** REVIEW-9, AUTHORING-42, `factory/demos/review.js`, `factory/runtime/check.js`, `factory/runtime/settle.js`, `factory/platform/store.js`, `factory/runtime/inputs.js`, `factory/cli/demos.js`, `factory/test/generation.test.js`, `.claude/skills/new-recording/SKILL.md`

### L-91: What the reference knows did not reach the demos made from it (2026-12-10)
**Cause:** engine and standard gap: the pack left out the reference's question, capability roles, points, highlight areas and data findings; a cut lost the recorded clicks of left-out
steps even when the control was on the kept screen; search listed word matches without saying what did not match; every step was reviewed again.
**Resolution:** the pack carries them; clicks are recovered or suggested; coverage is rated by meaning; the build labels each step against the reference and the review follows the labels.
**Absorbed in:** CUSTOMER-DEMO-64, CUSTOMER-DEMO-67, CUSTOMER-DEMO-69, CUSTOMER-DEMO-70, `factory/demos/generation.js`, `factory/demos/customize.js`, `factory/demos/review.js`, `factory/library/library.js`, `factory/test/demo-modes.test.js`

### L-92: Deliverables carried hidden content nobody had seen (2026-12-10)
**Cause:** engine gap: the recorder's ad blocker put its filter lists (with adult-site addresses) into the captured pages; privacy detection read visible text only and skipped the recorded
product's own addresses; a picture "cleared in place" was hidden, not removed. The report called the addresses corrected, because it looked at the visible ones.
**Resolution:** one cleaning step where every deliverable packs its screens; the check looks inside the built file. A filter rule goes only when something it needs is not on the screen. Compared on
284 demo and guide screens: same layout, same pixels. On the way: a pattern that backtracks without end on an ordinary stylesheet, found by the new test.
**Absorbed in:** `factory/content/clean.js`, `factory/runtime/check.js`, `factory/test/clean.test.js`

### L-93: Preparing a customer demo repeated work and questions (2026-12-10)
**Cause:** engine and standard gap: a context kept only names with an identity, so the second demo of a customer rewrote about 77 texts and 50 came out different; a name with a wrong
spelling showed up only after a full build; the full check ran before the corrections and again after them; commands refused some forms of a folder; discovery asked for the audience and the
mode, and its options were cut to fit the question tool.
**Resolution:** the context's world keeps every replacement and starts the next content map; the quick check compares names with the screens; one full check, beside the recheck; any form
of a folder; four choices in one message.
**Absorbed in:** CUSTOMER-DEMO-1, CUSTOMER-DEMO-20, CUSTOMER-DEMO-71, CUSTOMER-DEMO-74, `factory/content/world.js`, `factory/demos/content.js`, `factory/cli/common.js`, `factory/test/context-reuse.test.js`

### L-94: Simplifying discovery removed the interactive questions (2026-12-10)
**Cause:** standard error: to keep every option whole, CUSTOMER-DEMO-71 replaced the selectable questions with a plain-text message. The limits of a tool were read as a reason not to use it.
The demo brief's approval lost the tool the same way. The Guide workflow was not affected.
**Resolution:** selectable questions, several references selectable, and follow-ups where an option does not fit; no option is dropped. One shared rule covers every workflow.
**Absorbed in:** CUSTOMER-DEMO-71, INTENT-14, INTENT-22, `.claude/skills/customer-demo/SKILL.md`

### L-95: Demo discovery asked everything at once (2026-12-10)
**Cause:** standard error: CUSTOMER-DEMO-71 asked for all open choices in one call, so the references appeared before the user had chosen that way, with "AI recommended" among them and
invented grouping options.
**Resolution:** the user's final design: four questions in a fixed order with fixed options, and a follow-up only after the answer that needs it. The skill states it too.
**Absorbed in:** CUSTOMER-DEMO-1, CUSTOMER-DEMO-71, CUSTOMER-DEMO-75, `.claude/skills/customer-demo/SKILL.md`

### L-96: Meaningful screens and product switches passed without a word (2026-12-10)
**Cause:** standard gap and missing check: silence was judged by the click, so "on the way to X" was enough to leave a new page unexplained; only the arrival at another product had to be
told; the check asked only for a reason, and the review never looked at silent screens. Customer demos in Standard inherit it.
**Resolution:** silence is for clicks, not for screens; the point says what a thing adds to this story; a product switch is told on both sides; the check and the review question silent screens.
**Absorbed in:** AUTHORING-5, AUTHORING-14, AUTHORING-15, AUTHORING-33, AUTHORING-36, NARRATION-20, REVIEW-3, REVIEW-6, `factory/evidence/generate.js`, `factory/test/demos.test.js`

### L-97: A customer guide still showed the recording's world in long descriptions (2026-12-11)
**Cause:** missing check: texts over 160 characters were read by neither the context pack nor the leftover check, so "Customers in the insurance industry…" passed every check on an Almarai screen. Binding
them then turned the kept name "Customers" into "A custome": a kept value that starts a bound one was taken for that value typed partway.
**Resolution:** the leftover check of a customer guide reads whole descriptions; a kept value is never changed. The context pack does not list the long texts yet: the check names them.
**Absorbed in:** `factory/guides/context.js`, `factory/test/context.test.js`

### L-98: A screen rendered on an overloaded machine stays in the cache (2026-12-11)
**Cause:** engine gap: while several heavy jobs ran at once, two screens were measured before an open dialog appeared; the render cache kept that result, so later runs repeated it and it looked
like a change of the engine. Clearing the cache gave identical evidence again.
**Resolution:** none yet. Until then: do not run large extractions side by side; when evidence changes without a reason, clear the cache (`tidy --clear-cache`) and extract again.
**Status:** open

### L-99: The privacy gate of task discovery took product labels for people (2026-12-11)
**Cause:** engine gap: in the Administrator's user table, filter labels, role and group names look like people. `--fix` mapped them, and without a mapping the gate stopped discovery: the
`keep` list of the map worked for Demos only. (Compare L-12.)
**Resolution:** the gate passes over the exact texts of `keep`, and says how many there are. Whether `--fix` can propose fewer wrong mappings is not looked into.
**Absorbed in:** TASKS-6, `factory/content/privacy.js`, `factory/guides/tasks.js`, `factory/test/tasks-world.test.js`

### L-100: The world check rejects readable names for camelCase test names (2026-12-11)
**Cause:** check error: any camelCase text counts as a technical name, so "testDomain" → "Fraud Prevention" is an error, and coverage does not list such a value. Related: the check compares worlds of one
product although no organization scope is declared, and then asks for a text that names the other world's organization.
**Resolution:** none yet; three known errors remain in the world of `cdgc-glossary-hierarchy`. They do not stop guide creation or the build.
The camelCase part is absorbed in L-139 (2026-12-14: BUSINESS-CONTENT-14, `nameForm`; a business name is classified by its field, not its spelling, and coverage lists such a value).
**Status:** open (the organization scope of world comparison only)

### L-101: Discovery took a page counter for unfinished work (2026-12-11)
**Cause:** check error: "of 42 items" appears on a list and counts as a progress marker, so a task could not end on that list's later screens.
**Resolution:** closed by L-137 (2026-12-13): a marker must be a text a persistent label gains and loses; a list counter is content. The task `Create a user role` had ended at step 48 as a workaround.
**Absorbed in:** `factory/guides/tasks.js` (`analyze`); test in `factory/test/tasks-world.test.js` (L-137)

### L-102: Private values outside the mapped texts (2026-12-11)
**Cause:** engine gap: the labels of the author's marks in a guide's internal `signals.json` keep the recorded name; a person-like "Created By" user name and the organization's ids were not detected; one
map can give only one replacement e-mail address.
**Resolution:** values masked by hand for this recording; the built guides show none of them. The engine is unchanged.
**Status:** open

### L-103: A generic guide's tasks showed unrelated entities (2026-12-11)
**Cause:** standard and check gaps: one recording world excused a guide from the entity plan; the link detection knew only glossary fields, so roles and groups chosen by check box passed unseen; nothing
checked that an asset is not shown before its task creates it, nor that a planned name repeats an unbound one. The session saw the mismatch and reported it as a recording limit.
**Resolution:** dependent tasks always need the plan; dependencies come from asset identities and product concepts; three new checks stop the build.
**Absorbed in:** COMPOSITION-34, COMPOSITION-52, COMPOSITION-55, COMPOSITION-77, INTENT-13, `factory/guides/context.js`, `factory/test/continuity.test.js`

### L-104: A guide context reset e-mail addresses (2026-12-11)
**Cause:** engine error: the context's map carried no e-mail setting, so the text engine replaced every address with the default one, also where the reference had set its own; the affected task could not be validated with any context.
**Resolution:** the overlay leaves addresses alone, because the reference's maps have already replaced them; the screen cache key tells the two settings apart.
**Absorbed in:** `factory/guides/context.js`, `factory/guides/guide.js`, `factory/test/continuity.test.js`

### L-105: A later task changed what an earlier task showed (2026-12-11)
**Cause:** engine error: a composed guide stored one copy of a screen that two tasks share, so the later task's personalized version replaced the earlier one. It was missed because each task was verified alone, not the finished guide.
**Resolution:** a shared screen that two tasks personalize differently is stored twice (composed guides and collections now share that code); verification reads the finished guide in order.
**Absorbed in:** `factory/guides/compose.js` (`mergeScreens`), `factory/guides/build-composed.js`, COMPOSITION-53 to 56, `factory/test/continuity.test.js`

### L-106: A hover label open during the recording stays on the screen (2026-12-11)
**Cause:** engine gap: a content map can change a captured hover label's text but not remove its box. In the stc demo one covers a few words of the highlighted definition (step 23).
**Resolution:** none yet; accepted by the user for this demo.
**Status:** open

### L-107: A cleared picture leaves its heading and an empty box (2026-12-11)
**Cause:** check gap: clearing a picture that shows other data (a chart of other countries, a gauge) leaves its heading, its space and any highlight on it; the build does not report it, and the pack does not say that a picture holds
text or years. The review found it.
**Resolution:** headings blanked and highlights moved by hand in the stc demo. The engine is unchanged.
**Status:** open

### L-108: Corrections after a first build disagree with the customer's world (2026-12-11)
**Cause:** engine design: the first build saves its names to the customer's world, so the review's corrections are reported as differences (11 warnings) until `customer adopt` is run.
**Resolution:** the approved stc mapping was adopted; the warnings are gone.
**Status:** open

### L-109: A cache that never hit on Windows (2026-12-11)
**Cause:** engine error: an id with a colon was used as a file name, which Windows silently stores elsewhere, so 41 runs had 0 hits and nothing reported it.
**Resolution:** such ids are stored under their hash.
**Absorbed in:** `factory/platform/memo.js`, `factory/test/memo.test.js`

### L-110: An author did the engine's work (2026-12-11)
**Cause:** gap in a check: `--check` did not show what the screens would say, so the author read engine code and wrote programs to find out; full-size screens made every build slow.
**Resolution:** `--check` writes `check.md`; the pack says how the content map is applied and has the pictures ready; demos are personalized in packed form, as guides already were.
**Absorbed in:** `factory/demos/customize.js`, `factory/demos/content.js` (`leftovers`), CUSTOMER-DEMO-19, CUSTOMER-DEMO-22, `.claude/agents/factory-author.md`, `factory/test/store.test.js`, `factory/test/demos.test.js`

### L-111: A test wrote into the engine the other tests were reading (2026-12-11)
**Cause:** test error: the fingerprint test put probe files into `factory/`, so a test running at the same time sometimes listed a file that was gone when it read it ("world coverage" failed now and then).
**Resolution:** the probes go into a private copy of the engine; eight full runs in a row pass.
**Absorbed in:** `factory/test/memo.test.js`

### L-112: A reused path lookup must be cheap (2026-12-11)
**Cause:** engine error, found in validation: looking for an item's product folder on every path made the library search of 300 references slower than before the change.
**Resolution:** the lookup is remembered for the run, and the search reads the library once instead of twice (1.2 s; 1.8 s before the change).
**Absorbed in:** `factory/platform/paths.js`, `factory/library/library.js`

### L-113: A command written into a brief was never run (2026-12-11)
**Cause:** engine error, found in validation with a real reference: the authoring brief is written from a private copy of the recording, so the search command it gave the author named a folder that is not an item and would have been refused.
**Resolution:** the brief names the recording itself.
**Absorbed in:** `factory/demos/brief.js`

### L-114: Product names do not identify a product's documentation (2026-12-11)
**Cause:** platform gap: with several Knowledge Bases installed, choosing by words mixes vendors ("Customer 360"), and one vendor's documentation describes connectors to another's product.
**Resolution:** the item decides which Knowledge Bases are searched; a connection to another product is described as a connection.
**Absorbed in:** `factory/cli/knowledge.js`, `factory/knowledge/guard.js`, PRODUCT-DOCS section 6, `factory/test/knowledge.test.js`

### L-115: A product that shows its user only as an avatar (2026-12-11)
**Cause:** gap in the privacy detection (L-89 again): the signed-in person appeared only as an avatar (a name label whose text is its own initials), the login e-mail on fewer than half the screens and the login abbreviated from the name (first initial and surname), so nothing was found; two full `reference` runs and a search by hand cost 17 minutes.
**Resolution:** an avatar on most screens counts as the signed-in person when it is linked to the login (its user name, or an abbreviated login), or, without a linked login, when it also appears where the product names people (Created By, the user menu); its initials are replaced as an exact value, and a longer token or link host that carries the login is replaced too. Detection reads the packed screens' text and renders only six sample screens, so a first run no longer renders every screen for it.
**Absorbed in:** `factory/content/privacy.js` (`detect`, `abbreviatedLogin`, `sampleEvidence`, `--detect`), `factory/cli/demos.js` (`privateMap`), `factory/test/privacy.test.js`

### L-116: The same screen was loaded three to four times per reference (2026-12-11)
**Cause:** engine inefficiency, measured on a heavy recording (45k elements per screen): privacy detection, evidence, signals and the brief's pictures each loaded every screen in their own browser page, with every picture inlined, and the sanitized copy was written expanded (1.2 GB).
**Resolution:** screens are rendered in their packed form (the renderer serves pictures and fonts from the parts, with the capture's own security policy widened only for them; 63 of 63 screens give identical inventories); the brief's pictures, regions and signals share one page load per screen; the sanitized copy is packed (44 MB, identical screens); the import no longer builds a playback page nobody reads.
**Absorbed in:** `factory/capture/render.js` (`served`, `load`, `after` jobs), `factory/evidence/extract.js`, `factory/evidence/signals.js` (`jobs`), `factory/evidence/anchors.js` (`renderJobs`), `factory/demos/screens.js`, `factory/demos/brief.js`, `factory/demos/discover.js`, `factory/demos/customize.js`, `factory/guides/guide.js`, `factory/content/privacy.js` (`sanitized`), `factory/cli/demos.js`

### L-117: A correction resumed an author whose cache had expired (2026-12-11)
**Cause:** workflow cost: the review's findings reached the author seven minutes after it finished, so its whole 288k context was written again for a one-step fix, and the browser check ran only after the corrections, so its finding needed a second round.
**Resolution:** the browser check runs beside the independent review and its issues join the one correction round; local fixes go to a fresh correction author given only the steps concerned and their chapters (continuity); structural changes stay with the author; rechecks get only the changed steps. The default brief leaves out what the story never used (rows further down, what appears next, the page as a whole), which stays in `brief-full.md` with the full-size pictures.
**Absorbed in:** `.claude/skills/new-recording/SKILL.md`, `.claude/skills/customer-demo/SKILL.md`, REVIEW-9, `factory/demos/brief.js`, `factory/platform/metrics.js` (active time, cold resumes)

### L-118: A browser check walked a whole heavy demo for one changed sentence (2026-12-11)
**Cause:** engine inefficiency and a timing flaw: the check's result was keyed by the whole page, so one changed step walked all 71 steps again; with four pages on 45k-element screens, the call that starts the settle wait blocked for up to 12 s before its timer began, and a hidden highlight was found only by this check, after the review.
**Resolution:** the check stores each passed step under its own key (with its neighbours, the shell and its screen) and walks only what changed, with a result equal to a full walk (an injected defect was found by both); a busy page no longer counts against the settle time; heavy demos use two pages. `--check` warns when an explained row would be mostly cut off, and the review marks steps whose explained element is not in view.
**Absorbed in:** `factory/runtime/check.js`, `factory/runtime/settle.js` (`arm`), `factory/runtime/built.js`, `factory/demos/review.js`, `factory/evidence/generate.js`, `factory/test/generation.test.js`

### L-119: The review and the check judged "in view" in different windows (2026-12-12)
**Cause:** engine inconsistency: the review pictured steps at 1536×760 and the browser check walked them at 1512×860, so the review flagged three steps of an approved reference that the check passed.
**Resolution:** one validation window (`WINDOW`, 1512×860) for the check, the review and the generator's visibility warning; the review now flags none of them.
**Absorbed in:** `factory/runtime/built.js`, `factory/runtime/check.js`, `factory/demos/review.js`

### L-120: A reachable Focus Marker was replaced because it lay below the screen (2026-12-12)
**Cause:** standards conflict plus an evidence gap, found on the AI Governance recording. AUTHORING.md preferred highlights "without scrolling" and AUTHORING-43 did not rank a mark above that, so the author let visible metrics stand in for the marked F1 Score chart, which the player could scroll to. The evidence gave an off-screen mark only a bare label (no values, no picture), and a large region that starts on screen (Model Properties, 47% in view) was classified `hidden` and briefed as "cannot be highlighted". The review accepted "below the visible area" as a reason, and a later correction narrowed the substitute further without bringing the mark back.
**Resolution:** a mark is strong guidance, with or without a note: a reachable mark is highlighted, itself or through its own area, and is replaced or left out only for a reason the evidence supports (being off screen is not one; neither is a captured value `data_findings` avoids). The extractor tells partly visible regions apart (`reach: partial`) and gives off-screen marks their content in the same page load; the briefs say where each mark is. One shared classification drives a build-check warning for every reachable mark no step highlights and a per-mark list in the review, where the reviewer judges contextual use, substitution or omission. Regression on the recording: Model Properties hidden → partly visible; F1 carries its value; the 18 marks classify as 6 highlighted, 7 through their own area, 5 not highlighted (the two regression cases among them); extraction overhead within noise (cold 20.9 s → 21.6 / 23.0 s, same 43 page loads). **Independent end-to-end validation (2026-12-12, visually approved by the owner):** a fresh generation of the owner's re-recording in a new session (`cdgc-ai-governance-regulation`, 43 screens, 18 marks) highlighted all 18 marks with their own element (regression run: 6 highlighted, 7 through their area, 5 not highlighted); the build check reported no unhighlighted mark and the independent review (REVIEW-11) found none substituted or omitted, including the off-screen F1 chart (the player scrolls to it). The review raised no **must**; measurements in VALIDATION-BASELINE. Closed.
**Absorbed in:** AUTHORING-43 (and the evidence note before AUTHORING-1), GUIDING-62, REVIEW-11, REVIEW-9, `factory/evidence/extract.js` (version 3), `factory/evidence/lookup.js` (`markReach`, `markLine`, `markUse`), `factory/evidence/generate.js`, `factory/demos/brief.js`, `factory/guides/guide.js`, `factory/demos/review.js` (`markReport`), `.claude/skills/new-recording/SKILL.md`, `factory/test/pxcap.test.js`

### L-121: A customer demo kept the source world's configured model and regulation (2026-12-12)
**Cause:** standards gap and engine inefficiency, found on the first customer demo generated with the modes (an executive demo of a regulation-driven reference, "MoT hybrid"): the customer's story was told over a hybrid screen set. Seven standards causes: a configured model (custom attributes, a custom role) was kept by rule as if native; records were not adapted whole, so one record mixed two worlds; column names were kept by default; no decision on the regulatory and business frame; the reference's opportunity notes were read as binding; product knowledge was not used to decide what is configurable; the review did not check contextual coherence. Six engine causes: an unscoped flat pack (347 KB, read whole); no way to replace a multi-text element; leftovers reported only; a slow check memo (12 to 15 s warm); no text search; and workflow cost (resumed big-context corrections, a wrong brief path, two builds per round, stale skill citations, no per-round telemetry). Generation took 26 min after approval, 12.0M subagent tokens and four full builds.
**Resolution:** PERSONALIZATION-4 has four classes and a configured model is adapted only under PERSONALIZATION-16 with a basis from knowledge (PRODUCT-DOCS-21); records are adapted whole (-15), uncertainty is resolved by reusing verified knowledge, then one targeted search (-17); technical metadata and the frame are personalized (-18, -19, CUSTOMER-DEMO-83, no extra question); source-world texts on shown screens are listed for review (-20); the modes decide coverage, not quality (CUSTOMER-DEMO-63, 67); the review checks contextual coherence (CUSTOMER-DEMO-70). Engine: split pack read plan-first, `customer find`, multi-text replacement, per-screen check memos with worker threads, one build per round, targeted correctors, per-round telemetry. Measured on a bench copy: `--check` warm 12 to 15 s → 1.1 to 1.3 s, full build 28 s → 17 s, output byte-identical; reading size fell only 9% (VALIDATION-BASELINE).
**Validation so far:** a read-only classification exercise by a fresh author on the five MoT examples found no contradictions and the same conclusions on three; the two open cases led to PERSONALIZATION-16 (class by elimination with both citations; per-field outcome; weigh a rename that spreads across most screens) and PERSONALIZATION-19 (what keep, add and adapt may change; add is text only).
**Absorbed in:** PERSONALIZATION-4, -15 to -19, CUSTOMER-DEMO-83, PRODUCT-DOCS-21, `factory/demos/customize.js`, `factory/demos/content.js`, `factory/demos/packfiles.js`, `factory/content/text.js`, `.claude/skills/customer-demo/SKILL.md`. Accepted on 2026-12-12: the owner's fresh regeneration (r002) for quality and personalization depth; its generation time is L-122. Technical validation passed on 2026-12-12 (234 tests, identical build output, before/after benchmarks in VALIDATION-BASELINE).

### L-122: Customer generation is bound by sequential AI output, not by the engine (2026-12-12)
**Cause:** architecture and workflow, found by the owner's end-to-end regeneration of the MoT demo (L-121): the quality was accepted, but generation took 41 min after approval. The wall-clock is the AI's sequential output, about 106 tokens/s; tool time is about 10%. A validated Demo Reference carries no reusable world intelligence (no recording business world, 9 personalization notes), so every customer generation rediscovers the recorded world (scripted text searches), decides customer-independent facts again (configurability with citations), writes every surface form as an exact string (538 entries; glued, truncated and technical forms), and detects leftovers only by review, which costs a correction round. The earlier measures optimized tool time and the reading size (L-121), not the critical path.
**Resolution:** implemented 2026-12-12 (Phases 1 to 3, approved): the business world of a demo recording (SAMPLE-CONTENT-21 to -23, `kind: "demo"`) is prepared once after `reference --generate`, by parallel authors (`world.js --part k/n`, `--check --part`), from the reference's own screens, and travels in bundles; `customer pack` requires it and writes `pack/world.md` and `pack/prose/P<k>.md`; the customer map is written by identity and ref by a world designer, a story author and prose authors side by side (CUSTOMER-DEMO-86); the engine expands it, derives technical and composite forms, refuses world texts left as captured (CUSTOMER-DEMO-87) and warns on broken name order. Also fixed: a shown sentence that begins a long value takes the whole translated sentence (content/text.js). Focused validation V0 passed on a benchmark copy (VALIDATION-BASELINE, 2026-12-12).
**Absorbed in:** the simplified workflow of L-123 (CUSTOMER-DEMO-86, -87), accepted end to end on 2026-12-13 (benchmark QA cycle, VALIDATION-BASELINE): three Zain KSA demos of a second recording visually approved, 10.7 to 13.8 min of generation (approval to the final build; session totals in VALIDATION-BASELINE).

### L-123: The world-backed customer workflow hid the configuration and added layers instead of removing them (2026-12-12)
**Cause:** workflow and pack design, found by the owner's V1 run of L-122 (MoT, 50 min after approval, against 41 for L-121 and 26 before): the configurable EU AI Act evidence section was kept and explained instead of adapted to SDAIA as in the approved L-121 r002. The demo world already held the 366 configuration texts, but `pack/world.md` never showed them to an author; the completeness gate refused every untouched world text, so authors wrote hundreds of keep-with-reason lines for neutral content (535 keeps, 76 KB), AI-written exact composites (84 KB) and a completeness round; and the main session's brief turned the world designer's "intentional keep" into the reviewer's premise, which switched off the coherence check for that section. A bounded proof (P1 to P3, VALIDATION-BASELINE) showed that a record-owned part with the configuration written by one author matched r002 (40/40 configuration, 12/12 evidence) in about 5 min, against 42k to 100k output tokens per record group in V1, but also that a source-terms gate alone does not find a record that contradicts itself.
**Resolution:** implemented 2026-12-12 (approved simplification): the world is divided by record into `pack/parts/U<k>.md` (whole records, glued texts, the configuration that carries the source world in part 1; related records together; one part for a small world); the core names, and an adapted frame's key labels, are settled in the brief (request `names`) and applied by the engine to every translated text; configured entries replace whole texts and a record's own value is scoped to its pages; new record names reach every translated text; the gate refuses only texts that carry the source world (the world's `terms`, its new optional `frame_terms` when the frame adapts, also inside identifiers and derived forms) and lists the rest for review; `--check --part <k>` gives each author its own list. Removed: the world designer, the prose split, keep-with-reason for neutral content, the completeness round and the fresh-corrector default (the reviewer or main session fixes local findings; material changes get a targeted recheck). CUSTOMER-DEMO-86, -87, -70 and the content-map rules consolidated (42 to 50 and 60 to 62 merged into 43, 45, 46, 62). Fixed on the way: a name field is linted as a name; a translation is not blamed for the form of the text it translates; `--part` is forwarded by the CLI. Focused validation on a scratch copy (VALIDATION-BASELINE, 2026-12-12 "L-123").
**Absorbed in:** CUSTOMER-DEMO-86, -87, -70 and the customer skill; `customer pack` (record-owned parts, brief `names`), `customer build --check [--part <k>]` (flagged-only gate). End-to-end acceptance, benchmark QA cycle (2026-12-12/13, VALIDATION-BASELINE): the fresh MoT run took 26 min 27 s after approval (12.9M subagent tokens, against 41 min / 22.9M for L-121 and 50 min / 38.3M for V1), its EU evidence section adapted; the owner reviewed it visually and accepted its overall quality with reservations about configuration personalization (kept in the ROADMAP backlog); it was removed with the benchmark workspace. The same workflow on a second recording (`cdmp-cdgc-marketplace-governance`) produced three Zain KSA demos (Executive, Full Product Journey, Technical Deep Dive), visually approved by the owner on 2026-12-13.

### L-124: A recorded entry was typed on a screen already scrolled past it (2026-12-12)
**Cause:** player defect (runtime), found by the owner on the first Data Marketplace reference (`cdmp-cdgc-marketplace-governance`, checkout): a recorded entry is typed on the screen captured after the click, which is the screen as it was after the typing, often already scrolled on to the next control (here the main panel 213 px down to Continue). The player opened that screen at its captured scroll, so the view jumped before the text was written; its intended view only corrects a field that is out of view, and the field was still visible. The browser check judged settled steps only and never compared the view during the typing with the view of the click.
**Resolution:** the typing starts in the view where the field was clicked (scroll positions carried by capture id and set before the screen appears, used only when that view shows the field fully), and once the text is complete the demo moves smoothly to the screen's intended view (`demo-runtime.js`: `typingView`, `intended`, `autoType`). Detection: the presenter journey checks every recorded entry and fails when any panel leaves the view of the click, or the field moves, before the text is complete; proven to fail on the previous player and pass on the fix. The approved `cdgc-ai-governance-regulation` behaves identically (probe and full check); 245 tests pass. The owner's review also narrowed step 52's highlight to the two certified rows (content only). Visually accepted by the owner on 2026-12-12.
**Absorbed in:** `factory/runtime/player/demo-runtime.js`, `factory/runtime/themes/presenter/check.js` (journey "the screen stays still while an entry is typed"), docs/contracts/demo-experience.md (Typing), docs/architecture/SOLUTION-GUIDE.md 2.1.4.

### L-125: The Task Discovery Review approval was asked as plain text (2026-12-12)
**Cause:** skill gap (UX), found by the owner while processing the guide recording `cdgc-guide-part-1`: the new-recording skill and TASKS-20 to -22 say to show the consolidated plan and confirm only after the user answers, but name no question form, so the approval was asked in plain text at the end of the reply. Elsewhere, decision points (products, purpose, authorization) use `AskUserQuestion`, which is easier to spot and answer.
**Resolution:** none yet: queued for the maintainer to assess (proposal: ask the plan approval with `AskUserQuestion`, approve / change, with the plan summary shown before it). No engine or skill change during this test.
**Status:** open

### L-126: The private-data check missed a display name whose user name it had replaced, and one initials entry stood for two people (2026-12-12)
**Cause:** missing deterministic check, found on the guide recording `cdgc-guide-part-1`: `guide discover --private-check --fix` replaced the user name `falharbi` but not the same person's display name "Fatimah Al-Harbi" (stakeholder dialog and result screens, initials "FA"), and then reported "no uncovered value". It also mapped the initials "MQ" to "RP" once for two different people (the signed-in user and another stakeholder), so avatars showed initials that matched neither synthetic name. Found by the guide authors, not by a check.
**Resolution:** content fix for this recording only: the recording's private map and the four guide copies got "Fatimah Al-Harbi" → "Dana Moreno", "FA" → "DM" and "MQ" → "AR", and the Domain guide keeps element entries for the second "MQ" person (MC). Proposed for the maintainer: when a user name is mapped, also find the display name that goes with it (same row or same stakeholder entry); derive initials from the synthetic name, and flag initials that stand for more than one mapped person. No engine change during this test.
**Status:** open

### L-127: Small inconsistencies found while authoring the cdgc-guide-part-1 guides (2026-12-12)
**Cause:** check and standard gaps reported by the four guide authors: (1) the writing check warns "task title repeats the product name" on a title WRITING-7 explicitly allows ("Sign In and Open Data Governance and Catalog"); (2) the brief prints `knowledge search --for guide-reference:<id>`, while `evidence` and `knowledge read --for guide:<id>` disagree on the form; (3) a shared subtask from TASKS (for example steps 54–58) can conflict with the group rules (a group may not cross a page change, at most 6 actions), and neither standard says how a subtask maps onto groups; (4) the world check refuses readable names for camelCase test names (as L-100), so task names had to go into each guide's content map; (5) the check warned that a choice was "preselected" when it was the learner's own click on the previous step; (6) `library meta --check` reports "concept metadata not assessed yet" until all four fields (concepts, creates, requires, roles) are written, without naming the missing one.
**Resolution:** none yet: queued for the maintainer to assess. No engine or standard change during this test.
**Status:** open

### L-128: A customer demo skipped the interactive guides question because a filtered library listing showed no Guide References (2026-12-12)
**Cause:** skill gap and misleading output, found by the owner on the Zain KSA Technical Deep Dive: for discovery question 2 the session ran `library --demos`, whose header counts only what the filter keeps ("2 Demo References, 0 Guide References"). It read the count as the whole library, skipped CUSTOMER-DEMO-76 ("no Guide Reference covers anything the demo shows") and wrote in the brief that the library had none, while four validated Guide References were there (Sign In, Create Glossary Domain, Create Glossary Subdomain, Create Business Term). The skill names no command for checking guide availability before the question. The owner then chose to continue without guides.
**Resolution:** none yet: queued for the maintainer (proposals: the header of a filtered listing says what it shows, for example "showing Demo References only", or gives the full counts; the customer skill checks guide availability with `library --guides` before skipping the question).
**Status:** open

### L-129: The chapter menu showed product ids instead of readable product names (2026-12-13)
**Cause:** missing normalization and check, raised by the owner at the close of the benchmark QA cycle: a customer story's `chapters[].product` is free text that the engine passes through unchanged (`factory/demos/customize.js` chapter starts, `factory/demos/generation.js`). The Zain KSA Technical Deep Dive's story author wrote the ids `cdgc` and `data-marketplace`, so the player's chapter menu showed them. The Executive story's author wrote "Data Governance and Catalog" and "Data Marketplace", and the Full Product Journey inherited the reference's chapters. No standard says which form to use, and no check flags an id.
**Resolution:** none yet: queued for the maintainer (proposal: the build resolves a product id to the product's or service's display name from the ecosystem registry, `knowledge/ecosystems.json`, and `--check` warns about an unknown value; CUSTOMER-DEMO and the reference authoring rule name the display name as the form). The approved demo stays as it is.
**Status:** open

### L-130: The first Technical Deep Dive showed where technical-mode intelligence needs refinement (2026-12-12)
**Cause:** standard and pack gaps, found while generating and reviewing the Zain KSA Technical Deep Dive (`cdmp-cdgc-marketplace-governance`, mode technical, use-case-led; visually approved):
1. **Narration against visible values:** the story said BilledAmount "scores well" while step 30's lineage overlay showed 25% at the invoice source, and "the score has stayed low across runs" while the run table showed two 100% runs. Overlay and chart values are not in the pack's screen files (only in `evidence --visits`), so the author could not compare them. The reviewer found and fixed both.
2. **Configuration that contradicts an adapted frame:** cloud regions and hosts ("AWS - Europe - Paris", "ADLS Gen2 (US East)", an EU Tableau server) stay as recorded, because PERSONALIZATION-16 needs a documented basis to adapt configuration. A technical audience in a PDPL frame may ask about data residency. Neither the brief nor the presenter is told.
3. **Time estimate:** the build's per-cue time added about a minute to the author's own count (19 against 17.5 min). NARRATION-31 gives no figure the author can plan with.
4. **Search-query warning between parallel authors:** the warning that a typed query ("YoY") no longer matches the renamed results goes to the part author, but changing it breaks the story check (the narration quotes the query). Neither author can settle it alone.
5. **Name-restatement warning:** it flags a description fragment that is only the opening of a definition sentence.
**Resolution:** none yet: queued for the maintainer as Technical Deep Dive refinement (proposals: list the visible values of overlays and charts in the pack's screen files, and let the author or `--check` compare quality judgments with them; name configuration that conflicts with the frame in the brief's limits; a concrete per-cue time in NARRATION-31 or the build estimate in the pack; settle typed queries in request `names` or send the warning to the story author).
**Status:** open

### L-131: The browser check reports a settle timeout without naming the step (2026-12-12)
**Cause:** reporting gap in `factory.js check`: on the Zain KSA Executive Overview (once) and the Technical Deep Dive it reported "key ArrowRight: did not settle within 8 s"; on the Technical Deep Dive twice, on r001 and on r002, while all 57 steps were walked and 19/19 journeys passed. The issue names no step or screen, and no result file keeps the detail, so it could not be found or reproduced. The cycle counted 11 settle timeouts across its checks. The owner's visual review found no problem.
**Resolution:** none yet: queued for the maintainer (proposal: name the step, screen and action of every settle timeout and keep the check result next to the output).
**Status:** open

### L-132: The bundle lifecycle followed references instead of bundles (2026-12-13)
**Cause:** design gap, found by the owner when walking through the lifecycle of the published Customer 360 Foundation bundle: installation was keyed to reference ids, so a new recording
(a new reference id) left the old reference installed beside the new one, every changed reference asked for approval even when the user had not touched it, a reference could not be
removed, and the next version of an installed bundle could not be made from another workspace.
**Resolution:** D-P29: the bundle id is the identity; `library/bundles.json` records installed and removed bundles; installing follows the bundle (automatic update and withdrawal,
one question only for the user's own content or another bundle's version); `bundle remove|restore`, `library remove|restore`; next versions from installed bundles and `--after`
the Hub's version; privacy reviews recorded in `bundles/HISTORY.md`. Checks: five new lifecycle tests in `factory/test/bundle.test.js`; `doctor` resolves references through
an experience's retained copy.
**Status:** open (implemented under D-P29; closes with the owner's consumer lifecycle test)

### L-133: A customer demo from a prepared, imported reference took 49 minutes (2026-12-13)
**Cause:** measured in the MOHAP session (session logs, `runs.jsonl`, a benchmark copy of the workspace), five reusable causes:
- **Prepared data stayed behind.** A bundle installs the reference's content but not what is derived from it. The first pack therefore made the discovery renders, step pictures and per-screen texts itself: 156 s in the session, 63 s cold and 8.6 s warm in the benchmark.
- **Redundant processing.** The build rendered every screen for its content check with a scan argument the evidence extraction does not use, so the extraction rendered all 40 screens again.
- **Duplicated part validation.** Each part author's `--check --part` personalized every screen against the merged map, side by side with the others: 30–56 s each.
- **Stale context world.** The first build recorded the world before the review. Later builds never updated a replacement once it existed, and `customer adopt` read `content-map.json` without the parts in `content-map.d/`.
- **Names decided five times.** Request `names` held only the core names. Partner terms (Helixa) and identifier families (`sales_prediction_…`, `enriched_sales_…`, RetailCo) were split across parts, and each author chose its own version.

The orchestration and the reviewer were also slow: about 78% of the reviewer's 7.5M tokens came from 33 serial fix-and-recheck requests on a growing context, and `check` waited before the reviewer started. The 3–4× per-screen time against the L-123 benchmark comes from two factors. About 1.6× is content weight: a 30 MB demo against 19 MB. About 2× is the session environment (the benchmark build takes 91 s, against 191 s in the session) and is not reproducible: there was low background CPU during the benchmark, and Defender real-time scanning was active with no workspace exclusion.
**Resolution:**
- `customer prepare <reference>` derives once what every customer demo reuses. Reference generation runs it, and the customer-demo skill starts it in the background during discovery; bundle installation is unchanged. Benchmark: 56 s off the critical path, then the pack takes 8.7 s.
- The build's content render uses the evidence's own scan (`scanArg`). Evidence: 25.7 s → 7.2 s; build: 91 s → 74 s.
- `--check --part` checks the part's rules and texts without personalizing every screen: 3.5 s with five side by side.
- A build updates the context-world entries its own demo wrote (`demo` on each replacement); `adopt` expands the whole map, parts included.
- `pack` lists the names several parts would translate alone (`sharedNames`) and prints the author briefs.
- CUSTOMER-DEMO-70: the reviewer looks once, collects every finding, applies them as one batch and runs one `--check`. The reviewer starts as soon as the pictures exist, with `check` beside it.

**Absorbed in:** CUSTOMER-DEMO-86, 87 and 70; the customer-demo skill (prepare, shared names, author briefs, review start and batching); the test `context world: a demo's later build updates its own replacements and names, never another demo's` in `factory/test/context-reuse.test.js`; docs/contracts/identity.md (customer world `demo`).

### L-134: Customer demos represented the customer instead of being inspired by it (2026-12-13)
**Cause:** the standards let the narration use researched customer facts where they changed a step's meaning and let brief names map the recorded organization to the customer's name; the opening had to say in its own words that the data was illustrative. The Aramco and MOHAP demos therefore showed the customer's name in records and identifiers, its statistics in the opening and full persona names: content that could be read as the customer's real organization. The built page also carried the customer's name in its metadata.
**Resolution (D-P30):**
- One principle rule, CUSTOMER-DEMO-88, replaces the fact-use rules (CUSTOMER-DEMO-5, 37, 38, 45, 59; NARRATION-23) and applies to customer guides (COMPOSITION-50, BUSINESS-CONTENT-13).
- Detection, not author care: `factory/content/inspired.js` refuses the customer's name, aliases and identifier forms in the story and content map (`customize.js`) and in a guide context (`guides/context.js`); a persona with more than a first name is a warning. The pack gives research as background, never shown. The built flow carries no customer name.
- The template owns the illustrative statement (demo-experience.md); the first-step "illustrative" warning is removed. The template check confirms the statement and the actions are in view and the card clears the control.
- The existing customer demos and customer worlds were test artifacts and were removed (research profiles kept).

**Absorbed in:** CUSTOMER-DEMO-88, 26, 37; NARRATION-23; PERSONALIZATION-15; BUSINESS-CONTENT-13; COMPOSITION-50; `factory/test/inspired.test.js`; `factory/runtime/themes/presenter/check.js`; docs/contracts/demo-experience.md.
**Status:** closed (template visually accepted by the owner, 2026-12-13; confirmed by the visually approved Aramco demo of 2026-12-13: the customer name on no screen)

### L-135: Personalization gaps reached the reviewer instead of the authors (2026-12-13)
**Cause:** measured in the Aramco and MOHAP runs (reviewer 10.19M tokens and 9.7 min at Aramco, 70 requests, about 30 `customer find` calls and one edit per finding), five reusable causes:
- **Texts without an owner.** A part listed only records, glued texts that start with a record name, and configuration that carries the source world. Kept texts with frame terms (questionnaire section labels), search summaries with a record name inside and a record's own configured values belonged to no author; the gate did not check them either.
- **Brief names did not follow the brief.** `pack` matched an existing name by its record and ignored the new name, so a changed name needed a hand edit.
- **Literal "&amp;".** The recorded tenant stores some names with the code as text; the pack showed them as recorded, authors copied the code, and the screen showed it. The build only listed it for review.
- **Leftovers the check could not see.** Frame terms matched only as whole phrases ("EU Market Status", "Art 4a" passed); a translation that still named the source world passed; a story naming the recorded organization or a replaced frame term passed; a record value without a page of its own was only noted.
- **Review mechanics.** No owner lookup and no screen filter: each correction took a search and an edit, and the review list repeated the gate's findings (661 against 288 in validation).
**Resolution:**
- `pack`: one owner for every text that carries the source world (kept texts, frame labels, summaries with a record name, a record's own configured values); reports the unowned texts (0 on both references). Steps whose recorded narration names the recorded world or a replaced frame term are marked **[rewrite]**; brief names are owned by the brief (changed and removed on `pack` again, the earlier name kept in `was` and carried).
- Gate and lint: frame family for texts left as captured (leading abbreviation, numbered references); translations still naming the source world; unscoped record values refused; HTML character codes in new texts refused; story titles and narration checked (frame terms as written). Record names reach the story automatically.
- `customer fix <demo> <corrections.json>`: a review's corrections in one batch, applied in the owning file, ambiguous ones refused, one check. `customer find --screen S<n>`. `check.md` lists each finding once.
- Standard's story author reads only the screens of the steps it writes. Not changed: the build render cache; a correction that renames a record legitimately changes every screen through the sidebar's recent items, so the saving is in fewer rebuilds.

**Absorbed in:** CUSTOMER-DEMO-70, 85, 86, 87; the customer-demo skill; tests in `factory/test/world-demo.test.js` (frame family, gate, lint, brief name carry) and `factory/test/cli.test.js`.
**Status:** closed (confirmed by the owner's visually approved Aramco demo, 2026-12-13: review findings in one `customer fix` batch, no recheck; VALIDATION-BASELINE)

### L-136: Industry personalization stopped at the nearest neighbour of the recorded world (2026-12-13)
**Cause:** in the Aramco demo (AI governance reference, retail world, Full Product Journey) 28 of 39 AI use cases kept their recorded names and 9 moved to the nearest neighbour (fuel retail, site security); only 2 reached the energy core business (measured from the built demo). Reusable causes:
- **No owner of the inventory as a whole.** The brief settled about five core names by design; five part authors each translated their own records, under "same kind" and "Generic stays: a text that fits the customer as written gets no entry".
- **"Must change" meant "names the recorded world".** The gate and the part markers knew five tell-tale terms; "shopping", "checkout", "loyalty" or "underwriting" were invisible, and check.md called the rest "context-neutral content may stay".
- **Conservative pressures:** sort-order warnings (authors kept first letters), names of records outside a part left alone, recorded searches.
- **No industry criterion in the review**, and no industry mix in the brief.
- Cross-part findings followed from the same cause: about 9 of the reviewer's 19 fixes were shared names decided separately (identifier siblings, AIUC tags, a person).
**Resolution (D-P31):** the main session plans the industry portfolio in request `names` from `pack/world.md`, which now shows each record's screens and recorded profile; `pack` reports "Industry portfolio: n of m record names" and the shared names still open; a part file marks each renamed record ("write the record whole") and asks for the planned industry, not only the absence of source terms; the gate refuses a renamed record's own texts left as captured (a hybrid; shared generic texts exempt); check.md counts the record names kept as recorded, by type; the brief gives the industry mix in one line; the review checks industry relevance. Not changed: parallel authoring, one part for a small world, the review, D-P30.
**Absorbed in:** CUSTOMER-DEMO-11, 70, 86, 87; PERSONALIZATION-15; the customer-demo skill; `factory/demos/content.js` (`gate` `renamed`), `factory/demos/customize.js` (`recordNames`, part files, world index, pack report); test in `factory/test/world-demo.test.js`.
**Status:** closed (D-P31 accepted: the owner's fresh Aramco demo, visually approved on 2026-12-13, reached about 25 of 39 use cases in the energy core business against 2; VALIDATION-BASELINE. Follow-ups in the ROADMAP backlog, "Industry portfolio follow-ups")

### L-137: Discovery took an opened object's name for unfinished work (2026-12-13)
**Cause:** check error (real guide recording `cdgc-part-2`): a persistent marker was the last three words of any long header or navigation label shown on three or more consecutive screens. The name of a new process step ("…email notifications…"), shown in the navigation from step 208 to the end, became an "active progress marker", so the task "Create a process and its process map" could not end on its Process Map at step 222. The same cause is L-101 (a list counter "of 42 items"), and comment or description texts were markers too: 7 markers in that recording, none of them a state.
**Resolution:** `tasks.js` `analyze` keeps a marker only when it is a state: text that a persistent label gains and loses, so the rest of the label shows on its own on a screen where the text is absent ("<name> has unsaved changes" → "<name>"). In `cdgc-part-2` exactly the nine "has unsaved changes" runs qualify; names, counters and comments do not. The intended plan (T7 = steps 137–222) validates; the earlier rule refuses it. L-101 is closed by the same rule.
**Absorbed in:** `factory/guides/tasks.js` (`analyze`, exported for the test); test in `factory/test/tasks-world.test.js` ("discovery: a progress marker is a text a persistent label gains and loses …").

### L-138: A capture with Excel Online screens could not be imported (2026-12-13)
**Cause:** engine limit (real guide recording `cdgc-part-3`, 244 MB): the Excel stylesheet declares 82 web fonts for every language (CJK fonts of 10–27 MB each). The preview writer inlined all of them as data URIs, about 640 MB of text in one stylesheet of each of three screens, beyond the JavaScript string limit ("Invalid string length", `preview.js`). Only 20 faces are named by any style on those screens.
**Resolution:** the preview writer leaves out a `@font-face` that carries a file and whose family no other style text or attribute of the screen names (a browser never loads it, so the screen renders the same; conservative: any mention keeps it, a family written with CSS escapes is kept), and encodes a file as a data URI only on first use. `cdgc-part-3` imports: 121 steps, 106 targets, no missing files, the Excel screens 19.6 MB, 105 s, peak memory 1.1 GB; a browser check of an Excel screen finds none of its 29 used families among the 82 left out, and no font errors. The 117 other screens lose nothing. Not changed: the packed store, the offline page, bundles.
**Absorbed in:** `factory/capture/preview.js` (`usedFamilyTest`, `dropUnusedFaces`, `lazyDataUris`); test in `factory/test/pxcap.test.js` ("preview: a web font whose family no style on the screen names is left out …").

### L-139: Business names written in programming form ("refiningOperations") (2026-12-14)
**Cause:** reusable cause at the source, not in personalization. The guide recording `cdgc-part-1` typed throwaway names (`testDomain`, `testSubdomain`). The world check decided "technical identifier" from the spelling alone (any camelCase, snake_case or UPPER_SNAKE value) and refused a mapping that changed that form, so the general worlds of `cdgc-part-1/2/3` named a domain `salesPerformance` and a subdomain `branchSales`. Four Guide References taught those names as typed values, searches and parent choices, and the Aramco customer guide copied the form (`refiningOperations`, `crudeProcessing`), which also entered the Aramco customer world. No standard said how a name is written, and SAMPLE-CONTENT-8 ("preserving its format") read as "keep camelCase". The first corrected name, "Branch Sales", also repeated the subdomain's own alias.
**Resolution:** BUSINESS-CONTENT-14: the form of a value follows the asset type and the field it fills, never the recorded spelling (business names in words, technical identifiers in their system's convention, codes in their pattern); BUSINESS-CONTENT-11, SAMPLE-CONTENT-8 and CUSTOMER-DEMO-62 clarified. One shared check, `nameForm` in `factory/content/business-content.js`, used by the world check (the source: a business name in programming form is refused unless declared `technical`), the guide context check and the customer demo content check (refused when the baseline is in words; a review warning when the baseline is itself in programming form); world coverage treats a programming-form value typed into a business field as business content; the world check warns when a name repeats an alias of its own asset. Content repaired: the three worlds ("Sales Performance", "Branch Performance"), four Guide References refined (business domain, subdomain, business term, metric) and one rebuilt (bulk import), the Aramco guide (r002: "Refining Operations", "Crude Processing") and its customer world (superseded pairs removed).
Then, approved by the owner (2026-12-14): the naming class is semantic (`naming`: business | technical | code), resolved by `world.js` `namingOf` from the entry's declaration, the asset's identity, or the product concept of its field or asset type (`naming` added to the 43 asset-type and attribute concepts of the five products); field-word lists and spelling-based classification removed; world coverage no longer skips a typed value for its spelling; demo map expansion carries the class; the guide context pack shows it. The three approved customer demos declare their identifier stems and technically named models and data sets (`naming: technical` on 19/22/19 brief names and map entries): 0 naming messages, checks pass.
**Absorbed in:** BUSINESS-CONTENT-14 (with BUSINESS-CONTENT-11, SAMPLE-CONTENT-8, PRODUCT-DOCS 5, COMPOSITION 7, CUSTOMER-DEMO-62 and the brief `names`); `factory/content/business-content.js` (`nameForm`), `factory/content/world.js` (`namingOf`, world check, coverage, alias warning), `factory/guides/context.js`, `factory/demos/content.js`, `factory/demos/customize.js`, `factory/knowledge/concepts.js`; tests in `factory/test/world.test.js` ("name form: …", "naming class: …", "naming class travels: …").

### L-140: A one-word name changed the product's own labels; a record picture stayed (2026-12-15)
**Cause:** reusable. (1) The industry portfolio renamed the marketplace categories "Product" and "Customer" by their bare words. The engine applies a word-level entry to every text, so it also changed "Product 360", "Data Product Summary" and "Show Preview" (read "Materials 360", "Data Materials Summary", "Show Materials"), and no check compared a replacement with the product's own text. (2) The context's world only grew: the wrong mappings of the first build were remembered and reused by every later build, so removing them from the request changed nothing. (3) A data image entry with `"screens": []` applied to no screen and its "not found" notice was one warning among 50; the pictures of a TV and a dashboard of the retail recording stayed in an energy demo, and the standard gave the decision to nobody before review.
**Resolution:** CUSTOMER-DEMO-89 (new) and CUSTOMER-DEMO-86: a word-level entry never reaches the product's own text, decided by the element's role and by who owns the text (`content/native.js` `productText`: a UI element of the evidence or a native concept label that no record of the business world owns), not by a word list; `--check` and the build refuse it with the entry, the text and its screens. Scoped entries (`asset` and `field`, `match: exact`) and `class: configured` with a basis stay the way to change a name or a configurable label. The context world keeps only what the building demo's latest build produces (`world.js` `recordCustomer` and `recordScreens`, option `prune`): its own earlier entries it no longer uses are removed, another demo's entries and the user's `adopt` are never touched. PERSONALIZATION-9: a picture of a record of the source world is decided (`empty` or `keep` with a reason); the build refuses an undecided record picture, an entry of another shape, an empty `screens` list and an `empty` entry that matched no picture (`text.js` `imageRuleErrors`); the reviewer looks at the rendered pictures (CUSTOMER-DEMO-70).
**Absorbed in:** CUSTOMER-DEMO-86, CUSTOMER-DEMO-89, CUSTOMER-DEMO-70, PERSONALIZATION-9; `factory/content/native.js` (`productText`), `factory/content/text.js` (`imageRuleErrors`), `factory/content/world.js` (`prune`), `factory/demos/customize.js` (`productTextErrors`, image decisions); `factory/test/product-text-guard.test.js`. Not changed here and still open (backlog): a rename that keeps the recorded length cuts a title mid-word without a warning; `--check --part` needs the story file.

### L-141: No existing customer demo can be rebuilt since L-140 (2026-12-18)
**Cause:** process: found by the P0 regression baseline of the Implementation Playbook phase, on a temporary copy of the workspace. L-140's new build errors became errors at once, without the library sweep that a new validation rule needs first (SOLUTION-GUIDE 6.1, "a new validation rule starts as a warning"). Every one of the seven customer demos built before 2026-12-15 is refused by `customer build`: five by CUSTOMER-DEMO-89 (four by the same entry, `sales_forecast_model`, which also changes the heading "sales_forecast_model - Version 34" of the shared reference; one by a record name inside a product message), the two others by the picture decisions of PERSONALIZATION-9 (`--check` passes; the full build stops). Their built pages are intact; only a rebuild, refinement or `rebuild all` fails. The owner regards these demos as historical test outputs; they are not repaired in the playbook phase.
**Status:** open

### L-142: A refined Guide Reference keeps an out-of-date manifest (2026-12-18)
**Cause:** engine gap: found by the P0 baseline. The four Guide References refined for L-139 (business domain, business term, metric, subdomain) have a `manifest.json` whose `entry_sha256` predates the rebuilt `guide.html`; the refinement path rebuilds the page without rewriting the manifest. Manifests also keep the hashes of required worlds, customer worlds and concepts from their last build, so later changes to those show as drift although the pages are unchanged. `doctor --fix` rewrites them; nothing was changed.
**Status:** open

### L-143: The browser check reports private data in an approved composed guide (2026-12-18)
**Cause:** to be classified: found by the P0 baseline. `factory.js check` on the Aramco composed guide `business-glossary` (byte-identical to the approved output) reports "private data still in 22 part(s)", one 16-character value. Not investigated, as the content is a historical test output; the privacy rule and the guide composition path are the places to look.
**Status:** open

### L-144: The C360 Foundation Reference Demo fails three journey checks (2026-12-18)
**Cause:** to be classified: found by the P0 baseline. `factory.js check` on `c360-foundation-readiness` (installed from a bundle; rebuilt byte-identical) passes every step but 16 of 19 journey checks: a click on the control does not lead on, Previous does not return to the last explanation, Next does not carry out the click (stop 2). It reproduces alone. The EU AI Act Reference Demo passes all 20.
**Status:** open

### L-145: One style name for two meanings broke the layout after an interaction (2026-12-18)
**Cause:** reusable, found in the owner's review of the P2 playbook. The state class that marked a completed step in the step track was also the name of the "journey complete" box, so "Mark as complete" turned the track's Wrap up item into a tall tile over the content. The same collision appeared twice more while validating (the Case File legend collapsed the start button; a fit routine shrank the current step to 16px). The browser check only looked at freshly opened views, never after an interaction.
**Resolution:** state classes are namespaced in the playbook theme. The playbook browser check (`runtime/themes/playbook/check.js`) checks the layout of every view at the top and scrolled to the bottom, and again after each interaction of the journey (mark complete, undo, reload, dialogs, the Case File, resizing): no overlapping regions, nothing outside its region, no sideways scroll, no control smaller than its content, a stable frame.
**Absorbed in:** `factory/runtime/themes/playbook/` (theme and check). A check of a runtime looks at states after interactions as well as at first render.

### L-146: Progressive outcomes pointed at the container, not the contribution (2026-12-18)
**Cause:** reusable, found in the owner's review of the P2 playbook. The worked example summarized the later parts of a block by its earliest later step ("+ 2 more values in step 2" when steps 2 and 3 each add one), and "This step adds" brought the top of a block into view, so a new row deep in a long table stayed out of sight. Both described the block instead of the elements and the step that adds them.
**Resolution:** the placeholder is derived per element and lists every step ("+ 2 more values: 1 in step 2, 1 in step 3"; origins as "Steps 1 and 3"); opening a step and "This step adds" bring the step's first new element into view, under the block's title, which stays pinned at the top of the sheet. The browser check compares every placeholder with the data, requires the first new element of each step to be in view, and follows "This step adds" to the deepest contribution in the playbook.
**Absorbed in:** `factory/runtime/themes/playbook/theme.js` (`laterText`, `stepsText`, `showAdds`), `theme.css` (pinned block titles) and `check.js`.

### L-147: A simulation hidden while it loads never settles (2026-12-18)
**Cause:** reusable, found while building Practice Mode (P3). The practice guide's frame was kept invisible (`visibility: hidden`) until the guide reported that it was ready. Browsers throttle the rendering of a hidden cross-origin frame, so the guide's cursor animation never finished and its settle signal never came: Practice Mode waited until its timeout.
**Resolution:** the frame is always visible and a loading layer covers it until the guide is ready. The browser check opens practice in every playbook that offers it and fails when it does not become ready.
**Absorbed in:** `factory/runtime/themes/playbook/theme.css` (`.pmframe`, `.pmload`) and `check.js` (`practice()`).

### L-148: A new authoring field reached the author before its contract (2026-12-18)
**Cause:** process, found by the P3 authoring subagent. The engine began to require request.json `practice` for practice links while docs/contracts/playbook.md did not yet describe the field or the step's `practice` object, so the author could only learn them from the check's error messages.
**Resolution:** the contract (section 5) and PLAYBOOK-12 to PLAYBOOK-15 now describe guided practice. An authoring brief for a field the engine is adding names the field and points to the contract section in the same change.
**Absorbed in:** `docs/contracts/playbook.md` section 5, `factory/standards/playbooks/PLAYBOOK.md` section 5.

### L-149: The sheet measured a row while it was still sliding in (2026-12-18)
**Cause:** reusable, found by the browser check on the first real CDGC playbook (P3). On a step change the rows a step adds enter with a short animation that starts 4 px lower. The sheet computed where to scroll from the rows' on-screen position at that moment, so after the animation the first new row sat 4 px under the block's pinned title. Opening the step directly has no animation and was right, so the synthetic fixtures never showed it.
**Resolution:** positions in the sheet are measured where an element rests, without its own entrance translation. Measurements that drive scrolling never read an element mid-animation.
**Absorbed in:** `factory/runtime/themes/playbook/theme.js` (`secTop`, `shiftY`); the browser check's walk (step by step at several window sizes) already detects it.

### L-150: Seven authors each invented their own access design (2026-12-19)
**Cause:** reusable, found by the Northgate technical review (P4). The scenario named groups and people but no access model, so the phase authors assigned stakeholders, cloned roles and granted permissions independently: two owner stakeholder roles, a person assigned under a role they did not hold, rejection permissions and the cloned owner policy missing.
**Resolution:** the scenario carries one `access` model (groups, stakeholder roles, policies, assignments). The check refuses an assignment to someone who does not hold the user role behind the stakeholder role, or on an asset type the role does not cover, and the brief tells authors to follow it.
**Absorbed in:** `factory/playbooks/scenario.js` (`access`), `factory/playbooks/pack.js` (brief line), `docs/contracts/playbook.md` section 3, CREATION-10; `factory/test/playbook-creation.test.js`.

### L-151: A global practice value rewrote a kept text in other tasks (2026-12-19)
**Cause:** reusable, found by the Northgate practice review. A guide context `values` entry ("Branch") is replaced as a whole word in every task, including inside a kept text of another task that contains the same word.
**Resolution:** the context check warns when a global value is part of a kept text and says to scope it with `task_values`.
**Absorbed in:** `factory/guides/context.js` (check); `factory/test/context.test.js`.

### L-152: Margin notes overlapped after a note followed a note (2026-12-19)
**Cause:** reusable, found by the browser check on the full Northgate playbook. A note anchored to the element before it, which could be another note, and a note that grew after placement (fonts, wrapping) did not move the next one down.
**Resolution:** a note anchors to the text before it, skipping notes; every note is observed for size changes. The journey check reads the conditional criterion of the step it answers, since a task may ask several questions.
**Absorbed in:** `factory/runtime/themes/playbook/theme.js` (`hostOf`, `observe`), `factory/runtime/themes/playbook/check.js` (journey B).

### L-153: The shipped practice page named the customer's workspace folder (2026-12-19)
**Cause:** reusable, caught by the build's customer-name guard on the first customer-inspired playbook. The practice guide page carries a source identifier (`demo-source`) built from its workspace path, which contains the customer's slug. Nothing downstream reads that part.
**Resolution:** the practice page as the playbook ships it drops the source identifier. The guard stays as the safety net.
**Absorbed in:** `factory/playbooks/practice.js` (`practiceHtml`); the build guard in `factory/playbooks/build.js`.

### L-154: A short customer alias matched inside encoded data (2026-12-19)
**Cause:** reusable, found by the same build. The name guard matched a four-letter alias by chance inside base64 images and captures, and a regular expression over a several-megabyte run overflowed the stack.
**Resolution:** the guard skips encoded data runs (120 base64 characters or more) with a linear scan; a name beside such data is still found.
**Absorbed in:** `factory/content/inspired.js` (`plainText`); `factory/test/inspired.test.js`.

### L-155: `--task A B C` silently refined only the first task (2026-12-19)
**Cause:** reusable, found while validating refinement. The skill writes `--task <id>…`, but the CLI took only the value right after each flag and ignored the rest, so a refinement could silently miss tasks.
**Resolution:** `--task` takes every value up to the next option, as well as repeated flags.
**Absorbed in:** `factory/cli/playbooks.js` (`many`).

### L-156: Contracts and briefs drifted from the scenario during correction (2026-12-19)
**Cause:** process, found by authors in both playbooks. Contract texts written early (D01 "all 20 critical data elements" against nine defined, D28's sign-off, an env-roles name) and briefs packed before a scenario change sent authors conflicting facts; a group membership change silently changed who received privileges in later tasks; one correction brief of the coordinator stated a customer choice as a product rule.
**Resolution:** after a scenario change, the coordinator re-reads the contracts it touches and tells every affected author in one message; correction briefs state product facts only with their source. A check comparing the people a task names with the members of the group it grants through would catch the membership case.
**Status:** open (process; the membership check is not implemented).

### L-157: Scenario wording the product cannot do reached the authors (2026-12-19)
**Cause:** knowledge, found by the telecom authors. The scenario said "Deny Read" (no deny rule exists; policies intersect) and assigned an asset group to columns (columns inherit their table's), and the consistency check flags technical names such as SITE_ID as near-misses of business terms.
**Resolution:** fixed in both scenarios. Open: a scenario check against known product constraints, and a near-match rule that ignores technical identifiers.
**Status:** open.

### L-158: The Knowledge Base lacks the Metadata Command Center administration guides (2026-12-19)
**Cause:** knowledge. Workflow designer and event labels, per-source grants and connection properties, filter syntax, job monitoring and usage analytics are only in the online help, so every connector and workflow task needed web fetches, and early drafts guessed labels.
**Resolution:** authors used the official online help and cited it; verified findings are recorded in the methodology's research file. Adding those guides to the Knowledge Base (an independent project) would remove the fetches.
**Status:** open (for the maintainer of the Knowledge Bases).

### L-159: A scenario rename left the old name in tasks outside the refinement (2026-12-19)
**Cause:** reusable, found while validating refinement (Oracle to SQL Server, in an isolated copy). The request named three tasks; twelve others still used the old catalog source name, and the check flagged only one repeat item.
**Resolution:** with a scenario change, `--apply --check` warns about every task outside the scope that still uses a name the scenario no longer has, and the skill prepares the refinement again with those tasks.
**Absorbed in:** `factory/playbooks/outputs.js` (`stale`), `docs/contracts/playbook.md` section 8, the implementation-playbook skill; `factory/test/playbook-creation.test.js`.

### L-161: A test file run alone wrote fixtures into the real workspace (2026-12-19)
**Cause:** reusable, found during P4 regression. `npm test` preloads `factory/test/env.js` (a temporary workspace), but `node --test <file>` does not, so one direct run wrote the FieldFlow fixtures into `workspace/experiences/general`, `workspace/experiences/acme-ventures` and `workspace/archive/2026-12-19`. They were removed; nothing else was touched.
**Resolution:** every test file loads `./env.js` itself (idempotent: the runner's root is inherited), so a test never reads or writes the real workspace however it is started.
**Absorbed in:** `factory/test/*.test.js` (first line after `'use strict'`).

### L-162: The default playbook built and tested in a second organization (2026-12-19)
**Cause:** reusable (methodology and standard). CDGC-T04 was a conditional environment-strategy task, and the scenarios turned it on by default: a sandbox organization with a copy of the users, groups, policies and workflow tests. The user's review: most implementations have one designated organization, and duplicating the set-up confuses a beginner without testing the real sources.
**Resolution:** PLAYBOOK-36 (one designated organization by default; multi-environment only on request or when the approved scope requires it; no environment questionnaire); CREATION-7, CREATION-10 and CREATION-10a; methodology informatica-cdgc 0.4 makes CDGC-T04 a mandatory readiness task (organization, access, licences, services, a safe change practice), with separate organizations as an optional activity. Safe testing inside one organization: test events limited to a test domain (Hierarchy condition), reversible organization settings, read-only source accounts.
**Absorbed in:** `factory/standards/playbooks/PLAYBOOK.md`, `CREATION.md`, `knowledge/methodologies/informatica/informatica-cdgc.md` 0.4.

### L-163: Instructions were correct but hard to read (2026-12-19)
**Cause:** reusable (standard). Long numbered actions held several actions, lists of values ran inside sentences, and exceptions, examples and explanations were mixed in one paragraph.
**Resolution:** PLAYBOOK-37: one action per numbered action; more than three values become a repeat, a table or a list; one purpose per paragraph; an exception is its own sentence; say a thing once; keep the substance of the business preparation.
**Absorbed in:** `factory/standards/playbooks/PLAYBOOK.md` (PLAYBOOK-37); the consistency reviewer of PLAYBOOK-33.

### L-164: "Your task is done when" named the example's people, hosts and schedules (2026-12-19)
**Cause:** reusable (standard and check). Completion criteria copied the worked example ("Sofia Marin ran the script", "NGB_Agents_Prod", "03:00"), so a learner could not apply them to their own organization.
**Resolution:** PLAYBOOK-38: done items are role- and plan-based; example values stay in the instructions and the worked example. `playbook check` refuses a scenario person or the organization in a done item, and warns on another distinctive scenario name or a clock time.
**Absorbed in:** `factory/playbooks/quality.js` (doneCriteria), PLAYBOOK-38, a test in `factory/test/playbook-creation.test.js`.

### L-165: A learner's No at one step contradicted later required work (2026-12-19)
**Cause:** reusable (standard and check). Plan-essential work (a restricted asset group, a sandbox trial) was a step-level `applies` question, and later unconditional steps and done items still required what the learner had skipped.
**Resolution:** PLAYBOOK-39: plan-level applicability decides tasks; essential work and prerequisites are never `applies` questions; dependent later work gets its own `applies` question that refers back; unconditional text holds for Yes, No and unanswered. `playbook check` warns when unconditional later text names something only a conditional step introduces.
**Absorbed in:** `factory/playbooks/quality.js` (conditionalUse), PLAYBOOK-39, the scenario decision pattern (`restricted-access`).

### L-166: A fact that evolves across phases was stated differently in different deliverables (2026-12-19)
**Cause:** reusable (scenario and standard). The Power BI hop was resolved in one deliverable, a condition in the next and traced in a third; an element associated at column level in one was counted as unassociated in another. Each author reasoned about the fact alone.
**Resolution:** PLAYBOOK-40 and the scenario's `outcomes` ledger (one current result per fact, with the task that settles it and what it replaces); deliverables state the actual result and alternatives go to troubleshooting; table association, column association and end-to-end lineage are tracked separately. `playbook check` warns on two results for one fact without `replaces`.
**Absorbed in:** `factory/playbooks/scenario.js`, `docs/contracts/playbook.md` section 7, PLAYBOOK-40, CREATION-10.

### L-167: Access and privilege steps were checked against role names, not the default policy and privilege tables (2026-12-19)
**Cause:** reusable (authoring and knowledge). The technical verification found an account holding Admin and Governance Administrator (predicted Read only by the intersection rule), asset groups without parent groups or rules for the groups that keep access, connection assignment without Super Admin, a schema where the documented endpoint object is the database, no rerun after assignment, and two playbooks disagreeing on Submit versus Publish. The Knowledge Base holds no Metadata Command Center guide (L-158).
**Resolution:** the scenario carries the access model (custom catalog administrator role with Super Admin, the predefined Admin policy disabled, one policy per user role, two-level asset groups with rules for every group); CREATION-10a reviews product-documented claims in the scenario before authoring; the verification file is the authors' fact list. Recommended follow-up (not done here): enrich the Informatica knowledge package with the Metadata Command Center guides.
**Absorbed in:** CREATION-10a; the two scenarios; follow-up for the knowledge package maintainer.

### L-168: A shell-quoted code edit silently dropped backslashes (2026-12-19)
**Cause:** process. A regular expression edited through a quoted shell command lost its backslash (`/\s/` became `/s/`), which changed the check's behaviour without an error.
**Resolution:** edit engine code only with the editor tool; shell scripts may generate data files, never code.
**Absorbed in:** working practice (this entry).

### L-169: Tests could still reach the real workspace, and one test failed intermittently (2026-12-19)
**Cause:** reusable (engine). Per-file `require('./env.js')` (L-161) depends on every new test remembering it. Separately, `generation.test.js` clears the shared pack cache while `store.test.js` reads from it in a parallel process, so `pack()` failed with ENOENT about one run in four.
**Resolution:** `factory/platform/paths.js` refuses, in any test process, a workspace outside the system temporary folder or `FACTORY_TEST_ROOT` (demonstrated with disposable workspaces; no destructive test). `pack()` rebuilds a cache entry whose part disappeared. `npm run test:log` keeps the spec output and a JUnit file per run. The practice test removes its guide copy (`tmp-practice-<n>`) after itself; one such copy from the L-161 incident, `workspace/tmp-practice-13`, was found in the real workspace in this round and is left for the owner to remove (the round may not change the real workspace). Scans for leftovers must include ignored folders (`fd -HI`). Before the fix, five logged runs each had one or two failures; the three runs after it passed 298/298.
**Absorbed in:** `factory/platform/paths.js`, `factory/platform/pack.js`, `factory/test/run-logged.js`, `package.json`.

### L-170: A changed plan stayed "approved", and a new methodology version had no way into the playbook (2026-12-19)
**Cause:** reusable (engine). The plan approval records the methodology and scope it was given for, but nothing compared them afterwards; and the methodology fields of an existing playbook could not follow a new methodology version (refinement refuses header changes, merge never re-stamped).
**Resolution:** `plan.staleApproval` (pack refuses an approval for another plan; `playbook plan` shows "outdated: approve again"); `skeleton.restamp` copies only the methodology fields into authored content, used by `playbook check --part` and `playbook merge`.
**Absorbed in:** `factory/playbooks/plan.js`, `pack.js`, `skeleton.js`, `parts.js`, `factory/cli/playbooks.js`, tests in `playbook-creation.test.js`.

### L-171: A wait loop waited for every node process on the machine (2026-12-19)
**Cause:** process. A shell loop waited until no `node.exe` was running, so it never ended while unrelated processes ran, and its idle time was counted as generation time.
**Resolution:** wait only for the processes of the current operation (their own process ids or the background-task notification); report active, idle and elapsed time separately. No repository script contained such a loop.
**Absorbed in:** working practice (this entry); the performance report of the correction round.

### L-172: The brief told authors to retire step ids; the engine numbers steps by position (2026-12-19)
**Cause:** reusable (standard). PLAYBOOK-35 said "new steps at the end, never renumbered", but the contract and check require `<task>.s<N>` at position N and at most six steps. Three parallel authors met the conflict when a middle step was deleted (T04) or a full task needed new work (T13), and each resolved it differently.
**Resolution:** PLAYBOOK-35 now states the positional rule, the six-step limit, what to do when a step is removed (prefer the last step, or rewrite it on the same subject; the material fingerprint asks completed learners to review), and the guard rule for one-off actions in a `repeat` step. Learner progress is protected by the task fingerprint, not by retired ids.
**Absorbed in:** `factory/standards/playbooks/PLAYBOOK.md` (PLAYBOOK-35).

### L-173: The playbook's cast froze at the first pack (2026-12-19)
**Cause:** reusable (engine). `pack` copied the scenario's people into `playbook.json` once; people added to the scenario later (a test user from an earlier correction) never reached the cast, and the part check rejected them in a task's `people`.
**Resolution:** the cast is derived data: `skeleton.recast` refreshes it from the scenario (people with `cast: false` stay out) at `playbook check --part` and `playbook merge`, which reports "scenario.cast" among the updated fields.
**Absorbed in:** `factory/playbooks/skeleton.js`, `parts.js`, `pack.js`; test in `playbook-creation.test.js`.

### L-174: `knowledge search --for <playbook>` failed although the help offered it (2026-12-19)
**Cause:** reusable (engine). The item lookup derives products from recordings and references; a playbook's products come from its pinned methodology, so authors had to fall back to `--for methodology:<id>`.
**Resolution:** a playbook resolves through the methodology its plan pins (still only that methodology's products' Knowledge Bases).
**Absorbed in:** `factory/cli/knowledge.js`.

### L-175: Sandbox assumptions and hard-to-read actions passed every check (2026-12-19)
**Cause:** reusable (checks). The review found second-organization assumptions in done items, prerequisites and deliverables, and long chained actions; the checks enforced neither PLAYBOOK-36 nor PLAYBOOK-37, so they rested on authors alone. The cross-part PLAYBOOK-39 warning also confused parallel authors, who could not clear a warning caused by another part.
**Resolution:** new warnings: a done item, prerequisite or deliverable that assumes a second organization when the scenario has one (it found 14 places in the pre-round Northgate content and none after the round), and an action over 40 words or one that chains two actions. The PLAYBOOK-39 warning says when the conditional step is in another part. Measured on the merged playbooks after the fix batch: words per action 19.4 → 13.1 (Northgate) and 19.5 → 13.2 (Najmat); actions over 30 words 93 → 16 and 102 → 36; chained actions 146 → 19 and 151 → 23; sandbox mentions 163 → 9 and 184 → 7 (the rest explain when more organizations are needed, or name a schema). L-168 recurred twice during this work (backslashes lost in regexes written through a shell heredoc); the retest on the old content and the new tests caught it before use.
**Absorbed in:** `factory/playbooks/quality.js`, `factory/standards/playbooks/PLAYBOOK.md` (PLAYBOOK-36, -37); tests in `playbook-creation.test.js`.

### L-176: Cross-phase review found sets that silently lost members, and position-based anchors (2026-12-19)
**Cause:** reusable (standard, checks), found by the cross-phase reviewers after parallel correction. (1) "Each group is tested" while T13 tested five of six groups and T14 checked four: a set stated in the scenario (`access.groups`) was copied incompletely. (2) An outcome restated in other words ("recommendation accepted" for "assigned") is consistent in meaning but hard to verify. (3) Splitting an action shifts later note anchors (`at`) and "actions N to M" references by hand; check messages count actions from 1 while parts store arrays from 0, and one fixer edited the wrong steps before rechecking. (4) A reference can resolve and still point at the wrong task (D36 named the task that creates stakeholder roles, not the one that assigns them). (5) Parallel agents shared a scratch folder name and overwrote each other's backups.
**Resolution:** fixed in content (all six groups tested in T13, T14 and D13; D16 uses the ledger's verb; D36 points at T19). The readability warnings now quote the first words of the flagged action. Recommended, not yet implemented: a warning when text says "each/every group" and names fewer than the scenario's groups. PLAYBOOK-37 now says that splitting an action shifts later anchors. Process: briefs give each agent a scratch folder named after its playbook and phase, and tell outcome cells to reuse the ledger's key verb.
**Absorbed in:** the two playbooks (fix batch); this entry for the follow-up.

### L-177: The worked example's environment was taught as the learner's, and commands were written as prose (2026-12-19)
**Cause:** reusable (content model, standard, checks, planning). The owner found Northgate T08 written for Linux only, and its registration command described in words ("run consoleAgentManager with your user name and the token"). Systemic causes: (1) the content model had no way to state an alternative the learner's own organization decides, so authors taught the scenario's option as the procedure; (2) no rule asked for the exact command, its execution context and its placeholders; (3) the scenario fixed environment facts (operating system, authentication, network) without asking whether they were the learner's choice; (4) the reviewers read as one learner, on one path.
**Resolution:** task `choices` with `?choice=option:` lines and `when` notes, and command actions `{ do, cmd, where, params }` (contract section 3); PLAYBOOK-41 (implementation choices), -42 (executable instructions, complete commands), -43 (the worked example stays an example); the scenario declares `choices` with the earliest task they affect and `pack` seeds them into that task's part and every later brief; checks warn on a command in prose, an undeclared placeholder, a title, lead, check, prerequisite or done item that names one option, and an option without its own line; the reviewers walk each path and each command (PLAYBOOK-33, CREATION-10a, -12). The page shows a path selector and command blocks with copy.
**Absorbed in:** `factory/playbooks/steps.js`, `validate.js`, `quality.js`, `scenario.js`, `pack.js`; `runtime/themes/playbook/theme.js`, `theme.css`, `check.js`; PLAYBOOK.md, CREATION.md, the contract, the skill; tests in `playbook-creation.test.js`.

### L-178: A design reference was ported by copying its scenario-specific code (2026-12-19)
**Cause:** reusable (process). The V3 reference runtime held Northgate strings, fixed role counts and a hard-coded command map (`displayCommands`, `noteItems`, a subtitle fix-up). Copying it would have made the engine render one playbook correctly and every other one wrongly.
**Resolution:** each scenario-specific behaviour became data in the content model (command actions, troubleshoot `items`, the subtitle check) and generic rendering (tab columns from the item count, "the following" for long check lists). The side-by-side comparison with the reference is the acceptance evidence, not shared code.
**Absorbed in:** the V3 port; this entry.

### L-179: Checks written for one design misread the next one, and parallel authors could not see each other's choices (2026-12-19)
**Cause:** reusable (checks, tools). (1) After the V3 port the browser check reported 951 issues: it compared the header with the whole window although V3 reserves a stable scrollbar gutter, measured the reading place on a line scrolled under the header (which reflows), and expected a step open where V3 opens Before you start; the report printed 40 lines, so one systematic cause hid every other kind. (2) The part check validated paths against the last merged playbook, so a later phase could not follow a choice its parallel author had just declared. (3) Cross-phase reviewers found what no check flagged: another task's step named by number, notes on repeat steps without `items`, the scenario's organization in `where` and decision questions, "In the Najmat example" not recognised as an example marker.
**Resolution:** the layout width is the body's; the reading place is the first line the reader sees; Before you start counts as an open part; issues are grouped by kind with their count and first view. The part check reads every part's current `choices`. New warnings: step numbers of another task (PLAYBOOK-37), a repeat-step note that names some items without `items`, the scenario's people or organization in `where`, objectives, step titles and shorts, prerequisites and decision questions (PLAYBOOK-43). PLAYBOOK-41 says how one choice covers every task it touches and when a second machine group needs its own choice.
**Absorbed in:** `factory/runtime/themes/playbook/check.js`, `factory/runtime/check.js`, `factory/playbooks/parts.js`, `quality.js`; PLAYBOOK.md (PLAYBOOK-37, -41); tests in `playbook-creation.test.js`.

### L-180: Accurate playbooks still read as walls of text, with internal ids and choices inside the steps (2026-12-19)
**Cause:** reusable (content model, standards, checks, runtime). The owner's round-4 review: a task began with its first step (no introduction); T07 put 351, 162, 206, 199 and 86 words before the first action of its five steps; design steps were prose where a table decides; 473 internal identifiers (CDGC-T16, CDGC-D07) were visible; services were written as options; the operating-system choice was a selector inside a step. Nothing in the content model could express an introduction, an activity, a place, a collapsed explanation, a step table or a cross-reference, so no author or check could get it right.
**Resolution:** PLAYBOOK-44 to -51 (section 7b): task `intro`, step `activity` and `place`, titled `more`, step `blocks`, `{ref:}`, `{svc:}`, What's next (`next`), applicability and reuse; choices made in Before you start with option `text`, the step showing a read-only line with Change. `quality.js` `editorial()` warns on each missing or overlong element and on internal identifiers (also in repeat items) and services written as options; editorial targets are targets, never limits. Two reader perspectives in PLAYBOOK-33. Measured: see the round-4 readability report.
**Absorbed in:** PLAYBOOK.md 7b, -16, -33, -41; contract section 3 and 4; `validate.js`, `quality.js`, `steps.js`, `pack.js` briefs; the runtime; tests in `playbook-creation.test.js` and the FieldFlow fixture; the browser check.

### L-181: One choice governed two independent environments, and completion ignored a later change of choice (2026-12-19)
**Cause:** reusable (content model, runtime). Choosing Linux for the Data Integration agents in T13 changed the catalog agent's operating system in T08 and T31, because the playbook had one `agent-os` choice and told the learner to switch it for one step and back. A task completed on Windows stayed silently complete after the learner moved to Linux.
**Resolution:** a choice may `inherits` another: it follows the other until the learner chooses, and choosing it never changes the other (PLAYBOOK-41). The learner state records the options each task was completed with (`donePaths`); a change shows which steps differ with Reopen and Keep. A step of one path has `when` and reads "Not on your path" elsewhere. No text may ask the learner to switch a choice temporarily.
**Absorbed in:** PLAYBOOK-41; contract; `validate.js`, `scenario.js`; the runtime and its browser check; the FieldFlow fixture.

### L-182: A separate product implementation sat inside the core methodology (2026-12-19)
**Cause:** reusable (methodology). The CDGC methodology held a Data Marketplace implementation task, which pulled roles, policies, access reviews and deliverable content into tasks that do not need them. Removing a task had no defined form, so a removal would have broken pinned plans silently.
**Resolution:** METHODOLOGY-15 (scope assessment: core, supporting, separate implementations, and the separate ones are recommendations in What's next) and a retired-task form (METHODOLOGY-5: `#### <id> Title · retired`, its deliverables retired with it, checked). The methodology moved to 0.5; both plans were re-pinned and re-approved with a statement. Objectives became complete sentences at the methodology level.
**Absorbed in:** METHODOLOGY.md; `knowledge/methodology.js`; `informatica-cdgc.md` 0.5.

### L-183: Engine regular expressions lost their backslashes on the way through a shell (2026-12-19)
**Cause:** reusable (process). Patches written through shell heredocs and inline scripts dropped backslashes: the step-reference resolver (`/^(.+)\.s(\d+)$/`) became `/^(.+).s(d+)$/`, so every `{ref:<step>}` was refused while eight authors were writing. The new regression test found it on its first run; the authors were told at once.
**Resolution:** engine edits are written as files and applied by an exact-match patcher, never through heredocs or inline code; every new resolver or parser gets its regression test before authors depend on it.
**Absorbed in:** this entry; the test in `playbook-creation.test.js`.

### L-184: Parallel authors were blocked by choices declared only in the brief, and a phase brief listed the wrong task range (2026-12-19)
**Cause:** reusable (process, checks). (1) Two new choices (`runtime`, `di-agent-os`) were decided in the shared author brief instead of the scenario, so later phases' checks refused `?runtime=` lines until the owning author had written them. (2) The main session's brief scoped the P1-P2 authors to T01-T09 by hand; CDGC-P2 also holds T10-T11, which were found unrefined only in the authors' reports. (3) A practice note written as one line per path raised "the simulation uses values the scenario does not" (only a string note was recognised); internal identifiers in repeat items were not scanned.
**Resolution:** shared choices are declared in the scenario before `playbook pack` (CREATION-10), which seeds them on their task; a phase's tasks come from its part or brief, never from a hand-written range. The practice check accepts a note per path; the identifier check reads repeat items. Open: a choice is declared on the earliest task it affects (CREATION-10); T05 prepares the agent server before the runtime choice declared on T08, so it covers both options in words until the choice moves to T05 (a plan decision for the owner).
**Absorbed in:** CREATION.md; `practice.js`, `quality.js`; this entry.

### L-185: Round-4 features were specified and tested in isolation; combinations failed in the owner's review (2026-12-19)
**Cause:** reusable (runtime, checks). (1) The contract allowed two paths on one line (`?runtime=new: ?agent-os=linux:`), but the runtime and the checks read only the first, so both operating systems showed with raw markup (Najmat T08, Northgate T05). (2) Several prose fields were escaped instead of rendered (task `when`, the example answer of `applies`, done items, deliverable texts), so `{ref:…}` showed in T25 and T26. (3) A choice change re-rendered the step header from its text, dropping the activity icon. (4) Back restored the scroll but not the open explanation. The browser check's raw-markup pattern did not know `{ref:}`, `{svc:}` or guards, and the fixture had no combined path.
**Resolution:** `steps.js` and the runtime read every leading guard (`pathsOf`); a guard anywhere else is a validation error; every prose field renders through the markup; the header copies markup; Back records and reopens open explanations. The browser check knows every markup kind (also in closed explanations), walks the combinations of a line on two paths, checks icons after a choice and Back with an open explanation; a unit test covers combined paths, the misplaced guard, the declaration order and the subtitle length. A whole-page scan over every in-scope task with every choice combination found nothing left.
**Absorbed in:** `steps.js`, `validate.js`, `runtime/themes/playbook/theme.js`, `check.js`; `playbook-creation.test.js`; contract section 3; PLAYBOOK-41.

### L-186: The introduction made the header a section, and counts crowded the step headers (2026-12-19)
**Cause:** reusable (design). PLAYBOOK-44 put the 50-90-word introduction in the task banner; the step header showed the activity beside a count ("5 actions", "6 custom roles"), Before you start showed input and check counts, so labels did not align and the page read as text-heavy.
**Resolution:** the header is the title and the objective (one sentence, at most about 160 characters: a check warning); the introduction is the first collapsed explanation, "About this task"; the step header shows only the activity, in a fixed column; Before you start shows no count and the outcome only its status.
**Absorbed in:** PLAYBOOK-44, -46; `theme.js`, `theme.css`, `quality.js`; USER-GUIDE.

### L-187: The same choice was asked at different points in two playbooks, and a scope decision was hard-wired as required work (2026-12-19)
**Cause:** reusable (content model, checks). Northgate's T05 depended on choices declared on T08 (validated, since only the existence of the choice was checked); Najmat's T05 described both cases in words. The Data Integration work in T13 and later tasks was required although many first waves have no integration jobs; alternatives and decisions could not follow a path. The "words before the first action" count added the paragraphs of every path, so path pairs raised false warnings.
**Resolution:** a warning when a task depends on a choice declared on a later task (declare it where the learner first meets it); both playbooks declare `runtime` and `agent-os` on T05 and a `di-jobs` scope choice on T03 that the Data Integration work and its downstream lines follow; `when` on a decision (with its alternatives) and on single alternatives; the count reads one path. Open: a repeat step's example items cannot follow a path; a plain `merge` refuses tasks whose methodology fields the last merge re-stamped (refinement uses `merge --replace`, as the skill says).
**Absorbed in:** `validate.js`, `quality.js`, `theme.js`; contract section 3; PLAYBOOK-41; both playbooks' content.

### L-188: Missing evidence was read as a product limitation, and general references outranked the source guides (2026-12-19)
**Cause:** reusable (standards, review, check). With Knowledge Base v3 (no Metadata Command Center source guides) the Najmat playbook told learners that Databricks "is not a Tableau lineage target" and that IDMC metadata "does not support" Databricks or SAP objects, because a reference list (Understanding Technical Assets) did not name them; the round-5 gap assessment repeated the error and called the Tableau hop a likely limitation. The November 2025 release notes and the October 2026 Tableau Sources guide document it. The opposite error happened too: the SAP S/4HANA Cloud catalog source's preview notice ("not supported in production", in the guide's introduction) was missed and the status called unsettled. Northgate's serverless caution, Oracle sampling, profiling runtime, Power BI service principal settings and the SAML treatment of existing native accounts came from the same habit: general references and the connection pages lag or leave out what the source-specific guide and the release notes say.
**Resolution:** PRODUCT-DOCS-22 (missing evidence is unverified, not unsupported; a limitation needs a positive source; check the release notes since the guide's edition and the source-specific guide, including its introduction's preview notice) and PRODUCT-DOCS-23 (decide conflicts by the release and edition each source applies to); PLAYBOOK-25 and CREATION-12 make the technical-accuracy review verify every listed limitation and gap against the current release. `playbook check` lists every product limitation stated to the learner (informational, not a warning: a documented limitation is right), so the review sees each one. Both playbooks corrected against Knowledge Base v4 and the official online help.
**Absorbed in:** PRODUCT-DOCS.md, PLAYBOOK.md, CREATION.md; `quality.js` (`limitsOf`), `build.js`, `cli/playbooks.js`; a unit test; both playbooks' content and the Najmat scenario.

### L-189: A product correction reached one playbook only, and Windows line endings nearly entered the merge (2026-12-19)
**Cause:** reusable (workflow, repository hygiene). The round-6 SAML correction (existing native accounts) was found by the Northgate review and applied there; Najmat's T06 has the same methodology task and the same choice, and kept the gap until the owner's final review. Separately, the line endings drifted: files edited during P4 were written with CRLF (`paths.js`, `quality.js`, the playbook theme and others), and five project documents on `main` were already mostly CRLF with a few LF lines. `.gitattributes` keeps every file byte-exact (`* -text`), so a switch carries a whole-file diff (`paths.js`: 550 changed lines for 50 real ones), and a first normalization of the documents to LF did the same in reverse.
**Resolution:** CREATION-12: a product finding about a methodology task (not about one example) is checked in every playbook of the same methodology before the correction batch. Each file keeps its convention on `main`: the code back to LF, the five documents (and two older CRLF files) wholly CRLF. A docs test fails on mixed line endings and on CRLF in any file not listed as a known CRLF file.
**Absorbed in:** CREATION.md; `factory/test/docs.test.js`.

### L-190: Milestone leftovers accumulated outside the project, and an elevated ad-hoc browser script leaked about 1,570 Chrome processes (2026-12-20)
**Cause:** reusable (workflow, environment). Closure checklists covered documents and acceptance but not disposable artifacts: prototypes, review rounds, regression and benchmark copies and backups stayed in external folders under C:dev (about 43 GB), the accepted V1 playbooks lived only in an isolated review workspace, a test fixture copy had leaked into the real workspace before L-169, and the merged feature branch remained. Separately, an ad-hoc CDP script from another project's session started the installed Chrome with `--remote-debugging-port`; the session was elevated, so Chrome relaunched itself de-elevated (`--do-not-de-elevate`) and the script's `kill()` hit the exited launcher: every run (193) left a browser with its renderers (1,544 processes, about 37 GB, plus 44 GB of `cdp-*` profiles). The Factory's Playwright Chromium was verified not to leak (normal close and a killed Node process).
**Resolution:** the orphans and their profiles removed; the V1 playbooks consolidated into the real workspace with their accepted revisions, the P0 baseline and V1 regression logs kept as history records, everything else removed; the feature branch deleted after verifying it held nothing unique. Post-milestone cleanup is part of done, and browser automation uses Playwright through `factory/platform/browser.js`, never a hand-launched debugging Chrome.
**Absorbed in:** docs/project/DOCS.md ("At each acceptance"); CLAUDE.md (post-milestone cleanup rule).

### L-191: Technical names were taken for people, and a typed keep list protected nothing (2026-12-20)
**Cause:** reusable (scope, one rule read six ways). A colleague's Data Profiling guide replaced column names (`primary_care_physician`, `insurance_plan`, `blood_type`) with synthetic user names, and the comma-separated keep entry that named `mrn` did not protect it. The private-data check looked for person-shaped values across business content (a broad user-name shape, a substring rule for lists of people) and `--fix` mapped everything it reported; six readers interpreted keep lists in four ways, and a value both kept and mapped was never detected. A first fix classified values by the structure around them (metadata, uncertain) with a numbered review; the owner judged it too complex for products whose business content is people (MDM, Customer 360, CRM) and narrowed the scope instead (L-192).
**Resolution:** the check inspects only operational places (person columns, the user menu, person labels, the name and e-mail columns of a list of users: one with an account column, or that shows the recorder or the recorder's e-mail domain) and the forms of a known person; business content, column names and data types are never inspected, and `--fix` maps what it finds without a review. One keep reader (`text.keepEntry`: the whole text plus the items of a typed list of short values; a sentence stays whole) for worlds, content maps, contexts and private maps; a private-map list item never exempts a person (a conflict the check reports). A text both kept and mapped is an error (a task's own value excepted); a keep item that matches no screen text is reported. With their existing maps the five guide recordings check as before; fresh detection finds every person `main` found except group and role names, which are product objects.
**Absorbed in:** TASKS-6, SAMPLE-CONTENT.md, COMPOSITION-46; `content/privacy.js` (`classify`), `content/text.js` (`keepEntry`), `content/world.js`, `guides/context.js`, `guides/guide.js`, `guides/tasks.js`; `factory/test/privacy-classify.test.js`, `tasks-world.test.js`; recording contract (Privacy).

### L-192: Every e-mail address became demo.user@example.com, and privacy had no notion of trust (2026-12-20)
**Cause:** reusable (a default, and a missing scope). In the Data Profiling guide (`cdp-explore-profile-results`) 174 of 234 address occurrences showed one placeholder: a business map without an `email` field fell back to `demo.user@example.com` (`text.js` compile), and so did the private map, so distinct values, frequencies, patterns and lengths of profiled e-mail columns were lost. 50 more addresses sat in input `name` attributes that no step replaced. Nothing distinguished a trusted demo environment with synthetic data from an unknown or sensitive one.
**Resolution:** a privacy level per recording (the private map's `privacy`): `cautious` for a new map (business addresses become synthetic addresses of the same pattern: consistent, distinct, per-domain, case kept), `trusted` by the user's decision (business addresses stay), `extended` by the user's decision or on credible exposure (several addresses at the recorder's own domain outside operational places; name and e-mail columns count as people); `factory.js recording privacy` records the decision, a declared organization scope passes it on, and an explicit level outweighs both. The recorder's e-mail domains are always replaced, in every attribute too, and `check` fails on one in a built page. New business maps are written with `"email": false`; maps without the field keep the placeholder, so approved content and older bundles are unchanged. The AI author's evidence keeps every address masked, so a level never invalidates authored text. The rebuilt guide shows 53 distinct addresses with the recording's frequency profile (was 51 with 174 placeholders), and no recorded address remains. The learner-screen cache now also keys on the hidden-attribute step.
**Absorbed in:** TASKS-6, CUSTOMER-DEMO.md (content map e-mail), recording contract (Privacy); `content/text.js` (`emailOf`, `emailRule`, `pseudoMail`), `content/privacy.js` (`levelOf`, `exposure`, `initialPrivacy`, `setLevel`, `hidden`, `survivors`), `guides/guide.js`, `guides/tasks.js`, `cli/workspace.js` (`recording privacy`), `cli/guides.js`, `demos/customize.js`, `library/bundle.js`; `factory/test/privacy-classify.test.js`.

### L-197: The same request took different paths depending on the skill, and internal reasoning reached the user (2026-12-20)
**Cause:** reusable (conversation rules spread over skills). "I want to create a new demo. What's available?" went through the demo skill (customer question first; CUSTOMER-DEMO-71 forbade naming references earlier) or the library skill (content first); presentation rules sat in the new skill; text between steps narrated the next internal steps, and a finished background task repeated a waiting question. A plain product question loaded no workflow, so the missing-Knowledge-Base rule was not seen.
**Resolution:** one shared intent rule decides the order whichever skill receives the request (INTENT-29), the standard defers to it; catalogs and choices, text between steps and background completions are COMMUNICATION rules; a rule a plain question must follow lives where every session sees it (CLAUDE.md, a skill description). Journeys are validated in fresh headless sessions of a separate installation, several runs of the same request, with a check for internal wording; interactive dialogs need the owner's interactive test.
**Absorbed in:** INTENT-28, INTENT-29, COMMUNICATION-1, -4, -7, -20, PRODUCT-DOCS-15, CUSTOMER-DEMO-71, skill `marketplace`, CLAUDE.md (product knowledge).

### L-196: Installation documents read as technical articles, and the manual option was easy to miss (2026-12-20)
**Cause:** reusable (presentation of user documents). README and INSTALL.md explained the installation in paragraphs, mixed Windows and macOS in one walkthrough, and carried maintenance topics (updates, workspaces, moving, migration) inside the installation journey; the owner missed the manual installation in a collapsed block.
**Resolution:** an installation document is designed as an experience: options visible side by side (recommended marked), one complete numbered walkthrough per operating system, one short instruction and at most one copyable command per step, the defaults and choices explained where the user meets them (the folder question), troubleshooting separate and collapsed, maintenance in its own document. The broader revamp of the other user documents is a backlog item.
**Absorbed in:** README.md ("Get started"), docs/user/INSTALL.md, docs/user/MAINTENANCE.md, `factory/test/install.test.js` (both documents show both commands); ROADMAP backlog "User Documentation Revamp".

### L-195: A claim about an external service's limits was stated as fact, and the first README was not checked on a phone (2026-12-20)
**Cause:** reusable (external assumptions and presentation). The release check assumed that a conditional request without sign-in costs nothing against GitHub's limit, which GitHub does not guarantee; the README preview was judged at desktop width, where a three-column card table and a wide diagram looked right but were clipped or unreadable on a phone; some README wording promised more than the product does ("in minutes", "always kept").
**Resolution:** behaviour that depends on an external service's rules is designed for the documented guarantee, not the convenient reading: recent release lists are reused for 10 minutes, so a whole setup costs one request per repository, and the docs state the limit plainly. A README is previewed through GitHub's renderer at desktop and phone width, in light and dark; layouts that cannot wrap (wide tables, wide diagrams) get a stacked or narrow variant (`<picture>` with a width query). Landing-page wording describes what the product does, without absolute claims.
**Absorbed in:** `factory/update/releases.js` (maxAge, refresh), docs/contracts/distribution.md ("Requests to GitHub"), README.md, `factory/test/get.test.js`.

### L-194: An undo could replace newer work, and an approval did not pin the version it approved (2026-12-20)
**Cause:** reusable (reversible operations). The owner's review of safe updates asked three questions the first implementation answered only partly: archives accumulated without limit; undo copied later edits aside but replaced them without asking, and a failing step could leave it half done; the approval covered a plan but not the repository or a fixed commit, so a background fetch between plan and apply made the approved plan fail instead of applying exactly.
**Resolution:** an operation that reverses or applies earlier work checks first and then runs all-or-nothing: undo compares the files with the fingerprints of what the update wrote, stops and names later work (`--force` keeps it in the archive), and puts everything back if moving back fails; the plan prints the exact commit (`--to`) and the repository must be the declared one; the newest five archives stay.
**Absorbed in:** docs/contracts/update.md (Integrity, Undo, Retention); `factory/update/update.js`, `bootstrap.js`, `versions.js`; skill `maintain-installation`; `factory/test/update.test.js` (integrity, undo safety, retention).

### L-193: Replies were long and playful, recommended what the library could not make, reported token usage, and built an unrelated application (2026-12-20)
**Cause:** reusable (communication standard and scope). Testing the conversational experience in a fresh session: answers were longer than a professional user wants to scan; eight emoji markers felt decorative; next steps were suggested without checking the content and the recordings' limitations; the playbook delivery ended with time and token figures meant for the maintainer; and a request for an unrelated React application was carried out because nothing said the session is for the Builder.
**Resolution:** COMMUNICATION.md speaks to professional users: brief, structured, answer first with detail on request (COMMUNICATION-3), three typographic symbols and no emoji (COMMUNICATION-2), an understated tone (COMMUNICATION-19), check before recommending (COMMUNICATION-20), no telemetry or engineering diagnostics unless asked (COMMUNICATION-21). INTENT-27 redirects an unrelated request without carrying it out; INTENT-25 and CLAUDE.md name a local fix's effect on future GitHub updates. The playbook skill and CREATION-19 report measurements only on request. A review then found presentation rules defined in several places (INTENT-22, CUSTOMER-DEMO-71, CREATION-8, CREATION-14's fixed "two to four" refinements, skills naming the question tool, the playbook skill's own example conversation, CLAUDE.md's separate progress and conversation bullets): all moved into COMMUNICATION.md (COMMUNICATION-4 absorbs question presentation, COMMUNICATION-18 the development progress rule); the others now say what to ask and cite it, and a test keeps it that way.
**Absorbed in:** COMMUNICATION-2, -3, -4, -18, -19, -20, -21; INTENT-22, INTENT-25, INTENT-27; CUSTOMER-DEMO-71, -75, -76; CREATION-8, -14, -19; CLAUDE.md (one Conversation pointer); all seven skills (one Conversation line); `factory/test/readiness.test.js`.
