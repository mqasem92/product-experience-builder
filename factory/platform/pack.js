'use strict';
// Shared-asset packing of captured screens for single-file deliverables (demo.html, studio.html).
//
// Every captured screen is a self-contained HTML document: its stylesheets (with fonts and images as data: URIs) and
// images are embedded in it. Screens of one product repeat the same stylesheets and assets, so a demo used to carry
// them once per screen. Packing stores each repeated piece once per deliverable:
//   - every data: URI of at least MIN characters (also inside style blocks) is replaced by a token (NUL + content hash
//     + NUL) and stored once in `parts`; then each <style> block's content of at least MIN characters, which may now
//     hold such tokens, is stored once the same way (two levels at most);
//   - a packed screen starts with HEAD, so a screen with nothing to share (or one that already contains NUL) stays unpacked.
// Loading a screen puts the parts back: the result is byte-identical to the captured screen, and pack() verifies
// this for every screen. Captures on disk (previews) are never changed. Results are cached by content in
// .cache/pack/ (derived data; deleting it is always safe).
//
//   pack(captureData) → { captures: { node: b64 }, parts: { hash: b64 }, uses: { node: [hash] }, stats }
//     captureData: { node: b64 gzip of the screen HTML } (as in previews/<node>.html)
//   expandSource: source of expand(html, part) used by the player and the Studio (part: hash → string)

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const VERSION = '2';
const MIN = 512;
const HEAD = '\u0000P1\u0000';
const TOKEN = /\u0000([A-Za-z0-9_-]{16})\u0000/g;
const CACHE = require('./paths.js').cache('pack');   // the workspace cache (derived, content-addressed)

const sha = s => crypto.createHash('sha256').update(s).digest('base64url');
const gz = s => zlib.gzipSync(Buffer.from(s, 'utf8'), { level: 9 }).toString('base64');
const gunzip = b64 => zlib.gunzipSync(Buffer.from(b64, 'base64')).toString('utf8');

// runs in the browser too (embedded by source): replace each token by its part
function expand(html, part) {
  if (html.slice(0, 4) !== '\u0000P1\u0000') return html;
  const T = /\u0000([A-Za-z0-9_-]{16})\u0000/g;
  return html.slice(4).replace(T, (m, h) => part(h).replace(T, (m2, h2) => part(h2)));
}

function tokenize(html) {
  if (html.includes('\u0000')) return null;               // cannot be packed safely: stored as captured
  const parts = new Map();
  const tok = c => { const h = sha(c).slice(0, 16); parts.set(h, c); return '\u0000' + h + '\u0000'; };
  let s = html.replace(/data:[a-z0-9.+\/-]+(?:;[a-z0-9=.+-]+)*;base64,[A-Za-z0-9+\/=]+/gi, m => (m.length >= MIN ? tok(m) : m));
  s = s.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (m, a, c, b) => (c.length >= MIN ? a + tok(c) + b : m));
  return { screen: HEAD + s, parts };
}

// one screen's HTML → { screen: b64, uses }, its parts kept in the cache (the full screen is never compressed)
function screen(html, name) {
  const t = tokenize(html);
  if (!t) return { screen: gz(html), uses: [] };
  fs.mkdirSync(path.join(CACHE, 'parts'), { recursive: true });
  for (const [h, c] of t.parts) { const f = path.join(CACHE, 'parts', h); if (!fs.existsSync(f)) fs.writeFileSync(f, gz(c)); }
  if (expand(t.screen, h => t.parts.get(h)) !== html) throw new Error('packing would change screen ' + name);   // fidelity
  return { screen: gz(t.screen), uses: [...t.parts.keys()] };
}

// parts: a result object to add the parts to (several calls for one store)
function pack(captureData, parts = {}) {
  const captures = {}, uses = {}, stats = { screens: 0, cached: 0, raw: 0, before: 0 };
  fs.mkdirSync(path.join(CACHE, 'parts'), { recursive: true });
  for (const [node, b64] of Object.entries(captureData)) {
    stats.screens++; stats.before += b64.length;
    const key = path.join(CACHE, sha(VERSION + '|' + MIN + '|' + b64).slice(0, 32) + '.json');
    // the cache is derived and may be cleared by another process at any moment (a cleanup, a parallel test): a part that
    // disappears between the check and the read rebuilds the entry instead of failing the build
    for (let attempt = 0; ; attempt++) {
      let entry = null, cached = false;
      try { entry = JSON.parse(fs.readFileSync(key, 'utf8')); if (!entry.uses.every(h => fs.existsSync(path.join(CACHE, 'parts', h)))) entry = null; else cached = true; } catch {}
      try {
        if (!entry) {
          fs.mkdirSync(path.join(CACHE, 'parts'), { recursive: true });
          const html = gunzip(b64);
          if (html.slice(0, 4) === HEAD) {   // already a skeleton (packed screen store): its parts come from the store
            const ST = require('./parts.js'), uses = ST.usesOf(html);
            for (const h of uses) { const f = path.join(CACHE, 'parts', h); if (!fs.existsSync(f)) fs.writeFileSync(f, ST.partB64(h)); }
            entry = { screen: b64, uses };
          }
          else { entry = screen(html, node); if (!entry.uses.length && html.includes('\u0000')) entry.screen = b64; }
          fs.writeFileSync(key, JSON.stringify(entry));
        }
        const got = {}; for (const h of entry.uses) if (!parts[h]) got[h] = fs.readFileSync(path.join(CACHE, 'parts', h), 'utf8');
        Object.assign(parts, got);
        if (cached) stats.cached++;
        if (!entry.uses.length) stats.raw++;
        captures[node] = entry.screen; uses[node] = entry.uses;
        break;
      } catch (e) {
        if (e.code !== 'ENOENT' || attempt >= 2) throw e;
        try { fs.unlinkSync(key); } catch {}
      }
    }
  }
  return { captures, parts, uses, stats };
}

// Node: the exact HTML of a packed screen (tests and checks)
function unpack(p, node) { return expand(gunzip(p.captures[node]), h => gunzip(p.parts[h])); }

module.exports = { pack, screen, unpack, expand, expandSource: expand.toString() };
