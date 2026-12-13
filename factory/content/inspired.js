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
 */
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
    const f = forms.find(x => x.re.test(text));
    if (f) hits.push({ name: f.name, where: it.where, text: text.replace(/\s+/g, ' ').slice(0, 120) });
  }
  return hits;
}

module.exports = { names, find };
