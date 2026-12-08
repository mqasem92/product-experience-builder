---
name: interactive-guide
description: Plan a standalone interactive guide from existing Guide References (one or several tasks, generic or for a customer). Use when the user asks for an interactive guide, tutorial or training covering tasks or a learning objective, e.g. "Create an interactive guide for Riyadh Municipality covering how to create a Business Domain, a Business Term and a Data Governance Policy". Not for new Guide References from recordings (demo-library / guide new) or customer demos (customer-demo).
---

# Interactive guide (composition C1: request, selection, coverage)

The interactive-guide path is independent of customer demos. Follow `factory/guides/COMPOSITION.md` exactly. The plan is
docs/GUIDE-COMPOSITION-PLAN.md.

1. **Read the request.** It needs the tasks or a learning objective. A customer and other instructions are optional.
   Don't ask about audience, experience level or duration, or anything the user already said. Ask only if neither tasks
   nor an objective are given.
2. **See what exists.** Run `node factory/factory.js guide compose list` (once). Map each requested task to a Guide Reference
   by meaning: `covered`, `partial` (say what differs) or `missing` (say so plainly; a catalog task without a guide is
   only a candidate). Choose the order and offer prerequisites (COMPOSITION.md 3).
3. **Write the plan** to `outputs/guides/general/<guide>/_internal/compose/request.json` (generic) or
   `outputs/guides/<customer-slug>/<guide>/_internal/compose/request.json` (customer), with `approval: null`.
4. **Check it.** Run `node factory/factory.js guide compose check <folder>`, then fix every error.
5. **Ask once** (`AskUserQuestion`) with the printed plan: yours first (Recommended), plus a real alternative if one exists.
   One unchanged reference needs no plan. Give its `references/guides/<id>/guide.html` instead.
6. **After the answer,** write `approval` with the revisions `check` printed. Then run
   `node factory/factory.js guide compose pack <folder>`. It verifies and pins each reference and writes `pack.md`. A
   refused reference (sources not reproducible) is reported to the user. Never re-pin a reference or work around a refusal.
7. **Report** the approved plan:
   - the coverage of each requested task, and the order;
   - the prerequisites included and left out;
   - the missing coverage.

   Then say that building the guide (C2) and contextualizing it (C3) are not available yet.

Never change Guide References, recordings or demos. Never write `approval` without the user's answer.
