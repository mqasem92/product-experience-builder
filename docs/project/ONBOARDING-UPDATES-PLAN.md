# Plan: guided installation and distribution (deferred), safe updates (Milestone B)

Type: state

The milestone **User Experience, Onboarding & Updates** was approved on 2026-12-20 in parts. **Phases 1 and 2** (intent-based behaviour, the app-wide communication standard,
the readiness summary, `CHANGES.md` as the version, registration of a named new service) were accepted and merged on 2026-12-20 (D-P34).
Each milestone below starts only with the owner's approval, as a scoped usability and installation exception to the Feature Freeze. **Milestone A** is not started; **Milestone B**
was approved and implemented on 2026-12-20 (below).

## Decided for all of them
- **No operating modes.** Product use and development are told apart by the request's purpose (INTENT-24 to INTENT-27); no setting, mode hook or file guard.
- **Product concepts and services stay where they are (Option A).** `knowledge/products/<product>/concepts.json` and `knowledge/ecosystems.json` remain the only places. A
  workspace overlay, bundle-carried concepts and prebuilt concepts for unused services are not planned (prebuilt concepts stay an option for the maintainer).
- **No installer, hosted service, dashboard, telemetry, permanent background process or stored credentials.** Manual download stays the fallback for everything.
- Deterministic commands for checks, downloads and updates (no AI calls); measured performance criteria for each.

## Milestone A: guided installation and GitHub distribution
Goal: one starting point (the Builder repository). After the minimum bootstrap (Node.js 24+, Git and Claude Code installed; while the repositories are private, access and a
GitHub sign-in during the clone; `git clone`; `claude` in the folder), a colleague says "This is my first time…" and Claude guides the rest to a first deliverable.

| Part | What |
|---|---|
| `distribution.json` (installation, about 15 lines) | Where things come from: the Capture repository and its asset per browser (`…-<version>-chromium.zip`, `-firefox.zip`, `-safari.zip`), the Hub repository and its tag patterns (Knowledge Bases `<id>-kb-v<N>`, bundles `<id>-v<N>`, as in the Hub's RELEASING.md), an optional compatible Capture range. The Builder's own source is its Git remote |
| Release discovery | In this order: public GitHub release API over HTTPS without sign-in (Capture is public today); the GitHub CLI when it is installed and signed in (private Hub); otherwise the exact link and the exact inbox folder for a manual download. No token borrowed from the Git credential manager |
| A download command | Knowledge Base → `inbox/knowledge/`, then the existing `knowledge` install and verification; bundle → `inbox/bundles/`, then the existing `sync`; Capture → the archive for the user's browser unpacked into a stable folder outside the repository (an unpacked Chrome extension is loaded from it), then the browser's own steps from Capture's user guide (Firefox and Safari: temporary extensions, said plainly). Streamed to a temporary file, checked against the published size and digest when GitHub gives one |
| Skill `getting-started` | First start and onboarding: `doctor --summary`, `setup` in the background, optional uv and product documentation, content for the user's product, Capture only when they want to record, then a first deliverable that fits what is installed. Completed steps are recognized and never repeated |
| INSTALL, README, QUICK-START | Shortened to the bootstrap and "say this to Claude"; Mac notes (the first `git` may open Apple's developer tools dialog; Safari unzips downloads) |

Facts at planning time: Capture is public (releases v1.0.0 to v1.2.0); the Builder, the Hub and Product Experience Knowledge are private; Knowledge Bases and bundles are
released on the Hub; Product Experience Knowledge has no releases. Every recording names its recorder (`manifest.json` `recorder`: name, version, browser), which
`doctor --summary` already reads; the extension installed in a browser cannot be seen.

Acceptance: a fresh temporary clone reaches a first deliverable with only the bootstrap; release discovery tested against a local mock server (public, private, offline,
rate-limited, digest mismatch); nothing written outside the workspace and the chosen Capture folder.

## Milestone B: safe updates and update notifications
**Accepted 2026-12-20 (D-P35) and merged into `main`.** The result is described in docs/contracts/update.md; where it differs from the table below, the
contract applies: notices cover the Builder itself; Knowledge Base, bundle and Capture release notices need the release discovery of Milestone A. Open decisions 2 and 3 were
taken as recommended (one SessionStart hook; "later" silences that version).

| Part | What |
|---|---|
| Versions | The Builder: dated entries of `CHANGES.md` (exist since Phase 2); a notice only for a newer entry, so the maintainer decides what is announced. Knowledge Bases, bundles and Capture keep their own numbers. No release tags needed |
| An update command | Check, then a plan with one approval, then apply. Fast-forward only; `setup` only when dependencies changed; the readiness summary; the changelog's "Action needed"; "restart Claude Code" when CLAUDE.md, `.claude/` or `.mcp.json` changed. Builder, Knowledge Base, bundle and Capture updates stay distinct |
| Local changes | Workspace content: ignored by Git, untouched. Additions to concepts and the registry: merged by concept or service id with the new version, computed and shown before anything changes (**the concept merge mechanism belongs here**, decided 2026-12-20). Other local changes upstream does not touch: kept by the fast-forward and explained. Overlapping changes, files a pull would overwrite, local commits: checked first without changing anything (`git merge-tree`), explained, and a material decision asked (for example: ask the maintainer first; take the new version and keep the change as a patch in the archive; merge when no conflict was found). No branches, stashes, backup folders or resets as the standard path |
| Bootstrap for older clones | `git pull --ff-only` (Git refuses rather than overwriting); when it refuses, a one-time README note lets Claude run the new update check from the fetched version without changing anything (the update core uses only Node.js and Git) |
| Notifications | One SessionStart hook reads a cached result (no network in the hook) and, at most once every 24 hours, starts one detached short-lived refresh (`git fetch` without prompts, at most two conditional GitHub API calls, 5 s per request, 20 s in all, then it exits). Claude mentions a new version once, after the current task; "later" silences that version until a newer one. An explicit "check for updates" always shows everything |
| Skill `maintain-installation` | "Update my Builder", "check for updates", "sync with GitHub" (the Builder, not the inbox), "do I have the latest version?"; troubleshooting and the problem report (COMMUNICATION-17) |

Acceptance: every local-state case on temporary Git fixtures with zero lost changes; the hook adds under 150 ms to a session start; the refresh ends within 20 s and leaves no
process after 30 s; at most one refresh per 24 hours; the same version never mentioned twice; silent offline; Windows and macOS line endings and file locks handled.

## Open decisions (for the start of each milestone)
1. Private Hub access: the GitHub CLI when available, offered during onboarding, manual otherwise (recommended); or the GitHub CLI for everyone.
2. Notifications: one SessionStart hook (recommended); or a notice line printed by engine commands (subagents could consume it).
3. "Later": silent for that version until a newer one (recommended); or a reminder after seven days.
4. The stable folder for an unpacked Capture extension (recommended: the user's Documents, a folder per version).
