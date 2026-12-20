# Installation

Type: reference

From nothing to your first demo or guide. You do not need to be a developer. Two parts: one command installs and prepares everything,
then Claude guides you through your products and content in the same conversation.

## 1. What you need
- A Claude subscription that includes Claude Code (Pro, Max, Team or Enterprise).
- Windows 10 or 11, or macOS 13 or newer; about 2 GB of free space; the internet during installation.
- Permission to install programs. On a company-managed computer, see section 6.

## 2. Install: one command
Windows: open **PowerShell** (Windows key, type `PowerShell`, Enter) and paste:
```powershell
irm https://raw.githubusercontent.com/mqasem92/product-experience-builder/main/install.ps1 | iex
```
macOS: open **Terminal** (Command-Space, type `Terminal`, Return) and paste:
```bash
curl -fsSL https://raw.githubusercontent.com/mqasem92/product-experience-builder/main/install.sh | bash
```

It shows the folder and what is missing, and asks once. Press Enter to accept, type another folder to install there, or `N` to stop.
Then, without further questions:
1. It installs what is missing: Git (on a Mac, Apple's developer tools, which include it), Node.js 24 or newer, uv and Claude Code.
   Windows may ask for your permission and macOS for your password.
2. It downloads the Builder into `product-experience-builder` in your home folder (`C:\Users\<you>` or `/Users/<you>`). The home
   folder is not synchronized by OneDrive or iCloud Drive, which keeps the large local files of the Builder out of the cloud.
3. It runs the setup: the browser engine, the documentation search and its model (a few minutes the first time). Details go to
   `.setup.log` in the Builder's folder.
4. It opens Claude Code there and says *"Get started"* for you.

Running it again is safe: what is installed stays, an existing Builder is completed and never copied twice.

## 3. Sign in and get started
Sign in to Claude Code if asked, and confirm that you trust the folder. Claude then asks which products you work with and installs, with your
choice, their Knowledge Bases (official documentation, searchable right away), ready-made Reference Bundles (demos and guides, no recording
needed) and Product Experience Capture for your browser, if you will record. It ends with your first demo or guide. An interrupted setup
continues where it stopped: say "Get started" again.

Next time, open PowerShell or Terminal and start Claude Code in the Builder's folder:
```text
cd product-experience-builder
claude
```

## 4. Step by step instead
The same as section 2, by hand.

**Prerequisites**, then close the window and open a new one:

| | Windows (PowerShell) | macOS (Terminal) |
|---|---|---|
| Git | `winget install -e --id Git.Git` | `xcode-select --install` (Apple's dialog: Install) |
| Node.js | `winget install -e --id OpenJS.NodeJS.LTS` | `brew install node`, or the LTS installer from nodejs.org |
| uv | `winget install -e --id astral-sh.uv` | `brew install uv`, or `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| Claude Code | `irm https://claude.ai/install.ps1 \| iex` | `curl -fsSL https://claude.ai/install.sh \| bash` |

**The Builder**, in your home folder or the folder you choose:
```text
git clone https://github.com/mqasem92/product-experience-builder.git
cd product-experience-builder
node factory/factory.js setup
claude "Get started"
```
`setup` is always safe to run again; its last line should say the installation is ready.

**Without Claude**, the content can also be installed in the terminal: `node factory/factory.js get` lists what is published for each product,
`get knowledge <id>`, `get bundle <id>` and `get capture <browser>` install it.

## 5. Your first demo or guide
Ask what you can make, then ask for it:

> "What can I make?"
> "Create a demo for a retail bank." (needs a bundle with a Reference Demo in it)
> "Create an interactive guide about creating a glossary."
> "What is Reference 360?" (a question answered from the installed documentation)

Claude Code asks what it needs, shows you a plan to approve, and after some minutes tells you where the finished file is: open it in your browser. It works offline and you can send it to anybody.
To see what is ready at any time, ask "Is everything ready?"; for a full check, "Check the installation."
Next: [QUICK-START.md](../../QUICK-START.md), then [USER-GUIDE.md](USER-GUIDE.md) and, to share what you make, [BUNDLE-GUIDE.md](BUNDLE-GUIDE.md).

## 6. Company-managed computers
- **Installing programs is not allowed:** ask IT for Git, Node.js (LTS), uv and Claude Code, then run the one command again; it installs only what is missing.
- **winget is missing** (Windows): it comes with "App Installer" from the Microsoft Store; or use the websites in section 4.
- **A proxy:** set `HTTPS_PROXY` and `NODE_USE_ENV_PROXY=1` before running the command; if downloads are blocked, ask IT to allow github.com, nodejs.org, the npm and Python package registries and huggingface.co.
- **Developer mode in the browser is blocked** (needed for Product Experience Capture): ask IT; everything except recording works without it.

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
| `node`, `git` or `claude` "is not recognized" / "command not found" | Not installed, or the terminal was open while you installed it: close it and open it again, or run the one command of section 2 again |
| Claude says it cannot search the product documentation | Type `/mcp` in Claude Code and reconnect `product-knowledge`. If it is not listed, run `node factory/factory.js setup` in the Builder's folder, then start Claude Code there again |
| The one command stops with a message | Do what it says (usually install one program from its website), then run it again: it continues where it stopped |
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
