# Guide composition standard: request, selection and coverage (C1)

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

## 2. Select references
Run `node factory/factory.js guide compose list` once. It is the composition view of every Guide Reference: task goal,
chapters, learner steps, prerequisites, the catalog relations between tasks, and the catalog tasks that have no Guide
Reference. Judge by meaning (synonyms, acronyms, `also_known_as`), not by matching words.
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

## 3. Sequence and prerequisites
- **Order** the tasks so each one's prerequisites come first: the catalog `requires` and "(Tn)" prerequisites, then the
  product's logic, for example a domain before the terms beneath it, or a term before a policy that regulates it.
  Otherwise keep the user's order.
- **Prerequisites:**
  - A prerequisite that another Guide Reference teaches (for example signing in) is offered, with `include` true or false
    and the reason. Include it only when the learner probably needs it, or the user asked for it.
  - Permissions and existing assets are learner prerequisites, listed with their task. They are never invented.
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
  "prerequisites": [ { "need": "", "reference": "references/guides/<id> | null", "include": false, "why": "" } ],
  "sequence": [ { "reference": "references/guides/<id>", "why": "<why here>" } ],
  "context": "<optional: the shared business context you propose, one sentence>",
  "approval": null }
```
- `customer`: `{ "name": "Riyadh Municipality", "slug": "riyadh-municipality" }` when the user names one.
- `sequence` is the guide's order. It holds every covered or partial reference and every included prerequisite, once each.

Then run `node factory/factory.js guide compose check <output>`. It validates the plan and prints it in readable form. Fix
every error. Present the printed plan and ask **once** with `AskUserQuestion`:
- your plan first, marked Recommended;
- a real alternative only when one exists, such as including or leaving out a prerequisite, or a partial match.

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

Building the guide (C2) and its contextualization (C3) are not available yet: say so.
