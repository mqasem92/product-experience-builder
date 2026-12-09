# User Guide & Prompt Playbook

A living, practical guide to every supported workflow. You work by talking to Claude Code in this project folder. Claude
runs the Factory's commands for you. For how the solution works inside, see the
[Solution Architecture & Capabilities Guide](SOLUTION-GUIDE.md). For a two-minute overview, see
[QUICK-START.md](../QUICK-START.md).

Everything here is implemented today. Ideas that are not built are listed at the end, under "Not available yet".

**Contents**
1. [Record a journey and create a Reference Demo](#1-record-a-journey-and-create-a-reference-demo)
2. [Add supporting documents (optional context)](#2-add-supporting-documents-optional-context)
2a. [Product knowledge and the Knowledge Engine](#2a-product-knowledge-and-the-knowledge-engine)
3. [Edit a demo in the Studio](#3-edit-a-demo-in-the-studio)
4. [AI refinement after editing](#4-ai-refinement-after-editing)
5. [Presales planning: which reference fits?](#5-presales-planning-which-reference-fits)
6. [Create a personalized customer demo](#6-create-a-personalized-customer-demo)
7. [Combine references (composition, with your approval)](#7-combine-references-composition-with-your-approval)
8. [Validate a demo](#8-validate-a-demo)
9. [Manage demos: find, rebuild, look, tidy](#9-manage-demos-find-rebuild-look-tidy)
10. [Common editing scenarios](#10-common-editing-scenarios)
11. [Troubleshooting](#11-troubleshooting)
11a. [Interactive guides and Guide References](#11a-interactive-guides-and-guide-references)
12. [Command reference](#12-command-reference)

**Tips that apply to every workflow**
- **Names:** any unique part of a demo's folder name works, e.g. "stc", "persona-customer-360", "al-rajhi/end-to-end".
- **Analysis first:** add "planning only" or "don't generate anything yet" to get a proposal first.
- **Nothing is deleted.** Replaced edits go to `edits/history/`, and everything set aside goes to `archive/<date>/`.
- **Visual acceptance is yours.** Claude reports automated results as technical checks only.

**Workspace folders** (by lifecycle stage, each split into demos and guides; defined once in `factory/paths.js`)
```
inbox/demos/   inbox/guides/        waiting recordings (demo / guide); exported Studio files go in inbox/demos/
recordings/demos/   recordings/guides/   imported recordings, as recorded (original/ inside)
references/demos/<id>/              Reference Demos: the customer library
references/guides/<id>/guide.html   Guide References: validated interactive product guides, playable directly
outputs/demos/<customer>/<demo>/    customer demos
outputs/guides/                     customer-personalized guides (not available yet)
customers/<slug>/                   customer research, shared
```
Demo and guide recordings are different in purpose and content, and are kept apart. Ids are unique across both.

---

## 1. Record a journey and create a Reference Demo

| | |
|---|---|
| **When** | You have a new product journey to add to the library. |
| **Prepare** | A Navattic recording, exported as a HAR, a ZIP or a folder of HARs (view + edit exports). You must be authorized to use it. Check it for private data. For the most complete icons, record with the browser cache disabled. Export the edit HAR soon after the flow has loaded in the editor (see Troubleshooting). |
| **Do** | Put the file or folder in `inbox/demos/`, then ask Claude. (A guide recording goes in `inbox/guides/`: see section 11a.) |

**Prompts**
> "I added a new recording to the inbox."
> "Process the inbox and create the reference demo."
> "Import the recording in the inbox as `cdgc-lineage-review` and create its reference."
> "Create the reference blind, without using the recording's own titles and narration."

**What the Factory does**
1. Imports the recording into `recordings/demos/<id>/` and verifies it. Only then does it move the original into
   `recordings/demos/<id>/original/`, compressed losslessly as `.har.gz` (about 7× smaller; the plain HAR is removed only
   after the compressed copy is verified). Missing assets are reported.
2. Extracts the screen evidence (what is visible on every screen).
3. A fresh AI context writes the story (chapters, steps, narration, highlights, click targets) and the reference
   knowledge.
4. Validates the story against the recording and builds the reference.

**Outputs**
- `references/demos/<id>/demo.html` (present), `references/demos/<id>/studio.html` (edit).
- `recordings/demos/<id>/demo.html` is a plain playback of the recording as captured.

**Review and next**
- Play the demo: story order, narration, highlights, clicks, missing icons.
- Fix details in the Studio (section 3) or ask for a refinement (section 4).
- The reference now appears in the customer library.

### 1a. Capture from a Navattic URL instead (optional Capture Assistant)

| | |
|---|---|
| **When** | You have access to the demo in Navattic and want to skip the manual DevTools export. |
| **Prepare** | The editor URL of the flow: open the demo in Navattic, select the flow, and copy the address (`https://app.navattic.com/<workspace>/product-demos/<id>?flow_id=<flow>…`). You must be authorized to use the demo. The first time, and when the session expires, log in once (below). |
| **Do** | Give Claude the URL. |

**Prompts**
> "Capture this Navattic demo into the inbox as `cdgc-lineage-review`: <URL>"
> "Create a reference demo from this Navattic URL: <URL>" (capture, then the normal reference workflow)
> "Capture this Navattic flow for the guide library: <URL>" (a guide recording: tasks become Guide References)
> "Log in to Navattic for captures." (opens the login window)

**What Claude asks, and when.** Claude decides from what you say whether the recording is for the guide library
(teaching a task) or a demo (showing a capability), and confirms the product from the recorded screens. It asks only
when your words fit both, the product is unclear, or you have not said that you may use the demo. These go in one
question, and nothing is asked twice. There is no default: a URL alone, with nothing else said, gets that one question.

**Log in (once, and when the session expires)**
1. A normal browser window opens (`factory.js capture login`).
2. Log in yourself, e.g. "Continue with Google", and open the demo once.
3. Recommended: sign out of Google in that window. The Navattic session stays.
4. Quit the browser completely. On macOS, press **Cmd+Q**; if macOS asks for Keychain access, choose "Always Allow". On
   Windows, **close all of its windows**.

The Factory never sees or stores your password. The session is kept in `~/.demo-factory/navattic-profile` (Windows:
`%USERPROFILE%\.demo-factory\navattic-profile`). It is private to your user and encrypted by the operating system:
the macOS Keychain, or Windows DPAPI. It is never copied to another computer; log in once on each computer.

**What the Factory does** (`factory.js capture "<url>" --id <name> --guide|--demo [--reference]`, about 30–60 s)
1. Opens the editor once, read-only, to read the flow and its screen list. There are no clicks, edits or publishes.
2. Downloads every screen snapshot and asset from Navattic's CDN, the way the Navattic player does.
3. Writes one HAR with only the flow, screens and assets: no cookies, headers or tokens, and account e-mail addresses
   replaced.
4. Validates it in a private temporary folder: complete flow and screens, a sanitization check, and a trial import.
5. Places it as `inbox/guides/<name>.har` (`--guide`) or `inbox/demos/<name>.har` (`--demo`), then continues as in section 1 (`--reference`), or waits for "process the inbox".
   Importing stores it as a compressed original (`.har.gz`), like any recording.
   A failed capture places nothing, and an existing recording or inbox file is never overwritten.

---

## 2. Add supporting documents (optional context)

| | |
|---|---|
| **When** | You have a demo script, readiness guide or product documentation that explains the journey's intent or terminology. |
| **Prepare** | PDF, Word, RTF, HTML, text or Markdown files. For a new recording, put them in a `context/` folder inside the recording's folder, next to the HARs. For an existing recording, any folder works. On Windows, use PDF, DOCX, ODT, HTML, text or Markdown (old `.doc` and RTF files are read on macOS only: save them as DOCX or PDF). |
| **Do** | Ask Claude. |

**Prompts**
> "I added a new recording with a context folder to the inbox; create the reference."
> "Add the documents in ~/Documents/c360-guide to the mdm-c360-foundation recording."
> "Regenerate the reference using the supporting documents I added."

**What the Factory does**
- Keeps the documents unchanged with the recording and extracts their text once.
- The AI uses them for terminology, messaging and value. The screens stay the source of truth, and differences are
  noted in `context-notes.md`.

**Outputs**
- The documents and their extracted text are kept with the recording (`recordings/demos/<id>/context/`).
- After regeneration, `references/demos/<id>/`.

**Review and next**
- Compare the terminology and value statements with the documents.
- A reference with Studio edits is not regenerated without your explicit OK. Claude asks first.

---

## 2a. Product knowledge and the Knowledge Engine

Official Informatica documentation comes from a **separate Knowledge Base (KB) project**. The KB project builds the
knowledge, and the Demo Factory only installs packages and uses them (architecture: SOLUTION-GUIDE 5.3a–5.3b). There is
nothing to do per demo: once it is installed, Claude uses it automatically together with web research, the recording,
its supporting documents and its own reasoning.

### Using product knowledge (Demo Factory)
| | |
|---|---|
| **When** | Whenever you want precise, current product explanations: technical depth, correct capability names, industry relevance, composition bridges, "does it support…" questions. |
| **Prepare** | Nothing. The Knowledge Engine is optional: without it, Claude uses web sources and the screens. |

**Prompts**
> "Use the official documentation to make chapter 3 of mdm-c360-foundation more precise for a technical audience."
> "What does the documentation say about survivorship in Customer 360? Is it shown in any recording?"
> "Check the latest release notes and docs: is CLAIRE GPT available for data discovery, and since which release?"
> "Make the lineage narration of the DEWA demo relevant to utility regulators, using official docs and public sources."
> "Which sources did you use for the stc demo's product explanations?"

**What happens:**
- **Sources:** Claude and its authoring subagents search the local documentation (MCP server `informatica-docs`) where
  it helps, and combine it with web sources and reasoning (`factory/intel/PRODUCT-DOCS.md`).
- **The screens decide what is shown.** Narration carries no citations.
- **Sources are recorded:** they go in `product-docs.md` (a reference's `_internal/intelligence/`, a customer demo's
  `_internal/customer/`). Open it to see what was used, and where it came from.

### Updating the knowledge: step by step

| Step | Where | What you do | Prompt (to Claude in that project) | Command behind it |
|---|---|---|---|---|
| 1 | KB project | Add, replace or remove PDFs in its `documents/<collection>/` folders | — | — |
| 2 | KB project | Sync the index | "Sync the documents into the index." | `uv run rag index` |
| 3 | KB project | Check retrieval (optional) | "Run the retrieval evaluation." · "Search for 'match rules' to check." | `uv run rag eval` · `uv run rag search "…"` |
| 4 | KB project | Export the package | "Export an index update with an archive." Only for engine or model changes: "Export a runtime bundle with an archive." | `uv run rag export --index-only --archive` · `uv run rag export --archive` |
| 5 | You | Copy the `.tar.gz` from the KB project's `dist/` into this project's `knowledge-updates/` | — | (copy in Finder, File Explorer or the terminal) |
| 6 | Demo Factory | Install it | "I put a knowledge update in knowledge-updates/." | `node factory/factory.js knowledge` |
| 7 | Demo Factory | Check the version | "Which product documentation is installed?" | `node factory/factory.js status` (or `knowledge`) |
| 8 | Demo Factory | Verify retrieval (optional) | "Search the product docs for 'data collection access requests' to check the update." | `uv run --frozen --directory tools/informatica-kb rag search "…" -k 3` |

**What the Factory does in step 6:**
- Reads the package's manifest to tell an index update from a runtime bundle.
- **Index update:** runs the engine's `apply-update`. It checks the checksum, compatibility, integrity and that the
  package isn't older, swaps the index atomically and keeps the previous one for rollback. Then `rag verify` runs.
- **Runtime bundle:** replaces `tools/informatica-kb/`, keeps the previous runtime in the archive, recreates its Python
  environment and verifies.
- The package moves to `archive/<date>/knowledge-updates/` **only after verification**. A rejected package stays in
  `knowledge-updates/`, with the reason printed, and the installed knowledge is unchanged.
- Open Claude Code sessions use the new index on their next search. No restart is needed.
- Existing demos don't change. Ask for a refinement if a demo should benefit from the new knowledge.

### First install on a new machine
1. Put the runtime bundle `informatica-kb.tar.gz` into `knowledge-updates/` and say "Install the Knowledge Engine from
   knowledge-updates/". This needs `uv` and internet once, for the Python environment.
2. Restart `claude` in the project and approve the `informatica-docs` MCP server when asked. Check with `claude mcp list`:
   it should show "connected".
3. Ask: "Which product documentation is installed?" (this also verifies it).
4. Windows: quit Claude Code before installing a **runtime bundle** later (its MCP server keeps the engine's files
   open), then run `node factory/factory.js knowledge` in a terminal. Index updates don't need this.

Moving the whole Factory to another computer (Windows or Mac), with its data: see [MIGRATION.md](MIGRATION.md).

### More prompts
> "Is the Knowledge Engine up to date?" · "Show the installed knowledge generation and document count."
> "Verify the Knowledge Engine installation."
> "Roll back the last knowledge update." (index only: `rag rollback` restores the previous index)
> "List the indexed Master Data documents."
> "Why wasn't my knowledge update installed?"

### Troubleshooting
| Symptom | Cause and fix |
|---|---|
| Update "NOT installed: … older than the installed index" | The package is from an earlier generation. Export a newer one in the KB project, or ask explicitly for a downgrade. |
| "… schema … not supported" or "… embedding model …" | The index needs another engine or model. Export and install a **runtime bundle** from the KB project. |
| "checksum mismatch" or "files missing or modified" | The package was damaged in transfer. Copy it again from the KB project's `dist/`. |
| `informatica-docs` tools missing, or "failed to connect" | Approve the server (restart `claude`), check `claude mcp list`, and run `uv sync --frozen --directory tools/informatica-kb` once. Every workflow still works without it. |
| "VERIFY FAILED" in `status` or `knowledge` | Run `uv run --frozen --directory tools/informatica-kb rag verify` to see which check fails. Restore with `rag rollback` (index) or reinstall the runtime bundle. |
| Search finds nothing useful on a topic | The topic may not be in the installed guides. Claude then uses web sources. Add the guide in the KB project if it matters. |
| A new runtime bundle causes problems | The previous runtime is kept in `archive/<date>/knowledge-updates/previous-runtime/`. Ask Claude to restore it. |

## 3. Edit a demo in the Studio

| | |
|---|---|
| **When** | You want to change steps, chapters, highlights, click targets, step types, text or the look. |
| **Prepare** | Nothing. Open `studio.html` of the demo in Chrome or Edge. |

**Do**
1. Edit: add or duplicate steps (⋯ menu), drag to reorder, change a step's screen, click an element to make it the
   explanation target, add beacons and outlines, and set the beacon position and dimming.
2. Check your changes with **Preview**.
3. **Save** (⌘S). The first time, choose the demo's `edits` folder; after that, Save is silent.
4. **Build demo** writes `demo.html`. The first time, choose the demo's folder. Or ask Claude to rebuild it.
   - Safari or Firefox: use ⋯ → **Export edits**, then tell Claude.

**Prompts (after editing)**
> "I saved my Studio edits for the stc demo; rebuild it."
> "I exported my Studio edits." (Claude finds the file in `inbox/demos/`, `~/Downloads` or the demo's `edits/` folder.)
> "Apply my latest edits to mdm-c360-with-context and rebuild it without changing the narration."

**What the Factory does**
- Installs the newest edits revision, keeps the previous one in `edits/history/`, rebuilds `demo.html` and
  `studio.html`.
- Rolls back if the edits don't fit the demo.

**Automatic scrolling:** the canvas and Preview scroll a step's targets into view the way the demo does. The target
card's "Show on screen" button scrolls the panel that holds the element, not the Studio. A target you pick lower in a
scrollable list is revealed automatically when the step is played.

**Review and next:** reload `demo.html`. New steps without text can be written by AI (section 4).

---

## 4. AI refinement after editing

| | |
|---|---|
| **When** | You added steps or changed highlights and want matching titles and narration. You want a chapter improved. You want a different highlight chosen by AI. |
| **Prepare** | **Save** your Studio edits to the file first. Edits kept only in the browser are invisible to Claude. |

**Prompts**
> "Write the narration for the new steps in the stc demo."
> "Improve the explanations in chapter 2 of the DEWA demo."
> "I changed the elements and anchors of steps 5–9 but left the text; rewrite their titles and narration for the new elements."
> "Step 12 should highlight the lineage graph instead." (Highlights change only when you ask.)
> "Make steps 3 and 4 shorter and more executive."
> "Rename chapter 3 to reflect data quality."

**What the Factory does**
1. Prepares a brief: the whole storyline, the steps in scope, their selected elements and the screen knowledge.
2. The AI writes `refinement.json`, following REFINING.md and NARRATION.md.
3. Applies it as a new edits revision (the old one stays in history), refuses changes outside the scope, and
   rebuilds.

**Outputs:** the same demo folder, with a new revision in `edits/`.

**Review and next:** reload `studio.html` or `demo.html`. To undo, ask "restore the previous edits revision of <demo>". Every
earlier revision is kept in `edits/history/`, and Claude reinstates it as a new revision (there is no one-click undo
command).

---

## 5. Presales planning: which reference fits?

| | |
|---|---|
| **When** | Before a meeting: you want a recommendation, a coverage check or a storyline proposal without building anything. |
| **Prepare** | The customer, audience, focus areas and any meeting objectives you know. |

**Prompts**
> "What references do we have for MDM Customer 360?"
> "Which reference best fits a banking CDO meeting on governance and data quality? Planning only."
> "Can we show data marketplace and lineage for a government entity? Recommend references and say what is missing."
> "Propose an end-to-end IDMC storyline for Al Rajhi Bank covering discovery, governance and MDM. Planning only; don't generate anything."
> "For a 20-minute executive demo, which steps of idmc-platform-overview would you keep?"
> "Does IDMC support hierarchy management in Customer 360, and do we have a recording that shows it?"

**What the Factory does**
- Reads the library (scenarios, capabilities with their depth, versions of the same recording).
- Shortlists from the library, compares the suitable references concisely (storyline, capability coverage and depth,
  unique and overlapping content, audience fit, limitations) and recommends one reference or a composition plan
  (section 7), with the reason.
- Answers product questions from the official documentation (section 2a) and current web sources such as release notes
  and product pages. It separates what the product supports from what a recording can show.
- Says plainly when nothing covers a request ("no captured journey covers Product 360 for banking") and suggests what to
  record.

**Outputs:** an answer in the conversation. Nothing is written.

**Review and next:** agree the reference or plan, then ask for the demo (section 6 or 7).

---

## 6. Create a personalized customer demo

| | |
|---|---|
| **When** | You need a demo for one customer, audience and duration. |
| **Prepare** | The customer name. Optionally: website, audience, duration, style (capability or persona), persona, focus areas, objectives, things to avoid. Claude asks only for what you didn't say, in one short question set. |

**Prompts**
> "Create a demo for Etisalat, for their CDO and data leadership, about 20 minutes."
> "Make a persona-based demo for Emirates NBD's data stewards on regulatory reporting."
> "Generate a personalized Customer 360 demo for Al Rajhi Bank using the latest revision of mdm-c360-with-context."
> "Compare the governance references for a retail data team and recommend one before generating."
> "Use ref-advanced-34step-generated instead." · "Combine cdgc-unity-retail and mdm-c360-with-context."
> "Create a technical demo of lineage for DEWA, no time limit; website dewa.gov.ae."
> "Build an executive demo for stc, 10 minutes, focus on trusted revenue data; avoid data quality details."

**What the Factory does**
1. **Research:** public, reliable sources, saved in `customers/<slug>/customer.json` and reused by that customer's demos.
   Facts are kept apart from assumptions.
2. **Reference approval (always):** compares the suitable references, recommends one (or a composition) with the
   reason, and asks you to approve, even if only one fits or you named it. You can pick another or ask to combine.
   Generation uses exactly the approved references and revisions; if a reference changes before generation, it asks
   again.
3. **Pack:** pins the reference revision and prepares the pack.
4. **Authoring:** the AI writes the story for the audience and duration, plus a content map. The content map makes
   coherent, illustrative datasets, terms, people and values. Product UI stays unchanged.
5. **Build:** validates, personalizes the captured screens, checks the content, and builds.

**Outputs** in `outputs/demos/<customer>/<demo>/`:
- `demo.html` and `studio.html`;
- `_internal/customer/report.md`, which lists what was personalized, omitted steps, assumptions, content kept as
  captured and limitations.

**Review and next**
- Play the demo and read the summary Claude gives (from `report.md`).
- Look especially at:
  - names or industry terms that remain;
  - data images;
  - charts (image charts keep their captured content);
  - narration that should mention the customer's context.
- Ask for changes through refinement (section 4) or edit in the Studio. You don't need a new generation.

---

## 7. Combine references (composition, with your approval)

| | |
|---|---|
| **When** | The request needs capabilities that no single reference covers, e.g. governance (CDGC) and customer master data (MDM) in one story. |
| **Prepare** | Same as section 6. |

**Prompts**
> "Generate an end-to-end IDMC demo for Al Rajhi Bank: discovery, marketplace, governance, lineage, data quality, golden records and relationships."
> "Which references would you combine for that? Show me the composition plan only."
> "Approve the plan as proposed."
> "Approve, but leave out the collaboration chat and keep lineage short."
> "Don't combine; use only the MDM reference."

**What the Factory does**
1. Presents a **composition plan** and waits for your approval (this one approval also confirms the references). The plan covers:
   - the references in story order, and why each one;
   - the capabilities included and excluded;
   - the storyline with bridges at each product switch;
   - the persona;
   - the limitations. In particular, bridges can't claim an integration the screens don't show.
2. Only after your approval does it build one demo. Each reference contributes one segment, only relevant beats are
   selected, there is one persona and terminology, all screens are copied for the Studio, and the references stay
   unchanged.
3. The build warns about orphaned lead-ins and repeated explanations.

**Outputs:** as in section 6. The report has a Composition section.

**Review and next**
- Watch the bridges and the steps around them. The usual issues are a lead-in to an omitted beat, or two neighbouring
  steps making the same point.
- Ask Claude to clean these up: "Steps 22–23 repeat; step 52 looks orphaned; fix it without changing the references."

---

## 8. Validate a demo

| | |
|---|---|
| **When** | After any build, before presenting, or after a player update. |

**Prompts**
> "Check the end-to-end-idmc demo."
> "Check persona-customer-360 at 1280x720 with focus zoom."
> "Run a quick check on all Al Rajhi demos."
> "Check the Create Policy guide and the composed governance guide."
> "How long did validation take today?" (Claude runs `factory.js metrics`)

**What the Factory does** (`factory.js check <name|path> …`, read-only; several targets run in parallel, `--jobs N`)
- Plays every step offline and waits for each step to settle (a step that does not settle in time is reported as a failure).
- Guides (Guide References and composed guides) get one complete suite in the same walk: runtime checks, the Coach's
  panel and semantic checks (examples, highlights, no raw bold) and its interaction journey (keys, Contents drawer,
  appearance and persistence, task and completion pages, narrow widths).
- Demos: reports:
  - screens that don't load;
  - script errors;
  - attempted network requests;
  - tooltips outside the window;
  - highlights covered by sticky product bars or cut off at the top;
  - after the automatic scrolling (step targets are scrolled into view at each step): targets still out of view
    (the direction pill shows), click targets not in view, or a pill shown although the target is visible.
- Opens the Studio and confirms that it lists the steps.

Customer builds also check their story in under a second while Claude fixes it (`customer build … --check`). The full
build reports names not found or still present.

**How much is checked (validation tiers).** Claude validates by the scope of a change: a content change (story, guide text,
composition text) needs only the build check, which uses no browser; a player, runtime or template change runs `check` on
representative guides and demos; milestone acceptance runs the full set and then asks for your visual review (Solution
Guide 8a). Checks are never weakened to save time.

**Repeated checks are fast (incremental validation).** Nothing that is unchanged is checked twice: `check` reports a demo
or guide whose built page, browser and Factory code are unchanged since it passed as "result reused" in under a second
(say "check it again from scratch", or add `--force`, to walk it anyway); a guide `--check`, build, refinement apply or
composed build reuses the evidence and, when nothing changed, the whole validation ("Validation reused"). Any edit or
Factory code change validates again automatically; failures are never reused (Solution Guide 7).

**Review and next**
- Fix the reported issues. Older demos and guides often only need a rebuild to adopt player fixes (an older build is
  checked with the earlier fixed waits, so it takes longer; the output says so).
- Then do your own visual review. A clean check is not visual acceptance.

---

## 9. Manage demos: find, rebuild, look, tidy

**Prompts**
> "What demos do we have?" · "Where is the latest Emirates NBD demo?"
> "Which references can I use for customer demos?"
> "Rebuild the stc demo." · "Rebuild all demos." (re-applies saved edits; never re-runs AI)
> "Apply this look (appearance file) to the stc demo." (export the look in the Studio's Demo tab first)
> "Clean up the workspace." (shows a list first, then moves items to `archive/` once you agree)
> "How big is the render cache? Clear it."
> "Compress the original recordings." (`tidy --originals` lists them, including HARs set aside in `archive/`; `tidy --apply --originals` compresses them)
> "How much space does the cache use?" (`cache`: each cache type, its size and budget; `cache --clear` removes derived data safely)
> "Archive the recording cdgc-guide-recording-2." (`recording archive <id>`: packed, verified by a full reconstruction, then the heavy files are removed; its Guide References keep working)
> "Restore the recording cdgc-guide-recording-2." (`recording restore <id>`; needed only to create new Guide References from it)
> "Pack the old archive folders." (`tidy --compact`: each `archive/<date>/<item>` becomes a verified, much smaller `.packed` folder)

**Outputs**
- `status`: demo and guide recordings, Reference Demos, Guide References and customer demos, with edits revision and whether it needs a rebuild.
- Rebuilt `demo.html` and `studio.html` in place.
- Tidy moves items to `archive/<date>/`. With `--apply` it also compresses any original HAR still stored
  uncompressed (lossless `.har.gz`, verified; ZIPs are left as they are); `--originals` limits it to that. Clearing the cache only deletes derived data, which is recreated on the next
  build.
- The cache keeps itself within its budgets automatically (least recently used first; never under a running command).
  Budgets (MB; defaults guide-screens 1000, pack 600, render 250, memo 150, about 10–20× the measured use): raise them in `.cache-settings.json` at the workspace root, e.g. `{ "budgets": { "guide-screens": 2000 } }`.
- An archived recording: its Guide References build, check and compose without it. Restore it to create new Guide
  References from it or to rediscover its tasks.

---

## 10. Common editing scenarios

| You want to… | Do this |
|---|---|
| Fix a typo or rewrite one tooltip | Edit it in the Studio and Save; or "Shorten the narration of step 7 in stc." |
| Highlight a different element | Studio: select the step, click the element, Save. Then: "I changed the element of step 12; rewrite its narration." |
| Let AI choose a better highlight | "Step 12 should highlight the lineage graph instead." |
| Add a step, e.g. a summary or an extra explanation | Studio: + Step (choose the screen), Save. Then: "Write the narration for the new steps in <demo>." |
| Remove steps for a shorter demo | Studio: delete the steps, Save. Then: "Check the storyline of <demo> for orphaned lead-ins after my deletions." |
| Reorder or regroup chapters | Studio: drag chapters or steps, rename chapters, Save. Then: "Improve the chapter titles of <demo>." |
| Change theme, accent or light/dark mode | Studio: Demo tab → Default appearance, Save. To reuse the look elsewhere: Export the appearance → "Apply this look to <demo>." |
| Change personalized data (a name or value) | "In the Al Rajhi C360 demo, rename the customer 'X' to 'Y' everywhere." Claude updates the content map and rebuilds the customer demo. |
| Remove a picture that doesn't fit | "Use the empty image state for the product photos in <demo>." |
| Undo the last AI change | "Restore the previous edits revision of <demo>." (from `edits/history/`, installed as a new revision) |

---

## 11. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Claude doesn't see my Studio changes | They are only in the browser. Use **Save**, choosing the demo's `edits` folder, or ⋯ → **Export edits**, then ask again. `status` shows "browser only" or "needs rebuild". |
| "Edits rejected" or a rollback after installing edits | The edits belong to another demo or source version. Export them again from the right `studio.html`. |
| Import stops: "did not produce a flow" with "response body was not saved" | The edit HAR recorded the flow request, but Chrome didn't keep its content, which is typical of long DevTools sessions. Re-export only the edit HAR: open the flow in the Navattic editor in a new tab with DevTools → Network open ("Preserve log", "Disable cache"), wait until the flow has loaded, then export right away. Replace the old edit HAR in the inbox folder and ask again. The view HAR already supplies the screens. |
| Blank icons or squares in a new reference | The assets were cached by the browser during recording and are missing from the HAR. Record a supplementary HAR with the cache disabled. Claude can harvest it (`recover-assets.js harvest --har`). |
| A tooltip is cut off, or a highlight sits under a sticky tab | Run "Check <demo>". If issues appear on an older demo, "Rebuild <demo>" adopts the current player. If they remain after a rebuild, report it. It is a reusable fix, and the check is extended so it's caught next time. |
| A reference name still appears in a customer demo | The report lists it under "remain". Ask: "Personalize the remaining names in <demo>." |
| Capture: "no Navattic session" or "not logged in" | Ask "Log in to Navattic for captures", log in in the window that opens, quit it (macOS: Cmd+Q; Windows: close all of its windows), then ask again. |
| Capture: "the login browser is still open" | Quit that browser (macOS: Cmd+Q, because closing the window isn't enough; Windows: close all of its windows), then ask again. |
| Capture: "the flow did not load" | Your account may not have access to the demo, or the URL is not the flow's editor URL (it needs `flow_id=`). |
| A demo file is much larger than others (for example over 100 MB) | It was built before shared assets (2026-12-07), or the recording has very many large images. Ask: "Rebuild <demo>". Repeated stylesheets and assets are then stored once, and screens stay identical. |
| A step shows a ↑/↓ pill, or its click target is off-screen | The player scrolls targets into view at each step. A pill remains only when it can't: the element is hidden on that screen, or the explained element and the click target don't fit in view together (the explained element wins). Rebuild older demos first. Then choose a closer target in the Studio, or ask: "Check <demo>" to list such steps. |
| A step's click goes nowhere | The click target isn't recorded for that move, so the presenter uses Next. Ask: "Add a click target for step N if the recording supports it." |
| A customer demo story repeats itself or has an orphaned step | Ask Claude to clean it up and name the steps. Rule 8 of CUSTOMER-DEMO.md is applied, and the build warns about such cases. |
| Automation or check can't start the browser | The managed Google Chrome blocks automation. The Factory uses Playwright's Chromium automatically; elsewhere set `CHROME`. |
| A reference refuses to regenerate | It has Studio edits. Claude asks before forcing regeneration, because forcing replaces the story. Prefer refinement. |
| Knowledge Engine: update not installed, tools missing, verify failed | See section 2a, Troubleshooting. Every workflow works without the Knowledge Engine. |
| The demo is slow to build the first time | The first render of each screen is measured. Later builds reuse the cache. |

---

## 11a. Interactive guides and Guide References
An interactive guide teaches one task on recorded screens. A smart cursor shows where to click. The learner clicks
the control (or presses → / Enter), and the learning panel explains what and why.

A **Guide Reference** (`references/guides/<id>/`) is a validated guide that is built once and reused: its
`guide.html` plays directly (no separate copy), and its folder holds the workflow, learning steps, educational content,
anchors and sample values. It is made from a **guide recording** (`recordings/guides/<id>/`): put a task-focused
recording in `inbox/guides/` and ask Claude to import it ("Import the guide recording in the inbox as
`cdgc-glossary-tasks`"). A recording given from outside the inbox needs to be named a demo or a guide recording;
Claude asks when it is unclear.
- **Open the guide:** `references/guides/cdgc-create-business-term/guide.html` (offline); the G3 guide made from the task catalog is `references/guides/cdgc-create-domain/guide.html`. It was regenerated by the
  G2 guide intelligence (accepted 2026-12-07); the earlier G1 version is kept in `archive/2026-12-07/g2-before/`.
  - Appearance: `?mode=dark` (or `light`, `system`) and `?accent=violet` (or `blue`, `teal`, `rose`, `amber`, or a hex colour such as `7c3aed`).
  - Your mode and accent choice is remembered in the browser; the URL wins when given.
  - In the guide: → / Enter next, ← back, C contents, Z focus zoom, H hide or show the learning panel, F fullscreen,
    R restart, ? all shortcuts. The appearance button (palette) changes mode and accent.
- **Rebuild after you change its content files** (`references/guides/<id>/_internal/`): say "rebuild the business term guide", or run `factory.js guide build <id>` (about 10 s when the screens are cached; `--check` validates only).
- **If the recording or the private map changed,** the build stops and shows the difference. Nothing is rebuilt against a different source until you confirm with `--update-source`, and the story and guide must then match the new evidence. A change of the sample values (`content-map.json`) needs no new evidence: the build re-checks that instructions, screens and the result still agree.
- **The layout (one Coach for every guide):** a full-page opening (what you'll do, time, tasks and steps, Start
  learning, "Before you start"), then the learning panel on the left and the recorded screen on the right, and a
  full-page completion. The header shows the current task, its chapters and one progress counter; Contents (C) shows
  the whole structure.
- **The learning panel:** the step title (with segmented progress for a group of actions), a "Do this now" card with
  the action (or "Check on the screen" for a review step), "Also in this step", and **Learning Insights** below. In a
  group of actions, the group's context stays while you move through its actions.
  - The instruction says what to do; when the value depends on your own requirement (a name, description, date,
    stakeholder or configuration choice), it says what to provide and the card shows the value this guide uses as
    **Example** below it. Only the control to click or check is highlighted.
  - Guides whose content predates this (C2.3) keep working; regenerate or refine one to adopt it ("Refine the business
    term guide to the current guide standards").
- **Regenerate a guide's content (G2 guide intelligence):** say "Regenerate the business term guide". Claude runs
  `factory.js guide brief <id>` (an evidence-backed authoring brief: every recorded interaction with its meaningful
  control, field row or open list, entered values, possible loading screens, review sections), has a fresh AI context
  write the guide by `factory/intel/GUIDING.md` (Knowledge Engine and web for product facts), and repeats
  `guide build <id> --check` until it passes. The build report `_internal/report.md` lists how every recorded
  interaction is covered, the inferred actions, the sample-value choices and the learner steps.
  Prompts: "Regenerate the business term guide with a finance example", "Why is step 9 grouped with step 8?".
- **Find the tasks in a guide recording (once per recording):** say "Find the tasks in cdgc-implementation-walkthrough".
  - Claude runs `factory.js guide discover <recording> --private-check` (completing the private map when any screen
    shows people the map doesn't cover).
  - It reads the compact outline and the boundary signals (return to the start screen, URL changes, dialogs, tab changes,
    "unsaved changes" style markers), and the detail of uncertain steps only.
  - It writes the task catalog and validates it with `guide discover <recording> --apply`. The result is
    `recordings/guides/<id>/_internal/catalog/catalog.md`: tasks with their steps, prerequisites and completion state, and
    the subtasks shared by several tasks. It is never playable.
  - Everything the AI reads has recorded people and organizations replaced. If the recording changes later, the
    catalog is marked **stale** (shown in `status`) and is not regenerated automatically.
- **The business world of a recording (once per recording, automatic after the plan is confirmed):** Claude writes
  `references/worlds/<recording>/world.json`: every business value the recording shows (pre-existing domains and their
  descriptions, search results, picker options, technical business names, the values entered) in one coherent fictional
  world, or kept as a product label. Every Guide Reference of the recording uses it automatically, so a domain has the
  same name and description in every guide. The product knowledge it needs is kept once per product in
  `references/knowledge/<product>/concepts.json` (with sources) and reused by every guide.
- **Guide References work without their recording:** each holds its recorded screens (packed, lossless) and its slice of
  the recording, so the recording can be archived (`recording archive <id>`) once its guides exist.
- **Review the task plan (mandatory, once per recording):** after discovery Claude shows one consolidated plan
  (`catalog/plan.md`): each task with its objective, steps, chapters or reused subtasks, duplicates or earlier versions and a
  recommended action, plus the steps left out. Answer in your own words ("merge T2 and T3", "split the login part", "skip the
  search guide"); Claude applies it and shows the plan again. When you confirm, Claude runs `guide plan <rec> --confirm` and
  generates every guide without further questions.
- **Create a guide for a task, in your own words:** "Create a guide for creating a glossary domain" or "What guides could
  we make from the walkthrough?".
  - Claude runs `factory.js guide tasks "<your words>"`, then `guide new --task "<words>" --id <guide-id>`. You don't need
    the recording or task ids. If your words fit several tasks, they are listed and nothing is created.
  - Tell Claude when the recording uses **custom configuration** (for example a custom role you set up). Guides then teach the business
    concept (for example a data steward), name the role exactly as it appears, and explain once, at that step, that your
    organization defined it. They never present it as standard product functionality. To fix an existing guide: "The role X in the recording is custom: correct the guide"; Claude edits the
    existing content in place (no regeneration) and rebuilds.
  - Then it follows "Regenerate a guide's content" above, including `guide brief` and the AI writing step. The AI refines the
    sample values (typos, realistic and consistent names); recorded values are not simply kept.
  - The new guide is pinned to the catalog task. If the catalog or its task changes, `guide brief` and `guide build` stop
    and show the difference. Nothing is rebuilt against it until you confirm (`--update-source`).
- **Not available yet** (planned phases G4–G5):
  - editing guides in the Studio;
  - refining or removing guides, and protection of recordings used by guides;

  A guide's content is written by the AI from the brief, following `factory/intel/GUIDING.md`.

## 11b. Create an interactive guide from existing Guide References (composition C1–C3)
Ask for a guide in your own words. Name the tasks or a learning objective, and optionally a customer or instructions:
- "Create an interactive guide for Riyadh Municipality covering how to create a Business Domain, a Business Term and a
  Data Governance Policy."
- "Build an interactive guide that teaches how to set up a glossary domain and then document a data governance policy."
- "I need to learn how to catalog our data warehouse in CDGC so business users understand its data, including data quality rules."

What happens (skill `/interactive-guide`):
- Claude doesn't ask about audience, experience or duration, or about anything you already said.
- It maps each task to an existing Guide Reference: covered, partial (it says what differs) or **missing** (said
  plainly; nothing is invented or created).
- It plans the whole learning journey, not only the tasks you named.
  - **Foundational tasks** that the recordings show your tasks depend on are included by default. For example, signing
    in and opening Data Governance and Catalog is included when the guides start there. A task is foundational when
    the task catalog lists it as a prerequisite, or when it starts outside the application and ends where your tasks
    start.
  - A foundational task is left out only when your plan already covers it, when your tasks don't need it, or when you
    say so ("our learners are already signed in"). The plan shows why.
  - The order is foundational tasks first, then each task after the ones it depends on (a domain before a term, a term
    before a policy).
- You see **one plan** and approve it once, or say what to change. A single unchanged reference needs no plan: you get
  its `guide.html`.
- After your approval, the plan's references are verified and pinned. A reference whose sources can't be verified is
  refused and reported, never changed.
- The plan lives in `outputs/guides/general/<guide>/` (generic) or `outputs/guides/<customer>/<guide>/` (customer),
  under `_internal/compose/`. Guide References, recordings and demos are not changed.
- `library uses references/guides/<id>` lists the guide plans that pin a reference.
- **Then the guide is built** as one standalone, offline `guide.html` in the same folder. Example (generic):
  `outputs/guides/general/glossary-domain-and-governance-policy/guide.html` (Sign In and Open Data Governance and
  Catalog → Create a Glossary Domain → Create a Governance Policy).
  - Each task keeps its own chapters, learner steps, recorded clicks, learning insights and sample values, unchanged.
  - The guide opens with an introduction: what you'll achieve, the task list with durations, and one consolidated
    "Before you start".
  - A task card opens every later task: what the previous task achieved and how the next one builds on it.
  - One completion screen summarizes what you achieved in every task, with next steps.
  - While you work, the header shows the current task and its chapters; Contents (C) lists every task and chapter.
    The Coach design, cursor, panel, zoom and appearance options are the same as in single guides.
  - Claude writes only the guide, task and chapter titles and the connecting text (introduction, task cards,
    completion) with a fresh AI context, and the build checks them.
    - Titles follow the writing standard (`factory/intel/WRITING.md`): Title Case for the guide, task and chapter titles
      ("Create a Governance Policy", "Assign a Data Owner"); sentence case for step titles, instructions and
      explanations. Product names and native UI labels keep their own capitalization.
    - Titles may be rephrased for clarity and for their role in the guide (a sign-in task first in a guide can be
      "Getting Started"), keeping the meaning and the product terms. The build lists every restated title for review.
    - The guide title names what the tasks teach together ("Data Governance Essentials"), not a list of task names.
    - The introduction, task transitions and completion are one or two short sentences about the capability; sample
      names and values appear only inside the tasks' instructions and examples.
    - "Before you start" lists only what you must already have, never what the guide teaches. With a business context (below), every task uses
    the same scenario. The guide never claims that tasks from different recordings are linked on screen.
- If a reference changed after your approval, or no longer validates, nothing is built and you are told why.
- **Guide References** are checked against the same writing standard: `guide build <id> --check` lists title
  deviations as warnings. Existing references are corrected only when you ask ("apply the writing standard to the
  domain guide"), with `guide refine`.

### One business story across the guide (C3)
Every guide tells one coherent business story. The names, descriptions, people and related assets on the screens, and
the examples in the instructions, belong to one organization. The product, its options, roles and configuration, and
every recorded click stay as recorded.
- **Generic guides:**
  - When all tasks come from one recording with one consistent sample world, that world is kept (no extra AI work).
  - When the tasks come from different recordings, Claude chooses one fictional organization, or keeps the dominant
    world and fits the other tasks into it.
- **Customer guides** ("… for Riyadh Municipality"):
  - Claude researches the customer once from public sources and saves the profile in
    `customers/<slug>/customer.json`. Later guides and demos for that customer reuse it.
  - Say "refresh the research for <customer>" to update it. Claude offers a refresh when the profile is older than
    about 90 days.
  - The screens and examples then use a realistic scenario for that customer. All of it is illustrative sample content,
    never the customer's real data, and no real staff are named.
  - **Everything visible changes, consistently:** pre-existing assets of the recorded tenant (home-page domains, search
    results, picker options, hierarchies, descriptions, technical business names) as well as the values the learner
    enters, and every learning field (goals, outcomes, achievements, next steps, prerequisites). A word of the
    recording's own fictional world left anywhere (for example its industry or organization name) stops the build, so
    no remnants or half-translated names remain.
  - **The customer's world is reused:** a validated customer guide saves its translations in
    `customers/<slug>/world.json`. The next guide for the same customer (other tasks, other recordings) starts from them,
    so the customer's domains and systems keep their names across guides. A guide that needs a different value keeps it
    in its own context, and the build tells you; the shared world and earlier guides never change silently. Customer
    preparation is not a separate step: it happens as part of the guide request.
- **Realistic business content:** descriptions, definitions and comments are written for what each asset is and what
  each field means, not adapted from the recording's sample text. For example, a policy description states the actual
  requirement ("Every plot record must carry a verified survey number before a permit is approved"), a term gets a real
  definition and a domain its scope. The build refuses placeholder-like content.
- **Learning text:** where the scenario adds real value, a step's learning insight gets a short scenario note ("why
  this matters here"). Each task's opening card is framed in the scenario. Goals, achievements and the completion
  stay about the capability, and the guide never overstates what was achieved.
- **The same asset keeps the same name everywhere.** A context asset can give the same name to assets of the same type
  in several tasks.
- **One connected journey where it fits:** when the tasks naturally build on each other (create a domain, a subdomain
  under it, a term under that subdomain, a policy for that term), Claude connects them into one scenario even when the
  tasks were recorded separately: the subdomain's parent, the term's hierarchy and the policy's related term show the
  assets the learner created earlier. Claude joins tasks only where the screens allow it (no duplicate names in a list,
  no contradicting counts or dates); otherwise a task stays on its own and the report says why. The text claims exactly
  the connections the screens show. Say "connect the tasks into one scenario" for an existing guide.
- **Instructions you can add:** "use a building-permits scenario", "use these terms: …", "keep the original sample
  data". To change the scenario of an existing guide: "In the Riyadh guide, use municipal licensing instead of
  permits". Claude edits the context and rebuilds. The other tasks' validation is reused, so this takes seconds to
  minutes, not a regeneration.
- **What stays:**
  - product labels, predefined options and statuses;
  - your organization's custom roles and types;
  - technical identifiers, dates and counts.

  The report in `_internal/context/report.md` lists what was personalized, what was kept and why, and the limits.
- Guide References are never changed. The personalization exists only in the guide output.

### Refine, update and manage your guides (GLC, accepted)
Ask in plain words; Claude finds the guide, prepares the change, validates it and keeps every version.

> "Which guides do we have for Saudia?" · "Which guides use the policy reference?" (`guide outputs`)
> "Show me the status of the Riyadh guide." (`guide output show`: plan, references pinned vs current, context, versions)
> "In the Saudia guide, shorten the insight about asset types and point the highlight at the Policy option."
> "Give the completion of the generic guide a warmer title." · "Use 'Crew Rostering' instead of 'Crew Qualifications'."
> "Add the data set task to the Riyadh guide." · "Move the system task before the policy task." · "Remove the find task."
> "Go back to the previous version of the Saudia guide."
> "Connect the tasks of the Ministry of Sport guide into one scenario."
> "Archive the old Riyadh guide." · "Bring back the archived Riyadh guide."

- **Refinements** (targets, highlights, cursor, narration, instructions, insights, examples, titles, chapters,
  business content, personalization) change only that guide: its own files, never the Guide References or the
  customer's shared world. The change is validated in full before it replaces the guide; if it fails, the last
  validated guide stays exactly as it was.
- **Adding, removing or reordering tasks**, or accepting a newer revision of a reference, changes the plan: Claude shows
  exactly what changes since the plan you approved and asks once. Unchanged tasks are reused, not regenerated.
- **Versions:** every validated build is kept as a revision; "go back to …" restores one and validates it again.
- **Archive:** "archive the … guide" moves the whole guide folder to `archive/<date>/outputs/guides/…` after you
  confirm; nothing is deleted, and "bring back …" restores it (when its place is free). An archived guide no longer
  appears in the guide list or in "which guides use …". The customer's shared world is not affected.
- **Newer reference revisions:** when a Guide Reference was regenerated, `guide output show` marks the guide's pinned
  revision as changed; accepting it is a plan update, and a refined task is carried onto the new revision.
- Requests are understood the same way for guides and demos (factory/intel/INTENT.md): nothing you already said is asked
  again; for guides only the tasks or the objective are essential (customer or generic, business area and duration are
  optional or estimated); a request is never turned into another kind of deliverable without asking.

---

## 12. Command reference
You rarely need these; Claude runs them. All of them are `node factory/factory.js …`:
```
status                                   everything, with edits and build state
inbox                                    process inbox/demos/ and inbox/guides/ (and Studio exports in ~/Downloads)
import <file> [--id <id>] [--demo|--guide]   import a recording (kind from the inbox subfolder; a flag for files elsewhere)
reference <id> [--blind] | --generate    prepare evidence / validate and build the reference
context <id> [<folder>]                  add supporting documents
refine <demo> [--missing|--steps 3,4|--chapter 2] [--targets] [--request "…"]   AI refinement brief
refine <demo> --apply                    apply the AI's refinement as a new edits revision
library [--brief] [--demos|--guides] ["words"]  Reference Library: validated Demo and Guide References, searchable (state, revision, products, capabilities)
library meta [--apply|--check] · library uses <path> · library --superseded   library metadata (AI) · what depends on a recording or reference
guide plan <recording> [--confirm] · guide decide <rec> <task> --skip|--keep-both|--replace <id>   automatic guides: status of each task · durable decisions
guide refine <id> --request "…" [--steps a..b|a,b] | --apply | --discard   safe guide refinement (history; a failed refinement changes nothing; --steps: targeted brief)
customer library [--brief | --only a,b]  references available for customer demos (shortlist / chosen entries)
customer pack <outputs/demos/c/d>        pin the approved reference(s), prepare the AI pack (needs selection)
customer build <outputs/demos/c/d> [--check]   validate, personalize, build (--check: rules only, < 1 s)
look <appearance-file> <demo>            apply a look
rebuild <name|all>                       rebuild from saved edits (no AI)
check <name|path> … [--size WxH] [--focus] [--jobs N] [--force]   technical check of built demos (and Studio), Guide References
                                         and composed guides; one suite per target, targets in parallel (read-only)
metrics [--since YYYY-MM-DD] [--last N]  run telemetry: time per command, repeated checks, cache reuse, AI usage
metrics note --agent <label> --tokens N --seconds S [--purpose "…"]   record a subagent's usage by hand (only without the automatic hook)
evidence <guide id|reference> [--visits a-b] [--find "words"]   the evidence of some visits only (used by Claude's authoring agents)
npm test                                 Factory engine tests (cache invalidation; < 1 s, no browser)
capture login                            Capture Assistant: log in to Navattic in a normal browser window
capture "<url>" --id <name> --guide|--demo [--reference]  authorized Navattic flow → validated inbox/guides/ or inbox/demos/<name>.har (one flag required; --reference: demo + import, evidence)
knowledge                                install / update product documentation from knowledge-updates/; else status
tidy [--apply] [--clear-cache] [--originals] [--compact] [--expand <folder>.packed]   list / archive leftovers, compress original HARs, pack set-aside archive folders (verified); cache size
cache [--evict | --clear [type…]]        shared cache: size and budget per type (guide-screens, pack, render, memo); evict to budget; clear
recording list | archive|restore|verify <id> [--demo]   processed recordings: archive (packed, verified, heavy files removed), restore, verify
guide discover <recording> [--steps a-b | --apply | --private-check [--fix]]   task outline, detail, catalog validation (G3)
guide tasks ["<words>"] [--from <recording>]   list the catalog's tasks and shared subtasks, ranked by your words
guide new --task "<words or id>" [--id <guide>] [--from <recording>]   create a Guide Reference from a catalog task
guide brief <id> [--update-source]       G2 authoring brief of a Guide Reference (_internal/authoring/brief.md)
guide build <id> [--check] [--update-source]   validate and build references/guides/<id>/guide.html (Coach; report.md)
guide compose list [--json]              composition view of every Guide Reference (task, chapters, prerequisites, catalog relations, tasks without a guide)
guide compose check <outputs/guides/…/g> validate a guide plan (request.json) and print it for approval; writes nothing
guide compose pack <outputs/guides/…/g>  approved plan: verify and pin its references, write the authoring and context packs
guide compose context <outputs/guides/…/g> [--all]  rewrite the context pack (input of the business context) of a pinned plan (--all: every task in full; otherwise an existing context details only new or changed tasks)
guide compose build <outputs/guides/…/g> [--check]   validate the pinned references and the connecting text, write the composed guide.html
guide compose build <outputs/guides/…/g> --check --fast   the guide context checks only (about a second; while authoring; the full check is still required)
guide outputs ["<words>"] [--json]      guide outputs: search, state, revision, customer, context, references (pinned vs current)
guide output show|history <outputs/guides/…/g>   one guide output in detail / its revisions
guide output refine <…/g> --request "…" [--task n|id]… [--steps a..b]   prepare a refinement of a guide output (work copies + brief)
guide output refine <…/g> --apply [--check] | --discard   validate (--check, files restored) / promote after a validated build / drop
guide output rollback <…/g> --to rNNN   restore a revision and rebuild it with full validation
guide output archive <…/g> · guide output restore <archive/…/g>   move a guide output to archive/<date>/ (refused while a refinement is pending) / move it back
library "<words>" [--guides|--demos]    ranked discovery over both reference kinds, plus recorded tasks without a Guide Reference
```
Knowledge Engine (its own commands): `uv run --frozen --directory tools/informatica-kb rag verify | rollback | search "<query>"`.
Skills: `/new-recording`, `/customer-demo`, `/refine-demo`, `/demo-library`, `/interactive-guide`.

---

## Not available yet (deferred ideas; don't rely on them)
- Editing captured product text or images directly in the Studio. Use the content map in customer demos instead.
- Autoplay or pacing, intro screens and advanced step or flow settings.
- Interleaving several references in one composed demo (today: one segment per reference).
- Recordings from tools other than Navattic. Languages other than English.
- The M08 backlog (smaller files, parallel rendering, reuse of a customer world, personalization caching, branding).
- One customer context shared by guides and demos (Demo-to-Guide). Studio guide editing (G4, deferred indefinitely;
  guides are refined in plain words instead) and a command to remove a reference (guide outputs can be archived and restored).
- Combined outputs such as demos with guides or learning paths (future considerations only; no folders exist).
- Guide enhancements (approved for later, see ROADMAP.md): Presales Deep Dive (Demo-to-Guide), Intelligent Learning
  Paths, Interactive Knowledge Assessment.
- On Windows (the primary workspace since the accepted migration, MIGRATION.md): `.doc`, RTF and webarchive supporting
  documents aren't read; save them as DOCX or PDF.

*Maintenance: update this guide whenever a workflow, command or prompt pattern changes (CLAUDE.md).*
