# Task discovery standard (G3, AI step of a task catalog)

Type: standard

**TASKS-1** A guide recording is one long walkthrough of several tasks. You find them **once** and write the catalog; guides are
then created from it (`factory.js guide new`) without rediscovery. Deterministic code prints the outline and the
boundary signals, and validates what you write. Your job is meaning: where one user goal starts and ends, what it
needs, and which sequences repeat inside several tasks.

## Inputs (read only these)
- `node factory/guides/tasks.js --recording <id>` (via `factory.js guide discover <id>`): one line per recorded step, the
  generic boundary signals (returns to the start screen, URL family changes, dialogs opening and closing, tab changes on
  one object, persistent markers) and candidate segments. Start here.
- **TASKS-2** `... --steps a-b`: the evidence of those steps only (recorded interaction, items on screen). Read it **only** where a
  boundary, an action or a completion state is uncertain. Never read the whole recording's evidence.
- **TASKS-3** The outline ends with **Product hints**: header product labels, page-title segments, the product areas of the captured URL
  paths (never the tenant host) and the concepts already retained. The products and services of the recording are the ones the
  user confirmed on import (`recording classify <id>` shows them). Concepts are optional: create a concepts file (PRODUCT-DOCS.md 5) when the guides need product
  knowledge to keep. A recording of several products has one catalog; say in each task which product it is done in.
- **TASKS-4** The product concepts (`knowledge/products/<product>/concepts.json`) and `factory/standards/shared/PRODUCT-DOCS.md` (prerequisites, states,
  permissions); new findings go into the concepts file (PRODUCT-DOCS.md 5).
- **TASKS-5** No invention and no unsupported claims (PRODUCT-DOCS-4, PRODUCT-DOCS-5).
- **TASKS-6** **Never open `catalog/evidence/evidence.{json,md}` or the recording's screens directly: they hold the recorded
  people and organizations.** Everything the tool prints has `catalog/private-map.json` applied. Before the first
  look run `--private-check --fix`. Privacy protects **who recorded and where, and the real users the product shows as users** (L-192):
  the signed-in person (name, login, initials, user-name forms, greeting), the login e-mail address and every address at the recorder's own
  e-mail domain, the organization, internal hostnames, and people in operational places: person columns (created/modified by, owner,
  steward, assignee, login, user name), the header user menu, a person label next to a value, and the name and e-mail columns of a list of
  users (a list with an account column, or one that shows the recorder or the recorder's domain). Business content is never inspected:
  customer records, sample names, addresses and phone numbers, profiling results, column names and data types stay as recorded. `--fix`
  maps everything it finds (replacing a synthetic demo user costs nothing); product labels are never mapped as people.
  **The privacy level** (the map's `privacy`): `cautious` for a new map (an unknown environment: business e-mail addresses become
  synthetic ones of the same pattern, so distinct values, repeats and frequencies stay true), `trusted` once the user says the environment
  holds synthetic demo data (business addresses stay), `extended` when the user says the recording holds real, production or sensitive data,
  or when the check finds addresses at the recorder's own domain in business content (name and e-mail columns then count as people).
  Record the user's words: `factory.js recording privacy <recording> trusted|cautious|extended --statement "…"`. Ask only when the check
  reports possible real people, never routinely; a recording of a declared organization scope inherits a level the user set for another
  one. Business vocabulary (customer, patient, employee, contact) is never evidence. A map written before L-192 has no level and behaves as before.
  **Keep list:** a value that is not a person goes into the map's `keep` list as its exact text (a typed list counts item by item,
  SAMPLE-CONTENT.md); an item never exempts a person: the check reports it as a conflict to resolve. Never keep the name of a person.
- **TASKS-7** Do not read earlier analyses or other guides' source: the catalog stands on this recording's evidence.

## Method
1. **TASKS-8** From the outline, mark the candidate boundaries. A task starts where the user begins a new goal (usually a return
   to the start screen or a new route) and ends on a screen that **shows its result** (the object opened, a state
   reached). A persistent marker (for example "has unsaved changes") that disappears points at a save or completion.
2. **TASKS-9** A task may end on the screen that starts a follow-up task (a review of what was just created). Such a screen belongs
   to both tasks: declare it with `overlaps` on one of them; the validator rejects undeclared overlaps.
3. **TASKS-10** A **subtask** is the same short goal repeated inside several tasks (a dialog flow, a picker). List each occurrence
   with its task and steps. An occurrence runs from the click that opens it (or the first screen of the dialog when
   that click was not recorded) to the screen after it closes.
4. **TASKS-11** Steps that belong to no task go to `unassigned` with a reason. Every step must be in a task or unassigned.
5. **TASKS-12** Titles and goals name the user's goal in the product's words ("Create a glossary domain"), never people or
   organizations. The completion `shows` texts must be visible on the completion screen (labels as the tool prints them).
   Custom configuration of the recorded environment (custom roles, attributes, workflows) is not standard product
   functionality: say "in this environment" or use the generic concept in goals and prerequisites (GUIDING.md 5a).
6. **TASKS-13** **Granularity: one task = one learning objective** a learner would look for. Continuous work on the same object
   inside one candidate segment stays one task, its parts (tabs, sections, assignments) become its chapters. Split a
   part off only when it is a self-contained goal that is also done on its own, on existing objects; declare it as a
   subtask so it stays reusable. Tab changes alone are review candidates, not boundaries.
7. **TASKS-14** **Orientation is a task too.** Signing in, opening a service or app and finding your way around are meaningful
   when the recording shows them in full: propose them as an orientation task rather than unassigned navigation.
   Never teach credentials (the learner signs in with their own account); private data stays mapped.
8. **TASKS-24** **What the recording's author marked** (in the outline, where the recording had marks) shows what they consider worth teaching. Let it inform tasks, goals and
   completion states; it never makes a task or a boundary by itself.

## catalog.json (`library/<product>/recordings/guides/<id>/_internal/catalog/`)
```json
{
  "schema_name": "task-catalog", "schema_version": "1", "recording": "<id>",
  "tasks": [{
    "id": "T1", "title": "…", "goal": "one sentence: what the learner can do afterwards",
    "steps": [1, 13],                                   // 1-based recorded steps, ordered; the last one is the result screen
    "requires": ["T0"], "prerequisites": ["permissions, data or state the task needs (from the product concepts)"],
    "completion": { "step": 13, "state": "what the screen shows when the task is done", "shows": ["text", "on", "screen"] },
    "overlaps": ["T2"]                                  // tasks that share a step with this one (declare once)
  }],
  "subtasks": [{ "id": "kebab-id", "title": "…", "goal": "…", "occurrences": [{ "task": "T1", "steps": [8, 12] }] }],
  "unassigned": [{ "steps": [76, 77], "reason": "…" }]
}
```
**TASKS-15** Then `factory.js guide discover <id> --apply`: it validates (bounds and order, completion on the last step and visible,
no active progress marker on it, subtasks inside their tasks, declared overlaps only, every step covered, no private
data), stamps the source fingerprint and a revision, and writes `catalog.md`. Fix what it reports and run it again.

## From catalog to Guide References (G3.1c)
After `--apply`, `factory.js guide plan <id>` shows each task as covered, decided, candidate or ready.
- **TASKS-16** **Meaningful:** a user goal with a visible result that someone would be taught or shown, including orientation (rule 7).
  A one-screen look or a repeat of another task's last screen is usually not: record
  `guide decide <id> <task> --skip --note "<why>"` (durable; nothing is created).
- **TASKS-17** **Candidates are not duplicates.** Compare the task with the listed Guide Reference (goal, result, steps). Distinct goal
  (a subdomain is not a domain): `--keep-both`. The same goal and result: it is a duplicate. An overlap with a guide made
  from an earlier version of **this** recording is an *earlier version*, not a duplicate: recommend `--replace`.
- **TASKS-18** `--replace <guide-id>` creates a new Guide Reference and marks the old one as superseded; it removes nothing.

### Task Discovery Review (mandatory, one human checkpoint)
1. **TASKS-19** `guide discover <id> --apply`, then `guide plan <id>`: judge every candidate (above) and record a recommendation.
2. **TASKS-20** Show the user **one consolidated plan** (`catalog/plan.md`): per task the learning objective, steps, prerequisites,
   proposed chapters and reused subtasks; duplicate or earlier-version candidates with the recommended action
   (generate / skip / keep both / replace); the unassigned steps with their reasons. No per-reference questions.
3. **TASKS-21** The user answers in natural language (merge, split, add, redefine, skip). Edit `catalog.json` and `decisions.json`,
   run `--apply` again and show the updated plan. A correction with a reusable cause goes into this standard and
   docs/project/LESSONS-LEARNED.md, not only into this catalog.
4. **TASKS-22** When the user confirms, run `guide plan <id> --confirm`: it stamps `confirmed: { revision, by, on }` in
   `decisions.json`. `guide new` refuses until the current catalog revision is confirmed; any later catalog change
   needs a new confirmation.
5. **TASKS-23** After confirmation everything continues automatically: the product concepts it needs (PRODUCT-DOCS.md 5), the
   business world `library/<product>/worlds/<id>/world.json` (SAMPLE-CONTENT.md; `world.js --check` passes), then `guide new`
   for every task to generate, with no further approvals. Existing recordings are not generated retroactively.
