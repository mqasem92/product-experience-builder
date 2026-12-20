# What's new in Product Experience Builder

Changes that matter to people who use the Builder, newest first. The date of the newest entry is the Builder's version (`node factory/factory.js doctor --summary` shows it).
Each entry says whether you need to do anything after updating. Improvements without an entry arrive with the next update all the same.

## 2026-12-20.5: The Marketplace
- Ask "What's on the Hub?" or "Show me the Marketplace": Claude shows what is installed and what can be downloaded (Reference Bundles and Knowledge Bases), your products first. Pick any number of items by their numbers, a product or *all*; Claude installs them and continues.
- "I want to create a new demo. What's available?" (or a guide) now starts with what you can build on: installed and downloadable references in one table, before any other question.
- When a request needs a reference or a product's Knowledge Base you don't have, Claude checks the Hub, offers it once, and continues your request after installing it. Answers that rest on the Knowledge Base wait until it is installed.
- The Hub is read only when needed: nothing runs on a schedule and nothing announces new content.

Action needed: none.

## 2026-12-20.4: Installation in one command
- A new colleague installs the Builder with one command, in PowerShell on Windows or Terminal on macOS (README, "Get started"): with Claude Code already installed, it installs what else is missing (Git, Node.js, uv) after one question, puts the Builder in the home folder (or a folder you type), prepares everything and opens Claude Code there.
- Claude then guides the rest in the same conversation: your products, their Knowledge Bases (searchable as soon as they are installed), ready-made Reference Bundles, Product Experience Capture for a browser on your computer, and your first demo or guide. No restart is needed.
- "What can I make?" now also mentions questions answered directly from the installed product documentation.
- New Product Experience Capture installations go into your home folder, which OneDrive does not synchronize; an existing installation stays where it is. Claude no longer repeats installation steps for a browser that already has Capture.
- The installation guide (README "Get started", docs/user/INSTALL.md) is now step by step: Option 1, one command (recommended), or Option 2, manual, each for Windows and macOS separately. Updates, workspaces and moving to another computer are in docs/user/MAINTENANCE.md.

Action needed: none.

## 2026-12-20.3: Guided installation and published content
- A new colleague installs the Builder with one prompt in Claude Code (README, "Install with Claude"): Claude installs it into the folder Claude Code was opened in, asks before installing any program, asks which products you work with and installs what you choose. An interrupted setup continues where it stopped ("continue the setup").
- "What can I install?" lists the Knowledge Bases, Reference Bundles and Product Experience Capture versions published for your products, with what is already installed here. Claude downloads, checks and installs what you choose: no files to move by hand.
- Product Experience Capture is installed into one fixed folder per browser (`DocumentsProduct Experience Capture`), so a newer version only needs Reload in Chrome, Edge or Brave.
- You can start without recording anything: install a Reference Bundle and create a demo from it.

Action needed: none.

## 2026-12-20.2: Safe updates
- Say "Update my Builder" to update: Claude shows what the new version brings and what happens to your own changes, and updates after your approval. Your workspace is never touched.
- Product knowledge and services added on your computer are kept and combined with the new version; every file an update changes is first kept in `archive/updates/`.
- "Go back to the previous version" undoes the last update; if you changed something since, Claude asks first. The five newest update archives are kept.
- At most once a day, at the start of a session, the Builder checks quietly whether a newer version exists, and Claude mentions it once.
- An installation from before this version updates to it once with `git fetch origin`, then `git show origin/main:factory/update/bootstrap.js | node -` (docs/user/MAINTENANCE.md, "Update the Builder").

Action needed: none.

## 2026-12-20: Clearer conversations and a readiness overview
- Claude now talks to you the same way in every workflow, briefly and to the point: what it is about to do, short progress updates, and at the end what was made, where to open it and, when useful, the next step. Ask for more detail whenever you want it.
- It checks what your library can actually make, and the limits of your recordings, before it recommends anything.
- It explains the difference between a reusable Reference (made from a recording) and a finished demo, guide or playbook made for an audience.
- When something in the Builder itself would have to change to finish your request, Claude stops, explains why, and lets you choose: keep your installation unchanged and get a short problem report for the maintainer, or apply a local fix (which may get in the way of later updates).
- "Is everything ready?" and "What can I do?" give a short overview: what is installed, what your library holds, what is waiting in the inbox and what you can make.
- A recording of a product service the Builder does not know yet can be registered by name when you confirm its products.
- Requests unrelated to the Builder are pointed to a separate Claude Code session instead of being carried out here. Time and usage figures appear only when you ask for them.

Action needed: none.

## Earlier
After the update of 2026-12-13 (Customer-Inspired Personalization), rebuild your existing Demo References once: [docs/user/MAINTENANCE.md](docs/user/MAINTENANCE.md), "Update the Builder".
