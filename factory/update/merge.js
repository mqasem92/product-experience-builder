'use strict';
/**
 * Three-way merges for an update (docs/contracts/update.md): base = this installation's version (HEAD), mine = the file as it is here,
 * theirs = the new version. Built-ins and Git only.
 *
 *   concepts(base, mine, theirs, choose)   product concepts (knowledge/products/<p>/concepts.json), merged by concept id and, within a
 *       concept, by field. A side that did not change a concept or a field takes the other's change; changes to different fields of one
 *       concept combine; the same field changed differently, a concept added on both sides differently, or changed on one side and removed
 *       on the other, is a conflict, decided by choose(id) ('new' | 'mine' | undefined: open). Top-level fields follow the same rule; a
 *       metadata conflict (the Knowledge Base stamp, the title) takes the new version. Returns { text, kept, taken, combined, conflicts, open }
 *       (text null while a conflict is open); unchanged content keeps the new version's bytes.
 *   registry(base, mine, theirs)           knowledge/ecosystems.json when the only change here is services registered on import: they are
 *       added to the new version's text, one line each (registry.js). Returns { text, kept, taken } or null (another change: a text merge)
 *   text(root, base, mine, theirs)         git merge-file; { text, clean }
 * Text arguments are strings, or null for "no such file".
 */
const fs = require('fs'), os = require('os'), path = require('path');
const { git } = require('./git.js'), { insertService } = require('./registry.js');

const canon = v => v === undefined ? undefined : JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, k2) => (o[k2] = x[k2], o), {}) : x);
const same = (a, b) => canon(a) === canon(b);
// one value: { v } or { conflict: true }
function value3(b, m, t) { if (same(m, t) || same(b, m)) return { v: t }; if (same(b, t)) return { v: m }; return { conflict: true }; }
// one object, field by field
function object3(b, m, t) {
  const out = {}, fields = [];
  for (const k of new Set([...Object.keys(t || {}), ...Object.keys(m || {}), ...Object.keys(b || {})])) {
    const r = value3(b?.[k], m?.[k], t?.[k]); if (r.conflict) fields.push(k); else if (r.v !== undefined) out[k] = r.v;
  }
  return fields.length ? { conflict: true, fields } : { v: out };
}

function concepts(baseText, mineText, theirsText, choose = () => undefined) {
  const P = s => s == null ? null : JSON.parse(s), B = P(baseText) || { concepts: [] }, M = P(mineText) || { concepts: [] }, T = P(theirsText) || { concepts: [] };
  const map = d => new Map((d.concepts || []).map(c => [c.id, c])), b = map(B), m = map(M), t = map(T);
  const res = { kept: [], taken: [], combined: [], conflicts: [], open: 0 }, out = new Map();
  const ids = [...t.keys(), ...[...m.keys()].filter(id => !t.has(id))];
  for (const id of new Set([...ids, ...b.keys()])) {
    const B1 = b.get(id), M1 = m.get(id), T1 = t.get(id);
    let v, why = null, fields = [];
    if (same(M1, T1)) v = T1;
    else if (same(B1, M1)) { v = T1; res.taken.push(id); }
    else if (same(B1, T1)) { v = M1; res.kept.push(id); }
    else if (M1 && T1) { const o = object3(B1 || {}, M1, T1); if (o.conflict) { why = B1 ? 'changed here and in the new version' : 'added here and in the new version, differently'; fields = o.fields; } else { v = o.v; res.combined.push(id); } }
    else why = M1 ? 'changed here, removed in the new version' : 'removed here, changed in the new version';
    if (why) {
      const c = choose(id); res.conflicts.push({ id, why, fields, choice: c || null });
      if (!c) res.open++; else v = c === 'mine' ? M1 : T1;
    }
    if (v !== undefined) out.set(id, v);
  }
  const top = object3({ ...B, concepts: undefined }, { ...M, concepts: undefined }, { ...T, concepts: undefined });
  const head = top.conflict ? { ...T, concepts: undefined } : top.v;   // metadata: the new version on a conflict
  const result = { ...head, concepts: ids.filter(id => out.has(id)).map(id => out.get(id)) };
  res.text = res.open ? null : (theirsText != null && same(result, T) ? theirsText : JSON.stringify(result, null, 2) + '\n');
  return res;
}

function registry(baseText, mineText, theirsText) {
  let B, M, T; try { B = JSON.parse(baseText); M = JSON.parse(mineText); T = JSON.parse(theirsText); } catch { return null; }
  const sid = p => typeof p === 'string' ? p : p.id, added = [];
  for (const e of M.ecosystems || []) {
    const be = (B.ecosystems || []).find(x => x.id === e.id); if (!be) return null;
    for (const p of e.products || []) if (!(be.products || []).some(q => sid(q) === sid(p))) added.push({ ecosystem: e.id, service: typeof p === 'string' ? { id: p, title: p } : p });
  }
  const strip = JSON.parse(mineText); for (const a of added) { const e = strip.ecosystems.find(x => x.id === a.ecosystem); e.products = e.products.filter(p => sid(p) !== a.service.id); }
  if (!added.length || !same(strip, B)) return null;   // something else changed here: a text merge
  let text = theirsText; const res = { kept: [], taken: [] };
  for (const a of added) {
    const te = (T.ecosystems || []).find(x => x.id === a.ecosystem); if (!te) return null;
    const there = (te.products || []).find(p => sid(p) === a.service.id);
    if (there) { res.taken.push(a.ecosystem + ':' + a.service.id); continue; }   // the new version registers it: its entry is the reviewed one
    text = insertService(text, a.ecosystem, a.service); res.kept.push(a.ecosystem + ':' + a.service.id);
  }
  return { ...res, text };
}

function text(root, baseText, mineText, theirsText) {
  if ([baseText, mineText, theirsText].some(s => s != null && s.includes('\0'))) return { text: null, clean: false };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'peb-merge-')), f = n => path.join(dir, n);
  try {
    fs.writeFileSync(f('mine'), mineText || ''); fs.writeFileSync(f('base'), baseText || ''); fs.writeFileSync(f('new'), theirsText || '');
    const r = git(root, ['merge-file', '-p', '-L', 'yours', '-L', 'before', '-L', 'new version', f('mine'), f('base'), f('new')], { ok: true });
    return r.status === 0 ? { text: r.stdout, clean: true } : { text: null, clean: false };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

module.exports = { concepts, registry, text, same };
