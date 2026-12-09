# Product Experience Builder: Quick Start

Type: reference

You work by talking to an AI assistant (Claude Code) in this folder. You do not need to remember commands or handle
files. Every Presales Demo is one `demo.html` and every Interactive Guide one `guide.html`; both work offline. More
detail: [docs/user/USER-GUIDE.md](docs/user/USER-GUIDE.md) (prompt playbook), [docs/user/INSTALL.md](docs/user/INSTALL.md),
[docs/architecture/SOLUTION-GUIDE.md](docs/architecture/SOLUTION-GUIDE.md).

## 1. Check the installation
```
node factory/factory.js doctor
```
It shows where the workspace is, its layout, Node.js, Chromium and the optional Knowledge Engine, and ends with "No
problems found" when ready. Not installed yet: [docs/user/INSTALL.md](docs/user/INSTALL.md).

## 2. Where things are
Your content lives in your **workspace**, the `workspace/` folder of this installation by default (`doctor` shows where). Paths below are inside it. Items move through three stages: **inbox** (incoming), **library** (reusable), **experiences** (generated deliverables).

| Folder | What is in it |
|---|---|
| `inbox/demos/`, `inbox/guides/` | Drop new recordings here (a HAR, a ZIP or a folder of HARs): demo recordings or task-focused guide recordings. Exported Studio edits can go here too. |
| `inbox/knowledge/` | Packages for the optional Knowledge Engine (official product documentation); the assistant installs them. |
| `library/` | The reusable layer. `recordings/` holds imported recordings (originals kept in `original/`), `references/demos/` the **Reference Demos** (full, faithful journeys), `references/guides/` the **Guide References** (one task each), `worlds/` the business worlds of recordings. |
| `experiences/<context>/` | The generated deliverables, one folder per **context**: a customer, a use case, a product overview or a learning objective (no customer is required). `demos/<demo>/` holds Presales Demos, `guides/<guide>/` Interactive Guides, and a customer's context also holds `profile/` (public research, reused by all its deliverables). |
| `archive/` | Anything set aside. Nothing is deleted automatically. |

A demo folder holds **`demo.html`** (present or share this), `studio.html` (edit), `edits/` (your saved changes and
their history) and `_internal/` (technical content, leave it alone). A guide folder holds **`guide.html`**.
The assistant finds items by name, so you never type paths.

## 3. The main journeys
Say what you want in your own words. The assistant asks only for what is missing.

**Process a new recording.** Put it in `inbox/demos/` (to show a capability) or `inbox/guides/` (to teach tasks).
> "I added a new recording to the inbox." · "Process the inbox."

The recording is imported and verified, the original filed away. A demo recording becomes a Reference Demo; a guide
recording is analyzed into tasks, you review the task plan once, and Guide References are created.
Results: `library/references/demos/<id>/demo.html`, `library/references/guides/<id>/guide.html`.

**Create a Reference Demo.**
> "Create the reference demo from the new recording." · "Regenerate the reference using the supporting documents."

The assistant writes the full story (chapters, narration, highlights) and builds it. Optional supporting documents
(demo script, product docs) go in a `context/` folder next to the recording.

**Create a customer Presales Demo.**
> "Create a demo for Etisalat, for their CDO and data leadership, about 20 minutes."

The assistant researches the customer from public sources, proposes the best reference and asks you to approve it, then
builds `experiences/<customer>/demos/<demo>/demo.html` with illustrative customer content.

**Create an Interactive Guide** (with or without a customer).
> "Create an interactive guide for Riyadh Municipality covering how to create a Business Domain, a Business Term and a
> Data Governance Policy."

The assistant maps your tasks to Guide References, shows one plan for your approval, then builds one `guide.html` in
`experiences/<customer>/guides/<guide>/` in the customer's context, or in a context the assistant names for the use case or learning objective when no customer is given (for example `experiences/cdgc-fundamentals/guides/<guide>/`).

**Refine a demo or guide.** Demos: edit in the Studio (`studio.html`, press Save) and ask for AI help. Guides: ask in
words.
> "Write the narration for the new steps in the stc demo." · "In the Saudia guide, shorten the insight in step 4."
> "Go back to the previous version of the Saudia guide."

Only what you ask changes; every previous version is kept.

**Find, rebuild, share.**
> "What demos and guides do we have?" · "Where is the latest Emirates NBD demo?" · "Rebuild the stc demo." ·
> "Clean up the workspace."

Share a deliverable by sending its single `demo.html` or `guide.html`. Open a specific step with
`<file>.html#step=<step id>`. Rebuilding never re-runs the AI. Cleanup shows a list first, then moves items to
`archive/`.

## Good to know
- Edits that exist only in the browser are invisible to the assistant. Save to the file, or Export.
- Customer deliverables are independent copies. Changing a reference later does not change existing ones.
- Keep recordings private and use only authorized recordings; imports and captures take
  `--authorization "<statement>"` to record who permitted their use.
- Add "planning only" to any request to get a proposal first.
- Visual acceptance is yours. The assistant reports automated checks as technical results only.

Skills the assistant uses: `/new-recording`, `/customer-demo`, `/refine-demo`, `/demo-library`, `/interactive-guide`.
