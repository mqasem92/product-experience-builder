# Validation & performance baseline (C2.3 session, 2026-12-08)

Baseline for workstream W1 Development & Validation Efficiency (docs/project/ROADMAP.md). Three kinds of data are kept apart:
**measured** (timer readings or subagent completion data), **counted** (from the session's command log, approximate) and
**unavailable**. Nothing here is an optimization; the decisions are the user's.

## Validation mechanisms
| Mechanism | What it checks | Component | Type | Runs in C2.3 (counted) | Duration (measured) | Scope and repetition |
|---|---|---|---|---|---|---|
| Guide build check | Faithful story (generator rules), coverage of every recorded interaction, sample values, targets and regions, examples, summaries, titles | `factory.js guide build <id> --check` (`build-guide.js`, `guides/guide.js`) | Deterministic + browser rendering (anchors, text) | ≈ 30 by the main session (3 references × rounds, two 7-reference sweeps); subagent iterations unavailable | 3.3 s with cached screens | Whole reference; renders every screen, served from the render cache when unchanged |
| Refine check | The same on refinement work copies, nothing promoted | `guide refine <id> --apply --check` | Same | ≈ 4 probes (main); subagents unavailable | 3.3 s | Whole reference, temporary copy |
| Brief / evidence signals | Recorded interactions, entered values, open lists | `guide brief <id>` | Deterministic + rendering | ≈ 12 (≈ 9 while debugging the entered-value filter) | not measured | Whole segment |
| Coach functional | Opening, dialog, every step, navigation, keys, drawer, appearance, persistence, task and completion pages, widths, script errors, network | scratchpad `coach-func.js` (not a project tool) | Browser (Playwright) | 11 (+1 path error) | 50 s, 61 s, 92 s, 109 s (round 2: sign-in, domain, policy, composed) | Whole guide; repeats template regression after content-only changes |
| Semantic panel | Examples in card and floating bar, ≤ 1 highlight, no raw bold | scratchpad `c23-sem.js` | Browser | 10 | 7.6–11.1 s | Every step; a second browser walk over the same steps |
| Technical check | Product animation replay, scroll restores, overlays over the product | `factory/runtime/check.js` | Browser (renders every screen) | 10 (+1 path error) | 22.6 s, 44.4 s, 92 s, 143 s | Whole guide; repeats rendering already done by the build |
| Composed check / build | Plan approval, pins, references re-validated, composition text rules; packing | `guide compose build <dir> [--check]` | Deterministic + rendering | 3 builds and ≈ 4 checks (main); subagent checks unavailable | build 77 s; pack 21.8 s | Re-validates all pinned references in full |
| Library metadata stamp | Metadata current for the revision | `library meta --apply` | Deterministic | 4 | seconds (not measured) | Per reference |
| AI authoring | Regenerate references and composition text | Opus subagents | AI | 9 | below | Whole reference |

**AI subagents (measured):** first policy refinement 555 s / 133k tokens; composed titles 36 s / 61k; evaluation round
264 s / 126k, 322 s / 141k, 302 s / 134k; round 2 121 s / 94k, 152 s / 100k, 271 s / 107k; composed text 266 s / 68k.
Total ≈ 964k subagent tokens and 2,289 s subagent time (three ran in parallel per round, so wall-clock time was lower).

**Final round-2 validation set (measured):** sign-in ≈ 1.3 min, domain ≈ 1.9 min, policy ≈ 3.2 min, composed ≈ 4.4 min
plus a 1.3 min build: about 12 minutes, mostly browser work, run sequentially.

**Unavailable:** total implementation duration and the split by activity (no timers), main-session tokens, timings
before round 2, the number of subagent check iterations.

## Repeated cycles and causes
- Four shell-escaping mistakes in generated patches (one fix cycle each) until patch scripts were written as files; two
  path errors in test invocations.
- The entered-value filter took three iterations (the first was too strict and dropped real typed values).
- The content-choice evidence check was first an error and broke five untouched references; changed to a warning with
  broader evidence.
- Three regeneration rounds of the three references, driven by the user's review rounds.

## Redundancy observed
- Functional and technical checks re-ran template regression on every guide in every round although the template did
  not change in rounds 2–3 (≈ 10 of 12 minutes per round).
- The functional and semantic checks each walk every step in their own browser session.
- `check.js` re-renders every screen that the build's validation already rendered.
- The composed build re-validates references that were just validated and pinned (77 s), and the pack verifies them
  again (22 s).

## Recommendations (not implemented)
1. **Tiered validation:** content iteration = build/refine check (≈ 3 s cached) + semantic panel (≈ 10 s); template or
   runtime change = functional suite; milestone acceptance = technical check + full suite on representative outputs.
2. **One documented combined browser tool** (functional + semantic, one pass), guides in parallel (estimate: ≈ 4 instead
   of ≈ 12 minutes).
3. **Incremental technical check:** skip screens with an unchanged content hash, reuse the build's render cache.
4. **Trust validated pins** in the composed build; a text-only `--check` for composition edits.
5. **Targeted AI briefs:** pass only the relevant standard sections (today ≈ 100–140k tokens per reference
   regeneration); keep `--apply --check` iteration; close the standards gaps (ROADMAP W2) before the next regeneration.
6. **Process:** patch scripts as files; check a new rule against the whole library before making it an error.

Essential during development: build/refine check and the semantic panel. Essential at milestone acceptance: the
functional suite, `check.js` and the Presales regression (a demo rebuild plus `check`), and the user's visual review.

## W1 Round 1 results (E1 + E2, 2026-12-08, measured)
Measured with `factory.js check` and `factory.js metrics` on temporary builds of the four C2.3 outputs (same validated
content, built with the new runtime; the accepted deliverables were not rebuilt or changed). No content was regenerated.

| Measure | C2.3 baseline | Round 1 |
|---|---|---|
| Browser validation of the four C2.3 outputs | 3 tools run one after another: `check.js` 302 s + Coach functional 312 s + semantic ≈ 38 s ≈ **10.9 min** | **one command, 4 in parallel: 158 s and 161 s** (two runs) ≈ −75 % |
| Per guide, all browser checks | sign-in ≈ 80 s · domain ≈ 115 s · policy ≈ 193 s · composed ≈ 261 s | 41 s (alone) / 57–61 s · 79 s · 126–128 s · 158–161 s (in parallel, so with CPU contention) |
| Browser walks over the steps of one guide | 3 (+ the functional scenario) | 1 (+ the template journey) |
| Wait per guide step | 1.75 s fixed + 0.26 s + 0.04 s (three walks) | settle signal: 0.79–0.86 s on average (cursor glide, crossfade and scrolling actually finished) |
| Wait per demo step (new build) | 0.9 s fixed + scrolling wait | 0.62–0.69 s on average |
| Content-only iteration | build check + ≈ 10 min browser regression per round | build check only (tier rule; the browser suite is not needed) |
| Test scripts written per session | 2 scratchpad scripts, rewritten | 0: project tool (`check.js`, `themes/coach/check.js`) |
| Timing data | none | every command, phase and check (`.metrics/runs.jsonl`) |

**Validation results.** Acceptance run (one command, 6 targets, 161 s): the four guides pass the runtime checks, the Coach
step and semantic checks on all 136 learner steps and the journey (25–26 checks each); a new-player demo build (30 steps)
and an older demo build with its Studio pass. Fault tests on temporary copies: a broken settle signal fails with 42
settle-timeout issues (exit code 1, step checks skipped, never passed); a guide with examples removed from the floating
bar, a seeded script error and a seeded network request reports all three (5 example steps, the error, the request).
Older builds (sign-in guide, ref-poc demo) are detected and checked with the earlier fixed waits. The new error-level
raw-bold rule passes on all six buildable Guide References before it was kept as an error (the legacy pin refuses, as before).

**Corrections to the baseline from the telemetry.**
- A cached `guide build --check` takes **1.7–51 s**, not ≈ 3 s (sign-in 1.7 · find 11.1 · domain 15.3 · system 33.8 ·
  data set 47.8 · policy 51.0 s), with the render cache 100 % reused: the time is in evidence (2.6–15.6 s), signals
  (2.5–11.5 s) and validate (4.8–23.7 s), JavaScript work over the screens. Input for E3.
- The composed build (≈ 80 s): **74.7 s is the re-validation of the three pinned references**; assembling and writing
  takes 4.9 s. Trusted stamps (E3) target this directly.

**Not measured yet.** AI token use: no subagent ran in this round; `metrics note` is in place and E4 is measured on the
next real authoring task. Main-session tokens remain unavailable to the Factory.

## W1 Round 2 results (E3 + E4, 2026-12-08, measured)
Measured with `factory.js metrics` on a scratch copy of cdgc-create-policy (the longest Guide Reference) and on the
existing outputs, read-only. No content was regenerated. "Cold" = first run after a Factory code change (every stored
result is invalid then by design).

| Measure | Before (Round 1) | Round 2 |
|---|---|---|
| `guide build --check`, nothing changed (policy) | 64 s | **5.7 s** (trusted stamp; same output) |
| Content edit + `--check` (policy: learner text changed) | 65 s (evidence 17.0 · signals 14.4 · validate 26.6 s) | **8.9 s** (evidence 0.8 · signals 0.01 · validate 1.2 s); warnings identical to the uncached run |
| `guide compose build --check`, references unchanged | 77 s (74.7 s re-validating 3 references) | **4.6 s** (cold 57 s); output identical |
| `factory.js check` of an unchanged demo / composed guide | 32 s / 179 s (older builds, fixed waits) | **0.6 s / 0.4 s** (passing result reused; no browser) |
| Evidence read by an author for 4 visits (policy, 210 KB file) | whole file | 29 KB (`--visits 25-28`); 7 KB (`--find "add relationships"`) |
| Refinement brief for 5 steps | request line only; author reads story.json + guide.json + evidence ≈ 250 KB | request.md 6.9 KB with the steps' content, warnings and evidence command |
| Subagent usage | recorded by hand (`metrics note`) | automatic (SubagentStop hook; verified live) |
| Invalidation tests | none | `npm test`: 5 tests, 0.3 s |

**Validation results.** Memo hits and misses are visible per run (`memo.<kind>.hit/miss` in `.metrics`). A content edit
misses the validation stamp and re-validates, with identical warnings; a code change invalidates everything (engine
fingerprint test). The composed check gives identical output cold and warm and now says when a validation was reused.
`guide refine --steps` with an unknown step refuses before anything is written. A failing check is never stored.

**Not measured.** AI token savings (measured on the next real authoring task with the hook data; no regeneration for
benchmarking); compose pack timing; Demo Reference generation and customer builds (not stamped; customer builds keep
their M08 caching). Cold runs after a code change are as slow as before.

## C3 measurements (2026-12-08, actual; first real authoring after W1)
Two composed guides, three tasks each (Sign In → Glossary Domain → Governance Policy, 63 learner steps, 63 screens):
`outputs/guides/general/domain-and-policy-shared-context` and `outputs/guides/riyadh-municipality/glossary-and-policy-foundations`.

| Measure | Result |
|---|---|
| AI authoring of the business context, generic guide (one `factory-author`, Opus) | 6.0 min · 11 requests · peak context 81k tokens · 81k written to cache · 10k output · 764k processed in total (88 % cache reads) |
| AI authoring, customer guide incl. public research and the customer profile | 8.3 min · 23 requests · peak context 99k · 99k written to cache · 18k output · 1.86M processed in total (94 % cache reads) |
| Authoring input | context pack ≈ 11 KB + composition text copied from an accepted guide (no evidence, no screens, no reference regeneration) |
| Comparison | W1 baseline: regenerating one reference cost about 100–140k tokens (per reference). A three-task context cost one author with an 81–99k peak context; no reference was re-authored |
| `guide compose build --check`, context unchanged | **8 s** (both guides) |
| Context-only change, engine unchanged | **52–78 s** (new personalized screens: learner screens and validation of each task again; evidence and signals reused). The C3 proposal estimated seconds; the measured cost is about a minute |
| Same after a Factory code change | 86–211 s (cold: everything is invalidated by design) |
| `guide compose build` (write) | 12–21 s |
| `guide compose pack` / `context` | 3.2–3.4 s / 21 s cold, ≈ 4 s warm |
| Browser suite, both guides in parallel | 157 s wall-clock (67 learner steps each, 26/26 journey checks, no issues); one guide alone 132 s |
| Engine tests | `npm test`: 13 tests (8 for the context), under 1 s |

**Not measured:** main-session tokens (only in Claude Code's own usage view). Optimization candidate (not done): a
context change that touches only some tasks re-validates only those (already per reference); a persona or
organization change touches every task.

### C3 business-content revision (2026-12-08/09, actual)
| Measure | Generic | Riyadh |
|---|---|---|
| Revision agent (Opus), wall time | 7.4 min | 6.7 min (in parallel) |
| Values revised | 2 descriptions, 1 new policy asset, purposes, summary, 1 lead | 13 descriptions/definitions, 2 comments, purposes |
| Requests · peak context · output | 17 · 71k · 5.9k | 15 · 75k · 11k |
| Time inside `guide compose build --check` | 368 s of 445 s (3 runs: 170 s cold after an engine change, 139 s, 59 s) | 278 s of 400 s (2 runs: 137 s, 141 s) |
| Phases of a context-changed check | learner screens 51–58 s · validate 62–76 s · context screen check 14–15 s · evidence and signals reused (1 s; 14–16 s once after the engine change) | same |
| Final check / build (main session) | 61 s / 18 s | 43 s / 17 s |

About three quarters of each agent's time was waiting for full re-validation of the personalized screens. Every context
change re-derives all 63 screens (the screen cache key covers the whole map) and re-runs the learner validation, although
a description change touches only the screens that show it. Improvement options: docs/project/ROADMAP.md W2 (C3 efficiency).

### C3 efficiency: fast context tier and per-screen keys (2026-12-09, actual; telemetry `.metrics/runs.jsonl`)
| Scenario (Riyadh customer guide, 3 tasks, 63 screens) | Before | After |
|---|---|---|
| Context error caught (`--check --fast`, weak description) | after a full check (about 140 s) | 0.27 s |
| Fast context check, passing | — | 0.23 s (generic) · 0.29 s (Riyadh) |
| Full `--check` after one description changed | 137–141 s (learner screens 51–58 s, validate 62–76 s) | **11 s** (learner screens 1.7 s, validate 1.5 s) |
| Full `--check`, nothing changed | 6 s | 6 s |
| Full `--check` after a Factory code change (cold) | 86–211 s | 106–148 s (unchanged: backlog item) |

Reliability: both guides rebuilt after the change are byte-identical to the builds made before it; the accepted C2.3
composed guide and the cdgc-create-policy reference pass their checks; tests cover the key (scoped, unscoped, elements,
private maps, encoded text, chained maps, no occurrence test). A first version that decoded every screen for the
occurrence test cost 46 s per run; occurrence is now memoized per screen.

### Saudia comprehensive customer guide (2026-12-09, actual; no extra benchmarks)
6 tasks from 2 recordings, 132 learner steps (139 in the browser), 128 screens, 17 context assets, 270 value bindings.
| Stage | Time | Notes |
|---|---|---|
| Plan, check, approval | about 2 min | main session; includes the user's answer |
| `guide compose pack` | 169 s | reference verification 28 s; the rest is unphased (context pack) |
| Authoring agent (Opus): profile research, context, composition text | 18.6 min | 28 requests · peak context 126k · output 25.8k · 3.02M processed (91% cache reads) |
| of which full `--check` runs | 836 s (75%) | 258 s and 527 s (both failed late), then 3 × 17 s |
| Main-session fix (one recorded option rebound) | 0.3 s fast + 219 s full | learner screens 99 s, validate 87 s |
| Build | 45 s | 26.5 MB |
| Browser check | 241 s | 139 steps, journey 26/26, no issues |
| Total wall time | about 33 min | |

## F1 Factory Foundation measurements (2026-12-09, actual)
Machine: the user's Windows workstation; Node 24; Playwright Chromium. All runs below with the guide recordings
unavailable (renamed away) and, for cold runs, the shared cache cleared first (`factory.js cache --clear`).

| Run | Result |
|---|---|
| 7 Guide References, cold (sequential `guide build`, evidence + learner screens + validation + write) | 325 s (8–87 s each), 0 warnings |
| 7 Guide References, warm (nothing changed) | 8 s total (1–2 s each) |
| Composed generic guide (7 tasks, references validated) check + build | 6 s cold, 5 s warm |
| Composed Riyadh guide (4 tasks under a context) check + build | 85 s cold (tasks validated in parallel), 5 s warm |
| Composed Saudia guide (7 tasks under a context) check + build | 142 s cold (tasks validated in parallel), 8 s warm |
| Everything above in one run | cold 559 s, warm 28 s |
| Before F1 (same 7 references, cold, cache present) | 637 s for the references alone (validation), 415 s after the render pool |
| Cache after the cold and warm runs | 118 MB (was 27.3 GB of guide screens before F1) |

Storage:

| Item | Before | After |
|---|---|---|
| Guide recordings (2) | 5.2 GB | 160 MB archives (verified by full restoration) + 9 MB active metadata and catalogs |
| Recorded screens as stores (433 screens, 8 recordings; lossless round trip) | 4.66 GB | 105 MB |
| Set-aside archive folders (17) | 4.52 GB | 438 MB (`.packed`, verified) |
| Guide screen cache | 27.3 GB | 53 MB (skeletons) |
| A Guide Reference with its own recorded source | (depended on the recording) | 12–17 MB of screens + 0.1–0.4 MB recording slice |

AI usage (subagent hook, F1 authoring): concepts, 2 worlds, 7 references, 3 compositions/contexts, library metadata:
14 subagents, 45.2 M tokens processed (mostly cache reads), about 107 subagent-minutes (parallel runs overlap). A
reference author used 3.2–6.6 M tokens and 2.5–8.5 min; a customer context author 4.6–5.4 M tokens and 12–14 min of
authoring (the Riyadh figure of 31.7 min includes a resumed follow-up after an engine fix).

Targets of the F1 brief and the measured position (build and validation time; AI authoring time is listed separately):
- general guide from existing references ≤ 2 min: 6 s (plus about 1.3 min for the connecting text author) · met;
- existing customer ≤ 5 min: 85–142 s of Factory time (contexts reused from the customer world; the context author's
  time comes on top when new values are needed) · Factory part met;
- new customer ≤ 10 min: 85–142 s Factory time + 12–14 min context authoring for 4–7 tasks · not met for 7 tasks
  (authoring dominates; see recommendations in the F1 report);
- Factory processing ≤ 2 min cold: 7 tasks validated cold in parallel under a context in 135 s; 7 separate reference
  builds sequentially 325 s · close for a composed guide, not met for sequential reference builds;
- ≤ 30 s warm: 28 s for all 7 references and 3 guides · met.
"Build completed" and "fully validated" are the same event here: every number includes the full validation (no
validation was skipped to improve a time); browser checks are listed separately.

## First PXC Reference Demo: `marketplace-trusted-analytics-sharing` (2026-12-11)
The first generation from a `.pxcap` recording. Sources: `.metrics/runs.jsonl` and the session's usage log. **M** = measured, **E** = estimated,
**I** = inferred from measurements. Wall time 30.7 min (M), of which 4.9 min was idle (a mistake of the main session, see finding 1): 25.8 min without it (I).

| Stage | Time | |
|---|---|---|
| Start, inbox, choosing the id | 24 s | M |
| Import (including a playback build) | 82 s | M |
| Evidence and brief, first run: privacy detection about 50 s, evidence 109 s, brief and pictures 103 s | 261 s | M (split from log times) |
| Finding the signed-in person by hand | 50 s | M |
| Evidence and brief, second run after the privacy map changed | 141 s | M |
| Authoring (Opus), knowledge retrieval included (7 searches, 19 s summed) | 543 s | M |
| Build, first (nothing cached) / after corrections | 60 s / 4 s | M |
| Review pictures, 68 steps / 13 changed steps | 40 s / 24 s | M |
| Independent review / recheck | 120 s / 14 s | M |
| Corrections by the author | 92 s | M |
| Idle | 294 s | M |
| Browser check, 68 steps, journey 18/18 | 45 s | M |
| Gaps between the steps | about 50 s | I |

| Tokens (M) | Author | Reviewer | Both | Main session, to the final check |
|---|---|---|---|---|
| Requests | 18 | 7 | 25 | 28 |
| Fresh input | 38 | 16 | 54 | 66 |
| Cache writes (new content) | 362,538 | 188,452 | 550,990 | 160,237 |
| Cache reads | 4,328,831 | 757,889 | 5,086,720 | 3,327,137 |
| Output | 66,845 | 12,662 | 79,507 | 15,641 |
| Total processed | 4,758,252 | 959,019 | 5,717,271 | 3,503,081 |

The main-session figure includes part of the performance analysis itself. Correction round: 1.44M author and 0.39M reviewer tokens (M).

**Size (M):** recording 18.1 MB, 88 screens, 79 recorded clicks, 16 focus markers (all used); 68 steps, 7 chapters, 28 visits skipped; `demo.html` 10.6 MB; reference folder 53 MB,
recording folder 68 MB. About 23.5 minutes of presentation (E).

**Comparison** (other recordings, other sizes; only indicative):
| | `cdq-customer-profiling` (HAR) | `idmc-platform-overview` (HAR, before L-90) | This one (PXC) |
|---|---|---|---|
| Screens / steps | 19 / 24 | 54 / 52 | 88 / 68 |
| Subagent tokens, total / per step | 4.21M / 175k | 6.38M / 123k | 5.72M / 84k |
| Wall time | not recorded | 25 min | 30.7 min (25.8 without idle) |
| `reference` (evidence, brief), per screen | 2.6 s | not recorded | 3.0 s first run, 1.6 s second |
| Review pictures / check | 51–62 s / 64 s | 117 s → 36 s / 106 s → 39 s (after L-90) | 40 s / 45 s |
| `demo.html` | 4.1 MB | 9.9 MB | 10.6 MB |
| Expanded screen, sampled | 4.0M characters | 2.5M | 14.4M average, 23M largest |
The 15 to 16 minutes estimated in L-90 were not reached: the recording is larger, and preparation alone (import to brief) took 9 minutes.

**Reused:** 55 of 68 review pictures, all 60 cleaned screens at the second build, 53 of 88 screens at the second evidence run, the library metadata. 69 `evidence` lookups by the author cost about 4 s in all.

**Findings**
1. Idle (M): the main session's background wait never saw its signal, so the check started 4.9 min late.
2. Privacy (M): the signed-in person was not detected (L-89), so evidence, brief and pictures were made twice: 141 s, plus 50 s of looking.
3. Heavy PXC screens (M): catalog screens expand to 22M characters; 19.4M are 11 inlined pictures and about half is duplicated. Compressing one takes 348 ms (29 ms for an IDMC screen). This
   explains most of the slow first build and import (I).
4. The import builds a playback demo (inside the 82 s); its cleaned screens are not reused, because the privacy map changes them (M). Whether anyone uses that playback is not verified.
5. All 88 screens are rendered once only for privacy detection, then again (M, about 50 s).
6. The author carries up to 363k tokens of context through 18 requests; 91% of its tokens are cache reads (M). All 44 screen pictures are read, although 28 visits end up skipped.
7. One of the three must-fix findings (a highlight and its click not in one view) could have been found by a check; hidden marked elements are not flagged in the brief.
8. The main session named the wrong folder for `library.json`; the author searched the code for it (M; small cost).

**Not available:** phase times inside `import` and `reference`, the split of authoring into reading, planning and writing, main-session tokens in `metrics`. The `seconds` of a resumed subagent include its idle time.
Recommendations: ROADMAP.md, item 13. Nothing was optimized.

## First PXC guide recordings: six Guide References (2026-12-11)
Two `.pxcap` guide recordings processed in one run: `cdgc-glossary-hierarchy` (94 screens) and `idmc-admin-users-groups-roles` (50). Sources: `.metrics/runs.jsonl` and the session's usage log.
**M** = measured, **E** = estimated, **I** = inferred. Wall time 50.4 min to the last browser check (M); about 40 min without the Task Discovery Review (10.2 min, M, which includes writing the question).

| Stage | Time | |
|---|---|---|
| Import: Administrator / CDGC | 12 s / 112 s | M |
| Privacy check, first run with the evidence of all 144 screens: Administrator / CDGC | 60 s / 186 s | M |
| Privacy check, five repeats after map corrections | 127 s | M |
| Outline and catalog validation, six runs | 48 s | M |
| Business worlds and Administrator concepts (two authors in parallel; knowledge retrieval included) | 213 s | M |
| `guide new` / `guide brief`, six guides | 40 s / 358 s | M |
| Guide authoring (six authors in parallel; knowledge retrieval included) | 304 s wall, 1,569 s summed | M |
| of which `guide build --check`: 19 runs, 9 failed; the three slowest (66 to 92 s) overlapped | 351 s summed | M |
| Build, six guides | 38 s | M |
| Library metadata (in parallel with the check) | 39 s | M |
| Browser check, one guide after another | 345 s | M |

| Tokens (M) | 6 guide authors | 2 world authors | Metadata | All subagents | Main session, to the final check |
|---|---|---|---|---|---|
| Requests | 79 | 15 | 5 | 99 | 40 |
| Fresh input | 166 | 30 | 10 | 206 | 100 |
| Cache writes (new content) | 1,049,637 | 293,631 | 50,949 | 1,394,217 | 225,205 |
| Cache reads | 9,894,518 | 1,317,190 | 247,809 | 11,459,517 | 6,789,013 |
| Output | 100,482 | 27,772 | 3,379 | 131,633 | 35,373 |
| Total processed | 11,044,803 | 1,638,623 | 302,147 | 12,985,573 | 7,049,691 |

| Guide (M) | Screens | Learner steps | Author tokens · requests · peak context · time | Check | Size |
|---|---|---|---|---|---|
| `cdgc-glossary-domain` | 20 | 22 | 1.51M · 12 · 155k · 262 s | 52 s | 2.0 MB |
| `cdgc-glossary-subdomain` | 31 | 32 | 1.36M · 10 · 186k · 290 s | 65 s | 2.9 MB |
| `cdgc-glossary-business-term` | 40 | 37 | 1.86M · 13 · 182k · 304 s | 71 s | 4.0 MB |
| `administrator-create-user` | 20 | 23 | 2.44M · 17 · 179k · 285 s | 59 s | 2.5 MB |
| `administrator-create-user-group` | 10 | 11 | 1.19M · 10 · 154k · 134 s | 46 s | 2.0 MB |
| `administrator-create-user-role` | 17 | 18 | 2.69M · 17 · 192k · 294 s | 54 s | 2.3 MB |

**Size (M):** packages 5.0 and 14.0 MB; 11 focus markers, all used; 143 learner steps, 3,582 words of learning content; pages 15.7 MB; recording folders 60 MB, reference folders 68 MB.

**Comparison** (other sizes; only indicative): subagent tokens per step 91k here, 84k in the first PXC Reference Demo. Peak context of a guide author 154k to 192k; the W1 baseline gives about 100k to
140k tokens for regenerating one reference. `guide brief` averaged 60 s here, about 45 s in the 15 earlier runs (I). There is no earlier full guide generation with the same measurements.

**Reused:** the validation of all six guides at the build; the world's string extraction; the Administrator's evidence screens only 2 of 47 times.

**Findings**
1. Repeated rendering (M): the 144 screens are rendered once for discovery; the briefs then render the tasks' 138 screens again (136 not cached) and 272 more times for the signals: 358 s.
2. The browser check waits (M): 291 s of 343 s are fixed or settling waits. The six guides were checked one after another; that was the main session's choice.
3. Privacy (M): the Administrator's labels were taken for people, two stakeholder names were missed, and each repeat of the check costs 10 to 38 s: 127 s, plus reading code and the approved fix.
4. Author iterations (M): 9 of 19 checks failed. Three authors named the same avoidable cause, a choice in a check-box table; one false warning came from a doubled entered value.
5. CDGC screens are slow to import (M): 1.2 s a screen, against 0.2 s for the Administrator. The heavy screens of PERF-2 are the likely cause (I). Guide recordings build no playback, so it is not PERF-3.
6. Author context (M): cache reads are 90% of the guide authors' tokens; six authors read the same standards.
7. Parallel authoring works (M): 1,569 s of work in 304 s.

**Not available:** phase times inside `import` and `guide brief`; the split of authoring into reading, retrieval and writing. There is no independent review step for guides.
Recommendations: ROADMAP.md, item 13 (PERF-9 to PERF-13). Nothing was optimized.

## First composed guide from PXC references: `user-access-setup/set-up-user-access` (2026-12-11)
Three existing Guide References joined into one generic guide (role, group, user). Sources: `.metrics/runs.jsonl` and the session's usage log. **M** = measured, **I** = inferred from measurements.
Wall time 315 s from the request to the last step before the final report (M), including the user's answers; about 112 s of it lies between the first plan question and the approval (M).
The initial guide only; the later assessment of its entity consistency is not included.

| Stage | Time | |
|---|---|---|
| `guide compose list` / `check` / `approve` | 0.3 s / 0.3 s / 0.3 s | M |
| `guide compose pack` (verification, pins, context pack) | 3.6 s | M |
| Authoring of the connecting text (Opus) | 35 s | M |
| of which `guide compose build --check`, one run, passed | 0.7 s | M |
| `guide compose build` (all three validations reused, 45 cleaned screens reused) | 1.1 s | M |
| Browser check: 50 steps walked, journey 27/27 | 87.6 s | M |
| of which walk / journey | 55.4 s / 28.2 s | M |
| of which waiting for screens to settle (85 waits) | 76.8 s | M |

| Tokens (M) | Author | Main session, to the final report |
|---|---|---|
| Requests | 4 | 13 |
| Fresh input | 8 | 34 |
| Cache writes (new content) | 69,726 | 93,056 |
| Cache reads | 165,792 | 1,229,520 |
| Output | 3,519 | 7,375 |
| Total processed | 239,045 | 1,329,985 |

**Size (M):** 3 tasks, 12 chapters, 46 learner steps, 45 screens; `guide.html` 3,593,345 bytes (3.6 MB).

**Comparison** (other sizes; only indicative): the F1 general guide took 6 s of Factory time plus about 1.3 min of text authoring; this one 1.1 s to build plus 35 s. Checking the three references one by one
took 159 s; the composed guide 87.6 s. The browser check was 88% waiting, as in the six references (85%).

**Findings**
1. The browser check is the longest step, and nearly all of it is waiting (M). PERF-10 already covers it.
2. Reuse works (M): no task was validated again and no screen was cleaned again.
3. The low cost includes no business context (I): none was written, so entity planning and its checks did not run. A version with a context will cost more and is not comparable with these figures.

**Not available:** the user's own answering time, separate from the session's. There is no independent review step for guides.
No new recommendation. Nothing was optimized.

### r002 of the same guide: with an entity plan (2026-12-11)
Sources and labels as above. The same 3 tasks, 46 learner steps and 45 screens; a business context was added (5 assets, 19 value bindings). The engine and standards work before it is not part of these times.

| Stage | r001 | r002 | |
|---|---|---|---|
| Authoring (Opus), its checks included | 35 s | 236 s | M |
| of which `--check --fast`, 3 runs, 1 failed | none | 1.4 s | M |
| of which full `--check`: first (cold, refused) / second (passed) | 0.7 s (reused) | 32.8 s / 11.5 s | M |
| `guide compose build` (validations reused; 44 of 45 screens prepared again) | 1.1 s | 16.7 s | M |
| Browser check, 50 steps, journey 27/27 | 87.6 s | 95.8 s | M |
| of which waiting for screens to settle | 76.8 s | 76.4 s | M |

| Author tokens (M) | r001 | r002 |
|---|---|---|
| Requests | 4 | 17 |
| Fresh input | 8 | 34 |
| Cache writes (new content) | 69,726 | 145,089 |
| Cache reads | 165,792 | 1,818,206 |
| Output | 3,519 | 15,696 |
| Total processed | 239,045 | 1,979,025 |

The main session used 3.60M tokens in 11 requests for the engine and standards work, the build and this check together (M; they cannot be told apart).
`guide.html` 3,594,234 bytes (M), 889 bytes more than r001.

**Findings**
1. The entity plan costs about 200 s and 1.74M author tokens more (M); 92% of the author's tokens are cache reads. It is the price of one coherent story, and only guides with dependent tasks pay it.
2. The new checks are cheap (M): 49 to 76 ms for each phase that uses them.
3. The browser check is still mostly waiting (80%; PERF-10).
No new recommendation. Nothing was optimized.

### r002 rebuilt: branding and the shared-screen fix (2026-12-11)

| Stage | Before | Now | |
|---|---|---|---|
| Authoring | 236 s | none (no content changed) | M |
| `guide compose build`, engine part (3 tasks validated again after the engine change) | 16.7 s (whole command) | 8.3 s | M, not comparable |
| Browser check, 50 steps, journey 27/27 | 95.8 s | 93.6 s | M |
| of which waiting for screens to settle | 76.4 s | 75.3 s | M |
| Screens / `guide.html` | 45 / 3,594,234 bytes | 47 / 3,708,357 bytes | M |

A demo built to a temporary folder (`cdq-customer-profiling`, 24 steps): browser check 35.7 s, journey 17/17 (M). Another session was generating a demo at the same time, so the times may be higher than usual.

**Findings:** the two extra screens and the logo add 114 KB (3%). The browser check is still mostly waiting (80%; PERF-10). No new recommendation.

### First PXC customer demo: stc (2026-12-11)
Sources: run telemetry and the subagents' recorded usage. M measured, I inferred. `stc/mobile-revenue-growth-marketplace`, Standard mode, from `marketplace-trusted-analytics-sharing`: 68 steps, 7 chapters,
60 shown screens (88 captured), 361 shared parts, `demo.html` 10.4 MB. About 32 min from the pack to the final pictures, waits included (I).

| Stage | Time | |
|---|---|---|
| `customer pack` | 95.5 s | M |
| Authoring (Opus) / correction round | 495 s / 155 s | M |
| `customer build --check`, 5 runs | 0.6 to 0.9 s each | M |
| `customer build`, three times | 248, 242, 210 s | M |
| of which personalization / rendering (third build) | 78.1 s / 49.4 s | M |
| Review pictures, three times | 50, 47, 49 s | M |
| Independent review / recheck (Opus) | 122 s / 100 s | M |
| Browser check, twice, journey 18/18 | 83.1, 49.8 s | M |

| Tokens (M) | Author, with corrections | Reviewer, with recheck |
|---|---|---|
| Requests | 25 | 8 |
| Fresh input | 52 | 18 |
| Cache writes (new content) | 603,794 | 455,914 |
| Cache reads | 5,310,872 | 781,815 |
| Output | 51,418 | 18,518 |
| Total processed | 5,966,136 | 1,256,265 |

**Findings**
1. Building is the longest engine work: 700 s in three builds (M). The third changed one highlight and one text and still prepared every screen (PERF-14).
2. Each review renders all steps again after the build rendered them (PERF-15).
3. 89% of the author's tokens are cache reads (M).
4. The review found 11 points: 10 fixed in one round, one finished by hand after the recheck. The final check found no issues.

**Not available:** the main session's tokens; the time a saved customer world spares, because stc had none. Nothing was optimized.

### Customer demo performance sprint (2026-12-11)
Same machine, the stc demo, measured (M) unless marked. Same story before and after: 88 of 88 screens, `demo.html` and the replacements identical; a composed guide identical byte for byte.

| Engine step | Before | After |
|---|---|---|
| `customer build`, cold / unchanged / one text changed | 202 / 123 / 129 s | 46 / 8 / 19 s |
| `customer pack`, cold / reference prepared / again | 101 / not available / 31 s | 33 / 6 / 3 s |
| `customer build --check` (now also writes `check.md`) | 1.1 s | 3.1 s |
| Author agent's starting context (fresh session) | 43.1k tokens | 15.9k tokens |

**Regeneration of stc from the same brief,** isolated, without the saved stc mapping:

| Stage | Before | After |
|---|---|---|
| Pack | 99 s | 6 s |
| Authoring | 495 s | 228 s |
| Build and pictures | 303 s | 116 s |
| Review | 122 s | 114 s |
| Corrections | 155 s | 36 s |
| Rebuild, pictures, browser check | 295 s and 316 s | 82 s |
| Recheck | 100 s (with a check) | 23 s |
| Discovery, approval, coordination | 174 s | 174 s (carried over, not measured again) |
| **Total, one correction round** | **34 min 19 s** | **about 13 min** |
| Extra correction after the blind comparison (with two builds) | | about 4.5 min |

| Tokens processed | Before | After, one round | After, all rounds |
|---|---|---|---|
| Author | 5,966,136 (25 requests) | 1,731,361 (11) | 2,539,101 (15) |
| Reviewer | 1,256,265 (8 requests) | 874,052 (7) | 874,052 (7) |
| Total | 7,222,401 | 2,605,413 | 3,413,153 |

Engine-code files the author read: 0 (about 16 before). The regeneration still started with the 43k context (the session had loaded the old agent definition); a new session saves about 0.5M more (estimate).

**Quality.** A blind comparison by a fresh reviewer (337,143 tokens) found the two demos close to equivalent and preferred the older one at about 65% (personalization 8.5 against 7; the older one was already corrected and accepted). Its
main points (chat dates, locations, names, live typing) were then corrected and not compared again. The browser check passes 18 of 18. No private name is left on any of the 88 screens.

**Remaining bottlenecks:** rendering when names change on every screen (27 to 47 s, varying with the machine), the review's pictures (43 to 52 s) and the browser check (38 to 76 s, beside the pictures), and the pack's size (about 45k tokens, the larger part of an author's context).
**Limits:** one regeneration, so no spread is known; the machine was not always idle; discovery, approval and coordination are carried over from the earlier run; subagent tokens only (the main session's are not available); another reference or
a shorter demo can differ. One-time cost per reference: about 20 s of screens, plus 32 s of pictures made by the first pack.
**Visual acceptance:** the user reviewed and approved the regenerated demo on 2026-12-11, after the corrections above. It is now `stc/mobile-revenue-growth-marketplace` r004.

## Product organization (layout 3), 2026-12-11
Same machine, same content, previous engine against the new one; seconds.

| Operation | Previous engine | New engine |
|---|---|---|
| Customer demo `--check`, cold / warm cache | 3.7 / 2.5 | 3.6 / 2.5 |
| Composed guide `--check`, cold / warm | 2.9 / 0.55 | 2.8 / 0.54 |
| Guide Reference `--check`, warm | 0.25 | 0.22 |
| Library search, 300 test references | 1.8 | 1.2 |

"Cold" reused screens rendered earlier on the copy. Migration of 14 folders: 0.3. No AI was used: the migration rebuilds nothing.

## Knowledge Bases (D-P26, 2026-12-11)
One run each, on a copy of the workspace; Opus; the author and reviewer ran as their own sessions, not as subagents of one, so totals are not strictly comparable with the first PXC reference above. All measured.

| | Before | Now |
|---|---|---|
| Reference authoring, `marketplace-trusted-analytics-sharing` | 543 s, 4,758,252 tokens | 470 s, 2,394,225 tokens |
| of which documentation | 7 searches, 19 s | 7 searches, 12.6 s, about 8,500 tokens |
| Independent review | 120 s, 959,019 tokens | 167 s, 793,327 tokens, with 18 documentation lookups (28 s, about 23,000 tokens) the review was asked to make |
| One search, running server / command line | 6–15 ms / 0.8 s | about 30 ms / 0.5 to 1.1 s |
| Clean setup with both packages, nothing cached | | 14.6 s; 300 MB on disk |

## Generation performance plan, Phase 1 and 2 (A1–A10, PERF-8), 2026-12-11

Deterministic benchmark, no AI: the AI Governance recording (63 heavy catalog screens, about 45k elements each; 71 steps) imported into a scratch
workspace, `reference` without a map (detection) and with the approved map, then the approved story generated, reviewed and checked, then a one-sentence
change to one step generated, reviewed and checked again. Same machine; the old engine is the last commit (81178d1 plus the uncommitted work before this plan). All measured.

| Stage | Before | After | |
|---|---|---|---|
| `import` | 172 s | 122 s | no playback page (A5); expanding 65 s and packing 52 s remain |
| `reference`, first run (privacy detection) | 744 s | 233 s | detection 23 s instead of a full render (A1); packed sanitized copy 19 s (A3); evidence render 99 s, brief render (pictures, regions, signals in one load) 71 s |
| `reference` with a changed map | 340 s | 219 s | all screens change with the map, so they are rendered again |
| `--generate`, first | 95 s | 95 s | of which preparing the customer screens 63 s (unchanged) |
| `--review`, first | 119 s | 61 s | measured alone; 152 s in the benchmark while other work ran |
| `check`, first | 203 s | 108 s | two pages for a demo over 20 MB; busy pages no longer counted as settle time (A7) |
| `--generate` after a one-step change | 6.6 s | 3.1 s | measured alone; 43 s in the benchmark, the engine code changed during the run (cache keys) |
| `--review` after it | 15.9 s | 11.1 s | |
| `check` after it | 221 s | 15–21 s | 3 steps walked, 68 reused, journey not run again; same result as a full walk with an injected defect |
| Deterministic total (all rows above except the changed map) | 1,576 s (26.3 min) | 648 s (10.8 min) | −59% |

Not repeated in the after run: the two `reference` re-runs and the search by hand caused by the missed signed-in person (1,042 s in production); detection now finds the person, the initials,
the e-mail address, the login inside a link and both internal hosts on the first run (7 entries; every approved value is replaced).

**Equivalence:** `demo.html` (46,360,069 bytes), `signals.json`, `evidence.md` and `generation-report.md` byte-identical; `evidence.json` identical except its timestamp; packed renders gave
identical inventories on 63 of 63 screens (82 s expanded, 68 s packed); the packed sanitized copy is identical on all 63 screens. `npm test` 220 of 220.

**Sizes:** sanitized copy 1.2 GB → 44 MB; workspace cache 1.6 GB → 319 MB; recording folder 187 → 142 MB; `demo.html` unchanged (A11 not done).

**Authoring context (A10):** the default brief 137 → 116 KB (the content of the page as a whole, 54 lines; rows further down that no click or mark uses, 21; text that appears next, left out; all in
`brief-full.md`, 148 KB, with the full-size picture of each visit); sheets 1480 → 1100 px (ids and small text readable, checked by eye on visits 18–19); two of the author's marks flagged as not
visible on their screen, two as below the visible area. Token effects of A9 and A10 are measured on the owner's re-recording (no AI run for the benchmark).

**Closure round (2026-12-12):** the review now uses the check's window (1512×860; first review 65 s, no step flagged, in agreement with the check: 1536×760 flagged three); privacy detection also confirms a person
without a login (user menu with a person area, greeting), with unchanged detection on this recording (7 entries); `npm test` 221 of 221. Not done: one page load per screen (A2: the evidence render, 99 s,
stays separate from the brief render, 71 s) and direct packing at import (A5: packing 52 s, writing the full screens about 28 s of the 65 s; it needs a change to the shared pack entry point). The benchmark
recording, its reference and the scratch workspaces were removed after this measurement.

## Recorder intent end-to-end validation: `cdgc-ai-governance-regulation` (2026-12-12)

The owner's re-recording, generated fresh in a new session with the engine of 725cc1b (Recorder intent, L-120) and visually approved. Source: `.metrics/runs.jsonl` (M = measured).
43 screens, 41 recorded clicks, 18 focus markers; 53 steps, 8 chapters, no visit skipped; `demo.html` 30.1 MB; reference folder 98.7 MB, recording folder 94.9 MB.
Wall time from `inbox` to the final browser check 19.5 min (M), including the product confirmation.

| Stage | This run (43 screens) | A1–A10 benchmark (63 screens, deterministic) | |
|---|---|---|---|
| `import` | 57 s | 122 s | M |
| `reference`, first run (privacy detection, evidence, brief) | 150 s | 233 s | M; detection complete on the first run, no second run |
| Authoring (Opus) | 522 s | – | M; first PXC reference: 543 s |
| `--generate`, first / after corrections | 61 s / 3.5 s | 95 s / 3.1 s | M |
| `--review`, first / after corrections | 88 s / 23 s | 61 s / 11 s | M; 10 steps pictured again |
| Independent review (Opus) | 134 s | – | M; first PXC reference: 120 s |
| `check`, first / final | 80 s / 35 s | 108 s / 15–21 s | M; final walked 16 steps, reused 37 and the journey (19/19) |

The correction round was four exact reviewer sentences and three `data_findings`, applied by the main session (no correction or recheck subagent: wording-only **should** findings).

| Tokens (M) | Author | Reviewer | Both | First PXC reference (both, before corrections) |
|---|---|---|---|---|
| Requests | 30 | 13 | 43 | 25 |
| Cache writes (new content) | 186,671 | 129,261 | 315,932 | 550,990 |
| Cache reads | 3,037,076 | 1,143,251 | 4,180,327 | 5,086,720 |
| Output | 58,482 | 13,738 | 72,220 | 79,507 |
| Total processed | 3,282,289 | 1,286,276 | 4,568,565 | 5,717,271 |
| Per step | 61,930 | 24,269 | 86,199 | 84,078 |

Largest author context 187k tokens (M). **A9/A10 effect (indicative; another recording):** new content written to the author's context fell from 363k to 187k tokens (−49%), total subagent tokens per step stayed level (86k vs 84k), and no correction subagent was needed (first PXC reference: 1.83M correction tokens).

**Marker coverage:** 18 of 18 marks highlighted with their own element (regression run on the earlier engine: 6 highlighted, 7 through their area, 5 not highlighted); build check: no unhighlighted mark; review REVIEW-11: none substituted or omitted. **Quality:** no review **must**, 7 **should** (4 wording, applied; 3 `data_findings`, recorded); final `check` no issues; owner's visual approval.

## Customer demo personalization & performance (2026-12-12)

Record of the first customer demo generated with the demo modes (an executive demo built from a regulation-driven reference, the "MoT hybrid"), the causes found and the measured effect of the fix (L-121).
M = measured, E = estimated or a target, I = inferred. The "after" measurements are on a bench copy of the demo (same content map and story) on this machine; the engine fix is implemented and not yet validated by a fresh generation.

### Generation report of the hybrid demo (before the fix)

| Item | Value | |
|---|---|---|
| Generation after approval | 26 min 01 s | M |
| Author, three rounds | 763 / 207 / 92 s | M |
| Review / recheck | 117 s / 78 s | M |
| Full builds (four) | 49.8 / 43.5 / 49.8 / 42.1 s | M |
| Quick checks (seven) | about 9 s each, plus two failed on a path error | M |
| Review pictures | 25.3 / 25.2 / 20.0 s | M |
| Browser check | 39.3 / 38.4 / 38.8 s | M |
| Pack | 16.9 s | M |
| Author tokens (three rounds) | 6,564,666 / 2,898,125 / 1,537,996 | M |
| Reviewer / recheck tokens | 543,060 / 493,274 | M |
| Total tokens | 12,037,121 (fresh input 168, cache writes 388,360, cache reads 11,537,558, output 111,035) | M |
| Author peak context | 258k | M |
| Size | pack 356 KB, content map about 150 entries, `demo.html` 18.9 MB, 32 of 53 steps, 43 screens | M |

### Root causes

Standards (S): S1 a configured model kept by rule; S2 no whole-record coherence; S3 column names kept by default; S4 no decision on the regulatory and business frame; S5 the reference's opportunity notes read as binding; S6 product knowledge not used to decide what is configurable; S7 the review did not check coherence.
Engine and workflow (E): E1 an unscoped flat pack; E2 no multi-text replacement; E3 leftovers reported only; E4 a slow check memo; E5 no text search; E6 resumed big-context corrections, a wrong brief path, double builds, stale skill citations and no per-round telemetry. (I: the cost split between S and E is not measured.)

### Before and after (bench copy)

| Measure | Before | After | |
|---|---|---|---|
| Pack | 347 KB in one file, about 15 s | `pack.md` 86 KB, `shared.md` 84 KB, 43 screen files 237 KB; 7.3 s warm (11.2 s first after a code change) | M |
| Author reading, executive (26 kept screens) | 347 KB | 316 KB (-9%) | M |
| Author reading, Standard | 347 KB | 407 KB | M |
| `--check`, warm | 12.4 to 15.2 s | 1.1 to 1.3 s | M |
| `--check` after one entity edit | 15.9 s | 3.0 to 3.3 s (cold after a code change about 8 s) | M |
| Full build | 28.2 s | 17 s (21 s first after a code change) | M |
| Unchanged rebuild | 24.7 s | 11 s | M |
| Output | | `demo.html` and `replacements.json` byte-identical; `check.md` identical apart from the new sections and an intro line | M |

Recall of the source-world list on the demo: the Emotion record overview ("Infers employees' emotions") is flagged and the items fixed in the last correction round no longer appear. With the source terms extended by EU, Annex, workplace and employees it flags 527 texts (363 with "EU"): regulatory hybrids are detectable, and the volume shows the list is a review aid (M).

### Targets

| Target | Value | |
|---|---|---|
| Reading size, executive | 200 KB or less (about 110 KB planned as default) | E; missed: 316 KB, because the kept screens' own content dominates; `pack.md` alone meets 120 KB (M) |
| Generation after approval | 15 min or less | E, for the owner's fresh regeneration |
| Subagent tokens | 5M or less | E |
| Author peak context | 140k or less | E |
| Full builds / correction rounds | at most 2 / 1 | E |
| `--check` warm | 4 s or less | E; 1.1 to 1.3 s measured on the bench |
| Hybrid texts at the recheck | 0 musts | E |

### End-to-end regeneration after the fix (fresh session, 2026-12-12)

The owner's regeneration of the MoT executive demo (`ministry-of-tourism/executive-ai-governance` r002; 37 of 53 steps, frame adapted to the SDAIA AI Ethics Principles). The owner accepted its quality and personalization depth ("excellent, significantly better") and rejected its generation time. Sources: `.metrics/runs.jsonl`, the subagent transcripts, `content/text.js`.

| Item | Value | |
|---|---|---|
| Generation after approval | 40 min 58 s (before: 26 min 01 s) | M |
| Author / reviewer / corrector / recheck | 20.3 / 2.3 / 11.1 / 2.5 min | M |
| Engine in the orchestration (pack, two rounds of review pictures and browser check) | about 3.6 min (pack 7.2 s; pictures 59 / 48 s; check 45 / 49 s) | M |
| Full builds / `--check` runs / correction rounds | 2 (53 s, 88 s) / 12 (7.7 s average) / 1 | M |
| Subagent tokens | 22.89M (author 11.23M, corrector 9.16M, reviewer 1.26M, recheck 1.24M); 96% cache reads | M |
| Output tokens | author 122.6k, corrector 44.1k | M |
| Model time inside the agents | author 1,150 of 1,215 s; corrector 416 of 664 s | M |
| Output rate | about 106 tokens/s in both agents: wall-clock ≈ output tokens ÷ 106 | M |
| Author output that was reasoning | about 77% (99k characters written to files, about 28k tokens) | I |
| Author peak context | about 354k, compacted at 01:39 (the telemetry's "77k" is the last request) | M |
| Text searches | 266 `customer find` calls, mostly from the author's own scripts (`gen-map.js`, `collect.js`, `visible.js`); about 2 min of tool time | M |
| Knowledge retrieval | 7 calls, 3.8 s | M |
| Content map | 287 KB: 538 entries (370 exact; 313 of 40+ characters, 106 of 200+); 50 configurability citations, often repeated; 51 multi-text elements (corrector) | M |
| Reference preparation available to the author | 9 personalization opportunities; no recording business world for the demo recording | M |
| Review findings | 1 must, 5 should, 5 minor; mostly unmapped world leftovers (a reference person, retail and banking terms, glued row texts, list sort order); recheck: ready, 3 should open | M |

**Analysis.** About 88% of the wall-clock was agent time and 95% of the author's time was the model. The engine's share was about 9%. The P1–P8 measures (split pack, `customer find`, multi-text replacement, check sections, per-screen check memos, one build per round, targeted correctors, per-round telemetry) worked as designed. They shortened tool time, which is about 10% of the wall-clock, while the L-121 quality rules multiplied the AI's output: 150 → 538 map entries. Customer-independent work was still done per customer: finding the world's texts and their visibility, configurability, surface forms (glued, truncated, technical) and leftover detection. Per customer it should be only translation and story (L-122).

### Demo recording business world and world-backed customer generation: focused validation V0 (2026-12-12, L-122)
Benchmark copy of the workspace (library and the MoT context; `FACTORY_WORKSPACE`), the engine after Phases 1 to 3. No AI generation of a demo.

| Check | Result | Kind |
|---|---|---|
| V0.1 r002 rebuilt with the new engine, no world | identical except one text: a final full stop r002 had cut ("… L0 - Non-regulated" → "… Non-regulated."), the sentence-aware truncation fix | M |
| One-time world preparation of cdgc-ai-governance-regulation (real library, additive) | 2,127 candidate texts in 3 balanced parts (652 to 757 texts, about 65 KB each); 3 Opus authors in parallel: 5 min 59 s wall-clock (4 min 29 s, 4 min 49 s, 5 min 34 s), 306k subagent tokens; merge, ref resolution and check about 2 s; 2 corrections by the main session (two use-case names shown only inside other texts; one id aligned across parts) | M |
| World | 1,176 entities on 388 assets (380 names, 560 long texts, 131k characters; 90 technical and 105 composite forms), 953 kept texts; check passes | M |
| V0.2 world check without the recording (the reference's own screens) | passes; 7.4 s cold, 1.5 s warm; a bundle round trip (sealed on one copy, imported where the reference already was) adds the world and it passes there | M |
| V0.3 r002's map replayed by identity (368 identities, 64 refs, 106 entries kept as written) | 2,808 of 2,808 shown texts identical at map level; full build (keeps for the gate's list): 20 distinct texts differ from r002, none worse: 6 source-world leftovers translated (e.g. "product-compliance", "customer lifetime value"), the "PredictorP" glitch gone, 2 names made consistent with r002's own, the full stop above; 47 forms derived | M |
| V0.4 the completeness gate on r002 as built | 620 world texts on shown screens (215 assets) left as captured: 67 carry a source-world word (hidden S20 rows, S30 to S33 lineage names), the rest is neutral content kept by type or asset in a world-backed run; review leftovers named before ("Alex Rivera", "Credit", "Vehicle") are not on r002's shown screens; "Assortment" and "Transaction" are found; the name-order check reports the S30 to S33 process lists | M |
| Pack with the world (warm) | 36 s (16 s without): `pack/world.md` 161 KB (388 assets, 564 names and short values, 461 long texts), `pack/prose/P1` to `P4` 34 to 41 KB (88 to 153 texts each) | M |
| Build | 81 to 103 s, as r002 (95 s) | M |
| Tests | 240 pass (6 new: demo world, expansion, derived forms, gate, sort order, truncation) | M |

**Engine findings fixed during V0 (generic):** a demo world counts the native labels of every product the reference shows; every text counts, also the ones on most screens (packed screens hold hidden panes); authored map entries are never deduplicated; a name that begins a longer text also gets an exact twin; a technical form starts from the text as already translated; world-inherited identities keep the lint severity of undeclared entries; the gate honors element rewrites and screen-scoped entries; a multi-text field cannot be translated by identity (refs); a new world of an unchanged reference is installed from a bundle.

**Projection for V1 (to be measured, not a result):** the author's former critical path (discovery and 538 exact strings in one sequence) becomes a world designer (about 400 identity and keep lines) and a story author side by side, then 4 prose authors side by side (about 9k output tokens each, about 1.5 to 2 min at 106 tokens/s), and one build. Expected after approval: about 15 to 20 min for the MoT executive demo, against 41 min.

### Simplified world-backed customer generation: proof and focused validation (2026-12-12, L-123)
Benchmark workspace (C:/dev/peb-benchmark-v1), approved reference `cdgc-ai-governance-regulation` unchanged; its world gained `frame_terms` only (additive). No full customer or reference generation. Baselines: L-121 r002 (approved quality) and L-122 V1 (50 min after approval; EU evidence section kept).

**Proof (before implementation; scratch scripts, read-only on the demos).**

| Check | Result | Kind |
|---|---|---|
| P1 source-frame gate on the shown screens | L-122 V1: 27 configuration texts with frame terms left as captured; r002: 1 ("GPAI"); 0.25 s warm | M |
| P2 what V1 authored | 535 keeps (76 KB, 26% of the map), only 2 of them carry a source term; exact composites 84 KB (6 of 20 at least 90% world texts); a record-owned split gives 5 parts of about 29 KB | M |
| P3 one record-owned part, two variants (Opus) | A (configuration listed with the records): 5.0 min, 33.4k output, 0.79M total tokens, 40/40 configuration, 12/12 evidence labels (r002 equivalent); B (configuration not listed): 5.5 min, 45.3k output, 38/40, 10/12, 1 residue. V1 for the same records: 42k to 100k output, 5.1 to 12.0M total tokens | M |
| P3 semantic | trial A kept a contradiction in the rejected record ("Managed as a Tier 1 asset … decision-support"): the gate does not see it | M |

**Focused validation of the implementation (scratch copy `val-mot`, brief names in request `names`).**

| Check | Result | Kind |
|---|---|---|
| Pack | 27 to 30 s warm; 5 parts of 31 to 32 KB source (47 to 52 KB files, 58 to 64 records each), configuration in part 1 (40 texts that carry the frame + the others on one line); related records together (use case and its model; Claim Agent and its registry); every refused text has an owning part | M |
| Gate with names only | 211 texts must change (70 / 40 / 32 / 35 / 34 by part); `--check` 3 to 11 s | M |
| Two part authors in parallel (Opus, U1 with the configuration, U2 with Employee Emotion Recognition) | U1: 5.6 min, 38.6k output, 0.80M total; U2: 4.8 min, 30.2k output, 1.36M total; wall-clock about 5.6 min for both | M |
| Result | both parts: 0 texts left that carry the source world after one local fix by the main session (10 derived file names, 1 label); EU evidence section 12/12 adapted (11 by the author, 1 caught by the gate after `frame_terms` gained "SME/SMC"), 45 configured entries, all with a basis | M |
| Gaps found and fixed generically | glued texts shown with collapsed line breaks; a name field linted as a description; `--part` not forwarded; frame labels decided per part (now in the brief's `names`, applied by the engine); derived forms that still carry the frame passed the gate; identifiers ("EU_AI_Act_Risk") not flagged; incomplete `frame_terms` (tier labels, SME/SMC) | M |
| Semantic (one fresh Opus reviewer on parts 1 and 2, read-only: 2.9 min) | 4 must-fix and 11 should-fix: an EU AI Act obligation relabelled as SDAIA's ("AI literacy (SDAIA)"), lower-case "prohibited practice" values under relabelled fields, a biotech record name left in a translated record, an EU "transparency" qualifier kept through the tier mapping; cross-part references (an agent renamed by another part), label and spelling variants between parts, inherited summary/rationale tier conflicts. It did not report the "…decision-support" tail on the rejected record that the main session saw. The lower-case frame values are now caught by the gate (frame words match in any case); the rest stays the reviewer's | M |
| Tests | 245 pass (new: flagged-only gate, frame terms only with adapt, identifiers, derived forms, configured exact, record pages, name and frame-label propagation, name lint) | M |

**Projection (not a result):** five part authors and the story author side by side, about 6 min, then one review round; V1 took 50 min. To be measured by the owner's acceptance run.

## Benchmark QA cycle: end-to-end lifecycle on a second recording (2026-12-12/13)
Benchmark workspace (C:/dev/peb-benchmark-v1, deleted after this record at the owner's request; the source recordings are kept outside the workspaces). Engine at 272e9e7 (L-124) and unchanged during generation. Reconciled on 2026-12-13 with the sessions' own reports and transcript timestamps (times UTC). **Session total** = the request to the final report, including discovery, research, the user's answers and pauses. **Generation** = the approval (or `pack`, seconds after it) to the final build or report, including review and correction. Tokens are subagent totals from the SubagentStop hook (Opus, about 95% cache reads); main-session tokens were measured only for the MoT run. The owner reviewed every deliverable visually; all were approved, the MoT demo with reservations (below).

| Deliverable | Size | Session total | Generation | Subagents (tokens) | Technical validation | Kind |
|---|---|---|---|---|---|---|
| MoT Executive Overview, L-123 acceptance run (`cdgc-ai-governance-regulation`) | 31 steps | 29 min 22 s (15:28:52 → 15:58:14) | **26 min 27 s** after approval (session report): authors 6 min 50 s side by side, cross-part fixes 2 min 21 s, build 65 s, review 8 min 14 s, correction and build 2 min 56 s, recheck 2 min 21 s | story 2.43M, five part authors 5.08M, review 4.27M (4.46M with a later stuck-shell resume, not generation), recheck 0.90M: **12.86M** as reported (12.67M without the resume); main session 7.91M | browser check passed | M |
| Reference `cdmp-cdgc-marketplace-governance` (Data Marketplace + CDGC) and its business world | 70 steps, 7 chapters | 22 min 56 s to the first report (17:27:31 → 17:50:27); the L-124 player fix followed in the same session (18:01 → 18:31) | 22 min, import (17:28:15) to the validated reference and world | story 4.21M (9.6 min), review 1.18M, correction 0.24M, world parts 1.10M + 1.02M (side by side), recheck 0.85M: **8.59M** | browser check passed after L-124 | M |
| Zain KSA Executive Overview (first demo of the customer) | persona-led | 29 min 16 s (18:33:41 → 19:02:57); before approval 13 min 46 s (public research 2.5 min, questions, brief) | **13 min 48 s** (pack 18:47:27 → r002 19:01:15); 15 min 30 s to the final report | research 1.07M; parts 1.17M + 1.73M, story 2.84M, review 3.70M: **9.45M** | 58 steps, 16/16 journeys, one settle timeout (L-131) | M |
| Zain KSA Full Product Journey (the context's mapping reused, CUSTOMER-DEMO-74) | the whole reference | 15 min 37 s (19:10:46 → 19:26:23) | **10 min 57 s** (pack 19:13:23 → r002 19:24:20); 13 min to the final report | part 1.04M + 1.20M, story 1.84M, review 3.01M: **7.09M** | passed | M |
| Zain KSA Technical Deep Dive | use-case-led, 57 steps, 6 chapters, ≈18 min | 21 min 54 s (20:39:28 → 21:01:22), of which about 6 min a paused discussion (L-128) | **10 min 44 s** (the owner's "proceed" 20:48:28 → r002 20:59:12); 12 min 54 s to the final report. Pack 20:41:35 came before the pause, so pack → r002 (17 min 37 s) is not generation time | story 2.12M (5.0 min), part 0.87M (5.9 min, side by side; no entries needed), review 3.50M (2.9 min): **6.49M** | 57 steps, 19/19 journeys, one settle timeout (L-131) | M |
| Guide recording `cdgc-guide-part-1`: four Guide References (Sign In, Glossary Domain, Glossary Subdomain, Business Term) | 4 tasks | 26 min 43 s (19:36:27 → 20:03:10); before the plan approval 9 min (import 2 min, private check 1 min, discovery) | **16 min 19 s** (plan approved 19:45:25 → report 20:01:44) | world 0.48M, four authors in parallel 0.92M + 3.39M + 3.94M + 2.96M (12 min the longest, with resumes), library metadata 0.31M: **12.0M** | guide builds pass | M |
| Ministry of Health composed guide (four references, one collection) | 101 learner steps | 15 min 25 s (20:14:11 → 20:29:36) | **9 min 24 s** (approval 20:19:48 → build 20:29:12) | context author 4.17M (8.9 min) | browser check 134 s on 2026-12-13: 101 steps, 26/26 journeys, no issues | M |

**Corrections to the first version of this record (same day):** the Technical Deep Dive's 17.6 min was pack → r002 and included the paused discussion; its generation took 10 min 44 s. The MoT run was reviewed by the owner (it was recorded as not reviewed).

**MoT demo (owner's visual review):** overall quality accepted, with reservations about configuration personalization. The session itself reported that the core name "EU AI Act → SDAIA" was also replaced inside longer EU-only labels, that 22 EU-only fields were kept with a reason, and that the gate flags "Conformity", which SDAIA also uses. Kept in the backlog (ROADMAP).

**Customer generation against the targets of L-122 (15 to 20 min after approval):**
- Met on the second recording: 10.7 to 13.8 min of generation.
- The first demo of a new customer costs the most. Research and the brief add about 14 min of session time before approval. The whole world is translated for the first time, and only 7% of the render cache is reused.
- Later demos of the same context reuse its mapping. The Technical Deep Dive's part author added no entries.
- The MoT run (26.5 min, against 41 for L-121 and 50 for V1) stayed above the target. Review and correction was its longest stage.

**Engine telemetry of the whole cycle (benchmark workspace, incl. trials):** 958 commands, 92 min of engine time; browser checks 20.1 min (17 runs, 7 with issues) plus 9.8 min forced; `customer build --check` 122 runs, average 5.3 s; full builds average 56 s; render cache 53% reused; 11 settle timeouts. 53 subagent runs, 113.9M tokens in total (trials included).

## Customer demo performance from an imported reference (2026-12-13, L-133)

Baseline: the approved MOHAP demo (Ministry of Health and Prevention, AI Governance & Regulation reference installed from the `cdgc-ai-governance-v1` bundle, Business Demonstration, Use Case-led, r002). It took 49 min from request to delivery: 12.2 min before the approval and 36.8 min of generation. That generation time breaks down as follows:

| Activity | Time |
|---|---|
| Pack | 2.6 min |
| Launching agents | 1.3 min |
| Authoring | 8.2 min |
| Reconciliation | 1.3 min |
| Build r001 | 3.2 min |
| Review preparation | 2.4 min |
| Reviewer | 8.3 min (7.48M tokens, 54 requests) |
| Build r002 | 2.8 min |
| Recheck | 4.3 min |

Measured after the L-133 changes in a benchmark copy of the workspace (`C:/dev/peb-bench-perf`, the same reference, world and demo inputs, no demo generated; same machine):

| Step | Before (session / benchmark) | After (benchmark) |
|---|---|---|
| `customer prepare` (cold, in the background during discovery) | — | 55.7 s |
| `customer pack` after the approval | 156 s / 63 s cold | 8.7 s |
| Full `customer build` | 191 s / 91 s | 74 s (evidence 25.7 → 7.2 s; 40 renders reused) |
| `--check --part k`, five side by side | 30–56 s each | 3.5 s each (13 s on the first run after an engine change) |
| Full `--check` (all parts in) | 6–24 s | 8 s |
| Shared names across parts | 5 open, found by the review | listed by pack before authoring (Helixa, sales_prediction, enriched_sales, RetailCo, retail_demo) |
| Context world after review | 20 screen replacements stale | updated by the next build or by `adopt` |

Not measured, because generating another demo was out of scope:
- the authoring and reviewer time saved by the settled shared names, the printed briefs and review batching;
- the session-environment factor (about 2×), which the benchmark cannot reproduce.

The owner's next generation for another customer, from the same imported reference, is the end-to-end measurement.

## Industry portfolio acceptance: three Aramco customer demos compared (2026-12-13, D-P31)

The same request ("a demo for Aramco") on the same reference (`cdgc-ai-governance-regulation`, Full Product Journey, 54 steps, 6 chapters, ≈22 min, persona-led, no guides), the same machine and the same reused research profile, run three times on 2026-12-13 with the engine of each milestone. Times UTC from the session transcripts; subagent tokens from the SubagentStop hook (Opus); main-session tokens from the transcripts' per-request usage (request to the final report). All measured unless marked. The third run was visually approved by the owner; the first two were test artifacts, removed after their findings (L-134 to L-136).

| | Run 1 `ai-governance-industrial` (before L-135, D-P30) | Run 2 `ai-governance-control-tower` (L-135, D-P30) | **Run 3 `ai-governance-energy` (D-P31), accepted** |
|---|---|---|---|
| Session total (request → final report) | 34.0 min (01:25:18 → 01:59:16) | 24.7 min (03:40:06 → 04:04:48) | **31.2 min** (04:37:30 → 05:08:40) |
| Before approval (questions, brief) | 4.1 min | 1.8 min | 3.0 min |
| **Generation after approval** | 29.8 min | 23.0 min | **28.2 min** |
| Shared-name / industry portfolio planning (pack → authors start) | 1.8 min (brief names only) | ≈1.8 min (brief names only) | **3.0 min**: pack 8.6 s, 131 names planned (129 of 336 record names, stems, people, frame labels), `--check` |
| Authoring, side by side (story + 5 parts) | 5.5 min | 6.3 min (8.8 with a part 4 resume) | **5.9 min** |
| Integration before review (residue, fixes, build r001) | 2.3 min + 1.3 min build | 2.2 min after the part 4 resume (03:52:24 → reviewer start 03:54:38) | 4.2 min (22 identifier names added, 1 ID fix, 2 refs the build refused, one refused build) |
| Reviewer | 9.7 min, 70 requests | 6.8 min, 32 requests | **7.7 min**, 23 requests (browser check beside it: 84 s, 20/20 journeys, no issues) |
| After the review (corrections, builds, report) | 7.7 min incl. a targeted recheck (2.7 min) and an extra round r003 | 3.4 min | 6.1 min (23 data-set and pipeline names, 3 everywhere corrections, r002, r003); no recheck needed |
| Authors' tokens | 5.46M (output 180k) | 8.34M incl. resume (output 206k) | **5.64M** (output 174k) |
| Reviewer tokens (+ recheck) | 10.19M + 1.45M | 4.23M | **3.51M** (output 36k) |
| **Subagents in total** | 17.10M | 12.57M | **9.15M** |
| Main session | 6.56M (53 requests, output 33k) | 4.76M (45 requests, output 27k) | 9.91M (66 requests, output 50k): the portfolio planning and the identifier residue |
| **All tokens** | 23.7M | 17.3M | **19.1M** |
| Review findings applied | about 30 lookups, one edit each; extra build round | 19 fixes, about 9 of them cross-part names | 5 content corrections + 2 kept with a reason in one batch (`customer fix`), story wording on 5 steps; cross-part: 3 (one ID, two avatar initials) |
| Full builds | 3 + recheck | 2 | 3 (+1 refused) |
| AI use cases in the energy core business | not measured | **2 of 39** (9 nearest neighbour, 28 kept as recorded) | **≈25 of 39** (incl. 3 energy-workforce HR records), 7 downstream fuel-retail and lubricants, **7 generic kept as recorded** |
| Customer name on screen | yes (records, opening statistics) | 0 | 0 |
| Owner's verdict | test artifact (D-P30) | coherent, industry depth too shallow (L-136) | **visually approved** |

**Reading (I):**
- D-P31 met its purpose: the industry mix went from 2 to about 25 of 39 use cases in the core business, cross-part review fixes from about 9 to 3, and the reviewer did less work (3.5M tokens and 23 requests, against 4.2M/32 and 10.2M/70), with no recheck.
- Generation took 5.2 min longer than run 2 (28.2 against 23.0 min) and 1.6 min less than run 1. The extra time is in the main session: 1.2 min more planning, and about 7 min of identifier residue across integration and correction (45 names added after authoring: underscore identifiers that the stems did not reach, and one consistent ID). The authors and the reviewer were not slower.
- Main-session tokens doubled against run 2 (9.9M against 4.8M), as D-P31 intends (the shared decisions moved into it); subagent tokens fell by 27% (12.6M → 9.2M) and all tokens rose by 10% (17.3M → 19.1M).
- Above the L-122 target of 15 to 20 min for a first demo of a context; most of the remaining time is cause 1 of the backlog row "Industry portfolio follow-ups" (identifier stems).

**Engine telemetry (this run, approval → report):** 144 commands on the demo; `customer pack` 8.6 s; `--check` 16 runs; full builds about 1 to 1.5 min; review pictures 51 s; browser check 84 s (slowest step transitions ArrowRight 6.1 s and 6.0 s). Output: demo.html 30.4 MB, r003.

## Implementation Playbook V1: final regression baseline (2026-12-19/20, P4 closure)
Engine of the merge into `main`; a copy of the real workspace (`FACTORY_WORKSPACE`, `.cache` excluded), every output rebuilt and compared by bytes with the copy taken before.
- `npm test`: 304/304 (including the new line-ending test).
- **Demos:** 10/10 rebuilt byte-identical (3 references, 7 customer demos).
- **Guide References:** 15/18 byte-identical; 3 (`cdgc-create-geography`, `cdgc-create-business-area-hierarchy`, `cdgc-find-business-term-filters`) differ only by the L-139 naming of a captured breadcrumb (`salesPerformance` → `Sales Performance`): `main`'s engine builds the same bytes, so it is not a P4 change (the workspace copies were built on 2026-12-13, before L-139).
- **Composed guides:** 3/3 differ only in the `demo-source` meta (the guide's name without its customer folder; COMPOSITION-50, intended).
- **Browser checks (31 targets, one at a time):** 23 pass. Known, unchanged (byte-identical files): the C360 reference and its two CVS demos (journey 16/19, 3 issues); Aramco glossary guide (private data in 22 parts); Banco demo and `governed-data-sharing-v2` (settle timeout under load). Found pre-existing, also with `main`'s engine: `admin-create-custom-role` and the guide composed from it (`set-up-user-access`): "learner step 14: panel 6309 jumped back to the top" (ROADMAP backlog).
- **Playbooks:** Northgate r015 check OK (1 warning), scan 65 task-choice combinations 0 issues, browser check passed; Najmat r011 check OK (2 warnings), scan 93 combinations 0 issues, browser check passed (template journey 141/141).
- **Evidence kept (closure cleanup, 2026-12-20):** the logs of this regression (`npm test`, rebuild comparison, browser checks) in `regression/v1-2026-12-19/`; the P0 baseline (rebuild hashes, deliverables inventory, `regress.sh`) in `regression/p0-2026-12-18/`; each playbook's review, scan and browser check in its own `_internal/review/` in the workspace (the evidence shared by both is with the general playbook). The isolated review workspaces, earlier rounds and copies were removed.

## Recorder-centred privacy and the e-mail fix: acceptance (2026-12-20, D-P32, L-191, L-192)

- **E-mail statistics, `cdp-explore-profile-results` (cautious level):** recorded screens 234 occurrences, 53 distinct addresses, frequency profile 36, 14, 14, 7, 7, 7, 7, 7, 3, 3…; guide before 51 distinct with 174 placeholders; guide after 53 distinct, 0 placeholders, identical frequency profile; lengths identical except the recorder's two addresses (replaced); no recorded address left in the page (including 50 in input `name` attributes). Evidence fingerprint unchanged (413ccf8184288456eb406216e1cc2d60): the story and knowledge were not re-authored.
- **Classification:** Data Profiling results untouched at every level; an MDM customer table with Last Modified By replaces only the real user (trusted) and also the customers (extended); CDGC owners and creators and user administration still found; fresh detection on the four guide recordings finds every person `main` found except group and role names (product objects).
- **Regression against `main`** (same workspace, isolated cache): 5/5 composed guides and 18/20 Guide References identical; `cdgc-bulk-import-business-terms` loses one warning-only hint ("zr" is an item of a kept native list); worlds: `cdp-profile-exploration` now passes (`main`: 88 unmapped strings, because its six typed keep lists of 254 items were ignored), `admin-part-1` and `cdgc-part-3` gain warnings only (a keep entry read as a sentence, an unmatched keep item).
- **Tests and checks:** `npm test` 316/316; browser check of the rebuilt guide: template journey 26/26, one issue (panel scroll at learner step 27, ROADMAP backlog).
- **Performance:** private check 1.1–1.4 s warm (the full address scan of 7–10 s removed); classification unchanged; no AI calls or review prompts; warm guide rebuild about 6 s.
- **Acceptance:** the owner visually reviewed the rebuilt Data Profiling guide and accepted L-191 and L-192 on 2026-12-20.

## Service registry enrichment: acceptance (2026-12-20, D-P33)

- **Coverage:** Informatica 6 → 27 services, MuleSoft 0 → 33 (Knowledge Bases informatica v4, mulesoft v2; catalog discovery and about 20 targeted searches, no full-library processing); existing ids unchanged.
- **Classification fixtures** (unit test, also with the registry in reverse order): three services with one dominant (2/10/1), three services on one host, a secondary page naming the dominant service as its asset, a repeated asset named like a service, one host where two services repeat an asset at the same place, a service named last with a service-like asset first and more often, a single page with a newly registered name as its asset: all as expected, identical in both orders.
- **Regression:** re-detection of the 12 workspace recordings and references identical to `main`; `doctor` output identical; `npm test` 319/319 (3 new); detection of 5,000 screens about 58 ms.
- **Known limitations:** one isolated page naming two services at its first and last parts takes the first; a title that omits its own service but names an asset like another service is recognized as that service (as before); mixed title conventions on one host follow the majority. The user's import confirmation corrects all three.
- **Acceptance:** the owner accepted the registry, the selection and the limitations on 2026-12-20.
