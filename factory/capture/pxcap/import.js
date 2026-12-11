'use strict';
/**
 * Product Experience Builder: capture provider for .pxcap packages. Writes the normalized recording (docs/contracts/recording.md).
 *
 *   node factory/capture/pxcap/import.js --input <file.pxcap> --output <recordings folder> --id <id> [--authorization "…"]
 *
 * Each visit becomes one step with its own page: downstream merges consecutive steps that share one. The recorded action is the
 * step's selector and its click beacon (confirmed by the recorder); the last step has none. What else the recorder observed is the
 * step's `interaction`, and what the author pointed at its `marks` (docs/contracts/recording.md).
 */
const fs = require('fs'), path = require('path');
const PKG = require('./package.js'), { buildPreviewHTML } = require('../preview.js');

const VERSION = '1.1.0';
const MAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi;   // an address in a note is never needed (names: the private map)
const str = (x, n) => String(x == null ? '' : x).slice(0, n);
const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };

function importPackage({ input, output, id, authorization }) {
  const pkg = PKG.open(input), dir = path.join(output, id), I = path.join(dir, '_internal'), warnings = [...pkg.warnings];
  if (fs.existsSync(dir)) throw new Error(dir + ' exists');
  const rec = String(pkg.manifest.recording && pkg.manifest.recording.fingerprint || '');
  if (!/^[0-9a-f]{64}$/.test(rec)) throw new Error('manifest.json: recording fingerprint missing');
  const key8 = rec.slice(0, 8), json = (f, x) => fs.writeFileSync(path.join(I, f), JSON.stringify(x, null, 2));
  try {
    fs.mkdirSync(path.join(I, 'previews'), { recursive: true });
    const captures = [], steps = [], assets = new Map(), missing = new Set(), css = new Map();
    let targets = 0, frames = 0, marked = 0;
    const M = require('../../platform/metrics.js'), t0 = Date.now();
    pkg.visits.forEach((v, i) => {
      const last = i === pkg.visits.length - 1, node_key = 'pxc_' + key8 + '_' + v.id, title = v.page && v.page.title || '';
      const viewport = { width: Math.round(v.viewport.width), height: Math.round(v.viewport.height), dpr: v.viewport.dpr || 1 };
      const x = PKG.expand(pkg.state(v.state), pkg.resource, css);
      x.missing.forEach(k => missing.add(k)); frames += x.frames;
      for (const h of x.asset_hashes) assets.set(h, x.assetStore.byHash.get(h));
      fs.writeFileSync(path.join(I, 'previews', node_key + '.html'), buildPreviewHTML({ node_key, viewport, xmlns_map: {}, injected_fonts: [], dom: x.dom, asset_hashes: x.asset_hashes }, x.assetStore, { level: 1 }));
      captures.push({ id: 'cap-' + node_key, node_key, source_name: title, original_url: v.page && v.page.url || '', viewport, asset_hashes: x.asset_hashes });
      let selector = null;
      const t = v.action && v.action.target, have = PKG.ids(x.dom), o = v.observed || {};
      if (t && !last) {
        const on = [t.shown, t.control, t.id].filter(Boolean).map(String).find(k => have.has(k)), r = Array.isArray(t.rect) ? t.rect.map(Number) : [0, 0, 0, 0];
        if (on) { targets++; selector = { nv_id: on, css_selector: null, dimensions: { left: r[0], top: r[1], width: r[2], height: r[3] }, screenshot_width: viewport.width, screenshot_height: viewport.height }; }
        else warnings.push('step ' + (i + 1) + ': the clicked element is not in the captured screen' + (t.in_frame ? ' (it is inside a frame)' : ''));
      }
      if (v.action && last) warnings.push('the recording ends with an action: its result was not captured');
      const changes = (Array.isArray(o.changes) ? o.changes : []).filter(c => c && /^\d+$/.test(c.field || '')).map(c => ({ id: c.field, label: str(c.label, 80), kind: str(c.kind, 20), ...(c.redacted ? { redacted: true } : typeof c.after === 'string' ? { value: c.after.slice(0, 500) } : { value: c.after === true }) }));
      const interaction = { ...(v.action ? { type: str(v.action.type, 20), ...(v.action.key ? { key: str(v.action.key, 20) } : {}) } : { reason: str(v.kind, 20) }), ...(o.navigation ? { arrived: str(o.navigation, 10) } : {}), ...(v.resumed ? { gap: true } : {}), ...(changes.length ? { changes } : {}) };
      const marks = pkg.marks.filter(m => m.visit === v.id).map(m => ({ id: m.scope === 'screen' ? null : m.target.id, scope: str(m.scope, 10), label: str(m.target && m.target.name, 80), note: str(m.note, 1000).replace(MAIL, '[e-mail]') })).filter(m => m.id === null || have.has(m.id));
      marked += marks.length;
      steps.push({ id: 'pxc-' + key8 + '-' + v.id, order: null, capture_id: 'cap-' + node_key, node_key, title, appearance: 'TOOLTIP', narration: [], selector, interaction, ...(marks.length ? { marks } : {}), settings: { backdrop: false }, patches: [],
        beacons: selector ? [{ id: 'click-' + v.id, selector, actions: [{ type: 'next' }], show_highlight: false, hide_beacon: false }] : [] });
    });
    M.phase('screens', Date.now() - t0);
    const unused = new Set((pkg.manifest.missing || []).filter(m => m.used_by_page === false).map(m => m.key)), lost = [...missing].filter(k => !unused.has(k));
    if (lost.length) warnings.push(lost.length + ' files could not be captured');
    if (frames) warnings.push('content inside frames is not shown yet');
    for (const l of pkg.manifest.limits || []) warnings.push(String(l));
    const now = new Date().toISOString(), head = { schema_version: '1', adapter: 'pxcap', adapter_version: VERSION, source_fingerprint: rec, source_files: [{ filename: path.basename(input), sha256: pkg.fileSha, size_bytes: pkg.size }], imported_at: now };
    json('captures-manifest.json', { ...head, schema_name: 'captures-manifest', ...(authorization ? { provenance: { authorization: String(authorization), recorded_at: now.slice(0, 10) } } : {}), captures,
      assets: [...assets.values()].map(a => ({ hash: a.hash, media_type: a.mimeType, ext: a.ext, original_url: '', size_bytes: a.buf.length, validation: 'exact', provenance: 'pxcap' })) });
    json('flow.json', { schema_version: '1', schema_name: 'flow', id: 'pxc-' + key8, title: pkg.manifest.recording.title || 'Recording', source_fingerprint: rec, settings: { has_nav_btns: true, keyboard_nav: true, has_step_count: true }, steps });
    const summary = { steps: steps.length, targets, files: assets.size, missing: lost.length, ...(pkg.marks.length ? { marks: marked } : {}), warnings: warnings.length };
    json('import-report.json', { ...head, schema_name: 'import-report', summary, warnings: [...new Set(warnings)], missing: pkg.manifest.missing || [] });
    const v = require('../recording.js').validate(dir);
    if (v.E.length) throw new Error('the written recording does not meet the recording contract:\n- ' + v.E.join('\n- '));
    const packed = M.time('pack screens', () => require('../../platform/store.js').packPreviews(I));   // each distinct stylesheet, font and image once
    return { dir, summary, warnings: [...new Set(warnings)], packed };
  } catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e; }   // created here, so nothing of the user's is in it
}

if (require.main === module) {
  const input = arg('input'), output = arg('output'), id = arg('id');
  if (!input || !output || !/^[\w-]+$/.test(id || '')) { console.error('ERROR: --input <file.pxcap> --output <folder> --id <id>'); process.exit(1); }
  try {
    const r = importPackage({ input, output, id, authorization: arg('authorization') });
    console.log('Package read: ' + JSON.stringify(r.summary));
    for (const w of r.warnings) console.log('Warning: ' + w);
  } catch (e) { console.error('ERROR: ' + e.message); process.exit(1); }
}
module.exports = { importPackage };
