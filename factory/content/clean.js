'use strict';
/**
 * Product Experience Builder: what a deliverable (demo.html, guide.html, studio.html) must not carry inside, shared by Demos and
 * Guides (docs/contracts/recording.md "Privacy"). Applied when the screens are packed; recordings, references' own screens
 * and evidence are not changed, and the screens look the same.
 *
 *   - browser-extension filter sheets (stylesheets that only hide things, captured from the recorder's ad blocker): a rule goes when a
 *     class, id or attribute value it needs is not on the screen, so it cannot have matched anything;
 *   - addresses in markup: links, frames and sources keep an address of the same form, at example.com;
 *   - pictures cleared in place (content-map "images"): the picture's data goes, its size stays;
 *   - large stylesheet pictures nothing shows (a product's sprite sheet): the data goes when every selector of the rule needs a class no
 *     element of the screen has.
 * Visible text is not touched: it is business data (privacy.js covers private values).
 *
 *   screen(html)               the cleaned HTML of one screen
 *   deliverable(captureData)   { node: b64 } → the same, cleaned and packed (memoized); what the builders pack
 *   leftovers(dir)             what a built page still carries (check.js): one line per kind
 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const PACK = require('../platform/pack.js'), PARTS = require('../platform/parts.js'), MEMO = require('../platform/memo.js');
const gz = s => zlib.gzipSync(Buffer.from(s, 'utf8'), { level: 9 }).toString('base64'), gunzip = b => zlib.gunzipSync(Buffer.from(b, 'base64')).toString('utf8');
const SAFE = 'https://example.com/', HEAD = '\u0000P1';
const STYLE = /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, TAG = /<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g, ATTR = /(\s)([\w:@.-]+)=(?:"([^"]*)"|'([^']*)')/g;
// displayed or announced text, and namespaces: not addresses the page uses
const TEXT = /^(title|aria-[\w-]+|placeholder|alt|value|label|xmlns(:\w+)?|data-capture-id)$/i;
const URL = /(?:https?:)?\/\/(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*(?::\d+)?(?:(?!&quot;|&#39;|&lt;|&gt;)[^\s"'<>\\])*/gi;
const ours = u => /^(https?:)?\/\/(www\.w3\.org|example\.com)(?![\w.-])/i.test(u);
const siteOf = u => (/\/\/([^/:?#]+)/.exec(u) || [])[1].toLowerCase().split('.').slice(-2).join('.');

// ---- filter sheets ----
const RULE = /([^{}]+)\{([^{}]*)\}/g, HIDE = /^\s*display:\s*none\s*!important;?\s*$/i;
function isFilter(css) {   // rule by rule: one pattern over the whole sheet would backtrack without end on an ordinary stylesheet
  if (css.length < 500 || css.includes('@')) return false;
  const one = /[^{}]{1,20000}\{([^{}]*)\}/y; let n = 0, end = 0, m;
  while ((m = one.exec(css))) { if (!HIDE.test(m[1])) return false; n++; end = one.lastIndex; }   // each match starts where the last one ended
  return n >= 20 && !css.slice(end).trim();
}
// what a selector needs on the screen; [] when that cannot be told (the rule is then kept)
function needs(selector, quoted) {
  const out = [];
  for (const m of selector.matchAll(/\[\s*([\w-]+)[^\]]*\]/g)) { out.push(m[1]); const q = /\u0001(\d+)\u0001/.exec(m[0]); if (q) out.push(quoted[+q[1]].split('&')[0]); }
  const bare = selector.replace(/\[[^\]]*\]/g, '');
  for (const m of bare.matchAll(/[.#]((?:[\w-]|\\.)+)/g)) out.push(m[1]);
  for (const m of bare.matchAll(/(?:^|[\s>+~])([a-z][a-z0-9]*-[a-z0-9-]*)/gi)) out.push('<' + m[1]);
  return out.filter(x => x && x !== '<' && !x.includes('\\')).map(x => x.toLowerCase());
}
function prune(css, has) {
  return [...css.matchAll(RULE)].map(([, sel, body]) => {
    const quoted = []; let s = sel.replace(/"([^"]*)"|'([^']*)'/g, (m, a, b) => '\u0001' + (quoted.push(a ?? b) - 1) + '\u0001');
    const back = x => x.replace(/\u0001(\d+)\u0001/g, (m, i) => JSON.stringify(quoted[+i]));
    const depth0 = []; let d = 0, cur = ''; for (const c of s) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) { depth0.push(cur); cur = ''; } else cur += c; } depth0.push(cur);
    const kept = depth0.filter(x => { let y = x, z; do { z = y; y = y.replace(/:[\w-]+\([^()]*\)/g, ''); } while (y !== z); return needs(y, quoted).every(has); });
    return kept.length ? kept.map(x => back(x).trim()).join(', ') + ' {' + body + '}' : '';
  }).filter(Boolean).join('\n');
}

// ---- stylesheet pictures nothing shows ----
// The class names of the screen's elements (its own and those inside shadow templates); screens run no script that could add one.
function classes(html) {
  const out = new Set();
  for (const m of html.matchAll(/\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) for (const c of (m[1] ?? m[2] ?? m[3]).split(/\s+/)) if (c) out.add(c);
  return out;
}
const BIG = 1 << 16;
function unshown(css, own) {
  if (css.length < BIG) return css;
  let out = '', end = 0;
  for (const m of css.matchAll(/url\(\s*["']?data:image\/[\w.+-]+;base64,/gi)) {
    const at = m.index, close = css.indexOf(')', at), open = css.lastIndexOf('{', at);
    if (at < end || close < 0 || close - at < BIG || open < 0) continue;
    const sel = css.slice(Math.max(css.lastIndexOf('}', open), css.lastIndexOf('{', open - 1), css.lastIndexOf(';', open)) + 1, open).replace(/\/\*[\s\S]*?\*\//g, '').trim();
    // only plain selectors: a rule that cannot be told (@, :not, attributes, escapes) keeps its picture
    const dead = sel && !/[@\\[(]/.test(sel) && sel.split(',').every(s => [...s.matchAll(/\.([\w-]+)/g)].some(c => !own().has(c[1])));
    if (dead) { out += css.slice(end, at) + 'url("data:,")'; end = close + 1; }
  }
  return end ? out + css.slice(end) : css;
}

// ---- pictures ----
// the pixel size of an embedded picture, or null
function sizeOf(src) {
  const m = /^data:image\/([\w.+-]+)[^,]*;base64,(.*)$/is.exec(src); if (!m) return null;
  const b = Buffer.from(m[2], 'base64');
  try {
    if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
    if (b.toString('latin1', 0, 3) === 'GIF') return [b.readUInt16LE(6), b.readUInt16LE(8)];
    if (b.toString('latin1', 8, 12) === 'WEBP') {
      const k = b.toString('latin1', 12, 16);
      if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
      if (k === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
      const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)];
    }
    if (b.readUInt16BE(0) === 0xffd8) for (let i = 2; i < b.length;) {
      const k = b[i + 1], len = b.readUInt16BE(i + 2);
      if (k >= 0xc0 && k <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(k)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + len;
    }
  } catch { /* damaged or unknown picture */ }
  return null;
}
const blank = s => "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'" + (s ? " width='" + s[0] + "' height='" + s[1] + "'" : '') + '/%3E';

// ---- one screen ----
function screen(html) {
  let hay = null, names = null;
  const has = x => (hay || (hay = html.replace(STYLE, '').replace(/data:[^"'\s)]{200,}/g, '').toLowerCase())).includes(x);
  const inCss = css => css.replace(/url\(\s*(["']?)((?:https?:)?\/\/[^"')]+)\1\s*\)/gi, (m, q, u) => (ours(u) ? m : 'url(about:invalid)'));
  const own = () => names || (names = classes(html.replace(STYLE, '')));
  // styles first, kept aside so their text is never taken for markup
  const styles = [];
  let s = html.replace(STYLE, (m, a, css, b) => { styles.push(isFilter(css) ? prune(css, has) : unshown(inCss(css), own)); return a + '\u0002' + (styles.length - 1) + '\u0002' + b; });
  s = s.replace(TAG, (tok, name, attrs) => {
    const cleared = /\sdata-demo-image="cleared"/.test(attrs), urls = attrs.includes('//');
    if (!cleared && !urls) return tok;
    const hidden = /^input$/i.test(name) && /\stype="hidden"/i.test(attrs);
    const next = attrs.replace(ATTR, (m, sp, n, dq, sq) => {
      const v = dq !== undefined ? dq : sq, q = dq !== undefined ? '"' : "'", k = n.toLowerCase();
      if (cleared && /^img$/i.test(name) && k === 'src' && v.startsWith('data:') && v !== blank(null)) return /^data:image\/svg\+xml,%3Csvg xmlns='http:\/\/www\.w3\.org\/2000\/svg'[^>]*\/%3E$/.test(v) ? m : sp + n + '="' + blank(sizeOf(v)) + '"';
      if (cleared && k === 'srcset') return '';
      if ((TEXT.test(k) && !hidden) || !v.includes('//') || /^data:(?!image\/svg)/i.test(v)) return m;
      if (k === 'style') return sp + n + '=' + q + inCss(v.replace(/&quot;/g, q === '"' ? "'" : '"')) + q;
      const w = v.replace(URL, u => (ours(u) ? u : SAFE));
      if (w === v) return m;
      return sp + n + '=' + q + (k === 'src' && /^img$/i.test(name) ? 'data:,' : w) + q;
    });
    return next === attrs ? tok : '<' + name + next + '>';
  });
  // stylesheet comments that carry an address (internal tickets, notes); licences stay
  const tidy = css => (css.includes('//') ? css.replace(/\/\*[\s\S]*?\*\//g, c => (/https?:\/\//i.test(c) && !/^\/\*!|licen[cs]e|copyright|\(c\)/i.test(c) ? '' : c)) : css);
  return s.replace(/\u0002(\d+)\u0002/g, (m, i) => tidy(styles[+i]));
}

// ---- what the builders pack ----
function deliverable(captureData) {
  const out = {};
  for (const [node, b64] of Object.entries(captureData)) {
    const k = MEMO.key('clean-screen', b64), was = MEMO.get('clean-screen', k);
    if (was) try { const t = gunzip(was.data); if (t.startsWith(HEAD)) PARTS.usesOf(t).forEach(h => PARTS.partB64(h)); out[node] = was.data; continue; } catch { /* a part was cleared from the cache */ }
    const raw = gunzip(b64), html = PACK.expand(raw, PARTS.part), done = screen(html);
    out[node] = done === html ? b64 : PACK.pack({ [node]: gz(done) }).captures[node];
    MEMO.put('clean-screen', k, { data: out[node] });
  }
  return out;
}

// ---- what a built page still carries ----
function leftovers(dir) {
  const out = [];
  for (const f of ['demo.html', 'guide.html', 'studio.html'].map(x => path.join(dir, x)).filter(x => fs.existsSync(x))) {
    let sheets = 0, pictures = 0; const hosts = new Map();
    for (const q of fs.readFileSync(f, 'utf8').split(/["'`]/)) {
      if (!q.startsWith('H4sI')) continue;
      let t; try { t = gunzip(q); } catch { continue; }
      if (isFilter(t)) sheets++;
      if (!t.startsWith(HEAD) && !/^\s*<(!doctype|html)/i.test(t)) continue;
      for (const m of t.matchAll(STYLE)) if (isFilter(m[2])) sheets++;
      for (const [, name, attrs] of t.replace(STYLE, '').matchAll(TAG)) {
        if (/\sdata-demo-image="cleared"/.test(attrs) && /\ssrc="(?!data:image\/svg\+xml,%3Csvg xmlns='http:\/\/www\.w3\.org)/.test(attrs)) pictures++;
        if (attrs.includes('//')) for (const [, , n, dq, sq] of attrs.matchAll(ATTR)) {
          const v = dq !== undefined ? dq : sq;
          if (!v.includes('//') || /^data:/i.test(v) || (TEXT.test(n) && !(/^input$/i.test(name) && /\stype="hidden"/i.test(attrs)))) continue;
          for (const u of v.match(URL) || []) if (!ours(u)) hosts.set(siteOf(u), (hosts.get(siteOf(u)) || 0) + 1);
        }
      }
    }
    const b = path.basename(f), say = x => out.push(b + ': ' + x + ' (rebuild it)');
    if (sheets) say(sheets + ' browser-extension filter list(s) still inside');
    if (pictures) say(pictures + ' removed picture(s) still inside');
    if (hosts.size) say([...hosts.values()].reduce((a, n) => a + n, 0) + ' recorded address(es) still inside: ' + [...hosts].sort((a, z) => z[1] - a[1]).slice(0, 4).map(x => x[0]).join(', '));
  }
  return out;
}

module.exports = { screen, deliverable, leftovers };
