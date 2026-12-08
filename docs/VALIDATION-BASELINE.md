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
