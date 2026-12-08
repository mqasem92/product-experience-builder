---
name: interactive-guide
description: Plan a standalone interactive guide from existing Guide References (one or several tasks, generic or for a customer). Use when the user asks for an interactive guide, tutorial or training covering tasks or a learning objective, e.g. "Create an interactive guide for Riyadh Municipality covering how to create a Business Domain, a Business Term and a Data Governance Policy". Not for new Guide References from recordings (demo-library / guide new) or customer demos (customer-demo).
---

# Interactive guide (composition C1–C3: plan, coverage, composed build, business context)

The interactive-guide path is independent of customer demos. Follow `factory/guides/COMPOSITION.md` exactly. The plan is
docs/GUIDE-COMPOSITION-PLAN.md.

1. **Read the request.** It needs the tasks or a learning objective. A customer and other instructions are optional.
   Don't ask about audience, experience level or duration, or anything the user already said. Ask only if neither tasks
   nor an objective are given.
2. **See what exists.** Run `node factory/factory.js guide compose list` (once). Map each requested task to a Guide Reference
   by meaning: `covered`, `partial` (say what differs) or `missing` (say so plainly; a catalog task without a guide is
   only a candidate). Plan the whole learning journey (COMPOSITION.md 2–3):
   - include the foundational references that `list` names (catalog relations, entry tasks) by default;
   - leave one out only with a reason: `covered`, `unnecessary` or `excluded` (the user said so);
   - judge "mentioned" prerequisites by meaning;
   - order foundational tasks first.

   Names and text follow `factory/intel/WRITING.md`.
3. **Write the plan** to `outputs/guides/general/<guide>/_internal/compose/request.json` (generic) or
   `outputs/guides/<customer-slug>/<guide>/_internal/compose/request.json` (customer), with `approval: null`.
4. **Check it.** Run `node factory/factory.js guide compose check <folder>`, then fix every error.
5. **Ask once** (`AskUserQuestion`) with the printed plan: yours first (Recommended), plus a real alternative if one exists.
   One unchanged reference needs no plan. Give its `references/guides/<id>/guide.html` instead.
6. **After the answer,** write `approval` with the revisions `check` printed. Then run
   `node factory/factory.js guide compose pack <folder>`. It verifies and pins each reference and writes `pack.md`. A
   refused reference (sources not reproducible) is reported to the user. Never re-pin a reference or work around a refusal.
7. **Write the connecting text and the business context** (COMPOSITION.md 6 and 7). One `factory-author` subagent (Opus) writes
   both in one run:
   - `_internal/context/context.json` from `_internal/context/context-pack.md`. It is required for a customer guide
     and for tasks from several recording worlds. A generic guide whose tasks share one coherent recording world needs
     none (no AI work).
   - For a customer: reuse `customers/<slug>/customer.json` (shared with demos). Research and write it only when it is
     missing, older than about 90 days, missing facts, or the user asks for a refresh.
   - The subagent also writes
   `_internal/compose/composition.json` from `pack.md` (schema 2): the guide, task and chapter titles in Title Case, concise and freely rephrased where clearer (`factory/intel/WRITING.md` "Intelligent rephrasing"; the build lists restated titles: include them in the report),
   the introduction, one transition per later task, and the completion. It iterates `node factory/factory.js guide compose build <folder> --check` until that passes.
8. **Build** with `node factory/factory.js guide compose build <folder>`. It writes `<folder>/guide.html`.
9. **Report:**
   - the guide path;
   - the coverage of each requested task, and the order;
   - the prerequisites included and left out;
   - the missing coverage.

   - with a context: the scenario, the main assets and the limits from `_internal/context/report.md`.

   For a context-only change later, edit `context.json`, iterate `--check --fast` (context level, about a second),
   then run the full `--check` once. Evidence, signals and every screen the change cannot reach are reused.
   Do not change Factory code while authoring subagents run: it invalidates their incremental checks (cold runs).
   Brief context authors to iterate `--check --fast` and finish with one full `--check`.

Never change Guide References, recordings or demos. Never write `approval` without the user's answer.

Efficiency (W1): validate by the scope of the change (docs/SOLUTION-GUIDE.md 8a): content iterations use the build's `--check` only; `factory.js check` (browser) only after a runtime, template or player change and at acceptance. Builds and `--check` runs are incremental (unchanged screens, evidence and validations are reused) and `factory.js check` reuses a passing result for an unchanged built page (`--force` walks it again). Subagent usage is recorded automatically (SubagentStop hook); use `metrics note` only where the hook is unavailable. Brief authoring subagents with `factory.js evidence <id> --visits a-b` and, for guide refinements, `--steps` (docs/SOLUTION-GUIDE.md 8b).
