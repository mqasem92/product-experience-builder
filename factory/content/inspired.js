'use strict';
/**
 * Customer-inspired personalization (D-P30, CUSTOMER-DEMO-88, COMPOSITION-50): the customer's name stays internal. What the audience sees
 * (a demo's story and screens, a guide's context and pages) never shows it, its aliases or an identifier built on it.
 *
 *   names({ name, aliases, slug, extra })   the forms to refuse: the full name, its aliases and the context slug (3 characters or more)
 *   find(items, names)                      [{ name, where, text }]: items are { where, text }; one hit per item
 *
 * A form matches in any case, and inside identifiers ("aramco_demo", "AIUC-ARAMCO-UC02"), but never inside a longer word: the characters
 * around it are not letters. Spaces in a name also match "_", "-" or none ("Saudi Aramco" → "saudi_aramco", "SaudiAramco").
 * Encoded data (a base64 run of 120 characters or more: an image, a compressed capture) carries no readable name and is skipped,
 * so a short form ("GLIC") does not match by chance inside it.
 */
// encoded data, not text: a linear scan (a regular expression overflows the stack on a run of several megabytes)
function plainText(t) {
  const out = []; let from = 0, run = -1;
  for (let i = 0; i <= t.length; i++) {
    const c = i < t.length ? t.charCodeAt(i) : 32;
    const b64 = (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 43 || c === 47 || c === 61;
    if (b64) { if (run < 0) run = i; continue; }
    if (run >= 0 && i - run >= 120) { out.push(t.slice(from, run), ' '); from = i; }
    run = -1;
  }
  return from ? (out.push(t.slice(from)), out.join('')) : t;
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function names({ name, aliases = [], slug, extra = [] } = {}) {
  const out = [];
  for (const n of [name, ...(Array.isArray(aliases) ? aliases : []), slug, ...extra]) {
    const v = String(n || '').replace(/\s*\([^)]*\)\s*$/, '').trim();   // "Ministry of Health and Prevention (UAE)" → the name without its qualifier
    if (v.replace(/[^\p{L}\p{N}]/gu, '').length < 3 || out.some(o => o.toLowerCase() === v.toLowerCase())) continue;
    out.push(v);
  }
  return out.map(v => ({ name: v, re: new RegExp('(?<!\\p{L})' + v.split(/[\s_-]+/).map(esc).join('[\\s_-]?') + '(?!\\p{L})', 'iu') }));
}

function find(items, forms) {
  const hits = [];
  if (!forms.length) return hits;
  for (const it of items) {
    const text = String(it.text || ''); if (!text) continue;
    const plain = plainText(text);
    const f = forms.find(x => x.re.test(plain));
    if (f) hits.push({ name: f.name, where: it.where, text: text.replace(/\s+/g, ' ').slice(0, 120) });
  }
  return hits;
}

module.exports = { names, find };
