# Decision notes (moved from DECISIONS.md, 2026-12-09)

Type: record

Verified facts, schemas and design notes that sat in the decisions log but are not decisions. Moved verbatim during the
Phase 2A-6 documentation governance. The decisions they relate to are D-M3 (schema approval) and D-M2 (renderer target) in
docs/project/DECISIONS.md.

---

## Verified fixture facts — 2026-12-04

| File | Contents | Verified |
|---|---|---|
| `fixtures/first poc demo file.har` | 12 unique nodekeys, 13 captures, 15 steps, 1920×945 | ✓ |
| `fixtures/adnaced poc demo har file.zip` | `_preview_app.navattic.com.har` (113,402,468 B) + `_editor_app.navattic.com.har` (39,629,119 B) | ✓ |
| `fixtures/app.navattic.com.har` | Single Relationships capture (earliest POC) | **absent** — not a blocker for M01 |

HAR data model confirmed: snapshot responses at `c.navattic.com/api/nk_*`, flow/captures via `app.navattic.com/api` GraphQL, selector fields (`nv_id`, `cssSelector`, `dimensions`), beacon actions, `multilingualTipTapContent`. PII (personal email, user ID) present in auth/session and workspace GraphQL responses; will be stripped by importer.

## Approved M01 schema — 2026-12-04

Four JSON Schema (Draft 7) files in `factory/schema/`:
- `captures-manifest.v1.schema.json` — top-level index of captures + asset registry
- `capture.v1.schema.json` — per-capture normalized snapshot envelope + DOM tree
- `flow.v1.schema.json` — ordered steps, selectors, beacons, settings; PII-stripped
- `import-report.v1.schema.json` — diagnostics, counts, unresolved assets, sanitization totals

Format version identifier: `schema_version: "1"`, `schema_name: "<type>"`.
Old POC format identifier (`infa-capture-studio-v3`) is a different incompatible format; importer/validator must reject it.

## V4 technical approach confirmed as M02 blueprint — 2026-12-04

The V4 prototype established the correct renderer pattern:
- Each capture stored as gzip+base64 HTML string; decoded on demand via `DecompressionStream`
- Rendered as `iframe.srcdoc` with restrictive CSP (`default-src 'none'`, assets as `data:` URIs) and `sandbox="allow-same-origin"`
- Shadow DOM via declarative `shadowrootmode="open"`; elements located by `data-capture-id` traversing shadow roots
- Double-buffering: hidden buffer iframe prepared and swapped atomically; same-capture reuse skips reload
- Font/image readiness awaited (`doc.fonts.ready` + `img.decode()`) before swap

This is the reference implementation pattern; the new renderer must be written cleanly, not copied from V4.
