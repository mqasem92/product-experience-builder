# Maintaining an installation

Type: reference

After installation: updates, workspaces, Knowledge Bases, moving to another computer and older installations. Installing for the first time:
[INSTALL.md](INSTALL.md).

## Update the Builder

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
