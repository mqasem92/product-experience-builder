// Demo edits: an independent patch layer over the original flow, keyed by stable IDs.
// The original flow and captures are never modified. Shared by the Studio (browser) and
// build-demo.js --edits (Node), so both produce the same effective demo.
//
// demo-edits v2:
//   structure: null | { chapters: [{ id, title, step_ids: [stepId] }] }  story order and membership
//   added:     { [stepId]: step }        new or duplicated steps (own stable ids; may use any captured screen)
//   steps:     { [stepId]: overrides }   title, narration (TipTap doc), appearance, settings, selector,
//                                        beacons (each may carry beacon_position: top|bottom|left|right; absent = centre),
//                                        capture_id + node_key (screen change)
//   appearance: null | { theme, accent, tooltip }   (also exchanged alone as a demo-appearance file)
// v1 files (chapters: [{ title, step_id }]) are migrated on load.
(function (root) {
  const clone = v => JSON.parse(JSON.stringify(v));
  const uid = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function empty(flow) {
    return {
      schema_name: 'demo-edits', schema_version: '2',
      demo_id: flow.id, base_fingerprint: flow.source_fingerprint || null,
      revision: 0, saved_at: null, structure: null, added: {}, steps: {}, appearance: null,
    };
  }

  // Original story structure: chapters from chapters.json (or derived), as step-id membership
  function baseStructure(flow, chapters) {
    const list = chapters.length ? chapters : [{ title: flow.title || 'Story', start: 0 }];
    return {
      chapters: list.map((c, i) => ({
        id: c.id || 'ch-' + (i + 1), title: c.title, ...(c.concepts ? { concepts: c.concepts } : {}),
        step_ids: flow.steps.slice(c.start, list[i + 1]?.start ?? flow.steps.length).map(s => s.id),
      })),
    };
  }

  function migrate(edits, flow, chapters) {
    if (!edits || edits.schema_version === '2') return edits;
    const e = { ...clone(edits), schema_version: '2', added: edits.added || {}, structure: null };
    if (edits.chapters) {
      const at = new Map(flow.steps.map((s, i) => [s.id, i]));
      const starts = edits.chapters.filter(c => at.has(c.step_id)).map(c => ({ title: c.title, start: at.get(c.step_id) })).sort((a, b) => a.start - b.start);
      if (starts.length) { starts[0].start = 0; e.structure = baseStructure(flow, starts); }
    }
    delete e.chapters;
    return e;
  }

  function applyStep(step, o) {
    const s = clone(step);
    if (!o) return s;
    if ('title' in o) s.title = o.title;
    if ('narration' in o) s.narration = [{ language: 'en', content: JSON.stringify(o.narration) }];
    if ('appearance' in o) s.appearance = o.appearance;
    if (o.settings) s.settings = { ...(s.settings || {}), ...o.settings };
    if ('selector' in o) s.selector = o.selector;
    if ('beacons' in o) s.beacons = o.beacons;
    if ('node_key' in o) { s.node_key = o.node_key; s.capture_id = o.capture_id || s.capture_id; }
    return s;
  }

  // Returns the effective demo: { flow, chapters (player form, non-empty only), structure (all
  // chapters incl. empty, for editors), appearance }. Inputs are not mutated.
  function apply(flow, chapters, editsIn) {
    const edits = migrate(editsIn, flow, chapters);
    const byId = new Map(flow.steps.map(s => [s.id, s]));
    for (const [id, s] of Object.entries(edits?.added || {})) byId.set(id, s);
    const structure = clone(edits?.structure || baseStructure(flow, chapters));
    const conceptsOf = new Map(chapters.filter(c => c.id && c.concepts).map(c => [c.id, c.concepts]));   // saved structures keep the chapter id, not its concepts
    const seen = new Set();
    structure.chapters.forEach(c => { c.step_ids = c.step_ids.filter(id => byId.has(id) && !seen.has(id) && seen.add(id)); });
    const out = clone(flow);
    out.steps = [];
    const playerChapters = [];
    for (const c of structure.chapters) {
      if (c.step_ids.length) playerChapters.push({ ...(c.id && !/^ch-\d+$/.test(c.id) ? { id: c.id } : {}), title: c.title, start: out.steps.length, ...(c.concepts || conceptsOf.get(c.id) ? { concepts: c.concepts || conceptsOf.get(c.id) } : {}) });
      for (const id of c.step_ids) out.steps.push(applyStep(byId.get(id), edits?.steps?.[id]));
    }
    out.steps.forEach((s, i) => { s.order = i; });
    return { flow: out, chapters: playerChapters, structure, appearance: edits?.appearance ? clone(edits.appearance) : null };
  }

  // Click actions that point to steps no longer in the story
  function brokenActions(flow) {
    const ids = new Set(flow.steps.map(s => s.id)), out = [];
    flow.steps.forEach((s, i) => (s.beacons || []).forEach((b, k) => (b.actions || []).forEach(a => {
      if (a.type === 'go-to-step' && !ids.has(a.target_step_id)) out.push({ step: i, element: k });
    })));
    return out;
  }

  // Identity and reference checks before edits are applied or imported.
  function validate(editsIn, flow, chapters = []) {
    const errors = [], warnings = [];
    if (!editsIn || editsIn.schema_name !== 'demo-edits') { errors.push('Not a demo edits file'); return { ok: false, errors, warnings }; }
    if (editsIn.demo_id !== flow.id) errors.push('Edits belong to a different demo (' + editsIn.demo_id + ')');
    if (editsIn.base_fingerprint && flow.source_fingerprint && editsIn.base_fingerprint !== flow.source_fingerprint) errors.push('Edits were made on a different source version');
    if (errors.length) return { ok: false, errors, warnings };
    const edits = migrate(editsIn, flow, chapters);
    const known = new Set([...flow.steps.map(s => s.id), ...Object.keys(edits.added || {})]);
    for (const id of Object.keys(edits.steps || {})) if (!known.has(id)) warnings.push('Unknown step ' + id + ' ignored');
    for (const c of edits.structure?.chapters || []) for (const id of c.step_ids) if (!known.has(id)) warnings.push('Unknown step ' + id + ' in chapter "' + c.title + '" ignored');
    const eff = apply(flow, chapters, edits);
    if (!eff.flow.steps.length) errors.push('Edits leave the demo without steps');
    const broken = brokenActions(eff.flow);
    if (broken.length) warnings.push(broken.length + ' click action(s) go to a step that no longer exists');
    return { ok: !errors.length, errors, warnings };
  }

  // Appearance files: reusable look (theme, accent, tooltip style) independent of any demo's content
  function appearanceFile(a) {
    return { schema_name: 'demo-appearance', schema_version: '1', theme: a?.theme || null, accent: a?.accent || null, tooltip: a?.tooltip || null };
  }
  function readAppearance(file, themeNames) {
    if (!file || file.schema_name !== 'demo-appearance') return { ok: false, error: 'Not an appearance file' };
    if (file.theme && !themeNames.includes(file.theme)) return { ok: false, error: 'Unknown theme "' + file.theme + '"' };
    if (file.accent && !/^#[0-9a-f]{6}$/i.test(file.accent)) return { ok: false, error: 'Accent must be a colour like #0f9d76' };
    if (file.tooltip && !['dark', 'light'].includes(file.tooltip)) return { ok: false, error: 'Tooltip style must be dark or light' };
    return { ok: true, appearance: { theme: file.theme || null, accent: file.accent || null, tooltip: file.tooltip || null } };
  }

  const api = { empty, apply, validate, migrate, baseStructure, brokenActions, clone, uid, appearanceFile, readAppearance };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DemoEdits = api;
})(this);
