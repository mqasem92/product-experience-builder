---
name: customer-demo
description: Generate a Presales Demo from the reference library for a customer, an industry, a business use case or a product capability (no customer is required). Use when the user asks for a demo (e.g. "create a demo for Etisalat, executive audience, 20 minutes", "a demo for retail banks", "a demo about trusted lineage", "a demo of what the catalog can do").
---

# Presales Demo (customer, industry, use case or product)

Paths below such as `inbox/`, `library/`, `experiences/` and `archive/` are inside the workspace folder (`workspace/` by default; docs/contracts/workspace.md).

Product Experience Builder: a Presales Demo is an independent, personalized derivative of a Reference Demo. The shared intake `factory/standards/shared/INTENT.md` applies first: read what the request already says (INTENT-1), never redirect a demo
request to another deliverable silently (INTENT-3), never ask again for anything given (INTENT-2), and propose
separate deliverables when the capabilities do not form one story (INTENT-16). `node factory/factory.js library "<key words>" --demos` ranks Demo References.
**Discovery: `AskUserQuestion`, in this exact order (CUSTOMER-DEMO-1, 71, 75; read them first).** Skip what is already answered; add no option or question; never use a plain-text questionnaire.
1. *Who is this demo for?* Customer-specific · Industry-specific · Generic Demo. Then, if needed, the customer's name or the industry.
2. *What would you like to demonstrate?* Select from the Reference Library · Describe what I want to demonstrate. Only after "Reference Library": the references, as a multi-select. After "Describe": the objectives, products or capabilities. Never show or name references before this answer.
3. *What type of demo experience do you prefer?* Full Product Journey · Executive Overview · Business Demonstration · Technical Deep Dive
4. *How would you like to present the story?* Persona-led · Product-led · Use Case-led. After "Persona-led": their persona and scenario, or proposed in the brief.

Then, unless already answered: *Would you like to include related interactive guides in your demo?* Yes · No (CUSTOMER-DEMO-76), and one demo brief for approval, which names the guides you chose
and proposes the regulatory and business frame with its sources (keep, add or adapt; CUSTOMER-DEMO-83), never as an extra question. Never offer "AI recommended"; do not ask for the audience, the mode, the duration or the website.
**A customer is never required (CUSTOMER-DEMO-51, 52):** for an industry, a use case or a product, set `experience` in `request.json`, put the
demo in `experiences/<context>/<product>/demos/<demo>/`, and ask nothing about a customer, website or meeting.

Follow `factory/standards/demos/CUSTOMER-DEMO.md` exactly. It covers discovery (the questions above), public
research, the mode (Standard, Executive, Business, Technical), the demo brief, the request, authoring and the report. Use these commands; they are the same tools:

- Library: `node factory/factory.js customer library --brief` (shortlist), then `--only <id>,<id>` (full entries of the candidates)
- Pack: `node factory/factory.js customer pack experiences/<context>/<product>/demos/<demo>`
  (after writing `_internal/customer/request.json`, with the approved `frame`). Brief the author with the demo folder, the approved brief, the user's constraints and the files in
  `_internal/customer/`: `request.json`, `pack.md`, `pack/shared.md`, `pack/screens/S<n>.md` (plan first, then only the screens of kept steps, silent paths included; Standard reads all;
  CUSTOMER-DEMO-85) and `product-docs.md` when it exists. Texts are found with `node factory/factory.js customer find <demo> "<words>" [--shown]`.
  If `pack` stops because the reference's business world is not prepared, prepare it first (new-recording skill, step 5c; it serves every later
  demo of the reference) unless the user prefers to continue without it (`--without-world`, the old way, slower).
- **Authoring with the world (CUSTOMER-DEMO-86), side by side**: start the **world designer** and the **story author** at the same time (two `factory-author`
  subagents, Opus). World designer: "Follow CUSTOMER-DEMO-86 and PERSONALIZATION.md: write content-map.json for <demo> from pack/world.md, request.json and
  the brief: names, short values and the frame, by identity; iterate `customer build <demo> --check`." Story author: "Follow CUSTOMER-DEMO.md: write
  customer-story.json from pack.md and the screen files; use the names of content-map.json when it exists; do not write content-map.json." As soon as
  content-map.json has its names, start one **prose author** per `pack/prose/P<k>.md` (Opus): "Follow CUSTOMER-DEMO-86 and PERSONALIZATION-15: rewrite every
  long text of pack/prose/P<k>.md for <demo> with the names of content-map.json into content-map.d/P<k>.json; write nothing else." When all are done,
  `--check` (the completeness gate lists what is left: give it to the world designer once), then the full build.
- Build: `node factory/factory.js customer build experiences/<context>/<product>/demos/<demo>`
  (after writing customer-story.json and content-map.json). While fixing the story, use
  `node factory/factory.js customer build experiences/<context>/<product>/demos/<demo> --check` first (a few seconds; it also writes `check.md`: what the screens will show, the texts still in the source world,
  the configuration adapted). Then **one** full build per authoring or correction round.
  When the context already has a demo of this recording, `pack` has started content-map.json: extend it, do not rewrite it (CUSTOMER-DEMO-74).
- Review once: `node factory/factory.js demo output review experiences/<context>/<product>/demos/<demo>`, then one fresh `factory-author` subagent (Opus) as reviewer with
  CUSTOMER-DEMO-70, the review's `steps.md` and pictures, and `request.json`; at the same time `node factory/factory.js check experiences/<context>/<product>/demos/<demo>`
  (technical only, read-only), so its issues join the review's findings in **one** correction round. The reviewer also reads `check.md`'s "On shown screens: texts still in the source world"
  and "Configuration adapted" (contextual coherence). Local and content-map findings go to one fresh targeted corrector (`factory-author`, Opus) given only the findings, the affected
  `pack/screens/` files, `content-map.json`, `customer-story.json` and `request.json`, using `customer find`; never resume the author for them. Structural ones go to the author. Then one recheck by a fresh
  reviewer given only the changed steps, together with the review pictures of the corrected steps and `check` again (it walks only the changed steps; the final run is the acceptance check).
- While an author or reviewer works, change no Factory code: every engine change discards the cached screens.

**One demo brief, approved once (CUSTOMER-DEMO.md 3, CUSTOMER-DEMO-7, 11):** the storyline, the references (one, or a composition, CUSTOMER-DEMO-16), the coverage of each need (journey, glimpse, missing), the length and the limits; use the user's answers, and ask once for approval with `AskUserQuestion`. Ask even when only one reference fits or the
user named one. Record the answer with `node factory/factory.js approve <output> --statement "<the user's words>"`
(the engine writes `selection` with the mode, the references and their edits revisions); `pack` refuses without it.
Standard writes the opening, closing, bridges and content map, and adapts words or highlights where it helps (CUSTOMER-DEMO-66); the other modes start from a plan (CUSTOMER-DEMO-67).
Never combine references on your own (CUSTOMER-DEMO-17).

**Interactive guides ("Explore How", only after a Yes; CUSTOMER-DEMO-77 to 81):** once the demo is built, choose the guides step by step from what each screen shows, reuse a guide of this
context that already teaches the task, and put the others in one collection (COMPOSITION.md 9): `guide compose check` → `approve` (the same statement) → `guide compose pack` → one Opus
`factory-author` run for one `context.json` (a customer) → `guide compose build`. Then write `_internal/customer/guides.json` and run `customer build` again.

Product knowledge: follow `factory/standards/shared/PRODUCT-DOCS.md` (PRODUCT-DOCS-1, PRODUCT-DOCS-7). Use it for capability explanations, technical
depth, industry use cases, composition bridges and "does the product support…" questions. Recorded screens stay the source of
truth for what the demo shows (PRODUCT-DOCS-5).

Customer research is reused from `experiences/<slug>/profile/customer.json`; another context keeps `profile/context.json` (CUSTOMER-DEMO-53). Choose a short demo folder name that
describes the story, e.g. `executive-trusted-data`. At the end, give the path of `demo.html` and
the summary required by CUSTOMER-DEMO.md. Later changes go through the refine-demo skill, not a new generation. Never build or offer the Studio
unless the user asks to edit by hand (`factory.js studio <demo>`).

Efficiency (W1): validate by the scope of the change (docs/architecture/SOLUTION-GUIDE.md 6.2): content iterations use the build's `--check` only; `factory.js check` (browser) only after a runtime, template or player change and at acceptance. Builds and `--check` runs are incremental (unchanged screens, evidence and validations are reused) and `factory.js check` reuses a passing result for an unchanged built page (`--force` walks it again). Subagent usage is recorded automatically (SubagentStop hook); use `metrics note` only where the hook is unavailable. Brief authoring subagents with `factory.js evidence <id> --visits a-b` and, for guide refinements, `--steps` (docs/architecture/SOLUTION-GUIDE.md 6.3).
