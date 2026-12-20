# Guide composition standard: request, selection, coverage (C1), composed build (C2), guide intelligence (C2.1) and business context (C3)

Type: standard

A user asks for an interactive guide in their own words. You turn the request into **one guide plan** built from existing
Guide References, the user approves it once, and the Factory pins it.
This is the guide path. It does not use the customer demo workflow (`factory/demos/customize.js`).

## 1. Understand the request (task-oriented discovery)
The shared intake standard `factory/standards/shared/INTENT.md` applies first (deliverable type, discovery by meaning, one question
at most, one editable plan). For guides:
- **COMPOSITION-1** **Required:** the tasks to learn, or a learning objective ("set up a business glossary"). Without either, ask once
  what the learner needs to do.
- **COMPOSITION-2** **Optional:** a customer (name), a business area or department (`business_area`), other instructions (examples to
  use, terminology, a language for sample data). Use what the user gave you. Don't ask for them, except whether the guide is
  generic or for a customer (INTENT-13).
- **COMPOSITION-3** **Never ask by default** for audience, experience level or duration. Guides keep every essential recorded action;
  their length follows from the tasks.
- **COMPOSITION-4** Don't ask for anything the request already says (INTENT-2). Ask only when a choice is genuinely the user's and changes
  the plan, and then fold it into the single approval question (section 4; INTENT-14).

## 2. Select references: plan the learning journey
Run `node factory/factory.js guide compose list` once. It is the composition view of every Guide Reference:
- task goal, chapters, learner steps, prerequisites and outcome;
- where the task starts and ends (the application, from the recorded page titles);
- its relations to other references;
- the catalog tasks that have no Guide Reference.

**COMPOSITION-5** Judge by meaning (synonyms, acronyms, `also_known_as`), not by matching words. First understand the overall learning
objective behind the request. Then choose the requested tasks, their order, and the foundational and supporting tasks a
learner needs to complete the journey.
- **COMPOSITION-6** Map **each requested task** to the reference that teaches it:
  - `covered`: the reference teaches that task.
  - `partial`: it teaches part of it, or a close variant. Say what differs (e.g. a glossary domain, where the user asked
    for a "business domain"; or the term created in a subdomain).
  - `missing`: no Guide Reference teaches it. Say so plainly. If a catalog task covers it, name it as a candidate for a
    new Guide Reference (`guide new`), but don't create one.
- **COMPOSITION-7** For a **learning objective**, choose the references that together reach it, with the reason for each. Keep the guide
  focused: leave out references that don't serve the objective.
- **COMPOSITION-8** Use only references whose state is `validated` and that are not superseded.
- **COMPOSITION-9** One unchanged reference (no customer, no instructions) needs no generated guide: recommend its `guide.html` directly.

## 3. Foundational tasks, sequence and prerequisites
- **COMPOSITION-10** **Foundational references are included by default.** `guide compose list` names them from evidence, never from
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
- **COMPOSITION-11** **Possible prerequisites** ("mentioned": a learner prerequisite names what another reference teaches) are hints.
  Judge them by meaning. Include one when the selected tasks need it and the user's request implies it. Otherwise it
  stays a learner prerequisite; record it in `prerequisites` when you leave out a reference the learner might expect.
- **COMPOSITION-12** **Supporting tasks:** add a reference that is not foundational only when the learning objective needs it, and say why.
  Don't add tasks the request doesn't call for just because they exist.
- **COMPOSITION-13** **Order:** foundational tasks first, then each task after the tasks it depends on (catalog relations, and the product's
  logic, for example a domain before the terms beneath it, a term before a policy that regulates it). Otherwise keep the
  user's order. `check` warns when a related reference comes later.
- **COMPOSITION-14** **Learner prerequisites:** permissions, licenses, roles and existing assets that no selected task creates. List them
  with their task; they are never invented.
- **COMPOSITION-15** **Cross-task relationships:** each reference was recorded on its own. Plan no navigation or link between tasks that
  their screens don't show. The shared business context (C3) may give assets consistent names only where the recorded
  screens allow it.

## 4. The plan and its single approval
Write `<output>/_internal/compose/request.json`:
- Customer guides: output `experiences/<customer-slug>/<product>/guides/<guide-slug>/`, in the customer's own context (the folder of its profile).
- Guides without a customer: output `experiences/<context>/<product>/guides/<guide-slug>/`, where `<context>` is a kebab-case name of the use case, product overview or learning objective that is not a customer's context (`guide compose check` enforces both rules).
```json
{ "schema_name": "guide-request", "schema_version": "1",
  "request": "<the user's words, verbatim>",
  "objective": "<one sentence: what the learner can do afterwards>",
  "customer": null,
  "instructions": "",
  "requested": [ { "ask": "<one requested task, in the user's words>", "coverage": "covered | partial | missing",
                   "reference": "guide-reference:<id> | null", "note": "<what differs or why missing>" } ],
  "prerequisites": [ { "need": "", "reference": "guide-reference:<id> | null", "include": true,
                       "reason": "covered | unnecessary | excluded (only when a reference is left out)", "why": "" } ],
  "sequence": [ { "reference": "guide-reference:<id>", "why": "<why here>" } ],
  "context": "<optional: the shared business context you propose, one sentence>",
  "business_area": "<optional: the business area or department the user named>",
  "assumptions": [ "<optional: what the plan assumes because the request did not say it, e.g. a generic guide>" ],
  "separate": [ { "title": "<optional: a separate deliverable proposed instead>", "why": "<not one journey>" } ],
  "approval": null }
```
- **COMPOSITION-16** The duration is estimated from the references (`check` prints it); `audience`, `experience` and `duration` are refused.
- A missing task: `check` names recorded tasks without a Guide Reference that may cover it (candidates for `guide new`).
- Tasks of several products: a note when task relations join them; a warning when nothing does (INTENT.md 4).
- `customer`: `{ "name": "Riyadh Municipality", "slug": "riyadh-municipality" }` when the user names one.
- **COMPOSITION-17** `sequence` is the guide's order. It holds every covered or partial reference and every included prerequisite, once each.
- An included foundational reference is listed in `prerequisites` with `include: true` and in `sequence`, with why it
  belongs to the journey.

**COMPOSITION-18** Then run `node factory/factory.js guide compose check <output>`. It validates the plan and prints it in readable form. Fix
every error. Present the printed plan and ask the user **once**:
- your plan first, marked Recommended;
- a real alternative only when one exists, such as leaving out an included foundational task, or a partial match.

**COMPOSITION-19** After the user's answer, record it with `node factory/factory.js approve <output> --statement "<the user's words>"`.
The engine validates the plan and writes `approval` (`{ "approved": true, "on", "references": [<the sequence, in
order>], "revisions": { "<reference>": "<revision>" }, "statement" }`) for exactly the sequence and revisions it
verified; an invalid plan is refused. Do not write `approval` by hand, and never record it without the user's answer (INTENT-18). Then run
`node factory/factory.js guide compose pack <output>`. It verifies and pins each reference and writes `pack.md`.

## 5. Report
**COMPOSITION-20** Report the plan as approved:
- the requested tasks with their coverage;
- the order;
- prerequisites included and left out;
- missing coverage;
- what the next phases will do.

Then continue with section 6, and with section 7 for the business context.

## 6. Composed guide build (C2): titles and connecting text
**COMPOSITION-21** The build reuses every task unchanged: its chapters, learner steps, recorded interactions, learning content and sample
values. The AI writes only the titles the guide shows and the text that joins the tasks, in
`<output>/_internal/compose/composition.json`. Use a fresh authoring agent on the strongest reasoning model available. Its input is `pack.md`, each
reference's `_internal/guide.json` `task` and `_internal/story.json` titles, and `factory/standards/shared/WRITING.md`.
```json
{ "schema_name": "guide-composition", "schema_version": "2",
  "title": "<guide title in Title Case, at most 80 characters>",
  "tasks": [ { "reference": "guide-reference:<id>", "title": "<task title in Title Case>",
               "chapters": ["<one Title Case title per reference chapter, in order>"] } ],
  "intro": { "lead": "<one or two short sentences, 8–45 words: the learning value>",
             "prerequisites": ["<1–6 consolidated prerequisites the guide does not teach>"] },
  "transitions": [ { "to": "guide-reference:<id of task 2>", "text": "<one or two short sentences, 6–40 words>" } ],
  "done": { "title": "<at most about 6 words>", "lead": "<one or two short sentences, 6–40 words>", "next": ["<1–5 next steps>"] } }
```
`tasks` has one entry per task in guide order, and `transitions` one entry per task after the first. An optional
`"product"` (at most 60 characters) names the product when the references spell it differently; otherwise the header
omits it.
- **COMPOSITION-22** **Titles (WRITING.md):** the guide, task and chapter titles are in Title Case (WRITING-2).
  - Write the clearest concise title for each task and chapter (WRITING-5): fix the case,
    drop a repeated product name ("Create a governance policy in Data Governance and Catalog" becomes "Create a
    Governance Policy"), and name a task by its role in this journey where that helps (a foundational sign-in task first
    in the guide: "Getting Started").
  - Keep one title per chapter, with the same meaning and scope. The build lists every restated title for review.
  - The guide title names the collective learning objective (WRITING-8), never a list of task titles.
- **COMPOSITION-23** **All connecting text follows WRITING.md "Summaries" (WRITING-11, WRITING-12, WRITING-13):** capability-focused, no sample
  content (names, terms, people, dates, values of any task), and nothing about how the guide was made (recordings, references, separate examples).
- **COMPOSITION-24** **Introduction:** one or two short sentences on what the learner will be able to do and why it matters. The task
  list, durations and step count are shown automatically: don't enumerate the tasks.
- **COMPOSITION-25** **Prerequisites:** only what the learner must already have: access, permissions, roles, licenses and existing
  assets that no task of this guide creates.
  - Never list what the guide teaches: with a sign-in task included, signing in is not a prerequisite.
  - Merge the references' learner prerequisites, without duplicates. The build warns when a prerequisite looks like a
    task of the guide.
- **COMPOSITION-26** **Transitions:** one or two short sentences on what the next task adds to the learner's capability. The card already
  shows what was achieved and the next task's own opening text, so don't repeat them. Never claim that a task works on
  an asset created earlier unless both tasks' screens show it, and don't explain sample data or recordings to the learner.
- **COMPOSITION-27** **Completion:** a short title and one or two sentences on the capabilities acquired as a whole, not the steps (each
  task's achievements are listed automatically). Next steps are capabilities to build next and must not repeat tasks
  this guide already teaches.
- **COMPOSITION-28** **Sentence case** for the introduction, transitions, completion and next steps (WRITING-1). Keep official names (WRITING-3).
- **COMPOSITION-29** **Wording:** use product names and terms as the references do (Knowledge Base for facts,
  `factory/standards/shared/PRODUCT-DOCS.md`). No marketing language (WRITING-18) and no unsupported claims (PRODUCT-DOCS-4). Customer and scenario wording belongs to the business context (section 7).

**COMPOSITION-30** Run `node factory/factory.js guide compose build <output> --check` until it passes, then run it without `--check`.
- It validates each pinned reference as that reference's own build does, then writes `<output>/guide.html`.
- **COMPOSITION-31** If a reference has changed since pinning, or fails validation, nothing is built. Report it, and never re-pin without
  the user's approval.

## 7. Business context and personalization (C3)
**COMPOSITION-32** Every guide tells one coherent business story across its tasks. The context gives the sample content one organization,
one set of assets and one vocabulary, on the screens and in the learning text. The product, its configuration, the
recorded interactions and the approved educational content stay as they are. Code: `factory/guides/context.js`.

### When a context is needed
- **COMPOSITION-33** **Customer guide:** always. The build refuses a customer guide without one.
- **COMPOSITION-34** **Tasks that build on each other** (a later task chooses an asset of the type an earlier task creates): always. This holds for
  generic and customer guides alike, for any product, for one recording or several, and whatever order the tasks were recorded in. The build refuses the guide until the entity plan joins them (COMPOSITION-53 to COMPOSITION-56). Without such
  tasks, a generic guide whose tasks share one recording world keeps that world: no context and no AI work are needed unless the user asks for another scenario.
- **COMPOSITION-35** **Generic guide, several recording worlds:** write a context. Prefer the cheapest coherent result: keep the dominant
  recording's world (`"base": "<recording>"`: its identities may stay as they are, but every kept value must meet the business content
  standard below; the build refuses a weak one, such as a category-phrase description) and rebind only the other tasks' values
  into it, or rebind everything into one fictional organization when no world fits the objective.
- **COMPOSITION-36** To share one world across several guides (a series for one customer, or a set of generic guides), copy an existing
  `context.json` of the same owner and adapt it. Each output keeps its own copy.

### Inputs (never the evidence or the screens)
- `_internal/context/context-pack.md`, written by `guide compose pack`. To rewrite it later, use
  `guide compose context <folder>`. It lists, per task, the baseline values shown on its screens (by asset id), what
  the learner enters or chooses, what it creates and selects (its parent and related assets), the other names it
  shows by type (collision hints), the examples, the steps with learning content, the recorded values kept as
  recorded, the asset identities shared between tasks, the existing contexts of the same owner and the scenario
  continuity rules (below). For an existing context it shows the entity plan, lists the tasks unchanged since the last
  validated build in one line each and details only the new or changed tasks.
- **COMPOSITION-37** **The customer profile** `experiences/<slug>/profile/customer.json` (customer-context v1, factory/standards/demos/CUSTOMER-DEMO.md
  section 2). It is shared by this customer's guides and demos.
  - **COMPOSITION-38** Reuse it as it is.
  - **COMPOSITION-39** Research and write it only when it is missing, older than about 90 days (the pack says so), missing facts the
    scenario needs, or the user asks for a refresh.
  - **COMPOSITION-40** Facts carry their source and date. Assumptions are marked as illustrative. Never name real staff.
- **COMPOSITION-41** The shared product concepts (`knowledge/products/<product>/concepts.json`, PRODUCT-DOCS.md 5). Query the
  Knowledge Base only for a product fact the scenario raises, and add it there.
- **COMPOSITION-42** **The customer world** `experiences/<slug>/profile/world.json` (F1): translations of general-world values that earlier guides
  for this customer validated, marked "known" in the pack. Reuse them so the customer has one world across guides,
  recordings and products. A different value is allowed when this guide needs it: it stays in this context and the build
  reports it as an override. A validated build adds its new translations; it never changes existing ones.
- The baseline values come from the recordings' business worlds (`library/<product>/worlds/<recording>/world.json`, applied to
  every reference) and the references' own task values. Each world lists its `terms`: the words of the general world
  (its industry, organization and brand names) that must not survive in another context.

### `_internal/context/context.json`
```json
{ "schema_name": "guide-context", "schema_version": "1",
  "customer": "<customer slug> | null", "base": "<recording id> | null",
  "scenario": { "organization": "<described by its kind, never the customer's name (COMPOSITION-50)>", "industry": "", "unit": "<the team or business area the learner works in>",
                "summary": "<one to three sentences: the business situation the tasks serve>",
                "personas": [ { "role": "", "name": "<fictional>" } ] },
  "assets": [ { "id": "<type>:<kebab-name>", "type": "<type>", "name": "", "description": "",
                "purpose": "<one sentence: why the organization has this asset (not for person, organization, comment)>",
                "binds": [ { "asset": "<a baseline asset id>", "reference": "<optional: one task only>" } ],
                "values": { "<baseline value exactly as listed>": "<context value>" },
                "task_values": { "guide-reference:<id>": { "<baseline value>": "<context value>" } },
                "parent": "<optional: the asset id of its planned parent>",
                "naming": "<optional: business | technical | code; normally inherited from the world assets it binds (BUSINESS-CONTENT-14)>",
                "relates": [ "<optional: asset ids it is planned to relate to, e.g. the term a policy governs>" ] } ],
  "text":  [ { "reference": "guide-reference:<id>", "step": "<step id>", "example": "…", "learn": "…", "note": "…" } ],
  "tasks": [ { "reference": "guide-reference:<id>", "lead": "<one or two sentences: this task in the scenario>" } ],
  "keep":  [ { "text": "<a shown value left as it is>", "why": "" } ],
  "sources": [ "experiences/<slug>/profile/customer.json", "<other cited source>" ],
  "independent": [ { "reference": "guide-reference:<id>", "why": "<optional: why this task stays apart from an earlier one (COMPOSITION-55)>" } ],
  "limits":  [ "<what could not be personalized, and why>" ] }
```
- **COMPOSITION-43** **`values` drive everything.** Each key is a baseline value exactly as the pack lists it, or a recorded value kept
  as recorded, such as a pre-existing term the learner selects. The Factory derives the rest:
  - the screen replacement, with that value's own scope and match;
  - typed prefixes (a value shown while it is typed follows the new value);
  - the content choices;
  - substitution in instructions, examples and learning content: whole words of three or more characters in prose,
    and whole values in examples and content choices, including each part of a list ("HR, Human Capital, HC": give
    HR and HC their own keys; no example rewrite is needed).
- **COMPOSITION-44** **`binds`** name the baseline asset ids an asset stands for. The build then requires a value for every baseline
  value of that id that a task's screens show (only in that task when the bind names a `reference`). One context
  asset may bind assets of several tasks (decision 2, below).
- **COMPOSITION-45** **`task_values`** (optional) apply to one task only, before the global `values` of the same baseline string. Use
  them when one global binding would be wrong somewhere: the same baseline string must show as a planned entity in
  one task and keep its global name elsewhere, or a value fills a narrower slot in one task. Task-scoped values never
  enter the customer world; global values do, as before.
- **COMPOSITION-46** **One identity per value:** a baseline value belongs to one context asset only in each task (globally, and once
  more per task through `task_values`), and each asset has one name everywhere. A bound value that stays as it is (a
  good name) is left out of `values` and listed in `keep`. A text both kept and mapped by a global value is an error (decide which); a
  task's own value (`task_values`) is the exception for that task. A `keep` entry may list short values (one rule for every keep list,
  SAMPLE-CONTENT.md).

### Meaningful content, generated rather than adapted
- **COMPOSITION-47** **Follow factory/standards/shared/BUSINESS-CONTENT.md for every business value.** The baseline values in the pack are
  placeholders: they tell you which field to fill and where, never what to write.
  - Start from the asset's `purpose` (BUSINESS-CONTENT-2). Write each value for the field it fills, as the pack labels
    it (name, description, list, code, comment, person; BUSINESS-CONTENT-3, BUSINESS-CONTENT-7).
  - Related assets agree, and a pre-existing related asset fits the scenario, for example the term a policy
    regulates (BUSINESS-CONTENT-5).
  - The build refuses category phrases ("Data quality rules for …", "Business concepts for …"), restated names and
    policies without a requirement, and warns on thin descriptions and generic comments.
- **COMPOSITION-48** **Coherence:** the assets form one story. The domain covers the business area of the scenario. The policy governs
  a concept of that area. The systems and data sets on display belong to the same organization.
- **COMPOSITION-49** **People:** fictional, plausible for the organization and its region, with consistent initials, usernames and
  e-mail forms for every variant the pack lists (`Jordan Lee`, `Jordan L.`, `JL`, `jlee`). Never a real person.
- **COMPOSITION-50** **Customer-inspired, never customer-represented** (CUSTOMER-DEMO-88 applies to customer guides). Customer facts shape the
  scenario: services, business areas, terminology. The guide never shows the customer's name, brand or researched facts and never presents content as
  its internal data, systems or decisions (BUSINESS-CONTENT-13); the organization is described by its kind. Everything shown is illustrative sample content.
- **COMPOSITION-51** **Lengths:** the pack gives a budget per value. Names, codes and list items stay close to their baseline length
  (fixed headers, chips and lists). Descriptions, definitions and comments may take one or two full sentences (about
  180 characters; a value the learner types is also the step's example: at most 160): their fields wrap. A value that
  fills a narrower slot in one task than in others gets that task its own shorter value in `task_values`. The browser check confirms the layout at acceptance.
- **COMPOSITION-52** **Never changed** (SAMPLE-CONTENT-7, SAMPLE-CONTENT-8, SAMPLE-CONTENT-9):
  - native product labels, predefined options, relationship types and statuses;
  - system-defined items (the roles, groups and types the product supplies), and configuration the organization defined, except
    a custom item (a custom role or group) of the type a task of this guide teaches creating: it is sample content there and may take the planned entity's name;
  - technical identifiers;
  - generated ids, counts and dates.

  List any shown value you deliberately keep in `keep`, with the reason.

### Cross-task identities and scenario continuity (decision 2)
- Tasks from one recording may already show each other's assets (the term a policy selects can be the term created
  in another task). Verify the order of time on the finished guide, in guide order: a task that is right alone can still be wrong in the guide. Tasks from separate recordings can be joined by binding: one context asset gives the same name to
  assets **of the same type and role** in several tasks. Example: the domain created in one task is the domain shown
  in another task's lists, the parent a subdomain chooses, or the domain a selected term sits in.
- **COMPOSITION-53** **Entity plan first.** Name the scenario's entities as assets and link them with `parent` and `relates` (domain →
  subdomain → term; a policy `relates` the term it governs; a group `relates` the role it receives). What each task creates and selects is derived from its
  content choices (the pack lists it); it is not authored.
- **COMPOSITION-54** **Bind each task's displayed instance of a planned entity to it**: the created value, the chosen parent, the
  related asset, and the parent chain shown with a selected asset. Use `task_values` where the global binding of
  that baseline string would collide in another task.
- **COMPOSITION-77** **Keep the order of time.** A task shows nothing that a later task of the guide creates (the recording order may differ from the
  guide order): give the early appearance the name of another, existing asset in that task (`task_values`), with all its shown fields.
- **COMPOSITION-55** **Join only when it is safe**, otherwise keep the tasks independent (each its own entity; no claimed link) and say why
  in `"independent": [ { "reference": "guide-reference:<id>", "why": "" } ]` and in `limits`:
  - same asset type and hierarchy role;
  - no duplicate name on any screen of that task (the pack lists the other names each task shows by type);
  - the shown counts, children, dates, status and owner do not contradict the plan;
  - the name fits the tightest budget of every slot it fills;
  - native labels, predefined options and system-defined items stay as recorded (custom items: COMPOSITION-52).
- **COMPOSITION-56** Each task still shows only what was recorded; binding renames, it never adds a relationship. Text claims a link
  ("the term you created earlier") only where the plan links the entities and the task selects the earlier task's
  asset; otherwise write "a business term such as Building Permit". The transitions follow section 6.
- The checks (context tier, also in `--check --fast`):
  - **error:** two different baseline strings shown in one task display under one name of the same type, or a planned name repeats an
    asset the context leaves as it is (persons and organizations may share a persona);
  - **error:** a task chooses another asset than the one an earlier task created, where both have the same type (COMPOSITION-34);
  - **error:** a task shows what a later task creates (COMPOSITION-77);
  - **error:** a task chooses a parent or related asset that is not the planned `parent` / `relates` of the asset it
    creates; a **warning** when it links two planned assets the plan does not link;
  - **warning:** a task lead, scenario note or transition claims a link that no earlier task's created asset backs.

### Educational enrichment
- **COMPOSITION-57** **Examples:** derived automatically. Rewrite one in `text[].example` only when substitution reads wrongly, for
  example a description that must say something different.
- **COMPOSITION-58** **Scenario notes** (`text[].note`): one or two plain sentences, without bold, appended to a step's learning content.
  - Write one only where the scenario adds real learning value: why this setting matters for the organization, or
    how a concept maps to its business.
  - At most about one per chapter. The pack shows each step's word count and the room left (learning content over
    100 words is flagged).
  - Product facts stay as the reference teaches them. A note never contradicts or repeats them.
- **COMPOSITION-59** **Full learning rewrites** (`text[].learn`) are rare. Use one only when a learning text is written around the
  baseline scenario, and keep every product fact it teaches.
- **COMPOSITION-60** **Scenario framing (decision 3):**
  - `tasks[].lead` replaces a task's opening lead on its opening or transition card: one or two sentences that place
    the task in the scenario. It may name the organization, but no asset or other sample value.
  - The composition's `intro.lead` may name the organization.
  - Goals, outcomes, achievements, transitions and completion stay capability-oriented (WRITING.md "Summaries").
  - Never overstate what the guide achieves: a domain and a policy are a start, not "a governed organization".
- **COMPOSITION-61** Wording follows WRITING.md and factory/standards/demos/NARRATION.md. No marketing language (WRITING-18), and nothing
  about how the guide was made (WRITING-13).

### Validation and iteration
**COMPOSITION-62** While writing or revising `context.json`, iterate `node factory/factory.js guide compose build <folder> --check --fast`
until it passes (a few seconds): the context-level checks only (schema, ids, one identity per value, duplicate display, entity plan continuity, business
content, lengths including the 160-character limit of typed values, private-data resemblance, the derived learner
text, notes and task leads). Then run the full `--check` once; it must pass before delivery, and a build always runs
it. Only the screens a changed value can appear on are re-derived. With a context the full check:
- runs the context-level checks first and stops on their errors;
- re-validates **every task on its personalized screens** with the task's own checks:
  - content choices on the result screens;
  - examples and options;
  - native labels never mapped;
  - private data, including in examples;
- checks the whole guide:
  - no rebound value left on the screens or in the learner text;
  - every baseline value shown is bound, kept, or part of the `base` world (an error for customer guides);
  - every baseline value of a bound asset id has a context value;
  - no tell-tale term of a recording's general world (world `terms`) is still shown or written, unless this context's
    own values use the word: it catches remnants and hybrids ("Insurance Travel Agency") whatever produced them (an
    error for customer guides).
- substitutes and checks **every** learner-visible field of each task (titles, instructions, learning content,
  examples, goal, outcome, achievements, next steps, prerequisites, objectives, group texts, content choice reasons).

**COMPOSITION-63** Fix the cause in `context.json`; never weaken a check. The build writes `_internal/context/report.md`: the scenario,
every asset (baseline → context) per task, substitutions, rewrites, values kept and limits. Report the limits to the
user.

## 8. Guide outputs: refinement and management (GLC)
**COMPOSITION-64** A guide output owns its editable artifacts: `compose/request.json`, `pins.json`, `composition.json`,
`context/context.json` and **task edits** `_internal/tasks/<reference-id>/` (`story.json` and/or `guide.json` replacing
the reference's faithful story or learner layer **for this output only**, `edit.json` with the reference and the pinned
revision it was written for). Guide References and the customer profiles (`experiences/<slug>/profile/`) are never changed by an output. Every successful build
records the artifacts that produced it as a revision (`_internal/history/rNNN/`, deduplicated).

### Find and inspect
`guide outputs ["<words>"]` lists every guide output with its state (validated, changed since the last build, not
built), revision, customer, context and references (`[changed (re-approval needed)]`, `[superseded …]`, `(task edits)`).
`guide output show <dir>` adds the plan, pinned versus current revisions and the revisions. `guide output history <dir>`.

### Refining a guide output
1. **COMPOSITION-65** `guide output refine <dir> --request "<the user's words>" [--task <n|reference-id>]… [--steps a..b]` copies
   `composition.json`, `context.json` and, for each task in scope, its current story and learner layer (its task edits,
   else the reference's) into `_internal/refine/work/`, and writes `request.md` (the targeted brief: steps in scope
   with their story and guide entries and the evidence command, the step index).
2. **COMPOSITION-66** Edit only the work files, with targeted changes (GUIDING.md "Refinement" for learner content; WRITING.md;
   section 6 for titles and connecting text; section 7 for business content and personalization):
   - interaction targets, highlights and cursor: the step's `focus`/targets in `tasks/<id>/guide.json` (evidence ids
     only: `factory.js evidence <reference-id> --visits a-b --find "<words>"`);
   - narration, instructions, explanations, learning insights, examples: `tasks/<id>/story.json` and `guide.json`;
   - guide, task and chapter titles, introduction, transitions, completion: `compose/composition.json`;
   - business content and personalization: `context/context.json` (a generic guide without a context may get one:
     `guide compose context <dir>`, then section 7).
3. **COMPOSITION-67** Iterate `guide output refine <dir> --apply --check` (the full composed validation with the work files in place;
   the files are restored afterwards), then `--apply`: a validated build, a new revision. If it fails, the last
   validated guide and its files stay exactly as they were. `--discard` drops the pending refinement.
- **COMPOSITION-68** Task selection and order are not a refinement: they change the approved plan (below).
- **COMPOSITION-69** A customer guide's build adds new translations to the customer world and reports values that differ; it never
  changes existing shared values.

### Updating a guide (tasks added, removed or reordered; a changed reference revision)
1. **COMPOSITION-70** Edit `request.json` (`requested`, `prerequisites`, `sequence`) by sections 2–3.
2. **COMPOSITION-71** `guide compose check <dir>` lists the **changes since the approved plan** (added, removed, order, revision changes)
   and refuses the old approval. Present them and ask once; record the new approval with `factory.js approve <dir>
   --statement "…"` (section 4).
3. **COMPOSITION-72** `guide compose pack <dir>`: references unchanged since they were pinned keep their pins without re-verification;
   new or changed ones are verified.
4. **COMPOSITION-73** Update `composition.json` (one title and chapters per task, one transition per later task) and, with a context,
   bind the new task's values (`guide compose context <dir>` refreshes the context pack; the customer world prefills
   known translations). The entity plan (`parent`, `relates`) and the existing bindings stay: bind the new task's
   displayed instances of planned entities to them, with `task_values` where a global binding would collide, or keep
   the new task independent when joining is not safe (section 7). A task edit written for an older revision must be re-based (`guide output refine … --task`):
   the build refuses it until then.
5. **COMPOSITION-74** `guide compose build <dir> --check`, then build. Unchanged tasks reuse their validation: a task's validation key
   holds only the values that can occur on its screens or in its learner text, so a value added for another task does
   not re-validate it.

### Rollback
**COMPOSITION-75** `guide output rollback <dir> --to rNNN` restores that revision's artifacts and rebuilds with full validation (a new
revision). If the rebuild fails (for example a reference changed since), the guide and its files stay unchanged.

## 9. Collections (the guides a demo offers)
**COMPOSITION-76** A request with `"mode": "collection"` and a `"title"` makes one page of **independent** guides: each keeps its own opening, steps and completion. Nothing joins them, so there is no
`composition.json`, no transition and no foundational task to add; the order has no meaning. Plan, approval, pins, `context.json` (section 7, without `tasks`), checks, revisions and refinement are
the same. `guide.html` alone shows the list of its guides; `guide.html#guide=<reference name>` opens one.
