# Contract: Reference Bundles

Type: reference (contract). Owner: `factory/library/bundle.js`; commands `factory/cli/bundles.js`; tests `factory/test/bundle.test.js`. How to use them:
[BUNDLE-GUIDE.md](../user/BUNDLE-GUIDE.md). Decisions D-P27 (bundles, the Hub) and D-P29 (the bundle-owned lifecycle).

A bundle carries Reference Demos and Guide References, and what they need, from one workspace to another. It is the only interface between them. All operations are local; the
engine never uses the network for bundles.

## The file
`<id>-v<N>.pxbundle`, a ZIP file. `<id>`: lowercase kebab-case, not ending in `-kb` (Knowledge Packages) or `-v<N>`. `<N>`: 1, 2, 3 …, never reused.

| Entry | What |
|---|---|
| `bundle.json` | The manifest |
| `items/{demos,guides}/<id>/…` | A masked copy of the reference: pages, screens, structure, metadata, private map with replacements only |
| `worlds/<recording>/world.json` | The business world of a recording, when its guides are included, or its Demo Reference with a prepared demo world (`kind: "demo"`) |
| `concepts/<service>/concepts.json` | Product concepts of a private application only; those of known products belong to the installation |

**`bundle.json`:** `schema_name: "reference-bundle"`, `schema_version: "1"`, `id`, `version`, `title`, `description`, `created`, `engine.minimum` (oldest Product Experience Builder version),
`products`, `knowledge` (recommended Knowledge Bases), `items` (`id` as a logical id, `title`, `summary`, `revision`, `identity`, `products`, `capabilities`, `world`, required `concepts`),
`worlds` (`recording`, `identity`), `ecosystems` (private applications), `organizations` (declared scopes of included recordings, without the user's words), `files` (`path`, `size`, `sha256`).

**Reading:** a bundle is untrusted. Every entry must be listed and match its hash; paths are restricted by pattern; sizes are limited; nothing is extracted by name. A newer schema,
a newer `engine.minimum` or a file name that contradicts the manifest is refused.

## What never enters a bundle
Recordings; `_internal/authoring/`, pending refinements, earlier versions, reports, supporting documents (`intelligence/context/`), briefs, the Studio; customer content. Web addresses lose
their parameters, and original file names are replaced.

**Masking** (on a copy; the workspace is never changed): the reference's `private-map.json` is applied to its screens, pages and texts, and to the worlds (with the maps of all guides of the
recording). The copy's map keeps only the replacements (`masked: true`, each value mapped to itself), so the engine treats them as it did the originals. Pages are built again from the
masked sources. A remaining private value stops the bundle.

## Identity
`identity` is a hash of a reference's masked sources and decoded screens. Built pages, dates, manifests and validation stamps do not count. A reference and its imported copy have the same identity, so
re-export and re-import are recognized as identical on any machine. Revisions are not comparable between workspaces (they include the private map); identities are.

## Lifecycle (D-P29)
The **bundle id** is the identity users follow, independent of the recordings and references inside. A new recording, a refinement, an added or removed reference is the bundle's
next version (`bundle create <id>` with `--add` / `--remove`). Installing a version makes the library follow it; existing experiences are never changed.

**The installed record**, `library/bundles.json` (`schema_name: "installed-bundles"`): `bundles.<id>` = { `version`, `title`, `description`, `products`, `items` [{ `id`, `identity` }],
`worlds`, `installed` }, written when an import finishes; `removed.<reference>` = { `at` (archive path, null when deleted for good), `from`, `date`, `by` (`you` | `bundle`),
`bundles` }; `removed_bundles.<id>` = the entry and `removed`. A workspace with receipts only (installed before the record) gets it rebuilt from the receipts. Each installed
reference keeps its receipt (`_internal/bundle.json`: bundle, version, identity), which tells whether it was changed here since.

**The next version** is numbered after the highest version known here (files, archive, history, the record) and `--after <N>` (the Hub's latest, passed by the skill before a
release); its previous contents, title and description come from the latest file of this workspace or the installed record. The engine never uses the network.

## Import
Each reference of the bundle has one outcome:

| Outcome | When | Effect |
|---|---|---|
| new | not here | installed |
| same | here, same identity | skipped |
| update | here, another identity; installed from a bundle and not changed since (receipt = identity here), and no other installed bundle delivers the version here | replaced without a question |
| replace | here, another identity; made or changed here, or another installed bundle delivers the version here | waits for approval |
| declined | not here; the user removed it (`removed.<id>.by = you`) | not installed, until restored |
| unresolved | a required concept is missing, or its business world cannot be used without changing other guides or local work | not installed, with the reason |

References in the installed version of the same bundle and not in this one are **withdrawn**: archived (`removed.<id>.by = bundle`) when unchanged; waiting with the replacements
when changed or made here; staying when another installed bundle still delivers them. A version **older** than the installed one changes nothing; the **same version** with other
content is refused. The record is written when nothing waits (or `--keep`).

- **Worlds:** guides of one recording share its world. When the bundle's world differs, all guides of that recording change together (approved), and only if the bundle has every local one and
  none was made or changed here; otherwise they are unresolved. A Demo Reference and its demo world change together the same way. A world
  that is new here for a reference that is already here unchanged (prepared after it was shared) is added on its own.
- **Validation** runs in a workspace of its own before anything is installed (`doctor`, `guide build --check`, the structure of demos), with the private applications and concepts that this
  workspace will really use. A reference never becomes visible before it passed.
- **Installation** is a list of folder moves with a journal (`library/.installing.json`). An interrupted one is taken back by the next command.
- The file moves to `archive/<date>/bundles/` when nothing about it waits; otherwise it stays.

## Removing and restoring
`bundle remove <id>` takes out what an installed bundle delivered, except references another installed bundle delivers and those made here (and, with `--keep`, those changed
here). `library remove <reference>` takes out one; a bundle that delivers it does not bring it back (declined) until it is restored. Both are approved plans, move folders with
the installation journal, give every dependent experience its retained copy first, and archive (`--delete`: for good). `bundle restore <id>` and `library restore <reference>`
move the archived folders back (no approval: nothing is lost); a reference deleted for good is only no longer declined. Business worlds stay in place.

## Replacing a reference
Experiences (customer demos, composed guides) pin the reference they were made from. Before a replacement, a withdrawal or a removal, the old reference, and its world when that changes, are copied to
`library/<product>/retained/<identity>/`, and each dependent experience gets `_internal/retained.json`:
`{ schema_name: "retained-references", schema_version: "1", active, items: { "<logical id>": "<workspace path>" } }`. Commands on that experience resolve those ids to the retained copies
(`PATHS.within`), so builds, approvals and revisions stay valid. `--latest` on a command makes the experience use the current references from then on (its plan then needs approval again);
`--pinned` goes back; `--latest` is refused while a reference it keeps is not in the library. What an experience keeps already is never changed by a later replacement. The replaced reference itself moves to the archive. `doctor` reports a missing retained copy.

## Approval
`bundle create`, `import --replace`, `approve`, `reviewed`, `remove`, `retire`, `delete` and `library remove` print their plan and a code derived from it, and change nothing. The same command with `--approve <code> --statement "<the user's
words>"` acts only if the plan is still the same. Approved actions are appended to `bundles/HISTORY.md`, among them the **privacy review** of a bundle file (`privacy reviewed <id> version <N>; sha256 <sha>`: `bundle reviewed`, or `create --reviewed` with the approval after the user looked at the pages), which `inspect` and `list` show and publishing requires, and the Hub releases the skill publishes. The assistant asks with AskUserQuestion (INTENT-22) and never approves by itself.

## Distribution
The Product Experience Hub is a private GitHub repository: a catalog (`README.md`, one page per product) and one release per package version (`cdgc-glossary-v1`, `informatica-kb-v3`) with the file
attached. The engine does not know it; the skill `bundle-management` publishes with `gh`, following the Hub's `RELEASING.md`, the one standard for names, descriptions and pages.
