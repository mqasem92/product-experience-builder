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

# Project instructions — INFA Demo Factory (new generation)

Read docs/CURRENT-STATE.md first (checkpoint, commands, open decisions). Then, as needed, README.md and docs/PRODUCT-VISION.md, PRINCIPLES.md, REQUIREMENTS.md, ARCHITECTURE.md, CAPTURE-SPECIFICATION.md, DEMO-STUDIO.md, AI-INTELLIGENCE.md, WORKFLOWS.md, LESSONS-LEARNED.md and ROADMAP.md. Those files define the product intent and current checkpoint. The user owns product decisions and visual acceptance. Start with assessment only; do not begin implementation before approval.

- New clean local implementation; no old rrweb code migration, no backend or cloud deployment unless separately agreed. No GitHub required.
- Capture-based, original DOM fidelity, offline deliverables. No screenshots masquerading as editable HTML, no recreated product UI, no live application operations.
- Reference = full faithful editable journey; customer = independently personalized editable derivative. One shared player and editor. Do not silently omit or accelerate reference actions.
- Technical references demonstrate behavior, not final visual style. Design a fresh UI/UX later and obtain explicit approval before implementation.
- Prefer a deterministic importer/build/validator for bulk data and use AI for meaning, story, contextual personalization and review. Do not put entire HAR bodies into the model context.
- Preserve originals, stable identifiers, user edits and independent deliverables. No hidden dependence on previous generated outputs. Keep the active workspace clean, do not delete source files without approval.
- Respect capture authorization, terms, private data and offline isolation; no live service calls, tracking, credentials or proprietary player code copied into our runtime. If an import requires permission not established, flag it and use an authorized alternative source.
- Use simple natural-language workflows and documented commands; keep instructions self-contained. Ask only genuinely missing essential discovery inputs. No repeated questions.
- Implement incrementally; report facts versus assumptions. After each implementation give a concise report: what/how, files, reusable behavior and usage, actual tests and results, limitations, pending items; update project docs/checkpoint. Do not claim visual acceptance from automated tests.
- Do not start the next milestone before the current one is accepted. Avoid speculative features, broad refactoring, and excessive scripts. Keep commands concise.
- **Documentation maintenance (permanent):** whenever a capability is added, the architecture changes, a workflow or command changes, or the way the Factory is used changes (including the Knowledge Engine integration: a new engine or bundle version, package types, MCP tools, the update workflow, its setup or its limitations), review and update docs/SOLUTION-GUIDE.md (Solution Architecture & Capabilities) and docs/USER-GUIDE.md (User Guide & Prompt Playbook) as part of completing that work, together with docs/CURRENT-STATE.md and the affected skills. The user does not need to ask for it. Keep both guides aligned with the actual implementation: remove outdated instructions and examples, and never document unimplemented features as available (list them under Deferred / Not available yet).
- **Capture Assistant (optional, `factory/capture-assistant/`, `factory.js capture`):** the only live Navattic access. Capture only demos the user is authorized to use, read-only. The user logs in in the normal window of `capture login`. Never ask for or store credentials, never log in in an automated window, and keep the Keychain-protected profile outside the project. Captures are validated and sanitized before `inbox/`, and nothing is overwritten. Keep it independent of the importer, Knowledge Engine, authoring and player. Changes to it fall under the documentation maintenance rule above.
- **Continuous Intelligence Improvement:** treat user feedback as input to the reusable layer (standards, checks, knowledge), not only to one output: classify the cause, fix a reusable cause once, generalize before adding rules, no scenario-specific rules, log it in docs/LESSONS-LEARNED.md. Guide and demo refinement never overwrite the last validated version.
- **Model selection:** use Opus for intelligence work: reasoning, interpretation, educational authoring, storytelling,
  personalization and semantic decisions (story, guide and catalog authoring, refinement, customer stories, task discovery).
  Use Sonnet for routine work: implementation, mechanical edits, builds, tests and documentation. Start intelligence-related
  subagents with the Opus model explicitly when it is available (Agent `model: "opus"`); routine subagents use Sonnet.
- **Product knowledge:** follow `factory/intel/PRODUCT-DOCS.md` in the main session and in authoring subagents. The independent Informatica Knowledge Engine (`tools/informatica-kb/`, MCP server `informatica-docs`, optional) is the preferred source for official product knowledge. Web research stays fully available for product and customer intelligence. Combine sources and reasoning whenever it enriches the result, prefer authoritative and version-appropriate sources, and make no unsupported claims. Recorded evidence stays the source of truth for demonstrated screens, elements and interactions, and NARRATION.md applies unchanged. Retain findings in `product-docs.md`. Knowledge packages arrive in `knowledge-updates/` and are installed only with `factory.js knowledge`. Never copy the index by hand, and never manage PDFs or indexing here.
- **Progress Communication (permanent, all Factory workflows):** keep the user informed with brief updates (1–3 short sentences). Before each major activity say what you are about to do and why. Report important findings, issues, decisions and completed activities as they happen, and give occasional status updates during long operations or subagent runs. Do not wait for the final report, do not narrate every command or expose detailed internal reasoning, and continue without waiting unless a decision or approval is genuinely required.
