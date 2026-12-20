# Update contract: safe updates of the Builder, concept merging and update notices

Type: reference (contract)

How an installation (a Git clone) moves to a new version of the Product Experience Builder without losing the user's work, and how it learns that a new version exists.
Code: `factory/update/` (self-contained: Node.js built-ins and Git only), `factory/cli/update.js`; skill `maintain-installation`. Knowledge Bases, bundles and Product
Experience Capture keep their own versions and updates (docs/contracts/bundle.md, INSTALL.md); they are not part of this contract.

## Versions
- The Builder's version is the newest dated entry of `CHANGES.md` (`## YYYY-MM-DD: Title`, or `## YYYY-MM-DD.N: Title` for a second one on the same day). Each entry ends with
  `Action needed: …` (`none` when nothing is needed). Entries are what users are told: a change without an entry arrives with the next update but is never announced.
- A version is newer when its entry is above this installation's newest entry in the new `CHANGES.md`.

## The update: plan, one approval, apply
`node factory/factory.js update` fetches the remote's default branch (no prompt of any kind; 60 s at most) and shows the plan; nothing changes.
`… --apply --to <commit> --approve <code> --statement "<the user's words>"` (as the plan prints it) applies exactly that plan, with no new fetch. The code covers this installation's
commit, the new version's commit, every local file the update concerns (with its content) and the decisions; anything else changing since the plan is refused, and nothing is
changed.

**Integrity.** Before anything is fetched or run, `origin` must be the repository the installed version declares (`package.json` "repository"; https and SSH forms of the
same address are equal); otherwise nothing happens and the maintainer is asked. `--to` names the approved commit: the updater and the version installed are both taken from
exactly that commit, so a newer version published after the plan (fetched by the daily check, for example) changes nothing; the commit must still be part of the published
history of the default branch, so a withdrawn version is refused.

**The updater of the new version does the update.** `factory/update/bootstrap.js` takes `factory/update/` out of the fetched version into a temporary folder and runs its
`update.js` against the installation, so a fix of the updater reaches every installation at its next update, and an installation older than the updater updates the same way:

```
git fetch origin
git show origin/main:factory/update/bootstrap.js | node -
```

Preconditions: a Git clone, on the default branch, no unfinished Git operation (merge, rebase, cherry-pick). Otherwise the plan says why and nothing changes.

**How the code moves.** A fast-forward. When the installation has commits of its own, a merge, only when `git merge-tree` finds no conflict; otherwise the plan refuses and
nothing changes (the maintainer decides). No branch, stash, reset or forced checkout is part of an update.

**Local changes** (`git status`, untracked files included; the workspace is ignored by Git and never concerned):

| Case | What happens |
|---|---|
| A change the new version does not touch | Stays as it is |
| The same content on both sides | Nothing to do |
| Product concepts (`knowledge/products/<product>/concepts.json`) | Merged with the new version by concept id and field (below) |
| Product registry (`knowledge/ecosystems.json`) with services registered here | Each is added to the new version's text as one line; a service the new version registers too keeps the new entry; any other change here: as a text file |
| Another file changed on both sides, at different places | Combined by Git's three-way merge |
| A file of the user's own where the new version adds one | Set aside in the archive; the new version's file is installed |
| A file changed on both sides at the same place, or changed on one side and removed on the other | **Decision**: the new version (recommended; the user's version stays in the archive) or the user's (`--prefer new|mine`, single items `--mine "<concept id or file>,…"`) |
| Own commits that conflict with the new version | Refused; nothing changes |

**Concept merge** (base: the installation's version; here: the file as it is; new: the new version):
- a concept changed or added on one side only takes that change; removed on one side only is removed;
- changed on both sides: field by field; different fields combine; the same field with different values is a conflict;
- added on both sides: identical is one concept; different values in the same field is a conflict;
- changed on one side, removed on the other: a conflict;
- top-level fields follow the same rule; a conflict there (the Knowledge Base stamp, the title) takes the new version;
- order: the new version's, then the concepts added here; unchanged content keeps the new version's bytes; the result is verified by parsing.

**Safety.** Before anything changes, every file the update will change or move is copied as it is to `<workspace>/archive/updates/<local time>/before/`, with
`local-changes.patch` (all local changes to tracked files) and `update.json` (from, to, the items, the decisions, the user's approval, the status). If moving the code fails, the
files are put back and the installation is unchanged; if writing a merge result fails, the user's files are put back on the new version. After an update: `setup` runs when
`package.json`, `package-lock.json` or `knowledge/runtime/` changed; Claude Code must be restarted when `CLAUDE.md`, `.claude/` or `.mcp.json` changed; every new entry's
"Action needed" is shown.

**Undo.** `update --undo` returns to the version before the last update, with the files the update changed as they were before it. Only while the installation is still at
the version that update installed. Work done since the update is never replaced silently: when a file the update wrote differs from what it wrote (`update.json` keeps their
fingerprints), or another file that differs between the two versions was changed here, the undo stops, names them and changes nothing. `--undo --force` undoes anyway, keeping
those files as they are now in `after/` of the same archive folder. If moving back fails, every file is put back as it was.

**Retention.** The newest five update archives stay (the newest is the one undo uses); older ones are removed after a successful update, and the plan names them first.

## Update notices
- `factory/update/notice.js` is the Claude Code SessionStart hook (`startup`, `.claude/settings.json`). It reads `.update-state.json` (machine-local, ignored by Git) and never
  uses the network. When the last check is older than 24 hours and no check is running, it starts `check.js` detached and returns at once.
- `check.js` takes a lock (`.update-check.lock`, created exclusively; stale after 60 s, so two sessions start one check), fetches the default branch without any prompt (no
  terminal or credential dialog, SSH in batch mode; 15 s, after which the fetch and everything it started are ended), compares the changelogs, writes the state and exits
  (20 s at most in all). Offline or refused: the error is cached and nothing is shown; the next session after 24 hours tries again. On another branch nothing is fetched.
- When the state names announced versions this installation does not have, the hook prints one line of context naming the newest; Claude mentions it once, after the current
  request (COMMUNICATION-22). Each version is announced once (`notified`); "later" needs nothing. `update --check` checks now and always shows the result; `doctor --summary`
  shows a known newer version from the cache.

## Limits
- Updates come from the clone's `origin`, which must be the declared repository; a copy that is not a Git clone is installed again. Git's transport (HTTPS or SSH) authenticates
  the repository; commits are not signature-checked.
- Knowledge Base, bundle and Capture releases are not checked here (they come with guided installation and distribution, docs/project/ONBOARDING-UPDATES-PLAN.md).
- A decision applies to whole files except product concepts, which are decided per concept.
