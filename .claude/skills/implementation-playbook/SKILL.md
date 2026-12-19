---
name: implementation-playbook
description: Create, refine and manage Implementation Playbooks: offline, beginner-friendly implementation coaches generated from an implementation methodology, for a general, industry or customer-inspired context. Use when the user asks for an implementation playbook, implementation guide, rollout plan or "how to implement <product>" coaching, e.g. "Create an implementation playbook for Informatica CDGC", "an implementation playbook for a healthcare provider implementing Customer 360", "a CDGC implementation playbook inspired by <customer>", and for changes to an existing playbook ("expand the Oracle connection instructions", "replace Oracle with SQL Server", "add a cards domain", "make a folder version", "go back to the previous version"). Not for interactive guides (interactive-guide) or demos (customer-demo).
---

# Implementation Playbook (creation, refinement and lifecycle)

Paths such as `experiences/` are inside the workspace folder (`workspace/` by default; docs/contracts/workspace.md).

Follow:
- `factory/standards/playbooks/CREATION.md` for the workflow;
- `factory/standards/shared/COMMUNICATION.md` for every message to the user;
- `factory/standards/shared/INTENT.md` for the intake.

The authors follow `factory/standards/playbooks/PLAYBOOK.md`, and the files are in `docs/contracts/playbook.md`. Talk about the user's playbook, its scenario, phases and practice, never about agents, parts, JSON or checks (COMMUNICATION-1).

## 1. Discovery (🔍)
1. **Read the request** (INTENT.md 1–3, CREATION-4).
   - Product and methodology: `node factory/factory.js methodology list` shows the installed ones. If none fits the product, say so plainly; a methodology is maintainer work.
   - Context:
     - **general** when no industry or customer is named;
     - **industry** when one is named;
     - **customer** when a customer is named.

     A customer-inspired playbook is never customer-represented (CREATION-3): say so in the proposal.
   - Ask (`AskUserQuestion`, one call) only for what changes the plan and cannot be assumed. Most requests need no question.
2. **Start at once, in the background:**
   - `node factory/factory.js playbook prepare <methodology>` prepares the product knowledge, cached across playbooks;
   - for a customer, the research (CUSTOMER-DEMO.md 2), reusing `experiences/<slug>/profile/customer.json` and adding only what it lacks;
   - for an industry, `experiences/<context>/profile/context.json` when it exists.

   Tell the user in one line what you are looking at (COMMUNICATION-7).
3. **Create the plan:** `node factory/factory.js playbook new <context>/<name> --methodology <id> --type general|industry|customer`.
   - `<context>`: `general` or a kebab-case name for a general playbook; the industry's context; the customer's slug for a customer playbook (next to its profile).
   - `<name>`: a short kebab-case name that never names the customer, for example `cdgc-implementation`.

   In `_internal/playbook/request.json`:
   - decide every scope condition (CREATION-7; a general playbook takes the full first-wave scope). The default environment is one designated organization (PLAYBOOK-36): never ask about environments; plan separate organizations only when the user asks for them or the approved scope requires them;
   - write the user's words in `request`;
   - add `external_sources` only where PLAYBOOK-10 needs them.
4. **Plan the practice** (CREATION-13).
   - Run `node factory/factory.js library "<touchpoint words>" --guides` and `node factory/factory.js guide compose list`. Pick the Guide References that teach the plan's product touchpoints (relevance decides, PLAYBOOK-13).
   - Write one collection plan: `experiences/<context>/<product>/guides/<name>-practice/_internal/compose/request.json`, with `"mode": "collection"` and a `"title"` (COMPOSITION-76).
     - Customer context: `customer` is `{ name, slug }`, and the guide's own context hides the name (COMPOSITION-50).
   - Run `guide compose check <folder>`, then set `practice` in the playbook's request to `guide-output:<context>/<name>-practice`.
5. **Check the plan:** `node factory/factory.js playbook plan <playbook>`. It must pass before the proposal.

## 2. Proposal and approval (💡 📋 💬)
6. **One message** (CREATION-6). It covers:
   - 💡 the scenario, with the organization marked fictional;
   - the objectives, domains and technology landscape (a table: system · technology · hosting · role);
   - included and excluded;
   - 📋 a table of the phases (tasks, required and optional, practice);
   - the material assumptions and limitations, including the methodology's status;
   - for a customer: what is sourced, told and assumed, and "the customer is never named";
   - the deliverable and the estimated time (CREATION-19).

   The message comes before the question (COMMUNICATION-4).
7. **Ask once** (`AskUserQuestion`):
   - "Generate the playbook with this plan (Recommended)";
   - an alternative only when a real one exists.

   The user may answer in their own words. Apply changes, show what changed (COMMUNICATION-6), and ask again only when needed.
8. **Record** with `node factory/factory.js approve <playbook> --statement "<the user's words>"`, and the practice plan with the same statement (`approve <practice folder> …`). Never write `approval` by hand.

## 3. Generation (⏳), autonomous after the approval (CREATION-9)
9. **The shared scenario** (CREATION-10).
   - You write `<playbook>/_internal/playbook/scenario.json` yourself (contract section 7). It holds:
     - the title, a subtitle that states a draft methodology, the problem, the goal and the example label;
     - the organization, the people, the landscape and the records;
     - a contract for every deliverable a later phase uses;
     - the decisions;
     - the environment ledger: every platform object from the one designated organization and its users to connections, policies and services;
     - the outcomes ledger: the one current result of every fact that later phases report (a lineage hop traced or open, what is associated at table or column level, a sign-off and its conditions; PLAYBOOK-40);
     - the implementation choices (`choices`, PLAYBOOK-41): each material alternative the learner's organization decides (the agent's operating system, an authentication method, a deployment model) with its options (each with a `text`: when it fits), the scenario's option and the earliest task it affects; `playbook pack` declares it there. Offer reuse of what learners commonly have (an existing runtime) when the evidence supports it; an independent environment that is usually the same is its own choice with `inherits`, never a temporary switch (PLAYBOOK-41, -51);
     - the connector-specific knowledge questions per task, including the documented procedure and exact commands for every option of every choice (PLAYBOOK-42).
   - Iterate `node factory/factory.js playbook check <playbook>` until the scenario passes; the content still being empty is fine at this point.
   - **Review the scenario before anyone authors** (CREATION-10a): product claims checked against the documentation (access policies, privileges, endpoint objects, workflow starts), one organization (PLAYBOOK-36), every environment assumption either a declared choice or a deliberate one-sentence assumption (PLAYBOOK-41, -43), a downstream plan for every conditional decision (plan-essential work is never a learner question, PLAYBOOK-39), and the outcomes ledger. A fact fixed here is fixed once; after parallel authoring it must be fixed in every phase.
   - Then run `node factory/factory.js guide compose pack <practice folder>`.
10. **Pack:** `node factory/factory.js playbook pack <playbook>`. It writes the knowledge (cached) and one author brief per phase.
11. **Author in parallel, in one message** (CREATION-11). Start:
    - one `factory-author` subagent (`model: "opus"`) per phase, or per group of light phases. Each is briefed with:
      - its brief file `_internal/playbook/briefs/<phase>.md`;
      - "write only `_internal/playbook/parts/<phase>.json`";
      - "iterate `playbook check <playbook> --part <phase>`; report gaps and any scenario value you needed but did not find";
      - the description names the playbook ("Author Northgate phase P3"), so the usage telemetry can attribute the agent;
    - when the practice guide needs a business context (its guides' sample organization differs from the scenario), one more `factory-author`. It writes the practice guide's `context.json` from the scenario (COMPOSITION.md 7) and iterates `guide compose build <practice> --check`.

    While they run: tell the user what is being written (COMMUNICATION-7), and change no Factory code.
12. **Merge and check:**
    - `node factory/factory.js playbook merge <playbook>`, then `playbook check`; fix errors through the parts (`merge --replace`).
    - Build the practice guide (`guide compose build <practice>`), then `playbook build <playbook>`.
13. **Review once** (PLAYBOOK-33).
    - Three Opus reviewers in parallel, read-only: a beginner (who follows every implementation path and every command alone, PLAYBOOK-41, -42, and reads each task as a first-time and as an experienced implementer, PLAYBOOK-33, -44 to -51), technical accuracy (product claims and commands against the sources; undeclared environment assumptions), and consistency and privacy (with the worked example kept an example, PLAYBOOK-43). Give each the built page path, the merged `playbook.json`, `scenario.json` and the check's warnings.
    - Run `node factory/factory.js check <playbook>` (browser) in the background meanwhile.
    - Collect every finding, then send one correction batch: the same phase authors via SendMessage, or new authors per phase. Then `merge --replace`, `playbook build`, and a targeted recheck of material changes only.
    - One reviewer also writes What's next (`next`, PLAYBOOK-50) from the methodology's out-of-scope items and the scenario: what, why here, a first step.
    - A remaining critical product gap blocks delivery: say what was tried (PLAYBOOK-25).
14. **Deliver** (📦, COMMUNICATION-10, CREATION-14).
    - Give the user the file to open, the coverage, the example organization, the methodology's status, the gaps that matter and two to four example refinements.
    - Write the review report for the author beside the output's `_internal/` only when asked; otherwise report it in the conversation.
    - Then report the measured time and tokens: `node factory/factory.js metrics --since <today>`; per playbook with `--purpose "<playbook words>"`. Report active, idle and elapsed time separately; wait only for the processes of the current operation.

## 4. Existing playbooks (CREATION-15 to 18)
- **Find:** `playbook outputs ["<words>"]`; `playbook output show <playbook>`; `playbook output history <playbook>`.
- **Refine:**
  - Find the tasks the request touches. Use their meaning, and `playbook uses <playbook> "<scenario value>"` for a scenario value.
  - Run `playbook output refine <playbook> --request "<the user's words>" --task <id>… [--scenario]`. With `--scenario`, edit the work scenario first.
  - One `factory-author` per group of tasks (parallel when several) edits only the work files named in `_internal/refine/brief.md`. Iterate `--apply --check`, then `--apply`.
  - A scenario rename reaches every task that uses the old name: when `--apply --check` warns that a task outside the scope "still names" it, discard, and prepare again with that task in scope.
  - Report the material changes ("learners who completed the Oracle connection task will be asked to review it") and the editorial ones (COMMUNICATION-11).
- **Package:** `playbook build <playbook> --package folder` (a folder with `practice/practice.html`), or the default single file.
- **Plan change** (scope, phases, a new methodology version): show the changed plan, ask once, record the approval (CREATION-18); `playbook plan` shows an approval given for another plan as outdated, and pack refuses it. Then refine the affected tasks; `playbook merge` and `check --part` bring the methodology fields (a task's kind or condition) to the new plan, and the cast to the scenario's people, by themselves. Step ids are positions (at most six steps per task; PLAYBOOK-35): tell authors to add work at the end or as actions of an existing step, never to "retire" a middle id.
- **Roll back:** `playbook output rollback <playbook> --to rNNN`, which restores and rebuilds with full validation. **Archive or restore** (the user's request, confirmed once): `playbook output archive|restore`.

Never change the methodology, Guide References or customer profiles from this skill, apart from adding research to a customer profile. Never record an approval without the user's answer. A customer-inspired playbook never goes into a bundle or onto the Hub.

## Example conversation (general)
> **User:** Create an implementation playbook for Informatica CDGC.
>
> **Claude:** 🔍 **Getting started.** I'm reviewing the CDGC implementation methodology, the product documentation and the practice simulations in your library.
>
> 💡 **Proposed playbook: Data Governance and Catalog implementation for Northgate Bank (fictional)**
> … scenario, objectives, domains, landscape table, phases table, practice, assumptions, deliverable, about 45 minutes …
>
> *(AskUserQuestion: "Generate the playbook with this plan?" · Generate with this plan (Recommended) · Change something first)*
>
> **User:** Use SQL Server instead of Snowflake for the warehouse.
>
> **Claude:** 💬 **Updated:** the warehouse is now Microsoft SQL Server (on premises). This changes the connection and scanning instructions of phase 3 and the lineage path; everything else stays. *(asks again)*
>
> **Claude (after approval):** ⏳ The scenario is settled: people, systems, tables, domains and naming are fixed for every phase. I'm now writing the instructions, configuration examples and practice links for the seven phases.
>
> ⏳ All phases are written. I'm reviewing them as a beginner would, checking every product claim against the documentation, and checking that names stay consistent across phases.
>
> 📦 **Your implementation playbook is ready:** `experiences/general/informatica/playbooks/cdgc-implementation/playbook.html` (open it in any browser; it works offline) …
