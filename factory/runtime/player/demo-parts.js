'use strict';
/**
 * Product Experience Builder: the parts of a built Presales Demo page, for build-demo.js (Node) and the Studio (which passes the
 * same strings to its preview and to its own build): the shared player, the demo runtime and the Presales Demo template.
 * Guides never load any of it.
 *
 *   THEME                                  the one Presales Demo template
 *   demoParts({ flow, captureData, guides }) → { css, controlsCss, playerJs, controlsJs, stage, extraJs }
 *   buildDemo(title, inputs, packed, opts) assemble one self-contained demo.html
 *   typedInputs(flow, captureData)         short values the recording shows being typed: the presenter clicks a field on one screen and the
 *                                          next screen shows it filled. Read from this demo's own screens, so personalized values apply
 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const CORE = require('./core.js'), { assembleDemo } = require('./assemble.js'), { demoStops } = require('./demo-stops.js'), { anchorKit } = require('./anchor.js');
const { reachKit } = require('../../capture/reach.js'), TEXT = require('../../content/text.js');

const THEME = 'presenter';
const themes = () => ({ [THEME]: CORE.loadThemes('demo')[THEME] });

function typedInputs(flow, captureData) {
  const out = [], memo = new Map();
  const values = node => {
    if (!memo.has(node)) memo.set(node, captureData[node] ? TEXT.entered(zlib.gunzipSync(Buffer.from(captureData[node], 'base64')).toString('utf8')).filter(e => e.id && e.kind !== 'selected option') : []);
    return memo.get(node);
  };
  flow.steps.forEach((s, i) => {
    const nx = flow.steps[i + 1], id = s.beacons && s.beacons[0] && s.beacons[0].selector && s.beacons[0].selector.nv_id;
    if (!nx || id == null || nx.node_key === s.node_key) return;
    const now = values(nx.node_key).find(e => e.id === String(id)), was = now && values(s.node_key).find(e => e.id === String(id));
    if (now && (!was || was.value !== now.value) && now.value.length <= 60) out.push({ from: s.node_key, to: nx.node_key, id: String(id), text: now.value });
  });
  return out;
}

function demoParts({ flow, captureData, guides = [] }) {
  const safe = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const extraJs = '// ---- presales demo: recorded entries and interactive guides ([{ id, title, steps: [index], file, open }]), then its runtime ----\n' +
    'const DEMO_DATA = ' + safe({ inputs: typedInputs(flow, captureData), guides }) + ';\n' +
    'const DEMO_REACH = (' + reachKit.toString() + ')();\nconst DEMO_ANCHOR = (' + anchorKit.toString() + ')();\n' + demoStops.toString() + '\n' +
    fs.readFileSync(path.join(__dirname, 'demo-runtime.js'), 'utf8');
  return { css: CORE.CSS, controlsCss: '', playerJs: CORE.PLAYER_JS, controlsJs: '', stage: CORE.STAGE_HTML, extraJs };
}

// inputs: { flow, captureData, captureViewports, chapters } (runtime/inputs.js, edits applied); packed: platform/pack.js
function buildDemo(title, { flow, captureData, captureViewports, chapters }, packed, { appearance = {}, source = {}, guides = [], embed = '', brand = null } = {}) {
  return assembleDemo(demoParts({ flow, captureData, guides }), { title, flow, chapters, captures: packed.captures, parts: packed.parts, uses: packed.uses,
    viewports: captureViewports, themes: themes(), defaultTheme: THEME, appearance, source, embed, brand });
}

module.exports = { THEME, themes, demoParts, buildDemo, typedInputs };
