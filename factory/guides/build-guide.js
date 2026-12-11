#!/usr/bin/env node
'use strict';
/**
 * Product Experience Builder — Guide Reference builder (G2, deterministic)
 *
 * Builds one offline guide.html with the shared player, the Coach Guide Template and the guide runtime.
 * The guide's screens are read from its recording (never copied; factory/guides/guide.js slices them):
 *   - source screens (private maps only) give the pinned evidence the story and guide were written for;
 *     a changed recording or private map stops the build (dependency protection; --update-source accepts it);
 *   - learner screens (every map, i.e. also the guide's sample values in content-map.json) are what guide.html shows
 *     and what targets, regions and content consistency are measured on.
 * The faithful layer (story.json) is validated by the unchanged reference generator; the learner layer (guide.json)
 * by factory/guides/guide.js validate (coverage, inferred actions, groups, content choices, targets, learner text).
 * A content-map change needs no re-extraction and no re-authoring: the consistency checks run again.
 *
 *   node factory/guides/build-guide.js --guide references/guides/<id> [--check] [--update-source]
 *     --check          validate only (nothing written)
 *     --update-source  accept a changed recording or private map: re-pin the evidence (story and guide must match it)
 *
 * prepare(dir, { check, updateSource }) is also used by the composed guide build (factory/guides/build-composed.js):
 * it validates one Guide Reference and returns its learner data, flow and screens without writing anything when check.
 *
 * Guide Reference folder (references/guides/<id>/): guide.html (directly playable) and _internal/: source.json,
 * story.json, guide.json, knowledge.json, product-docs.md, the content maps, evidence/ (pinned), authoring/ (brief),
 * report.md, flow.json and chapters.json (generated).
 */
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const PACK = require('../platform/pack.js'), REACH = require('../capture/reach.js'), B = { ...require('../runtime/player/core.js'), ...require('../runtime/inputs.js') }, { assembleDemo } = require('../runtime/player/assemble.js');
const PATHS = require('../platform/paths.js'), G = require('./guide.js'), C = require('../evidence/lookup.js'), M = require('../platform/metrics.js'), MEMO = require('../platform/memo.js');

// W1 E3 trusted validation stamp: everything prepare() reads (the guide's own files except its build outputs, the pinned
// evidence, its recorded source (recording.json, screen store) and the shared business world and product concepts it uses) plus the engine fingerprint (every
// Factory code file). An unchanged reference is not validated again; any change to an input or to the code re-validates.
const OUTPUTS = new Set(['report.md', 'flow.json', 'chapters.json', 'library.json']);
function validationKey(ctx) {
  const files = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isFile()).map(e => e.name).sort() : [];
  const src = { ...ctx.src }; delete src.validated;   // the stamp written after a build is not an input
  return MEMO.key('guide-validation', src,
    files(ctx.I).filter(f => !OUTPUTS.has(f) && f !== 'source.json').map(f => [f, MEMO.fileHash(path.join(ctx.I, f))]),
    files(path.join(ctx.I, 'evidence')).map(f => [f, MEMO.fileHash(path.join(ctx.I, 'evidence', f))]),
    MEMO.fileHash(path.join(ctx.storeDir, 'screens.json')),   // F1: the reference's own screens (recording.json is in _internal)
    G.sharedInputs(ctx).map(f => [PATHS.label(f), fs.existsSync(f) ? MEMO.fileHash(f) : null]),   // label: independent of the workspace location;   // business world, product concepts
    ctx.overlay ? ctx.overlay.key : null);   // C3: a guide context's overlay (map, derived story and learner layer)
}

const die = m => { const e = new Error(m); e.plain = true; throw e; };
const rel = p => path.relative(process.cwd(), p);
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { die('cannot read ' + rel(f) + ': ' + e.message); } };
const run = (script, a) => { try { return execFileSync(process.execPath, [path.join(__dirname, '..', script), ...a], { stdio: ['ignore', 'pipe', 'pipe'] }).toString(); } catch (e) { throw new Error(((e.stdout || '') + (e.stderr || '')).toString().trim()); } };

// Validate one Guide Reference (steps 1–4). Returns its learner data (GD), flow, chapters and screens; prints its notices
// unless quiet. Writes only when !check (pinned evidence after --update-source).
async function prepare(dir, args = {}, log = console.log) {
  const ctx = G.loadSource(dir, { updateSource: args['update-source'], write: !args.check }), I = ctx.I;
  // C3 (factory/guides/context.js): a guide context adds one map after the reference's own maps (learner screens only:
  // the source screens and the pinned evidence are unchanged) and supplies a derived story and learner layer, validated
  // here exactly like the reference's own. Read-only: only a composed guide passes it, always with check.
  const ov = args.overlay || null;
  if (ov) { if (!args.check) die('a context overlay is validated read-only (check)'); ctx.maps = [...ctx.maps, { file: 'context (guide context overlay)', private: false, map: ov.map }]; ctx.overlay = ov; }
  const readStory = () => ov ? ov.story : read(path.join(I, 'story.json')), readGuide = () => ov ? ov.guide : read(path.join(I, 'guide.json'));
  if (ctx.notice) log(ctx.notice);
  for (const f of ['story.json', 'guide.json', 'knowledge.json']) if (!fs.existsSync(path.join(I, f))) die('missing _internal/' + f + ' (author it from the brief: factory.js guide brief ' + path.basename(dir) + ', factory/standards/guides/GUIDING.md)');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-'));
  process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));   // also when the build stops with an error
  try {

  // 0. Trusted stamp: the same inputs and engine already passed this validation
  const vkey = args['update-source'] ? null : validationKey(ctx), hit = vkey && MEMO.get('guide-validation', vkey);
  if (hit) {
    const fin = M.time('learner screens', () => G.screens(ctx, path.join(tmp, 'final'), 'final'));
    if (fin.problems.length) log('Content map problems:\n- ' + fin.problems.join('\n- '));
    fs.writeFileSync(PATHS.internal(fin.dir, 'flow.json'), JSON.stringify(hit.flow, null, 1));
    fs.writeFileSync(path.join(fin.dir, 'chapters.json'), JSON.stringify(hit.chapters, null, 2));
    log(hit.log + '\nValidation reused: the inputs and the engine are unchanged since it passed on ' + hit.at + ' (W1 trusted stamp).');
    const story = readStory(), guide = readGuide();
    return { ctx, I, tmp, out: fin.dir, finDir: fin.dir, hits: hit.hits || fin.hits, story, guide, flow: hit.flow, v: hit.v, GD: hit.GD, reportText: hit.reportText, inp: B.loadInputs(fin.dir), reused: true };
  }

  // 1. Source screens and their pinned evidence
  const src = M.time('source screens', () => G.screens(ctx, path.join(tmp, 'src'), 'source'));
  const E = M.time('evidence', () => G.evidence(ctx, tmp, src.dir)), evidence = E.ev;
  if (E.fresh || ctx.src.evidence_fingerprint !== evidence.evidence_fingerprint) {
    if (!args['update-source']) die('the guide\'s source changed (recording screens or private map): evidence ' + evidence.evidence_fingerprint + ' ≠ ' + (ctx.src.evidence_fingerprint || 'none') + '. Nothing was built. Review the change, then rebuild with --update-source and update the story and guide to the new evidence.');
    if (!args.check) G.pinEvidence(ctx, E);
    log('Source updated: new evidence ' + evidence.evidence_fingerprint + ' (the story and guide must be written for it).');
  }

  // 2. Learner screens (all maps)
  const fin = M.time('learner screens', () => G.screens(ctx, path.join(tmp, 'final'), 'final'));
  if (fin.problems.length) log('Content map problems:\n- ' + fin.problems.join('\n- '));

  // 3. Faithful layer: the unchanged reference generator validates story.json and builds the flow on the learner screens
  const intel = path.join(tmp, 'intel'), out = path.join(tmp, 'out');
  fs.mkdirSync(intel);
  for (const f of ['evidence.json', 'evidence.md']) if (fs.existsSync(path.join(E.probe, f))) fs.copyFileSync(path.join(E.probe, f), path.join(intel, f));
  fs.copyFileSync(path.join(I, 'knowledge.json'), path.join(intel, 'knowledge.json'));
  if (ov) fs.writeFileSync(path.join(intel, 'story.json'), JSON.stringify(ov.story, null, 1)); else fs.copyFileSync(path.join(I, 'story.json'), path.join(intel, 'story.json'));
  try { M.time('reference generator', () => run('evidence/generate.js', ['--input', fin.dir, '--intel', intel, '--output', out, '--no-build', '--guide'])); }
  catch (e) { die('story.json rejected by the reference generator:\n' + e.message); }
  const story = readStory(), guide = readGuide(), flow = read(PATHS.internal(out, 'flow.json'));

  // 4. Learner layer: evidence-backed validation (factory/guides/guide.js)
  const sig = await M.time('signals', () => G.signals(ctx, evidence, src.dir));
  const v = await M.time('validate', () => G.validate(ctx, { ev: evidence, sig, story, guide, flow, finalDir: fin.dir }));
  const reportText = G.report(ctx, evidence, sig, v, story);
  if (v.errs.length) { fs.writeFileSync(path.join(tmp, 'report.md'), reportText); die('guide.json:\n- ' + v.errs.join('\n- ') + (v.warns.length ? '\nWarnings:\n- ' + v.warns.join('\n- ') : '')); }

  const T0 = guide.task, groups = guide.groups || [];
  const GD = {
    task: { product: T0.product || '', goal: T0.goal || '', minutes: T0.minutes || 0, prerequisites: T0.prerequisites || [], outcome: T0.outcome || '', achieved: T0.achieved || [], next: T0.next || [] },
    appearance: guide.appearance || {},
    groups: groups.map(g => ({ title: g.title, learn: g.learn || '' })),
    steps: v.learner.map(x => ({ i: x.i, kind: x.role, group: v.groupOf.has(x.s.id) ? v.groupOf.get(x.s.id) : null, learn: x.g.learn || '', click: x.click, anchor: C.bare(x.s.explain), focus: x.focus, ui: x.ui })),
  };
  const nAct = v.learner.filter(x => x.role === 'action').length, nRev = v.learner.filter(x => x.role === 'review').length;
  const summary = ('Guide: ' + v.info.length + ' faithful steps → ' + v.learner.length + ' learner steps (' + nAct + ' actions, ' + nRev + ' reviews), ' + groups.length + ' group(s), ' + (v.info.length - v.learner.length) + ' transition(s) skipped; ' + story.chapters.length + ' chapters' +
    '\nCoverage: ' + v.coverage.length + ' recorded interactions covered, ' + v.inferred.length + ' inferred action(s), ' + v.choices.length + ' content choice(s) consistent, ' + v.learnWords + ' words of learning content' +
    (Object.keys(fin.hits).length ? '\nContent maps: ' + Object.entries(fin.hits).map(([k, n]) => k + ' ×' + n).join(', ') : '') + (v.warns.length ? '\nWarnings:\n- ' + v.warns.join('\n- ') : ''));
  log(summary);
  if (vkey) MEMO.put('guide-validation', vkey, { at: new Date().toISOString().slice(0, 16).replace('T', ' '), log: summary, flow, hits: fin.hits, chapters: read(path.join(out, 'chapters.json')), GD, reportText,
    v: { warns: v.warns, learner: v.learner.filter(x => x.role === 'intro').map(x => ({ role: x.role, s: { narration: x.s.narration } })) } });
  return { ctx, I, tmp, out, finDir: fin.dir, hits: fin.hits, story, guide, flow, v, GD, reportText, inp: B.loadInputs(out) };
  } catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); throw e; }
}

async function main(args) {
  if (!args.guide) die('usage: build-guide.js --guide references/guides/<id> [--check] [--update-source]');
  const dir = path.resolve(args.guide);
  // F1: --context <composed guide folder>: validate this reference under that guide's context (read-only); the composed
  // build runs these in parallel to warm the trusted stamps its own sequential pass then reuses
  // GLC: the output's task edits for this reference are part of that overlay (guides/outputs.js)
  if (args.context) { const CX = require('./context.js'), OUT = require('./outputs.js'), od = path.resolve(args.context), c = CX.load(od);
    args.check = true; args.overlay = OUT.overlay(od, PATHS.store(dir), c); if (!args.overlay) die('no context.json and no task edits for this reference in ' + args.context); }
  const { ctx, I, tmp, out, story, guide, GD, reportText, inp } = await prepare(dir, args);
  if (args.check) { console.log('Check passed (nothing written).'); return; }

  // 5. guide.html: shared player + Coach (guide family only) + guide data and runtime; screens of this guide only
  fs.copyFileSync(PATHS.internal(out, 'flow.json'), path.join(I, 'flow.json'));
  fs.copyFileSync(path.join(out, 'chapters.json'), path.join(I, 'chapters.json'));
  fs.writeFileSync(path.join(I, 'report.md'), reportText);
  const tw = Date.now();
  const packed = PACK.pack(require('../content/clean.js').deliverable(Object.fromEntries(Object.entries(inp.captureData).filter(([k]) => ctx.nodes.includes(k)))));
  const extraJs = '// ---- interactive guide (learner layer; internal notes and sources are not included) ----\nconst GUIDE = ' + JSON.stringify(GD).replace(/</g, '\\u003c') + ';\n' +
    '// visibility and reveal model shared with the player and the evidence extractor (factory/capture/reach.js)\nconst GUIDE_REACH = (' + REACH.reachKit.toString() + ')();\n' + fs.readFileSync(path.join(__dirname, '..', 'runtime', 'player', 'guide-runtime.js'), 'utf8');
  const parts = { css: B.CSS, controlsCss: '', playerJs: B.PLAYER_JS, controlsJs: '', stage: B.STAGE_HTML, extraJs };
  const built = assembleDemo(parts, { title: story.title, flow: inp.flow, chapters: inp.chapters, captures: packed.captures, parts: packed.parts, uses: packed.uses, viewports: inp.captureViewports,
    themes: B.loadThemes('guide'), defaultTheme: 'coach', appearance: {}, brand: require('../platform/ecosystems.js').brandOf(ctx.recMan.captures.filter(c => ctx.nodes.includes(c.node_key))), source: { demoId: path.basename(dir) } });
  const file = path.join(dir, 'guide.html');
  fs.writeFileSync(file, built.html);
  M.phase('assemble and write', Date.now() - tw);
  if (!args.check) {   // validated revision: the Reference Library lists a guide as validated only while its files still match this stamp
    const sf = path.join(I, 'source.json'), cur = read(sf);
    cur.validated = { revision: require('../library/library.js').guideRevision(dir), at: new Date().toISOString().slice(0, 10) };
    fs.writeFileSync(sf, JSON.stringify(cur, null, 2) + '\n');
    require('../library/library.js').note(path.relative(require('../platform/paths.js').ROOT, dir).split(path.sep).join('/'));
    try { require('../library/manifest.js').write(dir); } catch (e) { console.warn('manifest.json not written: ' + e.message); }   // Phase 2A-4: item manifest
  }
  console.log('Guide written: ' + rel(file) + ' (' + built.screens + ' screens, ' + (Buffer.byteLength(built.html) / 1e6).toFixed(1) + ' MB) · report: ' + rel(path.join(I, 'report.md')));
}

// is this reference's validation (optionally under an overlay) already stamped? (no screens, no rendering)
function stamped(dir, overlay) { try { const ctx = G.loadSource(dir, { write: false }); if (overlay) ctx.overlay = overlay; return !!MEMO.get('guide-validation', validationKey(ctx)); } catch (e) { return false; } }
module.exports = { prepare, stamped };
if (require.main === module) {
  const args = {};
  for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a === '--check' || a === '--update-source') args[a.slice(2)] = true; else if (a.startsWith('--')) args[a.slice(2)] = process.argv[++i]; }
  main(args).catch(e => { console.error('ERROR: ' + (e.plain ? e.message : e.stack || e.message)); process.exit(1); });
}
