# Installation

Type: reference

How to install the Product Experience Builder (its Factory Engine), create a workspace, verify it, migrate an older
workspace, move it to another machine and update the engine. The two roots involved (installation and workspace) are
explained in [SOLUTION-GUIDE.md](../architecture/SOLUTION-GUIDE.md) section 3.5 and
[contracts/workspace.md](../contracts/workspace.md). Windows and macOS are supported. Examples use placeholders
(`<repository-url>`, `<folder>`).

## Requirements

| Needed | For | How |
|---|---|---|
| Node.js (the `engines` field of `package.json` states the minimum, currently 24 or newer) | everything | nodejs.org |
| Git | installing and updating the engine | git-scm.com |
| Chromium for Playwright | offline rendering, evidence from screens, `check` | `npx playwright install chromium` (after `npm ci`) |
| An AI assistant (Claude Code) | the natural-language workflows (skills) | optional for the deterministic commands, required for AI authoring |
| `uv` and internet once | the optional Knowledge Engine (official product documentation) | see "Optional: Knowledge Engine" |

The only Node dependency is Playwright (pinned in `package.json`). There is no server and no database.

## Clean installation from git

1. Clone the repository: `git clone <repository-url> <installation-folder>`, then `cd <installation-folder>`.
2. `npm ci` installs Playwright.
3. `npx playwright install chromium` downloads the browser (internet once).
4. Create a workspace (next section), then verify.

Git holds the engine only (code, standards, documents, skills, configuration, product concepts). Your content (the
`workspace/` folder) and customer content are never in git, except the README files of `workspace/inbox/`.

The installation folder holds the engine: `factory/`, `knowledge/` (ecosystem registry, product concepts and the
installed Knowledge Engine in `knowledge/bases/informatica-kb/`), `docs/`, `.claude/` and `workspace/`. The `workspace/`
folder holds all your content.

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
`init` creates an empty **layout 3** workspace: `workspace.json`, `inbox/{demos,guides,knowledge}/`,
`library/`, `experiences/`, `archive/` (the product folders appear with the first recording). It checks Node.js, Chromium and the optional Knowledge
Engine, and with `--use` records the folder in `factory.local.json`. Without `--use`, set the environment variable
yourself (`FACTORY_WORKSPACE=<folder>`). It refuses a folder that is already a workspace or holds layout 1 content (an
older workspace is moved with `workspace migrate`, below). For a workspace elsewhere choose a folder outside the installation folder.

Layout 3 in plain words (all inside the workspace folder): `inbox/` for incoming recordings and knowledge packages; `library/` for imported
recordings, Reference Demos, Guide References and business worlds, one folder per product (`library/informatica/`); `experiences/<context>/` for generated deliverables, one
folder per context (a customer, a use case, a product overview or a learning objective; a customer context also holds the
customer's `profile/`); `archive/` for set-aside items. See [USER-GUIDE.md](USER-GUIDE.md) section 0.

## Verify

```
node factory/factory.js doctor
```
It prints the engine and workspace folders, the layout, the Node.js version, the Chromium path and the Knowledge Engine
state, and checks that every stored reference resolves, the recording contract, the item manifests and the product
concepts. "No problems found" means ready. Warnings (an older layout, a customer world version 1, items without
manifests) do not stop work; `doctor --fix` writes missing manifests. `doctor --json` is for tools.

## Migrate a layout 2 workspace (before the product folders)

`doctor` warns about it; it keeps working. Confirm each recording's products (`recording classify <id>`), read the dry run (`workspace migrate`), back up and verify the workspace,
then `workspace migrate --apply` and `doctor --fix`. Only folders move; `workspace migrate --undo` reverses it.

## Migrate an older (layout 1) installation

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

## Optional: Knowledge Engine

An independent Knowledge Engine supplies official product documentation to the assistant over a local MCP server. The
engines the installation knows are listed in `knowledge/ecosystems.json`; today that is the Informatica engine
(installed in `knowledge/bases/informatica-kb/`, MCP server `informatica-docs`). It is optional; every workflow works without it. Put its runtime
bundle `informatica-kb.tar.gz` into the `inbox/knowledge/` folder of the workspace and ask the assistant to install it (or run
`node factory/factory.js knowledge`). This needs `uv` and internet once. Then approve the `informatica-docs` MCP server
once in Claude Code. Updates and troubleshooting: [USER-GUIDE.md](USER-GUIDE.md) section 2a.

## Move to another machine

1. On the new machine, install the engine as above.
2. Copy the workspace folder to the new machine, as it is: files are byte-exact and identified by their hashes, so do not
   convert line endings.
3. Point the installation at it. `init <copied folder> --use` is for new folders only; for a copied one set
   `FACTORY_WORKSPACE` or write `"workspace"` in `factory.local.json`.
4. Run `node factory/factory.js doctor`.

A single reference copied alone into another workspace works too: `doctor` names exactly the recording world or product concepts
it still needs. Portability has been verified by simulation on one machine; a second physical machine has not been
tested.

## Update the engine

```
git pull
npm ci
node factory/factory.js doctor
```
The workspace is untouched. Deliverables built by an older engine keep working and adopt engine fixes only when
rebuilt. Knowledge Engine updates are separate (the `inbox/knowledge/` folder of the workspace, USER-GUIDE.md section 2a).
