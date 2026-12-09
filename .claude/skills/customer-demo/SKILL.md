---
name: customer-demo
description: Generate a personalized customer demo from the reference library. Use when the user asks for a demo for a customer/prospect/meeting (e.g. "create a demo for Etisalat, executive audience, 20 minutes").
---

# Customer demo

The shared intake `factory/intel/INTENT.md` applies first: read what the request already says, never redirect a demo
request to another deliverable silently, never ask again for anything given, and propose separate deliverables when
the capabilities do not form one story. `node factory/factory.js library "<key words>" --demos` ranks Demo References.
The demo discovery itself is unchanged (audience, objectives, customer context, duration: CUSTOMER-DEMO.md 1).

Follow `factory/customer/CUSTOMER-DEMO.md` exactly. It covers discovery questions (only missing inputs), public
research, reference selection, the request, authoring and the report. Use these commands; they are the same tools:

- Library: `node factory/factory.js customer library --brief` (shortlist), then `--only <id>,<id>` (full entries of the candidates)
- Pack: `node factory/factory.js customer pack outputs/demos/<customer>/<demo>`
  (after writing `_internal/customer/request.json`)
- Build: `node factory/factory.js customer build outputs/demos/<customer>/<demo>`
  (after writing customer-story.json and content-map.json). While fixing the story, use
  `node factory/factory.js customer build outputs/demos/<customer>/<demo> --check` first (under a second, nothing written).
- Check the built demo: `node factory/factory.js check outputs/demos/<customer>/<demo>` (technical only, read-only).

**Reference approval is mandatory (CUSTOMER-DEMO.md 3):** compare the suitable references concisely, recommend one
(or a composition with its 3a plan), and ask once with AskUserQuestion. Ask even when only one reference fits or the
user named one. Record the answer in request.json `selection` (references and edits revisions); `pack` refuses
without it. One reference is the normal case.
Never combine references on your own.

Product knowledge: combine the local documentation (`informatica-docs` MCP tools, preferred for official product
facts), web research and your reasoning per `factory/intel/PRODUCT-DOCS.md`. Use it for capability explanations, technical
depth, industry use cases, composition bridges and "does IDMC support…" questions. Recorded screens stay the source of
truth for what the demo shows.

Customer research is reused from `customers/<slug>/customer.json`. Choose a short demo folder name that
describes the story, e.g. `executive-trusted-data`. At the end, give the paths of `demo.html` and `studio.html` and
the summary required by CUSTOMER-DEMO.md. Later changes go through the refine-demo skill, not a new generation.

Efficiency (W1): validate by the scope of the change (docs/SOLUTION-GUIDE.md 8a): content iterations use the build's `--check` only; `factory.js check` (browser) only after a runtime, template or player change and at acceptance. Builds and `--check` runs are incremental (unchanged screens, evidence and validations are reused) and `factory.js check` reuses a passing result for an unchanged built page (`--force` walks it again). Subagent usage is recorded automatically (SubagentStop hook); use `metrics note` only where the hook is unavailable. Brief authoring subagents with `factory.js evidence <id> --visits a-b` and, for guide refinements, `--steps` (docs/SOLUTION-GUIDE.md 8b).
