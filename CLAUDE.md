# Project instructions — Product Experience Builder

Product Experience Builder (PEB) is the product's name; its engine is the Factory Engine (`factory/`, `node factory/factory.js …`). It produces Presales Demos and Interactive Product Guides, equally
important, from captured recordings. Informatica is the first supported ecosystem, not the boundary.

## Which workflow is this?
Decide by what the user wants changed, read in context, not by keywords (INTENT-24); ask only when the answer changes what would be modified. A request that only uses the product is always the first one: "fix my guide" is about the guide, not the engine. A request unrelated to the Builder (another application or unrelated code, here or anywhere on the computer) is politely redirected and not carried out (INTENT-27).

| Workflow | Requests such as | How to work |
|---|---|---|
| **1. Using the product** (everybody) | "Create a demo / guide / implementation playbook", "refine it", "sync my inbox", "what can I make?", "is everything ready?", "check the installation", "Get started", "what's on the Hub / Marketplace?", "set up the Builder", "continue the setup", "update my Builder", "check for updates" | Use the matching skill at once and follow it; it says what to read and which approvals to ask for. Don't read docs/project/. Don't change the Builder itself: when finishing would need it (a defect, a missing capability), explain it, including that a local change may conflict with future GitHub updates, and let the user choose first, usually a problem report for the maintainer (INTENT-25, COMMUNICATION-17) |
| **2. Designing content** (recordings, references, bundles) | "Process the recording", "create a reference", "refine the reference", "create / publish a bundle", "install a Knowledge Package" | The matching skill, and the rows below. Read `workspace/NOTES.md` first if it exists (this workspace's own notes and open decisions). Never regenerate an approved reference without the user's go-ahead. Product concepts and services the workflows register are supported writes; any other change to the Builder follows INTENT-25 |
| **3. Developing the engine** (code, standards, documentation) | "Add …", "fix the engine", "change the standard", a milestone | Read docs/project/CURRENT-STATE.md first, then `workspace/NOTES.md` if it exists. Start with assessment only; do not begin implementation before approval. An approved plan authorizes its scope, without confirmations per file (INTENT-26). Commit or push only when the user asks |

The user owns product decisions and visual acceptance. Read only what the task needs (document types: docs/project/DOCS.md).

| Task | Read |
|---|---|
| Guide task discovery, Guide Reference authoring | factory/standards/guides/TASKS.md, GUIDING.md; factory/standards/shared/WRITING.md, SAMPLE-CONTENT.md, PRODUCT-DOCS.md |
| Guide composition, business context, guide output refinement | factory/standards/shared/INTENT.md; factory/standards/guides/COMPOSITION.md; factory/standards/shared/WRITING.md, BUSINESS-CONTENT.md, SAMPLE-CONTENT.md |
| Demo reference authoring | factory/standards/demos/AUTHORING.md, NARRATION.md, REVIEW.md; factory/standards/shared/PRODUCT-DOCS.md |
| Customer demo | factory/standards/shared/INTENT.md; factory/standards/demos/CUSTOMER-DEMO.md, PERSONALIZATION.md, NARRATION.md |
| Demo refinement | factory/standards/demos/REFINING.md, NARRATION.md |
| Engine code | docs/architecture/SOLUTION-GUIDE.md (the relevant section), docs/contracts/ (recording, workspace, identity, addressing, demo-experience, ecosystems), the active phase plan's checkpoint |
| Capture and import | docs/contracts/recording.md, docs/architecture/CAPTURE-SPECIFICATION.md |
| Workspace, installation, portability, updates | docs/contracts/workspace.md, docs/contracts/update.md, docs/user/INSTALL.md, docs/user/MAINTENANCE.md |
| Reference Bundles, the Hub | docs/user/BUNDLE-GUIDE.md, docs/contracts/bundle.md |
| Talking to the user in any product workflow; problems and problem reports | factory/standards/shared/COMMUNICATION.md; INTENT.md section 0 |
| Using the Factory (journeys, prompts, commands) | docs/user/USER-GUIDE.md, QUICK-START.md |
| Implementation Playbook creation, refinement and lifecycle | factory/standards/playbooks/CREATION.md, PLAYBOOK.md; factory/standards/shared/COMMUNICATION.md, INTENT.md; docs/contracts/playbook.md |
| Implementation methodologies (Implementation Playbook phase) | factory/standards/playbooks/METHODOLOGY.md, PLAYBOOK.md; docs/project/PLAYBOOK-PLAN.md |
| Product intent and principles | docs/product/PRODUCT-VISION.md, PRINCIPLES.md, REQUIREMENTS.md, CAPABILITY-CATALOG.md; docs/project/ROADMAP.md |
| User feedback (improvement workflow) | docs/project/LESSONS-LEARNED.md (format in docs/project/DOCS.md); decisions only when asked: docs/project/DECISIONS.md |

Records (docs/project/DECISIONS.md, docs/project/LESSONS-LEARNED.md and the history folder) are read only when the task asks for them. No instruction points into them.

## Always
- Capture-based, original DOM fidelity, offline deliverables. No screenshots masquerading as editable HTML, no recreated product UI, no live application operations.
- Preserve originals, stable identifiers, user edits and independent deliverables. No hidden dependence on previous generated outputs. Keep the active workspace clean, do not delete source files without approval.
- Respect capture authorization, terms, private data and offline isolation; no live service calls, tracking, credentials or proprietary player code copied into our runtime. If an import requires permission not established, flag it and use an authorized alternative source.
- Use simple natural-language workflows and documented commands; keep instructions self-contained. Ask only genuinely missing essential discovery inputs. No repeated questions.
- **Conversation (permanent, all workflows):** `factory/standards/shared/COMMUNICATION.md` is the single source of truth for how Claude talks to the user, in product use and development alike: tone, formatting, symbols, tables, questions and AskUserQuestion, progress updates, confirmations, problems and delivery. Read it before the first reply in a product workflow. Skills and standards say what to accomplish and ask, never how to say it; a change to the conversation is made in that file only.

## Designing content (and where a demo or guide is made from it)
- Reference = full faithful editable journey, audience-neutral, its captured business data never corrected or personalized (D-P13); customer = independently personalized editable derivative. One shared player and editor. Keep every interaction the journey depends on; incidental or redundant ones may be left out only when the plan declares them with a reason (AUTHORING-5). Never silently omit or accelerate actions.
- **Recordings come only from Product Experience Capture** (`.pxcap`, `factory/capture/pxcap/`): the only supported recording intake (D-P23). The Factory never contacts a live application and never asks for or stores credentials.
- **Model selection:** use Opus for intelligence work: reasoning, interpretation, educational authoring, storytelling,
  personalization and semantic decisions (story, guide and catalog authoring, refinement, customer stories, task discovery).
  Use Sonnet for routine work: implementation, mechanical edits, builds, tests and documentation. Start intelligence-related
  subagents with the Opus model explicitly when it is available (Agent `model: "opus"`); routine subagents use Sonnet.
- **Product knowledge:** follow `factory/standards/shared/PRODUCT-DOCS.md` in the main session and in authoring subagents. The Knowledge Bases of a product (prepared by an independent project; optional) are the preferred source for official product knowledge. Web research stays fully available for product and customer intelligence. Combine sources and reasoning whenever it enriches the result, prefer authoritative and version-appropriate sources, and make no unsupported claims. Recorded evidence stays the source of truth for demonstrated screens, elements and interactions, and NARRATION.md applies unchanged. Retain findings in `product-docs.md`. Knowledge packages arrive in `workspace/inbox/knowledge/` and are installed only with `factory.js knowledge`. For an item, search with `factory.js knowledge search "<words>" --for <item>`, never another product's Knowledge Base. A registered product (`knowledge/ecosystems.json`) whose Knowledge Base is not installed (any question about it, even a short one; a recording; a request): before answering or authoring, the on-demand Hub check of the marketplace skill (offer it once; accepted, wait for it). Never copy an index by hand, and never manage PDFs or indexing here.

## Developing the engine
- New clean local implementation; no old rrweb code migration, no backend or cloud deployment unless separately agreed. No GitHub required.
- Technical references demonstrate behavior, not final visual style. Design a fresh UI/UX later and obtain explicit approval before implementation. No logo, visual rebranding or template redesign without that approval. The approved Presales Demo design is V5 (docs/contracts/demo-experience.md).
- Product-agnostic platform: engine code and standards name no vendor. Ecosystem specifics (products, official sources, Knowledge Bases) live in `knowledge/ecosystems.json` and `knowledge/products/<product>/concepts.json`; Informatica is the first registered ecosystem.
- Prefer a deterministic importer/build/validator for bulk data and use AI for meaning, story, contextual personalization and review. Do not put entire recordings into the model context.
- Implement incrementally; report facts versus assumptions. After each implementation give a concise report: what/how, files, reusable behavior and usage, actual tests and results, limitations, pending items; update project docs/checkpoint. Do not claim visual acceptance from automated tests.
- Do not start the next milestone before the current one is accepted. Avoid speculative features, broad refactoring, and excessive scripts. Keep commands concise.
- **Documentation maintenance (permanent):** whenever a capability is added, the architecture changes, a workflow or command changes, or the way the Product Experience Builder is used changes (including the Knowledge Base integration: a new runtime version, package types, MCP tools, the update workflow, its setup or its limitations), review and update docs/architecture/SOLUTION-GUIDE.md (Solution Architecture & Capabilities) and docs/user/USER-GUIDE.md (User Guide & Prompt Playbook) as part of completing that work, together with docs/project/CURRENT-STATE.md and the affected skills. The user does not need to ask for it. Keep both guides aligned with the actual implementation: remove outdated instructions and examples, and never document unimplemented features as available (list them under Deferred / Not available yet).
- **Post-milestone cleanup is part of done (permanent):** a milestone is not closed until its disposable artifacts are gone (review copies, isolated workspaces, prototypes, scratch files, temporary workspace copies, external development folders, leftover browser or server processes) and its fully merged feature branch is deleted locally and remotely. Keep what has value in its existing home (docs/project/DOCS.md, "At each acceptance"). Prefer the session scratchpad or the item's `_internal/` over new folders under C:\dev. Browser automation (checks, screenshots, probes) uses Playwright through `factory/platform/browser.js`, never a hand-launched Chrome with `--remote-debugging-port`: in an elevated session Chrome relaunches itself and the launcher can no longer close it.
- **Continuous Intelligence Improvement:** treat user feedback as input to the reusable layer (standards, checks, knowledge), not only to one output: classify the cause, fix a reusable cause once, generalize before adding rules, no scenario-specific rules, log it in docs/project/LESSONS-LEARNED.md. Guide and demo refinement never overwrite the last validated version.
