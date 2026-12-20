'use strict';
/**
 * Factory CLI: interactive guides: task discovery and catalog (G3), authoring brief (G2) and build of one Guide Reference.
 * guide discover <recording> [--steps a-b | --apply | --private-check [--fix]]   task outline, detail, validation
 * guide tasks ["<words>"] [--from <recording>]                                   tasks and shared subtasks, ranked by words
 * guide new --task "<words or id>" [--id <guide>] [--from <recording>]           a Guide Reference from a catalog task
 */
const { fs, path, PATHS, rel, die, pos, opt, node, today, kebab, guides } = require('./common.js');

function guideNew() {
  const TK = require('../guides/tasks.js');
  if (!opt.task) die('usage: factory.js guide new --task "<what the guide teaches, or a task id>" [--id <guide-id>] [--from <recording>]   (list them: factory.js guide tasks)');
  if (!TK.entries(opt.from).length) die('no task catalog' + (opt.from ? ' for ' + opt.from : '') + ' yet: factory.js guide discover <recording> (guide recordings: ' + (TK.guideRecordings().join(', ') || 'none') + ')');
  const r = TK.find(opt.task, opt.from);
  if (!r.length) die('no task matches "' + opt.task + '". Available:\n' + TK.entries(opt.from).map(e => '  - ' + TK.label(e)).join('\n'));
  if (r.length > 1 && !(r[0].score > r[1].score + 0.4)) die('"' + opt.task + '" matches several tasks; nothing was created. Say which one (a more specific description, or its id with --from):\n' + r.slice(0, 6).map(e => '  - ' + TK.label(e) + '  [id ' + e.id + ']').join('\n'));
  const e = r[0];
  if (e.stale) die('the catalog of ' + e.recording + ' is stale: ' + e.why);
  const AU = require('../guides/auto.js'), tk = TK.loadCatalog(e.recording).catalog.tasks.find(z => z.id === e.id);
  const blocked = tk && AU.gate(e.recording, tk); if (blocked) die(blocked);
  const dec = tk && AU.decisions(e.recording).find(x => x.task === e.id && x.decision === 'replace');
  const id = opt.id || kebab(e.title.replace(/\b(a|an|the|in|under|by|of)\b/gi, ' '));
  const had = PATHS.references('guides', id);
  if (fs.existsSync(had)) die(rel(had) + ' exists: choose another --id (nothing is overwritten)');
  // F1: references use the recording's business world (SAMPLE-CONTENT.md): it is written before the first reference
  const WD = require('../content/world.js'); if (!WD.load(e.recording)) die('no business world for ' + e.recording + ' yet: write ' + rel(WD.file(e.recording)) + ' first (factory/standards/shared/SAMPLE-CONTENT.md; node factory/content/world.js --recording ' + e.recording + ')');
  const products = require('../library/products.js').ofSteps(e.recording, e.steps);
  if (!products.length) die('the products of ' + e.recording + ' are not confirmed: factory.js recording classify ' + e.recording);
  const dir = path.join(PATHS.home(require('../capture/classify.js').folder(products), 'references', 'guides'), id);
  const cat = TK.catDirOf(e.recording), I = PATHS.internal(dir), copy = (f, to) => { if (fs.existsSync(path.join(cat, f))) fs.copyFileSync(path.join(cat, f), path.join(I, to || f)); return fs.existsSync(path.join(cat, f)); };
  fs.mkdirSync(I, { recursive: true });
  const hasPrivate = copy('private-map.json');
  fs.writeFileSync(path.join(I, 'content-map.json'), JSON.stringify({ schema_name: 'content-map', schema_version: '1', email: false, entities: [], elements: [], source_terms: [] }, null, 2) + '\n');
  fs.writeFileSync(path.join(I, 'source.json'), JSON.stringify({ schema_name: 'guide-source', schema_version: '2', recording: e.recording, steps: e.steps,
    maps: [...(hasPrivate ? [{ file: 'private-map.json', private: true, note: 'people and organization on the recorded screens (copied from the task catalog)' }] : []), { file: 'content-map.json', note: 'the guide\'s sample values' }],
    catalog: { recording: e.recording, revision: e.revision, task: e.id, steps: e.steps }, ...(dec ? { supersedes: dec.replaces } : {}), created: 'G3 from the task catalog (' + today() + ')' }, null, 2) + '\n');
  // F1: the reference holds its recorded source from the start (recording.json, screens/): it builds without the recording
  require('../guides/guide.js').loadSource(dir);
  console.log('Guide ' + id + ' created from ' + e.recording + ' · ' + TK.label(e) + '\n  ' + rel(dir) + '/_internal/ (source.json pinned to catalog revision ' + e.revision + ', ' + (hasPrivate ? 'private map, ' : 'no private map, ') + 'empty content-map.json for task values, its recorded source recording.json and screens/; the business world references/worlds/' + e.recording + '/ applies)\nNext: factory.js guide brief ' + id + ' → write the guide by factory/standards/guides/GUIDING.md → factory.js guide build ' + id + ' [--check]');
}
function guide() {
  const sub = pos[0];
  if (sub === 'discover') {
    const TK = require('../guides/tasks.js'), rec = pos[1];
    if (!rec || !TK.guideRecordings().includes(rec)) die('usage: factory.js guide discover <guide recording> [--steps a-b | --apply | --private-check [--fix]]   (guide recordings: ' + (TK.guideRecordings().join(', ') || 'none') + ')');
    try { node('guides/tasks.js', ['--recording', rec, ...(opt.steps ? ['--steps', opt.steps] : []), ...['apply', 'private-check', 'fix'].filter(k => opt[k]).map(k => '--' + k)]); } catch { process.exit(1); }
    return;
  }
  if (sub === 'tasks') { try { node('guides/tasks.js', ['--list', pos.slice(1).join(' ') || '', ...(opt.from ? ['--recording', opt.from] : [])]); } catch { process.exit(1); } return; }
  if (sub === 'new') return guideNew();
  // GLC (factory/guides/outputs.js): guide outputs — list/search, show, history, rollback, refine
  if (sub === 'outputs' || sub === 'output') {
    const raw = process.argv.slice(process.argv.indexOf(sub) + 1);
    try { node('guides/outputs.js', sub === 'outputs' ? ['list', ...raw] : raw); } catch { process.exit(1); } return;
  }
  if (sub === 'compose') {   // guide composition C1–C2 (factory/standards/guides/COMPOSITION.md): list | check <dir> | pack <dir> | build <dir> [--check]
    if (!['list', 'check', 'pack', 'context', 'build'].includes(pos[1]) || (pos[1] !== 'list' && !pos[2])) die('usage: factory.js guide compose list [--json] | check <guide folder> | pack <guide folder> | context <guide folder> | build <guide folder> [--check [--fast]]   (folders: ' + PATHS.outputHint('guides') + ')');
    try { if (pos[1] === 'build') node('guides/build-composed.js', [pos[2], ...(process.argv.includes('--check') ? ['--check'] : []), ...(process.argv.includes('--fast') ? ['--fast'] : [])]);
      else node('guides/compose.js', [pos[1], ...(pos[2] ? [pos[2]] : []), ...(opt.json ? ['--json'] : []), ...(opt.all ? ['--all'] : []), ...(opt.product ? ['--product', opt.product] : [])]); } catch { process.exit(1); } return;
  }
  if (sub === 'plan') { if (!pos[1]) die('usage: factory.js guide plan <guide recording> [--json | --confirm [--by user]]'); try { node('guides/auto.js', ['plan', pos[1], ...(opt.json ? ['--json'] : []), ...(opt.confirm ? ['--confirm'] : []), ...(opt.by ? ['--by', opt.by] : [])]); } catch { process.exit(1); } return; }
  if (sub === 'decide') { if (!pos[2]) die('usage: factory.js guide decide <recording> <task id> --skip | --keep-both | --replace <guide id> [--note "…"] [--by user]'); try { node('guides/auto.js', ['decide', pos[1], pos[2], ...(opt.skip ? ['--skip'] : opt['keep-both'] ? ['--keep-both'] : opt.replace ? ['--replace', opt.replace] : []), ...(opt.note ? ['--note', opt.note] : []), ...(opt.by ? ['--by', opt.by] : [])]); } catch { process.exit(1); } return; }
  if (sub === 'refine') {
    const gd = PATHS.references('guides', pos[1] || ''); if (!pos[1] || !fs.existsSync(PATHS.internal(gd, 'source.json'))) die('usage: factory.js guide refine <guide id> --request "<what to change>" [--steps a..b] | --apply [--check] | --discard   (guides: ' + (guides().join(', ') || 'none') + ')');
    const mode = opt.apply ? 'apply' : opt.discard ? 'discard' : 'prepare';
    try { node('guides/guide-refine.js', [mode, '--guide', gd, ...(mode === 'prepare' ? ['--request', opt.request || '', ...(opt.steps ? ['--steps', opt.steps] : [])] : []), ...(mode === 'apply' && process.argv.includes('--check') ? ['--check'] : [])]); } catch { process.exit(1); } return;
  }
  if (!['build', 'brief'].includes(sub) || !pos[1]) die('usage: factory.js guide discover <recording> | tasks ["<words>"] | new --task "<words>" [--id x] | brief|build <id> [--check] [--update-source]   (Guide References: ' + (guides().join(', ') || 'none') + ')');
  const dir = PATHS.references('guides', pos[1]);
  if (!fs.existsSync(PATHS.internal(dir, 'source.json'))) die('no Guide Reference ' + pos[1] + ' in references/guides/ (' + (guides().join(', ') || 'none') + ')');
  const up = process.argv.includes('--update-source') ? ['--update-source'] : [];
  try { if (sub === 'brief') node('guides/guide.js', ['brief', '--guide', dir, ...up]); else node('guides/build-guide.js', ['--guide', dir, ...(process.argv.includes('--check') ? ['--check'] : []), ...up]); } catch { process.exit(1); }
}

module.exports = { commands: { guide } };
