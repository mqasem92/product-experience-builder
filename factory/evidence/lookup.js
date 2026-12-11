'use strict';
// Shared by generate.js (M05.1) and refine.js (M05.2): evidence lookups, narration and target conversion.

// Capture ids may be written as "#123" or 123; normalise to the bare string id
const bare = v => (v === null || v === undefined || v === '' ? null : String(v).replace(/^#/, ''));

// An explanation may name one element, several (one point shown by several elements) or none: → bare ids, in order, once each
const targets = v => [...new Set((Array.isArray(v) ? v : [v]).map(bare).filter(x => x !== null))];

// Visible, measurable item with this capture id on an evidence screen
const itemOn = (screen, id) => screen && screen.items.find(i => i.id === String(id) && !/^(missing|hidden)$/.test(i.kind));
// the same control on another capture of the page: capture ids are renumbered per capture, so match kind, label and box
// (within a few pixels; as the runtime's twin()) → its id on screen b, or null
const twinOn = (a, id, b) => { const x = itemOn(a, id); if (!x || !x.rect || !b) return null;
  const near = i => i.rect && Math.abs(i.rect.x - x.rect.x) + Math.abs(i.rect.y - x.rect.y) + Math.abs(i.rect.w - x.rect.w) + Math.abs(i.rect.h - x.rect.h) < 8;
  const m = b.items.filter(i => i.kind === x.kind && (i.label || '') === (x.label || '') && near(i) && !/^(missing|hidden)$/.test(i.kind));
  return m.length === 1 ? m[0].id : null; };

// Narration paragraphs (with **bold**) ⇄ TipTap document (the player's and Studio's narration form)
const tiptapDoc = paras => ({ type: 'doc', content: (paras || []).filter(Boolean).map(p => ({ type: 'paragraph', content: String(p).split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(t => (/^\*\*.+\*\*$/.test(t) ? { type: 'text', text: t.slice(2, -2), marks: [{ type: 'bold' }] } : { type: 'text', text: t })) })) });
const docText = doc => (doc?.content || []).map(b => (b.content || []).map(t => (t.marks?.some(m => m.type === 'bold') ? '**' + t.text + '**' : t.text || '')).join('')).filter(Boolean);
const stepParas = step => { try { const c = step.narration?.[0]?.content; return docText(c ? (typeof c === 'string' ? JSON.parse(c) : c) : null); } catch { return []; } };

// Step selector for an evidence item (capture viewport coordinates, as recorded selectors)
// (also: further elements of the same explanation, highlighted with it; the first one is the step's own element)
const selectorFor = (screen, item, also = []) => { const vp = screen.viewport || {}; return { nv_id: item.id, ...(also.length ? { with: also.map(i => i.id) } : {}), css_selector: null, dimensions: { left: item.rect.x, top: item.rect.y, width: item.rect.w, height: item.rect.h }, screenshot_width: vp.width || null, screenshot_height: vp.height || null }; };

// What the recording's author marked (docs/contracts/recording.md, `marks`), in one line; clean: what replaces private names
const markText = (m, clean = x => x) => (m.id ? '#' + m.id + ' "' + clean(m.label || '').replace(/\s+/g, ' ').slice(0, 60) + '"' : 'the whole screen') + (m.note ? ': ' + clean(m.note).replace(/\s+/g, ' ').trim() : '');
// Where a marked element is on its screen, from its evidence item (factory/evidence/extract.js): 'visible', 'partial' (starts
// on screen; the player scrolls the rest in), 'scroll' (off screen, reachable: the player scrolls to it) or 'hidden' (not
// reachable there); null for a whole-screen mark or an id the evidence does not have
const markReach = it => !it ? null : /^(missing|hidden)$/.test(it.kind) ? 'hidden' : it.reach === 'scroll' ? 'scroll' : it.reach === 'partial' ? 'partial' : 'visible';
const MARK_PLACE = { partial: 'partly visible: highlight it here, the player scrolls the rest into view', scroll: 'below the visible area and reachable: the player scrolls to it, so being off screen is no reason to replace it', hidden: 'not reachable on this screen: it cannot be highlighted here' };
// A mark as the authoring briefs list it: where it is and, when part of it is off screen, its own words and values
const markLine = (m, it, clean = x => x) => { const r = markReach(it);
  return markText(m, clean) + (MARK_PLACE[r] ? ' (' + MARK_PLACE[r] + ')' : '') + (/^(partial|scroll)$/.test(r) && it.detail ? '; its content: "' + clean(it.detail).replace(/\s+/g, ' ').slice(0, 240) + '"' : ''); };
// How the steps of a screen use a mark (REVIEW-11): 'direct' (they highlight it), 'region' (its own area: a highlight that
// holds it or that it holds, of a comparable size, or a compact one it lies in), 'click' (its click is shown), 'screen' (a
// whole-screen mark on a shown screen) or null (not highlighted: contextual use, substitution or omission, which the plan's
// intent explains). screen: the marked screen's evidence; ids, clicks: the highlighted and clicked ids of its steps; later:
// [{ screen, ids }] of the next captures of the same page (positions compared as captured)
function markUse(m, ids, clicks, screen, later = []) {
  const own = targets(ids);
  if (!m.id) return own.length || targets(clicks).length ? 'screen' : null;
  const id = String(m.id); if (own.includes(id)) return 'direct';
  const ok = i => i.rect && i.rect.w > 0 && i.rect.h > 0 && !/^(missing|hidden)$/.test(i.kind), mk = ((screen && screen.items) || []).find(i => i.id === id && ok(i));
  const size = r => r.w * r.h, inside = (r, o) => r.x >= o.x - 4 && r.y >= o.y - 4 && r.x + r.w <= o.x + o.w + 4 && r.y + r.h <= o.y + o.h + 4;
  const near = (sc, list) => { const vp = (sc && sc.viewport) || { width: 1728, height: 929 };
    return targets(list).some(t => { const q = ((sc && sc.items) || []).find(i => i.id === t && ok(i)); if (!q) return false; const a = mk.rect, b = q.rect;
      return (inside(a, b) || inside(b, a)) && Math.min(size(a), size(b)) >= 0.25 * Math.max(size(a), size(b)) || inside(a, b) && size(b) <= 0.15 * vp.width * vp.height; }); };
  if (mk && [[screen, own], ...later.map(l => [l.screen, l.ids])].some(([sc, list]) => near(sc, list))) return 'region';
  return targets(clicks).includes(id) || mk && near(screen, clicks) ? 'click' : null;
}

// Beacon on the target's edge where it covers the least visible text
const BEACON_PREF = ['right', 'top', 'left', 'bottom', 'center'];
function beaconPosition(screen, item) {
  const r = item.rect, vp = screen.viewport || { width: 1728, height: 929 };
  const texts = screen.items.map(i => i.textRect).filter(Boolean);
  const R = 9;
  const at = { top: [r.x + r.w / 2, r.y], bottom: [r.x + r.w / 2, r.y + r.h], left: [r.x, r.y + r.h / 2], right: [r.x + r.w, r.y + r.h / 2], center: [r.x + r.w / 2, r.y + r.h / 2] };
  const cost = p => {
    const [x, y] = at[p];
    let c = (x - R < 0 || y - R < 0 || x + R > vp.width || y + R > vp.height) ? 1e6 : 0;
    for (const [tx, ty, tw, th] of texts) c += Math.max(0, Math.min(x + R, tx + tw) - Math.max(x - R, tx)) * Math.max(0, Math.min(y + R, ty + th) - Math.max(y - R, ty));
    return c;
  };
  return BEACON_PREF.map(p => [p, cost(p)]).sort((a, b) => a[1] - b[1] || BEACON_PREF.indexOf(a[0]) - BEACON_PREF.indexOf(b[0]))[0][0];
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|\[email\]/i;
const wordCount = paras => (paras || []).join(' ').split(/\s+/).filter(Boolean).length;


// Narration standard (factory/standards/demos/NARRATION.md): lightweight guideline checks, warnings only.
// opts.guide: guide steps are instructions, so "click" is allowed there
// step: { type: 'MODAL'|'TOOLTIP'|'INVISIBLE', title, paras }. Returns messages without the step prefix.
function narrationNotes(step, opts = {}) {
  const out = [], text = (step.paras || []).join(' '), w = wordCount(step.paras);
  const limit = step.type === 'MODAL' ? 60 : step.type === 'TOOLTIP' ? 40 : 25;
  if (w > limit) out.push(w + ' words (guideline: ' + (step.type === 'MODAL' ? '20–40, intro/summary up to ~60' : '15–30, up to ~40 when needed') + ')');
  const tw = String(step.title || '').split(/\s+/).filter(Boolean).length;
  if (tw > 7) out.push('title has ' + tw + ' words (guideline: name the capability in ~2–6)');
  const nums = (text.match(/(?<![\p{L}-])\d[\d.,]*%?/gu) || []).length;
  if (nums > 2) out.push(nums + ' figures (use a figure only when it is the point)');
  if (step.type === 'TOOLTIP' && (text.match(/,/g) || []).length >= 5) out.push('reads like a list of what is on screen (explain the capability instead)');
  if (!opts.guide && /\bclick(s|ed|ing)?\b/i.test(text)) out.push('describes clicks (the beacon shows where to click)');
  return out;
}
// Demo-level persona use: the persona may carry the narration; the titles name the capability.
function personaNotes(steps, personaName) {
  const first = String(personaName || '').trim().split(/\s+/)[0];
  if (!first || !steps.length) return [];
  const re = new RegExp('\\b' + first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b');
  const out = [];
  const titled = steps.filter(s => s.type === 'TOOLTIP' && re.test(s.title || '')).length;
  if (titled) out.push('persona ' + first + ' is in ' + titled + ' tooltip title(s) (titles name the capability)');
  return out;
}
// Presenter time per step (the presenter talks around concise narration): tooltip ~25 s, modal ~40 s,
// click-only ~8 s, plus 2 s per click cue.
const STEP_SECONDS = { TOOLTIP: 25, MODAL: 40, INVISIBLE: 8 };
const stepSeconds = (type, beacons) => (STEP_SECONDS[type] ?? 25) + 2 * (beacons || 0);

module.exports = { markText, markReach, markLine, markUse, bare, targets, itemOn, twinOn, tiptapDoc, docText, stepParas, selectorFor, beaconPosition, BEACON_PREF, EMAIL, wordCount, narrationNotes, personaNotes, stepSeconds };
