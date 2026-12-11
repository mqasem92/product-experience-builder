'use strict';
/**
 * A built demo.html read as data (shared by the technical check and the review pictures): its constants, its shell (everything
 * else: player, template, styles, settings) and the keys that say what a step's behaviour and picture depend on.
 *   readBuilt(html)        { FLOW, CAPTURES, CAPTURE_PARTS, VIEWPORTS, CHAPTERS, DEMO_TITLE, DEMO_DATA, shell }
 *   stepKeys(b, view)      one key per step; view: whatever else the caller's result depends on (window size, mode)
 *   journeyKey(b, view)    one key for what the whole-demo journey depends on: shell, settings, chapters, the structure of the
 *                          steps (not their words), the navigation, every screen
 */
const MEMO = require('../platform/memo.js'), { demoStops } = require('./player/demo-stops.js');

// The content of a built demo.html (player/assemble.js writes one constant per line) and, as `shell`, everything else in it:
// player, template, styles, settings
function readBuilt(html) {
  const out = {};
  let shell = html.replace(/\r\n/g, '\n').replace(/<meta name="demo-source"[^>]*>/, '').replace(/<title>[^<]*<\/title>/, '').replace(/<script type="text\/plain" id="dx-guide-file-\d+">[^<]*<\/script>\n?/g, '');
  for (const n of ['FLOW', 'CAPTURES', 'CAPTURE_PARTS', 'VIEWPORTS', 'CHAPTERS', 'DEMO_TITLE', 'DEMO_DATA']) {
    const m = new RegExp('^const ' + n + '\\s*= (.*);$', 'm').exec(shell);
    if (!m) throw new Error('demo.html is not a current build (no ' + n + '): rebuild it');
    out[n] = JSON.parse(m[1]); shell = shell.slice(0, m.index) + shell.slice(m.index + m[0].length);
  }
  const hash = new Map();   // a screen's content (its page and viewport), hashed once
  return { ...out, shell, screen: n => { if (!hash.has(n)) hash.set(n, MEMO.sha(out.CAPTURES[n] + JSON.stringify(out.VIEWPORTS[n] || null))); return hash.get(n); } };
}
const screenOf = b => b.screen || (n => MEMO.sha(b.CAPTURES[n] + JSON.stringify(b.VIEWPORTS[n] || null)));
// The steps where the player shows the chapter title: a chapter's first step, and the one after the opening page
const titled = (S, CH, k) => CH.some(c => c.start === k) || (k === 1 && S[0].appearance === 'MODAL');
// One key per step: all that its picture depends on. The step's number and the chapter borders are drawn (the Ring), so a
// step added or removed changes every picture; a changed title, text, highlight or click changes those of its screen only.
function stepKeys(b, view) {
  const S = b.FLOW.steps, CH = b.CHAPTERS.length ? b.CHAPTERS : [{ title: b.DEMO_TITLE, start: 0 }], stops = demoStops(S, CH, b.DEMO_DATA.inputs);
  const shell = MEMO.sha(b.shell), common = [shell, view, process.env.CHROME || '', b.FLOW.settings || null, b.DEMO_DATA.guides, S.length, CH.map(c => c.start)];
  const screen = screenOf(b);
  return S.map((s, k) => {
    const st = stops.find(x => x.points.some(p => p.i === k)), page = st.kind || s.appearance === 'MODAL';
    return MEMO.key('review-step', common, k, screen(s.node_key), st, st.points.map(p => S[p.i]), titled(S, CH, k) ? [CH[st.c], CH[st.c - 1] || null] : null, page ? [b.DEMO_TITLE, CH] : null);
  });
}

// What the journey (click, Next, wrong click, scrolling, keys, deep links, menu, settings) can depend on: not the words of a step
function journeyKey(b, view) {
  const S = b.FLOW.steps.map(s => ({ ...s, title: null, narration: null })), screens = Object.keys(b.CAPTURES).sort().map(n => [n, screenOf(b)(n)]);
  return MEMO.key('check-journey', MEMO.sha(b.shell), view, b.FLOW.settings || null, S, b.CHAPTERS, b.DEMO_TITLE, b.DEMO_DATA, screens);
}
// the window a demo is validated in: the browser check walks it, the review pictures it and the generator's static visibility warning
// assumes it, so a step is judged "in view" the same way by all three
const WINDOW = { width: 1512, height: 860 };
module.exports = { readBuilt, titled, stepKeys, journeyKey, WINDOW };
