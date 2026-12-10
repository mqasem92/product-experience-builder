<!-- devbar:optimized-tools:start -->
Added line:
## Preferred CLI tools
Added line:
- `rg` (ripgrep) instead of `grep` to search file contents  (already installed)
Added line:
  - Note: rg searches recursively by default, and `-r`/`--replace` is NOT grep's recursive flag — it sets replacement text. Never write `rg -rn`/`rg -r`; use `rg PATTERN` (add `-n` for line numbers).
Added line:
- `fd` instead of `find` to locate files  (already installed)
Added line:
  - Note: fd takes a regex/pattern directly (`fd PATTERN`), not find's `-name`/`-type` expression syntax.
Added line:
- `sd` instead of `sed` for find-and-replace  (already installed)
Added line:
  - Note: sd uses `sd FIND REPLACE` (regex by default), not sed's `s/find/replace/` command syntax.
Added line:
- `ast-grep` for structural (AST) code search and rewrites  (already installed)
Added line:
- `jq` to query and transform JSON  (already installed)
Added line:
- `bat` instead of `cat` to view files with syntax highlighting  (already installed)
Added line:
<!-- devbar:optimized-tools:end -->

# Project instructions — Product Experience Builder

Product Experience Builder (PEB) is the product's name; its engine is the Factory Engine (`factory/`, `node factory/factory.js …`). It produces Presales Demos and Interactive Product Guides, equally important, from captured recordings. Informatica is the first supported ecosystem, not the boundary.

Read docs/project/CURRENT-STATE.md first (checkpoint, commands, open decisions). Then read only what the task needs (routing below; document types in docs/project/DOCS.md). The user owns product decisions and visual acceptance. Start with assessment only; do not begin implementation before approval.

| Task | Read |
|---|---|
| Guide task discovery, Guide Reference authoring | factory/standards/guides/TASKS.md, GUIDING.md; factory/standards/shared/WRITING.md, SAMPLE-CONTENT.md, PRODUCT-DOCS.md |
| Guide composition, business context, guide output refinement | factory/standards/shared/INTENT.md; factory/standards/guides/COMPOSITION.md; factory/standards/shared/WRITING.md, BUSINESS-CONTENT.md, SAMPLE-CONTENT.md |
| Demo reference authoring | factory/standards/demos/AUTHORING.md, NARRATION.md, REVIEW.md; factory/standards/shared/PRODUCT-DOCS.md |
| Customer demo | factory/standards/shared/INTENT.md; factory/standards/demos/CUSTOMER-DEMO.md, PERSONALIZATION.md, NARRATION.md |
| Demo refinement | factory/standards/demos/REFINING.md, NARRATION.md |
| Engine code | docs/architecture/SOLUTION-GUIDE.md (the relevant section), docs/contracts/ (recording, workspace, identity, addressing, demo-experience, ecosystems), the active phase plan's checkpoint |
| Capture and import | docs/contracts/recording.md, docs/architecture/CAPTURE-SPECIFICATION.md |
| Workspace, installation, portability | docs/contracts/workspace.md, docs/user/INSTALL.md |
| Using the Factory (journeys, prompts, commands) | docs/user/USER-GUIDE.md, QUICK-START.md |
| Product intent and principles | docs/product/PRODUCT-VISION.md, PRINCIPLES.md, REQUIREMENTS.md, CAPABILITY-CATALOG.md; docs/project/ROADMAP.md |
| User feedback (improvement workflow) | docs/project/LESSONS-LEARNED.md (format in docs/project/DOCS.md); decisions only when asked: docs/project/DECISIONS.md |

Records (docs/project/DECISIONS.md, docs/project/LESSONS-LEARNED.md and the history folder) are read only when the task asks for them. No instruction points into them.

- New clean local implementation; no old rrweb code migration, no backend or cloud deployment unless separately agreed. No GitHub required.
- Capture-based, original DOM fidelity, offline deliverables. No screenshots masquerading as editable HTML, no recreated product UI, no live application operations.
- Reference = full faithful editable journey, audience-neutral, its captured business data never corrected or personalized (D-P13); customer = independently personalized editable derivative. One shared player and editor. Keep every interaction the journey depends on; incidental or redundant ones may be left out only when the plan declares them with a reason (AUTHORING-5). Never silently omit or accelerate actions.
- Technical references demonstrate behavior, not final visual style. Design a fresh UI/UX later and obtain explicit approval before implementation. No logo, visual rebranding or template redesign without that approval. The approved Presales Demo design is V5 (docs/contracts/demo-experience.md).
- Product-agnostic platform: engine code and standards name no vendor. Ecosystem specifics (products, official sources, Knowledge Engine) live in `knowledge/ecosystems.json` and `knowledge/products/<product>/concepts.json`; Informatica is the first registered ecosystem.
- Prefer a deterministic importer/build/validator for bulk data and use AI for meaning, story, contextual personalization and review. Do not put entire HAR bodies into the model context.
- Preserve originals, stable identifiers, user edits and independent deliverables. No hidden dependence on previous generated outputs. Keep the active workspace clean, do not delete source files without approval.
- Respect capture authorization, terms, private data and offline isolation; no live service calls, tracking, credentials or proprietary player code copied into our runtime. If an import requires permission not established, flag it and use an authorized alternative source.
- Use simple natural-language workflows and documented commands; keep instructions self-contained. Ask only genuinely missing essential discovery inputs. No repeated questions.
- Implement incrementally; report facts versus assumptions. After each implementation give a concise report: what/how, files, reusable behavior and usage, actual tests and results, limitations, pending items; update project docs/checkpoint. Do not claim visual acceptance from automated tests.
- Do not start the next milestone before the current one is accepted. Avoid speculative features, broad refactoring, and excessive scripts. Keep commands concise.
- **Documentation maintenance (permanent):** whenever a capability is added, the architecture changes, a workflow or command changes, or the way the Product Experience Builder is used changes (including the Knowledge Engine integration: a new engine or bundle version, package types, MCP tools, the update workflow, its setup or its limitations), review and update docs/architecture/SOLUTION-GUIDE.md (Solution Architecture & Capabilities) and docs/user/USER-GUIDE.md (User Guide & Prompt Playbook) as part of completing that work, together with docs/project/CURRENT-STATE.md and the affected skills. The user does not need to ask for it. Keep both guides aligned with the actual implementation: remove outdated instructions and examples, and never document unimplemented features as available (list them under Deferred / Not available yet).
- **Capture Assistant (optional, `factory/capture/navattic/assistant.js`, `factory.js capture`):** the only live Navattic access. Capture only demos the user is authorized to use, read-only. The user logs in in the normal window of `capture login`. Never ask for or store credentials, never log in in an automated window, and keep the OS-protected (Keychain or DPAPI) profile outside the project. Captures are validated and sanitized before `inbox/`, and nothing is overwritten. Keep it independent of the importer, Knowledge Engine, authoring and player. Changes to it fall under the documentation maintenance rule above.
- **Continuous Intelligence Improvement:** treat user feedback as input to the reusable layer (standards, checks, knowledge), not only to one output: classify the cause, fix a reusable cause once, generalize before adding rules, no scenario-specific rules, log it in docs/project/LESSONS-LEARNED.md. Guide and demo refinement never overwrite the last validated version.
- **Model selection:** use Opus for intelligence work: reasoning, interpretation, educational authoring, storytelling,
  personalization and semantic decisions (story, guide and catalog authoring, refinement, customer stories, task discovery).
  Use Sonnet for routine work: implementation, mechanical edits, builds, tests and documentation. Start intelligence-related
  subagents with the Opus model explicitly when it is available (Agent `model: "opus"`); routine subagents use Sonnet.
- **Product knowledge:** follow `factory/standards/shared/PRODUCT-DOCS.md` in the main session and in authoring subagents. The ecosystem's independent Knowledge Engine (registered in `knowledge/ecosystems.json`; today the Informatica engine in `knowledge/bases/informatica-kb/`, MCP server `informatica-docs`, optional) is the preferred source for official product knowledge. Web research stays fully available for product and customer intelligence. Combine sources and reasoning whenever it enriches the result, prefer authoritative and version-appropriate sources, and make no unsupported claims. Recorded evidence stays the source of truth for demonstrated screens, elements and interactions, and NARRATION.md applies unchanged. Retain findings in `product-docs.md`. Knowledge packages arrive in `workspace/inbox/knowledge/` and are installed only with `factory.js knowledge`. Never copy the index by hand, and never manage PDFs or indexing here.
- **Progress Communication (permanent, all Factory workflows):** keep the user informed with brief updates (1–3 short sentences). Before each major activity say what you are about to do and why. Report important findings, issues, decisions and completed activities as they happen, and give occasional status updates during long operations or subagent runs. Do not wait for the final report, do not narrate every command or expose detailed internal reasoning, and continue without waiting unless a decision or approval is genuinely required.
