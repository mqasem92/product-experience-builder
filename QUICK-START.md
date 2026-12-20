# Product Experience Builder: Quick Start

Type: reference

After installation ([docs/user/INSTALL.md](docs/user/INSTALL.md)), you work by talking to an AI assistant (Claude Code) in this folder. You do not need to remember commands or handle
files. Every Presales Demo is one `demo.html` and every Interactive Guide one `guide.html`; both work offline. More
detail: [docs/user/USER-GUIDE.md](docs/user/USER-GUIDE.md) (prompt playbook), [docs/user/MAINTENANCE.md](docs/user/MAINTENANCE.md) (updates, workspaces),
[docs/architecture/SOLUTION-GUIDE.md](docs/architecture/SOLUTION-GUIDE.md).

## 1. Check the installation
Ask the assistant "Is everything ready?", or in a terminal:
```
node factory/factory.js doctor --summary
```
It says in a few lines what is installed, what your library holds, what is waiting in the inbox and what you can make. The full check is `node factory/factory.js doctor`;
it ends with "No problems found" when ready. What changed in each update: [CHANGES.md](CHANGES.md). Nothing in it yet: say "Get started".

## 2. Where things are
Your content lives in your **workspace**, the `workspace/` folder of this installation by default (`doctor` shows where). Paths below are inside it. Items move through three stages: **inbox** (incoming), **library** (reusable), **experiences** (generated deliverables).

| Folder | What is in it |
|---|---|
| `inbox/demos/`, `inbox/guides/` | Drop new recordings here (`.pxcap` packages of Product Experience Capture): demo recordings or task-focused guide recordings. Exported Studio edits can go here too. |
| `inbox/bundles/` | Reference Bundles (`.pxbundle`: ready-made demos and guides, from the Product Experience Hub or a colleague). "Sync my inbox" installs them. |
| `inbox/knowledge/` | Knowledge packages (official product documentation, optional). "Sync my inbox" installs them. |
| `library/<product>/` | The reusable layer, one folder per product (`cross-product/` for recordings of several). `recordings/` holds imported recordings (originals kept in `original/`), `references/demos/` the **Reference Demos** (full, faithful journeys), `references/guides/` the **Guide References** (one task each), `worlds/` the business worlds of recordings. |
| `experiences/<context>/` | The generated deliverables, one folder per **context**: a customer, a use case, a product overview or a learning objective (no customer is required). `<product>/demos/<demo>/` holds Presales Demos, `<product>/guides/<guide>/` Interactive Guides, and a customer's context also holds `profile/` (public research, reused by all its deliverables). |
| `bundles/` | Reference Bundles you made or received for review, to share. |
| `archive/` | Anything set aside. Nothing is deleted automatically. |

A demo folder holds **`demo.html`** (present or share this), sometimes `edits/` (saved step changes and
their history) and `_internal/` (technical content, leave it alone). A guide folder holds **`guide.html`**.
The assistant finds items by name, so you never type paths.

## 3. The main journeys
Say what you want in your own words. The assistant asks only for what is missing.

**Install ready-made content.** Put the downloaded files in `inbox/bundles/` and `inbox/knowledge/`.
> "Sync my inbox."

New demos and guides are installed and ready to use; you are asked before anything you have is replaced.

**Process a new recording.** Put it in `inbox/demos/` (to show a capability) or `inbox/guides/` (to teach tasks).
> "I added a new recording to the inbox." · "Process the inbox."

You confirm the products the assistant detected; the recording is imported and verified, the original filed away. A demo recording becomes a Reference Demo; a guide
recording is analyzed into tasks, you review the task plan once, and Guide References are created.
Results: `library/<product>/references/demos/<id>/demo.html`, `library/<product>/references/guides/<id>/guide.html`.

**Create a Reference Demo.**
> "Create the reference demo from the new recording." · "Regenerate the reference using the supporting documents."

The assistant writes the full story (chapters, narration, highlights) and builds it. Optional supporting documents
(demo script, product docs) go in a `context/` folder next to the recording.

**Create a Presales Demo** for a customer, an industry, a business use case or a product. A customer is never required.
> "Create a demo for Etisalat, for their CDO and data leadership, about 20 minutes." · "A demo for retail banks." ·
> "A demo about tracing where numbers come from." · "Show what the data catalog can do."

The assistant researches what the story needs, proposes the best reference and asks you to approve it, then
builds `experiences/<context>/<product>/demos/<demo>/demo.html` with illustrative content.

**Create an Interactive Guide** (with or without a customer).
> "Create an interactive guide for Riyadh Municipality covering how to create a Business Domain, a Business Term and a
> Data Governance Policy."

The assistant maps your tasks to Guide References, shows one plan for your approval, then builds one `guide.html` in
`experiences/<customer>/<product>/guides/<guide>/` in the customer's context, or in a context the assistant names for the use case or learning objective when no customer is given (for example `experiences/cdgc-fundamentals/informatica/guides/<guide>/`).

**Refine a demo or guide.** Ask in words; you review, the assistant edits.
> "Make the stc demo shorter and more executive." · "In the Saudia guide, shorten the insight in step 4."
> "Go back to the previous version of the Saudia guide."

Only what you ask changes; every previous version is kept.

**Find, rebuild, share.**
> "What demos and guides do we have?" · "Where is the latest Emirates NBD demo?" · "Rebuild the stc demo." ·
> "Clean up the workspace."

Share a deliverable by sending its single `demo.html` or `guide.html`. Open a specific step with
`<file>.html#step=<step id>`. Rebuilding never re-runs the AI. Cleanup shows a list first, then moves items to
`archive/`.

## Good to know
- A manual editor (the Studio) is built only when you ask for it.
- Deliverables are independent copies. Changing a reference later does not change existing ones.
- To share references with colleagues: "Create a bundle with …" ([docs/user/BUNDLE-GUIDE.md](docs/user/BUNDLE-GUIDE.md)).
- Keep recordings private and use only authorized recordings; imports take
  `--authorization "<statement>"` to record who permitted their use.
- Add "planning only" to any request to get a proposal first.
- Visual acceptance is yours. The assistant reports automated checks as technical results only.

Skills the assistant uses: `/new-recording`, `/customer-demo`, `/refine-demo`, `/demo-library`, `/interactive-guide`, `/bundle-management`.
