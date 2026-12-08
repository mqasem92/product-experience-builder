# Demo Factory — Quick Start

You manage demos by talking to Claude Code in this folder. You don't need to remember commands or handle
files. Every demo is a single `demo.html` that works offline. Its `studio.html` opens the same demo for editing.
Full step-by-step guide with prompts and troubleshooting: [docs/USER-GUIDE.md](docs/USER-GUIDE.md). How it works:
[docs/SOLUTION-GUIDE.md](docs/SOLUTION-GUIDE.md).

## Where things are

| Folder | What is in it |
|---|---|
| `inbox/demos/` | Drop new demo recordings here: a HAR, a ZIP, or a folder of HARs (e.g. view + edit exports). Exported Studio files can go here too. |
| `inbox/guides/` | Drop new guide recordings here (task-focused captures for interactive product guides). |
| `references/demos/` | **Reference demos.** The full, faithful story of each recorded journey. This is your library. |
| `references/guides/` | **Guide References.** Validated interactive product guides; open `guide.html`. |
| `outputs/demos/<customer>/` | **Customer demos.** Personalized and independent; one folder per demo. |
| `recordings/demos/`, `recordings/guides/` | Imported recordings as recorded, with the original file in `original/`. You rarely need these. |
| `customers/` | Research about each customer, reused by all of that customer's demos. |
| `knowledge-updates/` | Packages of the optional Informatica Knowledge Engine (official product documentation). Claude installs them; see docs/USER-GUIDE.md 2a. |
| `archive/` | Anything set aside during cleanup. Nothing is ever deleted automatically. |

Every demo folder looks the same: **`demo.html`** (present or share this), **`studio.html`** (edit),
`edits/` (your saved changes and their history), `_internal/` (technical content, leave it alone).

## 1. A new recording → a Reference Demo
Put the HAR, ZIP or folder of HARs into `inbox/demos/`, then say:
> "I added a new recording to the inbox."
> "Process the inbox and create the reference demo."

Claude imports the recording, checks it, files the original away safely and writes the complete story
(chapters, narration, highlights). You get `references/demos/<name>/demo.html` to review.

Optional: put supporting documents (demo script, readiness guide, product docs; PDF, Word, text) in a `context/`
folder next to the HAR files. Claude uses them for the story, terminology and value; the recorded screens stay the
source of truth. To add documents to an existing reference later: "Add these documents to the <name> reference."

## 2. A customer demo
> "Create a demo for Etisalat, for their CDO and data leadership, about 20 minutes."
> "Make a persona-based demo for Emirates NBD's data stewards on regulatory reporting."

Claude asks only for what is missing (audience, duration, style), researches the customer from public sources,
picks the best reference (or tells you none fits) and builds `outputs/demos/<customer>/<demo>/demo.html`. The
product content (datasets, terms, people, values) is personalized and clearly illustrative.

## 3. Edit in the Studio
Open `studio.html` in Chrome or Edge. Edit steps, chapters, text and highlights, then press **Save** (⌘S).
The first time, choose the demo's `edits` folder. After that, Save is silent. **Build demo** writes the final
`demo.html`. The first time, choose the demo's folder and replace its `demo.html`. You can also skip this and ask
Claude to rebuild the demo.

If you skipped choosing the folder, use **⋯ → Save to edits file…**. In browsers that cannot write files
(Safari, Firefox), use **⋯ → Export edits**. The exported file lands in Downloads. Claude picks it up from there, from the
inbox or from the demo's `edits` folder when you say you exported edits or ask for a refinement.

## 4. AI refinement
After saving, just ask:
> "Write the narration for the new steps in the stc demo."
> "Improve the explanations in chapter 2 of the DEWA demo."
> "Step 12 should highlight the lineage graph instead."

Only what you ask changes. Your manual edits stay, the previous version is kept, and the demo is rebuilt.
Reload the page to see the result.

## 5. Find, rebuild, tidy
> "What demos do we have?" · "Where is the latest Emirates NBD demo?"
> "I exported my Studio edits for the DEWA demo." · "Rebuild the stc demo."
> "Apply this look (appearance file) to the stc demo." · "Clean up the workspace."

Rebuilding never re-runs the AI. It re-applies your saved changes. Cleanup shows you a list first, then moves
items into `archive/`.

## Good to know
- Edits that exist only in the browser are invisible to Claude. Save to the file, or Export.
- Customer demos are independent copies. Changing a reference later does not change existing customer demos.
- Keep recordings private. They can contain personal data. Only authorized recordings belong in the inbox.

## Commands (optional; Claude runs these for you)
```
node factory/factory.js status                    everything, with edit and build state
node factory/factory.js inbox                     process the inbox and Studio exports
node factory/factory.js import <file> --id <name> import a recording (--demo/--guide for a file outside the inbox)
node factory/factory.js reference <name> [--generate]   prepare / build a Reference Demo
node factory/factory.js context <name> [<folder>]  add supporting documents to a recording
node factory/factory.js customer library          references available for customer demos
node factory/factory.js refine <demo> --steps 3,4 / --apply   AI refinement brief / apply
node factory/factory.js rebuild <demo|all>        rebuild from saved edits
node factory/factory.js look <file> <demo>        apply an appearance file
node factory/factory.js check <demo> [--focus]    quick technical check of a built demo (read-only)
node factory/factory.js knowledge                 install / update product documentation from knowledge-updates/
node factory/factory.js tidy [--apply] [--clear-cache]   list / archive leftovers; render cache size
node factory/factory.js guide brief <id>          authoring brief of a Guide Reference (AI follows factory/intel/GUIDING.md)
node factory/factory.js guide build <id> [--check]   validate and build a Guide Reference (references/guides/<id>/guide.html)
```
Claude Code skills: `/new-recording`, `/customer-demo`, `/refine-demo`, `/demo-library`.
