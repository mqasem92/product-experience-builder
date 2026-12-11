# Contract: the normalized recording

Type: reference (contract). Owner: capture layer (`factory/capture/`). Validator: `factory/capture/recording.js`
(`validate(dir)`), run by every capture provider before an import reports success. Test: `factory/test/recording.test.js`.

The normalized recording is the only interface between a **capture provider** (which reads a vendor's recording format)
and everything downstream (evidence, references, guides, demos, player). Downstream code reads only what this contract
names. A new provider is a new folder under `factory/capture/<provider>/` that writes this format. It needs no change
elsewhere. Two providers exist: `factory/capture/pxcap/` reads `.pxcap` packages of Product Experience Capture ([pxcap.md](pxcap.md));
`factory/capture/navattic/` reads HAR files ([../architecture/CAPTURE-SPECIFICATION.md](../architecture/CAPTURE-SPECIFICATION.md)).

## Folder

`library/recordings/<demos|guides>/<id>/` (workspace layout 1: `recordings/<demos|guides>/<id>/`; see [workspace.md](workspace.md))

| Path | Required | Content |
|---|---|---|
| `_internal/captures-manifest.json` | yes | Schema `captures-manifest` v1 (`factory/schema/captures-manifest.v1.schema.json`). Holds the provider (`adapter`, `adapter_version`), sources (`source_files`, `source_fingerprint`), the captured pages (`captures[]`: `node_key`, `viewport`, `original_url`, `source_name`, `asset_hashes`), the assets and optional provenance (below). |
| `_internal/flow.json` | yes | Schema `flow` v1. Ordered `steps[]`, each with a unique `id`, an `appearance` (`TOOLTIP`, `MODAL`, `INVISIBLE`) and the captured page it shows (`node_key`, which must be in the manifest). `selector`, `beacons`, `settings` and `patches` are optional. |
| `_internal/previews/<node_key>.html` | yes, for every page a step shows | A self-contained offline page (inline CSS, fonts, images and SVG; no external requests) with its screen as `const DATA = "…"`. Written by the provider-independent preview writer `factory/capture/preview.js`. The packed screen store may later replace DATA with a skeleton (`factory/platform/store.js`). |
| `_internal/captures/<node>.json`, `assets/`, `import-report.json` | provider-specific | Intermediate files of the Navattic provider. Downstream code must not depend on them. |
| `original/` | yes, after import | The original recording file, kept losslessly (e.g. `.har.gz`). |
| `ARCHIVED.json` | when archived | The screens are in the recording archive. The recording is valid without previews until `factory.js recording restore`. |

## Observed facts (optional)

A provider that watched the recording being made may add to a step of `flow.json`:

- `interaction`: what was observed. `type` (`click`, `key`, `enter`, `select`, `drag`) and `key` of the action taken on this screen, or `reason` when the screen was
  kept without one (`final`, `manual`, `moment`, `outcome`, `switch`, `pause`); `arrived` (`load`, `spa`, `tab`): how this screen was reached; `gap`: the recording was
  paused before it; `changes`: the fields that changed on the way here (`id`, `label`, `kind`, `value` or `redacted`).
- `marks`: what the author pointed at: `id` (a capture id, or null for the whole screen), `scope`, `label`, `note`.

Evidence (`factory/evidence/signals.js`) uses these facts in place of its guesses; a recording without them is read as before. A Reference Demo keeps the marks with its author's decision as
`author_intent` in `reference-knowledge.json`, which Customer Demos inherit (AUTHORING-43, CUSTOMER-DEMO-82). A screen's HTML may carry
`data-capture-scroll="x,y"` on an element: the scroll position it was captured at, restored by every renderer (`factory/capture/nesting.js`).

## Privacy
Marks, notes and changed fields go through the same replacements as the screens; an e-mail address in a note is removed at import.

`_internal/private-map.json` (demo recordings; guide recordings: `catalog/private-map.json`) lists what is replaced for privacy: `entities` (recorded value → placeholder) and
`keep` (texts never replaced; for a guide recording also what the discovery's privacy gate passes over, exact text only). `factory/content/privacy.js` detects the recorder's identity and environment; the map is applied to a copy of the screens
(`.cache/clean-recordings/`), visible text and hidden attributes, before evidence and authoring. The recording itself is never changed. Only mapped values change: other names
and e-mail addresses are captured data. The evidence keeps the recording's fingerprint. `factory.js check` fails while a mapped value survives in a built page.

Deliverables are cleaned once more when their screens are packed (`factory/content/clean.js`, Demos and Guides): stylesheet rules of a browser extension's
filter list that cannot match the screen, recorded addresses in markup (links, frames, sources; they become `https://example.com/`) and the data of pictures
cleared in place. Visible text and the look of the screens do not change. The recording, the reference's screens and the evidence keep what was captured.
`factory.js check` fails while any of it is in a built page; rebuilding the deliverable removes it.

## Provenance and authorization

`captures-manifest.json` may carry `provenance: { authorization, recorded_at }`. This is the user's own statement of why
they may use the recording (for example "Authorized internal Informatica demo, captured read-only by the account
owner"). Give it at import or capture with `--authorization "…"`:

```
node factory/factory.js import <file> --demo|--guide --authorization "<statement>"
node factory/factory.js capture "<editor URL>" --id x --demo|--guide --authorization "<statement>"
```

- Provenance never contains credentials, personal data or customer data.
- A recording without provenance is valid and gives a warning. Recordings imported before Phase 2A-3 have none.
- An empty statement is an error.
- The Factory records the statement. It does not verify or grant authorization (CLAUDE.md: capture only authorized
  demos, read-only).

## Validation

`validate(dir)` returns `{ E, W }`. The checks:

- the schema names and versions;
- the provider and source fingerprint are present;
- there is at least one captured page, and each has a `node_key` and a viewport;
- there is at least one step, and step ids are unique;
- every step shows a captured page;
- every shown page has a preview with screen DATA, unless the recording is archived;
- provenance, if present, has a statement.

An import that fails validation stops with the errors and reports no success.

## Providers

| Provider | Folder | Input |
|---|---|---|
| Navattic HAR (`adapter: navattic-har`) | `factory/capture/navattic/` (`import-har.js`, `assistant.js` for the optional Capture Assistant, `asset-library/`, `recover-assets.js`) | A HAR, ZIP or folder of HARs of a Navattic demo |

Versioning: an incompatible change to this contract is a new schema version (`captures-manifest` v2). Readers refuse
unknown major versions and do not silently ignore them. Optional additions (like `provenance`) stay within v1.
