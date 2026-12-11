'use strict';
/**
 * Product Experience Builder: content-addressed screen parts, resolved by hash (platform layer). Shared by the packed screen
 * store (store.js) and deliverable packing (pack.js); it has no dependency on either, so they do not depend on each other.
 *
 *   register(dir)                           add a parts/ folder to the process-wide search list
 *   partB64(hash) · part(hash)              a part (gzip+base64 · text), from the registered folders or .cache/pack/parts
 *   usesOf(skeleton)                        every hash a skeleton needs, including tokens inside its style parts
 *   forPreviews(previewsDir)                register the stores a previews folder points to (../parts.json) and its own ../parts
 *   linkPreviews(previewsDir, storeDirs)    write ../parts.json with the store folders, relative to it (portable)
 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const TOKEN = /\u0000([A-Za-z0-9_-]{16})\u0000/g;
const gunzip = b64 => zlib.gunzipSync(Buffer.from(b64, 'base64')).toString('utf8');

// ---- content-addressed part resolution (process-wide) ----
const DIRS = [], partMemo = new Map(), textMemo = new Map(), usesMemo = new Map(), seenPreviewDirs = new Set();
const PACK_PARTS = require('./paths.js').cache('pack', 'parts');   // the workspace cache (platform/pack.js)
function register(dir) { if (dir && !DIRS.includes(dir) && fs.existsSync(dir)) DIRS.push(dir); }
function partB64(h) {
  if (partMemo.has(h)) return partMemo.get(h);
  for (const d of [...DIRS, PACK_PARTS]) { const f = path.join(d, h); if (fs.existsSync(f)) { const v = fs.readFileSync(f, 'utf8'); partMemo.set(h, v); return v; } }
  throw new Error('screen part ' + h + ' not found (open its screen store first)');
}
const part = h => { let t = textMemo.get(h); if (t === undefined) textMemo.set(h, t = gunzip(partB64(h))); return t; };
// every hash a skeleton needs, including the tokens inside its style parts (two levels)
function usesOf(skel) {
  const out = new Set();
  const inside = h => { let l = usesMemo.get(h); if (!l) usesMemo.set(h, l = [...part(h).matchAll(TOKEN)].map(m => m[1])); return l; };
  for (const m of skel.matchAll(TOKEN)) { out.add(m[1]); for (const h of inside(m[1])) out.add(h); }
  return [...out];
}
function forPreviews(previewsDir) {
  const d = path.resolve(previewsDir);
  if (seenPreviewDirs.has(d)) return; seenPreviewDirs.add(d);
  const up = path.dirname(d), pj = path.join(up, 'parts.json');
  if (fs.existsSync(pj)) { try { for (const x of JSON.parse(fs.readFileSync(pj, 'utf8')).dirs || []) register(path.join(path.resolve(up, x), 'parts')); } catch (e) { /* unreadable pointer: parts may still resolve elsewhere */ } }
  register(path.join(up, 'parts'));
}
function linkPreviews(previewsDir, storeDirs) {
  fs.writeFileSync(path.join(path.dirname(path.resolve(previewsDir)), 'parts.json'), JSON.stringify({ dirs: [...new Set(storeDirs.map(d => path.relative(path.dirname(path.resolve(previewsDir)), path.resolve(d)).split(path.sep).join('/') || '.'))] }));
  seenPreviewDirs.delete(path.resolve(previewsDir));
}

module.exports = { register, partB64, part, usesOf, forPreviews, linkPreviews };
