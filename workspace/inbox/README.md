# Inbox

Put waiting items into the subfolder for their purpose, then tell Claude Code "sync my inbox":

- `bundles/`: Reference Bundles (`.pxbundle`: ready-made demos and guides). Installed by the sync.
- `knowledge/`: knowledge packages (`.kb.zip`: official product documentation, optional). Installed by the sync.

- `demos/`: demo recordings (`.pxcap`) and exported Studio files (`*.edits.r<N>.json`,
  `*.appearance.json`). A demo recording becomes a Reference Demo, after you confirm its products.
- `guides/`: guide recordings (task-focused captures for interactive product guides).

Files left directly in `inbox/` are not processed. A recording moves to `library/<product>/recordings/<demos|guides>/<name>/original/`
after its import is verified. Installed Studio files move to `archive/<date>/inbox-processed/` (the `library/` and `archive/` folders sit next to `inbox/` in the workspace). Nothing is deleted.

Optional supporting documents (demo script, readiness guide, product documentation; PDF, Word, RTF, HTML, text or
Markdown) go in a `context/` folder inside the recording's folder, next to the `.pxcap` file. They are kept with the
original and help the AI understand the product and the intended story; the recorded screens stay the source of truth.
A folder with documents only can be added to an existing recording ("add these documents to <recording>").
