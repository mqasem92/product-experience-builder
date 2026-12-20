# Setting up the Product Experience Builder: instructions for Claude

Type: reference

Claude reads this page when a user asks, in a Claude Code session opened outside the Builder, to install it (README, "Install with Claude").
It covers what comes before the Builder exists: the location, Git and Node.js, the download. Then the skill `getting-started` of the
downloaded Builder takes over. Talk to the user as `factory/standards/shared/COMMUNICATION.md` of the Builder says; until it is downloaded:
brief, plain words, no jargon, one approval for each installation on the computer, and say what happens before it happens.

## 1. Where it goes
The folder where the user opened Claude Code is the place, unless one of these applies (check them with your file tools, changing nothing):

| You find | Then |
|---|---|
| This folder, or a folder above it, is a Builder (`factory/factory.js` and `knowledge/distribution.json` in it) | Nothing is downloaded: continue with step 4 in that Builder |
| A Builder in this folder or one level below (for example `product-experience-builder/`) | Use it (it may be a setup that was interrupted): step 4 there. Never a second copy |
| A folder `product-experience-builder` here that is not a Builder | Ask what it is before anything else |
| This folder is inside another Git repository, or is the drive's root, the user's home folder itself, a system or program folder, or a synchronized folder whose sync is paused | Say why it is a poor place and propose the Documents folder; continue with the user's answer |

Otherwise the Builder goes into `<this folder>/product-experience-builder`. Say the full path in your first answer, together with the plan.

## 2. Git and Node.js 24 or newer
Check `git --version` and `node --version`. Ask once to install what is missing, naming it and what it is for.

| | Windows | macOS |
|---|---|---|
| Git | `winget install --id Git.Git -e --accept-package-agreements --accept-source-agreements` | `xcode-select --install` opens Apple's dialog: the user chooses Install and tells you when it is finished |
| Node.js | `winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements` | With Homebrew (`brew --version` works): `brew install node`. Otherwise the user installs the LTS version from nodejs.org and tells you when it is done |

Windows may ask for the user's permission (an administrator prompt): say so before. A company computer may not allow it: then give the link
(git-scm.com, nodejs.org, the version marked LTS) and wait. A program installed now is not yet on this session's PATH: on Windows use
`"C:\Program Files\Git\cmd\git.exe"` and `"C:\Program Files\nodejs\node.exe"` by their full path until Claude Code is opened again; check the version
with that path. Node.js older than 24 already installed: the same installation updates it.

## 3. The download
`git clone https://github.com/mqasem92/product-experience-builder.git "<the folder from step 1>"`. No sign-in is needed. Then confirm that
`<folder>/factory/factory.js` exists.

## 4. The rest: the skill `getting-started`
Read `<folder>/.claude/skills/getting-started/SKILL.md` in full and follow it, running every command from `<folder>`
(`node factory/factory.js …`, with node by its full path if needed). Its first step starts the installation (`setup`, a few minutes, in the
background) and asks which products the user works with; it ends when the user can create.

This session is not inside the Builder: at the end, the user opens Claude Code in `<folder>` (Windows: in a new terminal `cd "<folder>"`,
then `claude`; or the Claude desktop app, choosing that folder), confirms that they trust the folder when Claude Code asks (the Builder's own settings then apply, including its product documentation search),
and starts creating there.
