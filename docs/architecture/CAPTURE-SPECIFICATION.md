# Capture specification: from a recording to an offline recording

Type: reference

How the Product Experience Builder obtains a recording, rebuilds every screen offline and checks the result. Recordings come only from **Product Experience Capture (PXC)**, as
`.pxcap` packages; nothing else is imported. The package format is [../contracts/pxcap.md](../contracts/pxcap.md), the normalized recording every importer writes is
[../contracts/recording.md](../contracts/recording.md), and the architecture overview is [SOLUTION-GUIDE.md](SOLUTION-GUIDE.md).

Authorization stays with the user: record only products you are allowed to use, read-only. Screen counts and resolutions vary per recording and are never hardcoded.

## 1. The way in
Put the `.pxcap` file, or a folder with it and an optional `context/` folder of documents, in `inbox/demos/` (a Reference Demo recording) or `inbox/guides/` (a guide recording). Then
`factory.js inbox` and `factory.js import`. The inbox subfolder decides the kind; a file outside the inbox needs `--demo` or `--guide`. Ids are unique across both kinds. The Factory never contacts a live
application.

## 2. What an import does (`factory/capture/pxcap/`)
- **Reads the package as untrusted input** (`package.js`): size limits, hash checks, no unknown major version.
- **Products:** the products and services are detected from the web addresses and page titles and must be confirmed (`import --products`; [../contracts/ecosystems.md](../contracts/ecosystems.md)).
- **Writes the normalized recording** to `library/<product>/recordings/<demos|guides>/<id>/` (`import.js`): one step per recorded screen, with the observed action, the fields that changed and the author's
  Focus Markers and notes. It validates the result before it reports success; a failed import leaves nothing behind.
- **Each screen** is the original DOM, styles, fonts, images and SVG icons in one self-contained page (`factory/capture/preview.js`). Shadow DOM and complex SVG are kept. Links, forms and scripts are
  neutralised, and a strict content-security policy blocks every network request. A web font whose family nothing on the screen names (in its styles or
  attributes) is left out, since a browser never loads it; a face whose family cannot be read is kept (L-138).
- **Reports** (`_internal/import-report.json`): steps, click targets, files, marks, files that could not be captured, and warnings.
- **Original:** the package moves to `<recording>/original/` only after the import is verified.
- **Playback:** a demo recording builds a playback on import; a guide recording does not. `rebuild <recording>` builds it on demand.
- **Provenance:** an optional `--authorization "<statement>"` is recorded. The Factory records the statement; it does not verify or grant authorization.

## 3. Fidelity rules of the preview writer
1. **Exact original bytes.** CSS cascade, namespaces and glyph encoding are preserved; icon-font characters are repaired, never guessed.
2. **Sprite fallback is verified.** A symbol id that means different drawings in different files is never resolved by name; an unresolved reference stays empty rather than showing a wrong icon.
3. **Live addresses** left in stylesheets or styles are blanked: a deliverable never reaches the network.
4. **Parser-safe nesting.** A live DOM can hold nestings that the HTML parser cannot rebuild (a `<button>` inside a `<button>`). `factory/capture/nesting.js` emits each such element in an inert
   `<template data-nv-nest>`, and every renderer restores it after load.
5. **Viewport and readiness.** The original viewport and aspect ratio are kept without stretch; fonts and images are awaited before a screen is shown.

## 4. Limits
Content inside frames is not shown yet, and a virtual list holds only its visible rows. A hover label that was open when the screen was recorded is part of the screen and cannot be removed yet.
