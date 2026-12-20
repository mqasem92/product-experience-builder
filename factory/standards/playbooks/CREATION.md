# Implementation Playbook creation standard

Type: standard

How a playbook is created from a request in conversation:
- the context;
- the proposal and the plan, approved once;
- the shared scenario, parallel authoring and review;
- delivery, refinement and the lifecycle.

The skill `implementation-playbook` follows it. It talks to the user by COMMUNICATION.md. Authors follow PLAYBOOK.md. The files and commands are in docs/contracts/playbook.md.

## 1. One pipeline, three contexts
- **CREATION-1** **General, industry and customer playbooks share one workflow, one generation and one template.** Only the amount of context differs:
  - **General:** the AI proposes a fictional organization and its landscape from the methodology and the product, without questions.
  - **Industry:** the scenario follows the industry's processes, data, regulations and terminology. An industry profile (`experiences/<context>/profile/context.json`) is reused when one exists.
  - **Customer:** the customer's reusable profile (`experiences/<slug>/profile/customer.json`, CUSTOMER-DEMO.md 2) shapes a **fictional** organization inspired by it (CREATION-3). Research reuses the profile and adds only what it lacks.
- **CREATION-2** **Context comes from the conversation.** Users describe their project in their own words. There is no document intake (no RFP, statement of work or architecture upload) and no readiness questionnaire. Profiles and research are reused across demos, guides and playbooks. Nothing is duplicated.
- **CREATION-3** **Customer-inspired, never customer-represented** (D-P30, CUSTOMER-DEMO-88, PLAYBOOK-32).
  - The customer's name, aliases, slug, brands, programmes and figures never appear in what the learner receives:
    - the page and its title;
    - the practice guide, including its embedded copy;
    - the playbook's id, which is stored in the learner's browser;
    - file names.

    The build refuses them, and the scenario and the request's id are checked too.
  - Identifying combinations (a unique business model with its exact scale and region) are generalized: "a telecommunications infrastructure company in the Gulf with several thousand sites", not the customer's figures.
  - What research found is marked **sourced** (with its source); what the user said is marked **told**. Everything else is **assumed** or **synthetic**, and is never presented as the customer's fact. Its technology landscape is always assumed.
  - Customer-inspired outputs are never placed in a Reference Bundle or on the Hub (BUNDLE-GUIDE.md): they stay in the customer's context.

## 2. Discovery and the proposal
- **CREATION-4** **Read the request, then propose** (INTENT.md 1–3). Decide by default everything a default can decide. Ask only:
  - for a customer playbook: the customer, when it is not named;
  - what changes the plan and cannot be assumed. Most requests need no question.
- **CREATION-5** **Start knowledge preparation at once.** As soon as the methodology is known, run `playbook prepare <methodology>` in the background (cached: nothing is fetched twice). A customer's research runs at the same time (CUSTOMER-DEMO.md 2).
- **CREATION-6** **The proposal and the plan are one message** (COMMUNICATION.md). The approval question asks about exactly what this message shows. It contains:
  - the business scenario: organization (marked fictional), what it wants to achieve, and the people the learner meets;
  - the implementation objectives;
  - the proposed domains;
  - the technology landscape, with the hosting of each system and the role it plays (for example the integration layer that gives cross-system lineage, PLAYBOOK-31);
  - what is included and what is excluded;
  - the phases, as a table: tasks per phase, required and optional;
  - practice availability: which phases have practice simulations (written guidance is complete without them, PLAYBOOK-5);
  - material assumptions and limitations, including the methodology's status and the gaps known before generation;
  - for a customer context: what is sourced, told and assumed, and the statement that the customer is never named;
  - the deliverable: one offline HTML file by default, a folder on request, with its expected size;
  - the estimated generation time (section 7).
- **CREATION-7** **Scope decisions are the methodology's conditions.**
  - Decide each condition from the request and the scenario. A general playbook takes the full first-wave scope.
  - The default environment is one designated organization (PLAYBOOK-36). A condition that needs several environments holds only when the user asks for them or the approved scope requires them; never ask about environments.
  - Record the decisions in `request.json` (`playbook new`, then edit), and the user's words in `request`.
  - `playbook plan` must pass (PLAYBOOK-10) before the proposal is shown.

## 3. Approval
- **CREATION-8** **One approval, after the proposal.**
  - Ask once (COMMUNICATION-4): generating the playbook with this plan is the recommended choice; one alternative only when a real one exists.
  - The user may change anything in their own words. Apply the change, show what changed (COMMUNICATION.md COMMUNICATION-6), and ask again only when needed.
  - Record the answer with `approve <playbook> --statement "<the user's words>"`. The same statement approves the practice guide's plan, which is part of the same proposal: approve it with the same words.
- **CREATION-9** **After the approval, work autonomously** (COMMUNICATION-5). Interrupt only for a material scope change, a conflict that needs the user, or a blocker.

## 4. Generation
- **CREATION-10** **The shared scenario first, by one mind** (D-P31). Before any author starts, the main session writes `scenario.json` (contract section 7):
  - the organization, its people, its landscape and named records: systems, schemas and tables, domains, terms, classifications, policies, reports and workflows;
  - the **deliverable contracts**: the key values a deliverable fixes for later phases;
  - the scenario's decisions;
  - the **environment ledger**: every platform object the journey needs and the task that creates it. By default everything is in one designated organization (PLAYBOOK-36);
  - the **environment strategy**, only when the user asks for several environments or the approved scope requires them: what is built where, with every object a second environment needs in the ledger for that environment; every product task's `where` names it;
  - the **outcomes ledger** (`outcomes`): the worked example's results that later phases state again: associations (term to table, term to column), lineage hops (proved, linked, or an open condition with its owner), counts, accepted conditions, quality and adoption figures. One result per fact; a later change is a new entry that names what changed it (PLAYBOOK-40);
  - the **access model** (`access`), for a product with users, roles and stakeholders: groups and their user roles, the stakeholder roles with the user role behind each and every asset type a later task assigns, the policies with every rule a later task needs, and each stakeholder assignment. Authors never invent an assignment or a permission outside it;
  - the **implementation choices** (`choices`, PLAYBOOK-41): the material alternatives the learner's own organization decides (the agent's operating system, an authentication method, a deployment model), each with its question, options, the scenario's option (`example`) and the **earliest task it affects** (`task`), where `playbook pack` declares it. Only common, supported alternatives that change what the learner does; the others are one sentence in the task. Offer reuse of what learners commonly already have (an existing runtime, group or connection) when the evidence supports it (PLAYBOOK-51). An independent environment that is usually the same (other machines, another system) is its own choice with `inherits`, never a temporary switch of the first; a choice that exists only on another's option has `when`;
  - the connector-specific knowledge questions;
  - the **scope assessment** of the methodology (METHODOLOGY-15): the plan implements the core capability and the supporting work it needs; a separate product implementation is never folded in (it is a recommendation in What's next);
  - the `basis` of the scenario (sourced, told, assumed, synthetic).

  It is the only place where cross-phase values are decided. Its names follow BUSINESS-CONTENT.md naming. `playbook check` validates it.
- **CREATION-10a** **Review the scenario before anyone authors.** Seven authors copy what the scenario says, so one wrong sentence becomes seven corrections. Before `playbook pack`, the main session reads the scenario once against the knowledge brief and the methodology:
  - every policy, permission, connection and lineage claim is something the product documents (no rule the product lacks, such as a "deny" permission);
  - the environment follows PLAYBOOK-36;
  - every conditional decision has a downstream plan: which later tasks use its result, and how they read when the answer is No (PLAYBOOK-39);
  - the `outcomes` ledger states each evolving result once (PLAYBOOK-40);
  - every environment assumption the tasks will rest on (operating system, deployment, authentication, source technology, existing configuration, network) is either a declared choice or a deliberate one-sentence assumption (PLAYBOOK-41, -43);
  - the knowledge brief holds the documented procedure, with exact commands, for every option of every declared choice (PLAYBOOK-42); a missing one is a knowledge question before authoring, not a gap found by the author.

  Fix the scenario, then pack.
- **CREATION-11** **Pack, then author in parallel.**
  - `playbook pack` writes the playbook skeleton, one part per phase, the knowledge brief per task (cached) and one author brief per phase.
  - Start the phase authors at once: Opus, `factory-author`, one message. Each writes only its part and iterates `playbook check --part`.
  - **Concurrency is chosen, not fixed.** One author per phase is the default for a methodology of up to about 40 tasks. Join small, light phases into one author, and split a phase that holds most of the technical work. Respect the session's capacity and the measured performance and token cost (section 7).
  - The practice guide's business-context author (COMPOSITION.md 7) starts in the same message when the practice guide needs one.
  - No engine change while authors run.
- **CREATION-12** **Merge, check, review, correct once.**
  - `playbook merge`, then `playbook check`: fix errors through the parts.
  - Then the review (PLAYBOOK-33), with the browser check of the built page in the background. The review walks every implementation path on its own and every command as a learner would type it (PLAYBOOK-41, -42), and checks the scenario/learner distinction (PLAYBOOK-43). Then one correction batch through the parts, `merge --replace`, and the build.
  - The review reads each task twice (PLAYBOOK-33): as a first-time implementer (is the task introduced, is every new term explained, can I act from the page alone, is the warning before the action) and as an experienced implementer (can I skip the explanation and find the actions, is anything repeated, is the order natural). It checks the learning experience (PLAYBOOK-44 to -51): introductions, activity and place, background in titled explanations, tables in design steps, cross-references instead of ids, services marked as services.
  - The cross-phase reviewer writes What's next (`next`, PLAYBOOK-50): a few recommendations that extend the implementation beyond the plan, each with why it may be valuable for this organization and a sensible first step; from the methodology's out-of-scope items and the scenario, never invented capabilities.
  - A product finding about a methodology task (how the product behaves, not one example's values) is checked in every playbook of the same methodology before the correction batch, so a fix never reaches one playbook only.
  - The technical-accuracy reviewer verifies every limitation the check lists and every product gap against the current release: the source-specific guide and the release notes since the guide's edition (PRODUCT-DOCS-22, -23). A limitation without a positive source becomes an unverified point with a test; a gap a newer source answers is closed.
  - A remaining critical product gap blocks delivery (PLAYBOOK-25). Report it to the user with what was tried.
- **CREATION-13** **Practice is a guide collection** (PLAYBOOK-14).
  - The guides that teach the plan's product touchpoints, from the library (relevance decides, PLAYBOOK-13), form one practice guide in the same context, by guide composition (`"mode": "collection"`).
  - When the guides' sample organization differs from the scenario, the practice guide gets a business context that aligns its values with the worked example where its screens allow.
  - The playbook's request names it (`practice`).

## 5. Delivery
- **CREATION-14** **The delivery summary** follows COMMUNICATION.md COMMUNICATION-10. It gives:
  - the file to open;
  - the coverage: phases, tasks (required and optional), steps and practice guides;
  - the example organization and the methodology's status;
  - the remaining knowledge gaps that matter;
  - for a customer context, the confirmation that the customer is never named;
  - when useful, one or two example refinements (COMMUNICATION-15).

  A separate review report for the author (not the learner) lists findings, corrections, gaps, open methodology questions and practice coverage (PLAYBOOK-34).

## 6. Refinement and the lifecycle
- **CREATION-15** **Refine what changed, nothing else.**
  - Find the tasks a request touches: by meaning, and with `playbook uses <playbook> "<words>"` for a scenario value.
  - `playbook output refine <playbook> --request "<the user's words>" --task <id>…` writes one work file per task. Add `--scenario` when the scenario itself changes (replace a system, add a domain), and change `scenario.json` first.
  - Several tasks: one author per group of tasks, in parallel.
  - `--apply --check`, then `--apply`. A refinement that does not validate leaves the last validated playbook unchanged.
- **CREATION-16** **Material changes ask learners to review.**
  - The apply reports material and editorial changes per task (PLAYBOOK-35). A learner who completed a materially changed task sees that it changed and is asked to mark it again. Editorial changes and untouched tasks keep their progress.
  - Tell the user which tasks changed materially.
- **CREATION-17** **History and rollback.**
  - Every validated build records a revision.
  - `playbook output history`, `rollback --to rNNN` (restored and rebuilt with full validation), `archive` and `restore` manage the output. Nothing is ever overwritten without a revision.
- **CREATION-18** **Changing the plan is a new approval.** Adding or removing scope (a condition, a phase, a product) shows the changed plan and asks once (CREATION-8). Then the affected tasks are authored like a refinement.

## 7. Time and cost
- **CREATION-19** **Estimate honestly and measure.**
  - The proposal states the generation time after approval from the last measured runs (CURRENT-STATE.md, "Playbook generation"), scaled by the number of tasks in scope.
  - Every generation is measured (`factory.js metrics`: waiting time per stage, subagent tokens by role). The figures are reported when the user asks for them or during the
    maintainer's quality work, not in the ordinary delivery (COMMUNICATION-21). Do not claim savings that were not measured.
