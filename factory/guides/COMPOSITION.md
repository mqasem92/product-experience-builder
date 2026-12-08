# Guide composition standard: request, selection, coverage (C1), composed build (C2) and guide intelligence (C2.1)

A user asks for an interactive guide in their own words. You turn the request into **one guide plan** built from existing
Guide References, the user approves it once, and the Factory pins it. The plan is docs/GUIDE-COMPOSITION-PLAN.md.
This is the guide path. It does not use the customer demo workflow (`factory/customer/`).

## 1. Understand the request (task-oriented discovery)
- **Required:** the tasks to learn, or a learning objective ("set up a business glossary"). Without either, ask once
  what the learner needs to do.
- **Optional:** a customer (name), other instructions (examples to use, terminology, a language for sample data).
  Use what the user gave you. Don't ask for them.
- **Never ask by default** for audience, experience level or duration. Guides keep every essential recorded action;
  their length follows from the tasks.
- Don't ask for anything the request already says. Ask only when a choice is genuinely the user's and changes the plan,
  and then fold it into the single approval question (section 4).

## 2. Select references: plan the learning journey
Run `node factory/factory.js guide compose list` once. It is the composition view of every Guide Reference:
- task goal, chapters, learner steps, prerequisites and outcome;
- where the task starts and ends (the application, from the recorded page titles);
- its relations to other references;
- the catalog tasks that have no Guide Reference.

Judge by meaning (synonyms, acronyms, `also_known_as`), not by matching words. First understand the overall learning
objective behind the request. Then choose the requested tasks, their order, and the foundational and supporting tasks a
learner needs to complete the journey.
- Map **each requested task** to the reference that teaches it:
  - `covered`: the reference teaches that task.
  - `partial`: it teaches part of it, or a close variant. Say what differs (e.g. a glossary domain, where the user asked
    for a "business domain"; or the term created in a subdomain).
  - `missing`: no Guide Reference teaches it. Say so plainly. If a catalog task covers it, name it as a candidate for a
    new Guide Reference (`guide new`), but don't create one.
- For a **learning objective**, choose the references that together reach it, with the reason for each. Keep the guide
  focused: leave out references that don't serve the objective.
- Use only references whose state is `validated` and that are not superseded.
- One unchanged reference (no customer, no instructions) needs no generated guide: recommend its `guide.html` directly.

## 3. Foundational tasks, sequence and prerequisites
- **Foundational references are included by default.** `guide compose list` names them from evidence, never from
  product rules:
  - **catalog relation:** the recording's task catalog says a task requires another, or lists it as a "(Tn)"
    prerequisite;
  - **entry task:** a reference that starts in one application and ends in the one where a selected task starts (for
    example signing in and opening the service). Whether such a task exists, and for which tasks, depends only on the
    recordings.

  Include every foundational reference of the selected tasks unless one of these holds. Then list it in `prerequisites`
  with `include: false`, a `reason` and `why`:
  - `covered`: the plan already teaches it, for example another selected task includes the same steps;
  - `unnecessary`: the selected tasks don't depend on it, for example the request starts the learner at a later point;
  - `excluded`: the user said to leave it out.

  `guide compose check` stops on a foundational reference that is neither in the sequence nor listed with a reason.
- **Possible prerequisites** ("mentioned": a learner prerequisite names what another reference teaches) are hints.
  Judge them by meaning. Include one when the selected tasks need it and the user's request implies it. Otherwise it
  stays a learner prerequisite; record it in `prerequisites` when you leave out a reference the learner might expect.
- **Supporting tasks:** add a reference that is not foundational only when the learning objective needs it, and say why.
  Don't add tasks the request doesn't call for just because they exist.
- **Order:** foundational tasks first, then each task after the tasks it depends on (catalog relations, and the product's
  logic, for example a domain before the terms beneath it, a term before a policy that regulates it). Otherwise keep the
  user's order. `check` warns when a related reference comes later.
- **Learner prerequisites:** permissions, licenses, roles and existing assets that no selected task creates. List them
  with their task; they are never invented.
- **Cross-task relationships:** each reference was recorded on its own. Plan no navigation or link between tasks that
  their screens don't show. The shared business context (C3) may give assets consistent names only where the recorded
  screens allow it.

## 4. The plan and its single approval
Write `<output>/_internal/compose/request.json`:
- Generic guides: output `outputs/guides/general/<guide-slug>/`.
- Customer guides: output `outputs/guides/<customer-slug>/<guide-slug>/`.
```json
{ "schema_name": "guide-request", "schema_version": "1",
  "request": "<the user's words, verbatim>",
  "objective": "<one sentence: what the learner can do afterwards>",
  "customer": null,
  "instructions": "",
  "requested": [ { "ask": "<one requested task, in the user's words>", "coverage": "covered | partial | missing",
                   "reference": "references/guides/<id> | null", "note": "<what differs or why missing>" } ],
  "prerequisites": [ { "need": "", "reference": "references/guides/<id> | null", "include": true,
                       "reason": "covered | unnecessary | excluded (only when a reference is left out)", "why": "" } ],
  "sequence": [ { "reference": "references/guides/<id>", "why": "<why here>" } ],
  "context": "<optional: the shared business context you propose, one sentence>",
  "approval": null }
```
- `customer`: `{ "name": "Riyadh Municipality", "slug": "riyadh-municipality" }` when the user names one.
- `sequence` is the guide's order. It holds every covered or partial reference and every included prerequisite, once each.
- An included foundational reference is listed in `prerequisites` with `include: true` and in `sequence`, with why it
  belongs to the journey.

Then run `node factory/factory.js guide compose check <output>`. It validates the plan and prints it in readable form. Fix
every error. Present the printed plan and ask **once** with `AskUserQuestion`:
- your plan first, marked Recommended;
- a real alternative only when one exists, such as leaving out an included foundational task, or a partial match.

After the user's answer, set `approval` to
`{ "approved": true, "on": "YYYY-MM-DD", "references": [<sequence references, in order>], "revisions": { "<reference>": "<revision>" }, "note": "<the user's words>" }`.
The revisions are the ones `check` printed. Never write approval without the user's answer. Then run
`node factory/factory.js guide compose pack <output>`. It verifies and pins each reference and writes `pack.md`.

## 5. Report
Report the plan as approved:
- the requested tasks with their coverage;
- the order;
- prerequisites included and left out;
- missing coverage;
- what the next phases will do.

Then continue with section 6. Contextualization (C3) is not available yet: say so.

## 6. Composed guide build (C2): titles and connecting text
The build reuses every task unchanged: its chapters, learner steps, recorded interactions, learning content and sample
values. The AI writes only the titles the guide shows and the text that joins the tasks, in
`<output>/_internal/compose/composition.json`. Use a fresh subagent on the Opus model. Its input is `pack.md`, each
reference's `_internal/guide.json` `task` and `_internal/story.json` titles, and `factory/intel/WRITING.md`.
```json
{ "schema_name": "guide-composition", "schema_version": "2",
  "title": "<guide title in Title Case, at most 80 characters>",
  "tasks": [ { "reference": "references/guides/<id>", "title": "<task title in Title Case>",
               "chapters": ["<one Title Case title per reference chapter, in order>"] } ],
  "intro": { "lead": "<one or two short sentences, 8–45 words: the learning value>",
             "prerequisites": ["<1–6 consolidated prerequisites the guide does not teach>"] },
  "transitions": [ { "to": "references/guides/<id of task 2>", "text": "<one or two short sentences, 6–40 words>" } ],
  "done": { "title": "<at most about 6 words>", "lead": "<one or two short sentences, 6–40 words>", "next": ["<1–5 next steps>"] } }
```
`tasks` has one entry per task in guide order, and `transitions` one entry per task after the first. An optional
`"product"` (at most 60 characters) names the product when the references spell it differently; otherwise the header
omits it.
- **Titles (WRITING.md):** the guide, task and chapter titles are in Title Case.
  - Write the clearest concise title for each task and chapter (WRITING.md "Intelligent rephrasing"): fix the case,
    drop a repeated product name ("Create a governance policy in Data Governance and Catalog" becomes "Create a
    Governance Policy"), and name a task by its role in this journey where that helps (a foundational sign-in task first
    in the guide: "Getting Started").
  - Keep one title per chapter, with the same meaning and scope. The build lists every restated title for review.
  - The guide title names the collective learning objective (WRITING.md "Guide titles"), never a list of task titles.
- **All connecting text follows WRITING.md "Summaries":** capability-focused, no sample content (names, terms, people,
  dates, values of any task), and nothing about how the guide was made (recordings, references, separate examples).
- **Introduction:** one or two short sentences on what the learner will be able to do and why it matters. The task
  list, durations and step count are shown automatically: don't enumerate the tasks.
- **Prerequisites:** only what the learner must already have: access, permissions, roles, licenses and existing
  assets that no task of this guide creates.
  - Never list what the guide teaches: with a sign-in task included, signing in is not a prerequisite.
  - Merge the references' learner prerequisites, without duplicates. The build warns when a prerequisite looks like a
    task of the guide.
- **Transitions:** one or two short sentences on what the next task adds to the learner's capability. The card already
  shows what was achieved and the next task's own opening text, so don't repeat them. Never claim that a task works on
  an asset created earlier unless both tasks' screens show it, and don't explain sample data or recordings to the learner.
- **Completion:** a short title and one or two sentences on the capabilities acquired as a whole, not the steps (each
  task's achievements are listed automatically). Next steps are capabilities to build next and must not repeat tasks
  this guide already teaches.
- **Sentence case** for the introduction, transitions, completion and next steps (WRITING.md). Keep official names.
- **Wording:** use product names and terms as the references do (Knowledge Engine for facts,
  `factory/intel/PRODUCT-DOCS.md`). No marketing language and no unsupported claims. Customer wording belongs to C3,
  not C2.

Run `node factory/factory.js guide compose build <output> --check` until it passes, then run it without `--check`.
- It validates each pinned reference as that reference's own build does, then writes `<output>/guide.html`.
- If a reference has changed since pinning, or fails validation, nothing is built. Report it, and never re-pin without
  the user's approval.
