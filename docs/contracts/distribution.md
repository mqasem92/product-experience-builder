# Distribution contract: content installed from where it is published

Type: reference (contract)

How the Builder finds, downloads and installs Knowledge Bases, Reference Bundles and Product Experience Capture, so that a user never needs to know
the repositories, release pages or inbox folders. The Builder itself updates from its Git remote (docs/contracts/update.md).
Code: `knowledge/distribution.json`, `factory/update/releases.js` (Node.js built-ins only, shared with the update check), `factory/cli/get.js`.

## Sources
`knowledge/distribution.json` names only where content is published: the Product Experience Hub (Knowledge Bases and Reference Bundles) and the
Product Experience Capture repository, with their tag and file patterns, the browsers Capture supports and its folder name. Everything a user is
shown is read from the published releases at the time: products, packages, versions (with the earlier ones), sizes, SHA-256 fingerprints, the
description, a Knowledge Base's coverage and count, a bundle's Reference Demos and Guide References. Nothing about the content is kept in the Builder.

| Package | Recognized by | Product |
|---|---|---|
| Knowledge Base | tag `<ecosystem>-kb-v<N>` and a `.kb.zip` file | the ecosystem id of the tag |
| Reference Bundle | tag `<bundle id>-v<N>` and a `.pxbundle` file | the first part of the release title (`<Product> — Reference Bundle — <Name> — v<N>`, the Hub's RELEASING.md): a registered ecosystem by its title, `Cross-Product` for several products, otherwise the name as given |
| Capture | tag `v<major>.<minor>.<patch>` and files `…-<version>-<chromium\|firefox\|safari>.zip` | the browser family |

The file decides the kind: a release is a Knowledge Base only with a `.kb.zip`, a bundle only with a `.pxbundle`. Drafts, pre-releases and releases
without a matching file are left out. Counts come from the release description's tables ("What it covers", "What is inside"); a description without
them is shown without counts.

## Requests to GitHub
The public release list of each repository, without sign-in. GitHub allows 60 requests an hour per network address without sign-in, and a
conditional request may count against that limit as well. So a list checked in the last 10 minutes is used without asking (a whole guided setup
costs one request per repository); an older one is asked for again with the last answer's ETag (`If-None-Match`), so an unchanged list is
not sent again. `--refresh` asks now. The answer is cached in `<installation>/.releases-cache.json` (machine-local, ignored by Git); when GitHub
cannot be reached, refuses or the limit is reached, the cached list is used and the reason (with the time the limit ends) is said. 10 s per
request. No credentials, no tokens, no other service. Several people behind one company address share the limit.

## `get`
| Command | What happens |
|---|---|
| `get [--json] [--offline | --refresh]` | What can be installed, by product, with what is installed here and whether a newer version exists. `--offline`: the last list, no request; `--refresh`: ask now even when the list is recent |
| `get knowledge <id or product>` | The newest Knowledge Base into `inbox/knowledge/`, then the usual installation (`knowledge`: checked, the previous version kept for rollback). It needs the knowledge runtime (uv, `setup`); without it the package waits in the inbox. The first Knowledge Base needs a restart of Claude Code |
| `get bundle <id>` | The newest bundle into `inbox/bundles/`, then the usual bundle import (docs/contracts/bundle.md: changes made here are kept; a package it refuses stays in the inbox) |
| `get capture <browser>` | Capture for `chrome`, `edge`, `brave`, `firefox` or `safari` (Mac only), unpacked into one fixed folder per browser family. An existing installation stays where it is (the folder recorded in `factory.local.json`, or `<Documents>/Product Experience Capture/<family>` from before); a new one goes into `<home>/Product Experience Capture/<family>`, which OneDrive and iCloud Drive do not synchronize; `--folder` for another. Then the steps of a browser new to that folder; a browser that already loads it only reloads it after a newer version, and nothing is repeated when it is current |

An installed version that is the newest published is not downloaded again (`--force` does). Every download streams to `<file>.part`, is checked against
the published size and SHA-256 fingerprint and only then gets its name; a download that fails, stalls for 30 s or does not match leaves nothing
behind, changes nothing, and names the link and the folder for a manual download.

**Capture.** The folder stays the same from version to version: a newer version replaces its content in place, so Chrome, Edge and Brave keep the
extension, its recordings and settings, and only need Reload. The two newest downloads are kept in `downloads/` beside it, for going back. A package
whose names could leave the folder, or without `manifest.json`, is refused as a whole. Firefox and Safari load Capture only temporarily (removed when
the browser closes; Safari also after 24 hours), which the steps say. The choice (browser, version, folder) is kept in `factory.local.json`
(machine-local); without it, the version is taken from the newest recording's `recorder`.

## The Marketplace: on demand only
The skill `marketplace` is the conversation around `get`, with no command of its own. Browsing reads the live list (`get --json --refresh`); the
installations that follow reuse it (the 10-minute rule above), so what is installed is what was shown. Another workflow checks the Hub only when its
request needs a reference or a product's Knowledge Base that is not installed (`get --json`), and offers it once (INTENT-28, PRODUCT-DOCS-15). Nothing
reads the Hub on a schedule, at the start of a session or to announce new content (release notices are A3, deferred).

## `start`: the guided setup's checklist
`start [--json]` shows Setup (Node.js, the installation, the knowledge runtime), Configure (products, their Knowledge Bases, Reference Bundles, Capture) and
Create (the library, what can be made), and the one next step (`next.step`: node, setup, products, runtime, knowledge, bundles, capture, create). Every step
is recognized from what is installed, so an interrupted setup continues where it stopped. The choices that cannot be seen are recorded with
`--products <ids>` (registered ecosystems), `--bundles <ids|none>`, `--capture <browser|later>` and `--loaded` (the user confirmed Capture shows in that
browser), in `factory.local.json` ("onboarding"). Capture is reported in three states: downloaded (its folder), in the browser (confirmed, or in use
because a recording made with it is here) and not confirmed, since a browser's extensions cannot be inspected; Capture in use with the newest version
is not installed again. The browsers installed on the computer are found from the program locations in `knowledge/distribution.json`
(`capture.programs`) and offered first. Products with
published content come first. The skill `getting-started` follows it; The installation scripts (`install.ps1`, `install.sh`) come before it.

## Limits
- Corporate proxies: Node.js uses `HTTPS_PROXY` only when `NODE_USE_ENV_PROXY=1` is set. Otherwise the manual link is the fallback.
- A browser's installed extensions cannot be seen; the Capture version is what `get capture` installed, or what the newest recording names.
