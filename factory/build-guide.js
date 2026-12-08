#!/usr/bin/env node
'use strict';
/**
 * INFA Demo Factory — Guide Reference builder (G2, deterministic)
 *
 * Builds one offline guide.html with the shared player, the Coach Guide Template and the guide runtime.
 * The guide's screens are read from its recording (never copied; factory/intel/guide.js slices them):
 *   - source screens (private maps only) give the pinned evidence the story and guide were written for;
 *     a changed recording or private map stops the build (dependency protection; --update-source accepts it);
 *   - learner screens (every map, i.e. also the guide's sample values in content-map.json) are what guide.html shows
 *     and what targets, regions and content consistency are measured on.
 * The faithful layer (story.json) is validated by the unchanged reference generator; the learner layer (guide.json)
 * by factory/intel/guide.js validate (coverage, inferred actions, groups, content choices, targets, learner text).
 * A content-map change needs no re-extraction and no re-authoring: the consistency checks run again.
 *
 *   node factory/build-guide.js --guide references/guides/<id> [--check] [--update-source]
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
const PACK = require('./capture/pack.js'), REACH = require('./capture/reach.js'), B = require('./build-demo.js'), { assembleDemo } = require('./player/assemble.js');
const G = require('./intel/guide.js'), C = require('./intel/common.js'), M = require('./metrics.js');

const die = m => { const e = new Error(m); e.plain = true; throw e; };
const rel = p => path.relative(process.cwd(), p);
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { die('cannot read ' + rel(f) + ': ' + e.message); } };
const run = (script, a) => { try { return execFileSync(process.execPath, [path.join(__dirname, script), ...a], { stdio: ['ignore', 'pipe', 'pipe'] }).toString(); } catch (e) { throw new Error(((e.stdout || '') + (e.stderr || '')).toString().trim()); } };

// Validate one Guide Reference (steps 1–4). Returns its learner data (GD), flow, chapters and screens; prints its notices
// unless quiet. Writes only when !check (pinned evidence after --update-source).
async function prepare(dir, args = {}, log = console.log) {
  const ctx = G.loadSource(dir, { updateSource: args['update-source'], write: !args.check }), I = ctx.I;
  if (ctx.notice) log(ctx.notice);
  for (const f of ['story.json', 'guide.json', 'knowledge.json']) if (!fs.existsSync(path.join(I, f))) die('missing _internal/' + f + ' (author it from the brief: factory.js guide brief ' + path.basename(dir) + ', factory/intel/GUIDING.md)');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-'));
  process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));   // also when the build stops with an error
  try {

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
  for (const f of ['story.json', 'knowledge.json']) fs.copyFileSync(path.join(I, f), path.join(intel, f));
  try { M.time('reference generator', () => run('intel/generate.js', ['--input', fin.dir, '--intel', intel, '--output', out, '--no-build', '--guide'])); }
  catch (e) { die('story.json rejected by the reference generator:\n' + e.message); }
  const story = read(path.join(I, 'story.json')), guide = read(path.join(I, 'guide.json')), flow = read(path.join(out, '_internal', 'flow.json'));

  // 4. Learner layer: evidence-backed validation (factory/intel/guide.js)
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
  log('Guide: ' + v.info.length + ' faithful steps → ' + v.learner.length + ' learner steps (' + nAct + ' actions, ' + nRev + ' reviews), ' + groups.length + ' group(s), ' + (v.info.length - v.learner.length) + ' transition(s) skipped; ' + story.chapters.length + ' chapters' +
    '\nCoverage: ' + v.coverage.length + ' recorded interactions covered, ' + v.inferred.length + ' inferred action(s), ' + v.choices.length + ' content choice(s) consistent, ' + v.learnWords + ' words of learning content' +
    (Object.keys(fin.hits).length ? '\nContent maps: ' + Object.entries(fin.hits).map(([k, n]) => k + ' ×' + n).join(', ') : '') + (v.warns.length ? '\nWarnings:\n- ' + v.warns.join('\n- ') : ''));
  return { ctx, I, tmp, out, story, guide, flow, v, GD, reportText, inp: B.loadInputs(out) };
  } catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); throw e; }
}

async function main(args) {
  if (!args.guide) die('usage: build-guide.js --guide references/guides/<id> [--check] [--update-source]');
  const dir = path.resolve(args.guide);
  const { ctx, I, tmp, out, story, guide, GD, reportText, inp } = await prepare(dir, args);
  if (args.check) { console.log('Check passed (nothing written).'); return; }

  // 5. guide.html: shared player + Coach (guide family only) + guide data and runtime; screens of this guide only
  fs.copyFileSync(path.join(out, '_internal', 'flow.json'), path.join(I, 'flow.json'));
  fs.copyFileSync(path.join(out, 'chapters.json'), path.join(I, 'chapters.json'));
  fs.writeFileSync(path.join(I, 'report.md'), reportText);
  const tw = Date.now();
  const packed = PACK.pack(Object.fromEntries(Object.entries(inp.captureData).filter(([k]) => ctx.nodes.includes(k))));
  const extraJs = '// ---- interactive guide (learner layer; internal notes and sources are not included) ----\nconst GUIDE = ' + JSON.stringify(GD).replace(/</g, '\\u003c') + ';\n' +
    '// visibility and reveal model shared with the player and the evidence extractor (factory/capture/reach.js)\nconst GUIDE_REACH = (' + REACH.reachKit.toString() + ')();\n' + fs.readFileSync(path.join(__dirname, 'player', 'guide-runtime.js'), 'utf8');
  const parts = { css: B.CSS, controlsCss: '', playerJs: B.PLAYER_JS, controlsJs: '', stage: B.STAGE_HTML, extraJs };
  const built = assembleDemo(parts, { title: story.title, flow: inp.flow, chapters: inp.chapters, captures: packed.captures, parts: packed.parts, uses: packed.uses, viewports: inp.captureViewports,
    themes: B.loadThemes('guide'), defaultTheme: 'coach', appearance: {}, source: { demoId: path.basename(dir) } });
  const file = path.join(dir, 'guide.html');
  fs.writeFileSync(file, built.html);
  M.phase('assemble and write', Date.now() - tw);
  if (!args.check) {   // validated revision: the Reference Library lists a guide as validated only while its files still match this stamp
    const sf = path.join(I, 'source.json'), cur = read(sf);
    cur.validated = { revision: require('./library.js').guideRevision(dir), at: new Date().toISOString().slice(0, 10) };
    fs.writeFileSync(sf, JSON.stringify(cur, null, 2) + '\n');
    require('./library.js').note(path.relative(path.resolve(__dirname, '..'), dir).split(path.sep).join('/'));
  }
  console.log('Guide written: ' + rel(file) + ' (' + built.screens + ' screens, ' + (Buffer.byteLength(built.html) / 1e6).toFixed(1) + ' MB) · report: ' + rel(path.join(I, 'report.md')));
}

module.exports = { prepare };
if (require.main === module) {
  const args = {};
  for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a === '--check' || a === '--update-source') args[a.slice(2)] = true; else if (a.startsWith('--')) args[a.slice(2)] = process.argv[++i]; }
  main(args).catch(e => { console.error('ERROR: ' + (e.plain ? e.message : e.stack || e.message)); process.exit(1); });
}
