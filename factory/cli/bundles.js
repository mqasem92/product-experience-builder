'use strict';
/**
 * Factory CLI: reference bundles (library/bundle.js; docs/contracts/bundle.md, docs/user/BUNDLE-GUIDE.md) and the inbox sync. All local: nothing
 * here uses the network; publishing on the Product Experience Hub is done by the assistant (skill bundle-management).
 *
 *   sync                                           installs the waiting knowledge packages and bundles, lists waiting recordings, checks the workspace
 *   bundle list                                    the bundles of this workspace: local, received, waiting in the inbox
 *   bundle inspect <bundle> [--preview]            contents, check, what it would do here; --preview: its pages, to look at (nothing is imported)
 *   bundle create <id> --items a,b [--title "…"] [--description "…"]     a new bundle; an existing id: its next version
 *          (--items, or --add / --remove against the last version; title and description stay unless given)
 *   bundle import [<bundle>] [--replace all|a,b | --keep]   the new references of one bundle, or of all in the inbox; --replace: also replaces
 *          these; --keep: keeps yours and finishes
 *   bundle approve <bundle>                        a received bundle → bundles/<product>/
 *   bundle retire <bundle> · bundle delete <bundle>         set aside in archive/ · removed for good (installed references stay in both)
 *
 * create, import --replace, approve, retire and delete first show their plan and its code, and change nothing. The user approves the plan
 * (AskUserQuestion); then the same command with --approve <code> --statement "<the user's words>" does exactly that, or stops when something
 * changed since. Every approved action is one line of bundles/HISTORY.md.
 */
const { fs, path, PATHS, ROOT, rel, die, pos, opt, readJSON, today, archive } = require('./common.js');
const B = require('../library/bundle.js'), CL = require('../capture/classify.js'), { sha256 } = require('../platform/util.js');

const INCOMING = 'incoming', HISTORY = () => PATHS.bundles('HISTORY.md'), mb = n => (n / 1048576).toFixed(1) + ' MB', where = p => rel(p).split(path.sep).join('/');
const ls = d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => !f.startsWith('.')).sort() : [];
const isBundle = f => /\.pxbundle$/i.test(f), str = x => typeof x === 'string' ? x.trim() : '', csv = x => str(x).split(',').map(s => s.trim()).filter(Boolean);
const label = m => m.id + ' version ' + m.version;
const folders = () => ls(PATHS.bundles()).filter(f => fs.statSync(PATHS.bundles(f)).isDirectory());
const local = () => folders().flatMap(p => ls(PATHS.bundles(p)).filter(isBundle).map(f => ({ place: p, file: PATHS.bundles(p, f) })));
const waiting = () => ls(PATHS.bundleInbox()).filter(isBundle).map(f => ({ place: 'inbox', file: PATHS.bundleInbox(f) }));
const attempt = fn => { try { return fn(); } catch (e) { die(e.message); } };

// a bundle by path, file name, "<id> v2" or id (its latest local version)
function find(name) {
  if (!name) die('which bundle? (factory.js bundle list)');
  if (isBundle(name) && fs.existsSync(path.resolve(name))) return path.resolve(name);
  const all = [...local(), ...waiting()].map(x => x.file), n = String(name).toLowerCase().replace(/\s+(version\s+|v)(?=\d+$)/, '-v').replace(/\.pxbundle$/, '');
  const hits = all.filter(f => path.basename(f).toLowerCase().replace(/\.pxbundle$/, '') === n), by = hits.length ? hits : all.filter(f => (B.FILE.exec(path.basename(f)) || [])[1] === n);
  if (!by.length) die('no bundle "' + name + '" (factory.js bundle list)');
  if (hits.length > 1) die('"' + name + '" is in several places, give the path: ' + hits.map(where).join(', '));
  return by.sort((a, b) => +B.FILE.exec(path.basename(b))[2] - +B.FILE.exec(path.basename(a))[2])[0];
}

// ---- approvals ----
// shows the plan; true only when the user approved exactly this plan
function approved(code, lines, again) {
  const given = str(opt.approve), words = str(opt.statement);
  if (given && given !== code) { console.log(lines.join('\n')); die('the plan changed since it was approved (its code is now ' + code + '): show it again and ask the user again. Nothing was changed.'); }
  if (given && !words) die('--statement "<the user\'s answer, in their words>" is missing');
  if (given) return true;
  console.log(lines.join('\n') + '\n\nNothing has been changed. Ask the user to approve this plan (AskUserQuestion), then:\n  factory.js ' + again + ' --approve ' + code + ' --statement "<the user\'s words>"');
  return false;
}
function history(line) {
  const f = HISTORY(); if (!fs.existsSync(f)) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, '# Bundle history\n\nOne line per approved action. Version numbers listed here are never used again.\n\n'); }
  fs.appendFileSync(f, '- ' + today() + ' ' + line + (str(opt.statement) ? ' (approved: "' + str(opt.statement).replace(/\s+/g, ' ').replace(/"/g, "'") + '")' : '') + '\n');
}
// the highest version ever used for an id here: files, the archive, the history
function lastVersion(id) {
  const all = [...local(), ...waiting()].map(x => path.basename(x.file)); (function walk(d, n) { if (n < 6) for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) if (e.isDirectory()) walk(path.join(d, e.name), n + 1); else all.push(e.name); })(path.join(ROOT, 'archive'), 0);
  const log = fs.existsSync(HISTORY()) ? [...fs.readFileSync(HISTORY(), 'utf8').matchAll(/\b([a-z0-9-]+) version (\d+)\b/g)].filter(m => m[1] === id).map(m => +m[2]) : [];
  return Math.max(0, ...log, ...all.map(f => B.FILE.exec(f)).filter(m => m && m[1] === id).map(m => +m[2]));
}

// ---- create ----
function referenceId(x) {
  if (B.kindOf(x)) return x.replace(/[@#].*$/, '');
  const hits = PATHS.KINDS.filter(k => PATHS.ids('references', k).includes(x)).map(k => B.idFor(k, x));
  if (hits.length !== 1) die(hits.length ? x + ' is a demo and a guide: write ' + hits.join(' or ') : 'no reference "' + x + '" (factory.js library)');
  return hits[0];
}
function create(id) {
  if (!id || !B.ID.test(id) || CL.RESERVED.includes(id) || /-v\d+$|-kb$/.test(id) || id.length > 60) die('a bundle id is lowercase words joined by hyphens, without a version (and not ending in "-kb", which names Knowledge Packages): bundle create cdgc-glossary --items a,b --title "…"');
  const before = local().filter(x => x.place !== INCOMING && (B.FILE.exec(path.basename(x.file)) || [])[1] === id).sort((a, b) => +B.FILE.exec(path.basename(b.file))[2] - +B.FILE.exec(path.basename(a.file))[2])[0];
  const was = before ? attempt(() => B.open(before.file)).manifest : null, old = was ? was.items.map(i => i.id) : [];
  const drop = csv(opt.remove).map(referenceId), items = [...new Set([...(opt.items ? csv(opt.items).map(referenceId) : old), ...csv(opt.add).map(referenceId)])].filter(x => !drop.includes(x));
  if (!items.length) die('which references? --items <reference>,<reference> (factory.js library)');
  const title = str(opt.title) || (was && was.title); if (!title) die('--title "<what the user sees>" is missing');
  const description = str(opt.description) || (was && was.description) || '', version = lastVersion(id) + 1, name = id + '-v' + version + '.pxbundle', draft = PATHS.cache('bundle', 'draft', name);
  // the package of the approved plan is the one that was shown: made once, kept until it is approved
  const kept = opt.approve && fs.existsSync(draft) ? attempt(() => B.open(draft)) : null;
  if (opt.approve && (!kept || kept.sha.slice(0, 8) !== str(opt.approve))) die('no plan with the code ' + opt.approve + ' waits for ' + id + ' version ' + version + ': run the command again without --approve, and ask the user again');
  let b = kept;
  if (kept) { const now = kept.manifest.items.filter(i => { try { return B.identityOf(i.id) !== i.identity; } catch (e) { return true; } }); if (now.length) die('changed since it was approved: ' + now.map(i => i.id).join(', ') + '. Run the command again without --approve, and ask the user again'); }
  else {
    console.log('Preparing ' + items.length + ' reference(s): masking private values, building the pages, checking …');
    const stage = B.scratch('create');
    try {
      const P = B.prepare(items, stage), same = was && was.title === title && was.description === description && was.items.length === items.length && P.items.every(x => was.items.some(i => i.id === x.id && i.identity === x.identity)) && [...P.worlds].every(([r, w]) => was.worlds.some(y => y.recording === r && y.identity === w));
      if (same) throw new Error(label(was) + ' has exactly this content: nothing new to bundle');
      const E = B.validate(stage); if (E.length) throw new Error('the references did not pass the check; nothing was made:\n- ' + E.join('\n- '));
      const s = B.seal(stage, P, { id, version, title, description }); fs.mkdirSync(path.dirname(draft), { recursive: true }); fs.writeFileSync(draft, s.buffer);
      b = { ...B.open(draft), masked: P.items.map(x => [x.id, x.masked.length]), remarks: B.remarks(stage) };
    } catch (e) { fs.rmSync(stage, { recursive: true, force: true }); die(e.message); }
    fs.rmSync(stage, { recursive: true, force: true });
  }
  const m = b.manifest, target = PATHS.bundles(B.folderOf(m), name), change = i => !was ? '' : !old.includes(i.id) ? ' · added' : was.items.find(o => o.id === i.id).identity !== i.identity ? ' · changed' : ' · unchanged';
  const lines = ['', (was ? 'New version of a bundle: ' : 'New bundle: ') + label(m) + ', "' + m.title + '"' + (m.description ? '\n  ' + m.description : ''), '  Products: ' + CL.label(m.products), '  References:', ...m.items.map(i => '  - ' + i.id + ': ' + i.title + change(i)),
    ...old.filter(o => !items.includes(o)).map(o => '  - ' + o + ': removed from the bundle (the reference stays)'), '  File: ' + where(target) + ' (' + mb(b.size) + '), needs Product Experience Builder ' + m.engine.minimum + (m.knowledge.length ? ' · recommended Knowledge Bases: ' + m.knowledge.join(', ') : ''),
    '  Privacy: ' + (b.masked ? b.masked.map(([x, n]) => x + ' ' + n + ' value(s) replaced').join(', ') + '; none is left in the bundle' : 'checked'), ...(b.remarks || []).map(r => '  Please look at: ' + r)];
  if (!approved(b.sha.slice(0, 8), lines, process.argv.slice(2).map(a => /[\s"]/.test(a) ? '"' + a + '"' : a).join(' '))) return;
  fs.mkdirSync(path.dirname(target), { recursive: true }); if (fs.existsSync(target)) die(where(target) + ' exists: nothing was overwritten');
  fs.renameSync(draft, target); fs.rmSync(path.dirname(draft), { recursive: true, force: true });
  history('created ' + label(m) + ': ' + m.items.map(i => i.id).join(', ') + '; sha256 ' + b.sha);
  console.log('Created ' + where(target) + '\nsha256 ' + b.sha);
}

// ---- inspect, list ----
function checked(file) {   // the whole bundle, checked in a workspace of its own → { b, E, remarks }
  let b; try { b = B.open(file); } catch (e) { return { E: [e.message], remarks: [] }; }
  const stage = B.scratch('inspect');
  try { b.unpack(stage); return { b, E: B.validate(stage), remarks: B.remarks(stage) }; } finally { fs.rmSync(stage, { recursive: true, force: true }); }
}
const STATUS = { new: 'new here', same: 'already here, identical', replace: 'here in another version', unresolved: 'cannot be installed here' };
function describe(b, P) {
  const m = b.manifest;
  return [label(m) + ', "' + m.title + '"' + (m.description ? '\n  ' + m.description : ''), '  Products: ' + CL.label(m.products) + ' · made ' + m.created + ' · needs Product Experience Builder ' + m.engine.minimum + (m.knowledge.length ? ' · recommended Knowledge Bases: ' + m.knowledge.join(', ') : ''), '  References:',
    ...m.items.map(i => { const x = P.items.find(y => y.id === i.id); return '  - ' + i.id + ': ' + i.title + ' (' + STATUS[x.status] + (x.local ? ', ' + x.local : '') + (x.why ? ': ' + x.why : '') + ')'; }), '  ' + mb(b.size) + ' · sha256 ' + b.sha];
}
function inspect(name) {
  const file = find(name), r = checked(file);
  if (!r.b) die(path.basename(file) + ': ' + r.E.join('; '));
  console.log(describe(r.b, B.plan(r.b)).join('\n'));
  console.log(r.E.length ? '\nProblems:\n- ' + r.E.join('\n- ') : '\nCheck passed.');
  if (r.remarks.length) console.log('Please look at:\n- ' + r.remarks.join('\n- '));
  if (opt.preview) {
    const dir = PATHS.cache('bundle', 'preview', r.b.manifest.id + '-v' + r.b.manifest.version); fs.rmSync(dir, { recursive: true, force: true }); console.log('\nPages (open them in a browser):');
    for (const i of r.b.manifest.items) { const k = B.kindOf(i.id), page = k === 'demos' ? 'demo.html' : 'guide.html', f = path.join(dir, B.nameOf(i.id) + '.' + page); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, r.b.data('items/' + k + '/' + B.nameOf(i.id) + '/' + page)); console.log('- ' + f); }
  }
  if (r.E.length) process.exitCode = 1;
  else if (path.dirname(file) === PATHS.bundles(INCOMING)) console.log('\nProposed: approve it → ' + where(PATHS.bundles(B.folderOf(r.b.manifest), path.basename(file))) + ' (factory.js bundle approve "' + path.basename(file) + '"), and publish it if the user wants.');
}
function list() {
  fs.mkdirSync(PATHS.bundles(INCOMING), { recursive: true });
  const all = [...local().filter(x => x.place !== INCOMING), ...local().filter(x => x.place === INCOMING), ...waiting()];
  const from = new Map(); for (const k of PATHS.KINDS) for (const id of PATHS.ids('references', k)) { const r = readJSON(PATHS.internal(PATHS.references(k, id), 'bundle.json')); if (r) { const n = r.bundle + ' version ' + r.version; from.set(n, [...(from.get(n) || []), id]); } }
  if (from.size) console.log('Installed from bundles\n' + [...from].map(([n, l]) => '- ' + n + ': ' + l.join(', ')).join('\n') + '\n');
  if (!all.length) console.log('Bundles you made or received: none. Received from a contributor: put it into ' + where(PATHS.bundles(INCOMING)) + '/; to install: into ' + where(PATHS.bundleInbox()) + '/.');
  let last = null;
  for (const { place, file } of all) {
    if (place !== last) console.log((last ? '\n' : '') + (place === 'inbox' ? 'Waiting to be installed (inbox/bundles/)' : place === INCOMING ? 'Received, to be reviewed (bundles/incoming/)' : 'bundles/' + place + '/')); last = place;
    try { const m = B.open(file).manifest; console.log('- ' + label(m) + ': ' + m.title + ' (' + m.items.length + ' reference(s), ' + mb(fs.statSync(file).size) + ')'); } catch (e) { console.log('- ' + path.basename(file) + ': ' + e.message); }
  }
}

// ---- import ----
// one bundle → true when nothing about it waits any more
function importOne(file) {
  const name = path.basename(file); let b, P;
  try { b = B.open(file); P = B.plan(b); } catch (e) { console.log('- ' + name + ': NOT imported: ' + e.message + '\n  The file stays where it is.'); process.exitCode = 1; return false; }
  const m = b.manifest, want = opt.replace === undefined ? [] : str(opt.replace) === 'all' ? P.waiting.map(x => x.id) : csv(opt.replace).map(referenceId), no = want.filter(id => !P.waiting.some(x => x.id === id));
  if (no.length) die('not waiting for a decision in ' + name + ': ' + no.join(', '));
  let replace = [];
  if (want.length) {
    const unit = P.waiting.filter(x => want.includes(x.id) || (x.rec && P.worlds.get(x.rec) === 'replace' && P.waiting.some(y => want.includes(y.id) && y.rec === x.rec)));
    const code = sha256(P.code + unit.map(x => x.id).join()).slice(0, 8);
    if (!approved(code, ['Replace reference(s) with those of ' + label(m) + ':', ...unit.map(x => '  - ' + x.id + (x.exists ? '' : ' (new; it comes with the others)') + (x.local ? ' (YOURS was ' + x.local + ')' : x.note ? ' (' + x.note + ')' : '') + (x.used_by && x.used_by.length ? '\n      used by ' + x.used_by.join(', ') + ': they keep the version they were made from and can still be rebuilt' : '')),
      '  The replaced references go to ' + where(path.join(ROOT, 'archive', today())) + '/. Nothing is deleted.'], 'bundle import "' + where(file) + '" --replace ' + (str(opt.replace) === 'all' ? 'all' : '"' + want.join(',') + '"'))) return false;
    replace = want;
  }
  if (P.items.some(x => x.status === 'new') || replace.length) console.log('Importing ' + label(m) + ' (checking its references first; the first time takes about a minute per guide) …');
  let r; try { r = B.install(b, P, replace); } catch (e) { console.log('- ' + name + ': NOT imported: ' + e.message + '\n  The file stays where it is.'); process.exitCode = 1; return false; }
  const left = P.waiting.filter(x => !r.replaced.includes(x.id) && !r.installed.includes(x.id)), un = P.items.filter(x => x.status === 'unresolved'), same = P.items.filter(x => x.status === 'same');
  console.log(label(m) + ', "' + m.title + '"');
  const say = (what, l) => { if (l.length) console.log('  ' + what + ': ' + l.join(', ')); };
  say('Imported', r.installed); say('Replaced', r.replaced); say('Skipped, already here and identical', same.map(x => x.id + (x.note ? ' (' + x.note + ')' : ''))); say('Business world added', (r.worlds || []).filter(w => !P.items.some(x => x.rec === w && x.status !== 'same')));
  if (left.length) { console.log('  Waiting for a decision (here in another version; yours is in use):'); for (const x of left) console.log('  - ' + x.id + (x.local ? ': yours was ' + x.local : x.note ? ': ' + x.note : '') + (x.used_by && x.used_by.length ? ' · used by ' + x.used_by.join(', ') : '')); }
  if (un.length) { console.log('  Unresolved (not installed; nothing here is incomplete):'); for (const x of un) console.log('  - ' + x.id + ': ' + x.why); }
  if (r.replaced.length) history('imported ' + label(m) + ', replacing ' + r.replaced.join(', '));
  const open = left.length + un.length > 0;
  if (open && !opt.keep) { console.log('  Ask the user: ' + (left.length ? 'take the bundle\'s version (bundle import "' + where(file) + '" --replace all), or ' : '') + 'keep what is here and finish (bundle import "' + where(file) + '" --keep).'); return false; }
  if (path.dirname(file) === PATHS.bundleInbox()) console.log('  File → ' + archive(file, 'bundles'));
  return true;
}
function importBundles(name) {
  if (name) { importOne(find(name)); return; }
  const l = waiting(), other = ls(PATHS.bundleInbox()).filter(f => !isBundle(f) && f !== 'README.md');
  for (const f of other) console.log('- ' + f + ': not a bundle (<id>-v<N>.pxbundle), left in place');
  if (!l.length) console.log('No bundles waiting in ' + where(PATHS.bundleInbox()) + '/.');
  for (const x of l) importOne(x.file);
}

// ---- approve, retire, delete ----
function approveBundle(name) {
  const file = find(name); if (path.dirname(file) !== PATHS.bundles(INCOMING)) die('only a received bundle (' + where(PATHS.bundles(INCOMING)) + '/) needs approval');
  const r = checked(file); if (r.E.length) die(path.basename(file) + ' did not pass the check and stays where it is:\n- ' + r.E.join('\n- '));
  const m = r.b.manifest, target = PATHS.bundles(B.folderOf(m), m.id + '-v' + m.version + '.pxbundle');
  if (fs.existsSync(target)) die(where(target) + (sha256(fs.readFileSync(target)) === r.b.sha ? ' is the same bundle: the received copy can be deleted (bundle delete)' : ' exists with other content. Ask the contributor for a new version number or another id') + '. Nothing was changed.');
  if (!approved(sha256('approve' + r.b.sha).slice(0, 8), ['Approve a received bundle:', ...describe(r.b, B.plan(r.b)), '  Check passed. It moves to ' + where(target) + '; your library does not change.', ...r.remarks.map(x => '  Please look at: ' + x)], 'bundle approve "' + path.basename(file) + '"')) return;
  fs.mkdirSync(path.dirname(target), { recursive: true }); fs.renameSync(file, target); history('approved ' + label(m) + ', received; sha256 ' + r.b.sha); console.log('Approved: ' + where(target));
}
function remove(name, what) {
  const file = find(name), sha = sha256(fs.readFileSync(file)); let m = null; try { m = B.open(file).manifest; } catch (e) { /* a damaged file can be removed too */ }
  const title = m ? label(m) + ', "' + m.title + '"' : path.basename(file), retire = what === 'retire';
  if (!approved(sha256(what + where(file) + sha).slice(0, 8), [(retire ? 'Retire' : 'Delete') + ' a bundle: ' + title, '  ' + where(file) + (retire ? ' → archive/' + today() + '/bundles/' : ' is removed for good'), '  Installed references and experiences made from them stay. A copy on the Product Experience Hub is a separate step.'], 'bundle ' + what + ' "' + where(file) + '"')) return;
  history((retire ? 'retired ' : 'deleted ') + (m ? label(m) : path.basename(file).replace(/-v(\d+)\.pxbundle$/i, ' version $1')) + '; sha256 ' + sha);
  if (retire) console.log('Retired: ' + archive(file, 'bundles/' + path.basename(path.dirname(file)))); else { fs.rmSync(file); console.log('Deleted: ' + where(file)); }
}

function bundle() {
  const [what, x] = pos;
  if (what === 'list') list(); else if (what === 'inspect') inspect(x); else if (what === 'create') create(x); else if (what === 'import') importBundles(x);
  else if (what === 'approve') approveBundle(x); else if (what === 'retire' || what === 'delete') remove(x, what);
  else die('usage: factory.js bundle list | inspect <bundle> [--preview] | create <id> --items a,b --title "…" | import [<bundle>] [--replace all|a,b | --keep] | approve <bundle> | retire <bundle> | delete <bundle>');
}

// ---- sync: everything in the inbox that installs by itself, then what waits for the user, then whether all is ready ----
function sync() {
  const K = require('./knowledge.js'), RT = require('../platform/knowledge.js'), WS = require('./workspace.js');
  console.log('1. Knowledge Packages');
  if (K.waiting().length && !RT.ready()) console.log('- waiting: ' + K.waiting().join(', ') + '. They need the knowledge runtime: install uv and run factory.js setup (docs/user/INSTALL.md)'); else K.install();
  console.log('\n2. Reference Bundles'); importBundles();
  console.log('\n3. Recordings and other files in the inbox'); WS.commands.inbox();
  console.log('\n4. Readiness'); ready();
}
function ready() {
  const S = require('./setup.js'), r = S.health(), L = require('../library/library.js'), by = new Map();
  for (const e of L.entries()) for (const p of e.platforms.length ? e.platforms : [{ id: 'unknown' }]) { const x = by.get(p.id) || { demo: 0, guide: 0 }; x[e.kind]++; by.set(p.id, x); }
  const ECO = require('../platform/ecosystems.js');
  for (const [p, n] of by) console.log('- ' + ECO.title(p) + ': ' + n.demo + ' Reference Demo(s), ' + n.guide + ' Guide Reference(s)');
  if (!by.size) console.log('- The library is empty: put a Reference Bundle into ' + where(PATHS.bundleInbox()) + '/ (or a recording into inbox/demos/ or inbox/guides/).');
  for (const i of r.info.filter(x => /^Knowledge Bases|^Chromium/.test(x))) console.log('- ' + i);
  if (r.warnings.length) console.log('- ' + r.warnings.length + ' warning(s): factory.js doctor');
  console.log(r.errors.length ? '\nNot ready:\n- ' + r.errors.join('\n- ') : by.size ? '\nReady: ask for a demo or a guide in your own words.' : '\nThe installation is ready; it needs content.');
  if (r.errors.length) process.exitCode = 1;
}

module.exports = { commands: { bundle, sync }, sync };
