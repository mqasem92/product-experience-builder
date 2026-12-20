---
name: refine-demo
description: Refine an existing Presales Demo in plain words, or go back to an earlier version. Use when the user asks to change a demo's story, selection, narration, titles, highlights or content ("make the stc demo shorter", "improve chapter 2", "fix the explanation of step 12", "go back to the previous version of the DEWA demo").
---

# Refine a demo (or a Guide Reference) (Product Experience Builder)

Conversation: `factory/standards/shared/COMMUNICATION.md` defines how to talk to the user (tone, format, questions, progress, delivery, problems); this skill says what to accomplish and ask. A refinement reports what changed for the reader and how to go back (COMMUNICATION-11).

Paths below such as `inbox/`, `library/`, `experiences/` and `archive/` are inside the workspace folder (`workspace/` by default; docs/contracts/workspace.md).

**Guide Reference** ("make step 5 simpler", "rename the group", "the instruction for X is wrong"):
`node factory/factory.js guide refine <id> --request "<the user's words>" [--steps first..last | a,b]` (name the steps the request
touches: request.md then carries their current content, warnings and evidence command) → one `factory-author` subagent (Opus):
"Follow factory/standards/guides/GUIDING.md, section Refinement. Start with library/<product>/references/guides/<id>/_internal/refine/request.md. Edit only the
files in library/<product>/references/guides/<id>/_internal/refine/work/." →
`guide refine <id> --apply` (iterate with `--apply --check`, which validates and shows warnings without promoting; validates a temporary copy; only then archives the previous revision in `_internal/history/` and promotes;
a failure changes nothing, fix the work files and apply again; `--discard` drops it). Then refresh the library metadata
(`factory.js library meta`, below) and apply the improvement workflow (docs/project/LESSONS-LEARNED.md) to the user's feedback.

**Experience demo** (`experiences/<context>/<product>/demos/<demo>/`: story, selection, highlights or personalized content; REFINING-11):
1. `node factory/factory.js demo outputs "<words>"` finds it. Then `demo output refine <dir> --request "<the user's words>"`.
2. One `factory-author` subagent (Opus): "Follow factory/standards/demos/REFINING.md (REFINING-12). Start with `<dir>/_internal/refine/request.md`; edit only
   the files in `<dir>/_internal/refine/work/`; iterate `factory.js demo output refine <dir> --apply --check`. Read only the pack screen files
   (`_internal/customer/pack/screens/S<n>.md`) of the steps the request touches, and locate texts with `factory.js customer find <dir> "<words>" --shown`."
3. `demo output refine <dir> --apply` (a failure changes nothing; `--discard` drops it). Tell the user what changed and to reload `demo.html`.
   `demo output review <dir>` pictures only what differs from the approved reference. A Standard demo keeps every step: shortening it is a change of mode (ask).
- Earlier versions: `demo output history <dir>` · `demo output rollback <dir> --to rNNN`. Set aside and back: `demo output archive <dir>` ·
  `demo output restore <archived dir>` (archive only when the user asks).

**Reference Demo, or an experience demo with saved step edits** (chosen steps):

1. `node factory/factory.js inbox`. This first installs any Studio edits the user exported (inbox or ~/Downloads).
   Then `node factory/factory.js status` and find the demo. A unique part of its folder name is enough, e.g. `stc`.
   Only when the user edited in the Studio (built on explicit request, `factory.js studio <demo>`) and did not save: say in one
   sentence that edits kept in the browser are not visible here (**Save**, or **Export edits**, then ask again).
2. Brief, with the scope from the request:
   `node factory/factory.js refine <demo> [--missing | --steps 3,4 | --chapter 2] [--targets] [--request "<user's words>"]`
   - `--missing` (default): new steps without text.
   - `--targets`: only when the user explicitly asks for different highlights or beacons.
3. Follow `factory/standards/demos/REFINING.md`. Read the brief and write `refinement.json` where the brief says. Product
   knowledge where the request benefits: factory/standards/shared/PRODUCT-DOCS.md (PRODUCT-DOCS-7).
4. `node factory/factory.js refine <demo> --apply`. This validates, saves a new edits revision (the previous one stays
   in `edits/history/`) and rebuilds. On rejection, fix and re-apply.
5. Tell the user what changed (steps and titles) and to reload `demo.html`. Library metadata of the reference is now stale
   until refreshed: `factory.js library meta` lists it; one `factory-author` subagent (Opus) rewrites its `_internal/library.json` (see demo-library skill).

Only what was asked changes. Manual edits elsewhere are preserved, and the apply step enforces this.

Efficiency (W1): validate by the scope of the change (docs/architecture/SOLUTION-GUIDE.md 6.2): content iterations use the build's `--check` only; `factory.js check` (browser) only after a runtime, template or player change and at acceptance. Builds and `--check` runs are incremental (unchanged screens, evidence and validations are reused) and `factory.js check` reuses a passing result for an unchanged built page (`--force` walks it again). Subagent usage is recorded automatically (SubagentStop hook); use `metrics note` only where the hook is unavailable. Brief authoring subagents with `factory.js evidence <id> --visits a-b` and, for guide refinements, `--steps` (docs/architecture/SOLUTION-GUIDE.md 6.3).
