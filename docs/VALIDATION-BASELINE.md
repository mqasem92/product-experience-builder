# Validation & performance baseline (C2.3 session, 2026-12-08)

Baseline for workstream W1 Development & Validation Efficiency (docs/ROADMAP.md). Three kinds of data are kept apart:
**measured** (timer readings or subagent completion data), **counted** (from the session's command log, approximate) and
**unavailable**. Nothing here is an optimization; the decisions are the user's.

## Validation mechanisms
| Mechanism | What it checks | Component | Type | Runs in C2.3 (counted) | Duration (measured) | Scope and repetition |
|---|---|---|---|---|---|---|
| Guide build check | Faithful story (generator rules), coverage of every recorded interaction, sample values, targets and regions, examples, summaries, titles | `factory.js guide build <id> --check` (`build-guide.js`, `intel/guide.js`) | Deterministic + browser rendering (anchors, text) | ≈ 30 by the main session (3 references × rounds, two 7-reference sweeps); subagent iterations unavailable | 3.3 s with cached screens | Whole reference; renders every screen, served from the render cache when unchanged |
| Refine check | The same on refinement work copies, nothing promoted | `guide refine <id> --apply --check` | Same | ≈ 4 probes (main); subagents unavailable | 3.3 s | Whole reference, temporary copy |
| Brief / evidence signals | Recorded interactions, entered values, open lists | `guide brief <id>` | Deterministic + rendering | ≈ 12 (≈ 9 while debugging the entered-value filter) | not measured | Whole segment |
| Coach functional | Opening, dialog, every step, navigation, keys, drawer, appearance, persistence, task and completion pages, widths, script errors, network | scratchpad `coach-func.js` (not a project tool) | Browser (Playwright) | 11 (+1 path error) | 50 s, 61 s, 92 s, 109 s (round 2: sign-in, domain, policy, composed) | Whole guide; repeats template regression after content-only changes |
| Semantic panel | Examples in card and floating bar, ≤ 1 highlight, no raw bold | scratchpad `c23-sem.js` | Browser | 10 | 7.6–11.1 s | Every step; a second browser walk over the same steps |
| Technical check | Product animation replay, scroll restores, overlays over the product | `factory/check.js` | Browser (renders every screen) | 10 (+1 path error) | 22.6 s, 44.4 s, 92 s, 143 s | Whole guide; repeats rendering already done by the build |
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
