'use strict';
/**
 * Product Experience Builder: native product labels (content layer). The one place that decides which recorded labels belong
 * to the product UI (never business content, never changed by personalization), from the screen evidence's items
 * (kind, region, label). One rule at two strengths. On every recording so far the strict set is a subset of the broad
 * set without exclusions (verified 2026-12-09 and checked by factory/test/native.test.js); not by construction:
 * strict also takes headings of navigation and tab regions.
 *
 *   strict(ev, business)  for checks that report a changed product label as an error (guide validation): tabs and
 *                         navigation; buttons of tab and navigation regions recurring on three or more screens (buttons
 *                         elsewhere can be user, organization or asset names); headings of the header, navigation and
 *                         tab regions unless `business` (normalized recorded business values) names them, e.g. the
 *                         open asset in the page header.
 *   broad(ev, exclude)    for classifying what a recording world must leave alone (world coverage): strict, plus every
 *                         link, text and button of navigation and tab regions and the buttons and headings of dialogs
 *                         and the page header; `exclude` (normalized entered values) is never native, because the typed
 *                         name of an asset also shows as a breadcrumb, tab or heading.
 *   norm(s)               the normalization of both
 *
 * Product concepts (knowledge/concepts.js native()) add product terminology to both at the call site.
 *
 *   productText(text, item, { owned, native })   the role test for a text a replacement reached (L-140): is it the product's own
 *                         text (a label, a heading, a tab, the name of the product itself) rather than business content? It is
 *                         when it is a native label, or when the evidence says it is a UI element (a control, a heading, a
 *                         section title) and no record of the recording's business world owns it (`owned`: normalized texts of
 *                         the world). The decision rests on the role of the element and on who owns the text, never on a word.
 */
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

function strict(ev, business = new Set()) {
  const set = new Set(), n = new Map(), heads = new Set();
  for (const sc of ev.screens) { const here = new Set(); for (const i of sc.items) if (i.label) {
    if (/^(tab|nav)$/.test(i.kind)) set.add(norm(i.label));
    else if (i.kind === 'heading' && /^(header|nav|tabs)$/.test(i.region || '')) heads.add(norm(i.label));
    else if (i.kind === 'button' && /^(tabs|nav)$/.test(i.region || '')) here.add(norm(i.label)); }
    for (const l of here) n.set(l, (n.get(l) || 0) + 1); }
  for (const [l, c] of n) if (c >= 3) set.add(l);
  for (const l of heads) if (!business.has(l)) set.add(l);
  return set;
}

function broad(ev, exclude) {
  const s = new Set();
  for (const sc of (ev && ev.screens) || []) for (const i of sc.items || []) if (i.label && (/^(tab|nav)$/.test(i.kind || '') || (/^(link|text|button)$/.test(i.kind || '') && /^(nav|tabs)$/.test(i.region || '')) || (/^(button|heading)$/.test(i.kind || '') && /^(dialog|header)$/.test(i.region || '')))) { const k = norm(i.label); if (!(exclude && exclude.has(k))) s.add(k); }
  return s;
}

// the evidence kinds of the product's own chrome (what the page is made of); the cells and values of a record are data
const CHROME = /^(button|tab|nav|link|heading|section|input|menu|menuitem|label|option)$/;
function productText(text, item, { owned = new Set(), native = new Set() } = {}) {
  const t = norm(text);
  if (!t) return false;
  if (native.has(t)) return true;
  return !!(item && CHROME.test(item.kind || '') && !owned.has(t));
}

module.exports = { strict, broad, norm, productText };
