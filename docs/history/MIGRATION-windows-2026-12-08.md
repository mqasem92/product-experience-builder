# Migration: Windows PC and private GitHub (macOS stays supported)

Type: reference

For a normal installation, workspace setup and engine updates, see [INSTALL.md](../user/INSTALL.md). This file covers the one-time move
of the whole Factory with its data bundle.

This is a separate initiative from product development. No milestone work happens in it, and nothing is regenerated.
**Status (2026-12-08):**
- Steps 1–2 (baseline, portability changes) and Step 3 (Git, private GitHub repository) are accepted.
- Step 4 (data bundle) is created and verified on the Mac, awaiting your review (section "Data bundle" below).
- Steps 5–6 (Windows install, acceptance) were run on 2026-12-08: tests 1–9 pass, and the user approved the migration and
  the visual acceptance (test 10) on 2026-12-08. Windows is the primary workspace.
  - The cross-platform fingerprint fix is implemented, and 6 of 7 guide pins pass on Windows.
  - `cdgc-create-business-term` is an isolated legacy pin, left untouched by the user's decision (below).

## Git and GitHub (Step 3, 2026-12-08)
- Private repository: https://github.com/mqasem92/infa-demo-factory, branch `main`; initial commit `62fbb88`, 128 files.
- The commit identity is your GitHub noreply address, set for this repository only. On macOS the `gh` login is in the
  Keychain. On each computer you sign in yourself with `gh auth login --web`.

## Approach
- **Git (private GitHub repository)** holds the Factory: code, docs, skills, configuration and the Knowledge Engine source. That is about 130 files and 2 MB (checked against `.gitignore`).
- **A verified data bundle** holds the private, large workspace data. It moves once, outside GitHub, with a SHA-256 manifest.
- `.gitattributes` (`* -text`) keeps every file byte-exact. Recordings, evidence, edits and customer pins are identified by SHA-256 fingerprints of their bytes, and a CRLF conversion would break them.
- Native Windows: no WSL, Docker or Git LFS.

## Inventory (measured 2026-12-08, `.DS_Store` excluded)
| Item | Files | Size | How it moves |
|---|---:|---:|---|
| Code, docs, skills, `.claude/settings.json`, `.mcp.json`, `package*.json`, engine source | 127 | 2 MB | Git |
| `recordings/` (original `.har.gz`/`.zip`, imported captures) | 2,693 | 8,643 MB | data bundle |
| `archive/` (rollbacks, previous runtimes, code snapshots) | 1,394 | 4,307 MB | data bundle |
| `review/guide-poc` (design reference until G5) | 153 | 1,842 MB | data bundle |
| `references/` (Reference Demos and Guide References) | 416 | 531 MB | data bundle |
| `outputs/` (customer demos) | 386 | 351 MB | data bundle |
| `.cache/pack` (kept by your G1.5 decision) | 2,671 | 288 MB | data bundle |
| `tools/informatica-kb/index` + `models` (generation 2, 57 documents) | 4 | 64 MB | data bundle |
| `customers/` (customer research) | 4 | < 1 MB | data bundle (private, not in Git) |
| `inbox/` | 3 | < 1 MB | README files only (Git). **No pending recordings, edits or looks.** |
| `knowledge-updates/` | 1 | < 1 MB | README only (Git). **No pending knowledge packages.** |
| Claude memory (`~/.claude/projects/<project key>/memory/`) | 9 | < 1 MB | data bundle (`claude-memory/`), copied into the new project key on Windows |
| **Data bundle total** | **7,730** | **16.0 GB** (8.95 GB compressed) | |

**Not transferred: derived, or recreated on the new computer**
- `.cache/guide-screens` (33.5 GB): rebuilt by content on the next guide build.
- `.cache/render` (43 MB): its keys include the Chrome path.
- `tools/informatica-kb/.venv` (137 MB): macOS binaries, recreated by `uv sync --frozen`.
- `node_modules/` (18 MB): recreated by `npm ci`.
- `.DS_Store` files (46).

**Never transferred: credentials and authentication**
- The Navattic session profile `~/.demo-factory/navattic-profile` (66 MB, encrypted by the Keychain). On Windows, log in again with `capture login`.
- Claude Code sign-in and session transcripts.
- Any GitHub credentials: you authenticate `gh`/Git yourself on each computer.

**Sensitive data reviewed (2026-12-08)**
- The 13 original HARs and the ZIP contain **no cookies and no Authorization headers**. They contain 73–205 email addresses each, so they stay out of GitHub.
- `customers/` and the two C360 references (real company and person names, an open decision) are in the bundle only.
- The Git-bound files contain only placeholder addresses (`demo.user@example.com`, `redacted@example.com`), with no keys, tokens or personal paths.
- Keep the bundle on a private medium, such as an external drive. Never put it in a public or shared location.

## Exact versions
| Component | macOS (current) | Windows (required) |
|---|---|---|
| Node.js | 24.22.1 | 24.x LTS (`package.json` engines `>=24`) |
| npm | 11.19.1 | the version that comes with Node 24 |
| Playwright | 1.65.1 (`package.json`, exact; `package-lock.json`) | the same, through `npm ci` |
| Chromium for Playwright | revision 1255 (Chrome for Testing 159.0.8154.6) | `npx playwright install chromium` (the same revision, from Playwright 1.65.1) |
| uv | 0.13.13 | 0.13.x or newer |
| Python (engine, uv-managed) | 3.12.16 (`.python-version` 3.12) | 3.12, downloaded by uv |
| Engine packages (`uv.lock`, Python 3.12) | docrag 0.2.0 · onnxruntime 1.32.0 · numpy 2.5.5 · tokenizers 0.23.3 · pypdfium2 5.15.2 | the same; `uv.lock` has `win_amd64` wheels |
| Git | 2.54.0 (Apple) | Git for Windows (Claude Code uses its Git Bash) |
| Claude Code | 2.1.339 | current native Windows release, your own account |

**Optional tools**
- `rg`, `fd`, `sd`, `ast-grep`, `jq` and `bat`: the project `CLAUDE.md` lists them as preferred. Install them with winget, or note that they are absent on Windows.
- Poppler `pdftotext`: not needed, because PDF text works through the engine's pypdfium2.

## Platform differences (implemented 2026-12-08, `factory/platform/os.js`)
| Area | macOS (unchanged) | Windows |
|---|---|---|
| Chromium | `~/Library/Caches/ms-playwright/chromium-*/chrome-mac*/…` | `%LOCALAPPDATA%\ms-playwright\chromium-*\chrome-win64\chrome.exe` (or `chrome-win`); `CHROME` overrides on both |
| Playwright module | project `node_modules`, then `~/.npm/_npx` | project `node_modules`, then `%LOCALAPPDATA%\npm-cache\_npx` |
| ZIP recordings | `unzip` | `%SystemRoot%\System32\tar.exe`. Windows' bsdtar is called by full path because the GNU tar in Git Bash misreads `C:\` paths. |
| Knowledge package (`.tar.gz`) | `tar` | `System32\tar.exe`. A runtime bundle is copied with `fs.cpSync` on both systems, replacing `cp -R`. |
| PDF documents | pdftotext → PyMuPDF → pypdfium2 | pypdfium2 from the Knowledge Engine (`uv run`), no extra install |
| DOCX, ODT, HTML documents | `textutil` → built-in fallback | built-in fallback: document XML read through the system tar, then converted to text |
| DOC, RTF, RTFD, webarchive | `textutil` | **not available yet**: save as DOCX or PDF |
| Capture Assistant session | Keychain-encrypted cookies; quit with Cmd+Q | cookies encrypted by the browser with DPAPI for your Windows account; quit by closing all of its windows |
| Studio exports | `~/Downloads` | `%USERPROFILE%\Downloads`, and `OneDrive\Downloads` when OneDrive redirects it |
| Knowledge runtime install | n/a | quit Claude Code first, because its MCP server keeps the engine's files open. The command explains this when it happens. |
| Memory | `--max-old-space-size=12288` | the same, so 16 GB RAM or more is recommended |

## Baseline (macOS, 2026-12-08, before the changes; nothing was written)
- `status`: 8 recordings, 6 Reference Demos, 7 customer demos and 7 Guide References. Both task catalogs are fresh, the inbox is empty, and the Knowledge Engine is at generation 2 with 57 documents, **verified**.
- `customer build --check`: 6 of 7 pass. `al-rajhi-bank/executive-trusted-financing-data` stops with the **known** stale pin (open decision in CURRENT-STATE). This is the expected result on Windows too.
- `guide build --check`: 7 of 7 pass. `library meta --check` passes.
- `check`:
  - `mdm-c360-foundation`, `stc/executive-trusted-data` and the guide `cdgc-create-domain` report no issues. The guide check runs as `node factory/runtime/check.js references/guides/<id>`.
  - `factory.js check` did not resolve guide paths at the time; since W1 Round 1 (2026-12-08) it takes guide ids and folders.
- A file snapshot (5,182 files outside `.cache` and `.venv`) is identical before and after the baseline.

## Data bundle (Step 4, created and verified 2026-12-08)
Nothing was deleted, regenerated or cleaned up to make it. It is **not** in Git and was not uploaded anywhere.

| | |
|---|---|
| Folder | `~/claude/demo-factory-migration/` on the Mac (outside the project) |
| Archive | `demo-factory-data.tar.gz`: **8,948,784,651 bytes (8.95 GB)**, 8,048 entries |
| Archive SHA-256 | `ca40f6064f8dd917243d64d27159ba09b4648a39e91c58c3a3ec52d52c7ed20c` (also in `demo-factory-data.sha256`) |
| Manifest | `migration-manifest.sha256`: 7,730 files (16,025.9 MB) with a SHA-256 each, in standard `sha256sum` format; it is also inside the archive |
| Restore note | `RESTORE-WINDOWS.txt` (a copy is inside the archive) |

**What is inside (exact contents and folder structure, including empty folders):**
`recordings/`, `references/`, `outputs/`, `customers/`, `archive/`, `review/`, `.cache/pack/`,
`tools/informatica-kb/index/` and `models/`, plus `claude-memory/` (the 9 reviewed memory files),
`migration-manifest.sha256` and `RESTORE-WINDOWS.txt`.

**What is not inside:** `.cache/guide-screens`, `.cache/render`, `tools/informatica-kb/.venv`, `node_modules`, `.DS_Store`,
the Navattic login profile, any credentials, and Claude session transcripts.

**Reviewed memory:** the 9 files hold project decisions and feedback only. A scan found no keys, tokens, passwords or
email addresses; they mention credentials only as a rule (never transferred).

**How it was verified (macOS):**
1. The manifest was created from the live files by `tools/migration/manifest.js create`.
2. The archive was extracted completely into a scratch folder. `manifest.js verify` found 7,730 of 7,730 files identical, 0
   missing and 0 different. The entry count matches the manifest (7,721 data files, 9 memory files, the manifest, the
   restore note and 316 folders).
3. The live project still matches the manifest (7,721 identical, 0 different), and the staged memory is identical to the live memory.
4. The scratch extraction was removed afterwards.

**Keep it private:** the data holds customer research, real names in the two C360 references, and 73–205 email addresses
per original recording. Use a private medium (an encrypted external drive, or a private transfer). Never a public or shared link.

### Restore on Windows (PowerShell)
1. Clone the repository: `git clone https://github.com/mqasem92/infa-demo-factory C:\dev\demo-factory-next`.
2. Copy `demo-factory-data.tar.gz` and `demo-factory-data.sha256` to `C:\dev`. Check the archive:
   `(Get-FileHash C:\dev\demo-factory-data.tar.gz -Algorithm SHA256).Hash` must equal the hash above (case-insensitive).
3. Extract into the clone: `& "$env:SystemRoot\System32\tar.exe" -xzf C:\dev\demo-factory-data.tar.gz -C C:\dev\demo-factory-next`.
4. Verify every file: `cd C:\dev\demo-factory-next; node tools\migration\manifest.js verify --manifest migration-manifest.sha256`.
   It must print `OK: every file is present and byte-identical.` (needs Node.js; the 9 memory files are listed as `claude-memory/...`
   and are present after the extraction).
5. Install the dependencies and continue with the section below. When Claude Code has created the project's memory folder
   (start `claude` in the project once), copy `claude-memory\*` into `%USERPROFILE%\.claude\projects\<project key>\memory\`.
   Then `claude-memory\`, `migration-manifest.sha256` and `RESTORE-WINDOWS.txt` can be deleted (Git ignores them).

## Windows installation (Step 5, after Steps 3–4)
1. Install Git for Windows, Node.js 24 LTS, uv and Claude Code (native), and sign in to Claude Code.
2. Run `git config --global core.autocrlf false` and `git config --global core.longpaths true`.
3. Clone into a short path, for example `C:\dev\demo-factory-next`. The longest relative path is 180 characters.
4. Restore the data bundle and verify its manifest (section "Restore on Windows" above): 0 missing and 0 different files.
5. Run `npm ci`, then `npx playwright install chromium`, then `uv sync --frozen --directory tools/informatica-kb`. This needs internet once.
6. Start `claude` in the folder, approve the `informatica-docs` MCP server, and copy `claude-memory/*` into `%USERPROFILE%\.claude\projects\<new project key>\memory\`.
7. When a capture is needed: run `node factory/factory.js capture login`, log in yourself, then close all browser windows.

## Acceptance tests (Windows; macOS repeated)
1. The manifest verifies: every file matches.
2. `status` and `library --brief` match the baseline above.
3. `knowledge` reports generation 2, 57 documents, verified. MCP `search_docs` works in the main session and in a subagent.
4. `customer build <demo> --check` (6 pass, plus the known Al Rajhi stop) and `guide build <id> --check` (7 pass) show that the pins survived byte-exact.
5. `check` on the same three items shows no new errors. Font or Chromium differences can change geometry, and they are reported, not hidden.
6. A ZIP import into a temporary folder works (`tar.exe`).
7. Text extraction of a PDF and a DOCX in a temporary folder works.
8. The Studio "Export edits", followed by `inbox`, is picked up from Downloads.
9. Skills: `/demo-library` "what demos do we have".
10. **Your visual review** of one Reference Demo, one customer demo and one guide, offline on Windows.

## Windows results (Steps 5–6, 2026-12-08)
**Setup:** Windows 11, `C:\dev\demo-factory-next` (clone at `5988aa2`). Installed: Node 24.23.0 · npm 11.21.3 · Playwright 1.65.1 with
Chromium revision 1255 · uv 0.13.13 · engine Python 3.12.16 (`uv sync --frozen`) · Git 2.56.1 (`core.autocrlf false`,
`core.longpaths true`) · Claude Code 2.1.334.
- Archive SHA-256 matches. It was extracted with `System32\tar.exe`. The 9 memory files were copied into the project
  memory folder and are byte-identical. `claude-memory/`, `migration-manifest.sha256` and `RESTORE-WINDOWS.txt` are kept;
  delete them when you wish.
- Optional tools: `rg` and `gh` were already present.
  - Installed with winget: `fd` 10.5.2, `sd` 1.0.0, `ast-grep` 0.51.3, `jq` 1.8.2 and `bat` 0.26.1. They are on the user
    PATH and available in new shells.
  - Git Bash includes an xpdf `pdftotext` 4.06, which the PDF extraction finds first.
- A second clone at the same commit, `C:\dev\infa-demo-factory` (with `node_modules`), was left untouched.

| # | Test | Result |
|---|---|---|
| 1 | Manifest | **Pass:** 7,730 of 7,730 identical. Re-verified after all tests: unchanged. |
| 2 | `status`, `library --brief` | **Pass:** identical to the baseline (8 recordings, 6 references, 7 customer demos, 7 guides, fresh catalogs, empty inbox). |
| 3 | `knowledge`, MCP | **Pass:** generation 2, 57 documents, verified. `search_docs` works in the main session and in a subagent. |
| 4 | Pins | Customer: **pass**. 6 pass, and Al Rajhi `executive-trusted-financing-data` stops on its known stale pin. Guides: 7 of 7 failed before the fix. After the fix, **6 of 7 pass**, and `cdgc-create-business-term` is a legacy pin (see below). `library meta --check`: current. |
| 5 | `check` on 3 items | **Pass:** no issues for `mdm-c360-foundation`, `stc/executive-trusted-data` or the guide `cdgc-create-domain`. |
| 6 | ZIP import (`tar.exe`) | **Pass:** `ref-advanced-34step` was imported into a temporary folder: 34 steps, `flow.json` identical to the existing import, and repeat runs identical. Some assets and capture hashes differ from the 2026-12-04 import, which was made by an earlier importer. |
| 7 | PDF, DOCX | **Pass:** PDF through `pdftotext` and through the pypdfium2 fallback. DOCX through `tar` + XML. |
| 8 | Studio export → `inbox` | **Pass:** a headless Studio "Export edits" worked. A copy with an older revision in `%USERPROFILE%\Downloads` was found and correctly left unapplied. Nothing changed. The install-and-rebuild path was not exercised. |
| 9 | `/demo-library` | **Pass:** the request is answered from `status`. |
| 10 | Visual review | **Approved by the user (2026-12-08).** |

**Cross-platform evidence fingerprint (root cause and fix, 2026-12-08)**
- **Root cause:** `factory/evidence/extract.js` fingerprinted the screen previews by their gzip-compressed bytes.
  - Node's gzip header stores the operating system (19 on macOS, 10 on Windows).
  - Windows rebuilds the derived guide screens, because `.cache/guide-screens` is not migrated. So identical content got
    a different fingerprint.
  - More generally, compressed bytes are not reproducible across machines: Mac-made previews at the default gzip level
    can't be reproduced byte-for-byte on Windows.
- **Fix (`extract.js`):**
  1. `evidence_fingerprint` hashes each preview with its gzip OS byte set to 19.
     - All 1,249 existing previews already carry 19, so every existing fingerprint and pin is unchanged.
  2. New evidence also stores `content_fingerprint`, measured on the decompressed screens.
     - Evidence is reused when either fingerprint matches. Its stored `evidence_fingerprint` stays the value that pins refer to.
     - Evidence without `content_fingerprint`, which is every existing pin, still requires the exact legacy match. No pin
       is accepted silently.
- **Tests:** 9 focused tests pass.
  - The canonical form leaves all 1,249 previews unchanged.
  - With the Windows OS byte, both fingerprints are identical.
  - Recompressed at another level, the content fingerprint is the same and the evidence is reused.
  - One changed character changes both fingerprints and triggers re-extraction.
  - Legacy evidence is not reused for different compressed bytes.
- **Regression:** 6 of 7 guide checks pass. The customer checks match the baseline, and the manifest still verifies.
- **Rendering differences, reported:** a fresh Windows extraction differs from the macOS evidence by about 1 px in element
  geometry (fonts), which also shifts some item order. The pinned evidence is reused whenever the fingerprint matches.

**Isolated legacy issue: `cdgc-create-business-term`**
- Its pin (`cb043ced…`, 2026-12-07 11:49, the oldest guide pin) can't be reproduced from the current code on Windows,
  even with the canonical OS byte.
- Facts:
  - Its inputs (recording, private and content maps) are byte-identical, and its 30 learner screens derived now are
    identical to the screens in the Mac-built `guide.html`.
  - The step sequence and screen list match.
  - Simple derivation variants (maps, `data-*` step) don't reproduce the pin.
- Likely cause (not proven): the Mac check passed from cached screens compressed under earlier conditions. That fits the
  compressed-bytes defect above.
- The guide and its pins are unchanged, and validation is not bypassed. A safe migration would need proof that its source
  screens are identical, and only the final screens are proven.
- To resolve, either:
  1. on the Mac: run `tidy --clear-cache`, then `guide build cdgc-create-business-term --check`. If it also fails there,
     the pin was cache-dependent on both systems; or
  2. re-pin it deliberately with `guide build cdgc-create-business-term --update-source` after your review. Its story and
     guide then reference the new evidence.

## Continuity
- The milestones and pending items stay exactly as in [CURRENT-STATE.md](../project/CURRENT-STATE.md):
  - M07.2 and G4 have not started.
  - G3.1c is awaiting your review, and G3.1b is deferred.
  - The Al Rajhi re-pack needs your approval.
  - Deferred items are in [ROADMAP.md](../project/ROADMAP.md).
- The migration does not change product behavior on macOS. The regression run on 2026-12-08 is recorded in CURRENT-STATE.
