---
name: demo-library
description: Find, list, rebuild and tidy demos. Use for "what demos do we have", "where is the stc demo", "rebuild the DEWA demo", "apply this look to …", "I saved/exported Studio edits", "clean up the workspace", "I put a knowledge update in the inbox/knowledge/ folder".
---

# Library and housekeeping (Product Experience Builder: demos, guides, recordings)

Paths below such as `inbox/`, `library/`, `experiences/` and `archive/` are inside the workspace folder (`workspace/` by default; docs/contracts/workspace.md).

| Request | Command |
|---|---|
| What do we have / where is X | `node factory/factory.js status`: demo and guide recordings, Reference Demos (`library/<product>/references/demos/`), Guide References (`library/<product>/references/guides/<id>/guide.html`), experience demos (`experiences/<context>/<product>/demos/<demo>/`), guides (`experiences/<context>/<product>/guides/<guide>/`), and the task catalogs of guide recordings (fresh or stale, and the guides made from each task). Answer with the name, its purpose and the path to `demo.html` (or `guide.html`). |
| What guides could we make / create a guide for X | `node factory/factory.js guide tasks "<the user's words>"`, then `guide new --task "<words>" --id <id>` (it lists the candidates and writes nothing when several tasks fit; never ask for ids). No catalog yet: `guide discover <recording> --private-check`, write the catalog by `factory/standards/guides/TASKS.md` (read only the outline, then `--steps a-b` for uncertain steps), `guide discover <recording> --apply`. Then `guide brief <id>` and the regeneration row below. |
| Rebuild a Guide Reference | `node factory/factory.js guide build <id>` (`--check` validates only) |
| Regenerate a Guide Reference's content | `node factory/factory.js guide brief <id>`, then one `factory-author` subagent (Opus): "Follow factory/standards/guides/GUIDING.md exactly. Guide Reference: library/<product>/references/guides/<id>. Start with its _internal/authoring/brief.md; iterate `factory.js guide build <id> --check` until it passes." Then `guide build <id>`; present `guide.html` and `_internal/report.md`. Keep the previous version in `archive/` first. |
| What is in the Reference Library / which reference covers X | `node factory/factory.js library [--brief] [--demos|--guides] [--product <product or service id>] ["<words>"]` (derived, validated Demo and Guide References; not the Task Catalog, which lists a recording's tasks: `guide tasks`) |
| Which reference covers a topic, in the user's own words (semantic) | Run `library --brief` (or `--json`) and judge by meaning: the entries carry summaries, canonical product names and `also_known_as` terms. Use the keyword form only for exact lookups. No search engine is involved |
| Library metadata missing or stale (after a refinement, rebuild or new reference) | `node factory/factory.js library meta` lists what is needed; one `factory-author` subagent (Opus) writes `<reference>/_internal/library.json` (the skeleton `library meta` prints: schema_name library-meta, summary, canonical products, capabilities, also_known_as) without `basis` and `revision` (added by `--apply`) and without touching any other file; then `library meta --apply` (validates and stamps; `--check` verifies). It is reused with no AI call while the reference's products, capabilities and scenario are unchanged. `library` hides superseded references (`--superseded` shows them; they stay in place) |
| What depends on a recording or reference | `node factory/factory.js library uses <logical id such as guide-reference:<id>, or a library/ path>` |
| What do we have for a product; a recording's products are wrong | `library --product <id>`; `node factory/factory.js recording classify <id> [--products "…"]` (shows or corrects them, after the user confirms; moves what belongs elsewhere) |
| Which references can be used for customers | `node factory/factory.js customer library` |
| Find, inspect, roll back, archive a Presales Demo | `node factory/factory.js demo outputs ["<words>"]` · `demo output show|history <dir>` · `demo output rollback <dir> --to rNNN` · `demo output archive <dir>` / `restore <archived dir>` (archive only when the user asks) |
| The Studio, only when the user explicitly asks to edit by hand | `node factory/factory.js studio <demo>` (never built or offered otherwise) |
| Studio edits saved or exported | `node factory/factory.js inbox` (installs the newest revision, keeps the previous one in history, rebuilds) |
| Rebuild a demo (after Save, or after a player update) | `node factory/factory.js rebuild <name>`, or `rebuild all` |
| Apply a look (appearance file) to a demo | `node factory/factory.js look <file> <demo>` |
| Clean up | `node factory/factory.js tidy`. Show the list, then run `tidy --apply` once the user agrees. It also shows the `.cache/` size; `tidy --clear-cache` removes that derived cache (safe). |
| Cache, recordings and archives (F1) | `node factory/factory.js cache` (size and budget per type; `--clear [type]` is always safe: derived data). `recording archive <id> [--demo]` packs a processed recording (verified by reconstruction) and removes its heavy files; its Guide References keep working; `recording restore <id>` before creating new references from it or rediscovering tasks. `tidy --compact` packs set-aside `archive/<date>/` folders (verified; `tidy --expand <folder>.packed` restores). Ask before archiving a recording or packing archives (it removes the originals after verification). |
| Knowledge update in `workspace/inbox/knowledge/` / product docs status | `node factory/factory.js knowledge` (installs every waiting `<id>-v<N>.kb.zip`, verified and atomic; a refused package stays in the inbox with the reason; without packages it shows what is installed). Back to the previous version: `factory.js knowledge rollback <id> [--to N]`. A new computer or a new PEB version: `factory.js setup` |
| Check built demos or guides | `node factory/factory.js check <name|guide id|folder> … [--jobs N]` (read-only technical check, one suite per target in parallel; validate by tier, docs/architecture/SOLUTION-GUIDE.md 8a; visual review stays with the user) |
| How long did validation or authoring take | `node factory/factory.js metrics [--since YYYY-MM-DD] [--last N]` (run telemetry; subagent usage is recorded automatically by the SubagentStop hook) |

- Rebuild never regenerates or uses AI. It re-applies the saved edits to the demo's own content.
- Nothing is deleted. Set-aside files go to `archive/<date>/`, and only the user empties it.
- Never edit or move `library/<product>/recordings/<kind>/*/original/`, `edits/` or `experiences/<customer>/profile/` by hand. The folder layout is defined once in `factory/platform/paths.js` (contract: docs/contracts/workspace.md).
- When a name matches several demos, the command lists them. Ask which one the user means (`AskUserQuestion`).
