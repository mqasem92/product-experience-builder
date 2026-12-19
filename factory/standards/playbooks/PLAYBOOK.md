# Implementation Playbook authoring standard

Type: standard

An Implementation Playbook coaches a person who may have **no prior experience with the product** through a complete implementation. It covers the journey from the first prerequisites and environment readiness through configuration, validation and go-live to ongoing operations.

It is generated from a methodology (METHODOLOGY.md). The methodology decides the phases, tasks, inputs and deliverables. This standard decides how the playbook teaches them. Sections 7 and 8 are the rules for authors and reviewers of a generated playbook. The creation workflow (request, proposal, approval, orchestration, delivery and refinement) is CREATION.md.

## 1. Purpose and default
- **PLAYBOOK-1** **A personal implementation coach: beginner-friendly and comprehensive by default.**
  - Every playbook assumes a learner new to the product, and a complete implementation within the methodology's scope.
  - A beginner can follow it alone, from the prerequisites through implementation to verification.
  - The intake never asks about experience level, implementation depth or environment readiness.
  - The experience stays intuitive, self-explanatory and lightweight.
  - It has no project-management features: no assignments, due dates, status workflows, sign-off forms, readiness questionnaires or verification forms.
- **PLAYBOOK-2** **Experienced users move freely.**
  - Any task can be opened directly, and the learner can move past a task without completing it.
  - Something already configured is simply marked complete.
  - None of these needs a different playbook or an extra question.

## 2. Depth: what, why, how, when, and how to verify
- **PLAYBOOK-3** **Every task tells the learner five things:**
  - what to do;
  - why;
  - how;
  - when it applies;
  - how to verify the result.

  Depth follows the kind of work:
  - **External prerequisites** (licences, network access, accounts, systems owned by others): the requirement, its dependencies, who is responsible, and how to verify readiness. They are not step-by-step instructions for systems outside the product.
  - **Platform foundation** (organizations, users, roles, runtime environments, connections): actionable setup and configuration guidance.
  - **Product implementation:** detailed practical instructions, with:
    - the configuration decisions to make;
    - the relevant alternatives and when to choose each;
    - how to validate the result;
    - troubleshooting of the problems that commonly occur, where they matter.
- **PLAYBOOK-4** **Evidence-backed.**
  - Product behaviour, settings, limits and procedures come from the product's Knowledge Base and official documentation (PRODUCT-DOCS.md), cited in the task's sources.
  - The methodology's research file shows where to look.
  - A recommended practice is presented as a recommendation, never as a product requirement (METHODOLOGY-7).
  - What the sources do not establish is not written as fact.
- **PLAYBOOK-5** **Guide availability never decides coverage or depth.**
  - Every task and activity of the methodology's scope is taught whether or not an Interactive Guide covers it.
  - Where a guide covers a product activity, guided practice is offered beside the written instruction, never instead of it.
  - Where no guide exists, the written instruction is complete enough to perform the activity in the product.
  - The learner never sees a notice that a guide is missing. Coverage is reported only in the plan and the generation report.

## 3. Mandatory, conditional and optional
- **PLAYBOOK-6** **What a playbook contains** (METHODOLOGY-8):
  - every mandatory task, as part of the required journey;
  - every conditional task with its applicability criterion stated. It belongs to the required journey when its condition holds for the scope, and is shown as not applicable otherwise;
  - every optional task and optional activity, fully documented so that the learner can discover it, skip it or return to it later. Each optional task says in one or two sentences when and why someone needs it. A plan may recommend skipping it for its context; it is never left out.
- **PLAYBOOK-7** **Optional work never blocks the required journey.**
  - Completing a phase, a task or the implementation never requires an optional task or activity.
  - Inputs from optional work are used when available (METHODOLOGY-9).
- **PLAYBOOK-10** **The resolved scope is validated before generation.**
  - Once the plan decides which conditions hold, every input of every required task needs one of these:
    - a producer that is required in that scope;
    - an "(if available)" marking;
    - an explicitly defined external source.
  - An input without one of these stops the plan. It is never left to a warning.
  - The methodology check's scope warnings (METHODOLOGY-9) are the open questions that this validation settles for one concrete scope.

## 4. Progress: one action, no status selectors
- **PLAYBOOK-8** **The learner completes a task with one action.**
  - "Mark as complete" is available on every task, whether the learner did the work now or it was already in place, and can be undone.
  - Moving to another task never completes anything, and neither does reading a task or opening a practice guide.
  - There are no other learner-set states: no "skipped", "in progress" or "already in place" selectors.
  - The learner keeps one more fact, apart from completion and never counted as it: a practice guide finished in simulation (Practice Mode).
  - "Not applicable" is not a learner state for a task. The plan decides it from the scope (PLAYBOOK-6).
  - **Amendment (decision 22):** a step may ask the learner whether it is part of their work (`applies`: one plain question, what Yes means, help when unsure, the scenario's own answer). The answer only shows or hides that step's work and the "done when" conditions tied to it. It never counts as progress, never completes or blocks anything, and never changes a task's applicability. Use it only for work that depends on a fact of the learner's organization the plan cannot decide (for example, whether part of the content is restricted); the task keeps at least one step that always applies. When an answer adds work to a completed task, the learner chooses: reopen it, or keep it complete.
- **PLAYBOOK-9** **Progress counts the required journey only.**
  - The required journey is the mandatory tasks plus the conditional tasks that apply.
  - Optional tasks are counted apart and never block the journey or its completion.
  - Progress and the learner's place are kept in the browser and restored when the playbook is opened again.
- **PLAYBOOK-11** **Examples and the learner's own results are never confused.**
  - Worked examples and deliverables are labelled as the scenario organization's example.
  - A completed task says that the learner completed it, and when.
  - The playbook holds no data of the learner's own: there is no data entry in this version.
  - It never claims that anything happened in the product. Practice in simulation is named as practice.

## 5. How a task reads
- **PLAYBOOK-16** **The instruction language: name what the learner meets in the product, the same way everywhere.**
  - Mark each thing by its kind: `{app:}` an application or service the learner works in, `{svc:}` a service named inside another one (chosen from a Services list, assigned to a role: it looks like a service but the learner stays where they are; PLAYBOOK-49), `{ref:ID}` or `{ref:ID|text}` a link to another task, step or deliverable (PLAYBOOK-48), `{nav:A > B}` a place to go, `{btn:}` a button or link, `{field:}` a field or section, `{val:}` a value to enter, `{opt:}` an option to choose, `{see:}` what the product shows when it worked, `{v:key}` the current item's value in a repeated step. `**bold**` is for a concept worth emphasis, never for a control.
  - Titles carry no markup. The template draws each kind consistently and derives the legend (How to read instructions) from the playbook's own first example of each kind.
  - The lead is the first paragraph of the instruction: one or two sentences on what the step achieves. Later paragraphs explain.
- **PLAYBOOK-17** **Before you start: what to bring and what must be in place.**
  - What to bring is derived from the task's inputs and outside inputs; it is never written twice.
  - A prerequisite is a fact the learner can check ("You can create domains"), with how to tell, and either what to ask for or a short setup of its own (who can do it, minutes, parts). Put a prerequisite on the step that needs it when only that step does; list several in the order they must be done.
  - Product facts in prerequisites and setups follow PLAYBOOK-4.
- **PLAYBOOK-18** **Repeated work is written once.**
  - When the same actions apply to several items of the worked example (domains, territories), write them once with `repeat` and `{v:}` values; the learner moves through the items as tabs. The items are the worked example's, so their values appear in the task's deliverables.
  - Actions that differ per item are guarded with `?key:`; work that does not need per-item values is a single line naming the items.
- **PLAYBOOK-19** **Notes belong to the line they explain.**
  - Why it matters, tips, troubleshooting and the scenario's voice are the step's notes, shown in the step's notes panel in the order of the actions they explain, with the issues of one action grouped under it. Anchor a note to the action it explains (`at`); without an anchor it belongs to the step (troubleshooting to the check).
  - In a repeated step, a note that holds only for some items names them (`items`, by their key values); a note on an action that an item does not show is not shown with that item. A note that holds only for one implementation path says so (`when`, PLAYBOOK-41).
  - Keep a note to a few sentences; a note never carries a step the learner must do.
- **PLAYBOOK-20** **Time and the worked example in one place.**
  - `minutes` on a task is an honest estimate of the work, including workshops. The overview totals it only when every required task has one.
  - All deliverables (Playbook menu) shows every task's outcome as the scenario's worked example, beside which tasks the learner marked complete (decision 21). It is not a record of the learner's own work (PLAYBOOK-11).
- **PLAYBOOK-21** **Unconditional text holds for every answer.**
  - A task's `objective`, the outcome text and every `done` item without a `step` stay true whatever the learner answers to the task's applicability questions (`applies`). Write "…, and access restricted where your organization needs it", not "…, and customer records restricted".
  - Conditional requirements belong only in the conditional step's instructions and in `done` items tied to that step (`{ text, step }`); the page shows or hides them with the answer.
  - The scenario's worked example may still show the scenario's own answer (for example a restricted domain): it is marked as the scenario's and never stated as the learner's outcome.
  - The check cannot judge meaning; the author (P4) and the review verify it for every task with an `applies` step.

## 6. Guided practice
- **PLAYBOOK-12** **Practice rehearses a step; the step stays complete without it.**
  - A product step may link one guide of the playbook's practice guide (contract section 5), with one or two sentences on what the learner rehearses and how it prepares the step.
  - The instruction never mentions guides, simulations or practice: the template presents practice, and the written instruction is complete enough to do the work without it (PLAYBOOK-5).
- **PLAYBOOK-13** **Relevance decides, never availability.**
  - Link a guide only when it teaches what the step asks the learner to do in the product. A loosely related guide is not linked because it exists.
  - A guide that teaches only a later part of the step's activity starts at that chapter.
  - Practice coverage (links, product touchpoints, product steps without practice) is for the author, in the check and the build. The learner never sees a missing guide.
- **PLAYBOOK-14** **One practice guide per playbook, built by guide composition.**
  - The practice guide is a collection of the linked guides, from approved Guide References, with no guide that no step links.
  - When the playbook's scenario differs from the guides' sample values, the existing guide business context can personalize the practice guide; no other personalization mechanism is used. Otherwise the template tells the learner which values are the simulation's own and which match the worked example, and the link's `note` (at most 30 words) says what else differs, such as the simulated environment's own users or roles.
- **PLAYBOOK-15** **Practice is a separate record.**
  - Opening a guide records nothing but the learner's place and the parts seen. A guide counts as practised when its completion page is reached after every part from the linked one was seen; a learner who skipped parts is offered the first missing one and can always return.
  - Practice never completes a task and never changes progress; practising again never undoes completion.

## 7. Authoring a generated playbook
These rules apply to every author of a playbook made by the creation workflow (CREATION.md), each writing one phase in parallel with others. The quality checks (`playbook check`) catch some of their violations; none of them proves the rule is met.

- **PLAYBOOK-22** **Name the place, the control and the value.** A product step tells a beginner where to go and what to do there:
  - the application (`{app:}`), the path (`{nav:A > B}`), the button, field or option (`{btn:}`, `{field:}`, `{opt:}`), the value to enter (`{val:}`) and what the product shows when it worked (`{see:}`);
  - what an option means when the choice matters, and which one the scenario takes and why (`alternatives`, `decision`);
  - the permissions it needs, as a prerequisite (PLAYBOOK-24).

  A technical step names the commands, properties and files the work needs, from the documentation. Write "Select {opt:Oracle} as the {field:Type}", never "configure the connection appropriately". Use the product's own labels as the cited documentation gives them; where the documentation gives no label, describe the control in words and do not invent one.
- **PLAYBOOK-23** **The methodology's status is visible.** A playbook generated from a methodology that is not approved says so in its subtitle, in plain words (for example "Based on the draft Data Governance and Catalog implementation methodology, version 0.3"). The check refuses a page that does not (METHODOLOGY-3).
- **PLAYBOOK-24** **Prerequisites from a fresh environment.** Assume nothing is in place that an earlier task did not create, inside the one designated organization (PLAYBOOK-36).
  - Every platform object a task needs (an organization, a runtime environment, a connection, a user, a group, a role, a privilege, an access policy) is a prerequisite with:
    - why it is needed;
    - how to tell whether it exists (`check`);
    - the task that creates it, named with `_env` (an id of the scenario's environment ledger), or its own `setup` or what to ask for (`missing`) when no earlier task creates it.
  - Ask others only for what belongs to the organization: a server name, a firewall opening, a service account, a credential, an approval. Say exactly what to ask for and who usually provides it.
  - The playbook never needs a readiness questionnaire or a workbook: the prerequisites are the readiness check.
- **PLAYBOOK-25** **Knowledge gaps are found, not hidden.** When a step needs product knowledge the prepared knowledge brief does not give:
  1. search the Knowledge Base of the methodology's products (`knowledge search … --for methodology:<id>`);
  2. then official documentation on the web, where permitted (PRODUCT-DOCS.md), checking that it applies to the version the methodology covers: the source-specific guide and the release notes since the guide's edition, which add capabilities that reference lists do not yet name;
  3. cite what you use in the task's `sources`.

  What stays unresolved goes in the task's `_gaps` (never shown to the learner): `{ about, kind: "product" | "customer", critical, tried: [what was searched], note }`. A gap is critical when a beginner could not complete the task without it.
  - **A gap is not a limitation** (PRODUCT-DOCS-22, -23). What no source confirms is unverified: the step tests it and says how to tell, without telling the learner that the product cannot do it. A limitation reaches the learner only with a positive source in the task's `sources`; the check lists every such statement for the review.
  - **Never cover a product gap** with "contact your administrator", "see the documentation" or "ask Informatica support". A sentence that sends the learner to someone else is right only for the organization's own facts (PLAYBOOK-24).
  - A critical product gap stops the build. The review either finds the procedure or the playbook is not accepted.
- **PLAYBOOK-26** **One scenario, used exactly.**
  - The shared scenario (`scenario.json`) fixes the organization, people, systems, schemas, tables, domains, terms, values and decisions. Use its names exactly, with the same spelling and case.
  - A value that another phase needs comes from its deliverable contract.
  - A value only your task needs is yours to choose, consistent with the scenario's naming. Report it.
  - A scenario value that seems wrong is reported, never changed.
- **PLAYBOOK-27** **Guidance follows the landscape.**
  - Connector-specific work (connections, catalog sources, permissions, scans) is written for the scenario's actual systems: one `repeat` item per system, with `?key:` guards where their actions differ.
  - Where a learner's systems may differ from the worked example, one line says what changes for other source types, without guessing their properties. For example: "Other source types ask for different connection properties; the connector's prerequisites in the documentation list them."
- **PLAYBOOK-28** **Recommendations stay recommendations.**
  - The methodology's open questions (its SME questions) and practice choices are written as a decision with its alternatives and when each fits, or as "a common practice is…".
  - The scenario's own choice is labelled as the scenario's.
  - Never present a recommendation or an assumption as a product requirement (PLAYBOOK-4, METHODOLOGY-7).
- **PLAYBOOK-29** **Honest durations.** `minutes` counts the work a team really spends, including workshops, waiting for approvals and scans. `_minutes` says in one line what it counts.
- **PLAYBOOK-30** **Realistic outcomes.**
  - A deliverable shows what the scenario's organization would really have at the end of the task: the actual connection names, domains, policies and owners.
  - Every element is tagged to the step that produces it.
  - It is never a template with placeholders.
- **PLAYBOOK-31** **Integration and lineage honesty.**
  - Scanning systems one by one gives each system's own metadata. Lineage across systems exists only where something the catalog can read connects them: an integration or transformation layer it scans, a reporting tool's own lineage, or links that are created and then curated.
  - The playbook says which of these the scenario relies on, what it requires, and what the learner sees when one is missing.
  - It never implies that scanning disconnected systems produces complete lineage.
- **PLAYBOOK-32** **Customer-inspired, never customer-represented.** In a playbook made for a customer context (CREATION.md):
  - the organization, people, systems and examples are fictional;
  - the customer's name, aliases, brands, programmes, figures and distinctive combinations of facts never appear, because together they would identify it;
  - an assumed technology is never presented as the customer's real landscape.
- **PLAYBOOK-36** **One designated organization by default** (owner decision, 2026-12-19).
  - Assume an existing product organization (tenant) that the implementation team can administer, with verified licences and entitlements. The implementation happens in that one organization, starting from a fresh or lightly configured product.
  - The default journey never asks the learner to create another organization, a sandbox organization or a sub-organization, and never repeats users, groups, permissions, configuration or tests in a second environment.
  - The environment task is a readiness and access check: the designated organization, the administrator access, the licences and services the scope needs, and how changes are tested safely and approved (a limited test scope, draft or unpublished content, the organization's change practice). Never assume unrestricted changes in production.
  - Several environments (development, test, production, sandboxes, sub-organizations) are part of a playbook only when the user asks for them or the approved scope requires them. Then the scenario's environment strategy says what is built where, and every object a second environment needs is in the ledger for that environment.
  - With one organization in the scenario, the check warns about a done item, a prerequisite or a deliverable that names a sandbox, a sub-organization or a second organization. Explaining when more organizations would be needed (in the environment task) stays allowed.
- **PLAYBOOK-37** **Plain, readable instructions.** Many learners read English as a second language. Keep all the detail, and make it easy to read:
  - Plain, professional English. Short, direct sentences. Use the active voice and the imperative for instructions.
  - One primary action per numbered action. Five configuration actions are five actions, not one long one. A value list of more than three items is a `repeat`, a table in the deliverable, or a list in its own sentence, never a chain of commas inside an action.
  - A paragraph has one purpose: the lead says what the step achieves; a second paragraph explains. Explanations, reasons and exceptions go in Why it matters, Tips or Troubleshooting notes (PLAYBOOK-19), not in the action.
  - Keep instructions, the worked example's values, explanations and exceptions apart. An exception is its own sentence ("If the source is in the cloud, …"), never a clause in the middle of an action.
  - Present several values, options or ordered activities the same way everywhere: values with `{val:}`, options with `{opt:}`, ordered work as numbered actions, parallel items as `repeat` items.
  - Say a thing once. The objective, the lead, the notes and the outcome do not repeat each other.
  - Name another task's step by its title ("the step Create the custom roles of CDGC-T06"), never by its number: numbers change when steps move or split, and the check warns about "T06, step 2".
  - The check warns about an action over 40 words and an action that chains two actions ("…, then …"). It is a heuristic for the author, never a proof of readability: the review still reads the text. Splitting an action shifts the anchors (`at`) of the notes after it and any "actions N to M" reference: move them with it, and prefer naming the control to counting actions.
  - Workshops and business preparation (taxonomy, glossary hierarchy, stakeholders, naming conventions, governance forums) keep their substance: the agenda is numbered actions, each with its purpose and its result; the decisions are `decision` blocks with their alternatives. They are never reduced to a click-by-click tutorial or cut for length.
- **PLAYBOOK-38** **"Your task is done when" is the learner's, not the scenario's.**
  - `done` items are transferable criteria that any organization can meet: role-based ("each assigned tester", "the accountable business owner"), plan-based ("every first-wave source", "the approved schedule") and outcome-based.
  - They never name the scenario's people, its organization, or its example values (a host, a schedule, a table, a group name), unless the value is a product constant (an option label, a predefined role) or the sentence marks it as an example ("for example nightly").
  - The scenario's names, values and results belong in the instructions, the `repeat` items and the worked example (deliverables).
  - The check refuses a `done` item that names a person or the organization of the scenario, and warns about scenario identifiers and times.
- **PLAYBOOK-39** **Conditional work never silently breaks a later task.**
  - Whether a task is in the plan is the plan's decision (PLAYBOOK-6). A learner's `applies` answer controls only applicable step-level work and the criteria tied to it.
  - Work that the approved plan needs is never an `applies` question. If a later task depends on it, it is required work, and the step says how to check that it already exists or how to create it.
  - When work is genuinely conditional (a fact of the learner's organization), every later step and criterion that uses its result is conditional too: its own `applies` question that refers back ("Did you create a restricted asset group in CDGC-T07, step 4?"), with criteria tied to it. Unconditional text stays true for Yes, No and no answer (PLAYBOOK-21).
  - The scenario's own answer is labelled as the scenario's choice and never presented as the learner's.
  - The check warns when unconditional text in a later task names something that only a conditional step creates. Authors and reviewers walk the Yes, No and unanswered paths of every `applies` step through the later tasks.
- **PLAYBOOK-40** **One worked-example outcome per fact, the same everywhere.**
  - Results that evolve across phases (an association between a term and a column, a lineage hop proved or open, a count of governed elements, a condition accepted, a data quality score, an adoption figure) are decided once in the scenario's `outcomes` ledger and used exactly by every task and deliverable.
  - A deliverable states the scenario's actual result. What would happen otherwise ("had it not resolved, …") belongs in troubleshooting, not in the result.
  - When a result changes in a later task (a condition closed, a hop proved), the later deliverable says what changed and why, and the ledger records it.
  - Track table association, column association and verified end-to-end lineage separately: one does not imply another.
- **PLAYBOOK-41** **The learner's implementation choices are the learner's** (owner direction, 2026-12-19).
  - The scenario's choices are worked examples, never requirements. Before writing a task, list the material implementation choices its work rests on: operating system, deployment model (cloud or on premises, hosted or customer-managed agent), authentication method (password, key pair, OAuth, service principal, single sign-on), source technology and version, existing configuration. A choice is material when it changes what the learner does, enters, verifies or troubleshoots.
  - A material choice that most organizations face with two or three supported answers becomes a **declared choice** on the earliest task in the plan whose work it changes, where the learner first makes it (the check warns when an earlier task depends on a choice declared later): `choices: [ { id, question, options: [ { id, label } ], example, why } ]` (contract section 3). `example` is the scenario's option. The learner picks an option once; every step of the playbook that depends on it follows the pick.
  - Lines that differ by option carry a path: a paragraph, an action or a verify line that starts with `?<choice>=<option>:` (several paths in a row combine, all must hold: `?runtime=new: ?agent-os=linux: …`; a guard anywhere but the start is an error, because it would show as text), and a note or prerequisite with `when: "<choice>=<option>"`. Shared lines carry none. Every option of a choice is fully executable on its own: its prerequisites, installation, configuration, verification and troubleshooting. Where one option needs no action, say so in one line on its path ("?os=windows: No permission change is needed on Windows."). The check warns when an option has no line in a step where another option has.
  - Titles, leads, objectives, prerequisites, checks and done items hold for every option (PLAYBOOK-21). Write "Prepare the agent server", not "Prepare the Linux server". The check warns when one of them names a single option of a declared choice.
  - A choice that is rare, or that the product does not support for the scope, is not a path: say in one sentence that the steps assume the common option, and where the other one is documented (`sources`). Do not build an encyclopedia: cover the alternatives that materially change execution and that the methodology's scope supports.
  - **The learner chooses in Before you start** (owner decision, 2026-12-19). Every task whose lines depend on a choice shows it in Before you start: the question, each option with one sentence on when it fits (`options[].text`) and `why`; a choice already made reads as one line with Change. Steps never carry a selector: a step that depends on a choice shows one read-only line ("Following your choice: Linux · Change"). Until the learner chooses, the steps show the example's option and say so; the page never picks for the learner silently.
  - **Independent environments.** A second environment that is usually the same as the first (the data integration agents beside the catalog agents) is a choice of its own with `inherits: "<first choice>"`: it follows the first choice until the learner chooses otherwise, and changing it never changes the first. Never ask the learner to switch a choice and switch it back.
  - **A choice that applies only on another one's option** has `when: "<choice>=<option>"` (the operating system matters only when you install). A whole step that belongs to one option only (installing, when the learner may reuse what exists) has `when` too: on the other options it reads "Not on your path" and its work is not required. The outcome and later tasks hold on every path (PLAYBOOK-21).
  - **Changing a choice after completing a task.** A completed task remembers the options it was completed with; when one changes, the page names the affected completed tasks and each asks whether it is still complete (Keep or Reopen). Progress stays until the learner decides.
  - **One choice, one decision, every task it touches.** The scenario plans each choice with the earliest task it affects (CREATION-10), including earlier preparation (the server request) and later phases (onboarding follows the sign-in method): every task whose work differs by option follows the same choice id. A second machine or group that may differ from the first (another agent group on its own servers) is a decision of its own: declare a separate choice with `inherits` on the task that configures it.
  - Per-item differences inside a repeated step (one connection uses a key pair, another a password) stay item guards (`?key:`, PLAYBOOK-18), with alternatives explained in a note, unless the learner must choose for their own organization.
- **PLAYBOOK-42** **Executable instructions: nothing left to reconstruct.** For every action a learner should be able to tell, from the page alone:
  - **where** to do it (the application and place, or the machine, shell and account), **what** exactly to do, **which values** to give and where each comes from, **what must already exist**, **how to verify** success, and **how to recover** from the likely failures (notes on that action).
  - **Commands are given whole.** A command, script line or configuration entry the learner types is a command action: `{ do, cmd, where, params }` (contract section 3). `cmd` is the complete, verified command, exactly as typed, with each value the learner replaces written as an UPPER_CASE placeholder (`INSTALL_TOKEN`) and explained in `params` (what it is, where it comes from, constraints). `where` names where it runs ("Linux shell, as infaagent", "Windows Command Prompt, as administrator"). Never describe a command in prose ("run X followed by your user name and the token"): the check warns about it, and about UPPER_CASE words in a command that are neither declared placeholders nor the scenario's values.
  - **Secrets stay placeholders.** Tokens, passwords, keys and certificates are always placeholders, with a note that they are private; never a value, even a fictional one.
  - **Commands are evidence-backed** (PLAYBOOK-4): the syntax, options and file names come from the cited documentation for the version the methodology covers. Where the documentation does not give the exact syntax, say what is known and record a `_gaps` entry; never invent a flag.
  - **Expected results.** A command whose output tells the learner it worked names that output in the verify text or the next action (`{see:}`).
- **PLAYBOOK-43** **The worked example stays an example.** Every text says, by its form, whether it is the learner's work or the scenario's illustration:
  - Instructions are written for the learner's organization and show the scenario's values as the example to follow or replace. A value the learner must replace with their own is introduced as such the first time ("the agent group, NGB_Agents_Prod in the example").
  - A scenario decision (a host name, an agent group, a schedule, an operating system, a naming pattern, a number of domains) never silently becomes a requirement in a prerequisite, a check, a done item or a later task. Where a later task depends on an earlier choice, it names the choice ("the agent group you created in {ref:CDGC-T08}"), not the scenario's value alone.
  - Reviewers check objectives, prerequisites, instructions, decisions, examples, verification criteria, outcomes and downstream dependencies for this distinction, together with PLAYBOOK-21, -36, -38 and -41.

## 7b. The learning experience (owner direction, 2026-12-19)
The rules below serve two readers at once: a first-time implementer who must understand before acting, and an experienced one who wants the practical work at once. They are content design principles: they use the existing components, never a section per question. The word counts are editorial targets that the check reports and the review judges: never cut accuracy, a warning or an executable detail to meet them. The principles of PLAYBOOK-44, -45 and -48 apply to the other experiences of the Builder (guides and demos) as writing guidance; their rendering here is the playbook's.
- **PLAYBOOK-44** **A task begins with understanding.** The task's header is its title and a one-sentence subtitle, the `objective` (at most two lines: about 160 characters; the check warns above). The `intro`, shown as the first explanation of the task ("About this task", collapsed, beside the task's other explanations; owner direction 2026-12-19, round 5), lets a learner understand in about fifteen seconds what the task is about, why they might need it, what they will achieve and whether it applies to them, before opening a step. Where relevant it says what the capability is, the problem it solves, how it builds on work already done, a short practical example (from the scenario where that helps; an analogy only for a genuinely unfamiliar idea), the result, and when the task or a procedure may be unnecessary. It never restates the title, claims only what this task can verify at this stage, and is proportionate: one or two sentences for a simple task, about 50 to 90 words for one that needs explanation, in short paragraphs.
  - The information hierarchy: task introduction, practical example, expected outcome, applicability; Before you start (what must exist, which choices to make); each step's objective (the lead); the actions; the notes beside the actions they affect; deeper explanations on request; and the outcome with its checks.
  - `objective` stays one complete sentence of the result (METHODOLOGY-6): the outcome and the next-task line show it on its own.
- **PLAYBOOK-45** **Progressive disclosure: the right information at the right moment.**
  - The task introduction explains the main concept once; a step's lead (15 to 35 words) says what this step achieves without repeating it; actions are direct, about 10 to 20 words each, one main action each; a note (20 to 50 words) sits beside the action it affects; background a learner may need goes into a **deeper explanation** (`more: [ { title, text } ]` on a step or a task), collapsed by default and titled by what the learner will learn ("How access policies combine", "Stakeholder roles versus user roles", "Choosing where to run the agent"), never "Learn more".
  - Never collapse a critical warning, a required prerequisite, what an immediate decision needs, the consequence of an irreversible action (say that a created object cannot be deleted before the action that creates it), a required command parameter or an essential limitation. Do not move long unedited paragraphs into an explanation: rewrite them.
  - Design and assessment steps are practical and outcome-oriented: the lead states the decision to make, a step table (`blocks: [ { type: "table", title, columns, rows } ]` or a list) shows the decisions with the example's answers, the actions are short, and alternatives with their consequences follow. A matrix that a deliverable already holds is shown once, not repeated. Scenario decisions stay apart from product behaviour.
  - Configuration steps go straight to the actions once the task introduction has explained the concepts.
- **PLAYBOOK-46** **Every step says what kind of work it is.** `activity` is the step's primary activity, chosen by the author for its intended outcome (never from its title, verbs or `kind`): `assess` (evaluate the situation, readiness or gaps), `design` (decide structures, models, responsibilities or approaches), `configure` (work in a product interface), `setup` (shown as Technical setup: infrastructure, operating system, command line, database, connectivity), `validate` (test or verify the result), `operate` (ongoing operations, monitoring and maintenance). For a mixed step choose the activity of its outcome. The page shows it, icon and label, in a column of its own in the step header (no counts: the header shows the activity only; Before you start shows no counts, the outcome only its status); it never changes progress, completion or dependencies, and Before you start and the outcome have none.
- **PLAYBOOK-47** **Every step says where it happens, when that helps.** `place` is where the learner works, as "Application > Page" ("{app:Administrator} > User Roles", "{app:Metadata Command Center} > Catalog Sources", "Agent server > Linux shell"), at most six words per part, one line per path where it differs (`?choice=option:`). Configuration and setup steps have one; a design or assessment step only where it helps (a workshop room is not a place). Only evidence-backed navigation: never an invented path.
- **PLAYBOOK-48** **References read as titles and lead there.** The learner never sees an internal identifier (CDGC-T16, CDGC-D01). Name another task, step or deliverable with `{ref:ID}`: it reads as the title and opens it (the step, the task, or the task's outcome for a deliverable), with a way back to the reading place. Prefer the precise step; write natural link text where the title does not fit the sentence (`{ref:CDGC-T16.s3|assign the connections}`). A reference to work outside the plan says so. Remove references that add nothing. Deliverable blocks name things in words. Technical identifiers that are part of the implementation (a table name, a role name) stay. The check reports unresolved references (error) and exposed identifiers (warning).
- **PLAYBOOK-49** **Services look like services.** An application or service the learner works in is `{app:}`; a service named inside another (selected from a Services list, assigned to a role, enabled on an agent group) is `{svc:}`: the same service look, while the place stays where the learner is. Never `{opt:}` for a service. Mark a service where the learner acts on it; repeated mentions in explanations stay plain text.
- **PLAYBOOK-50** **What's next.** The playbook ends with a few recommendations (`next`, at most six) on how to extend the implementation once the plan is done: expanding coverage, advanced capabilities of the product, complementary products or solutions (the methodology's separate implementations, METHODOLOGY-15), and opportunities the scope deferred. Each says what the opportunity is, why it may be valuable in this context and a sensible first step. They come from the methodology, the scenario, the approved scope, the gaps and what was implemented; never generic promotion, never a capability already implemented, no licence or availability claim without evidence, no link to a playbook that does not exist. What's next never counts towards progress, and it does not repeat the next-wave planning task.
- **PLAYBOOK-51** **Applicability: the outcome, not the example's infrastructure.** For each task, distinguish the scenario's planned scope, the learner's actual environment, the outcome the task must produce and the supported ways to produce it. Where learners commonly already have what a task builds (an agent group, a connection, a role), offer a declared choice between building it and reusing it, with the reuse path verifying everything the outcome and later tasks need (services, connectors, permissions, connectivity). Offer only evidence-supported alternatives; where the evidence does not settle whether an option is supported for the scope, give a verification step instead of the option. Do not build a decision engine or enumerate theoretical architectures.

## 8. Reviewing a generated playbook
- **PLAYBOOK-33** **Review as three readers, then correct once.** After the parts are merged and the playbook checks, three reviewers read the whole playbook in parallel and report findings, without editing:
  - **a beginner**, who tries to perform each task with only the page, on each implementation path (PLAYBOOK-41), and reports every action that needs guesswork (PLAYBOOK-42);
  - **a technical reviewer**, who checks each product claim and command against its sources and the Knowledge Base, and lists the implicit environment assumptions (operating system, deployment model, authentication, source technology, existing configuration) that should be declared choices;
  - **two editorial readers** (PLAYBOOK-44, owner direction 2026-12-19), whose questions every reviewer also asks:
    - *a first-time implementer*: can I understand the task before opening a step, why the capability exists, what I will achieve and whether it applies to me? Is each unfamiliar concept explained where I first need it? Can I perform every action without unstated knowledge, and verify the result?
    - *an experienced implementer*: can I find the practical steps at once, skip the explanations I know without missing a warning, see where each step happens, follow a reference and come back, and reuse what already exists instead of installing it again?
    They also check each step's activity and place, service markup, cross-references, what is collapsed and what must stay visible, each implementation path and the moves between paths (after completion, in a second environment, with new prerequisites), practice that differs from the learner's path, the boundaries with related products (METHODOLOGY-15) and What's next.
  - **a consistency and privacy reviewer**, who checks names and values across phases (with the check's consistency warnings), the evolving results against the `outcomes` ledger in every deliverable that states them (PLAYBOOK-40), the Yes, No and unanswered paths of every `applies` step through the later tasks (PLAYBOOK-21, PLAYBOOK-39), the completion criteria (PLAYBOOK-38), the environment ledger and, for customer-inspired playbooks, identifying combinations.

  All findings are collected before anything is fixed. The corrections go as one batch through the parts. Then follows one targeted recheck of what changed materially, never a second full review.
- **PLAYBOOK-34** **The review report separates what the learner needs from what the author must know:**
  - findings and corrections;
  - remaining gaps, divided into missing customer information (normal: the learner asks the organization) and missing product knowledge (an authoring limitation);
  - open methodology questions;
  - practice coverage.

  A remaining critical product gap blocks acceptance (PLAYBOOK-25).
- **PLAYBOOK-35** **Refinement keeps what learners rely on.**
  - Task and step ids stay stable. A step id is its position (`<task>.s<N>` is the N-th step) and a task has at most six steps, so new work goes at the end of a task, or into an existing step as further actions when the task already has six. Steps are never reordered.
  - Removing a step renumbers the steps after it. Prefer removing only the last step, or keep the step and rewrite it for the work that replaces it on the same subject. Either way the task's material fingerprint changes and a learner who completed it is asked to review it (contract section 4).
  - In a `repeat` step every action without a guard repeats for each item. One-off actions (create a test domain, a final clean-up) need a guard, or belong in a step of their own.
  - A change to what the learner configures (values, places, items, prerequisites) is **material**: a learner who completed the task is asked to review it (contract section 4). Wording is **editorial** and changes nothing for the learner.
  - When a material change is invisible in the markup (a value said in words), the author adds `_material` to the task.
