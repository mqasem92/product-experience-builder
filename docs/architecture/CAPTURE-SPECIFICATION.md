# Capture specification: from a Navattic recording to an offline recording

Type: reference

How the Product Experience Builder obtains a recording, reads it, rebuilds every screen offline and checks the result.
The provider-independent interface (what any capture provider must write) is the contract
[../contracts/recording.md](../contracts/recording.md). This document describes the one provider that exists, Navattic
(`factory/capture/navattic/`), the structure of what it reads, the lessons that shaped the importer, and the optional
Capture Assistant. Architecture overview: [SOLUTION-GUIDE.md](SOLUTION-GUIDE.md).

Navattic is a **capture source only**. No Navattic player code is used, and no recording is replayed from the vendor.
Authorization stays with the user: record only demos you are allowed to use, read-only, and respect the vendor's terms.
Do not hardcode screen counts or resolutions: they vary per recording (fixtures have used 1920×945 and 1728×929).

## 1. Ways in

1. **A HAR you export yourself** into `inbox/demos/` (a Reference Demo recording) or `inbox/guides/` (a guide recording),
   then `factory.js inbox` / `factory.js import`. The inbox subfolder decides the kind. A file outside the inbox needs
   `--demo` or `--guide`; ids are unique across both kinds.
2. **The Capture Assistant** (optional, section 6): `factory.js capture "<editor URL>" --id <name> --guide|--demo`
   writes a validated HAR into the inbox. Adding `--reference` then imports it and prepares the reference.
3. **A supplementary HAR** recorded with DevTools "Disable cache" supplies assets the browser had cached
   (section 5, `recover-assets.js`).

Export a HAR **with content** from your own authorized demo preview: open DevTools Network before the refresh, All, Disable
cache, Preserve log, traverse every state, wait until loaded, export. A new tab may need its own HAR. A preview HAR
alone has been sufficient for DOM and flow coverage; an editor HAR can supplement it. Record and report missing captures
rather than fabricate. No private API automation, credential reuse or circumvention of access control. If permission or
support is uncertain, prefer authorized direct capture and keep the adapter replaceable.

## 2. Parsing: real responses, not endpoint guesses

HAR is JSON `log.entries[]`. The importer inspects each `request.url`, `response.status`, `response.content.mimeType`,
`response.content.text` and optional `response.content.encoding`. A text payload may be Unicode or Base64 (observed for
snapshots). Bytes are decoded once, honoring the charset, with no Latin-1/Windows-1252 round trips. Responses are
identified by parsed shape and media type, not by a fixed endpoint or GraphQL operation name. They are deduplicated by
stable key or content hash with provenance kept, and a complete successful response of the right version wins. Auth
headers, cookies, credentials, analytics payloads and unrelated account metadata are never kept.

| Observed response shape or URL | Purpose |
|---|---|
| `c.navattic.com/api/nk_...` | Snapshot serialized tree (direct JSON or base64) |
| `data.captures[]` | Capture id, name, original URL, `version.nodeKey` and anchor metadata |
| `data.projectFlowsWithDocuments.flows[].editVersion.doc.steps[]` | Ordered steps, capture references, explanations, elements and actions, theme and settings |
| `data.project`, `data.themeOrDefault`, `data.theme` | Optional project defaults and theme |
| `c.navattic.com/nv_static/...` | CSS, SVG, images and fonts by captured reference, also screenshot URLs |
| `/image-resize` or other referenced URLs | Conditional asset; MIME and body are inspected |
| app JS bundles, telemetry, workspace and CRM properties | Not needed; discarded |

Not every `nv_static` response is HTML and not every JSON is a capture: reference closure is verified, CSS URLs resolve
relative to their stylesheet, MIME and `content.encoding` are respected, binary bytes are preserved, and guessed URLs
are never fetched. The sanitization boundary (what is retained and what is discarded) is decision D-M4.

## 3. Snapshot structure and the relationship chain

A snapshot is a serialized DOM tree: `{ id, type, childNodes, customElementNames, injectedFonts, clientWidth,
clientHeight, snapshotVersion, xmlnsMap }`. Nodes carry a numeric `id`, `type`, `tagName` and `attributes`,
`childNodes` and `textContent`. Observed types: 0 document, 1 doctype, 2 element, 3 text. `isShadowHost`, `isShadow`,
`xmlns` and `isStyle` are used extensively. The importer restores SVG namespaces, transforms, `viewBox`, `defs`/`use`
references, inline styles and shadow trees (declarative shadow DOM), preserves text nodes and input state, scopes DOM ids
per capture, and never executes captured scripts or event handlers. Custom elements are kept as captured markup.

`step.capture.id -> captures[].id -> webData.version.nodeKey -> snapshot response`. Ids may repeat across steps and
several captures may reference one node key. Step order, stable step ids and capture identity are preserved. Selector
ids (`selector.nv_id`, `anchorSelector.nvId`) refer to serialized node ids. Real DOM bounds after rendering are preferred
to stored bounding boxes, which are a fallback with the ambiguity reported. No transition is assumed from an identical
URL or a timestamp gap.

Step content: `multilingualTipTapContent[]` (language and rich-text JSON; only safe text and formatting are extracted),
`appearance` (TOOLTIP, MODAL, INVISIBLE), `beacons[]` (selector, actions, highlight and beacon flags, position and
size), `hoverTooltips[]`, `triggers`, `focus`, `zoom`, `nextBtn`, `backBtn`, `showBackdrop`, `resetScrollToTop`,
`disableAutoscroll`, `lockHorizontalScroll`, `lockVerticalScroll`, `markCompleted`, `hideNavigationBtns` (many null).
Only explicitly understood, safe local actions (next, previous, go-to-step, finish) are supported; others are flagged
in the import report rather than silently mapped to Next. Vendor themes are mapped to our own presentation model only
where useful, and vendor UI is not copied.

## 4. What an import produces

`factory.js import` writes the normalized recording ([../contracts/recording.md](../contracts/recording.md)) to
`library/recordings/<demos|guides>/<id>/` (layout 1: `recordings/…`), then validates it before it reports success.

- **Each screen** is the original DOM, styles, fonts, images and SVG icons embedded in one self-contained page. Shadow DOM
  and complex SVG are kept. Links, forms and scripts are neutralised, and a strict content-security policy blocks every
  network request.
- **Repairs:** text-encoding damage in icon fonts; icons referenced from sprites that are not in the recording (taken from
  the shared, provenance-aware asset library `factory/capture/navattic/asset-library/`, which grows with each import);
  elements the HTML parser would mis-nest (section 5).
- **Import report** (`_internal/import-report.json`, schema `import-report` v1): source hashes, adapter version,
  discovered and usable snapshots, the capture and step mapping, missing or duplicate bodies, viewport, anchor coverage,
  asset match outcomes, unresolved dependencies, unsupported elements and actions, sanitization counts (never raw
  secrets) and warnings. Assets the browser had cached and never recorded are listed in it.
- **Original storage:** the original file moves to `<recording>/original/` only after the import is verified. HARs there are
  stored losslessly compressed (`<name>.har.gz`, gzip level 9, about 7× smaller). The plain HAR is removed only after
  the archive decompresses to identical bytes; permissions and dates are kept. The importer and
  `recover-assets.js harvest` read `.har.gz` transparently, with the name and fingerprint of the uncompressed HAR, so a
  re-import matches the first import. ZIP recordings are already compressed and stay as they are. Older uncompressed
  originals and plain HARs set aside in `archive/` are compressed by `tidy --apply` (or `tidy --apply --originals`).
- **Playback:** a demo recording builds a playback on import; a guide recording does not (the guide pipeline never uses it).
  `rebuild <recording>` builds it on demand.
- **Provenance:** an optional `--authorization "<statement>"` is recorded in the manifest. The Factory records the
  statement; it does not verify or grant authorization.

Vendor completeness is not assumed: a sanitized HAR does not guarantee that response bodies are safe, all inputs are
verified for sensitive content, and visual review is the user's.

## 5. Asset reconstruction lessons (implemented in `import-har.js`)

1. **Exact original bytes first.** The importer normalizes safely, keeps original query and version provenance, and
   resolves `url(...)`, linked stylesheets, inline CSS, `@font-face`, pseudo-elements, external SVG sprites
   (`use href` / `xlink:href`), shadow styling and nested dependencies. CSS cascade, namespaces and glyph encoding are
   preserved: icon-font characters such as `content: "\f128"` must not become mojibake. That corruption came from CSS
   decoding, not from an absent font.
2. **Compatible-sprite fallback is verified, never approximate.** If an exact sprite is missing, other captured sprites
   with the same symbol id are checked for geometry, `viewBox`, style and product version; the same name alone is not
   enough. The shared asset library is provenance-aware. Missing or ambiguous symbols, unresolved URLs, blank images
   and restored counts are reported. Zero URL errors is never declared a visual success.
3. **One asset, two hosts.** The same `nv_static/<name>` is served from both `c.navattic.com` (what captures reference)
   and `app.navattic.com` (editor and preview requests). Bodies from either host are filed under the `c.navattic.com`
   URL. This was the main cause of "missing" icons, images and sprites that were in the HAR all along.
4. **References inside attribute values** (`style="mask-image:url(asset:…)"`) are collected, so they are embedded and not
   blanked.
5. **Single-icon sprite files.** `<use href="file.svg#icon">` may point at a non-symbol element (`<g id="icon">`); that
   element is inlined as is. Inlined ids are prefixed with the file hash, because many files reuse ids such as `icon`
   for different drawings. A symbol id with different drawings in different sprites is never resolved by name, and an
   exact HAR copy in the library wins over a reconstruction.
6. **Live URLs in stylesheets.** Live `nv_static` URLs inside `<style>` text (for example grid icon-set `mask-image`) are
   reported as unresolved and blanked in the output, never left for the browser to reach.
7. **Assets the browser never requested** (served from its cache, or never displayed) are in no HAR. The HAR-based way
   to get them is a second HAR of the same demo with "Disable cache" on, opened through the affected screens:
   `node factory/capture/navattic/recover-assets.js harvest --har <file|folder> [--apply]`. It stores only assets that a
   recording reports as unresolved, byte-exact with provenance, and the recording is then re-imported. Saved web pages
   or files from other tools are not used.
8. **Parser-safe nesting.** A live DOM can hold nestings that the HTML parser cannot rebuild from markup (a `<button>`
   inside a `<button>` closes the outer button and moves the page out of the app shell). `factory/capture/nesting.js`
   gives the serializer the parser's rules (nested buttons, links and forms, blocks inside `<p>`, list items, headings,
   options, table structure, text directly in tables). Each such element is emitted in an inert
   `<template data-nv-nest>`, and every renderer (player, Studio, import preview, evidence extraction) restores it in
   place with the DOM API (`unnest`) after load. Captures without such nestings are serialized exactly as before.
9. **Viewport and fit.** The original viewport and aspect ratio are preserved without stretch. The player calculates fit
   from the stage dimensions; one capture can serve several steps, and different aspect ratios are handled explicitly
   without cropping important controls.
10. **Readiness before display.** Fonts and images are awaited before a visible swap, and prepared captures are swapped
    without a blank layer. Unchanged captures are reused (patches and overlays update), and stale asynchronous commits
    are prevented.

## 6. The Capture Assistant (optional, `factory/capture/navattic/assistant.js`, `factory.js capture`)

Turns an authorized Navattic flow URL into one validated HAR in `inbox/demos/` or `inbox/guides/`. It is independent of
the importer, the Knowledge Engine, authoring and the player, and it is the only live access to Navattic.

- **Purpose flag:** one of `--guide` or `--demo` is required (no default). The purpose is decided from the conversation
  (INTENT.md 1a), asked once when unclear together with a missing authorization statement.
- **Method:** it opens the flow's editor page once, read-only, and reads the two responses the editor loads (the flow and
  the captures inventory). No clicks, edits, saves or publishes. Screen snapshots and every referenced asset (fonts,
  sprites, images, also those referenced only by stylesheets) come from Navattic's public CDN without cookies, paced,
  with retries. No asset is left out because of its size: deliverables share assets. It writes the HAR itself from fully
  read responses, because DevTools and Playwright's HAR recorder drop bodies.
- **Authentication:** you log in yourself in a normal, non-automated browser window (`capture login`), so Google sign-in
  works. The Factory never sees or stores credentials; an expired session stops the run, and the automated window never
  shows a login page. The session lives in `~/.demo-factory/navattic-profile` (Windows:
  `%USERPROFILE%\.demo-factory\navattic-profile`), outside every project (mode 700 on macOS). Its cookies are encrypted
  like a normal Chrome profile: macOS Keychain, or on Windows DPAPI for your Windows account; Playwright's mock keychain
  (a fixed key) is switched off. The profile is never copied between computers. Recommended: sign out of Google in that
  profile after logging in to Navattic. (The folder name is an internal identifier of the earlier project name.)
- **Sanitized and validated before the inbox**, in a private temporary folder: only Navattic flow, screen and asset
  entries, with no cookies, headers or credential fields and no e-mail addresses in API data; the flow has steps and every
  screen snapshot is present; a trial import with the importer succeeds. Only then is the HAR placed in the inbox
  (written beside the target, then renamed). On any failure nothing is placed, and an existing inbox file or recording
  is never overwritten.
- **Provenance:** the HAR's `log.comment` records the tool version, the time, the steps, the screens and any missing
  assets.
- **Limits:** Playwright's Chromium on macOS or Windows; one flow per run (the URL's `flow_id`); it depends on Navattic's
  current editor responses and CDN layout, so a Navattic change can stop it (it says so, and a manual HAR export still
  works); it needs your own login, again when the session expires.

## 7. Open questions

Exact vendor export and reuse permission (the user's responsibility), format evolution, capture-only sequencing and
anchor direction, mixed viewport and scroll state, completeness of all fonts and sprites for new products, supported
trigger semantics, and more complex canvas and graph cases. Each is validated with new authorized fixtures; vendor
internals beyond the observed fields are not assumed. Additional capture providers are future work (see
[../project/ROADMAP.md](../project/ROADMAP.md)).
