# G3 report: Task discovery and catalog (2026-12-07, ACCEPTED visually and functionally, with one educational correction: section "Correction after acceptance")

## What and how
- **Deterministic:** `factory/guides/tasks.js` reads the recording's whole-recording evidence (`catalog/evidence/`, reused
  through the extractor's fingerprint check, so nothing is rendered). It prints a one-line-per-step outline and generic
  boundary signals, validates `catalog.json` (`--apply`), and resolves tasks by id or words.
- **AI:** `factory/standards/guides/TASKS.md`. The AI read the outline, then `--steps a-b` for the uncertain steps, and wrote the
  catalog.
- **Commands:** `guide discover <recording> [--private-check [--fix] | --steps a-b | --apply]`, `guide tasks ["<words>"]`,
  `guide new --task "<words or id>" [--id x] [--from rec]`. `status` has a Task catalogs section.
- **Deviation from the proposal:** `extract.js` is unchanged. The signals come from the existing evidence, so no
  evidence format, fingerprint or demo changes.
- **Pins:** a guide from the catalog pins `{recording, revision, task, steps}` in `source.json`. `loadSource`
  (`guides/guide.js`) checks it for `brief` and `build`.

## Files
New: `factory/guides/tasks.js`, `factory/standards/guides/TASKS.md`, `docs/G3-TASK-DISCOVERY-REPORT.md`,
`recordings/guides/cdgc-implementation-walkthrough/_internal/catalog/` (catalog.json, catalog.md, private-map.json,
product-docs.md, evidence/), `references/guides/cdgc-create-domain/`.
Changed: `factory/factory.js` (guide subcommands, status, hints), `factory/guides/guide.js` (pin check),
`factory/guides/build-guide.js` (options, plain pin errors), SOLUTION-GUIDE 5.9 and 9, USER-GUIDE 11a and commands,
CURRENT-STATE, GUIDE-ARCHITECTURE-PROPOSAL (phase table), skills `new-recording` and `demo-library`.
Not touched: `extract.js`, demos, Coach, `cdgc-create-business-term` (no pin; its `guide.html` and `source.json` unchanged).

## Result on the CDGC walkthrough (81 steps)
| Task | Steps | Overlap |
|---|---|---|
| T1 Create a glossary domain | 1–13 | |
| T2 Create a glossary subdomain | 14–37 | step 37 with T3 |
| T3 Review relationships and hierarchy | 37–41 | |
| T4 Create a business term | 42–71 | step 71 with T5 |
| T5 Review a term's hierarchy and relationships | 71–75 | |
| T6 Find a business term by browsing | 76–81 | |

Shared subtasks: Start a new glossary asset (1–5, 14–18, 42–46), Select a parent asset (21–26, 48–53),
Assign a stakeholder (8–12, 32–36, 64–70).

**Benchmark against the earlier POC analysis** (used only after discovery; the AI had read it during the assessment,
before independent discovery was required, so independence rests on the outline and detail, not on isolation):
- T1, T3, T4, T5 and T6 ranges are identical.
- T2 ends at 37 (the screen that shows the result), not 36.
- The two subtasks match in count (3 and 2 occurrences). Occurrences end on the screen after the dialog closes (the POC
  stopped at OK), and "Select a parent" starts at the first dialog screen because no opening click is recorded.
- One extra shared subtask was found: Start a new glossary asset.

## Second guide: `references/guides/cdgc-create-domain/` (T1)
Created by `guide new --task "create a top-level glossary domain"` (the shorter "create a domain" correctly matched T1 and T2
and created nothing). Authored by a fresh AI context with GUIDING.md and built.
- 19 learner steps (13 actions, 4 reviews), 4 chapters, 3 groups, 0 transitions skipped, 1 inferred action (Add Stakeholders,
  not recorded), 509 words of learning content, `guide.html` 11.7 MB.
- Sample values refined (not kept): Name "HR Domain" → "Human Resources", Description rewritten, Alias "Humman Resourse" fixed
  → "HR, Human Capital, HC". Reference ID stays tenant-generated.

## Tests and results (technical only)
- Evidence reuse: extractor reports "up to date" for the seeded evidence (about 3 s, no rendering).
- Private data: `--private-check` found one uncovered picker user name (in T1 and T2 steps, not in T4's range); fixed in the
  catalog map. Scan of the new guide's `guide.html` and files for every mapped name: no hits (two short hits were base64).
- Validator negatives on an isolated copy (deleted afterwards), all rejected with a precise message: out-of-order range,
  undeclared overlap, subtask outside its task, completion text not on screen, private name in a title (masked in the error),
  uncovered step, active progress marker.
- Pin tests on the copy: newer revision with same task gives a notice; moved task stops (accepted only with
  `--update-source`, not written under `--check`); removed task stops; stale catalog stops, also with `--update-source`.
- `guide build cdgc-create-domain --check` passes (1 warning below) and the real build was written. The existing guide still
  passes `--check`.

## Correction after acceptance: native, custom and illustrative configuration
The recording's `SR_cus_Data Steward` role is a custom role of the author's own environment, not a standard role. The guides
had presented the stakeholder roles as product functionality. Both guides were corrected **in place**, without regeneration, by
exact-string replacements of the existing content (originals, screens and evidence unchanged).
- **`GUIDING.md` section 5a** (new): classify every role, option, attribute, asset type, workflow and relationship as native or
  standard, custom, or illustrative sample data. Standard needs evidence; uncertain means no claim, "in this environment" and an
  open question. Custom labels stay exactly as captured and are framed as an example custom role, with one explanation that
  they may differ; titles, goal, outcome, next and knowledge use the generic concept. Never infer what a custom item can do from
  its name. `TASKS.md` carries the same caution for catalog goals and prerequisites.
- **Detection:** `guide.js validate` warns when a bold label that looks custom (`cus`, `custom`) has no qualifying wording in its
  step, group or learning text. It fired on the original Domain wording and is silent on the corrected text. It is a heuristic.
- **Domain guide:** goal, outcome, achieved, next, group title and objective, and the role-step text now speak of a stakeholder
  with the example custom role. The invented descriptions of "Governance Owner" and "Governance Administrator" and of what the
  two custom roles do were removed; the options text says the `SR_cus_` roles are illustrative configuration of the recorded
  environment. Story titles and narration, and `knowledge.json`, follow.
- **Business Term guide:** the same for the steward role; "data steward" in titles, goal and outcome became "stakeholder". Two
  unsupported claims were removed or softened: that only users who already hold a role are listed (and that choosing a group
  makes its members stakeholders), and that stakeholders approve or reject change requests. The role-choice content item records
  why the recorded role is kept. Screens and sample values are unchanged.
- Both guides re-validated (`--check`, same single warning as before) and rebuilt. Step ids such as `choose-steward` are
  internal and unchanged. I classified `SR_cus_Data Owner` as custom as well: it has the same `cus` marker, but you confirmed
  only the steward role.

**Refinement (same day):** the first correction added repeated disclaimers and mentioned the recording to the learner. Both
guides were refined in place to the instructor voice of GUIDING.md 5a (rewritten):
- data owner and data steward are back in titles, goal, outcome and summary;
- the custom role is explained once, at the role step;
- Governance Owner and Governance Administrator are named as predefined roles (Knowledge Engine: DGC Asset Management p.15);
- "assigned to the role" is restored, because the dialog itself says so;
- no learner text mentions the recording.

The build now rejects learner text that mentions the recording or the authoring process.

## Limitations (remaining)
- No browser check of the corrected guides was done.
- `--private-check` recognizes person-like labels only in people tables. Organizations rely on the map.
- The custom-label warning needs a marker such as `cus` or `custom` in the name. Unmarked custom configuration depends on the
  author's judgement and on what the user says.
- Warning: select-user "check box" target has no label (recorded unlabelled cell). The Domain guide is short (about 550
  words against the 1,000–1,300 target).
- Draft state is omitted from the Domain guide because the result screen shows PUBLISHED.
- The marker signal also fires on unrelated header text (for example the opened object's path). The validator only uses markers
  that appeared inside the task. The signal is advisory.
- `--private-check` recognizes person-like labels only in people tables. Organizations and other places rely on the map.
  Synthetic replacements from `--fix` are generic; the content map refines sample values.
- Not in G3: protection of recordings used by guides, guide removal, multi-task guides, Studio guide mode (G4–G5).
