# Contract: the workspace (layout, logical ids, stored references)

Type: reference (contract). Owner: `factory/platform/paths.js` (the only code that knows where content lives).
Commands: `factory.js init`, `factory.js doctor`, `factory.js workspace migrate`. Layout 2 (lifecycle: inbox, library,
experiences) is the default for new workspaces and lives in `workspace/` by default; the live workspace was migrated to it on 2026-12-09 (decision D-P8).

## Installation and workspace

- **Installation (engine):** the cloned Factory: `factory/`, `docs/`, `.claude/` and `knowledge/` (the ecosystem registry
  `ecosystems.json`, product concepts in `products/<product>/concepts.json` and the installed knowledge bases in
  `bases/<id>/`, today `bases/informatica-kb/`: the Knowledge Engine runtime and its index, installed from knowledge
  packages). It is updated with git and never contains customer content.
- **Workspace:** the content and its caches. Its location is the first of:
  1. `$FACTORY_WORKSPACE`;
  2. `"workspace"` in `factory.local.json` in the installation folder (machine-local, not versioned);
  3. `workspace/` in the installation folder (the default).

  An installation from before Phase 2A that keeps its content in the installation folder itself is still read there
  until `factory.js workspace migrate --apply` moves it into `workspace/`.
- Moving content between machines means copying the workspace folder. Updating the engine never touches it.
- **Commands:**
  - `factory.js init <folder> [--use]` creates an empty layout 2 workspace and checks Node.js, Chromium and the
    optional Knowledge Engine index. `--use` records the folder in `factory.local.json` (without a folder it initializes the active workspace folder, `workspace/` by default). It refuses a folder that is
    already a workspace or holds layout 1 content.
  - `factory.js doctor [--fix] [--json]` checks:
    - the layout;
    - that every stored reference resolves (a miss inside an output's history is a warning);
    - the recording contract;
    - the item manifests;
    - the product concepts.

    `--fix` only writes missing or outdated item manifests.
  - `factory.js workspace migrate [--apply] [--json]` performs the layout 1 → 2 migration (below).

## Layouts

A workspace states its layout in `workspace.json` (`{ "schema_name": "factory-workspace", "schema_version": "1",
"layout": 2 }`). A folder without that file is layout 2 (the default) unless it holds layout 1 content (`recordings/`,
`references/` or `outputs/`), which stays layout 1 until `factory.js workspace migrate --apply`. A newer, unknown layout
is refused, never guessed.

Layout 2 follows the lifecycle: inbox (incoming) → library (reusable) → experiences (generated deliverables). A
**context** is a customer, a use case, a product overview or a learning objective (`experiences/saudia/`,
`experiences/data-governance-use-case/`, `experiences/cdgc-fundamentals/`). No customer is required; there are no
separate customer and general folders. Paths in the layout 2 column are relative to the workspace folder.

| Item | Layout 1 (earlier layout, still readable; a legacy or migration case only) | Layout 2 (default) |
|---|---|---|
| Waiting recordings | `inbox/{demos,guides}/` | `inbox/{demos,guides}/` |
| Waiting knowledge packages | `knowledge-updates/` (installation folder) | `inbox/knowledge/` |
| Recordings | `recordings/<kind>/<id>/` | `library/recordings/<kind>/<id>/` |
| References | `references/<kind>/<id>/` | `library/references/<kind>/<id>/` |
| Recording worlds | `references/worlds/<recording>/` | `library/worlds/<recording>/` |
| Context profile and world | `customers/<slug>/` | `experiences/<slug>/profile/` (a customer: `customer.json`; an industry, use case or product demo context: `context.json`; `world.json`) |
| Customer demos | `outputs/demos/<customer>/<demo>/` | `experiences/<customer>/demos/<demo>/` |
| Guide outputs | `outputs/guides/<owner>/<guide>/`; generic: `outputs/guides/general/<guide>/` | `experiences/<context>/guides/<guide>/` (a generic layout 1 guide becomes its own context) |
| Archive | `archive/` | `archive/<date>/<workspace path>`; processed knowledge packages in `archive/<date>/knowledge/` (existing dated sets unchanged and restorable) |
| Derived data | `.cache/`, `.metrics/` | `.cache/`, `.metrics/` |

Product concepts are installation knowledge in both layouts: `knowledge/products/<product>/concepts.json`.

**Rules of the contexts.**

- A customer's context is its slug and holds its reusable profile (`experiences/<slug>/profile/customer.json` and
  `world.json`), shared by all demos and guides of that customer.
- A guide with a customer lives in the customer's context. A guide without a customer names its own context: any
  kebab-case name that is not a customer's context. `guide compose check` enforces both.
- A Presales Demo is for a customer, an industry, a business use case or a product (`experience` in its `request.json`) and lives in
  `experiences/<context>/demos/`. A context that is not a customer's has `profile/context.json` and no `customer.json`, so it is never listed
  as a customer. A demo never goes into the context of something else (the engine refuses).
- `.gitignore`: the workspace is never versioned, except the README files of `workspace/inbox/`.
- `npm test` runs in a temporary workspace (`factory/test/env.js`), never in the user's workspace.

## Logical ids

An item is named independently of layout, folder and machine:

| Id | Item |
|---|---|
| `recording:<demos\|guides>/<id>` | a recording |
| `demo-reference:<id>`, `guide-reference:<id>` | a Reference Demo, a Guide Reference |
| `world:<recording>` | a recording's business world |
| `customer:<slug>` | a customer profile (and customer world) |
| `demo-output:<context>/<demo>` | an experience demo (context: the customer's slug or the named context) |
| `guide-output:<context>/<guide>` | a guide output (context: the customer's slug or the named context) |
| `concepts:<product>` | a product's concepts |

- `@<revision>` pins a revision, for example `guide-reference:cdgc-glossary-domain@e9872099bbd9`.
- `#<file>` addresses a file inside the item, for example `customer:saudia#customer.json`.

## Stored references

- **What is stored:** pins, plans, approvals, contexts, history revisions and customer demo provenance store items as
  logical ids in a layout 2 workspace. In layout 1 they stay workspace-relative paths, unchanged.
- **Reading:** readers accept both forms. A layout 1 path found in a layout 2 workspace is read as its logical id, so
  older content keeps working.
- **Comparing:** references are compared by their key (`PATHS.keyOf`), never as raw strings.
- **Absolute paths:** never stored.
- **Item identity:** never derived from a folder path. A customer demo keeps its flow id when it moves.

- **Notation-independent hashes:** a guide output's artifact hash reads stored references in one notation (logical ids
  written as their layout 1 paths). Migrating therefore never marks an accepted output as changed and never rewrites
  its history.

## Item manifests
<!-- library/manifest.js -->


Every reference and output carries `manifest.json` (schema `factory-manifest` v1). It is derived from the item's files
(deterministic, no timestamps), written after a successful build or by `factory.js doctor --fix`, and never read by a
build. It holds:

- `id` and `kind`;
- `title` and `revision`;
- `entry` (`guide.html` or `demo.html`) and its `entry_sha256`;
- `requires`: what the item needs in the workspace (recording world and product concepts; pinned references with
  revisions; customer and customer world);
- `contracts`: the schema names and versions of its main files;
- the engine version.

`factory.js doctor` reports a missing required item, a changed entry and a manifest of another folder (copied or
renamed). Readers keep unknown optional sections and refuse an unknown major schema version.

## Migration (layout 1 → 2)

A legacy installation (content in the installation folder) is migrated into `workspace/` with the layout change. A layout 1 generic guide `outputs/guides/general/<g>` becomes its own context `experiences/<g>/guides/<g>`; `knowledge-updates/` moves to `workspace/inbox/knowledge/`.

`factory.js workspace migrate` is a dry run. It lists:

- every move;
- the product concepts copied into the installation;
- every stored reference that becomes a logical id, by file and field;
- any conflict.

`--apply` (on a verified backup) then:

1. writes a journal (`_migration/journal-<date>.json`);
2. copies the concepts;
3. rewrites the stored references by exact string replacement (the formatting and every other byte stay as they are);
4. moves the folders;
5. writes `workspace.json`.

It never rebuilds deliverables: accepted `demo.html` and `guide.html` files stay byte-identical. A later rebuild may
differ only in embedded provenance strings (customer demo `generated.reference`, Studio's folder path).
