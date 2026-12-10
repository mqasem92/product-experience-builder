'use strict';
/**
 * Product Experience Builder: reader of .pxcap packages (Product Experience Capture; format in docs/contracts/pxcap.md).
 * A package is untrusted input: entries are read into memory by declared name, sizes are limited, content is checked by hash.
 *
 *   readZip(buf)    Map(name → () => Buffer)
 *   open(file)      { manifest, visits, marks, state(sha), resource(key), fileSha, size, warnings }
 *   expand(tree, find)   a screen → { dom, assetStore, asset_hashes, missing, frames }  (input of ../preview.js buildPreviewHTML)
 */
const fs = require('fs'), zlib = require('zlib'), crypto = require('crypto');
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const MAX_ENTRY = 64 * 1048576, MAX_TOTAL = 1024 * 1048576, MAX_ENTRIES = 20000;
const NAME = /^(manifest\.json|timeline\.json|intent\.json|states\/[0-9a-f]{64}\.json|res\/[0-9a-f]{64}\.[a-z0-9]{1,8}|visual\/[\w.-]+)$/;

function readZip(buf) {
  let e = buf.length - 22; const low = Math.max(0, e - 65535);
  while (e >= low && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < low || e < 0) throw new Error('not a ZIP file');
  const count = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16), total = 0;
  if (count > MAX_ENTRIES) throw new Error('too many entries');
  const out = new Map();
  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new Error('damaged ZIP directory');
    const flags = buf.readUInt16LE(p + 8), method = buf.readUInt16LE(p + 10), packed = buf.readUInt32LE(p + 20), size = buf.readUInt32LE(p + 24), n = buf.readUInt16LE(p + 28), at = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + n);
    p += 46 + n + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
    if (!NAME.test(name)) continue;                                   // nothing is ever extracted to disk by name
    if (flags & 1 || ![0, 8].includes(method)) throw new Error(name + ': unsupported ZIP entry');
    if (out.has(name)) throw new Error(name + ' appears twice');
    if (size > MAX_ENTRY || (total += size) > MAX_TOTAL) throw new Error('package too large');
    out.set(name, () => {
      if (at + 30 > buf.length || buf.readUInt32LE(at) !== 0x04034b50) throw new Error(name + ': damaged entry');
      const s = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28), raw = buf.subarray(s, s + packed);
      const data = method ? zlib.inflateRawSync(raw, { maxOutputLength: size || 1 }) : raw;
      if (data.length !== size) throw new Error(name + ': damaged entry');
      return data;
    });
  }
  return out;
}

function open(file) {
  const buf = fs.readFileSync(file), zip = readZip(buf), warnings = [];
  const entry = n => { const f = zip.get(n); if (!f) throw new Error(n + ' is missing from the package'); return f(); };
  const json = n => { try { return JSON.parse(entry(n).toString('utf8')); } catch (e) { throw new Error(n + ': ' + e.message); } };
  const checked = (n, sha) => { const b = entry(n); if (sha256(b) !== sha) throw new Error(n + ': content does not match its hash'); return b; };
  const manifest = json('manifest.json');
  if (manifest.schema_name !== 'pxcap') throw new Error('not a pxcap package');
  const [major, minor] = String(manifest.schema_version).split('.').map(Number);
  if (major !== 1) throw new Error('pxcap version ' + manifest.schema_version + ' is not supported (1.x expected)');
  if (minor > 1) warnings.push('the package is version ' + manifest.schema_version + ': newer additions are ignored');
  const { visits } = json('timeline.json');
  if (!Array.isArray(visits) || !visits.length) throw new Error('the package has no visits');
  const ids = new Set(), num = x => Number.isFinite(x) && x > 0;
  for (const v of visits) {
    if (!/^[\w-]{1,40}$/.test(v.id || '') || ids.has(v.id)) throw new Error('visit without a unique id'); ids.add(v.id);
    if (!/^[0-9a-f]{64}$/.test(v.state || '') || !v.viewport || !num(v.viewport.width) || !num(v.viewport.height)) throw new Error('visit ' + v.id + ' without a screen or viewport');
  }
  // what the author marked (optional): broken entries are left out, they never stop an import
  let marks = [];
  if (zip.has('intent.json')) {
    const l = json('intent.json').marks;
    marks = (Array.isArray(l) ? l : []).filter(m => m && ids.has(m.visit) && (m.scope === 'screen' || m.target && /^\d+$/.test(m.target.id || '')));
    if (!Array.isArray(l) || marks.length < l.length) warnings.push('some of the author\'s marks could not be read');
  }
  const cache = new Map();
  return { manifest, visits, marks, warnings, size: buf.length, fileSha: sha256(buf),
    state: sha => JSON.parse(checked('states/' + sha + '.json', sha).toString('utf8')),
    resource(key) {
      if (!cache.has(key)) { const r = Object.hasOwn(manifest.resources || {}, key) ? manifest.resources[key] : null;
        cache.set(key, r ? { sha: r.sha256, mime: /^[\w.+-]+\/[\w.+-]+$/.test(r.media_type || '') ? r.media_type : 'application/octet-stream', ext: r.file.split('.').pop(), url: r.url || '', buf: checked(r.file, r.sha256) } : null); }
      return cache.get(key);
    } };
}

const TOKEN = /asset:~([0-9a-f]+)~/g;
function expand(tree, find, cssCache = new Map()) {
  const byHash = new Map(), missing = new Set(); let frames = 0;
  const get = key => { const r = find(key); if (!r) missing.add(key); return r; };
  const ref = key => { const r = get(key); if (!r) return ''; byHash.set(r.sha, { hash: r.sha, mimeType: r.mime, ext: r.ext, buf: r.buf, originalUrl: '' }); return 'asset:' + r.sha; };
  const resolve = v => v.replace(TOKEN, (m, k) => ref(k));
  function css(key) {
    if (!cssCache.has(key)) { const r = get(key);
      // The preview writer decodes HTML entities in style text and an end tag would close the element: both are written as
      // CSS escapes, which mean the same inside CSS strings and addresses.
      cssCache.set(key, !r ? null : r.buf.toString('utf8').replace(/<\/style/gi, '<\\/style').replace(/&(?=(amp|lt|gt|quot|#\d+|#x[0-9a-f]+);)/gi, '\\26 ')); }
    const t = cssCache.get(key); if (t === null) { missing.add(key); return ''; }
    return resolve(t);
  }
  function walk(n) {
    if (n.type === 3) return { type: 3, text: String(n.text || '').replace(/\u0000/g, ''), ...(n.is_shadow ? { is_shadow: true } : {}) };   // text directly in a shadow root too
    if (n.type !== 0 && n.type !== 2) return { type: n.type };
    if (n.frame) frames++;
    const out = { type: n.type, children: n.css ? [{ type: 3, text: css(n.css) }] : (n.children || []).map(walk) };
    if (n.type === 0) return out;
    if (!/^[a-zA-Z][\w:.-]*$/.test(n.tag || '') || n.tag === 'script') throw new Error('unexpected element in a captured screen');
    out.tag = n.tag;
    for (const k of ['is_shadow_host', 'is_shadow', 'is_style']) if (n[k]) out[k] = true;
    out.attrs = {};
    for (const [k, v] of Object.entries(n.attrs || {})) {
      if (/^on|^srcdoc$|[\s"'<>\/=]/i.test(k)) continue;
      // test attributes can repeat names shown on screen, where content replacement does not look; identifiers (which styles may use) stay
      if (/^data-(test|cy|qa)/i.test(k) && /[\s@]/.test(v)) continue;
      const s = String(v), w = resolve(s).replace(/\u0000/g, '');
      if (s.startsWith('asset:~') && !w.startsWith('asset:')) continue;      // a file that was not captured
      out.attrs[k === 'data-pxc-scroll' ? 'data-capture-scroll' : k] = w;
    }
    out.id = out.attrs['data-capture-id'];
    return out;
  }
  const dom = walk(tree);
  return { dom, assetStore: { byUrl: new Map(), byHash }, asset_hashes: [...byHash.keys()], missing: [...missing], frames };
}
function ids(tree) { const s = new Set(); (function w(n) { const i = n.attrs && n.attrs['data-capture-id']; if (i) s.add(i); (n.children || []).forEach(w); })(tree); return s; }

module.exports = { readZip, open, expand, ids, sha256 };
