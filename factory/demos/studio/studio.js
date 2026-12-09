// Demo Studio — internal editor shared by reference and customer demos.
// Edits are an independent patch layer (DemoEdits) over the original flow; captures are never
// changed. The edit canvas and Preview both run the shared player, so what you edit is what ships.
(() => {
  'use strict';
  const D = STUDIO_DATA;
  const $ = id => document.getElementById(id);
  const make = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const pad = n => String(n).padStart(2, '0');
  const svg = d => '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ICON = {
    chevron: svg('<path d="m6 4 4 4-4 4"/>'),
    tooltip: svg('<rect x="2" y="3" width="12" height="7.5" rx="1.5"/><path d="m6.5 10.5 1.5 2 1.5-2"/>'),
    modal: svg('<rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M5 6.5h6M5 9h4"/>'),
    invisible: svg('<circle cx="8" cy="8" r="2"/><circle cx="8" cy="8" r="5.5" stroke-dasharray="2 2"/>'),
    target: svg('<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="1.5" fill="currentColor"/>'),
    pick: svg('<path d="M3 2.5 12.5 7 8.5 8.5 7 12.5z"/>'),
    locate: svg('<circle cx="8" cy="8" r="3"/><path d="M8 1.5v2.5M8 12v2.5M1.5 8H4M12 8h2.5"/>'),
    trash: svg('<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/>'),
    plus: svg('<path d="M8 3.5v9M3.5 8h9"/>'),
    more: svg('<circle cx="3.5" cy="8" r=".9" fill="currentColor"/><circle cx="8" cy="8" r=".9" fill="currentColor"/><circle cx="12.5" cy="8" r=".9" fill="currentColor"/>'),
    eye: svg('<path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>'),
    eyeOff: svg('<path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" opacity=".4"/><path d="M2.5 2.5l11 11"/>'),
    screens: svg('<rect x="1.5" y="3" width="6" height="4" rx="1"/><rect x="1.5" y="9" width="6" height="4" rx="1"/><path d="M10 5h4.5M10 11h4.5"/>'),
    revert: svg('<path d="M3 8a5 5 0 1 0 1.6-3.7"/><path d="M3 2.5v2.8h2.8"/>'),
    copy: svg('<rect x="5" y="5" width="8.5" height="8.5" rx="1.5"/><path d="M11 5V3.5A1 1 0 0 0 10 2.5H3.5a1 1 0 0 0-1 1V10a1 1 0 0 0 1 1H5"/>'),
    grip: svg('<circle cx="6" cy="4" r=".9" fill="currentColor" stroke="none"/><circle cx="10" cy="4" r=".9" fill="currentColor" stroke="none"/><circle cx="6" cy="8" r=".9" fill="currentColor" stroke="none"/><circle cx="10" cy="8" r=".9" fill="currentColor" stroke="none"/><circle cx="6" cy="12" r=".9" fill="currentColor" stroke="none"/><circle cx="10" cy="12" r=".9" fill="currentColor" stroke="none"/>'),
    screen: svg('<rect x="1.5" y="2.5" width="13" height="9" rx="1.5"/><path d="M5.5 14h5M8 11.5V14"/>'),
    warn: svg('<path d="M8 2 14.5 13.5h-13z"/><path d="M8 6.5v3M8 11.6v.01"/>'),
    chapter: svg('<path d="M3 2.5h7.5l2.5 2.5v8.5H3z"/><path d="M5.5 7h5M5.5 9.5h5"/>'),
    prev: svg('<path d="M10 3 5 8l5 5"/>'),
    next: svg('<path d="m6 3 5 5-5 5"/>'),
  };
  const TYPES = [
    ['TOOLTIP', 'Tooltip', 'A narration card that points at an element on the screen (its anchor).'],
    ['MODAL', 'Modal', 'A centred card over the dimmed screen. Good for introductions, transitions and summaries.'],
    ['INVISIBLE', 'Invisible', 'No card. Viewers continue by clicking one of the interactive elements.'],
  ];
  const KINDS = [['beacon', 'Beacon · pulsing dot'], ['outline', 'Outline · highlight box'], ['both', 'Beacon and outline']];
  const POSITIONS = [['top', 'Top edge'], ['left', 'Left edge'], ['center', 'Centre'], ['right', 'Right edge'], ['bottom', 'Bottom edge']];
  const kindOf = b => (b.hide_beacon ? 'outline' : b.show_highlight ? 'both' : 'beacon');
  const kindProps = k => ({ beacon: { show_highlight: false, hide_beacon: false }, outline: { show_highlight: true, hide_beacon: true }, both: { show_highlight: true, hide_beacon: false } }[k]);

  // ---- document state ----
  const BASE = { flow: D.flow, chapters: D.chapters };
  const STORE_KEY = 'demo-studio:' + D.flow.id + ':' + (D.flow.source_fingerprint || '').slice(0, 16);
  let edits = DemoEdits.empty(D.flow);
  let eff = DemoEdits.apply(BASE.flow, BASE.chapters, edits);
  let cur = 0, curId = null, mode = 'edit', tab = 'step', picked = null, picking = null, dirty = false;
  const undo = [], redo = [];
  let lastKey = null, lastAt = 0;
  const original = id => edits.added?.[id] || BASE.flow.steps.find(s => s.id === id);
  const stepAt = i => eff.flow.steps[i];
    const appearance = () => ({ theme: edits.appearance?.theme || D.defaultTheme, accent: edits.appearance?.accent || null, tooltip: edits.appearance?.tooltip || 'dark' });

  // Every change goes through commit(): undoable, marks unsaved, re-renders, updates the canvas in place
  function commit(fn, key, keepRight) {
    const before = JSON.stringify(edits);
    fn(edits);
    if (JSON.stringify(edits) === before) return;
    const now = Date.now();
    if (!(key && key === lastKey && now - lastAt < 1200)) { undo.push(before); if (undo.length > 300) undo.shift(); }
    lastKey = key || null; lastAt = now;
    redo.length = 0;
    setDirty(true);
    recompute({ keepRight });
  }
  function recompute(opts = {}) {
    eff = DemoEdits.apply(BASE.flow, BASE.chapters, edits);
    // Keep the same step selected after reordering; if it was deleted, select its neighbour
    const at = eff.flow.steps.findIndex(s => s.id === curId);
    cur = at >= 0 ? at : Math.min(cur, eff.flow.steps.length - 1);
    curId = eff.flow.steps[cur].id;
    syncCanvas();
    renderLeft();
    renderCanvasBar();
    if (!opts.keepRight) renderRight();
    renderTop();
  }
  function history(from, to) {
    if (!from.length) return;
    to.push(JSON.stringify(edits));
    edits = JSON.parse(from.pop());
    picked = null;
    lastKey = null;
    setDirty(true);
    recompute();
  }
  // Writes one field of a step override; drops it again when it matches the original
  function setStep(id, field, value, key) {
    commit(e => {
      const o = e.steps[id] = e.steps[id] || {};
      const orig = original(id);
      const origVal = field === 'narration' ? narrationDoc(orig) : orig[field];
      if (JSON.stringify(value) === JSON.stringify(origVal)) delete o[field]; else o[field] = DemoEdits.clone(value);
      if (!Object.keys(o).length) delete e.steps[id];
    }, key, !!key);                                   // typing keeps the panel (and caret) in place
  }
  function setSetting(id, name, value) {
    commit(e => {
      const o = e.steps[id] = e.steps[id] || {};
      const origVal = !!original(id).settings?.[name];
      o.settings = { ...(o.settings || {}) };
      if (!!value === origVal) delete o.settings[name]; else o.settings[name] = !!value;
      if (!Object.keys(o.settings).length) delete o.settings;
      if (!Object.keys(o).length) delete e.steps[id];
    });
  }
  const isEdited = id => !!edits.steps[id];
  const isNew = id => !!edits.added?.[id];
  const resetAll = e => { e.steps = {}; e.added = {}; e.structure = null; e.appearance = null; };
  const hasChanges = () => !!(Object.keys(edits.steps).length || Object.keys(edits.added || {}).length || edits.structure || edits.appearance);
  // Problems a presenter would hit: missing narration, click actions to removed steps
  function issuesOf(st) {
    const out = [];
    const ids = new Set(eff.flow.steps.map(s => s.id));
    if (st.appearance !== 'INVISIBLE' && !narrationDoc(st).content?.length) out.push('No narration yet: the card will not appear.');
    if (st.appearance === 'INVISIBLE' && !st.beacons?.length) out.push('Invisible step without interactive elements: viewers can only use Next.');
    (st.beacons || []).forEach((b, k) => { if (b.actions?.[0]?.type === 'go-to-step' && !ids.has(b.actions[0].target_step_id)) out.push('Element ' + (k + 1) + ' goes to a step that no longer exists.'); });
    return out;
  }
  const narrationDoc = step => { try { const c = step.narration?.[0]?.content; return c ? (typeof c === 'string' ? JSON.parse(c) : c) : { type: 'doc', content: [] }; } catch { return { type: 'doc', content: [] }; } };

  // ---- persistence ----
  // The demo's edits file (edits/<id>.edits.json) is the durable record; build-studio.js and
  // build-demo.js read it. Save writes it (Chromium: File System Access — choose the file once, later
  // saves are silent) plus a browser copy. Reopening starts from the newest saved revision.
  const FS = typeof window.showSaveFilePicker === 'function';
  const META_KEY = STORE_KEY + ':meta';
  let meta = {};
  try { meta = JSON.parse(localStorage.getItem(META_KEY) || '{}'); } catch {}
  const putMeta = p => { meta = { ...meta, ...p }; try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch {} };
  const handles = {};                      // edits, demo: file handles remembered per demo identity
  let declinedFile = false;                // user cancelled the file dialog: keep saving to the browser this session
  function idb(mode, fn) {
    return new Promise(res => {
      try {
        const r = indexedDB.open('demo-studio', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('handles');
        r.onsuccess = () => { try { const tx = r.result.transaction('handles', mode); const q = fn(tx.objectStore('handles')); tx.oncomplete = () => res(q.result); tx.onerror = () => res(null); } catch { res(null); } };
        r.onerror = () => res(null);
      } catch { res(null); }
    });
  }
  const rememberHandle = (k, h) => idb('readwrite', s => s.put(h, STORE_KEY + ':' + k)).catch(() => {});
  const recallHandle = k => idb('readonly', s => s.get(STORE_KEY + ':' + k)).catch(() => null);
  async function permitted(h, mode, ask) {
    if (!h.queryPermission) return true;
    if (await h.queryPermission({ mode }) === 'granted') return true;
    return ask ? (await h.requestPermission({ mode })) === 'granted' : false;
  }
  const pickerId = k => (k + '-' + D.slug).replace(/[^\w-]/g, '').slice(0, 32);
  // Writes a file through a remembered handle (or asks once). Returns the file name, 'cancel' or null (not supported).
  async function writeFile(kind, data, { pick, suggestedName, types }) {
    if (!FS) return null;
    let h = handles[kind];
    if (!h || pick || !(await permitted(h, 'readwrite', true))) {
      try {
        h = await window.showSaveFilePicker({ suggestedName, types, id: pickerId(kind), ...(handles.edits && kind !== 'edits' ? { startIn: handles.edits } : {}) });
      } catch (e) { if (e.name === 'AbortError') return 'cancel'; throw e; }
      handles[kind] = h;
      rememberHandle(kind, h);
    }
    const w = await h.createWritable();
    await w.write(data);
    await w.close();
    return h.name;
  }
  function setDirty(v) { dirty = v; renderTop(); }
  async function save(opts = {}) {
    if (dirty || !edits.saved_at) { edits.revision = (edits.revision || 0) + 1; edits.saved_at = new Date().toISOString(); }
    try { localStorage.setItem(STORE_KEY, JSON.stringify(edits)); } catch (err) { toast('Could not save in this browser: ' + err.message, 'error'); }
    setDirty(false);
    if (declinedFile && !opts.pick) { toast('Saved revision ' + edits.revision + ' in this browser. ⋯ → Save to edits file… keeps a durable copy.'); return; }
    let r;
    try {
      r = await writeFile('edits', JSON.stringify(edits, null, 2) + '\n', { pick: opts.pick, suggestedName: D.editsFile, types: [{ description: 'Demo edits', accept: { 'application/json': ['.json'] } }] });
    } catch (err) { toast('Saved in this browser, but the edits file could not be written: ' + err.message, 'error'); renderTop(); return; }
    if (r && r !== 'cancel') { declinedFile = false; putMeta({ file: r, fileRevision: edits.revision }); toast('Saved revision ' + edits.revision + ' to ' + r + '.'); }
    else if (r === 'cancel') { declinedFile = true; toast('Saved revision ' + edits.revision + ' in this browser only. Choose ' + D.dir + '/edits/' + D.editsFile + ' to keep a durable copy.'); }
    else toast('Saved revision ' + edits.revision + ' in this browser. This browser cannot write files: use ⋯ → Export edits and put the file in ' + D.dir + '/edits/.');
    renderTop();
    if (tab === 'demo') renderRight();
  }
  const fileSaved = () => !!meta.file && meta.fileRevision === edits.revision;

  // Newest saved revision wins: the edits file embedded at build time, or this browser's copy
  function loadDraft() {
    const cands = [];
    const add = (d, from) => { if (d && DemoEdits.validate(d, D.flow, D.chapters).ok) cands.push({ d, from }); };
    add(D.saved, 'file');
    try { add(JSON.parse(localStorage.getItem(STORE_KEY) || 'null'), 'browser'); } catch {}
    if (!cands.length) return;
    cands.sort((a, b) => (b.d.revision || 0) - (a.d.revision || 0) || String(b.d.saved_at).localeCompare(String(a.d.saved_at)) || (a.from === 'file' ? -1 : 1));
    const best = cands[0];
    edits = DemoEdits.migrate(DemoEdits.clone(best.d), D.flow, D.chapters);
    const when = best.d.saved_at ? ', ' + new Date(best.d.saved_at).toLocaleString() : '';
    const fileRev = D.saved?.revision || 0;
    if (D.saved && fileRev === (edits.revision || 0)) putMeta({ file: meta.file || D.editsFile, fileRevision: fileRev });
    if (best.from === 'file') banner('Opened the saved edits (revision ' + (best.d.revision || 0) + when + ') from ' + D.editsFile + '.', 'Start from original', () => commit(resetAll));
    else if (D.saved && fileRev < (best.d.revision || 0)) banner('Restored a newer copy from this browser (revision ' + best.d.revision + when + '). The edits file has revision ' + fileRev + '.', 'Use the edits file', () => adopt(D.saved));
    else banner('Restored your saved draft (revision ' + (best.d.revision || 0) + when + ').', 'Start from original', () => commit(resetAll));
  }
  function adopt(d) {
    const m = DemoEdits.migrate(DemoEdits.clone(d), D.flow, D.chapters);
    commit(e => { e.steps = m.steps || {}; e.added = m.added || {}; e.structure = m.structure || null; e.appearance = m.appearance || null; });
    edits.revision = m.revision || 0; edits.saved_at = m.saved_at || null;
    setDirty(false);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(edits)); } catch {}
  }
  // A file linked earlier may be newer than the copy embedded in studio.html (saved since the last build)
  async function syncLinkedFiles() {
    for (const k of ['edits', 'demo']) { const h = await recallHandle(k); if (h) handles[k] = h; }
    const h = handles.edits;
    if (!h || dirty || !(await permitted(h, 'read', false))) return;
    try {
      const d = JSON.parse(await (await h.getFile()).text());
      if (DemoEdits.validate(d, D.flow, D.chapters).ok && (d.revision || 0) > (edits.revision || 0)) { adopt(d); toast('Loaded revision ' + d.revision + ' from ' + h.name + '.'); }
    } catch {}
  }
  const download = (blob, name) => {
    const a = make('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  function exportEdits() {
    const name = (D.slug || 'demo') + '.edits.r' + (edits.revision || 0) + '.json';
    download(new Blob([JSON.stringify({ ...edits, exported_at: new Date().toISOString() }, null, 2)], { type: 'application/json' }), name);
    toast('Exported ' + name + '. To rebuild with it, save it as ' + D.dir + '/edits/' + D.editsFile + '.');
  }
  function importEdits(file) {
    file.text().then(t => {
      let d; try { d = JSON.parse(t); } catch { toast('That file is not valid JSON.', 'error'); return; }
      if (d?.schema_name === 'demo-appearance') { importAppearanceData(d); return; }
      const v = DemoEdits.validate(d, D.flow, D.chapters);
      if (!v.ok) { toast(v.errors.join(' · '), 'error'); return; }
      const m = DemoEdits.migrate(d, D.flow, D.chapters);
      commit(e => { e.steps = m.steps || {}; e.added = m.added || {}; e.structure = m.structure || null; e.appearance = m.appearance || null; e.revision = Math.max(e.revision || 0, m.revision || 0); });
      toast('Imported edits (revision ' + (d.revision || 0) + ')' + (v.warnings.length ? ' · ' + v.warnings.length + ' warning(s)' : '') + '. Save to keep them.');
    });
  }

  // ---- final presentation: the same assembly as build-demo.js, written as one offline demo.html ----
  let building = false;
  async function buildDemoFile() {
    if (building) return;
    building = true; renderTop();
    try {
      if (dirty) await save();
      const a = edits.appearance || {};
      let out;
      try {
        out = DemoAssemble.assembleDemo({ css: P_.css, controlsCss: P_.controlsCss, playerJs: P_.js, controlsJs: P_.controlsJs, stage: P_.stage }, {
          title: D.title, flow: eff.flow, chapters: eff.chapters, captures: D.captures, parts: D.parts, uses: D.uses, viewports: D.viewports, themes: D.themes,
          defaultTheme: a.theme || D.defaultTheme, appearance: { accent: a.accent || null, tooltip: a.tooltip || null },
          source: { demoId: D.flow.id, editsRevision: edits.revision || 0 },
        });
      } catch (e) { toast('Cannot build: ' + e.message, 'error'); return; }
      const blob = new Blob([out.html], { type: 'text/html' });
      let r;
      try { r = await writeFile('demo', blob, { suggestedName: 'demo.html', types: [{ description: 'Demo presentation', accept: { 'text/html': ['.html'] } }] }); }
      catch (e) { toast('demo.html could not be written: ' + e.message, 'error'); return; }
      if (r === 'cancel') { toast('Build cancelled.'); return; }
      if (!r) download(blob, 'demo.html');
      putMeta({ built: edits.revision || 0, builtAt: new Date().toISOString() });
      toast('Built ' + (r || 'demo.html') + ' from revision ' + (edits.revision || 0) + ' · ' + eff.flow.steps.length + ' steps · ' + out.screens + ' screens · ' + (blob.size / 1e6).toFixed(1) + ' MB · works offline' + (r ? '' : ' (downloaded: move it to ' + D.dir + '/demo.html)') + '.');
    } finally { building = false; renderTop(); if (tab === 'demo') renderRight(); }
  }

  // ---- appearance files: reusable look, independent of this demo's content ----
  function exportAppearance() {
    const name = (D.slug || 'demo') + '.appearance.json';
    download(new Blob([JSON.stringify(DemoEdits.appearanceFile(appearance()), null, 2) + '\n'], { type: 'application/json' }), name);
    toast('Exported ' + name + '. Import it in any demo\'s Studio, or build with --appearance.');
  }
  function importAppearanceData(d) {
    const r = DemoEdits.readAppearance(d, Object.keys(D.themes));
    if (!r.ok) { toast(r.error, 'error'); return; }
    setAppearance({ theme: r.appearance.theme || D.defaultTheme, accent: r.appearance.accent, tooltip: r.appearance.tooltip || 'dark' });
    toast('Appearance imported. Content and story are unchanged. Save to keep it.');
  }
  function importAppearance() {
    const input = make('input');
    input.type = 'file'; input.accept = 'application/json,.json';
    input.onchange = () => input.files[0]?.text().then(t => { try { importAppearanceData(JSON.parse(t)); } catch { toast('That file is not valid JSON.', 'error'); } });
    input.click();
  }

  // ---- player documents: the edit canvas and Preview run the same shared player ----
  const P_ = D.player;
  function playerDoc(kind) {
    const extra = kind === 'preview'
      ? P_.controlsJs + '\n(function(){const js=THEMES[DemoPlayer.theme].js;if(!js)return;const s=document.createElement("script");s.textContent=js;document.body.appendChild(s);})();'
      : P_.canvasJs;
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><style>' + P_.css + '</style>' +
      (kind === 'preview' ? '<style id="controls-css">' + P_.controlsCss + '</style>' : '') + '</head><body><script>' +
      'const D_ = parent.STUDIO.payload(' + JSON.stringify(kind) + ');' +
      'const FLOW = D_.flow, CAPTURES = D_.captures, CAPTURE_PARTS = D_.parts, VIEWPORTS = D_.viewports, CHAPTERS = D_.chapters, DEMO_TITLE = D_.title;' +
      'const THEMES = D_.themes, DEFAULT_THEME = D_.theme, DEFAULT_APPEARANCE = D_.appearance, STAGE_HTML = D_.stage, START_STEP = D_.start;' +
      (kind === 'edit' ? 'const STUDIO_EDIT = true;' : '') + '\n' + P_.js + '\n' + extra + '\n<\/script></body></html>';
  }
  function payload(kind) {
    const a = appearance();
    const themes = kind === 'edit'
      ? Object.fromEntries(Object.entries(D.themes).map(([n, t]) => [n, { css: t.css, shell: '<div id="app">{{STAGE}}</div>', js: '' }]))
      : D.themes;
    return {
      flow: DemoEdits.clone(eff.flow), chapters: DemoEdits.clone(eff.chapters), captures: D.captures, parts: D.parts || {}, viewports: D.viewports,
      title: D.title, themes, theme: a.theme, appearance: { accent: a.accent, tooltip: a.tooltip }, stage: P_.stage, start: cur,
    };
  }
  const cv = () => $('sd-edit').contentWindow;
  let canvasReady = false;
  function syncCanvas() {
    const w = cv(); if (!canvasReady || !w?.DemoPlayer) return;
    const P = w.DemoPlayer, a = appearance();
    P.steps.splice(0, P.steps.length, ...DemoEdits.clone(eff.flow.steps));
    P.chapters.splice(0, P.chapters.length, ...DemoEdits.clone(eff.chapters));
    if (P.theme !== a.theme) P.setTheme(a.theme);
    if ((P.accent || null) !== a.accent) P.setAccent(a.accent);
    if (P.tooltipStyle !== a.tooltip) P.setTooltipStyle(a.tooltip);
    P.go(cur);                // re-renders the step; loads its screen if the step or its screen changed
    w.CANVAS?.refresh();
  }

  // Bridge used by the canvas agent and player documents
  window.STUDIO = {
    payload,
    onCanvasReady() { canvasReady = true; syncCanvas(); cv().CANVAS.setOverlays(overlaysOn); $('sd-canvas').classList.remove('is-loading'); renderRight(); },
    onCanvasStep(i) {
      if (i !== cur) { cur = i; curId = eff.flow.steps[i]?.id; picked = null; if (tab === 'element') tab = 'step'; renderLeft(true); renderRight(); renderCanvasBar(); }
      else if (!$('sd-props').contains(document.activeElement)) renderRight();   // screen loaded: target status is now known
    },
    onPick(info) {
      if (picking) { const p = picking; setPicking(null); p.apply(info); return; }
      picked = info; tab = 'element';
      cv().CANVAS.select(info.nv_id);
      renderRight();
    },
    onCanvasKey(e) { onKey(e, true); },
  };

  function go(i) {
    if (i < 0 || i >= eff.flow.steps.length) return;
    cur = i; curId = eff.flow.steps[i].id; picked = null; setPicking(null);
    if (tab === 'element') tab = 'step';
    cv()?.DemoPlayer?.go(i);
    renderLeft(true); renderRight(); renderCanvasBar();
  }

  // ---- top bar ----
  function renderTop() {
    $('sd-status').textContent = dirty ? 'Unsaved changes' : (edits.saved_at ? 'Saved · revision ' + edits.revision + (fileSaved() ? '' : ' · browser only') : 'No changes');
    $('sd-status').title = dirty ? '' : fileSaved() ? 'Saved to ' + meta.file : edits.saved_at ? 'Not yet in the edits file: Save and choose ' + D.editsFile : '';
    const stale = meta.built !== (edits.revision || 0) || dirty;
    $('sd-build').classList.toggle('is-stale', stale);
    $('sd-build').disabled = building;
    $('sd-build').textContent = building ? 'Building…' : 'Build demo';
    $('sd-build').title = (stale ? 'demo.html does not have the latest edits yet. ' : 'demo.html is up to date (revision ' + meta.built + '). ') + 'Builds one offline demo.html with the saved edits.';
    $('sd-status').classList.toggle('is-dirty', dirty);
    $('sd-undo').disabled = !undo.length;
    $('sd-redo').disabled = !redo.length;
    $('sd-save').disabled = !dirty && (fileSaved() || !FS || declinedFile);
    const n = Object.keys(edits.steps).length + Object.keys(edits.added || {}).length + (edits.structure ? 1 : 0) + (edits.appearance ? 1 : 0);
    $('sd-changes').textContent = n ? n + (n === 1 ? ' change' : ' changes') : '';
    document.querySelectorAll('.sd-mode button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  }
  function setMode(m) {
    if (m === mode) return;
    mode = m;
    document.body.dataset.mode = m;
    const host = $('sd-preview');
    if (m === 'preview') {
      setPicking(null);
      const f = make('iframe');
      f.title = 'Preview';
      f.srcdoc = playerDoc('preview');
      host.replaceChildren(f);
      f.addEventListener('load', () => setTimeout(() => f.contentWindow.focus(), 50));
    } else {
      const f = host.querySelector('iframe');
      const i = f?.contentWindow?.DemoPlayer?.index;
      host.replaceChildren();
      if (typeof i === 'number' && i !== cur) go(i);
    }
    renderTop();
  }

  // ---- left: chapters, screens and steps (presentation-editor style: sections and slides) ----
  const collapsed = new Set();            // chapter ids
  let showScreens = true, treeKey = '', dragging = null;
  const chapterIndexOfStep = i => eff.structure.chapters.findIndex(c => c.step_ids.includes(eff.flow.steps[i]?.id));
  const indexOfId = id => eff.flow.steps.findIndex(s => s.id === id);

  function renderLeft(onlySelection) {
    const list = $('sd-tree');
    const curCh = eff.structure.chapters[chapterIndexOfStep(cur)]?.id;
    if (onlySelection) {
      list.querySelectorAll('.sd-step').forEach(r => r.classList.toggle('is-current', r.dataset.id === curId));
      list.querySelectorAll('.sd-chapter').forEach(c => c.classList.toggle('has-current', c.dataset.id === curCh));
      const row = list.querySelector('.sd-step.is-current');
      const ch = row?.closest('.sd-chapter');
      if (ch && collapsed.has(ch.dataset.id)) { collapsed.delete(ch.dataset.id); ch.classList.remove('is-collapsed'); }
      row?.scrollIntoView({ block: 'nearest' });
      return;
    }
    // Same structure: update rows in place so screen thumbnails are not reloaded
    const key = JSON.stringify([eff.structure, eff.flow.steps.map(s => s.node_key), showScreens]);
    if (key === treeKey) {
      list.querySelectorAll('.sd-step').forEach(r => r.replaceWith(stepRow(indexOfId(r.dataset.id))));
      list.querySelectorAll('.sd-chapter').forEach(c => {
        c.classList.toggle('has-current', c.dataset.id === curCh);
        const ch = eff.structure.chapters.find(x => x.id === c.dataset.id);
        if (ch) c.querySelector('.sd-chtitle').textContent = ch.title;
      });
      return;
    }
    treeKey = key;
    const scroll = list.scrollTop;
    const old = list.firstElementChild;
    const root = make('div', 'sd-treeroot' + (showScreens ? '' : ' no-screens'));
    const steps = eff.flow.steps;
    let n = 0;
    eff.structure.chapters.forEach((c, ci) => {
      const start = n, end = n + c.step_ids.length;
      n = end;
      const sec = make('section', 'sd-chapter' + (collapsed.has(c.id) ? ' is-collapsed' : '') + (c.id === curCh ? ' has-current' : ''));
      sec.dataset.id = c.id;
      const head = make('div', 'sd-chhead',
        '<span class="sd-grip" title="Drag to reorder chapters">' + ICON.grip + '</span>' +
        '<button type="button" class="sd-chtoggle" aria-label="Collapse or expand chapter">' + ICON.chevron + '</button>' +
        '<span class="sd-chnum">' + (ci + 1) + '</span><span class="sd-chtitle" title="Double-click to rename"></span>' +
        '<span class="sd-chcount" title="Steps in this chapter">' + c.step_ids.length + '</span>' +
        '<button type="button" class="sd-icon sd-chmore" title="Chapter actions" aria-label="Chapter actions">' + ICON.more + '</button>');
      head.querySelector('.sd-chtitle').textContent = c.title;
      head.draggable = true;
      head.querySelector('.sd-chtoggle').onclick = () => { collapsed.has(c.id) ? collapsed.delete(c.id) : collapsed.add(c.id); sec.classList.toggle('is-collapsed', collapsed.has(c.id)); };
      head.querySelector('.sd-chtitle').ondblclick = () => renameChapter(c.id);
      head.querySelector('.sd-chmore').onclick = e => chapterMenu(c.id, e.currentTarget);
      wireChapterDrag(head, sec, c.id);
      sec.appendChild(head);
      const body = make('div', 'sd-chbody');
      // Consecutive steps on the same screen share one screen block with its thumbnail
      for (let s = start; s < end;) {
        let e2 = s + 1;
        while (e2 < end && steps[e2].node_key === steps[s].node_key) e2++;
        const block = make('div', 'sd-screen');
        if (showScreens) {
          const th = make('div', 'sd-thumb');
          th.dataset.node = steps[s].node_key;
          th.title = D.names[steps[s].node_key] || 'Screen';
          block.appendChild(th);
        }
        const rows = make('div', 'sd-rows');
        for (let k = s; k < e2; k++) rows.appendChild(stepRow(k));
        block.appendChild(rows);
        body.appendChild(block);
        s = e2;
      }
      if (!c.step_ids.length) {
        const empty = make('div', 'sd-chempty', 'Empty chapter. Drag steps here or add one.');
        wireDropZone(empty, c.id, () => 0);
        body.appendChild(empty);
      }
      const add = make('button', 'sd-addstep', ICON.plus + '<span>Add step</span>');
      add.type = 'button';
      add.title = 'Add a step at the end of this chapter';
      add.onclick = () => openScreenPicker({ title: 'Add a step to “' + c.title + '”', action: 'Add step', node: steps[end - 1]?.node_key || stepAt(cur).node_key, apply: node => addStep(node, { chapterId: c.id }) });
      body.appendChild(add);
      sec.appendChild(body);
      root.appendChild(sec);
    });
    list.appendChild(root);
    adoptThumbs(old, root);
    old?.remove();
    list.scrollTop = scroll;
  }

  // Thumbnails survive a rebuild: loaded frames move into the new tree (moveBefore keeps them
  // alive); otherwise they load again lazily.
  function adoptThumbs(oldRoot, newRoot) {
    const pool = new Map();
    oldRoot?.querySelectorAll('.sd-thumb.is-ready').forEach(th => {
      const f = th.querySelector('iframe');
      if (f) (pool.get(th.dataset.node) || pool.set(th.dataset.node, []).get(th.dataset.node)).push(f);
    });
    newRoot.querySelectorAll('.sd-thumb').forEach(th => {
      const f = pool.get(th.dataset.node)?.pop();
      if (f && th.moveBefore) { th.moveBefore(f, null); th.classList.add('is-ready'); th.dataset.loaded = '1'; }
      else observeThumb(th);
    });
  }

  function stepRow(i) {
    const st = stepAt(i);
    const icon = st.appearance === 'MODAL' ? ICON.modal : st.appearance === 'INVISIBLE' ? ICON.invisible : ICON.tooltip;
    const issues = issuesOf(st);
    const r = make('div', 'sd-step' + (st.id === curId ? ' is-current' : ''),
      '<span class="sd-stepnum">' + pad(i + 1) + '</span><span class="sd-steptitle"></span>' +
      (issues.length ? '<span class="sd-warn" title="' + esc(issues.join(' ')) + '">' + ICON.warn + '</span>' : '') +
      (st.beacons?.length ? '<span class="sd-badge" title="' + st.beacons.length + ' interactive element(s)">' + st.beacons.length + '</span>' : '') +
      (st.appearance !== 'TOOLTIP' ? '<span class="sd-type" title="' + (st.appearance === 'MODAL' ? 'Modal step' : 'Invisible step') + '">' + icon + '</span>' : '') +
      (isNew(st.id) ? '<span class="sd-new" title="New step">New</span>' : isEdited(st.id) ? '<span class="sd-edited" title="Edited"></span>' : '') +
      '<button type="button" class="sd-icon sd-stepmore" title="Step actions" aria-label="Step actions">' + ICON.more + '</button>');
    r.dataset.id = st.id;
    r.tabIndex = 0;
    r.setAttribute('role', 'button');
    r.draggable = true;
    r.title = 'Drag to reorder or move to another chapter';
    r.querySelector('.sd-steptitle').textContent = st.title || 'Untitled step';
    r.onclick = e => { if (!e.target.closest('.sd-stepmore')) go(indexOfId(st.id)); };
    r.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(indexOfId(st.id)); } };
    r.querySelector('.sd-stepmore').onclick = e => { go(indexOfId(st.id)); stepMenu(st.id, e.currentTarget); };
    wireStepDrag(r, st.id);
    return r;
  }

  // ---- drag and drop ----
  const clearDrop = () => document.querySelectorAll('.drop-before, .drop-after, .drop-into').forEach(el => el.classList.remove('drop-before', 'drop-after', 'drop-into'));
  function wireStepDrag(row, id) {
    row.addEventListener('dragstart', e => {
      dragging = { kind: 'step', id };
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
      requestAnimationFrame(() => row.classList.add('is-dragging'));
    });
    row.addEventListener('dragend', () => { dragging = null; row.classList.remove('is-dragging'); clearDrop(); });
    row.addEventListener('dragover', e => {
      if (dragging?.kind !== 'step' || dragging.id === id) return;
      e.preventDefault();
      const r = row.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
      clearDrop();
      row.classList.add(after ? 'drop-after' : 'drop-before');
    });
    row.addEventListener('drop', e => {
      if (dragging?.kind !== 'step' || dragging.id === id) return;
      e.preventDefault();
      const after = row.classList.contains('drop-after');
      const ch = eff.structure.chapters.find(c => c.step_ids.includes(id));
      moveStep(dragging.id, ch.id, ch.step_ids.indexOf(id) + (after ? 1 : 0));
    });
  }
  function wireDropZone(el, chapterId, indexFn) {
    el.addEventListener('dragover', e => { if (dragging?.kind !== 'step') return; e.preventDefault(); clearDrop(); el.classList.add('drop-into'); });
    el.addEventListener('dragleave', () => el.classList.remove('drop-into'));
    el.addEventListener('drop', e => { if (dragging?.kind !== 'step') return; e.preventDefault(); moveStep(dragging.id, chapterId, indexFn()); });
  }
  function wireChapterDrag(head, sec, id) {
    head.addEventListener('dragstart', e => {
      if (e.target !== head) return;
      dragging = { kind: 'chapter', id };
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
      requestAnimationFrame(() => sec.classList.add('is-dragging'));
    });
    head.addEventListener('dragend', () => { dragging = null; sec.classList.remove('is-dragging'); clearDrop(); });
    head.addEventListener('dragover', e => {
      if (!dragging) return;
      e.preventDefault();
      clearDrop();
      if (dragging.kind === 'step') { head.classList.add('drop-into'); return; }   // drop a step on a chapter: append
      if (dragging.id === id) return;
      const r = head.getBoundingClientRect();
      head.classList.add(e.clientY > r.top + r.height / 2 ? 'drop-after' : 'drop-before');
    });
    head.addEventListener('drop', e => {
      if (!dragging) return;
      e.preventDefault();
      if (dragging.kind === 'step') { const ch = eff.structure.chapters.find(c => c.id === id); moveStep(dragging.id, id, ch.step_ids.length); return; }
      if (dragging.id === id) return;
      const to = eff.structure.chapters.findIndex(c => c.id === id) + (head.classList.contains('drop-after') ? 1 : 0);
      moveChapter(dragging.id, to);
    });
  }

  // ---- structure operations (all undoable; step ids never change) ----
  function editStructure(fn, after) {
    commit(e => {
      const st = DemoEdits.clone(e.structure || eff.structure);
      fn(st.chapters, e);
      const base = DemoEdits.baseStructure(BASE.flow, BASE.chapters);
      e.structure = JSON.stringify(st) === JSON.stringify(base) ? null : st;
    });
    after?.();
  }
  const chapterById = (chs, id) => chs.find(c => c.id === id);
  function moveStep(id, toChapter, toIndex) {
    editStructure(chs => {
      const from = chs.find(c => c.step_ids.includes(id));
      const at = from.step_ids.indexOf(id);
      from.step_ids.splice(at, 1);
      const to = chapterById(chs, toChapter);
      if (from === to && at < toIndex) toIndex--;
      to.step_ids.splice(Math.max(0, Math.min(toIndex, to.step_ids.length)), 0, id);
    });
    collapsed.delete(toChapter);
  }
  function moveStepBy(id, delta) {
    const flat = eff.structure.chapters.flatMap(c => c.step_ids.map(s => ({ c: c.id, s })));
    const i = flat.findIndex(x => x.s === id), j = i + delta;
    if (j < 0 || j >= flat.length) return;
    const target = flat[j];
    const tch = eff.structure.chapters.find(c => c.id === target.c);
    // Crossing a chapter boundary moves the step into the neighbouring chapter
    const fromCh = flat[i].c;
    if (target.c !== fromCh) moveStep(id, target.c, delta > 0 ? 0 : tch.step_ids.length);
    else moveStep(id, target.c, tch.step_ids.indexOf(target.s) + (delta > 0 ? 1 : 0));
  }
  function moveChapter(id, to) {
    editStructure(chs => {
      const at = chs.findIndex(c => c.id === id);
      const [c] = chs.splice(at, 1);
      chs.splice(at < to ? to - 1 : to, 0, c);
    });
  }
  function addChapter(opts = {}) {
    const newId = DemoEdits.uid('ch');
    editStructure(chs => {
      const ci = opts.after ? chs.findIndex(c => c.id === opts.after) : Math.max(0, chapterIndexOfStep(cur));
      const ch = { id: newId, title: 'New chapter', step_ids: [] };
      if (opts.splitAt) {
        // Selected step and the rest of its chapter start the new chapter
        const from = chs[ci], k = from.step_ids.indexOf(opts.splitAt);
        ch.step_ids = from.step_ids.splice(k);
        ch.title = stepAt(cur).title || 'New chapter';
      }
      chs.splice(ci + 1, 0, ch);
    });
    requestAnimationFrame(() => renameChapter(newId));
  }
  function renameChapter(id) {
    const el = document.querySelector('.sd-chapter[data-id="' + id + '"] .sd-chtitle');
    if (!el) return;
    const ch = eff.structure.chapters.find(c => c.id === id);
    const input = make('input', 'sd-inline');
    input.value = ch.title;
    input.setAttribute('aria-label', 'Chapter title');
    el.replaceWith(input);
    input.focus(); input.select();
    let finished = false;
    const done = ok => {
      if (finished) return;
      finished = true;
      const v = input.value.trim();
      if (ok && v && v !== ch.title) editStructure(chs => { chapterById(chs, id).title = v; });
      treeKey = ''; renderLeft();
    };
    input.onkeydown = e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); e.stopPropagation(); };
    input.onblur = () => done(true);
    input.ondragstart = e => e.preventDefault();
  }
  function deleteChapter(id, withSteps) {
    const chs = eff.structure.chapters, ci = chs.findIndex(c => c.id === id), ch = chs[ci];
    if (withSteps) {
      if (ch.step_ids.length >= eff.flow.steps.length) { toast('A demo needs at least one step. Add a step to another chapter first.', 'error'); return; }
      confirmDeleteSteps(ch.step_ids, 'Delete chapter “' + ch.title + '” and its ' + ch.step_ids.length + ' step(s)?', chsE => {
        chsE.splice(chsE.findIndex(c => c.id === id), 1);
      });
      return;
    }
    if (chs.length === 1) { toast('This is the only chapter. Rename it instead, or add another chapter first.', 'error'); return; }
    editStructure(list => {
      const k = list.findIndex(c => c.id === id);
      const [gone] = list.splice(k, 1);
      // Its steps stay: they join the previous chapter (or the next one for the first chapter)
      if (k > 0) list[k - 1].step_ids.push(...gone.step_ids); else list[0].step_ids.unshift(...gone.step_ids);
    });
    toast('Chapter removed. Its steps joined the ' + (ci > 0 ? 'previous' : 'next') + ' chapter.');
  }
  function newStep(node) {
    return {
      id: DemoEdits.uid('st'), order: 0, capture_id: D.capIds?.[node] || 'cap-' + node, node_key: node,
      title: 'New step', appearance: 'TOOLTIP', narration: [], selector: null, beacons: [], settings: { backdrop: false }, patches: [],
    };
  }
  function insertAdded(step, where) {
    editStructure((chs, e) => {
      e.added = { ...(e.added || {}), [step.id]: step };
      if (where.chapterId) chapterById(chs, where.chapterId).step_ids.push(step.id);
      else {
        const ch = chs.find(c => c.step_ids.includes(where.afterId)) || chs[chs.length - 1];
        const k = ch.step_ids.indexOf(where.afterId);
        ch.step_ids.splice(k < 0 ? ch.step_ids.length : k + 1, 0, step.id);
      }
    });
    if (where.chapterId) collapsed.delete(where.chapterId);
    go(indexOfId(step.id));
  }
  function addStep(node, where = {}) {
    insertAdded(newStep(node), where.chapterId ? where : { afterId: curId });
    toast('Step added. Write its narration, then pick what it points at.');
  }
  function duplicateStep(id) {
    const src = DemoEdits.clone(stepAt(indexOfId(id)));
    src.id = DemoEdits.uid('st');
    src.title = (src.title || 'Step') + ' (copy)';
    (src.beacons || []).forEach(b => { b.id = DemoEdits.uid('el'); });
    insertAdded(src, { afterId: id });
  }
  // Deletes steps after showing which click actions point at them; those actions become "next step"
  function confirmDeleteSteps(ids, title, extra) {
    const gone = new Set(ids);
    const refs = eff.flow.steps.filter(s => !gone.has(s.id) && (s.beacons || []).some(b => b.actions?.some(a => a.type === 'go-to-step' && gone.has(a.target_step_id))));
    const run = () => {
      editStructure((chs, e) => {
        chs.forEach(c => { c.step_ids = c.step_ids.filter(x => !gone.has(x)); });
        extra?.(chs);
        ids.forEach(x => { delete e.steps[x]; if (e.added) delete e.added[x]; });
        refs.forEach(s => {
          const beacons = DemoEdits.clone(s.beacons).map(b => ({ ...b, actions: (b.actions || []).map(a => (a.type === 'go-to-step' && gone.has(a.target_step_id) ? { type: 'next' } : a)) }));
          e.steps[s.id] = { ...(e.steps[s.id] || {}), beacons };
        });
      });
      toast((ids.length === 1 ? 'Step deleted.' : ids.length + ' steps deleted.') + ' Undo with ⌘Z.');
    };
    const body = (refs.length
      ? '<p><b>' + refs.length + ' step(s)</b> have click actions that go here: ' + refs.map(s => esc(pad(indexOfId(s.id) + 1) + ' ' + (s.title || ''))).join(', ') + '. Those actions will change to “Go to next step”.</p>'
      : '') + '<p>The original capture is not affected, and you can undo this.</p>';
    dialog({ title, body, actions: [['Cancel'], ['Delete', 'sd-danger', run]] });
  }
  function deleteStep(id) {
    if (eff.flow.steps.length === 1) { toast('A demo needs at least one step.', 'error'); return; }
    confirmDeleteSteps([id], 'Delete step ' + pad(indexOfId(id) + 1) + ' “' + (stepAt(indexOfId(id)).title || 'Untitled') + '”?');
  }
  function changeScreen(id, node) {
    const st = stepAt(indexOfId(id));
    if (node === st.node_key) return;
    const hadTargets = !!(st.selector || st.beacons?.length);
    commit(e => {
      const o = e.steps[id] = { ...(e.steps[id] || {}) };
      const orig = original(id);
      if (node === orig.node_key) { delete o.node_key; delete o.capture_id; } else { o.node_key = node; o.capture_id = D.capIds?.[node] || 'cap-' + node; }
      // The anchor and elements belonged to the previous screen
      if (hadTargets) { o.selector = null; o.beacons = []; }
      if (!Object.keys(o).length) delete e.steps[id];
    });
    toast(hadTargets ? 'Screen changed. Its anchor and interactive elements were cleared because they belonged to the old screen (⌘Z restores them).' : 'Screen changed.');
  }

  function chapterMenu(id, anchor) {
    const chs = eff.structure.chapters, ci = chs.findIndex(c => c.id === id), ch = chs[ci];
    menu(anchor, [
      ['Rename', () => renameChapter(id)],
      ['Add step to this chapter…', () => openScreenPicker({ title: 'Add a step to “' + ch.title + '”', action: 'Add step', node: stepAt(cur).node_key, apply: node => addStep(node, { chapterId: id }) })],
      ['Add chapter after this one', () => addChapter({ after: id })],
      '-',
      ['Move chapter up', () => moveChapter(id, ci - 1), ci === 0],
      ['Move chapter down', () => moveChapter(id, ci + 2), ci === chs.length - 1],
      '-',
      ['Delete chapter, keep its steps', () => deleteChapter(id, false), chs.length === 1, 'Steps join the ' + (ci > 0 ? 'previous' : 'next') + ' chapter'],
      ['Delete chapter and its ' + ch.step_ids.length + ' step(s)', () => deleteChapter(id, true), !ch.step_ids.length || ch.step_ids.length >= eff.flow.steps.length, null, 'sd-danger'],
    ]);
  }
  function stepMenu(id, anchor) {
    const i = indexOfId(id), chs = eff.structure.chapters, ci = chapterIndexOfStep(i);
    menu(anchor, [
      ['Duplicate step', () => duplicateStep(id), false, '⌘D'],
      ['Change screen…', () => openScreenPicker({ title: 'Change the screen of step ' + pad(i + 1), action: 'Use this screen', node: stepAt(i).node_key, apply: node => changeScreen(id, node) })],
      '-',
      ['Move up', () => moveStepBy(id, -1), i === 0, '⌥↑'],
      ['Move down', () => moveStepBy(id, 1), i === eff.flow.steps.length - 1, '⌥↓'],
      ...chs.filter((c, k) => k !== ci).map(c => ['Move to “' + c.title + '”', () => moveStep(id, c.id, c.step_ids.length)]),
      ['Start a new chapter here', () => addChapter({ splitAt: id }), chs[ci].step_ids[0] === id],
      '-',
      ['Delete step', () => deleteStep(id), eff.flow.steps.length === 1, '⌫', 'sd-danger'],
    ]);
  }

  // ---- screen picker: every captured screen, shown as the real capture ----
  function openScreenPicker({ title, action, node, apply }) {
    const nodes = Object.keys(D.captures);
    const used = node2 => eff.flow.steps.filter(s => s.node_key === node2).length;
    const panel = make('div', 'sd-picker',
      '<header><div><h2></h2><p>Choose a captured screen. The original capture is used as-is and never changed.</p></div><input class="sd-input" type="search" placeholder="Filter screens…" aria-label="Filter screens"></header>' +
      '<div class="sd-current"></div><div class="sd-grid" role="listbox"></div>');
    panel.querySelector('h2').textContent = title;
    const grid = panel.querySelector('.sd-grid');
    const card = (n, big) => {
      const c = make('button', 'sd-card' + (n === node ? ' is-current' : '') + (big ? ' is-big' : ''));
      c.type = 'button';
      c.setAttribute('role', 'option');
      c.innerHTML = '<div class="sd-thumb sd-pthumb"></div><div class="sd-cardtxt"><b></b><span></span></div>';
      c.querySelector('.sd-thumb').dataset.node = n;
      c.querySelector('b').textContent = D.names[n] || n;
      const u = used(n);
      c.querySelector('span').textContent = (n === node ? 'Current screen · ' : '') + (u ? 'Used by ' + u + ' step' + (u > 1 ? 's' : '') : 'Not used yet') + ' · ' + (D.viewports[n]?.width || '?') + '×' + (D.viewports[n]?.height || '?');
      c.onclick = () => { close(); apply(n); };
      return c;
    };
    const cur0 = make('div', 'sd-currow', '<span class="sd-label">' + esc(action === 'Add step' ? 'Quickest: use the current screen' : 'Current screen') + '</span>');
    cur0.appendChild(card(node, true));
    panel.querySelector('.sd-current').appendChild(cur0);
    nodes.forEach(n => { if (n !== node) grid.appendChild(card(n)); });
    const q = panel.querySelector('input');
    q.oninput = () => { const t = q.value.toLowerCase(); grid.querySelectorAll('.sd-card').forEach(c => { c.hidden = !c.textContent.toLowerCase().includes(t); }); };
    const close = dialog({ node: panel, wide: true, actions: [['Cancel']] });
    panel.querySelectorAll('.sd-thumb').forEach(observeThumb);
    setTimeout(() => panel.querySelector('.sd-card').focus(), 30);
  }

  // ---- dialogs ----
  function dialog({ title, body, node, actions, wide }) {
    const layer = make('div', 'sd-layer');
    const box = make('div', 'sd-dialog' + (wide ? ' is-wide' : ''));
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    if (title) box.appendChild(make('h2', '', esc(title)));
    if (body) box.appendChild(make('div', 'sd-dbody', body));
    if (node) box.appendChild(node);
    const foot = make('footer');
    const close = () => { layer.remove(); document.removeEventListener('keydown', onEsc, true); };
    const onEsc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    actions.forEach(([label, cls, fn]) => {
      const b = make('button', 'sd-btn ' + (cls || ''), esc(label));
      b.type = 'button';
      b.onclick = () => { close(); fn?.(); };
      foot.appendChild(b);
    });
    box.appendChild(foot);
    layer.appendChild(box);
    layer.onpointerdown = e => { if (e.target === layer) close(); };
    document.addEventListener('keydown', onEsc, true);
    document.body.appendChild(layer);
    if (!node) foot.lastChild.focus();
    return close;
  }

  // Screen thumbnails: the real capture, rendered small, loaded lazily one at a time
  const thumbQueue = [], htmlCache = new Map();
  let thumbBusy = false;
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting && !en.target.dataset.loaded) { en.target.dataset.loaded = '1'; thumbQueue.push(en.target); pumpThumbs(); }
  }), { root: null, rootMargin: '200px' });
  const observeThumb = th => io.observe(th);
  async function capHtml(node) {
    if (!htmlCache.has(node)) htmlCache.set(node, decompress(D.captures[node]).then(async raw => {
      // shared assets stored once (factory/platform/pack.js): put back the parts this screen uses
      const parts = new Map(await Promise.all((D.uses?.[node] || []).map(async h => [h, await partHtml(h)])));
      return window.DemoExpand ? window.DemoExpand(raw, h => parts.get(h) || '') : raw;
    }));
    return htmlCache.get(node);
  }
  async function pumpThumbs() {
    if (thumbBusy) return;
    const th = thumbQueue.shift(); if (!th) return;
    if (!th.isConnected) { pumpThumbs(); return; }
    thumbBusy = true;
    try {
      const vp = D.viewports[th.dataset.node] || { width: 1920, height: 945 };
      const f = make('iframe');
      f.setAttribute('sandbox', 'allow-same-origin');   // same as the player: no scripts; in-document #refs resolve
      f.setAttribute('tabindex', '-1');
      f.setAttribute('aria-hidden', 'true');
      f.style.width = vp.width + 'px'; f.style.height = vp.height + 'px';
      f.style.transform = 'scale(' + (th.clientWidth / vp.width) + ')';
      f.srcdoc = await capHtml(th.dataset.node);
      await new Promise(r => { f.onload = r; th.appendChild(f); setTimeout(r, 4000); });
      try { window.DemoUnnest && window.DemoUnnest(f.contentDocument); } catch {}   // factory/capture/nesting.js
      th.classList.add('is-ready');
    } catch {}
    thumbBusy = false;
    window.requestIdleCallback ? requestIdleCallback(pumpThumbs) : setTimeout(pumpThumbs, 30);
  }
  const partCache = new Map();
  const partHtml = h => { if (!partCache.has(h)) partCache.set(h, D.parts?.[h] ? decompress(D.parts[h]) : Promise.resolve('')); return partCache.get(h); };
  async function decompress(b64) {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }

  // ---- centre: canvas bar ----
  let overlaysOn = true;
  function renderCanvasBar() {
    const st = stepAt(cur);
    $('sd-cv-count').textContent = (cur + 1) + ' / ' + eff.flow.steps.length;
    $('sd-cv-title').textContent = st.title || 'Untitled step';
    $('sd-cv-screen').textContent = D.names[st.node_key] || '';
    $('sd-cv-prev').disabled = cur === 0;
    $('sd-cv-next').disabled = cur === eff.flow.steps.length - 1;
  }
  function setPicking(p) {
    picking = p;
    document.body.toggleAttribute('data-picking', !!p);
    $('sd-pickbar-text').textContent = p ? p.label : '';
    cv()?.CANVAS?.setPicking(!!p);
  }

  // ---- right: contextual properties ----
  function renderRight() {
    document.querySelectorAll('.sd-tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    const host = $('sd-props');
    host.replaceChildren();
    if (tab === 'step') stepPanel(host);
    else if (tab === 'element') elementPanel(host);
    else demoPanel(host);
  }
  const section = (host, title, aside) => {
    const s = make('section', 'sd-sec', '<header><h3></h3></header>');
    s.querySelector('h3').textContent = title;
    if (aside) s.querySelector('header').appendChild(aside);
    host.appendChild(s);
    return s;
  };
  const field = (label, control, hint) => {
    const f = make('div', 'sd-field', '<span class="sd-label"></span>');   // not <label>: clicks would jump to the first button
    f.firstChild.textContent = label;
    const target = control.matches('input, select, [contenteditable]') ? control : control.querySelector('[contenteditable]');
    if (target) target.setAttribute('aria-label', label); else control.setAttribute('aria-label', label);
    f.appendChild(control);
    if (hint) f.appendChild(make('span', 'sd-hint', esc(hint)));
    return f;
  };
  const toggle = (label, on, fn, hint, disabled) => {
    const t = make('label', 'sd-toggle' + (disabled ? ' is-disabled' : ''), '<input type="checkbox" role="switch"><span class="sd-switch"></span><span class="sd-tlabel"></span>');
    t.querySelector('input').checked = !!on;
    t.querySelector('input').disabled = !!disabled;
    t.querySelector('input').onchange = e => fn(e.target.checked);
    t.querySelector('.sd-tlabel').textContent = label;
    if (hint) t.appendChild(make('span', 'sd-hint', esc(hint)));
    return t;
  };
  const button = (html, cls, fn, title) => { const b = make('button', /\bsd-icon\b/.test(cls || '') ? cls : 'sd-btn ' + (cls || ''), html); b.type = 'button'; if (title) b.title = title; b.onclick = fn; return b; };

  function stepPanel(host) {
    const st = stepAt(cur), id = st.id, ch = eff.structure.chapters[chapterIndexOfStep(cur)];
    const head = make('div', 'sd-ctx',
      '<div class="sd-ctx-meta"><span>Step ' + (cur + 1) + ' of ' + eff.flow.steps.length + '</span><span class="sd-dot">·</span><span class="sd-ctx-ch"></span></div>');
    head.querySelector('.sd-ctx-ch').textContent = ch?.title || '';
    if (isNew(id)) head.appendChild(make('span', 'sd-pill is-new', 'New step'));
    else if (isEdited(id)) {
      head.appendChild(make('span', 'sd-pill', 'Edited'));
      head.appendChild(button(ICON.revert, 'sd-icon', () => commit(e => { delete e.steps[id]; }), 'Revert this step to the original reference'));
    }
    head.appendChild(button(ICON.copy, 'sd-icon', () => duplicateStep(id), 'Duplicate step (⌘D)'));
    head.appendChild(button(ICON.trash, 'sd-icon', () => deleteStep(id), 'Delete step'));
    host.appendChild(head);
    const issues = issuesOf(st);
    if (issues.length) host.appendChild(make('div', 'sd-issues', ICON.warn + '<div>' + issues.map(esc).join('<br>') + '</div>'));

    // Content
    const content = section(host, 'Content');
    const title = make('input', 'sd-input');
    title.value = st.title || '';
    title.placeholder = 'Short headline, e.g. “Search for sales data”';
    title.oninput = () => setStep(id, 'title', title.value, 'title:' + id);
    content.appendChild(field('Title', title));
    const typeSeg = make('div', 'sd-seg');
    TYPES.forEach(([v, label, tip]) => {
      const b = make('button', st.appearance === v ? 'is-on' : '', (v === 'TOOLTIP' ? ICON.tooltip : v === 'MODAL' ? ICON.modal : ICON.invisible) + '<span>' + label + '</span>');
      b.type = 'button'; b.title = tip;
      b.onclick = () => setStep(id, 'appearance', v);
      typeSeg.appendChild(b);
    });
    content.appendChild(field('Step type', typeSeg, TYPES.find(t => t[0] === st.appearance)?.[2]));
    content.appendChild(field('Narration', narrationEditor(st), st.appearance === 'INVISIBLE' ? 'Not shown on screen for invisible steps; Storyline shows it in its story panel.' : 'What the presenter says on this step. Shown in the card.'));

    // Anchor
    if (st.appearance === 'TOOLTIP') {
      const anc = section(host, 'Tooltip anchor');
      anc.appendChild(make('p', 'sd-hint sd-lead', 'The element the narration card points at. Optional: without one, the card sits at the bottom of the screen.'));
      const pickAnchor = () => setPicking({ label: 'Click the element the tooltip should point at', apply: info => setStep(id, 'selector', selectorFrom(info, st)) });
      if (st.selector) {
        anc.appendChild(targetCard(st.selector, 'anchor', [
          button(ICON.pick + '<span>Change</span>', 'sd-sm', pickAnchor, 'Pick a different element on the screen'),
          button('×', 'sd-icon', () => setStep(id, 'selector', null), 'Remove the anchor'),
        ]));
      } else anc.appendChild(button(ICON.pick + '<span>Pick anchor on the screen</span>', 'sd-dashed', pickAnchor));
    }

    // Interactive elements
    const els = st.beacons || [];
    const addEl = () => setPicking({ label: 'Click the element viewers should click', apply: info => addElement(info, 'beacon') });
    const sec = section(host, 'Interactive elements', els.length ? button(ICON.plus + '<span>Add</span>', 'sd-sm sd-ghost', addEl, 'Add an interactive element') : null);
    sec.appendChild(make('p', 'sd-hint sd-lead', 'Spots on the screen viewers click to continue. A beacon is a pulsing dot; an outline highlights the element.'));
    if (!els.length) sec.appendChild(button(ICON.plus + '<span>Add interactive element</span>', 'sd-dashed', addEl));
    els.forEach((b, i) => sec.appendChild(elementCard(st, b, i)));

    // Settings
    const set = section(host, 'Settings');
    set.appendChild(toggle('Dim around the anchor', st.settings?.backdrop, v => setSetting(id, 'backdrop', v), st.appearance === 'MODAL' ? 'Modals always dim the screen.' : st.appearance === 'INVISIBLE' ? 'Available for tooltip steps.' : 'Spotlights the anchor. Presenters can turn dimming off live (D).', st.appearance !== 'TOOLTIP'));
    set.appendChild(toggle('Hide player navigation', st.settings?.hide_nav, v => setSetting(id, 'hide_nav', v), 'Hides Next/Back in the player. Viewers continue with the card\'s buttons or an interactive element.'));

    // Screen
    const scr = section(host, 'Screen', button(ICON.screen + '<span>Change…</span>', 'sd-sm sd-ghost',
      () => openScreenPicker({ title: 'Change the screen of step ' + pad(cur + 1), action: 'Use this screen', node: st.node_key, apply: node => changeScreen(id, node) }), 'Use a different captured screen for this step'));
    const vp = D.viewports[st.node_key] || {};
    scr.appendChild(make('div', 'sd-kv', '<span>Capture</span><b></b><span>Size</span><b>' + (vp.width || '?') + ' × ' + (vp.height || '?') + '</b><span>Used by</span><b>' +
      eff.flow.steps.filter(s => s.node_key === st.node_key).length + ' step(s)</b>'));
    scr.querySelector('.sd-kv b').textContent = D.names[st.node_key] || st.node_key;
  }

  function targetCard(selector, key, actions) {
    const w = cv()?.CANVAS;
    const info = selector?.nv_id && w ? w.describe(selector.nv_id) : null;
    const card = make('div', 'sd-target' + (info ? '' : ' is-missing'));
    card.innerHTML = '<span class="sd-target-ico">' + ICON.target + '</span><div class="sd-target-txt"><b></b><span></span></div><div class="sd-target-act"></div>';
    card.querySelector('.sd-target-txt b').textContent = info ? '<' + info.tag + '>' + (info.label ? '  ' + info.label : '') : 'Element not found on this screen';
    card.querySelector('.sd-target-txt span').textContent = info ? info.rect.width + '×' + info.rect.height + (info.inShadow ? ' · inside a component' : '') + ' · hover to see it' : 'Uses its saved position. Pick it again to fix.';
    const act = card.querySelector('.sd-target-act');
    if (info) act.appendChild(button(ICON.locate, 'sd-icon', () => w.flash(selector.nv_id), 'Show on screen'));
    actions.forEach(a => act.appendChild(a));
    card.onmouseenter = () => w?.setHot(key);
    card.onmouseleave = () => w?.setHot(null);
    return card;
  }
  function elementCard(st, b, i) {
    const id = st.id;
    const update = fn => setStep(id, 'beacons', (() => { const list = DemoEdits.clone(st.beacons); fn(list); return list; })());
    const card = make('div', 'sd-el');
    card.onmouseenter = () => cv()?.CANVAS?.setHot('el' + i);
    card.onmouseleave = () => cv()?.CANVAS?.setHot(null);
    const top = make('div', 'sd-el-top', '<span class="sd-el-n" title="Shown as ' + (i + 1) + ' on the canvas">' + (i + 1) + '</span>');
    const kind = make('select', 'sd-select');
    kind.setAttribute('aria-label', 'Element style');
    kind.title = 'How the element is shown to viewers';
    KINDS.forEach(([v, l]) => kind.add(new Option(l, v, false, kindOf(b) === v)));
    kind.onchange = () => update(list => Object.assign(list[i], kindProps(kind.value)));
    top.appendChild(kind);
    top.appendChild(button(ICON.trash, 'sd-icon', () => update(list => list.splice(i, 1)), 'Remove this element'));
    card.appendChild(top);
    card.appendChild(targetCard(b.selector, 'el' + i, [
      button(ICON.pick, 'sd-icon', () => setPicking({ label: 'Click the new target for element ' + (i + 1), apply: info => update(list => { list[i].selector = selectorFrom(info, st); }) }), 'Pick a different target'),
    ]));
    // Beacon position: where the dot sits on its target, so it does not hide important content
    if (kindOf(b) !== 'outline') {
      const posRow = make('div', 'sd-el-action', '<span class="sd-label" title="Where the pulsing dot sits on the element">Beacon position</span>');
      const g = make('div', 'sd-posgrid');
      g.setAttribute('role', 'radiogroup');
      g.setAttribute('aria-label', 'Beacon position');
      const curPos = POSITIONS.some(p => p[0] === b.beacon_position) ? b.beacon_position : 'center';
      POSITIONS.forEach(([v, label]) => {
        const btn = make('button', 'sd-pos sd-pos-' + v + (v === curPos ? ' is-on' : ''), '<i></i>');
        btn.type = 'button'; btn.title = label;
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', String(v === curPos));
        btn.setAttribute('aria-label', label);
        btn.onclick = () => update(list => { if (v === 'center') delete list[i].beacon_position; else list[i].beacon_position = v; });
        g.appendChild(btn);
      });
      const wrap = make('div', 'sd-posrow');
      wrap.appendChild(g);
      wrap.appendChild(make('span', 'sd-poslabel', esc(POSITIONS.find(p => p[0] === curPos)[1])));
      posRow.appendChild(wrap);
      card.appendChild(posRow);
    }
    const a = b.actions?.[0] || { type: 'next' };
    const action = make('select', 'sd-select');
    action.setAttribute('aria-label', 'When clicked');
    [['next', 'Go to next step'], ['previous', 'Go to previous step'], ['go-to-step', 'Go to a specific step…'], ['finish', 'Finish the demo']].forEach(([v, l]) => action.add(new Option(l, v, false, a.type === v)));
    const row = make('div', 'sd-el-action', '<span class="sd-label">When clicked</span>');
    row.appendChild(action);
    if (a.type === 'go-to-step') {
      const target = make('select', 'sd-select');
      target.setAttribute('aria-label', 'Target step');
      const missing = !eff.flow.steps.some(s => s.id === a.target_step_id);
      if (missing) target.add(new Option('⚠ Step no longer exists — choose another', '', true, true));
      eff.flow.steps.forEach((s, k) => target.add(new Option(pad(k + 1) + '  ' + (s.title || 'Untitled'), s.id, false, s.id === a.target_step_id)));
      target.onchange = () => update(list => { list[i].actions = [{ type: 'go-to-step', target_step_id: target.value }]; });
      row.appendChild(target);
    }
    action.onchange = () => update(list => {
      list[i].actions = [action.value === 'go-to-step' ? { type: 'go-to-step', target_step_id: eff.flow.steps[Math.min(cur + 1, eff.flow.steps.length - 1)].id } : { type: action.value }];
    });
    card.appendChild(row);
    return card;
  }
  // New targets keep the stable capture id plus a bounding-box fallback in capture pixels
  const selectorFrom = (info, st) => {
    const vp = D.viewports[st.node_key] || {};
    return { nv_id: info.nv_id, css_selector: null, dimensions: { ...info.rect, screenshot_width: vp.width, screenshot_height: vp.height } };
  };
  function addElement(info, k) {
    const st = stepAt(cur);
    const list = DemoEdits.clone(st.beacons || []);
    list.push({ id: DemoEdits.uid('el'), selector: selectorFrom(info, st), actions: [{ type: 'next' }], ...kindProps(k) });
    setStep(st.id, 'beacons', list);
    tab = 'step';
    renderRight();
  }

  function elementPanel(host) {
    if (!picked) {
      host.appendChild(make('div', 'sd-blank', ICON.pick + '<h4>Select an element</h4><p>Click anything on the screen to inspect it. Links and actions never run while editing.</p>'));
      return;
    }
    const st = stepAt(cur);
    const head = make('div', 'sd-elhead', '<span class="sd-tagchip"></span><div><b></b><span></span></div>');
    head.querySelector('.sd-tagchip').textContent = '<' + picked.tag + '>';
    head.querySelector('div b').textContent = picked.label || 'No text';
    head.querySelector(':scope > div > span').textContent = [...picked.trail, picked.tag].join(' › ');
    host.appendChild(head);
    const use = section(host, 'Use in this step');
    const g = make('div', 'sd-actions');
    if (st.appearance === 'TOOLTIP') g.appendChild(button(ICON.tooltip + '<span>Set as tooltip anchor</span>', '', () => { setStep(st.id, 'selector', selectorFrom(picked, st)); tab = 'step'; renderRight(); }));
    g.appendChild(button(ICON.target + '<span>Add beacon</span>', '', () => addElement(picked, 'beacon')));
    g.appendChild(button(svg('<rect x="2.5" y="4" width="11" height="8" rx="1.5" stroke-dasharray="2 1.6"/>') + '<span>Add outline</span>', '', () => addElement(picked, 'outline')));
    use.appendChild(g);
    const info = section(host, 'Element');
    info.appendChild(make('div', 'sd-kv', '<span>Capture id</span><b>' + esc(picked.nv_id) + '</b><span>Size</span><b>' + picked.rect.width + ' × ' + picked.rect.height + '</b><span>Position</span><b>' + picked.rect.left + ', ' + picked.rect.top + '</b>' + (picked.inShadow ? '<span>Scope</span><b>Shadow DOM</b>' : '')));
    const later = section(host, 'Content');
    later.appendChild(make('p', 'sd-later', 'Editing text, values and images of captured elements arrives in the next iteration. The original capture is kept unchanged; edits will be stored per demo.'));
  }

  function demoPanel(host) {
    const steps = eff.flow.steps;
    const about = section(host, 'Demo');
    about.appendChild(make('div', 'sd-kv',
      '<span>Title</span><b>' + esc(D.title) + '</b><span>Type</span><b>' + esc(D.kind) + '</b><span>Steps</span><b>' + steps.length + '</b>' +
      '<span>Screens</span><b>' + new Set(steps.map(s => s.node_key)).size + ' of ' + Object.keys(D.captures).length + ' captured</b><span>Chapters</span><b>' + eff.structure.chapters.length + '</b><span>Identity</span><b class="sd-mono">' + esc(D.flow.id) + '</b>'));
    const look = section(host, 'Default appearance');
    const a = appearance();
    const form = make('div', 'sd-appearance');
    AppearanceForm.render(form, { themes: Object.keys(D.themes), theme: a.theme, accent: a.accent, tooltip: a.tooltip }, {
      theme: t => setAppearance({ theme: t }), accent: c => setAppearance({ accent: c }), tooltip: v => setAppearance({ tooltip: v }),
    });
    look.appendChild(form);
    const acts = make('div', 'sd-rowbtns');
    acts.append(button('Export…', 'sd-sm', exportAppearance, 'Save this appearance as a file to reuse in other demos'),
      button('Import…', 'sd-sm', importAppearance, 'Apply an appearance file. Content and story stay unchanged'),
      button('Reset', 'sd-sm sd-ghost', () => commit(e => { e.appearance = null; }), 'Back to the default appearance'));
    acts.lastChild.disabled = !edits.appearance;
    look.appendChild(acts);
    look.appendChild(make('p', 'sd-hint', 'How the demo opens. Appearance files hold only theme, accent and tooltip style, so one look can be reused across demos. Presenters can still change appearance live from the player\'s ⋯ → Appearance; that does not change these defaults.'));
    const del = section(host, 'Save & build');
    del.appendChild(make('div', 'sd-kv', '<span>Edits file</span><b></b><span>Saved</span><b>' + (edits.saved_at ? 'Revision ' + edits.revision + (dirty ? ' · unsaved changes' : '') : 'Not yet') +
      '</b><span>demo.html</span><b>' + (meta.built != null ? 'Built from revision ' + meta.built + (meta.built !== (edits.revision || 0) ? ' · out of date' : ' · up to date') : 'Not built from the Studio yet') + '</b>'));
    del.querySelector('.sd-kv b').textContent = fileSaved() ? meta.file : meta.file ? meta.file + ' (older revision)' : FS ? 'Not chosen yet' : 'Export only in this browser';
    del.querySelector('.sd-kv b').title = 'edits/' + D.editsFile;
    const dacts = make('div', 'sd-rowbtns');
    if (FS) dacts.appendChild(button('Save to edits file…', 'sd-sm', () => save({ pick: true }), 'Choose ' + D.dir + '/edits/' + D.editsFile));
    dacts.appendChild(button('Build demo.html', 'sd-sm', buildDemoFile, 'One offline file with the saved edits; no editor code'));
    del.appendChild(dacts);
    const how = make('p', 'sd-hint');
    how.innerHTML = 'Save writes <b></b>; this Studio and the command line both start from it. Rebuild from the command line: <code class="sd-mono"></code>';
    how.querySelector('b').textContent = D.dir + '/edits/' + D.editsFile;
    how.querySelector('code').textContent = 'node factory/demos/build-demo.js --input ' + D.dir;
    del.appendChild(how);
    const ch = section(host, 'Changes');
    const removed = BASE.flow.steps.filter(s => !steps.some(x => x.id === s.id)).length;
    ch.appendChild(make('div', 'sd-kv', '<span>Steps edited</span><b>' + Object.keys(edits.steps).length + '</b><span>Steps added</span><b>' + Object.keys(edits.added || {}).length +
      '</b><span>Steps removed</span><b>' + removed + '</b><span>Story order</span><b>' + (edits.structure ? 'Edited' : 'Original') + '</b><span>Revision</span><b>' + (edits.revision || 0) + (dirty ? ' (unsaved)' : '') + '</b>'));
    ch.appendChild(make('p', 'sd-hint', 'The original capture and reference stay unchanged. Edits are stored separately for this demo only.'));
  }
  function setAppearance(patch, key) {
    commit(e => {
      const next = { ...appearance(), ...patch };
      const def = { theme: D.defaultTheme, accent: null, tooltip: 'dark' };
      const diff = Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== def[k]));
      e.appearance = Object.keys(diff).length ? diff : null;
    }, key);
  }

  // Narration: small rich text editor that round-trips to the TipTap document used by the player
  function narrationEditor(st) {
    const wrap = make('div', 'sd-rich');
    const bar = make('div', 'sd-richbar');
    const ed = make('div', 'sd-richtext');
    ed.contentEditable = 'true';
    ed.setAttribute('role', 'textbox');
    ed.setAttribute('aria-multiline', 'true');
    ed.innerHTML = docToHtml(narrationDoc(st));
    const cmd = (c, label, html) => { const b = make('button', '', html); b.type = 'button'; b.title = label; b.onmousedown = e => { e.preventDefault(); document.execCommand(c); push(); }; bar.appendChild(b); };
    cmd('bold', 'Bold (⌘B)', '<b>B</b>');
    cmd('italic', 'Italic (⌘I)', '<i>I</i>');
    cmd('insertUnorderedList', 'Bulleted list', svg('<path d="M6 4.5h7.5M6 8h7.5M6 11.5h7.5"/><circle cx="3" cy="4.5" r=".8" fill="currentColor"/><circle cx="3" cy="8" r=".8" fill="currentColor"/><circle cx="3" cy="11.5" r=".8" fill="currentColor"/>'));
    const push = () => setStep(st.id, 'narration', htmlToDoc(ed), 'narration:' + st.id);
    ed.oninput = push;
    ed.onpaste = e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); };
    wrap.append(bar, ed);
    return wrap;
  }
  function docToHtml(doc) {
    const node = n => {
      const inner = () => (n.content || []).map(node).join('');
      switch (n.type) {
        case 'doc': return inner();
        case 'paragraph': return '<p>' + (inner() || '<br>') + '</p>';
        case 'hardBreak': return '<br>';
        case 'bulletList': return '<ul>' + inner() + '</ul>';
        case 'orderedList': return '<ol>' + inner() + '</ol>';
        case 'listItem': return '<li>' + (n.content || []).map(c => c.type === 'paragraph' ? (c.content || []).map(node).join('') : node(c)).join('') + '</li>';
        case 'text': {
          let t = esc(n.text || '');
          for (const m of n.marks || []) {
            if (m.type === 'bold') t = '<strong>' + t + '</strong>';
            if (m.type === 'italic') t = '<em>' + t + '</em>';
            if (m.type === 'link') t = '<a data-href="' + esc(m.attrs?.href || '') + '">' + t + '</a>';
          }
          return t;
        }
        default: return inner();
      }
    };
    return node(doc) || '<p><br></p>';
  }
  function htmlToDoc(root) {
    const inline = (el, marks) => {
      const out = [];
      el.childNodes.forEach(n => {
        if (n.nodeType === 3) { if (n.data) out.push(marks.length ? { type: 'text', text: n.data, marks } : { type: 'text', text: n.data }); return; }
        if (n.nodeType !== 1) return;
        const t = n.tagName;
        if (t === 'BR') { out.push({ type: 'hardBreak' }); return; }
        const m = t === 'B' || t === 'STRONG' ? [{ type: 'bold' }] : t === 'I' || t === 'EM' ? [{ type: 'italic' }] : t === 'A' && n.dataset.href ? [{ type: 'link', attrs: { href: n.dataset.href } }] : [];
        out.push(...inline(n, [...marks, ...m]));
      });
      // drop a trailing break that contenteditable adds to empty lines
      if (out.length && out[out.length - 1].type === 'hardBreak') out.pop();
      return out;
    };
    const para = el => { const c = inline(el, []); return c.length ? { type: 'paragraph', content: c } : { type: 'paragraph' }; };
    const blocks = [];
    let loose = null;
    root.childNodes.forEach(n => {
      const t = n.nodeType === 1 ? n.tagName : '';
      if (t === 'P' || t === 'DIV') { loose = null; blocks.push(para(n)); }
      else if (t === 'UL' || t === 'OL') {
        loose = null;
        blocks.push({ type: t === 'UL' ? 'bulletList' : 'orderedList', content: [...n.children].filter(li => li.tagName === 'LI').map(li => ({ type: 'listItem', content: [para(li)] })) });
      } else {
        if (!loose) { loose = make('p'); blocks.push(loose); }
        loose.appendChild(n.cloneNode(true));
      }
    });
    const content = blocks.map(b => (b instanceof Node ? para(b) : b)).filter((b, i, all) => !(b.type === 'paragraph' && !b.content && i === all.length - 1 && all.length > 1));
    return { type: 'doc', content };
  }

  // ---- small UI helpers ----
  function menu(anchor, items) {
    closeMenu();
    const m = make('div', 'sd-menu');
    m.setAttribute('role', 'menu');
    items.forEach(it => {
      if (it === '-') { m.appendChild(make('div', 'sd-msep')); return; }
      const [label, fn, disabled, hint, cls] = it;
      const b = make('button', cls || '', '<span>' + esc(label) + '</span>' + (hint ? '<kbd>' + esc(hint) + '</kbd>' : ''));
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.disabled = !!disabled;
      b.onclick = () => { closeMenu(); fn(); };
      m.appendChild(b);
    });
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    m.style.top = Math.max(8, Math.min(r.bottom + 6, innerHeight - m.offsetHeight - 8)) + 'px';
    m.style.left = Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)) + 'px';
    m.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    m.onkeydown = e => {
      const bs = [...m.querySelectorAll('button:not(:disabled)')], k = bs.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); bs[(k + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length]?.focus(); }
      if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); anchor.focus?.(); }
    };
    setTimeout(() => document.addEventListener('pointerdown', closeOnOutside, true));
  }
  function closeOnOutside(e) { if (!e.target.closest('.sd-menu')) closeMenu(); }
  function closeMenu() { document.querySelector('.sd-menu')?.remove(); document.removeEventListener('pointerdown', closeOnOutside, true); }
  let toastTimer;
  function toast(msg, kind) {
    const t = $('sd-toast');
    t.textContent = msg;
    t.className = 'sd-toast is-on' + (kind === 'error' ? ' is-error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = 'sd-toast'; }, 4200);
  }
  function banner(msg, action, fn) {
    const b = $('sd-banner');
    b.replaceChildren(make('span', '', esc(msg)));
    const a = make('button', 'sd-link', esc(action));
    a.onclick = () => { fn(); b.hidden = true; };
    const x = make('button', 'sd-icon', '×');
    x.setAttribute('aria-label', 'Dismiss');
    x.onclick = () => { b.hidden = true; };
    b.append(a, x);
    b.hidden = false;
  }

  // ---- keyboard ----
  const typing = t => !!(t && (t.isContentEditable || t.closest?.('input, textarea, select')));
  function onKey(e, fromCanvas) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? history(redo, undo) : history(undo, redo); return; }
    if (mod && k === 'y') { e.preventDefault(); history(redo, undo); return; }
    if (mod && k === 's') { e.preventDefault(); if (dirty || !fileSaved()) save(); else toast('Already saved · revision ' + edits.revision + '.'); return; }
    if (mode !== 'edit') return;
    if (mod && k === 'd' && !fromCanvas && !typing(e.target)) { e.preventDefault(); duplicateStep(curId); return; }
    if (mod || (e.altKey && !k.startsWith('Arrow'))) return;
    if (k === 'Escape') { if (picking) setPicking(null); else if (picked) { picked = null; cv()?.CANVAS.select(null); tab = 'step'; renderRight(); } return; }
    if (fromCanvas) return;                        // arrows inside the canvas are handled by the player
    if (typing(e.target) || document.querySelector('.sd-layer, .sd-menu')) return;
    if (mod && k === 'd') { e.preventDefault(); duplicateStep(curId); return; }
    if (e.altKey && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); moveStepBy(curId, k === 'ArrowDown' ? 1 : -1); return; }
    if ((k === 'Delete' || k === 'Backspace') && e.target.closest?.('.sd-tree')) { e.preventDefault(); deleteStep(curId); return; }
    if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'j') { e.preventDefault(); go(cur + 1); }
    else if (k === 'ArrowUp' || k === 'ArrowLeft' || k === 'k') { e.preventDefault(); go(cur - 1); }
    else if (k === 'p') setMode('preview');
  }
  document.addEventListener('keydown', e => onKey(e, false));
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  // ---- wiring ----
  $('sd-title').textContent = D.title;
  $('sd-kind').textContent = D.kind;
  document.querySelectorAll('.sd-mode button').forEach(b => { b.onclick = () => setMode(b.dataset.mode); });
  $('sd-undo').onclick = () => history(undo, redo);
  $('sd-redo').onclick = () => history(redo, undo);
  $('sd-save').onclick = () => save();
  $('sd-build').onclick = buildDemoFile;
  $('sd-more').onclick = e => menu(e.currentTarget, [
    ['Save to edits file…', () => save({ pick: true }), !FS, '⌘S'],
    ['Build demo.html', buildDemoFile],
    '-',
    ['Export edits (.json)', exportEdits],
    ['Import edits…', () => $('sd-file').click()],
    ['Export appearance…', exportAppearance],
    ['Import appearance…', importAppearance],
    '-',
    ['Revert all changes', () => dialog({ title: 'Revert all changes?', body: '<p>Every edit to this demo returns to the original reference: steps, chapters, order and appearance. You can undo this.</p>', actions: [['Cancel'], ['Revert all', 'sd-danger', () => commit(resetAll)]] }), !hasChanges()],
  ]);
  $('sd-file').onchange = e => { const f = e.target.files[0]; if (f) importEdits(f); e.target.value = ''; };
  document.querySelectorAll('.sd-tabs button').forEach(b => { b.onclick = () => { tab = b.dataset.tab; renderRight(); }; });
  $('sd-cv-prev').onclick = () => go(cur - 1);
  $('sd-cv-next').onclick = () => go(cur + 1);
  $('sd-cv-overlays').onclick = () => {
    overlaysOn = !overlaysOn;
    cv()?.CANVAS?.setOverlays(overlaysOn);
    $('sd-cv-overlays').innerHTML = overlaysOn ? ICON.eye : ICON.eyeOff;
    $('sd-cv-overlays').setAttribute('aria-pressed', String(!overlaysOn));
  };
  $('sd-cv-overlays').innerHTML = ICON.eye;
  $('sd-screens').innerHTML = ICON.screens;
  $('sd-screens').onclick = () => { showScreens = !showScreens; $('sd-screens').setAttribute('aria-pressed', String(showScreens)); renderLeft(); };
  $('sd-pickbar-cancel').onclick = () => setPicking(null);
  $('sd-collapse-left').onclick = () => document.body.classList.toggle('left-collapsed');
  $('sd-collapse-right').onclick = () => document.body.classList.toggle('right-collapsed');

  loadDraft();
  eff = DemoEdits.apply(BASE.flow, BASE.chapters, edits);
  curId = eff.flow.steps[0].id;
  $('sd-add-step').onclick = () => openScreenPicker({ title: 'Add a step after step ' + pad(cur + 1), action: 'Add step', node: stepAt(cur).node_key, apply: node => addStep(node) });
  $('sd-add-chapter').onclick = () => addChapter();
  document.body.dataset.mode = 'edit';
  renderTop(); renderLeft(); renderRight(); renderCanvasBar();
  $('sd-edit').srcdoc = playerDoc('edit');
  syncLinkedFiles();
})();
