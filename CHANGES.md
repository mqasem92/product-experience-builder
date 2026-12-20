# What's new in Product Experience Builder

Changes that matter to people who use the Builder, newest first. The date of the newest entry is the Builder's version (`node factory/factory.js doctor --summary` shows it).
Each entry says whether you need to do anything after updating. Improvements without an entry arrive with the next update all the same.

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
After the update of 2026-12-13 (Customer-Inspired Personalization), rebuild your existing Demo References once: [docs/user/INSTALL.md](docs/user/INSTALL.md), "Update".
