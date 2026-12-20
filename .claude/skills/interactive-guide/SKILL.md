---
name: interactive-guide
description: Plan, refine and manage interactive guides from existing Guide References (one or several tasks, with or without a customer). Use when the user asks for an interactive guide, tutorial or training covering tasks or a learning objective, e.g. "Create an interactive guide for Riyadh Municipality covering how to create a Business Domain, a Business Term and a Data Governance Policy", and for changes to an existing guide output ("shorten the insight in step 4 of the Saudia guide", "add the data set task to it", "which guides use the policy reference?", "go back to the previous version"). Not for new Guide References from recordings (demo-library / guide new) or customer demos (customer-demo).
---

# Interactive guide (composition C1–C3 and the guide lifecycle GLC: plan, build, refine, manage)

Paths below such as `inbox/`, `library/`, `experiences/` and `archive/` are inside the workspace folder (`workspace/` by default; docs/contracts/workspace.md).

Product Experience Builder: Interactive Product Guides. The interactive-guide path is independent of customer demos. Follow `factory/standards/guides/COMPOSITION.md` exactly.

Conversation: `factory/standards/shared/COMMUNICATION.md` defines how to talk to the user (tone, format, questions, progress, delivery, problems); this skill says what to accomplish and ask.

**Installed first, the Hub on demand (skill marketplace).** A task that is `missing` or `partial` in the installed library, or a product without its
Knowledge Base here: run the marketplace skill's on-demand check before the plan, then continue where it stopped (INTENT-28). **A request that asks what is available
starts with discovery (INTENT-29; marketplace, "Discovery for a request")**: the chosen Guide References are the tasks of the plan.

1. **Read the request** by the shared intake `factory/standards/shared/INTENT.md`. It needs the tasks or a learning objective. A
   customer, a business area and other instructions are optional. Don't ask about audience, experience level or
   duration (COMPOSITION-3), or anything the user already said (INTENT-2). Ask (one call, COMMUNICATION-4) only for what is missing: the tasks or objective,
   and, when the request does not say it, whether the guide is **Generic** or **Customer-specific** (INTENT-13). A request about an existing guide output goes to "Existing guide outputs" below.
2. **See what exists.** Run `node factory/factory.js library "<key words>" --guides` (ranked candidates, plus recorded
   tasks without a Guide Reference) and `node factory/factory.js guide compose list` (once). Map each requested task to a Guide Reference
   by meaning: `covered`, `partial` (say what differs) or `missing` (say so plainly; a catalog task without a guide is
   only a candidate). Plan the whole learning journey (COMPOSITION-10 to COMPOSITION-15): include the foundational references that
   `list` names unless one is `covered`, `unnecessary` or `excluded` (with its reason), judge "mentioned" prerequisites
   by meaning, order foundational tasks first, and combine tasks of several products only when they form one journey;
   otherwise propose separate guides (`separate`; INTENT-15, INTENT-16).

   Names and text follow `factory/standards/shared/WRITING.md`.
3. **Write the plan** to `experiences/<customer-slug>/<product>/guides/<guide>/_internal/compose/request.json` (a customer guide goes into the customer's context) or
   `experiences/<context>/<product>/guides/<guide>/_internal/compose/request.json` (no customer: name a context for the use case, product overview or learning objective), with `approval: null`.
4. **Check it.** Run `node factory/factory.js guide compose check <folder>`, then fix every error.
5. **Ask once** (COMMUNICATION-4) with the printed plan: yours is the recommended choice, plus a real alternative if one exists.
   One unchanged reference needs no plan. Give its `library/<product>/references/guides/<id>/guide.html` instead.
6. **After the answer,** record it with `node factory/factory.js approve <folder> --statement "<the user's words>"`
   (the engine writes `approval` with the verified sequence and revisions). Then run
   `node factory/factory.js guide compose pack <folder>`. It verifies and pins each reference and writes `pack.md`. A
   refused reference (sources not reproducible) is reported to the user. Never re-pin a reference or work around a refusal.
7. **Write the connecting text and the business context** (COMPOSITION.md 6 and 7). One `factory-author` subagent (Opus) writes
   both in one run:
   - `_internal/context/context.json` from `_internal/context/context-pack.md`. It is required for a customer guide,
     for tasks from several recording worlds, and whenever tasks build on each other (COMPOSITION-34; the pack lists what must be
     joined under "Tasks that build on each other"). Otherwise a generic guide needs none (no AI work).
   - For a customer: reuse `experiences/<slug>/profile/customer.json` (shared with demos) and the customer world
     `experiences/<slug>/profile/world.json` (COMPOSITION-37 to COMPOSITION-42).
   - **Scenario continuity (COMPOSITION-53 to COMPOSITION-56):** the context starts with the entity plan and binds each
     task's displayed instances of a planned entity to it; where tasks stay independent, `limits` says so. The context
     pack lists what each task creates and selects and the collision hints.
   - The subagent also writes
   `_internal/compose/composition.json` from `pack.md` (schema 2): the guide, task and chapter titles in Title Case, concise and freely rephrased where clearer (COMPOSITION-22, WRITING-2, WRITING-5; the build lists restated titles: include them in the report),
   the introduction, one transition per later task, and the completion. It iterates `node factory/factory.js guide compose build <folder> --check` until that passes.
8. **Build** with `node factory/factory.js guide compose build <folder>`. It writes `<folder>/guide.html`.
9. **Report** as one delivery summary (COMMUNICATION-10):
   - the guide path (the file to open; it works offline and can be sent as it is);
   - the coverage of each requested task, and the order;
   - the prerequisites included and left out;
   - the missing coverage.

   - with a context: the scenario, the main assets and the limits from `_internal/context/report.md`.
   - when useful, the most likely next step (COMMUNICATION-15), for example a change in their words, a customer version of a generic guide, or a missing task that a recording could add.

   For a context-only change later, edit `context.json`, iterate `--check --fast` (context level, about a second),
   then run the full `--check` once. Evidence, signals and every screen the change cannot reach are reused.
   Do not change Factory code while authoring subagents run: it invalidates their incremental checks (cold runs).
   Brief context authors to iterate `--check --fast` and finish with one full `--check`.

## Existing guide outputs (COMPOSITION.md 8)
- A **collection** (`"mode": "collection"`, the guides a demo offers under "Explore How") has no `composition.json`: COMPOSITION.md 9. After a change to it, rebuild the demos that embed it.
- **Find and inspect:** `node factory/factory.js guide outputs ["<words>"]`, `guide output show <dir>` (plan, pinned vs
  current reference revisions, context, task edits, revisions), `guide output history <dir>`.
- **Refine content** (targets, highlights, cursor, narration, instructions, insights, examples, titles, chapters, business
  content, personalization): `guide output refine <dir> --request "<the user's words>" [--task <n|id>] [--steps a..b]`,
  then one `factory-author` subagent (Opus) edits only `_internal/refine/work/` by `request.md` and iterates
  `guide output refine <dir> --apply --check`; then `--apply` (validated build, new revision). A small, check-driven
  change can be made in the main session. On failure the last validated guide stays unchanged.
- **Update the plan** (add, remove or reorder tasks; accept a changed reference revision): edit `request.json`,
  `guide compose check` lists the changes since the approved plan: ask once (COMMUNICATION-4) and record the new approval; then
  `guide compose pack` (unchanged references keep their pins), update `composition.json` and the context for new tasks,
  `--check`, build. The context pack then shows the existing entity plan and details only the new or changed tasks:
  brief the author with the folder paths and ask it to bind only those tasks (existing text and values stay).
- **Whole-guide business changes** (e.g. "connect the tasks into one scenario"): `guide compose context <dir> --all`
  (every task in full) before `guide output refine`.
- **Re-base a task edit** onto a changed reference revision: after the plan update, `guide output refine <dir> --task <id>`
  (an edit whose only change is its new base revision is applied).
- **Roll back:** `guide output rollback <dir> --to rNNN` (restores and rebuilds with full validation).
- **Archive / restore** (the user's request, confirmed once): `guide output archive <dir>` moves the output to
  `workspace/archive/<date>/experiences/<context>/<product>/guides/<guide>/` (refused while a refinement is pending; never overwrites); `guide output restore
  <archived dir>` moves it back when its original place is free. Nothing is deleted; the customer world is unchanged.

Never change Guide References, recordings, demos or the shared customer worlds directly. Never record an approval without the user's answer, and never write `approval` by hand (`factory.js approve`).

Efficiency (W1): validate by the scope of the change (docs/architecture/SOLUTION-GUIDE.md 6.2): content iterations use the build's `--check` only; `factory.js check` (browser) only after a runtime, template or player change and at acceptance. Builds and `--check` runs are incremental (unchanged screens, evidence and validations are reused) and `factory.js check` reuses a passing result for an unchanged built page (`--force` walks it again). Subagent usage is recorded automatically (SubagentStop hook); use `metrics note` only where the hook is unavailable. Brief authoring subagents with `factory.js evidence <id> --visits a-b` and, for guide refinements, `--steps` (docs/architecture/SOLUTION-GUIDE.md 6.3).
