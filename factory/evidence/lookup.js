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

module.exports = { markText, bare, targets, itemOn, twinOn, tiptapDoc, docText, stepParas, selectorFor, beaconPosition, BEACON_PREF, EMAIL, wordCount, narrationNotes, personaNotes, stepSeconds };
