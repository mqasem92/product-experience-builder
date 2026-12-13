# Demo experience contract: the Presales Demo template

Type: reference (contract)

How a Presales Demo behaves in front of an audience, and what its parts rely on. There is one demo template (`presenter`);
Interactive Guides use the Coach and share none of this code. The approved V5 design (2026-12-10), amended on 2026-12-13 (D-P30: the wider opening and
completion card with the template's illustrative statement): changes to it need the user's approval.

| Part | Responsibility |
|---|---|
| `factory/runtime/player/core.js` | The shared player: captured screens, scaling, crossfade. Embedded in demos and guides alike; the demo plugs in through `DemoPlayer.host()` |
| `factory/runtime/player/demo-stops.js` | The presentation model: flow steps grouped into stops (pure, tested in Node) |
| `factory/runtime/player/anchor.js` | Where a narration card goes (pure geometry) |
| `factory/runtime/player/demo-runtime.js` | The behaviour: beacon, assisted cursor, narration, intended views, typing, chapters, menu |
| `factory/runtime/themes/presenter/` | The look (`theme.css`), and the template's browser checks (`check.js`) |
| `factory/runtime/player/demo-parts.js` | Assembles these parts, for `build-demo.js` and the Studio |

## Steps and stops
A **step** is a step of the flow: its number (shown in the ring and the menu), its id, its deep link and how a refinement
names it never change. A **stop** is the steps the audience sees without the screen changing; each step is one point of
exactly one stop. A stop ends at a screen change, at a click and at a chapter.

| Step type | Shown as |
|---|---|
| `MODAL`, first step | The opening page (a card from the right; see "Opening and completion card") |
| `MODAL`, last step | The completion page, with the chapters |
| `MODAL`, anywhere else | A narration card without a pointer. Reference Demos have none (AUTHORING-6); a composed demo has one where it switches reference |
| `TOOLTIP` | A narration card that points at the explained element. Several elements (`selector.with`): the card points at the first; touching ones share one outline, separate ones get one each. An element that nearly fills the screen is outlined and the card has no pointer. No element: the card alone |
| `INVISIBLE` | No card: only the next click |

A card shows "2 of 3" when its screen has several explanations. With narration off, Next goes from screen to screen and the ring
shows the first step of each.

## Clicks and Next
- The recorded control leads on. The presenter clicks it, or Next moves a cursor there and clicks; afterwards only the
  presenter's own cursor remains. Any other click stays, brings the intended view back and points the control out.
- Click actions keep their meaning: next, previous, go to a step, finish. Next carries out a click only when it leads to the
  following stop; otherwise it moves on without one, and so does a screen without a recorded click.
- The click marker appears with the last explanation on a screen. While explanations are still to come (and the words are on), Next is the way on and no marker is shown;
  a presenter who clicks the control early still moves on.
- **Intended view.** A step's view is its screen as it first opened plus the scrolling its explanation or its control needs.
  It does not depend on what the presenter scrolled, and no recorded scroll position is assumed.
- **Typing.** When the next screen shows a new short value in the field just clicked, the demo types it there. It reads the demo's own
  screens, so personalized values apply. That screen was captured after the typing, often already scrolled on to the next control:
  the typing happens in the view where the field was clicked (when it shows the field fully), and only then does the demo move on to
  the screen's intended view.
- **Multi-line entries.** The text recorded in a multi-line field is shown; browsers would leave it empty.

## Opening and completion card (V5, amended by D-P30)
- A card from the right, up to 404 px wide (34% of the window, at least 320 px); a soft blur behind it fades out towards the left, so the product stays readable.
- **The illustrative statement belongs to the template:** under the actions, in fine print, the same words in every demo and never written by the story or the AI:
  "Illustrative demonstration. Scenarios, personas, data and configurations in this demonstration are illustrative examples prepared for this presentation. They do not
  represent any organization's actual environment, systems, data or operations." It names no customer. It appears on the opening and completion pages only.
- **The card never leaves the window:** it is at most the window's height less 100 px, centred slightly above the middle so that it clears the control. The narration (and on
  the completion page the chapter list) scrolls inside it; the heading, the actions and the statement stay in view. Short windows (≤ 700 px) get a tighter card.
- No citations, footnotes or source lists. The template's browser check confirms the statement and the actions are in view and that the card covers neither the window's edge
  nor the control.

## Inputs
- `chapters.json`: `{ id, title, from_step, product?, concepts? }`. `product` is the name under the chapter's title; optional.
- Appearance: `{ accent, mode }` (a `#rrggbb` color; `light` or `dark`), saved with the demo's edits or given as `?accent=` (without `#`), `?mode=`. What a
  viewer chooses in the menu is remembered in that browser, for that demo.
- `BRAND`: the ecosystem's logo and accent, found at build time from the recorded web addresses ([ecosystems.md](ecosystems.md)). Its accent is the default when the
  demo saves none; the registered brand colors join the menu's accents. The logo is embedded in its own colors: beside the ring on the opening page, small
  beside "Start again" on the completion page. In the dark theme it stands on white where it would not read, and the accent is lightened to 4.5:1.
- `DEMO_DATA.guides`: the Interactive Guides of the demo, `[{ id, title, steps: [index], file, open }]`, written by `factory/demos/guides.js` from
  `_internal/customer/guides.json`. Without any, the menu entry is disabled and no guide button appears.

## Explore How (Interactive Guides in a demo)
- **Offered by step.** The button beside the ring appears at the steps a guide helps with and lists those guides; the menu lists them all.
- **One file.** Each built guide page is kept whole and compressed in `demo.html` (`<script type="text/plain" id="dx-guide-file-N">`). It is unpacked in the background
  after the demo starts, and opens in a full-window frame. The demo and the guide share no code, and nothing is loaded from outside.
- **The demo waits.** While a guide is open everything behind it is inert and takes no keys. "Back to demo" (or Escape on its bar) removes the frame: the demo is at the
  same step, explanation and scroll position. The guide starts over when opened again.

## For checks
`DemoRuntime.active`: `settled`, `step`, `stop`, `point`, `stops`, `target`, `said`, `visible(id)`, `goStep(i)`, `next()`, `prev()`.
