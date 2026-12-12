'use strict';
/**
 * Product Experience Builder: Customer Demo Generation Intelligence, the deterministic part (factory/standards/demos/CUSTOMER-DEMO.md).
 * Pure functions on a loaded reference (customize.js), so the rules are tested without files or a browser.
 *
 *   MODES, requestProblems(request, refs)     the approved mode and the needs the demo answers
 *   expand(story, mode, R)                    Standard: the complete journey of every reference, in order, joined by bridges
 *   inherit(step, base, map)                  words a step does not change come from the reference, with the demo's own names
 *   planProblems(story, mode, R)              adapted modes: every capability is decided, with a reason
 *   findings(R), findingProblems(story, l, n) the data findings of the references, and what the demo does about each
 *   routes(R, ref, i, j)                      clicks on step i's screen that reach step j's screen when the steps between are left out
 *   path(ref, i, j)                          the left-out steps whose clicks make the recorded route
 *   label(step, hits)                         what changed against the approved reference (for the review)
 */
const C = require('../evidence/lookup.js'), T = require('../content/text.js');
const MODES = ['standard', 'executive', 'business', 'technical'], LEVELS = ['journey', 'glimpse', 'missing'], TREATMENTS = ['lead', 'support', 'silent', 'leave out'], ACTIONS = ['corrected', 'avoided', 'kept'];
// the storytelling styles (request and story "style"), and who an experience type speaks to when the request names no audience
const STYLES = { capability: 'Product-led', persona: 'Persona-led', 'use-case': 'Use case-led' }, AUDIENCE = { standard: 'mixed', executive: 'executive', business: 'business', technical: 'technical' };
const said = v => typeof v === 'string' && !!v.trim();

function requestProblems(request, refs) {
  const out = [];
  if (!MODES.includes(request.mode)) out.push('"mode" must be one of ' + MODES.join(', ') + ' (the mode the user approved)');
  const needs = request.needs;
  if (!Array.isArray(needs) || !needs.length) out.push('"needs" is missing: what the demo must answer, each rated per reference (CUSTOMER-DEMO.md 3)');
  else for (const [i, n] of needs.entries()) {
    if (!n || !said(n.need)) { out.push('needs ' + (i + 1) + ': "need" missing'); continue; }
    for (const r of refs) if (!LEVELS.includes((n.coverage || {})[r])) out.push('need "' + n.need + '": coverage of ' + r + ' must be ' + LEVELS.join(', '));
  }
  if (request.names !== undefined && (!Array.isArray(request.names) || request.names.some(n => !n || typeof n.from !== 'string' || typeof n.to !== 'string' || !n.from || !n.to))) out.push('"names" (the core names fixed in the brief) is a list of { "from": "<recorded name>", "to": "<new name>" }');
  return out;
}

// ---- Standard ----
// The story file of a Standard demo names only what is new: opening, closing, bridges, and the steps whose words or highlight it adapts.
// The journey (every step, its order, its clicks) is always the reference's. Between two references, the first one's summary and the next one's introduction become the one bridge.
function expand(story, mode, R) {
  const errors = [];
  if (mode !== 'standard') return { story, errors, dropped: new Set() };
  if (story.chapters) errors.push('Standard keeps the complete reference journey: remove "chapters" (use opening, closing, bridges and steps)');
  const parts = R.parts, reworded = story.steps || {}, bridges = story.bridges || [], known = new Map(), dropped = new Set(), chapters = [];
  if (bridges.length !== parts.length - 1) errors.push('Standard with ' + parts.length + ' reference(s) needs ' + (parts.length - 1) + ' bridge(s) ("bridges"), found ' + bridges.length);
  parts.forEach((P, pi) => {
    const S = P.eff.flow.steps, first = S[0], last = S[S.length - 1], byId = new Map(S.map(s => [s.id, s])), firstPart = pi === 0, lastPart = pi === parts.length - 1;
    S.forEach(s => known.set(s.id, s));
    const drop = !lastPart && S.length > 1 && last.appearance === 'MODAL' ? last.id : null; if (drop) dropped.add(drop);
    let opened = false;
    for (const c of P.eff.structure.chapters) {
      const steps = [];
      for (const id of c.step_ids) {
        if (id === drop) continue;
        const b = byId.get(id), s = { id, from: id };
        if (!opened && !firstPart) {
          const words = bridges[pi - 1] || {};
          if (b.appearance === 'MODAL') { steps.push({ ...s, type: 'MODAL', title: words.title, narration: words.narration, bridge: true }); opened = true; continue; }
          steps.push({ id: 'bridge-' + pi, screen: b.node_key, type: 'MODAL', title: words.title, narration: words.narration, bridge: true });
        }
        opened = true;
        const own = reworded[id] || (id === first.id && firstPart ? story.opening : id === last.id && lastPart ? story.closing : null);
        if (own) { if (said(own.title)) s.title = own.title; if (own.narration) s.narration = own.narration; if (own === reworded[id] && 'explain' in own) s.explain = own.explain; }
        steps.push(s);
      }
      if (steps.length) chapters.push({ id: (parts.length > 1 && chapters.some(x => x.id === c.id) ? c.id + '-' + (pi + 1) : c.id), title: c.title, ...(c.product ? { product: c.product } : {}), ...(c.concepts ? { concepts: c.concepts } : {}), steps });
    }
  });
  bridges.forEach((b, i) => { if (!said(b && b.title) || !(b.narration || []).length) errors.push('bridge ' + (i + 1) + ': title and narration are required'); });
  for (const [id, o] of Object.entries(reworded)) {
    if (!known.has(id)) errors.push('steps: "' + id + '" is not a step of the reference');
    const type = (known.get(id) || {}).appearance;
    if (type === 'INVISIBLE') errors.push('steps: "' + id + '" is a silent click of the reference: it stays as it is');
    if (o && 'explain' in o && (type === 'MODAL' || !C.targets(o.explain).length)) errors.push('steps: "' + id + '": "explain" names the area of an explanation');
    if (o && 'explain' in o && !said(o.because)) errors.push('steps: "' + id + '": say why its highlight changes ("because")');
    for (const k of Object.keys(o || {})) if (!['title', 'narration', 'explain', 'because'].includes(k)) errors.push('steps: "' + id + '": Standard adapts words and highlights, not "' + k + '"');
  }
  return { story: { ...story, style: story.style || 'capability', chapters }, errors, dropped };
}

// ---- inherited words ----
// the demo's names in words written for the reference: the entities of this screen, whole-word ones as written
function inNames(text, map, node) { return T.personalizeText(text, { entities: ((map && map.entities) || []).filter(e => e && e.from && e.to && (!e.screens || e.screens.includes(node))).map(e => ({ ...e, screens: undefined })) }); }
// fills the title and narration a step does not give; s.own = what the story wrote itself, s.renamed = inherited words that got new names
function inherit(s, base, map) {
  const title = inNames(base.title, map, base.node_key), raw = C.stepParas(base), paras = raw.map(p => inNames(p, map, base.node_key));
  s.own = { title: s.title !== undefined && s.title !== title, narration: s.narration !== undefined && JSON.stringify(s.narration) !== JSON.stringify(paras) };
  if (s.title === undefined) s.title = title;
  if (s.type === 'INVISIBLE') { s.narration = []; s.own.narration = false; } else if (s.narration === undefined) s.narration = paras;
  s.renamed = (!s.own.title && title !== base.title) || (!s.own.narration && JSON.stringify(paras) !== JSON.stringify(raw));
  return s;
}

// ---- the plan of an adapted demo ----
const capabilities = R => R.parts.flatMap((P, i) => ((P.knowledge && P.knowledge.capabilities) || []).map(c => ({ ...c, part: i, key: R.parts.length > 1 ? (i + 1) + '/' + c.id : c.id })));
function planProblems(story, mode, R) {
  const errors = [], caps = capabilities(R);
  if (!mode || mode === 'standard' || !caps.length) return errors;
  const plan = story.plan || {}, list = plan.capabilities || [], by = new Map(list.map(x => [x.capability, x]));
  if (!said(plan.need)) errors.push('plan.need missing: the question this demo answers for its audience');
  for (const x of list) if (!caps.some(c => c.key === x.capability)) errors.push('plan: "' + x.capability + '" is not a capability of the reference');
  for (const c of caps) {
    const x = by.get(c.key);
    if (!x) { errors.push('plan: decide capability "' + c.key + '" (' + c.name + (c.role ? ', ' + c.role : '') + ')'); continue; }
    if (!TREATMENTS.includes(x.treatment)) errors.push('plan: "' + c.key + '": treatment must be ' + TREATMENTS.join(', '));
    else if (/^(lead|support)$/.test(x.treatment) && !said(x.point)) errors.push('plan: "' + c.key + '": "point" missing (what this audience should take away)');
    else if (x.treatment === 'leave out' && c.role === 'essential' && !said(x.because)) errors.push('plan: "' + c.key + '" is essential in the reference: leaving it out needs a reason ("because")');
  }
  return errors;
}

// ---- data findings ----
function findings(R) {
  let n = 0;
  return R.parts.flatMap(P => ((P.knowledge && P.knowledge.data_findings) || []).map(f => {
    const seq = P.evidence.recorded_sequence || [], nodes = [...new Set((f.where || []).map(w => (seq[+(/^visit (\d+)/.exec(w) || [])[1]] || {}).node_key).filter(Boolean))];
    return { ...f, id: 'D' + (++n), nodes };
  }));
}
function findingProblems(story, list, usedNodes) {
  const errors = [], data = story.data || {};
  for (const id of Object.keys(data)) { if (!list.some(f => f.id === id)) errors.push('data: ' + id + ' is not a data finding of the reference'); else if (!ACTIONS.includes((data[id] || {}).action)) errors.push('data: ' + id + ': action must be ' + ACTIONS.join(', ')); }
  for (const f of list) if (f.status === 'proposed' && !data[f.id] && (!f.nodes.length || f.nodes.some(x => usedNodes.has(x)))) errors.push('data: decide finding ' + f.id + ' (' + f.kind + '): ' + String(f.found).slice(0, 110));
  return errors;
}

// ---- continuity ----
const goesOn = s => (s.beacons || []).filter(b => b.selector && b.selector.nv_id != null && (b.actions || [{ type: 'next' }]).every(a => a.type === 'next'));
// Steps i < j of the reference, on different screens, kept next to each other: every recorded click between them that led to step j's
// screen and whose control is also on step i's screen. `same`: it is the very screen the click was recorded on.
function routes(R, ref, i, j) {
  const out = [], from = ref[i].node_key, to = ref[j].node_key;
  if (from === to) return out;
  for (let p = i; p < j; p++) {
    if (ref[p + 1].node_key !== to || ref[p].node_key === to) continue;
    for (const b of goesOn(ref[p])) {
      const own = ref[p].node_key === from, id = own ? String(b.selector.nv_id) : C.twinOn(R.screens.get(ref[p].node_key), b.selector.nv_id, R.screens.get(from));
      if (id && !out.some(x => x.id === id)) out.push({ id, same: own, beacon: b });
    }
  }
  return out;
}
// the left-out steps between them whose recorded clicks make the route (kept, they can be silent)
const path = (ref, i, j) => ref.slice(i + 1, j).filter(s => goesOn(s).length).map(s => s.id);
// the moves between screens of a finished demo: click, or Next ("jump")
const moves = steps => steps.map((s, k) => ({ k, s, next: steps[k + 1] })).filter(x => x.next && x.next.node_key !== x.s.node_key).map(x => ({ step: x.k + 1, click: goesOn(x.s).length > 0 }));
const silentRuns = steps => { const out = []; let n = 0; for (const s of [...steps, {}]) { if (s.appearance === 'INVISIBLE') n++; else { if (n) out.push(n); n = 0; } } return out; };

// ---- review labels: unchanged (approved with the reference) · personalized (its screen or names changed) · adapted ----
function label(s, built, screenChanged) {
  const why = [], b = s.base, sel = x => x ? [x.nv_id, ...(x.with || [])].join() : '', clicks = x => goesOn(x).map(q => String(q.selector.nv_id)).join();
  if (!b) why.push(s.bridge ? 'bridge' : 'new step');
  else {
    if (s.bridge) why.push('bridge');
    if (s.own && s.own.title) why.push('title');
    if (s.own && s.own.narration) why.push('narration');
    if (built.appearance !== b.appearance) why.push('now ' + (built.appearance === 'INVISIBLE' ? 'silent' : built.appearance));
    if (built.appearance === 'TOOLTIP' && sel(built.selector) !== sel(b.selector)) why.push('highlight');
    if (clicks(built) !== clicks(b)) why.push('path');
  }
  return why.length ? { change: 'adapted', why } : screenChanged || s.renamed ? { change: 'personalized', why: [screenChanged ? 'screen' : 'names'] } : { change: 'unchanged', why: [] };
}
module.exports = { MODES, STYLES, AUDIENCE, LEVELS, TREATMENTS, requestProblems, expand, inNames, inherit, capabilities, planProblems, findings, findingProblems, routes, path, moves, silentRuns, label };
