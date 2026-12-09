'use strict';
/**
 * Packed screen store (F1, solution-wide): the storage form of captured screens.
 *
 * A captured screen is a self-contained HTML document whose stylesheets, fonts and images are embedded, so the screens
 * of one product repeat the same large pieces (measured: 541 MB of recorded screens hold 12 MB of distinct content).
 * The store keeps each screen as a small skeleton plus content-addressed parts, in the pack.js format already used by
 * the deliverables (factory/capture/pack.js: tokens NUL+hash+NUL, two levels at most, byte-identical on expansion).
 *
 * Store folder:
 *   screens.json   { schema_name: "screen-store", schema_version: "1",
 *                    screens: { <node>: { w: <gzip b64 of the preview wrapper with DATA "">, s: <gzip b64 skeleton>, u: [hash] } } }
 *   parts/<hash>   gzip b64 of one part (the pack.js part format)
 *
 * Skeleton preview files: a previews/ folder may hold screen files whose DATA is a skeleton (it starts with the pack.js
 * HEAD). Their parts are resolved by hash from the store folders listed in ../parts.json ({ "dirs": [<abs path>] }),
 * from a sibling ../parts/ folder, and from every store opened in this process. readScreen() and pack() expand them, so
 * consumers see the exact recorded HTML.
 *
 *   save(dir, nodes, { previews, verify })   pack the given preview files into a store (verify: expand and compare)
 *   open(dir)                                → { dir, nodes, has(n), html(n), skeleton(n), data(n), page(n), file(n), fingerprint }
 *   restore(dir, outPreviews, nodes?)        write the preview files back: identical wrapper and HTML (the gzip bytes of
 *                                            DATA are re-compressed and may differ; integrity is checked on content)
 *   contentHash(file)                        sha256 of a preview file's wrapper and expanded HTML (archive manifests)
 *   readScreen(file)                         { page, html } of a preview file, expanded when it is a skeleton
 *   skeletonOf(file)                         { page, html } without expansion (html may start with HEAD)
 *   part(hash)                               a part's text (resolved from the registered folders)
 *   linkPreviews(previewsDir, storeDirs)     write ../parts.json so a skeleton previews folder is self-describing
 */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const PACK = require('./pack.js');

const HEAD = '\u0000P1\u0000';
const TOKEN = /\u0000([A-Za-z0-9_-]{16})\u0000/g;
const gz = s => zlib.gzipSync(Buffer.from(s, 'utf8'), { level: 9 }).toString('base64');
const gunzip = b64 => zlib.gunzipSync(Buffer.from(b64, 'base64')).toString('utf8');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const DATA_RE = /const DATA = "([^"]*)"/;

// ---- content-addressed part resolution (process-wide) ----
const DIRS = [], partMemo = new Map(), seenPreviewDirs = new Set();
const PACK_PARTS = path.join(__dirname, '..', '..', '.cache', 'pack', 'parts');
function register(dir) { if (dir && !DIRS.includes(dir) && fs.existsSync(dir)) DIRS.push(dir); }
function partB64(h) {
  if (partMemo.has(h)) return partMemo.get(h);
  for (const d of [...DIRS, PACK_PARTS]) { const f = path.join(d, h); if (fs.existsSync(f)) { const v = fs.readFileSync(f, 'utf8'); partMemo.set(h, v); return v; } }
  throw new Error('screen part ' + h + ' not found (open its screen store first)');
}
const part = h => gunzip(partB64(h));
const expand = html => PACK.expand(html, part);
const isSkeleton = html => html.slice(0, 4) === HEAD;
// every hash a skeleton needs, including the tokens inside its style parts (two levels)
function usesOf(skel) {
  const out = new Set();
  for (const m of skel.matchAll(TOKEN)) { out.add(m[1]); for (const m2 of part(m[1]).matchAll(TOKEN)) out.add(m2[1]); }
  return [...out];
}
function forPreviews(previewsDir) {
  const d = path.resolve(previewsDir);
  if (seenPreviewDirs.has(d)) return; seenPreviewDirs.add(d);
  const up = path.dirname(d), pj = path.join(up, 'parts.json');
  if (fs.existsSync(pj)) { try { for (const x of JSON.parse(fs.readFileSync(pj, 'utf8')).dirs || []) register(path.join(x, 'parts')); } catch (e) { /* unreadable pointer: parts may still resolve elsewhere */ } }
  register(path.join(up, 'parts'));
}
function linkPreviews(previewsDir, storeDirs) {
  fs.writeFileSync(path.join(path.dirname(path.resolve(previewsDir)), 'parts.json'), JSON.stringify({ dirs: [...new Set(storeDirs.map(d => path.resolve(d)))] }));
  seenPreviewDirs.delete(path.resolve(previewsDir));
}

// ---- preview files ----
function skeletonOf(file) {
  const page = fs.readFileSync(file, 'utf8'), m = page.match(DATA_RE);
  if (!m) throw new Error('no capture DATA in ' + file);
  return { page, html: gunzip(m[1]), data: m[1] };
}
function readScreen(file) {
  const s = skeletonOf(file);
  if (!isSkeleton(s.html)) return { page: s.page, html: s.html };
  forPreviews(path.dirname(file));
  return { page: s.page, html: expand(s.html) };
}
const wrap = (w, data) => gunzip(w).replace(DATA_RE, () => 'const DATA = "' + data + '"');

// ---- stores ----
function save(dir, nodes, { previews, verify = true } = {}) {
  if (!previews) throw new Error('store.save: previews folder required');
  fs.mkdirSync(path.join(dir, 'parts'), { recursive: true });
  register(path.join(dir, 'parts'));
  const screens = {}, used = new Set();
  for (const n of nodes) {   // one screen at a time: a recorded screen can be about 20 MB
    const src = skeletonOf(path.join(previews, n + '.html')), p = PACK.pack({ [n]: src.data });
    for (const h of p.uses[n]) { used.add(h); const f = path.join(dir, 'parts', h); if (!fs.existsSync(f)) fs.writeFileSync(f, p.parts[h]); }
    screens[n] = { w: gz(src.page.replace(DATA_RE, 'const DATA = ""')), s: p.captures[n], u: p.uses[n] };
    if (verify) {
      const got = gunzip(screens[n].s), html = isSkeleton(got) ? expand(got) : got;
      if (html !== (isSkeleton(src.html) ? expand(src.html) : src.html)) throw new Error('store.save: screen ' + n + ' does not expand to its recorded HTML');
      if (wrap(screens[n].w, src.data) !== src.page) throw new Error('store.save: preview wrapper of ' + n + ' does not restore');
    }
  }
  const prev = fs.existsSync(path.join(dir, 'screens.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'screens.json'), 'utf8')).screens : {};
  fs.writeFileSync(path.join(dir, 'screens.json'), JSON.stringify({ schema_name: 'screen-store', schema_version: '1', screens: { ...prev, ...screens } }));
  return { screens: nodes.length, parts: used.size };
}
function open(dir) {
  const f = path.join(dir, 'screens.json');
  if (!fs.existsSync(f)) throw new Error('no screen store in ' + dir);
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (j.schema_name !== 'screen-store') throw new Error('not a screen store: ' + f);
  register(path.join(dir, 'parts'));
  const S = j.screens, get = n => { if (!S[n]) throw new Error('screen ' + n + ' is not in the store ' + dir); return S[n]; };
  const fp = sha(Object.keys(S).sort().map(n => n + ':' + sha(S[n].s)).join('|'));
  return {
    dir, nodes: Object.keys(S), fingerprint: fp,
    has: n => !!S[n],
    skeleton: n => gunzip(get(n).s),                       // may start with HEAD
    html: n => { const s = gunzip(get(n).s); return isSkeleton(s) ? expand(s) : s; },
    data: n => get(n).s,                                   // DATA of a skeleton preview file
    page: n => gunzip(get(n).w),                           // wrapper with DATA ""
    file: (n, data) => wrap(get(n).w, data == null ? get(n).s : data),
    sha: n => sha(get(n).s),
  };
}
function restore(dir, outPreviews, nodes) {
  const st = open(dir); fs.mkdirSync(outPreviews, { recursive: true });
  for (const n of nodes || st.nodes) { const s = st.skeleton(n), html = isSkeleton(s) ? expand(s) : s;
    fs.writeFileSync(path.join(outPreviews, n + '.html'), st.file(n, gz(html))); }
  return (nodes || st.nodes).length;
}

function contentHash(file) { const s = skeletonOf(file); forPreviews(path.dirname(file)); const html = isSkeleton(s.html) ? expand(s.html) : s.html; return sha(s.page.replace(DATA_RE, 'const DATA = ""') + '\u0000' + html); }

module.exports = { contentHash, HEAD, save, open, restore, readScreen, skeletonOf, part, partB64, expand, isSkeleton, usesOf, register, forPreviews, linkPreviews, gz, gunzip };
