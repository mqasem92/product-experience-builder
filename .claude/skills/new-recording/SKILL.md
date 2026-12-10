---
name: new-recording
description: Process new recordings in the inbox (inbox/demos/ into Reference Demos; inbox/guides/ into guide recordings), with optional supporting documents, or capture an authorized Navattic demo from its URL first (Capture Assistant). Use when the user says a new recording (.pxcap, HAR or ZIP) is in the inbox, gives a Navattic demo or flow URL to capture, asks to "process the inbox", "import this recording", "create a reference demo", to regenerate a reference from its recording, or to add supporting documents (demo script, guide, product docs) to a recording or reference.
---

# New recording → Guide recording or Reference Demo

Paths below such as `inbox/`, `library/`, `experiences/` and `archive/` are inside the workspace folder (`workspace/` by default; docs/contracts/workspace.md).

Product Experience Builder: recordings become Interactive Product Guide sources or Presales Demo references. All commands run from the project root. `factory.js` is `node factory/factory.js`.

**Purpose first (factory/standards/shared/INTENT.md 1a, INTENT-5, INTENT-6).** A recording becomes a guide recording (teaching tasks: Guide References)
or a demo recording (showing a capability: a Reference Demo). Use what the conversation says (the inbox subfolder, the
user's words); when nothing says it or the words fit both, ask once (`AskUserQuestion`), together with a missing capture authorization.
There is no default.

**From a Navattic URL (optional Capture Assistant).** When the user gives a Navattic editor URL of a flow
(`https://app.navattic.com/<workspace>/product-demos/<id>?flow_id=<flow>`) instead of a HAR:
- Authorization (INTENT-8). Then choose the id as in step 2.
- `node factory/factory.js capture "<url>" --id <id> --guide|--demo` captures, validates and places
  `inbox/guides/<id>.har` or `inbox/demos/<id>.har` (one of the two flags is required). With `--reference` (demos) it
  then also imports it and prepares the reference (steps 2 and 3): continue with step 4.
- "no Navattic session" or "session expired": run `node factory/factory.js capture login` in the background and ask the
  user to log in in that window, open the demo once and quit the browser (macOS: Cmd+Q; Windows: close all of its
  windows). Never ask for credentials, and never log in in an automated window. "The login browser is still open":
  ask the user to quit it the same way. The session profile is never copied between computers.
- A failed capture places nothing; report its message. Only a view or editor URL of a demo the user may use is
  captured. Report steps, screens, missing assets and the trial import line.

**Demo or guide recording.** The inbox subfolder gives the kind: `inbox/demos/` (a demo recording, which becomes a
Reference Demo) or `inbox/guides/` (a task-focused guide recording; import only, no reference. Then find its tasks:
`factory.js guide discover <id> --private-check --fix`, write the catalog by `factory/standards/guides/TASKS.md`, `guide discover <id> --apply`;
Guide References are created from a catalog task with `factory.js guide new --task "<words>"`).
**Automatic generation for a newly imported guide recording (not for existing ones):** after the catalog is applied run
`factory.js guide plan <id>` (writes catalog/plan.md). **Mandatory Task Discovery Review:** show the user the consolidated plan,
apply natural-language feedback (merge, split, add, redefine, skip) to catalog.json/decisions.json and `--apply` again, then
`guide plan <id> --confirm` only after the user confirms; `guide new` refuses before. After confirmation, with Opus subagents: complete the product
concepts the tasks need (`knowledge/products/<product>/concepts.json`, factory/standards/shared/PRODUCT-DOCS.md 5; the product comes
from the discovery's product hints, INTENT.md 1a), then write the business
world `library/worlds/<id>/world.json` (factory/standards/shared/SAMPLE-CONTENT.md; input `node factory/content/world.js --recording <id>`,
which prints the recording folder and the template world: put both in the subagent's task message;
iterate `world.js --recording <id> --check` until it passes; a second recording of the same tenant gets the first world as input).`guide new` refuses without a world. Continue without per-reference approvals. Record skips for tasks that are not meaningful (`guide decide <id> <task> --skip --note "…"`), judge every
"candidate" by factory/standards/guides/TASKS.md (`--keep-both` when it is a distinct goal, ask the user only when you cannot tell or when
something would be skipped or replaced). For every confirmed task: `guide new --task <taskId> [--id x]`, then one `factory-author` subagent (Opus)
per guide (factory/standards/guides/GUIDING.md; subagents may run in parallel), then `guide build <id>`. A guide that fails validation
is reported with its problems and is not in the library as validated. No batch confirmation. Finally write the library metadata
in one `factory-author` subagent (Opus) (demo-library skill: `library meta`, then `library meta --apply`); `guide build` prints when it is needed. Skipping or replacing
a task that may duplicate an existing guide is the user's decision (`guide decide … --by user`); the AI may only record `--keep-both` for it. A file outside the inbox needs `--demo` or `--guide` on import, and `capture` always needs one of
them: decide by INTENT-5 and INTENT-6, ask the user when it is unclear, never guess or default. Ids are unique across demos and guides.

**Start in a fresh session.** A generation runs best in a new conversation: everything said before is sent again with each message. When a Reference Demo is requested late in
a long conversation, recommend once to start it in a new one (nothing is lost: the state is in the workspace and docs/project/CURRENT-STATE.md), then follow the user's choice.

1. `node factory/factory.js inbox`. It lists the recordings that are waiting. Studio edits found in the inbox or
   in ~/Downloads are installed automatically; report that in one line.
   **Supporting documents are optional.** They sit in a `context/` folder next to the recording file (a `.pxcap` in a folder of its own, or the HARs) and move with the recording;
   the inbox line says when a recording has them. A folder with documents only belongs to an existing recording:
   `node factory/factory.js context <recording-id> "<folder>"`, then continue with step 3 to enrich its reference.
2. For each recording, choose a short kebab-case id that describes the journey (e.g. `cdgc-lineage-review`),
   not the file name. Ask only if the purpose is genuinely unclear. Then:
   `node factory/factory.js import "<file>" --id <id>` (add `--demo` or `--guide` only for a file outside the inbox)
   This creates `library/recordings/demos/<id>/` (or `library/recordings/guides/<id>/`; a guide recording stops here). The original moves to `library/recordings/<kind>/<id>/original/` only after the import is verified, stored as a verified lossless `.har.gz`. A `.har.gz` can be imported directly.
   A `.pxcap` (Product Experience Capture) is imported the same way; report its marks and warnings too (files that could not be captured, content inside frames).
   Report the step and capture counts and any unresolved-asset warning. Raw HAR content never goes into the conversation.
3. `node factory/factory.js reference <id>`. This first replaces who recorded and where (signed-in person, e-mail address, organization, internal hostnames; visible and
   hidden) in a copy of the screens; mention its `Privacy:` line in the final report, do not ask (INTENT-21). The map is the recording's `_internal/private-map.json`;
   correct it only when it is wrong (`keep` lists texts to show). It then extracts the screen evidence, writes the authoring brief (`<intel>/brief.md`: journey, screen
   states, accurate targets, product concepts, and pictures of every screen with the ids marked; not with `--blind`) and, when documents exist, extracts their text
   (`<intel>/context/context.md`). The recorder's own titles and narration are left out (`--with-source` adds them, only when asked). Use `--blind` only when asked (no brief, no supporting context).
4. **AI authoring in a fresh context.** Start one `factory-author` subagent (Opus) (CLAUDE.md, model selection) with this prompt: "Follow
   factory/standards/demos/AUTHORING.md and factory/standards/demos/NARRATION.md exactly. Start with <intel>/brief.md and look at every screen picture it lists. Plan
   before writing. Write knowledge.json, story.json and library.json; iterate `node factory/factory.js reference <id> --check` until it passes." The author's marks, when the recording has any, are in the brief (AUTHORING-43): mention in the final report which were left out. When step 3 reported supporting context, add: "Also use the
   supporting context in <intel>/context/ as AUTHORING.md describes and write <intel>/context-notes.md." Always
   add: "For product knowledge, follow factory/standards/shared/PRODUCT-DOCS.md (the ecosystem's Knowledge Engine tools, e.g. informatica-docs, when available), and record what you used in <intel>/product-docs.md." `<intel>` is the
   folder printed in step 3. This keeps the reference independent of other demos. Subagents inherit the MCP tools.
5. `node factory/factory.js reference <id> --generate`. This validates and builds. On rejection, give the subagent the
   listed problems and repeat. If the reference already has Studio edits, the command refuses. Ask the user before
   using `--force`.
5b. **One independent review:** `node factory/factory.js reference <id> --review` (pictures of every step), then one fresh `factory-author` subagent (Opus):
   "Follow factory/standards/demos/REVIEW.md for <id>; write no files." Give its findings once, all together, to the authoring subagent (SendMessage keeps its context):
   "Fix every **must**. Apply a **should** only when it is simple, safe and cannot cause another correction; leave the rest and say so." Then `--generate`, `--review`
   (pictures again only what changed, and names those steps) and, at the same time in the background, `factory.js check <id>`, while the same reviewer rechecks the named
   steps (REVIEW-9). A remaining wording **must**: put the reviewer's exact sentence into story.json yourself, `--check`, `--generate`; no further look. A changed highlight,
   click or step gets one more look. If the page changed after the check, run `factory.js check <id>` again on the final page. Keep the pauses between these steps short: after five idle minutes
   an agent's whole context is paid for again. Comparing with an earlier version (REVIEW-10) only when the user asks.
   Report unresolved findings and name the `data_findings`. A Reference Demo keeps its captured data (AUTHORING-21): corrections belong to generated demos.
5a. **Library metadata:** the author writes it with the story (AUTHORING.md, `library.json`) and step 5 stamps it. If step 5 still reports it missing or stale, ask the
   same authoring subagent to write it again; never start another one for it.
6. Present `library/references/demos/<id>/demo.html`. Changes are refinements in plain words (refine-demo skill); the Studio is built only when the
   user explicitly asks for it. Summarise the title, steps, chapters
   and warnings, and in one line what the supporting context contributed (context-notes.md), if any. The reference now
   appears in the customer library.

**Enriching an existing reference with documents** (no new recording): add them with `factory.js context`, run step 3,
then either regenerate (steps 4 and 5; ask before `--force` when the reference has Studio edits) or, to keep the edits,
refine chosen steps with the refine-demo skill, which uses the same context.

Default decisions (INTENT-21): do not ask about sample data or captured errors; report them.

Recording permission, private data and offline rules from CLAUDE.md apply. Flag recordings whose capture
authorization is unclear before importing them.

Efficiency (W1): validate by the scope of the change (docs/architecture/SOLUTION-GUIDE.md 8a): content iterations use the build's `--check` only; `factory.js check` (browser) only after a runtime, template or player change and at acceptance. Builds and `--check` runs are incremental (unchanged screens, evidence and validations are reused) and `factory.js check` reuses a passing result for an unchanged built page (`--force` walks it again). Subagent usage is recorded automatically (SubagentStop hook); use `metrics note` only where the hook is unavailable. Brief authoring subagents with `factory.js evidence <id> --visits a-b` and, for guide refinements, `--steps` (docs/architecture/SOLUTION-GUIDE.md 8b).
