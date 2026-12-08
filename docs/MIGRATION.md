# Migration: Windows PC and private GitHub (macOS stays supported)

This is a separate initiative from product development. No milestone work happens in it, and nothing is regenerated.
**Status (2026-12-08):**
- Steps 1–2 (baseline and portability changes) are complete and awaiting your review.
- Steps 3–6 (Git and GitHub, data bundle, Windows install, acceptance) have not started, and each needs your go-ahead.

## Approach
- **Git (private GitHub repository)** holds the Factory: code, docs, skills, configuration and the Knowledge Engine source. That is 127 files, about 2 MB (checked against `.gitignore`).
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
| **Data bundle total** | **≈ 7,725** | **≈ 16.0 GB** | |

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

## Platform differences (implemented 2026-12-08, `factory/platform.js`)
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
  - `mdm-c360-foundation`, `stc/executive-trusted-data` and the guide `cdgc-create-domain` report no issues. The guide check runs as `node factory/check.js references/guides/<id>`.
  - `factory.js check` does not resolve guide paths. This is a known, pre-existing gap and is not changed here.
- A file snapshot (5,182 files outside `.cache` and `.venv`) is identical before and after the baseline.

## Windows installation (Step 5, after Steps 3–4)
1. Install Git for Windows, Node.js 24 LTS, uv and Claude Code (native), and sign in to Claude Code.
2. Run `git config --global core.autocrlf false` and `git config --global core.longpaths true`.
3. Clone into a short path, for example `C:\dev\demo-factory-next`. The longest relative path is 180 characters.
4. Extract the data bundle into the clone with `tar -xf <bundle> -C C:\dev\demo-factory-next`, using Windows tar from PowerShell. Then verify the manifest: it must report 0 missing and 0 changed files.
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

## Continuity
- The milestones and pending items stay exactly as in [CURRENT-STATE.md](CURRENT-STATE.md):
  - M07.2 and G4 have not started.
  - G3.1c is awaiting your review, and G3.1b is deferred.
  - The Al Rajhi re-pack needs your approval.
  - Deferred items are in [ROADMAP.md](ROADMAP.md).
- The migration does not change product behavior on macOS. The regression run on 2026-12-08 is recorded in CURRENT-STATE.
