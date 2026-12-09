# Addressing contract: steps and deep links

Type: reference (contract)

How a place in a built Presales Demo or Interactive Product Guide is named and opened. Implemented in the shared player
(`factory/runtime/player/core.js`) and the guide runtime (`factory/runtime/player/guide-runtime.js`); every page built
since Phase 2A closure supports it. Pages built earlier adopt it at their next build.

## Stable identifiers
| Item | Identifier | Stable across |
|---|---|---|
| Recording step | `flow.json` `steps[].id` (from the capture) | re-imports of the same capture, rebuilds |
| Reference Demo step | the recording step id | rebuilds, Studio edits (edits are keyed by it) |
| Customer demo step | `cs-<hash(flow id + source step id)>` (`factory/demos/identity.js`) | rebuilds, folder moves, layout migration (the flow id is kept once it exists) |
| Guide learner step | the flow step it shows (`GUIDE.steps[].i` → `flow.steps[i].id`) | rebuilds of the same pinned references |
| Guide page (`intro`, `task`, `done`) | its kind and task index | rebuilds |

Demo chapters have a permanent id from Phase 2B (`chapters.json`: `{ id, title, from_step, concepts? }`; ids are kept when a title or the order
changes, and `concepts` names shared product concepts as `<product>/<concept id>`). A demo built before has positional ids until its next generation.

## Deep link (minimal)
`<page>.html#step=<step id>` opens the page at that step.
- Demo: the step with that id. Guide: the first learner step that shows that flow step (never a full-page moment).
- An unknown, missing or malformed id opens at the start. Nothing else is read from the URL besides the existing
  appearance parameters (`?theme`, `?accent`, `?tooltip`).
- The link is local and offline: no tracking, no server.

## Page types (guides)
Full-page moments are data-driven: `PAGES` in `guide-runtime.js` lists them (`intro`, `task`, `done`, each with
`before`: whether it precedes its chapter's steps). A new page type is one entry there plus its template rendering
(`ui` of the theme); the runtime and the Coach theme test page types only through `isPage()`.
