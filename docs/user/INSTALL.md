# Installation

Type: reference

From nothing to your first demo or guide. You do not need to be a developer.

**The easiest way: let Claude do it.** Install Claude Code (claude.com/claude-code) and sign in, open it in the folder where the Builder should
live (for example Documents), and say:

> "Set up the Product Experience Builder in this folder, following https://github.com/mqasem92/product-experience-builder/blob/main/docs/user/SETUP-WITH-CLAUDE.md"

Claude installs it into a `product-experience-builder` folder there (never a second copy), asks before installing any program, asks which products
you work with and installs what you choose. An interrupted setup continues where it stopped: say "continue the setup". The sections below are the
same steps by hand.

Wherever you see a grey command box, open a terminal (Windows: press the Windows key, type `PowerShell`, press Enter; Mac: open **Terminal**), type the command and press Enter.

## 1. What you need

| Program | What for | Get it |
|---|---|---|
| **Node.js** 24 or newer | Runs the Product Experience Builder | nodejs.org, the version marked "LTS" (24 or higher) |
| **Git** | Gets it and its updates | git-scm.com, all the defaults |
| **Claude Code** | You work by talking to it | claude.com/claude-code; sign in once |
| **uv** (recommended) | Searches official product documentation. Without it everything else works | docs.astral.sh/uv |

Windows and Mac are supported. About 2 GB of free space. After installing programs, close the terminal and open it again. To check: `node --version` shows v24 or higher, `git --version` and `claude --version` show a number.
The repositories are public: no GitHub account is needed.

## 2. Install

```
git clone https://github.com/mqasem92/product-experience-builder.git
cd product-experience-builder
node factory/factory.js setup
```

`setup` installs everything else and takes a few minutes; it needs the internet this once. It is always safe to run again. It prints a report; the last line should be
"The installation is ready; it needs content."

The folder `product-experience-builder` is now inside the folder where the terminal was (on Windows usually `C:Users<your name>`). To see it: type `explorer .` (Mac: `open .`).

## 3. Get content

A new installation is empty. Ready-made content is published on the **Product Experience Hub** (https://github.com/mqasem92/product-experience-hub):
**Reference Bundles** (demos and guides to start from, no recording needed) and **Knowledge Bases** (official product documentation, optional).

```
node factory/factory.js get
```
lists what is published, by product, and what is installed here. Then `node factory/factory.js get bundle <id>` or `get knowledge <id>` downloads one,
checks it and installs it. For recording your own journeys, `get capture chrome` (or `edge`, `brave`, `firefox`, `safari`) prepares Product Experience
Capture and shows the browser's steps.

No bundle for your product yet? Start with a recording (section 1 of [USER-GUIDE.md](USER-GUIDE.md)).
A file from a colleague, or a download from the Hub's page? Put it, **as it is (do not unzip it)**, into `workspace/inbox/bundles/` (`….pxbundle`)
or `workspace/inbox/knowledge/` (`….kb.zip`) and say "Sync my inbox". On a Mac, Safari unzips downloads by itself: first turn off
"Open safe files after downloading" in its settings (General).

## 4. Check

Open Claude Code in the `product-experience-builder` folder (type `claude` in the terminal) and confirm that you trust the folder when it asks.
After installing the first Knowledge Base, close Claude Code and open it again. To see what is ready at any time, ask "Is everything ready?"
(`node factory/factory.js doctor --summary`); the full check, `node factory/factory.js doctor`, should end with "No problems found".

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
| "Repository not found" when cloning | Check the address: `https://github.com/mqasem92/product-experience-builder.git`. The repositories are public; no sign-in is needed |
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
documents): `node factory/factory.js get knowledge <product>` downloads and installs the published one (or put a package from whoever prepares it into `workspace/inbox/knowledge/` and say "sync my inbox"). Every workflow works without them.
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
