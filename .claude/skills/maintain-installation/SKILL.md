---
name: maintain-installation
description: Update the Product Experience Builder itself, check for a newer version, or go back to the version before the last update. Use for "update my Builder", "check for updates", "is there a new version?", "do I have the latest version?", "sync with GitHub" (the Builder, not the inbox), "what's new?", "update later", "the update broke something, go back", and when the session notice says a newer version is available and the user wants it. Not for installing bundles or knowledge packages from the inbox (demo-library: "sync my inbox").
---

# Maintain the installation: updates of the Builder

Conversation: `factory/standards/shared/COMMUNICATION.md` defines how to talk to the user (tone, format, questions, progress, delivery, problems); this skill says what to accomplish and ask.

Contract: docs/contracts/update.md. All commands run from the project root. An update changes the Builder (engine, skills, standards, product knowledge), never the
workspace; the user's own changes are kept, merged or set aside in the archive, never lost.

| Request | What to do |
|---|---|
| Is there a new version / do I have the latest / what's new | `node factory/factory.js update --check`. Say whether a newer version exists and what its announced entries bring, in the user's terms; offer the update when there is one |
| Update my Builder / sync with GitHub | The update, below |
| Later / not now | Nothing to run: the notice does not repeat that version. Acknowledge briefly |
| Go back / the update broke something | `node factory/factory.js update --undo` (the version before the last update, with the files as they were). If it stops because work was done since the update, name those files and ask whether to undo anyway (`--undo --force`: that work is kept in the archive's `after/` folder) or keep the current version. Then offer a problem report for the maintainer (COMMUNICATION-17) |

## The update
1. **Plan** (nothing changes): `node factory/factory.js update`. It fetches the new version and prints what would happen: what's new (the changelog entries, with any
   action needed), what happens to local changes (kept, merged, set aside), whether setup runs or Claude Code must restart, and any decision.
2. **Present it** in the user's terms (COMMUNICATION-4): what the new version brings, that the workspace is not touched, and what happens to their own changes. Product concepts
   and registered services that were merged need one line, not a list of ids. Mention "restart Claude Code afterwards" and "setup will run (a few minutes)" when the plan says so.
3. **Decisions** only when the plan lists them (a change made here that overlaps a change in the new version, or a change on one side against a removal on the other). Explain
   each in plain words with its effect; the choices are take the new version (recommended: their version stays in the archive) or keep theirs, for all or for single items. A
   local change to the Builder itself (not concepts or services) is worth naming: keeping it means it may conflict again at the next update, and a problem report lets the
   maintainer adopt it.
4. **Ask once** for approval, then apply exactly that plan:
   the apply command the plan printed (`node factory/factory.js update --apply --to <commit> --approve <code> --statement "<the user's words>"`, with `--prefer new|mine` and
   `--mine "<concept id or file>,…"` when decided); `--to` installs exactly the approved version even if a newer one was published meanwhile. A "plan changed" refusal means
   the installation changed since: plan again and ask again. A plan refused because the installation does not fetch from the Builder's repository is for the maintainer.
5. **Report**: the version now installed and what it brings; any action needed from the changelog (for example a rebuild); where the previous files are kept when the update
   changed some (`archive/updates/<time>/`); restart Claude Code when its instructions changed. Then, when useful, `node factory/factory.js doctor --summary`.

**When it is not possible.** The plan says why (no connection or sign-in, another branch, unfinished Git operation, own commits that conflict). Say what it means and the way
forward; nothing was changed. For a sign-in problem the user runs `git fetch` once in a terminal in this folder (suggest `! git fetch`).

**An older installation** (no `update` command yet, or a plain `git pull` that refuses because of local changes): in the installation folder, `git fetch origin`, then
`git show origin/main:factory/update/bootstrap.js | node -` shows the same plan; the apply command it prints is the same one with `--apply …` added. Never stash, reset,
force or delete local files to get an update through.
