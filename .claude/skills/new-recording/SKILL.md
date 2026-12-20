---
name: new-recording
description: Process new recordings in the inbox (inbox/demos/ into Reference Demos; inbox/guides/ into guide recordings), with optional supporting documents. Use when the user says a new recording (.pxcap) is in the inbox, asks to "process the inbox", "import this recording", "create a reference demo", to regenerate a reference from its recording, or to add supporting documents (demo script, guide, product docs) to a recording or reference.
---

# New recording → Guide recording or Reference Demo

Paths below such as `inbox/`, `library/`, `experiences/` and `archive/` are inside the workspace folder (`workspace/` by default; docs/contracts/workspace.md).

Product Experience Builder: recordings become Interactive Product Guide sources or Presales Demo references. All commands run from the project root. `factory.js` is `node factory/factory.js`.

Conversation: `factory/standards/shared/COMMUNICATION.md` defines how to talk to the user (tone, format, questions, progress, delivery, problems); this skill says what to accomplish and ask. What is made here is reusable **Reference** material, not yet a demo or guide for an audience (COMMUNICATION-14).

**Knowledge Base on demand (skill marketplace).** Once the recording's products are known (`recording classify`), a product without its Knowledge Base
here gets the marketplace skill's on-demand check before authors start; the import and the other preparation continue meanwhile (INTENT-28).

**Purpose first (factory/standards/shared/INTENT.md 1a, INTENT-5, INTENT-6).** A recording becomes a guide recording (teaching tasks: Guide References)
or a demo recording (showing a capability: a Reference Demo). Use what the conversation says (the inbox subfolder, the
user's words); when nothing says it or the words fit both, ask once (COMMUNICATION-4), together with a missing authorization.
There is no default.

**Demo or guide recording.** The inbox subfolder gives the kind: `inbox/demos/` (a demo recording, which becomes a
Reference Demo) or `inbox/guides/` (a task-focused guide recording; import only, no reference. Then find its tasks:
`factory.js guide discover <id> --private-check --fix` (it maps the recorder and the users in operational places and sets the privacy level, TASKS-6; ask the user only when it reports possible real people, then `recording privacy <id> trusted|extended --statement "<their words>"`; when the user has said the environment holds synthetic demo data, record `trusted` the same way), write the catalog by `factory/standards/guides/TASKS.md`, `guide discover <id> --apply`;
Guide References are created from a catalog task with `factory.js guide new --task "<words>"`).
**Automatic generation for a newly imported guide recording (not for existing ones):** after the catalog is applied run
`factory.js guide plan <id>` (writes catalog/plan.md). **Mandatory Task Discovery Review:** show the user the consolidated plan,
apply natural-language feedback (merge, split, add, redefine, skip) to catalog.json/decisions.json and `--apply` again, then
`guide plan <id> --confirm` only after the user confirms; `guide new` refuses before. After confirmation, with Opus subagents: complete the product
concepts the tasks need (`knowledge/products/<product>/concepts.json`, factory/standards/shared/PRODUCT-DOCS.md 5; the products are
the confirmed ones, `recording classify <id>`; an application without concepts needs none), then write the business
world `library/<product>/worlds/<id>/world.json` (factory/standards/shared/SAMPLE-CONTENT.md; input `node factory/content/world.js --recording <id>`,
which prints the recording folder and the template world: put both in the subagent's task message;
iterate `world.js --recording <id> --check` until it passes; a second recording of the same tenant gets the first world as input).`guide new` refuses without a world. Continue without per-reference approvals. Record skips for tasks that are not meaningful (`guide decide <id> <task> --skip --note "…"`), judge every
"candidate" by factory/standards/guides/TASKS.md (`--keep-both` when it is a distinct goal, ask the user only when you cannot tell or when
something would be skipped or replaced). For every confirmed task: `guide new --task <taskId> [--id x]`, then one `factory-author` subagent (Opus)
per guide (factory/standards/guides/GUIDING.md; subagents may run in parallel), then `guide build <id>`. A guide that fails validation
is reported with its problems and is not in the library as validated. No batch confirmation. Finally write the library metadata
in one `factory-author` subagent (Opus) (demo-library skill: `library meta`, then `library meta --apply`); `guide build` prints when it is needed.
Then one delivery summary (COMMUNICATION-10, COMMUNICATION-14): the Guide References now ready, each teaching one task (the files to open), anything not validated and why, and, when useful, that they can be combined into one Interactive Guide, generic or for a customer (skill interactive-guide). Skipping or replacing
a task that may duplicate an existing guide is the user's decision (`guide decide … --by user`); the AI may only record `--keep-both` for it. A file outside the inbox needs `--demo` or `--guide` on import: decide by INTENT-5 and INTENT-6, ask the user when it is unclear, never guess or default. Ids are unique across demos and guides.

**Start in a fresh session.** A generation runs best in a new conversation: everything said before is sent again with each message. When a Reference Demo is requested late in
a long conversation, recommend once to start it in a new one (nothing is lost: the state is in the workspace and docs/project/CURRENT-STATE.md), then follow the user's choice.

1. `node factory/factory.js inbox`. It lists the recordings that are waiting. Studio edits found in the inbox or
   in ~/Downloads are installed automatically; report that in one line.
   **Supporting documents are optional.** They sit in a `context/` folder next to the recording file (a `.pxcap` in a folder of its own) and move with the recording;
   the inbox line says when a recording has them. A folder with documents only belongs to an existing recording:
   `node factory/factory.js context <recording-id> "<folder>"`, then continue with step 3 to enrich its reference.
2. For each recording, choose a short kebab-case id that describes the journey (e.g. `cdgc-lineage-review`),
   not the file name. **Confirm the products** (INTENT-7, COMMUNICATION-4): `inbox` printed the products and services it detected and the `--products` value; show them as the
   recommended option, and add a missing purpose or authorization to the same call. An unknown application: ask what to call it (`--products "<id>=<Name>"`). A service of a known product that the registry does not list (the import refuses it by id alone): confirm its official name with the user, then `--products "<product>:<service>=<Name>"` registers it (INTENT-25: a supported write). Then:
   `node factory/factory.js import "<file>" --id <id> --products "<product>:<service>,…"` (add `--demo` or `--guide` only for a file outside the inbox)
   This creates `library/<product>/recordings/demos/<id>/` (or `library/<product>/recordings/guides/<id>/`; a guide recording stops here). The original moves to `library/<product>/recordings/<kind>/<id>/original/` only after the import is verified.
   Only `.pxcap` packages (Product Experience Capture) are imported; report the marks and warnings too (files that could not be captured, content inside frames).
   Report the step and capture counts and any warning about missing files. Raw recording content never goes into the conversation.
3. `node factory/factory.js reference <id>`. This first replaces who recorded and where (signed-in person, e-mail address, organization, internal hostnames; visible and
   hidden) in a copy of the screens; mention its `Privacy:` line in the final report, do not ask (INTENT-21). The map is the recording's `_internal/private-map.json`;
   correct it only when it is wrong (`keep` lists texts to show). It then extracts the screen evidence, writes the authoring brief (`<intel>/brief.md`: journey, screen
   states, accurate targets, product concepts, and pictures of every screen with the ids marked; not with `--blind`) and, when documents exist, extracts their text
   (`<intel>/context/context.md`). The recorder's own titles and narration are left out (`--with-source` adds them, only when asked). Use `--blind` only when asked (no brief, no supporting context).
4. **AI authoring in a fresh context.** Start one `factory-author` subagent (Opus) (CLAUDE.md, model selection) with this prompt: "Follow
   factory/standards/demos/AUTHORING.md and factory/standards/demos/NARRATION.md exactly. Start with <intel>/brief.md and look at every screen picture it lists. Plan
   before writing. Write knowledge.json, story.json and library.json; iterate `node factory/factory.js reference <id> --check` until it passes." The author's marks, when the recording has any, are in the brief (AUTHORING-43): report how each was used (highlighted, through its own area, in the words only, replaced, left out), from the end of the review's steps.md. When step 3 reported supporting context, add: "Also use the
   supporting context in <intel>/context/ as AUTHORING.md describes and write <intel>/context-notes.md." Always
   add: "For product knowledge, follow factory/standards/shared/PRODUCT-DOCS.md (official documentation: `factory.js knowledge search`, the line in the brief), and record what you used in <intel>/product-docs.md." `<intel>` is the
   folder printed in step 3. This keeps the reference independent of other demos. Subagents search the official documentation with that command, which keeps to the item's own products.
5. `node factory/factory.js reference <id> --generate`. This validates and builds. On rejection, give the subagent the
   listed problems and repeat. If the reference already has Studio edits, the command refuses. Ask the user before
   using `--force`.
5b. **One independent review, with the browser check beside it:** `node factory/factory.js reference <id> --review` (pictures of every step), then at the same time one fresh
   `factory-author` subagent (Opus): "Follow factory/standards/demos/REVIEW.md for <id>; write no files." and, in the background, `factory.js check <id>`. Give the review's
   findings and the check's issues once, all together, in **one** correction round: "Fix every **must** and every check issue. Apply a **should** only when it is simple,
   safe and cannot cause another correction; leave the rest and say so. Keep what the author marked on the screens you change (AUTHORING-43)."
   - **Local fixes** (wording, a highlight, a click, a few single steps; order, chapters, skipped visits and the story's arc stay): one fresh `factory-author` subagent
     (Opus), the correction author: "Follow factory/standards/demos/AUTHORING.md and NARRATION.md for steps <ids> of <id> only. Read the chapters they belong to in
     <intel>/story.json first, so the narration before and after them still reads on. Their visits: `factory.js evidence <id> --visits a-b`; their pictures: the review's
     steps.md (full detail: <intel>/brief-full.md, the full-size pictures it lists). Change only these steps (and knowledge.json `data_findings` where a finding asks);
     iterate `factory.js reference <id> --check`." It starts small instead of resuming the author's whole context.
   - **Structural or larger changes** (order, chapters, skipped visits, the arc, many steps): the original author (SendMessage keeps its context; it is cheaper while
     it finished less than five minutes ago).
   Then `--generate`, `--review` (pictures again only what changed, and names those steps) and, at the same time, `factory.js check <id>` (it walks only the changed
   steps and their neighbours; its result covers the whole demo) and the recheck (REVIEW-9): one fresh `factory-author` (Opus) reviewer with REVIEW.md, the findings it
   rechecks and only the named steps of steps.md and their pictures. A remaining wording **must**: put the reviewer's exact sentence into story.json yourself, `--check`,
   `--generate`; no further look. A changed highlight, click or step gets one more look (the same way, that step only). If the page changed after the check, run
   `factory.js check <id>` again on the final page: it is the acceptance check and must pass. Keep the pauses between these steps short. Comparing with an earlier
   version (REVIEW-10) only when the user asks.
   Report unresolved findings and name the `data_findings`. A Reference Demo keeps its captured data (AUTHORING-21): corrections belong to generated demos.
5c. **Business world, once (for customer demos; L-122):** at the same time as 5b (it reads the reference's screens, which corrections to the
   story do not change), unless `reference --generate` reports the world as prepared. `node factory/factory.js` is not needed: run
   `node factory/content/world.js --recording <id>` to see the size; above about 500 texts, split it: `--part 1/2` and `--part 2/2`. Start one
   `factory-author` subagent (Opus) per part: "Follow factory/standards/shared/SAMPLE-CONTENT.md, 'The business world of a demo recording', for <id>
   (part k of n: `node factory/content/world.js --recording <id> --part k/n`; write world.json, or world.part<k>.json for a part). Use the
   product concepts named there. Iterate `node factory/content/world.js --recording <id> --check` (a part: `--check --part k/n`)." When all parts
   pass, run `node factory/content/world.js --recording <id> --check` yourself (it merges them); it must pass. It changes nothing in the reference. When the reference is regenerated later, run the check again; author only what it reports.
5a. **Library metadata:** the author writes it with the story (AUTHORING.md, `library.json`) and step 5 stamps it. If step 5 still reports it missing or stale, ask the
   same authoring subagent to write it again; never start another one for it.
6. Present `library/<product>/references/demos/<id>/demo.html` as one delivery summary (COMMUNICATION-10): a **Reference Demo**, the complete faithful journey, reusable and not yet
   tailored to an audience (COMMUNICATION-14); its title, steps and chapters; the warnings that matter; in one line what the supporting context contributed (context-notes.md), if any.
   When useful, the most likely next step: a Presales Demo for a customer, an industry or a use case (skill customer-demo), or sharing it in a bundle. Changes are refinements in
   plain words (refine-demo skill); the Studio is built only when the user explicitly asks for it.

**Enriching an existing reference with documents** (no new recording): add them with `factory.js context`, run step 3,
then either regenerate (steps 4 and 5; ask before `--force` when the reference has Studio edits) or, to keep the edits,
refine chosen steps with the refine-demo skill, which uses the same context.

Default decisions (INTENT-21): do not ask about sample data or captured errors; report them.

Recording permission, private data and offline rules from CLAUDE.md apply. Flag recordings whose
authorization is unclear before importing them.

Efficiency (W1): validate by the scope of the change (docs/architecture/SOLUTION-GUIDE.md 6.2): content iterations use the build's `--check` only; `factory.js check` (browser) only after a runtime, template or player change and at acceptance. Builds and `--check` runs are incremental (unchanged screens, evidence and validations are reused) and `factory.js check` reuses a passing result for an unchanged built page (`--force` walks it again). Subagent usage is recorded automatically (SubagentStop hook); use `metrics note` only where the hook is unavailable. Brief authoring subagents with `factory.js evidence <id> --visits a-b` and, for guide refinements, `--steps` (docs/architecture/SOLUTION-GUIDE.md 6.3).
