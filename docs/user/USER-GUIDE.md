# User Guide & Prompt Playbook

Type: reference

A practical guide to every supported journey in the Product Experience Builder. You work by talking to an AI assistant
(Claude Code) in this project folder. The assistant runs the Factory Engine's commands (`node factory/factory.js …`) for
you. Each journey below says what to ask, what the assistant does, the commands behind it, where the results appear and
which approvals you give. For how the solution works inside, see the
[Solution Architecture & Capabilities Guide](../architecture/SOLUTION-GUIDE.md). For a short first experience, see
[QUICK-START.md](../../QUICK-START.md). To install: [INSTALL.md](INSTALL.md). Every capability and its maturity:
[CAPABILITY-CATALOG.md](../product/CAPABILITY-CATALOG.md).

Everything here is implemented today. Ideas that are not built are listed at the end, under "Not available yet".

## Journeys at a glance

| I want to… | Section |
|---|---|
| Install for the first time | [INSTALL.md](INSTALL.md) |
| Get ready-made content ("Sync my inbox"); set up or check a workspace, migrate an older one | 0 |
| Make, share, update, remove or retire Reference Bundles | [BUNDLE-GUIDE.md](BUNDLE-GUIDE.md) |
| Process a new recording into a Reference Demo | 1 |
| Add supporting documents or use official product knowledge | 2, 2a |
| Refine a demo in plain words (or, exceptionally, edit it by hand) | 4 (3) |
| Plan which reference fits a meeting | 5 |
| Create a Presales Demo for a customer, an industry, a use case or a product (one reference, or a composition) | 6, 7 |
| Turn a guide recording into Guide References | 11a |
| Create an Interactive Guide (with or without a customer) | 11b |
| Refine, update, roll back or archive a guide | 11b (end) |
| Validate, find, rebuild, share, tidy | 8, 9 |
| Declare that recordings belong to one organization | 11c |
| Create, refine or manage an Implementation Playbook (general, industry or customer-inspired) | 11d |
| Fix a problem | 11 |
| Look up a command | 12 |

**Contents**
0. [Workspace: set up, check, migrate](#0-workspace-set-up-check-migrate)
1. [Process a new recording and create a Reference Demo](#1-process-a-new-recording-and-create-a-reference-demo)
2. [Add supporting documents (optional context)](#2-add-supporting-documents-optional-context)
2a. [Product knowledge and Knowledge Bases](#2a-product-knowledge-and-knowledge-bases)
3. [Edit a demo in the Studio (exceptional)](#3-edit-a-demo-in-the-studio)
4. [AI refinement of a demo after editing](#4-ai-refinement-of-a-demo-after-editing)
5. [Presales planning: which reference fits?](#5-presales-planning-which-reference-fits)
6. [Create a Presales Demo](#6-create-a-presales-demo)
7. [Combine references in a demo (composition, with your approval)](#7-combine-references-in-a-demo-composition-with-your-approval)
8. [Validate a demo or guide](#8-validate-a-demo-or-guide)
9. [Manage: find, rebuild, share, look, tidy, archive](#9-manage-find-rebuild-share-look-tidy-archive)
10. [Common editing scenarios](#10-common-editing-scenarios)
11. [Troubleshooting](#11-troubleshooting)
11a. [Guide recordings and Guide References](#11a-guide-recordings-and-guide-references)
11b. [Create and manage an Interactive Guide](#11b-create-and-manage-an-interactive-guide)
11c. [Organization scopes](#11c-organization-scopes)
11d. [Create and manage an Implementation Playbook](#11d-create-and-manage-an-implementation-playbook)
12. [Command reference](#12-command-reference)
13. [Not available yet](#not-available-yet)

**Tips that apply to every journey**
- **Names:** any unique part of a demo's or guide's folder name works, e.g. "stc", "customer-360",
  "emirates-nbd/steward".
- **Analysis first:** add "planning only" or "don't generate anything yet" to get a proposal first.
- **Nothing is deleted.** Replaced edits go to `edits/history/`, every validated guide build is a kept revision, and
  everything set aside goes to `archive/<date>/` of the workspace.
- **Approvals are yours.** The assistant asks once for a guide task plan, a reference selection, a composition or guide
  plan, a forced regeneration, an archive or a migration. Plan and selection approvals are recorded by the engine with
  your own words (`approve … --statement`), the task plan by `guide plan --confirm`. It never approves for you.
- **Visual acceptance is yours.** The assistant reports automated results as technical checks only.
- **Only what you ask changes.** Reference Demos and Guide References stay unchanged when a customer deliverable is made
  from them.

**Where things are (layout 3).** The Factory has two roots: the **installation** (the Factory Engine, updated with git)
and the **workspace** (your content). The workspace is `$FACTORY_WORKSPACE`, else the `workspace` entry of
`factory.local.json`, else the `workspace/` folder inside the installation (the default). `node factory/factory.js doctor`
says where it is and which layout it has. Content moves through three stages: **inbox** (incoming), **library**
(reusable) and **experiences** (generated deliverables). A **context** is a customer, a use case, a product overview or a
learning objective; no customer is required. Inside the library and each context, one folder per **product** (or platform, such as `informatica`) keeps products
apart; `cross-product` holds what shows several. Services and modules are searchable information, not folders.
```
<workspace>/                                  workspace/ in the installation folder by default
  workspace.json                              { schema_name: factory-workspace, layout: 3 }
  inbox/demos/   inbox/guides/                incoming recordings (.pxcap) and exported Studio edits
  inbox/knowledge/                            incoming knowledge packages
  library/<product>/recordings/{demos,guides}/<id>/   imported recordings (original in original/)
  library/<product>/references/demos/<id>/    Reference Demos: demo.html, edits/ (if any), _internal/
  library/<product>/references/guides/<id>/   Guide References: guide.html, _internal/
  library/<product>/worlds/<recording>/world.json     the business world of a recording
  experiences/<context>/profile/              customer.json (a customer's public research) or context.json (an industry, use case or product), world.json
  experiences/<context>/<product>/demos/<demo>/       Presales Demos: demo.html, edits/ (if any), _internal/
  experiences/<context>/<product>/guides/<guide>/     Interactive Guides: guide.html, _internal/
  archive/<date>/<workspace path>/            set-aside items, mirroring their old place; processed packages in archive/<date>/knowledge/
<installation>/knowledge/                     ecosystems.json, products/<product>/concepts.json, runtime/ (retrieval), bases/<id>/ (installed Knowledge Bases)
```
A guide for a customer goes into the customer's context (`experiences/riyadh-municipality/informatica/guides/<guide>/`, next to its
profile); a guide without a customer gets a context of its own (`experiences/cdgc-fundamentals/informatica/guides/<guide>/`). Presales
Demos work the same way (`experiences/<customer>/<product>/demos/<demo>/`, or `experiences/retail-banking/informatica/demos/<demo>/`).
Demo and guide recordings are different in purpose and content and are kept apart; ids are unique across both. An older
workspace may still be **layout 2** (no product folders), and an older installation **layout 1** (`recordings/`, `references/`, `outputs/` and `customers/<slug>/customer.json` in the
installation folder, no `workspace.json`); every command works on it, `doctor` warns, and section 0 explains the migration into
`workspace/`. Paths in this guide are layout 3 and relative to the workspace. Every reference and output folder also holds a
`manifest.json` (id, kind, revision, entry file hash and what it requires). Logical ids name items independent of their folder
(`recording:<kind>/<id>`, `demo-reference:<id>`, `guide-reference:<id>`, `customer:<slug>`, `demo-output:<context>/<demo>`,
`guide-output:<context>/<guide>`).

---

## 0. Workspace: set up, check, migrate

| | |
|---|---|
| **When** | First installation, a new machine, a second workspace, or moving an older (layout 1) installation into `workspace/`. |
| **Prepare** | The Factory installed from git ([INSTALL.md](INSTALL.md)). |
| **Approvals** | Applying a migration (after you read the dry run and made a verified backup). |

**Ready-made content.** Put Reference Bundles (`.pxbundle`) into `inbox/bundles/` and Knowledge Packages (`.kb.zip`) into `inbox/knowledge/`, and say "Sync my inbox." Your library follows
each bundle: new and updated references are installed, those no longer in it archived, identical ones skipped; you are asked only before one of your own is replaced (your demos and
guides keep the version they were made from). "Remove the … bundle" or "Remove this reference" takes content out (archived), "Restore …" brings it back. Waiting recordings are listed for you to
confirm. Details: [BUNDLE-GUIDE.md](BUNDLE-GUIDE.md) section 2.

**Prompts**
> "Is everything ready?" · "What can I do?" · "Where was I?" · "I'm new here." (a short overview: `doctor --summary`)
> "Get started." / "Continue the setup." / "Add MuleSoft." (skill getting-started; a new computer: the one command in INSTALL.md)
> "What's on the Hub?" · "Show me the Marketplace." · "What's available for MuleSoft?" · "Get the AI governance bundle." (skill marketplace: the live list from
> GitHub, installed ✓ and available to download numbered; reply with numbers, a product, a type or *all*; Claude installs them and continues)
> "Sync my inbox."
> "Set up a new workspace in <folder> and use it."
> "Check the workspace." (runs `doctor`)
> "Show me what migrating to the new layout would change." (the dry run; nothing changes)

**The Marketplace (on demand).** Ask what is on the Hub and Claude reads the live list from GitHub: what is installed (✓, with updates) and what can be
downloaded (numbered, with its contents and size), your products first. Choose any number of items by their numbers, a product, a type or *all*;
Claude installs them and carries on. Asking what is available while creating something ("I want to create a new demo. What's available?") shows the installed and downloadable references first, in one table to choose from, before any other question. A request that needs something you don't have works the same way: Claude uses your installed content first,
and only when a reference or a product's Knowledge Base is missing does it check the Hub and offer it (once) before continuing your request. Answers
that rest on a Knowledge Base wait until it is installed. The Hub is never read on a schedule and nothing announces new content.

**Commands** (`node factory/factory.js …`)
- `start` (the guided setup's checklist: Setup, Configure, Create, and the next step; `--products`, `--bundles`, `--capture` record the choices, `--loaded` that Capture shows in the browser), `get` (what can be installed, by product, and what is installed here; a list checked in the last 10 minutes is reused, `--refresh` asks now), `get knowledge <id>`, `get bundle <id>`, `get capture <browser>`: content straight from where it is
  published, verified and installed (docs/contracts/distribution.md). Usually Claude runs these for you.
- `update` (the plan; nothing changes), `update --apply --to <commit> --approve <code> --statement "<your words>" [--prefer new|mine]`, `update --undo [--force]`, `update --check`: the Builder's own
  updates (the assistant runs them; skill maintain-installation). An installation from before the update command: `git fetch origin`, then
  `git show origin/main:factory/update/bootstrap.js | node -` (MAINTENANCE.md, "Update the Builder").
- `doctor --summary [--json]`: a readiness overview in about a second, read-only and without network: the Builder's version (the newest entry of `CHANGES.md`, the list
  of what's new), the installation (Node.js, the browser engine, product documentation), what the library holds, what is waiting in the inbox, your latest deliverables, the
  Product Experience Capture version of your newest recording, what you can make and the easiest next step. The full check is `doctor`.
- `init [<folder>] [--use]`: creates an empty layout 3 workspace (in the active workspace folder, `workspace/` by default, or in
  `<folder>`) and checks Node.js, Chromium and the optional Knowledge Bases. `--use` records the folder in
  `factory.local.json` so every later command uses it; without it, set `FACTORY_WORKSPACE` yourself. It refuses a folder that
  is already a workspace or holds layout 1 content. For a workspace elsewhere choose a folder outside the installation folder.
- `doctor [--fix] [--json]`: checks the layout, that every stored reference resolves, the recording contract, the item
  manifests and the product concepts. It reports errors (something is broken) and warnings (something is outdated, such
  as a layout 1 workspace, a customer world version 1 or missing manifests). `--fix` only writes missing or outdated item
  manifests. A reference copied alone into another workspace shows up as exactly the world or concepts it still needs.
- `workspace migrate [--apply | --undo]` on a layout 2 workspace: the move into product folders. The dry run lists every folder move; nothing inside a folder changes, no id,
  revision or approval changes, and `--undo` reverses it. Every recording's products must be confirmed first. Run `doctor --fix` afterwards.
- `workspace migrate [--apply] [--json]` on a layout 1 installation: moves a layout 1 installation's content into `workspace/` (layout 2). **Without `--apply` it is a dry run**:
  it lists every folder move, every stored reference that becomes a logical id, the product concepts copied into the
  installation, the customer worlds upgraded to version 2, and any conflict; nothing changes. Read it first. Make a
  verified backup of the workspace (yours to make) before `--apply`. `--apply` writes a journal in
  `_migration/journal-<date>.json`, rewrites the stored references by exact string replacement, moves the folders and
  writes `workspace.json`. It never rebuilds a deliverable; accepted `demo.html` and `guide.html` files are moved, not
  rewritten. Customer worlds version 1 are kept in `_migration/`. A later rebuild can differ from the old file only by
  embedded stored-path strings.
- `approve <folder> --statement "<your words>"`: the assistant runs this after you approve a guide plan or a customer
  demo selection. The engine records the approval with the exact items and revisions it verified. You do not write
  approval files.
- `sync`: installs the waiting Knowledge Packages and Reference Bundles, lists waiting recordings, says what is ready.
- `import` and `recording classify` take `--products "<product>:<service>,…"`, the products you confirmed. A service of a known product that the registry does not list yet
  needs its name, `--products "informatica:data-quality=Data Quality"`: it is registered then, for every later recording. Without a name it is refused.
- `import` takes `--authorization "<statement>"`: a short note that you are authorized to use the recording
  (for example who permitted it). It is stored in the recording's provenance. The assistant asks you when it is missing;
  state it truthfully.

**Updating the Builder.** Say "Update my Builder" (or "Is there a new version?"). Claude shows what the new version brings and what happens to your own changes, and updates
after your approval. Your workspace is never touched; product concepts and services added here are merged with the new version; anything else you changed stays, is combined, or
is kept in `archive/updates/` before it changes; only a change that overlaps one in the new version needs your decision. "Go back to the previous version" undoes the last update
(if you worked on those files since, it stops and asks first); the five newest update archives are kept. At most once a day, at the start of a session, the Builder checks quietly whether a newer version exists (offline it stays silent); Claude mentions a new version once, after your
current request. Details: [../contracts/update.md](../contracts/update.md).

**Moving to another machine:** copy the workspace folder, install the Factory there, point it at the folder
(`FACTORY_WORKSPACE` or `factory.local.json`) and run `doctor` ([MAINTENANCE.md](MAINTENANCE.md)). Updating the engine
(`git pull`) never touches the workspace.

---

## 1. Process a new recording and create a Reference Demo

| | |
|---|---|
| **When** | You have a new product journey to add to the library. |
| **Prepare** | A `.pxcap` recording of the Product Experience Capture extension (the only recording format). To add documents to a `.pxcap`, put it in a folder with a `context/` folder inside. You must be authorized to use it. Your name, e-mail address, organization and internal hostnames are replaced automatically (the report says with what); real customer data must not be in it. |
| **Do** | Put the file or folder in `inbox/demos/`, then ask the assistant. (A recording that teaches tasks goes in `inbox/guides/`: section 11a.) |
| **Approvals** | The detected products and services, and in the same question a missing authorization statement or an unclear purpose (demo or guide). Regenerating a reference that has saved edits needs your explicit OK. |

**Prompts**
> "I added a new recording to the inbox."
> "Process the inbox and create the reference demo."
> "Import the recording in the inbox as `cdgc-lineage-review` and create its reference."
> "Create the reference and also use the recording's own titles and narration." (they are left out by default)

**What the assistant does** (skill `/new-recording`)
0. Tells you which products and services the recording shows (from its web addresses and page titles) and asks you to confirm or correct them. An application it does not know
   gets the name you give it; it needs no documentation, concepts or logo.
1. Imports the recording into `library/<product>/recordings/demos/<id>/` and verifies it. Only then does it move the original into
   `library/<product>/recordings/demos/<id>/original/`. Files that could not be captured are reported.
2. Extracts the screen evidence (what is visible on every screen) and an authoring brief: the journey, screen states,
   accurate highlight targets, the product concepts the screens show, and a numbered picture of every screen.
3. A fresh AI context looks at every screen, learns the capabilities from the product documentation, plans what is new for the viewer on
   each screen, then writes the story (`factory/standards/demos/AUTHORING.md`, `NARRATION.md`). A step may highlight several elements. Mechanical clicks are silent, meaningful screens and product switches are explained; duplicate or incidental
   screens may be left out with a stated reason.
4. Validates the story against the recording, builds the reference, has it reviewed once by an independent AI context
   (`REVIEW.md`), corrects everything important (optional ideas only when they are simple and safe) and has the changed steps looked at again.
   The library metadata is part of the author's work.
5. Reports contradictory sample data (for example a term defined as a count but shown as money). A Reference Demo keeps its data as captured;
   corrections and personalization happen in the demos made from it.

**Focus Markers and notes** (optional): what you marked while recording is strong guidance for the story, with or without a note. A marked element is highlighted,
itself or through its own area, also when it lies below the visible part of the screen (the demo scrolls to it). A note adds emphasis and scope and is checked against
the screen. Marks are not mandatory steps and never outweigh the facts: the AI may combine marks, or replace or leave one out for a reason the evidence supports (being
off screen is not one), and says so in its plan. The build check warns about every reachable mark that no step highlights, and the independent review lists every mark
with how it was used. A Customer Demo made from the reference inherits them. In a guide recording they inform the tasks and learning points. Without marks, everything works as before.

**Faster:** start a new conversation for each new Reference Demo. A long one is sent again with every message, which costs time and tokens; nothing is lost, because the
assistant reads the state from the project.

**Commands behind it:** `inbox` → `import <file> --id <id> --products "<product>:<service>,…"` → `reference <id>` → AI author (`reference <id> --check`) → `reference <id> --generate` → `reference <id> --review`.

**Results**
- `library/<product>/references/demos/<id>/demo.html`. The reference keeps its own copy of its screens, so its recording can later
  be archived (section 9).
- A plain playback of the recording as captured is built only when asked for: `rebuild <id>` writes `library/<product>/recordings/demos/<id>/demo.html`.
- The author's brief is `brief.md` (compact); `brief-full.md` next to it holds every detail and the full-size picture of each visit, for when a visit needs more.

**Review and next:** play the demo (story order, narration, highlights, clicks, missing icons). Ask for changes
in words (section 4). The reference now appears in the customer library.

---

## 2. Add supporting documents (optional context)

| | |
|---|---|
| **When** | You have a demo script, readiness guide or product documentation that explains the journey's intent or terminology. |
| **Prepare** | PDF, Word, RTF, HTML, text or Markdown files. For a new recording, put them in a `context/` folder inside the recording's folder, next to the `.pxcap`. For an existing recording, any folder works. On Windows, use PDF, DOCX, ODT, HTML, text or Markdown (old `.doc` and RTF files are read on macOS only: save them as DOCX or PDF). |
| **Approvals** | A reference with Studio edits is not regenerated without your explicit OK. |

**Prompts**
> "I added a new recording with a context folder to the inbox; create the reference."
> "Add the documents in <folder> to the <recording> recording."
> "Regenerate the reference using the supporting documents I added."

**What the assistant does** (`factory.js context <id> [<folder>]`, then the reference steps of section 1)
- Keeps the documents unchanged with the recording and extracts their text once.
- The AI uses them for terminology, messaging and value. The screens stay the source of truth, and differences are noted
  in `context-notes.md`.

**Results:** the documents and their extracted text are kept with the recording
(`library/<product>/recordings/demos/<id>/context/`); after regeneration, `library/<product>/references/demos/<id>/`.

**Review and next:** compare the terminology and value statements with the documents.

---

## 2a. Product knowledge and Knowledge Bases

Official product documentation comes as **Knowledge Bases**, one per product or platform (today Informatica and MuleSoft), searched on this computer without internet. A separate
project, Product Experience Knowledge, prepares them and exports each as one file, a **knowledge package**. Here you only drop that file into the inbox. There is nothing to do
per demo or guide: the assistant uses the Knowledge Base of the demo's or guide's own product, together with web research, the recording,
its supporting documents and its own reasoning. A product without a Knowledge Base works too (architecture: SOLUTION-GUIDE 2.1.8; contract: `docs/contracts/ecosystems.md`).

### Using product knowledge
| | |
|---|---|
| **When** | Whenever you want precise, current product explanations: technical depth, correct capability names, industry relevance, composition bridges, "does it support…" questions. |
| **Prepare** | Nothing. Knowledge Bases are optional: without it, the assistant uses web sources and the screens. |

**Prompts**
> "Use the official documentation to make chapter 3 of <reference> more precise for a technical audience."
> "What does the documentation say about survivorship in Customer 360? Is it shown in any recording?"
> "Check the latest release notes and docs: is CLAIRE GPT available for data discovery, and since which release?"
> "Make the lineage narration of the DEWA demo relevant to utility regulators, using official docs and public sources."
> "Which sources did you use for the stc demo's product explanations?"

**What happens**
- **Sources:** the assistant and its authoring subagents search the installed Knowledge Base of the product in question
  where it helps, never another product's, and combine it with web sources and reasoning (`factory/standards/shared/PRODUCT-DOCS.md`).
- **The screens decide what is shown.** Narration carries no citations.
- **Sources are recorded:** they go in `product-docs.md` (a reference's `_internal/intelligence/`, a customer demo's
  `_internal/customer/`). Open it to see what was used.

### Adding or updating a Knowledge Base

| Step | Where | What you do |
|---|---|---|
| 1 | Product Experience Knowledge | Change the sources, sync, test and export: `kb sync <id>` (`--preview` first), `kb test <id>`, `kb export <id>` → `dist/<id>-v<N>.kb.zip` |
| 2 | You | Copy that file into `workspace/inbox/knowledge/` (for a colleague: send it; it holds the full text of the vendor's documents, so only to people who may have them) |
| 3 | Product Experience Builder | Say "Sync my inbox" (`node factory/factory.js sync`, or `knowledge` for these alone) |

- The package is checked and installed beside the version in use, which is replaced last; then the package moves to `archive/<date>/knowledge/`. Each Knowledge Base is updated on its own.
- A refused package stays in the inbox, with the reason, and nothing changes. The same package again does nothing.
- Open sessions use the new version at their next search. Existing demos and guides don't change; ask for a refinement if one should benefit.
- After a new version, `doctor` may say "registry …: review the registry". That is for the maintainer: the built-in list of products and services is checked against the new
  documentation (docs/contracts/ecosystems.md, Maintenance). Everything keeps working meanwhile; a product that is not on the list yet is still imported and used.

### First time on a computer
Install `uv` (docs.astral.sh/uv), put the packages into `workspace/inbox/knowledge/`, run `node factory/factory.js setup` (internet once), restart Claude Code and approve the
`product-knowledge` server when asked. Everything: [MAINTENANCE.md](MAINTENANCE.md), "Knowledge Bases".

### More prompts
> "Which product documentation is installed?" · "Is the MuleSoft documentation installed?"
> "Go back to the previous version of the Informatica documentation."
> "Why wasn't my knowledge package installed?"

### Troubleshooting
| Symptom | Cause and fix |
|---|---|
| "NOT installed … is damaged" | The file was damaged on the way. Copy it again. |
| "NOT installed … older than what you have" | To go back, ask for it (`knowledge rollback <id>`) and remove the package from the inbox. |
| "the knowledge runtime is not set up" or "not ready" | Run `node factory/factory.js setup`; when it says a file is in use, close Claude Code first. |
| `product-knowledge` missing, or "failed to connect" | Run `setup`, restart `claude`, approve the server, check `claude mcp list`. Authoring does not need the server. |
| "no Knowledge Base for …" | That product has none here. The assistant uses web sources; it never uses another product's. |
| Search finds nothing useful on a topic | The topic may not be in the installed guides. The assistant then uses web sources. Add the document in Product Experience Knowledge if it matters. |

---

## 3. Edit a demo in the Studio

**Exceptional.** You are the reviewer: changes are normally made in words (section 4). The Studio is built only when you ask.

| | |
|---|---|
| **When** | You explicitly want to edit a demo by hand. |
| **Prepare** | Ask "Open the Studio for the stc demo" (`factory.js studio <demo>`), then open its `studio.html` in Chrome or Edge. |

No workflow builds the Studio. When asked for, it is placed next to the demo (`studio.html`); it is an internal tool and the
customer-facing `demo.html` contains no editor code. It uses the same player as the demo, so Preview shows exactly what
the audience sees. Its requirements and behavior are described in
[DEMO-STUDIO.md](../architecture/DEMO-STUDIO.md). Guides have no Studio: they are refined in plain words (section 11b).

**Do**
1. Edit: add or duplicate steps (⋯ menu), drag to reorder, change a step's screen, click an element to make it the
   explanation target, add beacons and outlines, and set the beacon position.
2. Check your changes with **Preview**.
3. **Save** (⌘S / Ctrl+S). The first time, choose the demo's `edits` folder; after that, Save is silent.
4. **Build demo** writes `demo.html`. The first time, choose the demo's folder. Or ask the assistant to rebuild it.
   - Safari or Firefox cannot write files: use ⋯ → **Export edits**, then tell the assistant.

**Prompts (after editing)**
> "I saved my Studio edits for the stc demo; rebuild it."
> "I exported my Studio edits." (the assistant finds the file in `inbox/demos/`, `~/Downloads` or the demo's `edits/` folder)
> "Apply my latest edits to <reference> and rebuild it without changing the narration."

**What the Factory does** (`inbox`, `rebuild`)
- Installs the newest edits revision, keeps the previous one in `edits/history/`, rebuilds `demo.html`.
- Rolls back if the edits don't fit the demo. An older or equal revision is left untouched and reported.

**Automatic scrolling:** the canvas and Preview scroll a step's targets into view the way the demo does. The target card's
"Show on screen" button scrolls the panel that holds the element, not the Studio. A target you pick lower in a scrollable
list is revealed automatically when the step is played.

**Review and next:** reload `demo.html`. New steps without text can be written by AI (section 4).

---

## 4. Refine a demo in plain words

| | |
|---|---|
| **When** | You want anything in a demo changed: the story, its length, a chapter, the wording, a highlight, the content shown. |
| **Prepare** | Nothing. (If you edited in the Studio, **Save** first: edits kept only in the browser are invisible to the assistant.) |
| **Approvals** | None; only the scope you name changes. |

**Presales Demos: refine, go back, archive** (`demo outputs`, `demo output …`)
> "Make the stc demo shorter and more executive." · "In the retail banking demo, rename the domain to Deposits."
> "Drop the data quality part of the DEWA demo." · "What changed in the stc demo?" · "Go back to the previous version."
> "Archive the old Etisalat demo." · "Restore it."

The assistant changes work copies of the demo's story and content, validates them, and only then replaces the demo. A failure
changes nothing. Every build is a revision (`r001`, `r002`, …) you can return to. The reference stays unchanged.

**Chosen steps of a Reference Demo, or of a demo with saved step edits**
> "Write the narration for the new steps in the stc demo."
> "Improve the explanations in chapter 2 of the DEWA demo."
> "I changed the elements and anchors of steps 5–9 but left the text; rewrite their titles and narration for the new elements."
> "Step 12 should highlight the lineage graph instead." (Highlights change only when you ask. "Highlight both rows" works too.)
> "Make steps 3 and 4 shorter and more executive."
> "Rename chapter 3 to reflect data quality."

**What the assistant does** (skill `/refine-demo`; commands `inbox` → `refine <demo> [--missing | --steps 3,4 | --chapter 2] [--targets]` → AI → `refine <demo> --apply`)
1. Prepares a brief: the whole storyline, the steps in scope, their selected elements and the screen knowledge.
2. The AI writes `refinement.json`, following `factory/standards/demos/REFINING.md` and `NARRATION.md`.
3. Applies it as a new edits revision (the old one stays in history), refuses changes outside the scope, and rebuilds.

**Results:** the same demo folder, with a new revision in `edits/`.

**Review and next:** reload `demo.html`. To undo, ask "restore the previous edits revision of <demo>".
Every earlier revision is kept in `edits/history/`, and the assistant reinstates it as a new revision (there is no
one-click undo command).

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
> "Propose an end-to-end storyline for a bank covering discovery, governance and MDM. Planning only; don't generate anything."
> "For a 20-minute executive demo, which steps of <reference> would you keep?"
> "Does the platform support hierarchy management in Customer 360, and do we have a recording that shows it?"

**What the assistant does** (`library "<words>"`, `customer library --brief`)
- Reads the library (scenarios, capabilities with their depth, versions of the same recording).
- Shortlists from the library, compares the suitable references concisely (storyline, capability coverage and depth,
  unique and overlapping content, audience fit, limitations) and recommends one reference or a composition plan
  (section 7), with the reason.
- Answers product questions from the official documentation (section 2a) and current web sources such as release notes
  and product pages. It separates what the product supports from what a recording can show.
- Says plainly when nothing covers a request ("no captured journey covers Product 360 for banking") and suggests what to
  record.

**Results:** an answer in the conversation. Nothing is written.

**Review and next:** agree the reference or plan, then ask for the demo (section 6 or 7).

---

## 6. Create a Presales Demo

| | |
|---|---|
| **When** | You need a demo for a customer, an industry, a business use case or a product capability. **A customer is never required.** |
| **Prepare** | Nothing is required. The assistant asks the four questions below, in order, as selectable options, and skips what your request already answers. |
| **Approvals** | One demo brief: context, references, what is covered, experience type, storytelling style, length and limits (always, even if only one reference fits or you named it). |

**The questions** (say any answer in your request and it is not asked)
| Question | Options |
|---|---|
| 1. **Who is this demo for?** | Customer-specific (then its name) · Industry-specific (then the industry) · Generic Demo |
| 2. **What would you like to demonstrate?** | Select from the Reference Library (then pick one or more references) · Describe what I want to demonstrate (objectives, products or capabilities; the assistant finds the references) |
| 3. **What type of demo experience do you prefer?** | The four in the next table |
| 4. **How would you like to present the story?** | Persona-led (give the persona and scenario, or let the brief propose them) · Product-led · Use Case-led |

Optional, when you want to add them: duration, website, anything else that matters. You can also ask for a recommendation in your own words.

| Experience type (mode) | What you get |
|---|---|
| **Full Product Journey** (Standard) | The complete reference journey with every click; your customer's names and data. Narration and highlights may adapt to the customer and the storytelling style. Several references: each in full, joined by a bridge |
| **Executive Overview** | Outcomes, trust and decisions; shorter |
| **Business Demonstration** | What each capability does in daily work |
| **Technical Deep Dive** | How it works, as deep as the recording |

Name one in the request ("a Standard demo for …") to skip the question. The duration shortens the last three; a Standard demo keeps its length.

**Prompts**
> "I want to create a demo." (the assistant asks the four questions)
> "Create a demo for Etisalat, for their CDO and data leadership, about 20 minutes."
> "An Executive Overview for Almarai, persona-led: Ahmed, a dairy range manager, has to decide which products to keep."
> "Create a demo for retail banks." (an industry: no customer questions)
> "A demo about tracing where a reported number comes from, for business users." (a use case)
> "Show what the data catalog can do." (a product: neutral, no industry research)
> "A Standard Customer 360 demo for Al Rajhi Bank." · "Now an executive version, 10 minutes."
> "Make a persona-based demo for Emirates NBD's data stewards on regulatory reporting."
> "Generate a personalized Customer 360 demo for Al Rajhi Bank using the latest revision of <reference>."
> "Compare the governance references for a retail data team and recommend one before generating."
> "Use <reference> instead." · "Combine <reference A> and <reference B>."
> "Create a technical demo of lineage for DEWA, no time limit; website dewa.gov.ae."
> "Build an executive demo for stc, 10 minutes, focus on trusted revenue data; avoid data quality details."

**What the assistant does** (skill `/customer-demo`, `factory/standards/demos/CUSTOMER-DEMO.md`)
1. **Research:** public, reliable sources, saved in `experiences/<slug>/profile/customer.json` and reused by all of that
   customer's demos and guides. Facts are kept apart from assumptions. For an industry or use case it researches typical
   challenges and terms only as far as the story needs; for a product demo it uses product knowledge only.
2. **Demo brief (always):** lists what the demo must answer, how far each reference covers it (a full journey, a glimpse, missing), and proposes the storyline and
   one reference or a composition, with the reason, the length and the limits; you approve. You can pick another or ask to combine. Generation uses exactly the approved references and
   revisions; if a reference changes before generation, it asks again.
   Before the brief it asks one question: whether to include related interactive guides. With Yes, the brief names the ones it chose.
   The brief also proposes the regulatory and business frame (keep the recorded one, add a local or international one, or adapt to it) with its sources, and says which
   facts are verified, which configuration is illustrative and which scenario is invented. There is no extra question: you change it in your approval.
   **Customer-inspired, never customer-represented:** the research makes the story relevant, but the demo never shows the customer's name, its facts or statistics, or
   anything that suggests its real systems, people or policies. It shows an organization like the customer ("a global energy enterprise"), with records named by what they
   are and a persona with a first name only ("Imagine Nora, …"). The build refuses the customer's name anywhere in the demo. The opening and completion pages always carry the
   template's fixed illustrative statement; the story does not repeat it.
3. **Pack:** pins the reference revision and prepares the pack.
4. **Authoring:** Standard: the AI writes the opening, closing and bridges, and adapts words or highlights where that helps the story. Other modes: it decides the point of every capability for the audience, then adapts
   highlights, words and coverage. Always a content map. The content map makes
   coherent, illustrative datasets, terms, people and values, consistent with the context's other demos and guides. A second demo on the same recording starts from
   the first one's names and values; say "use the names of <demo> for this customer" to choose whose (`customer adopt <demo>`).
   Product UI stays unchanged; what a customer can configure in the product (for example custom attributes or roles) is adapted to the frame only when the product
   documentation says it is configurable.
5. **Build:** validates, personalizes the captured screens, checks the content, and builds.
6. **Review:** one independent review of what differs from the approved reference, with one correction round.

7. **Interactive guides (only if you said Yes):** chooses them by what each screen shows, personalizes them all in one run in the customer's world, and puts them inside `demo.html`.

**Explore How, in the demo:** where a guide helps, a small book button appears beside the step number (key `G`). It lists the guides for that moment; the menu lists all of them. A guide opens over
the demo; **Back to demo** returns to exactly where you were. Everything works offline. The guides also work alone, from `experiences/<context>/<product>/guides/`.

> "Create an executive demo for Almarai with related guides." · "Add interactive guides to the Almarai demo." · "Remove the guide about systems from this demo."

**Commands behind it:** `customer library [--brief | --only a,b]` → `approve <demo folder> --statement "<your words>"` →
`customer pack experiences/<context>/<product>/demos/<demo>` → AI → `customer build experiences/<context>/<product>/demos/<demo> [--check]`.
`--check` takes a few seconds and writes `check.md`; the report (`report.md`) lists the configuration adapted (with its basis) and the texts on shown screens that still read in the
product's source world (a list to review, not an error). `customer find <demo> "<words>" [--shown] [--screen S<n>]` shows where a text appears (screen, captured and personalized text, shown or not).
`customer fix <demo> <corrections.json>` applies a review's corrections in one go: it finds each text, changes it where it belongs and runs one check. A demo keeps its identifiers across rebuilds.

**The reference's business world (faster customer demos).** Each Demo Reference has its recorded world prepared once, right after the reference is generated: every
business name and text of its screens, hidden ones included (`node factory/content/world.js --recording <id>`, then `--check`; the new-recording skill does it). A customer
demo then translates that world instead of searching the screens. The brief settles a few core names and says, in one line, which core business areas
the demo's inventory will show. After your approval the assistant plans the whole **industry portfolio** once: a name for every record of the inventory
(use cases, agents, models, systems, data sets) in the customer's or industry's core business, keeping what each record is (its risk, its stage), with
generic functions such as HR or finance as a credible minority, plus the shared technical names and people. The world is divided by record into parts (one
for a small world, at most five), and one author per part rewrites its records whole for that plan, side by side with the story author; a record the plan
renames must be rewritten whole, never only renamed. Configuration that carries the recorded regulation or business model is adapted when the approved frame says "adapt". The build refuses a
demo that leaves a text carrying the recorded world (its organization, industry or adapted frame) on a shown screen without saying why; texts that fit any
customer may stay and are listed for review. `customer pack` stops when the world is missing and names the command; `--without-world` continues the old,
slower way. The world travels with the reference in bundles; its optional `frame_terms` (the recorded frame's vocabulary) can be added later without
changing the reference.

**Faster customer demos from the same reference.** While you answer the discovery questions, the assistant prepares the chosen reference in the background
(`customer prepare <reference>`, once per reference; about a minute, and nothing the second time), so the pack after your approval takes seconds. This also
applies to references installed from a bundle, without making the installation slower. Names that several authors would otherwise each invent (a partner
or brand from the recording, a family of data set or pipeline names) are part of the industry portfolio, decided once before authoring, so every screen uses the same one. A demo's
later builds keep the context's names current after a review correction.

> "Prepare the business world of the AI governance reference."

**Results** in `experiences/<context>/<product>/demos/<demo>/`:
- `demo.html`;
- `_internal/customer/report.md`: what was personalized, changes against the reference, omitted steps, jumps, data findings, assumptions, content kept as captured and
  limitations.

**Review and next**
- Play the demo and read the summary the assistant gives (from `report.md`). Look especially at names or industry terms
  that remain, data images, charts (image charts keep their captured content) and narration that should mention the
  customer's context. The build now refuses a replacement that would change the product's own labels ("Product 360" stays
  "Product 360") and a picture of the recorded world that nobody decided on: each such picture is blanked or kept on purpose
  with a reason. A customer demo's context also forgets mappings that the demo's latest build no longer uses.
- Ask for changes in words (section 4). You don't need a new generation.

---

## 7. Combine references in a demo (composition, with your approval)

| | |
|---|---|
| **When** | Two references matter to the customer, complement each other and tell one story, e.g. governance and customer master data. |
| **Prepare** | Same as section 6. |
| **Approvals** | The composition plan (it also confirms the references). |

**Prompts**
> "Generate an end-to-end demo for a bank: discovery, marketplace, governance, lineage, data quality, golden records and relationships."
> "Which references would you combine for that? Show me the composition plan only."
> "Approve the plan as proposed."
> "Approve, but leave out the collaboration chat and keep lineage short."
> "Don't combine; use only the MDM reference."

**What the assistant does**
1. Presents a **composition plan** and waits for your approval. The plan covers the references in story order and why each
   one; the capabilities included and excluded; the storyline with bridges at each product switch; the persona; and the
   limitations. In particular, bridges can't claim an integration the screens don't show.
2. Only after your approval does it build one demo. Each reference contributes one segment (Standard: the whole reference; other modes: the relevant
   beats), there is one persona and terminology, the demo owns its copy of the screens, and the references
   stay unchanged.
3. The build warns about orphaned lead-ins and repeated explanations.

**Results:** as in section 6. The report has a Composition section.

**Review and next:** watch the bridges and the steps around them (a lead-in to an omitted beat, or two neighbouring steps
making the same point). Ask: "Steps 22–23 repeat; step 52 looks orphaned; fix it without changing the references."

---

## 8. Validate a demo or guide

| | |
|---|---|
| **When** | After any build, before presenting, or after a player update. |

**Prompts**
> "Check the <demo> demo."
> "Check <demo> at 1280x720 with focus zoom."
> "Run a quick check on all Al Rajhi demos."
> "Check the Create Policy guide and the composed governance guide."
> "How long did validation take today?" (the assistant runs `factory.js metrics`)
> "Include a performance report for this generation." (a standard part of every Demo and Guide QA cycle)

**What the Factory does** (`factory.js check <name|path> …`, read-only; several targets run in parallel, `--jobs N`)
- Plays every step offline and waits for each step to settle (a step that does not settle in time is reported as a failure).
- Guides (Guide References and composed guides) get one complete suite in the same walk: runtime checks, the Coach's panel
  and semantic checks (examples, highlights, no raw bold) and its interaction journey (keys, Contents drawer, appearance
  and persistence, task and completion pages, narrow widths).
- Demos report, for every step: an explained element that is not in view, a screen that doesn't load, a missing target, a narration card outside the window, over the next
  control or pointing nowhere, a missing beacon, a wrong step number, script errors and attempted network requests. A short journey then tries
  clicking, Next, a wrong click, typing, the menu, the settings and a deep link.
- Opens the Studio, where one was built, and confirms that it lists the steps.
- Looks inside the built file for hidden content that must not leave the Factory (browser-extension filter lists, recorded addresses, removed
  pictures). A demo or guide built before 2026-12-10 is reported until it is rebuilt (`factory.js rebuild <name>`); its look does not change.

Customer builds also check their story in a few seconds while the assistant fixes it (`customer build … --check`), including names that no screen shows and
names that would still be on a screen. `_internal/customer/check.md` lists what the screens will show.

**How much is checked (validation tiers).** The assistant validates by the scope of a change: a content change (story,
guide text, composition text) needs only the build check, which uses no browser; a player, runtime or template change
runs `check` on representative guides and demos; milestone acceptance runs the full set and then asks for your visual
review (Solution Guide 6.2). Checks are never weakened to save time.

**Repeated checks are fast (incremental validation).** Nothing that is unchanged is checked twice: `check` reports a demo
or guide whose built page, browser and Factory code are unchanged since it passed as "result reused" in under a second
(say "check it again from scratch", or add `--force`, to walk it anyway). After a change to a demo, `check` walks only the steps whose content, screen or
neighbours changed ("71 steps: 3 walked, 68 unchanged since they passed") and the journey only when the shell, the chapters or the navigation changed; a full
walk (`--force`) gives the same result. A heavy demo (over 20 MB) is walked with two pages at a time (`CHECK_PAGES=n` sets another number); a guide `--check`, build, refinement apply or
composed build reuses the evidence and, when nothing changed, the whole validation ("Validation reused"). Any edit or
Factory code change validates again automatically; failures are never reused (Solution Guide 6.3).

**Review and next:** fix the reported issues. Older demos and guides often only need a rebuild to adopt player fixes (an
older build is checked with the earlier fixed waits, so it takes longer; the output says so). Then do your own visual
review. A clean check is not visual acceptance.

---

## 9. Manage: find, rebuild, share, look, tidy, archive

**Prompts**
> "What demos and guides do we have?" · "Where is the latest Emirates NBD demo?"
> "Which references can I use for customer demos?"
> "Rebuild the stc demo." · "Rebuild all demos." (re-applies saved edits; never re-runs AI)
> "Apply this look (appearance file) to the stc demo." (export the look in the Studio's Demo tab first)
> "Clean up the workspace." (shows a list first, then moves items to `archive/` once you agree)
> "How big is the render cache? Clear it." · "How much space does the cache use?" (`cache`: each cache type, its size and
> budget; `cache --clear` removes derived data safely)
> "Archive the recording cdgc-glossary-hierarchy." (`recording archive <id>`: packed, verified by a full reconstruction, then the heavy files are removed; its references keep working. For a demo recording, its Reference Demos first get their own copy of the screens)
> "Restore the recording cdgc-glossary-hierarchy." (`recording restore <id>`; needed only to create new Guide References from it)
> "Pack the old archive folders." (`tidy --compact`: each `archive/<date>/<item>` becomes a verified, much smaller `.packed` folder)

**Share a deliverable and open a step.** A `demo.html` or `guide.html` is one self-contained offline file: send or present
that file. `<file>.html#step=<step id>` opens it at a given step (an unknown id opens the start); step ids are stable across
rebuilds (contract: `docs/contracts/addressing.md`). Pages built before the closure adopt deep links at their next
rebuild. Appearance parameters (`?mode=dark`, `?accent=2b62d4`, a color without `#`) can be added.

**Present a demo.** Click the control the beacon points at, or use Next and the demo performs the click.
- Keys: → / Space next, ← previous, C menu, H narration on or off, Z focus zoom, F full screen, Home start again.
- A click anywhere else is harmless: the demo brings the step's view back and shows where to click.
- The ring shows the step number (use it when you ask for a change: "shorten step 12") and opens the menu: chapters, narration, focus zoom, and
  Display (light or dark, accent, screen fit). Drag it out of the way if needed. The menu's *Interactive guides* entry stays off for now.

**Results**
- `status`: demo and guide recordings, Reference Demos, Guide References, customer demos and guides, with edits revision
  and whether it needs a rebuild. `doctor` checks that every item's manifest is present and current.
- Rebuilt `demo.html` in place.
- Tidy moves items to `archive/<date>/<workspace path>/` (mirroring where they were). Clearing the cache only deletes derived data, which is recreated on the next build.
- The cache keeps itself within its budgets automatically (least recently used first; never under a running command).
  Budgets (MB; defaults guide-screens 1000, pack 600, render 250, memo 150, about 10–20× the measured use): raise them in
  `.cache-settings.json` at the workspace root, e.g. `{ "budgets": { "guide-screens": 2000 } }`.
- An archived recording: its Guide References build, check and compose without it. Restore it to create new Guide
  References from it or to rediscover its tasks.

---

## 10. Common editing scenarios

| You want to… | Do this |
|---|---|
| Fix a typo or rewrite one tooltip | "Shorten the narration of step 7 in stc." |
| Highlight a different element | "Step 12 should highlight the lineage graph instead." |
| Add, remove or reorder steps of a demo | "Add a closing summary to <demo>." · "Remove the chat steps." · "Start with lineage." |
| Rename or regroup chapters | "Improve the chapter titles of <demo>." |
| Change accent or light/dark mode | The product's logo and brand color are applied automatically at the next build. To change the color: in the demo's menu, Display; or open it with `?mode=` / `?accent=`; or apply an appearance file: "Apply this look to <demo>." |
| Change personalized data (a name or value) | "In the Al Rajhi C360 demo, rename the customer 'X' to 'Y' everywhere." The assistant refines the demo's content and rebuilds it. |
| Remove a picture that doesn't fit | "Use the empty image state for the product photos in <demo>." (A picture that shows a record of the recorded world must be blanked or kept with a reason; the build says which.) |
| Undo the last change | "Go back to the previous version of <demo>." (`demo output rollback`) |
| Change a guide's text, highlight or scenario | Ask in words (section 11b, "Refine, update and manage"); guides have no Studio. |

---

## 11. Troubleshooting

The assistant tells you what kind of problem it is (something missing, a file of the wrong kind, a known limitation, a recording problem, a temporary failure or a defect in the
Builder) and what to do; your work stays as it is. When finishing your request would need a change to the Builder itself, it explains why and lets you choose: keep your installation
unchanged and get a short problem report to send to the maintainer (recommended), or apply a local fix, which changes your copy of the Builder and may get in the way of later
updates. Ask "Write a problem report for this" at any time; it contains no recording content or customer names. Time and usage figures ("How long did that take?") and technical details are
given whenever you ask. This session is for the Builder: for unrelated work (another application, other code), open Claude Code in another folder.

| Symptom | Cause and fix |
|---|---|
| `guide compose check`: "a guide for <customer> belongs in its context …" | A guide with a customer must be in that customer's context (`experiences/<customer>/<product>/guides/<guide>/`). A guide without a customer needs a context of its own, not a customer's. Move the plan to the named folder. |
| "no workspace set" or content not found after updating | The content is in the workspace (`workspace/` by default, or `$FACTORY_WORKSPACE` / `factory.local.json`). `doctor` shows which folder is used. An installation from before Phase 2A that keeps its content in the installation folder is read there until `workspace migrate --apply`. |
| "it shows …, so it belongs in …" (`customer pack`, `guide compose check`) | The demo or guide folder is under another product than its references. Move the folder to the place the message names. |
| The assistant doesn't see my Studio changes | They are only in the browser. Use **Save**, choosing the demo's `edits` folder, or ⋯ → **Export edits**, then ask again. `status` shows "browser only" or "needs rebuild". |
| "Edits rejected" or a rollback after installing edits | The edits belong to another demo or source version. Export them again from the right `studio.html`. |
| Import says "is not a recording" | Only `.pxcap` packages of Product Experience Capture are imported. Record the journey with the extension. |
| Blank icons or squares in a new reference | The recorder could not capture those files; the import report lists them. Record the screen again. |
| A tooltip is cut off, or a highlight sits under a sticky tab | Run "Check <demo>". If issues appear on an older demo, "Rebuild <demo>" adopts the current player. If they remain after a rebuild, report it. It is a reusable fix, and the check is extended so it's caught next time. |
| A reference name still appears in a customer demo | The report lists it under "remain". Ask: "Personalize the remaining names in <demo>." |
| A demo file is much larger than others (for example over 100 MB) | It was built before shared assets (2026-12-07), or the recording has very many large images. Ask: "Rebuild <demo>". Repeated stylesheets and assets are then stored once, and screens stay identical. |
| A step shows a ↑/↓ pill, or its click target is off-screen | The player scrolls targets into view at each step. A pill remains only when it can't: the element is hidden on that screen, or the explained element and the click target don't fit in view together (the explained element wins). Rebuild older demos first. Then choose a closer target in the Studio, or ask: "Check <demo>" to list such steps. |
| A step's click goes nowhere | The click target isn't recorded for that move, so the presenter uses Next. Ask: "Add a click target for step N if the recording supports it." |
| A customer demo story repeats itself or has an orphaned step | Ask the assistant to clean it up and name the steps. The build warns about such cases (CUSTOMER-DEMO standard). |
| Automation or check can't start the browser | The managed Google Chrome blocks automation. The Factory uses Playwright's Chromium automatically; elsewhere set `CHROME`. |
| A reference refuses to regenerate | It has saved edits. The assistant asks before forcing regeneration, because forcing replaces the story. Prefer refinement. |
| `doctor` names a missing world, concepts or manifest | A copied item lacks its dependency: copy the named world or concepts, or run `doctor --fix` for manifests. |
| A guide build stops with "source changed" | The recording or the private map changed. Review the difference; confirm with `--update-source` only when intended (section 11a). |
| Knowledge package not installed, knowledge tools missing | See section 2a, Troubleshooting. Every workflow works without Knowledge Bases. |
| The demo is slow to build the first time | The first render of each screen is measured. Later builds reuse the cache. |

---

## 11a. Guide recordings and Guide References

An interactive guide teaches one task on recorded screens. A smart cursor shows where to click. The learner clicks the
control (or presses → / Enter), and the learning panel explains what and why.

| | |
|---|---|
| **When** | You have a task-focused recording and want validated guides from it. |
| **Prepare** | A guide recording (.pxcap) you are authorized to use, put in `inbox/guides/`. |
| **Approvals** | The consolidated task plan (once per recording); any skip or replace of a task that may duplicate an existing guide. |

A **Guide Reference** (`library/<product>/references/guides/<id>/`) is a validated guide that is built once and reused: its
`guide.html` plays directly, and its folder holds the workflow, learning steps, educational content, anchors and sample
values. It is made from a **guide recording** (`library/<product>/recordings/guides/<id>/`).

**Prompts**
> "Import the guide recording in the inbox as `cdgc-glossary-tasks`."
> "Find the tasks in cdgc-glossary-hierarchy." · "What guides could we make from that recording?"
> "Create a guide for creating a glossary domain."
> "Regenerate the business term guide with a finance example." · "Why is step 9 grouped with step 8?"
> "The role X in the recording is custom: correct the guide."

**What the assistant does** (skills `/new-recording`, `/demo-library`; standards `factory/standards/guides/TASKS.md`, `GUIDING.md`)
- **Import:** `inbox` → you confirm the products → `import <file> --id <id> --products "…"` (a guide recording is imported only). The products and services of Informatica and MuleSoft
  are built in and recognized from the page titles (e.g. `informatica:data-quality`, `mulesoft:api-manager`); an application that is not on the list is named once on import. A recording from outside the inbox
  must be named a demo or a guide recording; the assistant asks when it is unclear.
- **Find the tasks (once per recording):** `guide discover <recording> --private-check --fix` (it replaces who recorded and where (your name, login, e-mail
  addresses at your organization's domain, organization, internal hostnames) and the real users the product shows as users (created by, owner,
  user administration). Your demo's business content stays as recorded: customer records, sample names and addresses, profiling results,
  column names. A new recording starts **cautious**: business e-mail addresses become synthetic ones of the same pattern, so counts and
  frequencies stay true. Say "this is our demo environment with synthetic data" and they stay as recorded; say a recording holds real or
  production data and names and e-mail addresses are replaced everywhere. You are asked only when the check finds signs of real people.
  Keep lists may be typed as "mrn, patient_id": each item counts, but never for a person); the AI reads the compact outline and boundary signals (return to the
  start screen, URL changes, dialogs, tab changes, "unsaved changes" style markers: a text a label gains and loses, never an object's name or a list counter) and the detail of uncertain steps
  only; it writes the task catalog and validates it with `guide discover <recording> --apply`. Result:
  `library/<product>/recordings/guides/<id>/_internal/catalog/catalog.md`: tasks with their steps, prerequisites and completion
  state, and the subtasks shared by several tasks. It is never playable. Everything the AI reads has recorded people and
  organizations replaced. If the recording changes later, the catalog is marked **stale** (shown in `status`).
- **Review the task plan (mandatory, once per recording):** `guide plan <recording>` writes `catalog/plan.md`: each task
  with its objective, steps, chapters or reused subtasks, duplicates or earlier versions and a recommended action, plus
  the steps left out. Answer in your own words ("merge T2 and T3", "split the login part", "skip the search guide"); the
  assistant applies it and shows the plan again. When you confirm, it runs `guide plan <rec> --confirm` and generates
  every guide without further questions.
- **The business world of a recording (automatic after the plan is confirmed):** the assistant writes
  `library/<product>/worlds/<recording>/world.json`: every business value the recording shows (pre-existing domains and their
  descriptions, search results, picker options, technical business names, the values entered) in one coherent fictional
  world, or kept as a product label. Every Guide Reference of the recording uses it, so a domain has the same name and
  description in every guide. The product knowledge it needs is kept once per product in
  `knowledge/products/<product>/concepts.json` (with sources) and reused by every guide.
- **Create a guide for a task, in your own words:** `guide tasks "<your words>"`, then
  `guide new --task "<words>" --id <guide-id>`. You don't need the recording or task ids. If your words fit several
  tasks, they are listed and nothing is created. Tell the assistant when the recording uses **custom configuration** (for
  example a custom role you set up): guides then teach the business concept (for example a data steward), name the role
  exactly as it appears, and explain once, at that step, that your organization defined it. They never present it as
  standard product functionality. To fix an existing guide, the assistant edits the existing content in place (no
  regeneration) and rebuilds.
- **Write the guide's content (guide intelligence):** `guide brief <id>` produces an evidence-backed authoring brief
  (every recorded interaction with its meaningful control, field row or open list, entered values, possible loading
  screens, review sections). A fresh AI context writes the guide by `factory/standards/guides/GUIDING.md` (Knowledge
  Engine and web for product facts), and repeats `guide build <id> --check` until it passes. The AI refines the sample
  values (typos, realistic and consistent names); recorded values are not simply kept. The report
  `_internal/report.md` lists how every recorded interaction is covered, the inferred actions, the sample-value choices
  and the learner steps. Then `guide build <id>` writes `guide.html`.
- **Pinned source:** a new guide is pinned to its catalog task. If the recording, the private map or the task changes,
  `guide brief` and `guide build` stop and show the difference; nothing is rebuilt against it until you confirm
  (`--update-source`). A change of the sample values (`content-map.json`) needs no new evidence: the build re-checks that
  instructions, screens and the result still agree.
- **Guide References work without their recording:** each holds its recorded screens (packed, lossless) and its slice of
  the recording, so the recording can be archived (`recording archive <id>`) once its guides exist.

**Results:** `library/<product>/references/guides/<id>/guide.html` (offline) with `_internal/report.md`. For example
`library/informatica/references/guides/create-business-term/guide.html`.

**The guide player.**
- Appearance: `?mode=dark` (or `light`, `system`) and `?accent=violet` (or `blue`, `teal`, `rose`, `amber`, or a hex
  colour such as `7c3aed`). The product's logo and brand color are applied automatically; the registered brand colors are among the accents. Your mode and accent choice is remembered in the browser; the URL wins when given.
- Keys: → / Enter next, ← back, C contents, Z focus zoom, H hide or show the learning panel, F fullscreen, R restart,
  ? all shortcuts. The appearance button (palette) changes mode and accent. `guide.html#step=<step id>` opens at a step.
- Layout (one Coach for every guide): a full-page opening (what you'll do, time, tasks and steps, Start learning,
  "Before you start"), then the learning panel on the left and the recorded screen on the right, and a full-page
  completion. The header shows the current task, its chapters and one progress counter; Contents (C) shows the whole
  structure.
- The learning panel: the step title (with segmented progress for a group of actions), a "Do this now" card with the
  action (or "Check on the screen" for a review step), "Also in this step", and **Learning Insights** below. In a group of
  actions, the group's context stays while you move through its actions. The instruction says what to do; when the value
  depends on your own requirement (a name, description, date, stakeholder or configuration choice), it says what to
  provide and the card shows the value this guide uses as **Example**. Only the control to click or check is
  highlighted. Guides whose content predates this keep working; refine one to adopt it ("Refine the business term guide
  to the current guide standards").

**Refine a Guide Reference:** "make step 5 simpler", "rename the group" → `guide refine <id> --request "…" [--steps a..b]`,
the AI edits only the work copy, `guide refine <id> --apply` validates a temporary copy, archives the previous revision in
`_internal/history/` and promotes. A failed refinement changes nothing (`--discard` drops it). Rebuild after changing its
content files: "rebuild the business term guide" or `guide build <id>` (about 10 s when the screens are cached;
`--check` validates only).

---

## 11b. Create and manage an Interactive Guide

| | |
|---|---|
| **When** | You want a guide covering one or several tasks or a learning objective, with or without a customer. |
| **Prepare** | Nothing beyond your words: the tasks or a learning objective. A customer, a business area and other instructions are optional. |
| **Approvals** | One plan, approved once (or changed). |

**Prompts**
> "Create an interactive guide for Riyadh Municipality covering how to create a Business Domain, a Business Term and a
> Data Governance Policy."
> "Build an interactive guide that teaches how to set up a glossary domain and then document a data governance policy."
> "I need to learn how to catalog our data warehouse in CDGC so business users understand its data, including data quality rules."

**What the assistant does** (skill `/interactive-guide`, `factory/standards/guides/COMPOSITION.md`, `shared/INTENT.md`)
- If you don't say whether the guide is generic or for a customer, it asks that once. It doesn't ask about audience, experience or duration, or about anything you already said.
- It maps each task to an existing Guide Reference: covered, partial (it says what differs) or **missing** (said plainly;
  nothing is invented or created).
- It plans the whole learning journey, not only the tasks you named. **Foundational tasks** that the recordings show your
  tasks depend on (for example signing in and opening Data Governance and Catalog) are included by default, unless your
  plan already covers them, your tasks don't need them, or you say so ("our learners are already signed in"); the plan
  shows why. Order: foundational tasks first, then each task after the ones it depends on (a domain before a term, a
  term before a policy).
- You see **one plan** and approve it once, or say what to change. A single unchanged reference needs no plan: you get its
  `guide.html`.
- After your approval the plan's references are verified and pinned. A reference whose sources can't be verified is
  refused and reported, never changed.
- Then the guide is built as one standalone, offline `guide.html`.

**Commands behind it:** `library "<words>" --guides` and `guide compose list` → plan written to
`<guide folder>/_internal/compose/request.json` → `guide compose check <folder>` → `approve <folder> --statement "<your words>"` →
`guide compose pack <folder>` → AI writes `_internal/context/context.json` (business context) and
`_internal/compose/composition.json` (titles and connecting text) → `guide compose build <folder> [--check [--fast]]`.
`<folder>` is `experiences/<context>/<product>/guides/<guide>/`: the customer's context for a customer guide, or a context you and the assistant name (a kebab-case name of the use case or learning objective, not a customer's) for a guide without a customer.
`library uses guide-reference:<id>` lists the guide plans that pin a reference.

**Results:** `experiences/<context>/<product>/guides/<guide>/guide.html`, for example
`experiences/data-governance-essentials/informatica/guides/data-governance-essentials/guide.html` and
`experiences/riyadh-municipality/informatica/guides/glossary-and-policy-foundations/guide.html`. Guide References, recordings and demos
are not changed.
- Each task keeps its own chapters, learner steps, recorded clicks, learning insights and sample values, unchanged.
- The guide opens with an introduction: what you'll achieve, the task list with durations, and one consolidated "Before
  you start". A task card opens every later task: what the previous task achieved and how the next one builds on it. One
  completion screen summarizes what you achieved in every task, with next steps. The header shows the current task and its
  chapters; Contents (C) lists every task and chapter. The Coach design, cursor, panel, zoom and appearance options are the
  same as in single guides.
- The assistant writes only the guide, task and chapter titles and the connecting text (introduction, task cards,
  completion) with a fresh AI context, and the build checks them. Titles follow the writing standard
  (`factory/standards/shared/WRITING.md`): Title Case for the guide, task and chapter titles; sentence case for step
  titles, instructions and explanations; product names and native UI labels keep their own capitalization. Titles may be
  rephrased for clarity and for their role in the guide, keeping the meaning and the product terms; the build lists every
  restated title for review. The guide title names what the tasks teach together, not a list of task names. "Before you
  start" lists only what you must already have, never what the guide teaches. The guide never claims that tasks from
  different recordings are linked on screen.
- If a reference changed after your approval, or no longer validates, nothing is built and you are told why.
- Guide References are checked against the same writing standard: `guide build <id> --check` lists title deviations as
  warnings. Existing references are corrected only when you ask ("apply the writing standard to the domain guide"), with
  `guide refine`.

### One business story across the guide
Every guide tells one coherent business story. The names, descriptions, people and related assets on the screens, and the
examples in the instructions, belong to one organization. The product, its options, roles and configuration, and every
recorded click stay as recorded.
- **Tasks that build on each other are one story,** with or without a customer, for any product and whatever order they were recorded in: what one task creates (a role) is what the next one uses (the group that receives it), and nothing shows before
  the task that creates it. The build refuses a guide where this is not so, unless the plan says why two tasks must stay apart. Custom roles and groups may be renamed for this; what the product supplies never is.
- **Guides without a customer:** when all tasks come from one recording with one consistent sample world and none builds on another, that world is kept (no
  extra AI work). When the tasks come from different recordings, the assistant chooses one fictional organization, or
  keeps the dominant world and fits the other tasks into it.
- **Customer guides** ("… for Riyadh Municipality"):
  - The assistant researches the customer once from public sources and saves the profile in
    `experiences/<slug>/profile/customer.json`. Later guides and demos for that customer reuse it. Say "refresh the
    research for <customer>" to update it; a refresh is offered when the profile is older than about 90 days.
  - The screens and examples use a realistic scenario inspired by that customer. All of it is illustrative sample content, never
    the customer's real data; the guide never shows the customer's name or researched facts (the check refuses the name), and no real staff are named.
  - **Everything visible changes, consistently:** pre-existing assets of the recorded tenant (home-page domains, search
    results, picker options, hierarchies, descriptions, technical business names) as well as the values the learner
    enters, and every learning field (goals, outcomes, achievements, next steps, prerequisites). A word of the recording's
    own fictional world left anywhere stops the build, so no remnants or half-translated names remain.
  - **The customer's world is reused:** a validated customer guide saves its translations in
    `experiences/<slug>/profile/world.json`. The next guide for the same customer starts from them, so the customer's
    domains and systems keep their names across guides. A guide that needs a different value keeps it in its own context,
    and the build tells you; the shared world and earlier guides never change silently. Customer preparation is not a
    separate step: it happens as part of the guide request.
- **Realistic business content:** descriptions, definitions and comments are written for what each asset is and what each
  field means, not adapted from the recording's sample text (`factory/standards/shared/BUSINESS-CONTENT.md`). The build
  refuses placeholder-like content. Names follow what the asset is: a business domain, term or metric is written as people say it
  ("Refining Operations"), a table, column or other technical identifier keeps its system convention (`crude_oil_volume`), and a
  reference id keeps its code pattern. The class comes from the product knowledge and the authors' declarations, never from a field label or
  the spelling, and the checks refuse a business name in programming form ("refiningOperations").
- **Learning text:** where the scenario adds real value, a step's learning insight gets a short scenario note ("why this
  matters here"). Goals, achievements and the completion stay about the capability, and the guide never overstates what was
  achieved.
- **The same asset keeps the same name everywhere.**
- **One connected journey where it fits:** when the tasks naturally build on each other (create a domain, a subdomain
  under it, a term under that subdomain, a policy for that term), the assistant connects them into one scenario even when
  the tasks were recorded separately, only where the screens allow it (no duplicate names in a list, no contradicting
  counts or dates); otherwise a task stays on its own and the report says why. The text claims exactly the connections
  the screens show. Say "connect the tasks into one scenario" for an existing guide.
- **Instructions you can add:** "use a building-permits scenario", "use these terms: …", "keep the original sample data".
  To change the scenario of an existing guide: "In the Riyadh guide, use municipal licensing instead of permits". The
  assistant edits the context and rebuilds; the other tasks' validation is reused, so this takes seconds to minutes, not a
  regeneration.
- **What stays:** product labels, predefined options and statuses; your organization's custom roles and types; technical
  identifiers, dates and counts. The report in `_internal/context/report.md` lists what was personalized, what was kept
  and why, and the limits.

### Refine, update and manage your guides
Ask in plain words; the assistant finds the guide, prepares the change, validates it and keeps every version.

> "Which guides do we have for Saudia?" · "Which guides use the policy reference?" (`guide outputs`)
> "Show me the status of the Riyadh guide." (`guide output show`: plan, references pinned vs current, context, versions)
> "In the Saudia guide, shorten the insight about asset types and point the highlight at the Policy option."
> "Give the completion of the guide a warmer title." · "Use 'Crew Rostering' instead of 'Crew Qualifications'."
> "Add the data set task to the Riyadh guide." · "Move the system task before the policy task." · "Remove the find task."
> "Go back to the previous version of the Saudia guide."
> "Connect the tasks of the Ministry of Sport guide into one scenario."
> "Archive the old Riyadh guide." · "Bring back the archived Riyadh guide."

- **Refinements** (targets, highlights, cursor, narration, instructions, insights, examples, titles, chapters, business
  content, personalization) change only that guide: its own files, never the Guide References or the customer's shared
  world. Commands: `guide output refine <guide> --request "…" [--task n|id] [--steps a..b]` → AI edits the work copy →
  `guide output refine <guide> --apply [--check]` (`--discard` drops it). The change is validated in full before it
  replaces the guide; if it fails, the last validated guide stays exactly as it was.
- **Adding, removing or reordering tasks**, or accepting a newer revision of a reference, changes the plan: the assistant
  shows exactly what changes since the plan you approved and asks once. Unchanged tasks are reused, not regenerated.
- **Versions:** every validated build is kept as a revision (`guide output history`); "go back to …" restores one and
  validates it again (`guide output rollback <guide> --to rNNN`).
- **Archive:** "archive the … guide" moves the whole guide folder to `archive/<date>/experiences/<context>/<product>/guides/<guide>/` after you confirm; nothing is deleted, and "bring back …" restores it (when its place is
  free). An archived guide no longer appears in the guide list or in "which guides use …". The customer's shared world is
  not affected.
- **Newer reference revisions:** when a Guide Reference was regenerated, `guide output show` marks the guide's pinned
  revision as changed; accepting it is a plan update, and a refined task is carried onto the new revision.
- Requests are understood the same way for guides and demos (`factory/standards/shared/INTENT.md`): nothing you already
  said is asked again; for guides the tasks or the objective, and generic or for a customer, are essential (business area and
  duration are optional or estimated); a request is never turned into another kind of deliverable without asking.

---

## 11c. Organization scopes

Identities (the people, organizations and values a recording shows), private-data replacements and template worlds are
**never shared across recordings merely because they come from the same application host**: a shared or regional host is
not evidence of one organization. By default every recording world is isolated. Only when you declare that several
recordings come from one organization are they shared, and only within that scope.

**Prompts**
> "These two recordings come from the same tenant; treat them as one organization."
> "Which organization scopes are declared?"

The assistant records your words with the declaration: `node factory/factory.js recording organization <scope> --recordings a,b
--statement "<your words>"` (no arguments lists the scopes). A recording belongs to one scope only. The scopes are stored
in `library/organizations.json`. Contract: `docs/contracts/identity.md`.

---

## 11d. Create and manage an Implementation Playbook
*On the branch `feature/implementation-playbook` (P4, awaiting the owner's acceptance).*

An Implementation Playbook is an offline, step-by-step implementation coach for one product, generated from an installed implementation methodology (`methodology` lists them). It covers prerequisites from a fresh environment, configuration, validation, go-live and operations, with a worked example, and opens practice simulations from your Guide References where they teach a step. A beginner can follow it alone; the written guidance is complete without the practice.

**Ask in your own words.** For example:
- *"Create an implementation playbook for Informatica CDGC."* (general: Claude proposes a fictional organization and its landscape)
- *"An implementation playbook for a healthcare provider implementing Customer 360."* (industry)
- *"A CDGC implementation playbook inspired by <customer>."* (customer-inspired)

There is no questionnaire and no document upload: context comes from the conversation and, for a customer, from public research (the customer's reusable profile, shared with demos and guides). Claude asks only what changes the plan and cannot be assumed.

**One organization by default.** The playbook assumes one designated product organization (tenant) with administrator access and verified licences, and teaches safe changes inside it: approval of each change, a small first scope (for example test workflow events limited to a test domain), and a way back. It plans separate sandbox or sub-organizations only when you ask for them (*"we must test in a sandbox first"*) or your approved scope requires them; you are never asked an environment questionnaire.

**One proposal, one approval.** Claude shows one message with:
- the scenario and the organization (marked fictional);
- the objectives, domains and technology landscape (each system's technology, hosting and role, including the integration layer that gives honest cross-system lineage);
- what is included and excluded;
- the phases with required and optional tasks, and which have practice simulations;
- assumptions and limitations (including the methodology's status: a draft methodology is stated on the playbook's first page);
- for a customer, what was researched (sourced), what you said (told) and what is assumed;
- the deliverable and the estimated time.

Approve it, or change anything in your own words ("use SQL Server instead of Snowflake", "add a payments domain"). After the approval Claude works without interruptions and keeps you informed with short updates. It prepares the product knowledge once (cached for later playbooks), fixes the shared scenario, writes the phases in parallel, reviews them as a beginner, a technical expert and a consistency and privacy reviewer, corrects once and builds.

**Customer-inspired, never customer-represented.** A customer playbook uses a fictional organization shaped by public research. The customer's name, aliases and brands never appear in the page, the title, the practice simulations, the id stored in the browser or the file names: the build refuses them. Identifying figures are generalized, and the technology landscape is always assumed. Customer-inspired playbooks stay in the customer's context and are never put into a bundle or onto the Hub.

**Deliverable.** `experiences/<context>/<product>/playbooks/<name>/playbook.html`: one file that works offline in any browser (practice included); *"make a folder version"* builds a folder with `practice/practice.html` beside it. Learners' progress is kept in their browser.

**Refine and manage** (prompts):
- *"Expand the Oracle connection instructions"*, *"Replace Oracle with SQL Server"* (a scenario change), *"Add a cards domain"*. Claude changes only the tasks the request touches. It reports which changes are **material** (what the learner configures changed: learners who completed such a task are asked to review it and mark it again) and which are **editorial** (wording only: progress is kept). When a scenario change renames something ("Oracle" to "SQL Server"), Claude also finds every other task that still uses the old name and includes it, so the playbook never mixes the two. A refinement that does not validate leaves the last playbook unchanged.
- *"Which playbooks do we have?"*, *"Go back to the previous version"* (every build records a revision; rollback rebuilds with full validation), *"Archive the old Northgate playbook"* and *"restore it"*.
- Changing the scope (a condition, a phase) or moving to a new methodology version shows the changed plan and asks once; until you approve it, the earlier approval shows as outdated and nothing is generated from it.

**What every playbook guarantees.** "Your task is done when" lists criteria you can apply to your own organization (roles and your plan, never the example's people, hosts or schedules). Work the plan requires is never an optional question; an optional step's later consequences hold for every answer. A fact that evolves (a lineage hop, a sign-off condition) reads the same in every task and deliverable. The checks also warn when required work or a result assumes a second organization, and when an action is very long or joins two actions; these warnings help the authors, and the review still reads the text.

**Your choices, not the example's.** Where an implementation choice changes the work (whether you install a new Secure Agent group or reuse one, the operating system of the agent server, the sign-in method), you make it in Before you start of every task it affects: the question, each option with when it fits, and the example's own choice. Until you choose, the steps show the example and say so; once you choose, each step shows a short line with your choice and a Change link, and only the instructions, checks and troubleshooting for your option. A choice for other machines that are usually the same (for example the Data Integration agents) follows your first choice until you change it, and changing it never changes the first. A step that belongs to one option only says "Not on your path" on the other. If you change a choice after completing a task, that task tells you which steps differ and asks whether to reopen it or keep it complete. Your choices are kept with your progress. Commands you type are shown whole, in a block with a Copy button: the values you replace are highlighted and explained under the command, and tokens and passwords are always placeholders.

**What a task tells you first.** Under each task's title, one sentence says what the task achieves. "About this task", the first of the task's explanations, says what the task is, why it matters, a short example, what you will have achieved and when you may not need it. Each step names its activity (Assess, Design, Configure, Technical Setup, Validate, Operate) with an icon in its header, and where configuration happens ("Administrator > User Roles"). Design steps lead with the decision to make and a table of the decisions with the example's answers. Background and product rules are in titled explanations you open when you want them; warnings, prerequisites and irreversible consequences are never hidden. Links to other tasks and steps read as their titles: following one opens the exact step, and a "Back to …" button (or the browser's Back) returns you to where you were. After the plan, What's next (in the menu and at the end) suggests ways to extend the implementation; it never counts towards your progress.

**Reading a playbook (the approved V3 experience).** Each task opens with Before you start (or its first step, when there is nothing to prepare); Before you start, each step and the Outcome are one timeline that opens one part at a time, and the playbook reopens the part you left. A step's notes (why it matters, tips, what to do if it goes wrong) are in the Step notes panel beside it, in the order of the actions: opening an action's note scrolls to that action and highlights it.

Missing product knowledge is searched in the Knowledge Bases first. What stays unresolved is reported to you, never replaced by "contact your administrator", and a critical gap stops delivery.

## 12. Command reference

**Request → skill → commands** (the assistant routes your words with its skills in `.claude/skills/`; the commands are
the same ones you can run yourself):

| Request | Skill → commands |
|---|---|
| "I added a new recording to the inbox." / "Create the reference demo." | `new-recording`: `inbox` → `import <file> --id <id>` (guide recordings: import only) → `reference <id>` → AI author (`factory/standards/demos/AUTHORING.md`) → `reference <id> --generate` |
| "Generate a demo for STC." | `customer-demo`: `factory/standards/demos/CUSTOMER-DEMO.md` with `customer library / pack / build` |
| "Write the narration for my new steps." / "Improve step 12." / "Move this highlight." | `refine-demo`: `inbox` → `refine <demo> […]` → AI `refinement.json` (`factory/standards/demos/REFINING.md`) → `refine <demo> --apply` |
| "I exported my Studio edits." / "Apply my latest edits." | `demo-library`: `inbox` installs `*.edits.r<N>.json` from `inbox/demos/`, `~/Downloads` or the demo's own `edits/` folder when the revision is newer than the saved one, keeps the previous one in `edits/history/`, rebuilds, and rolls back if the build rejects the edits |
| "List available references / demos." / "Where is X?" | `demo-library`: `status` · `library` · `customer library` |
| "Rebuild this demo." / "Apply this look." / "Clean up." | `demo-library`: `rebuild <name\|all>` (no AI) · `look <file> <demo>` · `tidy` (dry run) → `tidy --apply` |
| "Create an interactive guide for …" / "Refine the … guide." | `interactive-guide`: `guide compose …` and `guide output …` (section 11b) |

Demo names: any unique part of the folder path (`stc`, `emirates-nbd/steward`); a bare name means the reference or customer
demo rather than its recording. Rules kept everywhere: final HTML beside its source; temporary artifacts in the item's
`_internal/` area or `archive/`; originals and edits are never overwritten (every replaced edits revision is kept in
`edits/history/`); ingested inbox files move only after verification; no automatic deletion of original recordings.

You rarely need the commands below; the assistant runs them. All of them are `node factory/factory.js …`. A guide or demo folder
argument is its path (`experiences/<context>/<product>/guides/<guide>`, `experiences/<customer>/<product>/demos/<demo>`);
a path from the project folder, a logical id or a name works too.
```
sync                                     install what waits in the inbox (Knowledge Packages, Reference Bundles), list recordings, say what is ready
bundle list | inspect | create | import | approve | reviewed | remove | restore | retire | delete   Reference Bundles (BUNDLE-GUIDE.md section 8)
library remove|restore <reference>       take one reference out of the library (archived), or back
init [<folder>] [--use]                  create an empty layout 3 workspace (checks Node, Chromium, Knowledge Bases); --use records it
doctor [--fix] [--json]                  check layout, stored references, recordings, manifests, concepts (--fix writes missing manifests only)
doctor --summary [--json]                readiness overview: version, installation, library, inbox, latest deliverables, what you can make
update [--json]                          the update plan of the Builder (fetches; nothing changes)
update --apply --to <commit> --approve <code> --statement "…" [--prefer new|mine] [--mine "<item>,…"]   apply exactly the approved plan and version
start [--json] [--products <ids>] [--bundles <ids|none>] [--capture <browser|later>] [--loaded]   the guided setup's checklist and next step
get [--json] [--offline | --refresh]     what can be installed (Knowledge Bases, bundles, Capture) and what is installed here
get knowledge|bundle <id> [--force]      download, verify and install the newest version
get capture <browser> [--folder <path>]  Capture for chrome, edge, brave, firefox or safari, in one fixed folder; then the browser's steps
update --undo [--force] | update --check   back to the version before the last update (stops if you worked since) | is a newer version available
workspace migrate [--apply | --undo]     to the next layout (2 → 3: by product); without --apply a dry run that changes nothing (back up first; --undo reverses 2 → 3)
approve <folder> --statement "<your words>" [--json]   record your approval of a guide plan or demo selection (engine-verified)
status [--json]                          everything, with edits and build state
inbox                                    process inbox/demos/ and inbox/guides/ (and Studio exports in ~/Downloads)
import <file> --products "…" [--id <id>] [--demo|--guide] [--authorization "…"]   import a recording (--products: the products you confirmed, e.g. "informatica:cdgc", "a:x; b", "hr-portal=HR Portal"; without it the detected ones are shown and nothing is imported; kind from the inbox subfolder; a flag for files elsewhere; the note goes into its provenance)
reference <id> [--blind|--with-source] | --check | --generate | --review   prepare evidence, pictures and the authoring brief / validate the structure (seconds) / validate and build / picture every step for the review
context <id> [<folder>]                  add supporting documents
refine <demo> [--missing|--steps 3,4|--chapter 2] [--targets] [--request "…"]   AI refinement brief
refine <demo> --apply                    apply the AI's refinement as a new edits revision
library [--brief] [--demos|--guides] [--product <id>] ["words"]  Reference Library: validated Demo and Guide References, searchable (state, revision, products, capabilities)
library "<words>" [--guides|--demos]     ranked discovery over both reference kinds, plus recorded tasks without a Guide Reference
library meta [--apply|--check] · library uses <id|path> · library --superseded   library metadata (AI) · what depends on a recording or reference (e.g. guide-reference:<id>)
guide plan <recording> [--confirm] · guide decide <rec> <task> --skip|--keep-both|--replace <id>   automatic guides: status of each task · durable decisions
guide refine <id> --request "…" [--steps a..b|a,b] | --apply | --discard   safe Guide Reference refinement (history; a failed refinement changes nothing)
customer library [--brief | --only a,b] [--product <id>]  references available for customer demos (shortlist / chosen entries)
customer prepare <reference>             make once what every customer demo of a reference reuses (discovery, step pictures, screen texts); the skill runs it in the background during discovery
customer pack <experiences/c/p/demos/d> [--without-world]   pin the approved reference(s), prepare the AI pack (needs the recorded selection and the reference's business world); reports the industry portfolio (record names the brief decides, shared names still open) and prints the author briefs
customer find <demo folder> ["<words>"] [--shown] [--screen S<n>]   where a text appears: screen, capture id, captured and personalized text, shown or not
customer fix <demo folder> <corrections.json>   apply a list of text corrections where each belongs, then one check
customer build <experiences/c/p/demos/d> [--check [--part k]]   validate, personalize, build (--check: rules and check.md, about 3 s; --part: one part author's refusals, a few seconds, without check.md)
customer adopt <demo folder>             make this demo's names and values (content map and its parts) the context's own, for its next demos
demo outputs ["<words>"] [--json]        Presales Demos: search, context, state, revision, references
demo output show|history <folder>        one demo in detail / its revisions
demo output review <folder>              pictures of the steps that differ from the approved reference
demo output refine <folder> --request "…" | --apply [--check] | --discard   change its story or content (validated before it replaces the demo)
demo output rollback <folder> --to rNNN  restore a revision and rebuild
demo output archive <folder> · demo output restore <archived folder>   set a demo aside / back
studio <demo>                            build the Studio of one demo (only when you want to edit by hand)
look <appearance-file> <demo>            apply a look
rebuild <name|all>                       rebuild from saved edits (no AI)
check <name|path> … [--size WxH] [--focus] [--jobs N] [--force]   technical check of built demos (and Studio), Guide References and composed guides; one suite per target, targets in parallel (read-only)
metrics [--since YYYY-MM-DD] [--last N] [--purpose "<words>"]  run telemetry: time per command, repeated checks, cache reuse, AI usage (--purpose: only the agents whose description has these words, with their totals)
metrics note --agent <label> --tokens N --seconds S [--purpose "…"]   record a subagent's usage by hand (only without the automatic hook)
evidence <guide id|reference> [--visits a-b] [--find "words"]   the evidence of some visits only (used by the authoring agents)
knowledge                                install / update product documentation from the inbox/knowledge/ folder of the workspace; else status
tidy [--apply] [--clear-cache] [--compact] [--expand <folder>.packed]   list / archive leftovers, pack set-aside archive folders (verified); cache size
cache [--evict | --clear [type…]]        shared cache: size and budget per type (guide-screens, pack, render, memo); evict to budget; clear
recording classify <id> [--products "…"]   show or correct the products of a recording (moves what belongs elsewhere)
recording list [--json] | archive|restore|verify <id> [--demo]   processed recordings: archive (packed, verified, heavy files removed), restore, verify
recording privacy <id> trusted|cautious|extended --statement "…"   your decision on a recording's privacy level (synthetic demo data, unknown, real or sensitive)
recording organization [<scope> --recordings a,b --statement "…"]   list / declare an organization scope (section 11c)
guide discover <recording> [--steps a-b | --apply | --private-check [--fix]]   task outline, detail, catalog validation
guide tasks ["<words>"] [--from <recording>]   list the catalog's tasks and shared subtasks, ranked by your words
guide new --task "<words or id>" [--id <guide>] [--from <recording>]   create a Guide Reference from a catalog task
guide brief <id> [--update-source]       authoring brief of a Guide Reference (_internal/authoring/brief.md)
guide build <id> [--check] [--update-source]   validate and build library/<product>/references/guides/<id>/guide.html (Coach; report.md)
guide compose list [--json] [--product <id>]   composition view of every Guide Reference (task, chapters, prerequisites, catalog relations, tasks without a guide)
guide compose check <guide folder>       validate a guide plan (request.json) and print it for approval; writes nothing
guide compose pack <guide folder>        approved plan: verify and pin its references, write the authoring and context packs
guide compose context <guide folder> [--all]   rewrite the context pack of a pinned plan (--all: every task in full)
guide compose build <guide folder> [--check [--fast]]   validate and write the composed guide.html (--fast: context checks only, about a second; the full check is still required)
guide outputs ["<words>"] [--json]       guide outputs: search, state, revision, customer, context, references (pinned vs current)
guide output show [--json]|history <guide folder>   one guide output in detail / its revisions
guide output refine <guide folder> --request "…" [--task n|id]… [--steps a..b]   prepare a refinement (work copies + brief)
guide output refine <guide folder> --apply [--check] | --discard   validate (--check, files restored) / promote after a validated build / drop
guide output rollback <guide folder> --to rNNN   restore a revision and rebuild it with full validation
guide output archive <guide folder> · guide output restore <archived folder>   move a guide output to archive/<date>/ (refused while a refinement is pending) / back
npm test                                 Factory Engine tests (no browser for most); always in a temporary workspace: a test that resolves any other workspace is refused
npm run test:log                         the same, keeping the full output and a JUnit file per run in .metrics/tests/ (names every failed test)
node --test factory/test/docs.test.js    documentation lint
```
Knowledge: `knowledge` (install what waits, show what is installed) | `knowledge rollback <id> [--to N]` | `knowledge search "<words>" --for <item>` | `knowledge read <ref> --for <item>`. Setup after cloning or updating: `setup`.
Methodologies (for maintainers, read-only): `methodology` (the installed implementation methodologies, their version and status) | `methodology show <id>` | `methodology check [<id>]`.
Playbooks (on the feature branch; docs/contracts/playbook.md): `playbook new <context>/<name> --methodology <id> --type general|industry|customer` | `playbook plan <dir>` | `playbook prepare <methodology>` (product knowledge, cached) | `playbook pack <dir>` (approved plan and scenario: parts, knowledge, author briefs) | `playbook check <dir> [--part <phase>]` (also lists the knowledge gaps and the product limitations stated to the learner, for the review) | `playbook merge <dir> [--replace]` | `playbook build <dir> [--package single|folder] [--check]` | `playbook uses <dir> "<words>"` | `playbook outputs ["<words>"]` | `playbook output show|history <dir>` | `playbook output refine <dir> --request "…" --task <id>… [--scenario]`, then `--apply [--check]` or `--discard` | `playbook output rollback <dir> --to rNNN` | `playbook output archive|restore <dir>` | `approve <dir> --statement "…"` records a playbook plan | `knowledge search|read … --for methodology:<id>` | `check <dir>` walks the built playbook in a browser. `<dir>` may be a folder or `playbook-output:<context>/<name>`.
Skills: `/new-recording`, `/customer-demo`, `/refine-demo`, `/demo-library`, `/interactive-guide`, `/implementation-playbook`, `/bundle-management`.

---

## Not available yet
Deferred ideas; don't rely on them. The roadmap is in [ROADMAP.md](../project/ROADMAP.md).
- **Implementation Playbooks** (section 11d) are on the feature branch, awaiting acceptance; not yet on `main`. Not available: project-document intake (removed: context comes from the conversation), other products' methodologies until they are installed (MDM Customer 360 is the next validation, P5), a screen-reader review of the playbook page.
- **Notices of new Knowledge Base, bundle and Capture releases** at the start of a session (A3). Today: ask "What's on the Hub?" (the Marketplace), which shows what is
  newer than what is installed. Updates of the Builder itself are noticed already (section 0).
- **Learning Paths** and **Knowledge Assessments**.
- Guides in a demo built inside the Studio (the normal build includes them).
- **Phase 5 multi-product and production readiness:** other ecosystems (Salesforce and MuleSoft are intended candidates;
  none is implemented or validated). **Phase 6 production library.**
- Libraries shared live between workspaces (today: Reference Bundles), an MCP server for the builder, a web application, and capture providers other than
  Product Experience Capture (the recording contract is ready for them).
- Studio editing of guides (deferred indefinitely; guides are refined in plain words).
- Editing captured product text or images directly in the Studio (use the content map in customer demos instead);
  autoplay or pacing, intro screens and advanced step or flow settings; interleaving several references in one composed
  demo (today: one segment per reference); languages other than English.
- Portability to a second physical machine is verified by simulation on one machine only.
- On Windows, `.doc`, RTF and webarchive supporting documents aren't read; save them as DOCX or PDF.

*Maintenance: update this guide whenever a workflow, command or prompt pattern changes (CLAUDE.md).*
