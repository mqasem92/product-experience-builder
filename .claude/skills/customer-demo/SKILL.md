---
name: customer-demo
description: Generate a Presales Demo from the reference library for a customer, an industry, a business use case or a product capability (no customer is required). Use when the user asks for a demo (e.g. "create a demo for Etisalat, executive audience, 20 minutes", "a demo for retail banks", "a demo about trusted lineage", "a demo of what the catalog can do").
---

# Presales Demo (customer, industry, use case or product)

Paths below such as `inbox/`, `library/`, `experiences/` and `archive/` are inside the workspace folder (`workspace/` by default; docs/contracts/workspace.md).

Product Experience Builder: a Presales Demo is an independent, personalized derivative of a Reference Demo. The shared intake `factory/standards/shared/INTENT.md` applies first: read what the request already says (INTENT-1), never redirect a demo
request to another deliverable silently (INTENT-3), never ask again for anything given (INTENT-2), and propose
separate deliverables when the capabilities do not form one story (INTENT-16). `node factory/factory.js library "<key words>" --demos` ranks Demo References.
**A customer is never required (CUSTOMER-DEMO-51, 52):** for an industry, a use case or a product, set `experience` in `request.json`, put the
demo in `experiences/<context>/demos/<demo>/`, and ask nothing about a customer, website or meeting.

Follow `factory/standards/demos/CUSTOMER-DEMO.md` exactly. It covers discovery (only missing, meaningful inputs), public
research, the mode (Standard, Executive, Business, Technical), the demo brief, the request, authoring and the report. Use these commands; they are the same tools:

- Library: `node factory/factory.js customer library --brief` (shortlist), then `--only <id>,<id>` (full entries of the candidates)
- Pack: `node factory/factory.js customer pack experiences/<context>/demos/<demo>`
  (after writing `_internal/customer/request.json`)
- Build: `node factory/factory.js customer build experiences/<context>/demos/<demo>`
  (after writing customer-story.json and content-map.json). While fixing the story, use
  `node factory/factory.js customer build experiences/<context>/demos/<demo> --check` first (under a second, nothing written).
- Review once: `node factory/factory.js demo output review experiences/<context>/demos/<demo>`, then one fresh `factory-author` subagent (Opus) as reviewer with
  CUSTOMER-DEMO-70, the review's `steps.md` and pictures, and `request.json`. One correction round, one recheck.
- Check the built demo: `node factory/factory.js check experiences/<context>/demos/<demo>` (technical only, read-only).

**One demo brief, approved once (CUSTOMER-DEMO.md 3, CUSTOMER-DEMO-7, 11):** rate each need per reference (journey, glimpse, missing), recommend the mode and one reference
(or a composition, CUSTOMER-DEMO-16), and ask once with AskUserQuestion. Ask even when only one reference fits or the
user named one. Record the answer with `node factory/factory.js approve <output> --statement "<the user's words>"`
(the engine writes `selection` with the mode, the references and their edits revisions); `pack` refuses without it.
Standard writes only the opening, closing, bridges and content map (CUSTOMER-DEMO-66); the other modes start from a plan (CUSTOMER-DEMO-67).
Never combine references on your own (CUSTOMER-DEMO-17).

Product knowledge: follow `factory/standards/shared/PRODUCT-DOCS.md` (PRODUCT-DOCS-1, PRODUCT-DOCS-7). Use it for capability explanations, technical
depth, industry use cases, composition bridges and "does the product support…" questions. Recorded screens stay the source of
truth for what the demo shows (PRODUCT-DOCS-5).

Customer research is reused from `experiences/<slug>/profile/customer.json`; another context keeps `profile/context.json` (CUSTOMER-DEMO-53). Choose a short demo folder name that
describes the story, e.g. `executive-trusted-data`. At the end, give the path of `demo.html` and
the summary required by CUSTOMER-DEMO.md. Later changes go through the refine-demo skill, not a new generation. Never build or offer the Studio
unless the user asks to edit by hand (`factory.js studio <demo>`).

Efficiency (W1): validate by the scope of the change (docs/architecture/SOLUTION-GUIDE.md 8a): content iterations use the build's `--check` only; `factory.js check` (browser) only after a runtime, template or player change and at acceptance. Builds and `--check` runs are incremental (unchanged screens, evidence and validations are reused) and `factory.js check` reuses a passing result for an unchanged built page (`--force` walks it again). Subagent usage is recorded automatically (SubagentStop hook); use `metrics note` only where the hook is unavailable. Brief authoring subagents with `factory.js evidence <id> --visits a-b` and, for guide refinements, `--steps` (docs/architecture/SOLUTION-GUIDE.md 8b).
