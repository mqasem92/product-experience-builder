# Installation

Type: reference

From nothing to your first demo or guide. Follow sections 1 to 5 in order, once. Everything after that is for special cases. You do not need to be a developer.

Wherever you see a grey command box, open a terminal (Windows: press the Windows key, type `PowerShell`, press Enter; Mac: open **Terminal**), type the command and press Enter.
From section 3 on you can also ask Claude Code to do the step.

## 1. What you need

| Program | What for | Get it |
|---|---|---|
| **Node.js** 24 or newer | Runs the Product Experience Builder | nodejs.org, the version marked "LTS" (24 or higher) |
| **Git** | Gets it and its updates | git-scm.com, all the defaults |
| **Claude Code** | You work by talking to it | claude.com/claude-code; sign in once |
| **uv** (recommended) | Searches official product documentation. Without it everything else works | docs.astral.sh/uv |
| **Access** to the two private GitHub repositories | The program, and the Hub with ready-made content | Ask the person who gave you this document to invite your GitHub account, and accept the invitation e-mail |

Windows and Mac are supported. About 2 GB of free space. After installing programs, close the terminal and open it again. To check: `node --version` shows v24 or higher, `git --version` and `claude --version` show a number.

## 2. Install

```
git clone https://github.com/mqasem92/product-experience-builder.git
cd product-experience-builder
node factory/factory.js setup
```
The first time, Git opens a browser window to sign in to GitHub.

`setup` installs everything else and takes a few minutes; it needs the internet this once. It is always safe to run again. It prints a report; the last line should be
"The installation is ready; it needs content."

The folder `product-experience-builder` is now inside the folder where the terminal was (on Windows usually `C:\Users\<your name>`). To see it: type `explorer .` (Mac: `open .`).

## 3. Get content

A new installation is empty. Ready-made content is on the **Product Experience Hub**, a private GitHub repository:

1. Open the Hub, https://github.com/mqasem92/product-experience-hub, in your browser, signed in to GitHub, and choose your product in the catalog.
2. Download what you want. Put each file, **as it is (do not unzip it)**, here:

| You downloaded | It is | Put it into |
|---|---|---|
| `….pxbundle` | A **Reference Bundle**: demos and guides to start from | `workspace/inbox/bundles/` |
| `….kb.zip` | A **Knowledge Package**: official product documentation (optional) | `workspace/inbox/knowledge/` |

No bundle in the catalog for your product yet? Start with a recording.

Got a file from a colleague instead? The same folders. On a Mac, Safari unzips downloads by itself: first turn off
"Open safe files after downloading" in its settings (General).

No content yet, but a recording? Section 1 of [USER-GUIDE.md](USER-GUIDE.md).

## 4. Sync and check

Open Claude Code in the `product-experience-builder` folder (type `claude` in the terminal) and say:

> "Sync my inbox."

It installs what you downloaded (1 to 5 minutes; about a minute per guide) and tells you what is ready. If Claude Code asks whether to use the `product-knowledge` server, say yes. After installing the
first Knowledge Package, close Claude Code and open it again.

The same in the terminal: `node factory/factory.js sync`. To see what is ready at any time, ask "Is everything ready?" (`node factory/factory.js doctor --summary`); the full check, `node factory/factory.js doctor`, should end with "No problems found".

## 5. Your first demo or guide

They need content (section 3); ask first what you have:

> "What demos and guides can I make?"
> "Create an interactive guide about creating a glossary."
> "Create a demo for a retail bank." (needs a bundle with a Reference Demo in it)

Claude Code asks what it needs, shows you a plan to approve, and after some minutes tells you where the finished file is: open it in your browser. It works offline and you can send it to anybody.
Next: [QUICK-START.md](../../QUICK-START.md), then [USER-GUIDE.md](USER-GUIDE.md) and, to share what you make, [BUNDLE-GUIDE.md](BUNDLE-GUIDE.md).

## Update

Say to Claude Code: **"Update my Builder."** It shows what the new version brings and what happens to your own changes, and updates after your approval (in a terminal:
`node factory/factory.js update`). Your workspace is never touched; product concepts and services added on this computer are merged with the new version; every file the update
changes is first kept in `workspace/archive/updates/`. "Go back to the previous version" undoes it. A session checks quietly at most once a day whether a newer version exists.
What changed, and whether you need to do anything: [CHANGES.md](../../CHANGES.md). Deliverables made earlier keep working and take over improvements only when they are built again.
New content: download it from the Hub and sync.

**An installation from before safe updates** (`node factory/factory.js update` is an unknown command there) has no update command yet. Update it once like this, in the `product-experience-builder` folder (Claude Code can do it):
```
git fetch origin
git show origin/main:factory/update/bootstrap.js | node -
```
The second line shows the plan and changes nothing; it prints the command that applies it. Do not use `git stash`, `git reset` or delete files to get an update through:
your product concepts would be lost. Details: [../contracts/update.md](../contracts/update.md).

**After the update of 2026-12-13 (Customer-Inspired Personalization, D-P30): rebuild your existing Demo References once.** The Presales Demo template now owns the
illustrative statement on the opening and completion cards. A reference built earlier keeps the old template until it is built again:
```
node factory/factory.js rebuild <reference>
```
Do this for each Demo Reference in your library, including references installed from a bundle; their content does not change, and `rebuild` with no name lists
them. Customer demos made before this update should be generated again rather than rebuilt: a rebuild changes only the template, not a story or content written
under the earlier personalization rules.

## If something goes wrong

| Problem | What to do |
|---|---|
| `node`, `git` or `claude` "is not recognized" / "command not found" | Not installed, or the terminal was open while you installed it: close it and open it again |
| "Repository not found" when cloning or on the Hub | You are not invited, have not accepted the invitation, or are signed in to GitHub with another account |
| `setup` stops while downloading | Check the internet connection (a company network may block it: ask IT to allow npm and Playwright downloads), run it again |
| "needs Node.js …" | Install the newer version from nodejs.org |
| "Knowledge packages … need the knowledge runtime" | Install uv, close and open the terminal, run `setup` again |
| A bundle was not imported | The report says why. [BUNDLE-GUIDE.md](BUNDLE-GUIDE.md), section 2 |
| Anything else | Ask Claude Code: "Check the installation." |

---

The rest is for special cases.

## Create a workspace

The workspace is where recordings, references, customer research and deliverables live. It is the first of:
`$FACTORY_WORKSPACE`, `"workspace"` in `factory.local.json` (in the installation folder, machine-local, not versioned;
written by `init <folder> --use`), or the `workspace/` folder inside the installation folder (the default).

The default `workspace/` needs no setup: a fresh clone contains its `inbox/` folders. To create the structure (or a
workspace elsewhere):

```
node factory/factory.js init            # the active workspace folder (workspace/ by default)
node factory/factory.js init <folder> --use   # a workspace somewhere else, remembered in factory.local.json
```
`init` creates an empty **layout 3** workspace: `workspace.json`, `inbox/{demos,guides,knowledge,bundles}/`,
`library/`, `experiences/`, `archive/` (the product folders appear with the first recording). It checks Node.js, Chromium and the optional Knowledge
Bases, and with `--use` records the folder in `factory.local.json`. Without `--use`, set the environment variable
yourself (`FACTORY_WORKSPACE=<folder>`). It refuses a folder that is already a workspace or holds layout 1 content (an
older workspace is moved with `workspace migrate`, below). For a workspace elsewhere choose a folder outside the installation folder.

Layout 3 in plain words (all inside the workspace folder): `inbox/` for what comes in (recordings, knowledge packages, reference bundles); `library/` for imported
recordings, Reference Demos, Guide References and business worlds, one folder per product (`library/informatica/`); `experiences/<context>/` for generated deliverables, one
folder per context (a customer, a use case, a product overview or a learning objective; a customer context also holds the
customer's `profile/`); `archive/` for set-aside items. See [USER-GUIDE.md](USER-GUIDE.md) section 0.

## Knowledge Bases (optional)

Official product documentation, searched on this computer, comes as knowledge packages (`<id>-v<N>.kb.zip`), one per product. They are not in Git (they hold the full text of the vendor's
documents): get them from the Product Experience Hub or from whoever prepares them, put them into `workspace/inbox/knowledge/` and say "sync my inbox" (`node factory/factory.js sync`). Every workflow works without them.
Nothing else is needed: not the project that prepares them, and no internet after `setup`. Windows x64 is tested; a Mac with Apple silicon (macOS 14 or newer) should work and is not validated yet;
Intel Macs have no Knowledge Bases. Updates and troubleshooting: [USER-GUIDE.md](USER-GUIDE.md) section 2a.

## Move to another machine

1. On the new machine, install the engine as above.
2. Copy the workspace folder to the new machine, as it is: files are byte-exact and identified by their hashes, so do not
   convert line endings.
3. Point the installation at it. `init <copied folder> --use` is for new folders only; for a copied one set
   `FACTORY_WORKSPACE` or write `"workspace"` in `factory.local.json`.
4. Run `node factory/factory.js doctor`.

A single reference copied alone into another workspace works too: `doctor` names exactly the recording world or product concepts
it still needs. Portability has been verified by simulation on one machine; a second physical machine has not been
tested. Copy or re-import the knowledge packages too: installed Knowledge Bases belong to the installation, not the workspace.

## Migrating an older installation

### A layout 2 workspace (before the product folders)

`doctor` warns about it; it keeps working. Confirm each recording's products (`recording classify <id>`), read the dry run (`workspace migrate`), back up and verify the workspace,
then `workspace migrate --apply` and `doctor --fix`. Only folders move; `workspace migrate --undo` reverses it.

### An installation with layout 1

An installation from before Phase 2A keeps its content in the installation folder itself: `recordings/`, `references/` or
`outputs/` at its root and no `workspace.json` (layout 1). It keeps working there; migrate when you want the current
layout, which moves the content into `workspace/` (a generic guide becomes its own context under `experiences/`, and a
waiting `knowledge-updates/` folder moves to `workspace/inbox/knowledge/`).

1. **Dry run first** (changes nothing): `node factory/factory.js workspace migrate`. It lists every folder move, every
   stored reference that becomes a logical id, product concepts copied into the installation, customer worlds upgraded
   to version 2, and any conflict. Read it.
2. **Back up the whole workspace** and verify the copy (file counts and checksums). The backup is yours to make (the engine does not
   make or check it); keep it outside the workspace.
3. `node factory/factory.js workspace migrate --apply`. It writes a journal (`_migration/journal-<date>.json`), rewrites
   stored references by exact string replacement, moves the folders and writes `workspace.json`. It never rebuilds a
   deliverable: accepted `demo.html` and `guide.html` files are moved, not rewritten. Customer worlds version 1 are
   kept in `_migration/`.
4. Run `node factory/factory.js doctor`: it should report no problems.
