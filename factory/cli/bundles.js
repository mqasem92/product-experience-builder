'use strict';
/**
 * Factory CLI: reference bundles (library/bundle.js; docs/contracts/bundle.md, docs/user/BUNDLE-GUIDE.md) and the inbox sync. All local: nothing
 * here uses the network; publishing on the Product Experience Hub is done by the assistant (skill bundle-management).
 *
 *   sync                                           installs the waiting knowledge packages and bundles, lists waiting recordings, checks the workspace
 *   bundle list                                    installed bundles, removed ones, and the bundle files here: yours, received, waiting in the inbox
 *   bundle inspect <bundle> [--preview]            contents, check, privacy review, what it would do here; --preview: its pages (nothing is imported)
 *   bundle create <id> [--items a,b] [--add a] [--remove b] [--title "…"] [--description "…"] [--after N] [--reviewed]   a new bundle; an
 *          existing id (made here or installed here): its next version, after the highest version known here and --after N (the Hub's);
 *          the plan lists the pages to look at; --reviewed with the approval records the privacy review
 *   bundle import [<bundle>] [--replace all|a,b | --keep]   one bundle, or all in the inbox: the library follows it (D-P29): new and updated
 *          references are installed, those no longer in it archived; only yours (made or changed here) or another bundle's version wait:
 *          --replace takes the bundle's version, --keep keeps yours and finishes
 *   bundle approve <bundle>                        a received bundle → bundles/<product>/
 *   bundle reviewed <bundle>                       records the privacy review of a bundle file (the user looked at its pages)
 *   bundle retire <bundle> · bundle delete <bundle>         the bundle file: set aside in archive/ · removed for good (installed references stay)
 *   bundle remove <installed bundle> [--keep] [--delete] · bundle restore <bundle>   what it installed leaves the library (archived; --delete:
 *          for good; --keep keeps those you changed; others' and yours stay) · back again
 *   library remove <reference> [--delete] · library restore <reference>   (cli/workspace.js) one reference out of the library, or back
 *
 * create, import --replace, approve, reviewed, retire, delete and remove first show their plan and its code, and change nothing. The user approves the plan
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
  if (isBundle(name) && fs.existsSync(path.resolve(ROOT, name))) return path.resolve(ROOT, name);   // a workspace path, as plans print them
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
  const R = B.installed(), had = [R.bundles[id], R.removed_bundles[id]].filter(Boolean).map(e => e.version);   // installed here (D-P29)
  return Math.max(0, ...log, ...had, +opt.after || 0, ...all.map(f => B.FILE.exec(f)).filter(m => m && m[1] === id).map(m => +m[2]));
}
// the privacy review of one bundle file, as the history records it (bundle reviewed, or create --reviewed) → the line, or null
function reviewOf(m, sha) { const h = fs.existsSync(HISTORY()) ? fs.readFileSync(HISTORY(), 'utf8') : ''; return h.split('\n').find(l => l.includes('privacy reviewed ' + label(m) + '; sha256 ' + sha)) || null; }
// the pages of a package, written for a person to look at → their paths
function previewPages(b) {
  const m = b.manifest, dir = PATHS.cache('bundle', 'preview', m.id + '-v' + m.version); fs.rmSync(dir, { recursive: true, force: true });
  return m.items.map(i => { const k = B.kindOf(i.id), page = k === 'demos' ? 'demo.html' : 'guide.html', f = path.join(dir, B.nameOf(i.id) + '.' + page); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, b.data('items/' + k + '/' + B.nameOf(i.id) + '/' + page)); return f; });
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
  // the latest version known here: a file of yours, or the version installed from the Hub (D-P29: the next version can be made anywhere)
  const mine = before ? attempt(() => B.open(before.file)).manifest : null, inst = B.installed().bundles[id], was = inst && !inst.rebuilt && (!mine || inst.version > mine.version) ? { id, ...inst } : mine, old = was ? was.items.map(i => i.id) : [];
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
  if (!opt.approve) lines.push('  Pages to look at before approving (names or data of real people):', ...previewPages(b).map(f => '  - ' + f), '  When the user approves after looking at them, add --reviewed: the privacy review is recorded with it.');
  if (!approved(b.sha.slice(0, 8), lines, process.argv.slice(2).filter(a => a !== '--reviewed').map(a => /[\s"]/.test(a) ? '"' + a + '"' : a).join(' '))) return;
  fs.mkdirSync(path.dirname(target), { recursive: true }); if (fs.existsSync(target)) die(where(target) + ' exists: nothing was overwritten');
  fs.renameSync(draft, target); fs.rmSync(path.dirname(draft), { recursive: true, force: true });
  history('created ' + label(m) + ': ' + m.items.map(i => i.id).join(', ') + '; sha256 ' + b.sha);
  if (opt.reviewed) history('privacy reviewed ' + label(m) + '; sha256 ' + b.sha);
  console.log('Created ' + where(target) + '\nsha256 ' + b.sha + (opt.reviewed ? '\nPrivacy review recorded.' : ''));
}

// ---- inspect, list ----
function checked(file) {   // the whole bundle, checked in a workspace of its own → { b, E, remarks }
  let b; try { b = B.open(file); } catch (e) { return { E: [e.message], remarks: [] }; }
  const stage = B.scratch('inspect');
  try { b.unpack(stage); return { b, E: B.validate(stage), remarks: B.remarks(stage) }; } finally { fs.rmSync(stage, { recursive: true, force: true }); }
}
const STATUS = { new: 'new here', same: 'already here, identical', update: 'here in an earlier version: updated', replace: 'here in another version', declined: 'you removed it: not installed (library restore brings it back)', unresolved: 'cannot be installed here' };
const sharedBy = x => x.shared && x.shared.length ? ', the version here comes with ' + x.shared.join(', ') : '';
function describe(b, P) {
  const m = b.manifest;
  return [label(m) + ', "' + m.title + '"' + (m.description ? '\n  ' + m.description : ''), '  Products: ' + CL.label(m.products) + ' · made ' + m.created + ' · needs Product Experience Builder ' + m.engine.minimum + (m.knowledge.length ? ' · recommended Knowledge Bases: ' + m.knowledge.join(', ') : ''), '  References:',
    ...m.items.map(i => { const x = P.items.find(y => y.id === i.id); return '  - ' + i.id + ': ' + i.title + ' (' + STATUS[x.status] + (x.local ? ', ' + x.local : '') + sharedBy(x) + (x.why ? ': ' + x.why : '') + ')'; }),
    ...P.withdraw.map(x => '  - ' + x.id + ': no longer in the bundle (' + (x.local ? 'yours, ' + x.local + ': waits for a decision' : 'archived when it is installed') + ')'),
    ...P.kept.map(x => '  - ' + x.id + ': no longer in the bundle, stays (also in ' + x.also.join(', ') + ')'),
    ...(P.older ? ['  You have version ' + P.older + ' of it, which is newer: installing it changes nothing'] : P.clash ? ['  ' + P.clash] : P.previous ? ['  Installed here: version ' + P.previous] : []),
    '  ' + mb(b.size) + ' · sha256 ' + b.sha];
}
function inspect(name) {
  const file = find(name), r = checked(file);
  if (!r.b) die(path.basename(file) + ': ' + r.E.join('; '));
  console.log(describe(r.b, B.plan(r.b)).join('\n'));
  console.log(r.E.length ? '\nProblems:\n- ' + r.E.join('\n- ') : '\nCheck passed.');
  if (r.remarks.length) console.log('Please look at:\n- ' + r.remarks.join('\n- '));
  const rv = reviewOf(r.b.manifest, r.b.sha); console.log(rv ? 'Privacy reviewed: ' + rv.replace(/^- /, '') : 'Privacy review: not recorded (bundle reviewed, after the user looked at the pages)');
  if (opt.preview) console.log('\nPages (open them in a browser):\n' + previewPages(r.b).map(f => '- ' + f).join('\n'));
  if (r.E.length) process.exitCode = 1;
  else if (path.dirname(file) === PATHS.bundles(INCOMING)) console.log('\nProposed: approve it → ' + where(PATHS.bundles(B.folderOf(r.b.manifest), path.basename(file))) + ' (factory.js bundle approve "' + path.basename(file) + '"), and publish it if the user wants.');
}
function list() {
  fs.mkdirSync(PATHS.bundles(INCOMING), { recursive: true });
  const all = [...local().filter(x => x.place !== INCOMING), ...local().filter(x => x.place === INCOMING), ...waiting()];
  const R = B.installed(), inst = Object.entries(R.bundles), gone = Object.entries(R.removed_bundles), out = Object.entries(R.removed);
  if (inst.length) console.log('Installed bundles\n' + inst.map(([id, e]) => '- ' + id + ' version ' + e.version + ': ' + e.title + '\n  ' + e.items.map(i => i.id + (fs.existsSync(PATHS.resolveId(i.id)) ? '' : ' (not here)')).join(', ')).join('\n') + '\n');
  if (gone.length) console.log('Removed bundles (bundle restore brings them back)\n' + gone.map(([id, e]) => '- ' + id + ' version ' + e.version + ': ' + e.title + ' (removed ' + e.removed + (e.permanent ? ', for good' : '') + ')').join('\n') + '\n');
  if (out.length) console.log('Removed references, in the archive (library restore brings one back)\n' + out.map(([id, e]) => '- ' + id + ' (' + e.date + ', ' + (e.by === 'you' ? 'removed by you' : 'no longer in ' + e.bundles.join(', ')) + ')').join('\n') + '\n');
  if (!all.length) console.log('Bundles you made or received: none. Received from a contributor: put it into ' + where(PATHS.bundles(INCOMING)) + '/; to install: into ' + where(PATHS.bundleInbox()) + '/.');
  let last = null;
  for (const { place, file } of all) {
    if (place !== last) console.log((last ? '\n' : '') + (place === 'inbox' ? 'Waiting to be installed (inbox/bundles/)' : place === INCOMING ? 'Received, to be reviewed (bundles/incoming/)' : 'bundles/' + place + '/')); last = place;
    try { const b = B.open(file), m = b.manifest; console.log('- ' + label(m) + ': ' + m.title + ' (' + m.items.length + ' reference(s), ' + mb(b.size) + (place !== 'inbox' && place !== INCOMING ? ', privacy ' + (reviewOf(m, b.sha) ? 'reviewed' : 'review not recorded') : '') + ')'); } catch (e) { console.log('- ' + path.basename(file) + ': ' + e.message); }
  }
}

// ---- import ----
// one bundle → true when nothing about it waits any more
function importOne(file) {
  const name = path.basename(file); let b, P;
  try { b = B.open(file); P = B.plan(b); } catch (e) { console.log('- ' + name + ': NOT imported: ' + e.message + '\n  The file stays where it is.'); process.exitCode = 1; return false; }
  const m = b.manifest, done = () => { if (path.dirname(file) === PATHS.bundleInbox()) console.log('  File → ' + archive(file, 'bundles')); return true; };
  if (P.older) { console.log(label(m) + ', "' + m.title + '"\n  Skipped: you have version ' + P.older + ', which is newer. Nothing was changed.'); return done(); }
  if (P.clash) { console.log('- ' + name + ': NOT imported: ' + P.clash + '.\n  The file stays where it is.'); process.exitCode = 1; return false; }
  const want = opt.replace === undefined ? [] : str(opt.replace) === 'all' ? P.waiting.map(x => x.id) : csv(opt.replace).map(referenceId), no = want.filter(id => !P.waiting.some(x => x.id === id));
  if (no.length) die('not waiting for a decision in ' + name + ': ' + no.join(', '));
  let replace = [];
  if (want.length) {
    const unit = P.waiting.filter(x => want.includes(x.id) || (x.rec && P.worlds.get(x.rec) === 'replace' && P.waiting.some(y => want.includes(y.id) && y.rec === x.rec)));
    const code = sha256(P.code + unit.map(x => x.id).join()).slice(0, 8), uses = x => x.used_by && x.used_by.length ? '\n      used by ' + x.used_by.join(', ') + ': they keep the version they were made from and can still be rebuilt' : '';
    if (!approved(code, ['Take the version of ' + label(m) + ':', ...unit.map(x => '  - ' + x.id + (x.status === 'withdraw' ? ': no longer in the bundle, YOURS was ' + x.local + ': archived' : (x.exists ? '' : ' (new; it comes with the others)') + (x.local ? ' (YOURS was ' + x.local + ')' : x.note ? ' (' + x.note + ')' : '') + sharedBy(x)) + uses(x)),
      '  What is replaced or archived goes to ' + where(path.join(ROOT, 'archive', today())) + '/. Nothing is deleted.'], 'bundle import "' + where(file) + '" --replace ' + (str(opt.replace) === 'all' ? 'all' : '"' + want.join(',') + '"'))) return false;
    replace = want;
  }
  if (P.items.some(x => x.status === 'new' || x.status === 'update') || replace.length) console.log('Importing ' + label(m) + ' (checking its references first; the first time takes about a minute per guide) …');
  let r; try { r = B.install(b, P, replace); } catch (e) { console.log('- ' + name + ': NOT imported: ' + e.message + '\n  The file stays where it is.'); process.exitCode = 1; return false; }
  const handled = [...r.installed, ...r.updated, ...r.replaced, ...r.withdrawn], left = P.waiting.filter(x => !handled.includes(x.id)), un = P.items.filter(x => x.status === 'unresolved'), same = P.items.filter(x => x.status === 'same');
  console.log(label(m) + ', "' + m.title + '"' + (P.previous && P.previous < m.version ? ' (version ' + P.previous + ' was here)' : ''));
  const say = (what, l) => { if (l.length) console.log('  ' + what + ': ' + l.join(', ')); };
  const usedBy = ids => [...new Set([...P.items, ...P.withdraw].filter(x => ids.includes(x.id)).flatMap(x => x.used_by || []))];
  say('Imported', r.installed); say('Updated', r.updated); say('Replaced', r.replaced); say('Removed, no longer in the bundle (archived; library restore brings one back)', r.withdrawn);
  say('Stays, also in another bundle', P.kept.map(x => x.id + ' (' + x.also.join(', ') + ')')); say('Not installed, you removed it (library restore brings it back)', P.items.filter(x => x.status === 'declined').map(x => x.id));
  say('Skipped, already here and identical', same.map(x => x.id + (x.note ? ' (' + x.note + ')' : ''))); say('Business world added', (r.worlds || []).filter(w => !P.items.some(x => x.rec === w && x.status !== 'same')));
  say('Your experiences keep the version they were made from', usedBy([...r.updated, ...r.replaced, ...r.withdrawn]));
  if (left.length) { console.log('  Waiting for a decision (yours, or another bundle\'s version is here):'); for (const x of left) console.log('  - ' + x.id + (x.status === 'withdraw' ? ': no longer in the bundle; yours was ' + x.local : x.local ? ': yours was ' + x.local : x.note ? ': ' + x.note : '') + sharedBy(x) + (x.used_by && x.used_by.length ? ' · used by ' + x.used_by.join(', ') : '')); }
  if (un.length) { console.log('  Unresolved (not installed; nothing here is incomplete):'); for (const x of un) console.log('  - ' + x.id + ': ' + x.why); }
  if (r.replaced.length) history('imported ' + label(m) + ', replacing ' + r.replaced.join(', '));
  if (r.updated.length || r.withdrawn.length) history('imported ' + label(m) + (r.updated.length ? ', updated ' + r.updated.join(', ') : '') + (r.withdrawn.length ? ', archived (no longer in it) ' + r.withdrawn.join(', ') : ''));
  const open = left.length + un.length > 0;
  if (open && !opt.keep) { console.log('  Ask the user: ' + (left.length ? 'take the bundle\'s version (bundle import "' + where(file) + '" --replace all), or ' : '') + 'keep what is here and finish (bundle import "' + where(file) + '" --keep).'); return false; }
  B.finish(m);
  return done();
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

// the privacy review of a bundle file: the user looked at its pages (no names or data of real people) → one line of the history
function reviewed(name) {
  const file = find(name), b = attempt(() => B.open(file)), m = b.manifest;
  if (reviewOf(m, b.sha)) { console.log('Already recorded: ' + reviewOf(m, b.sha).replace(/^- /, '')); return; }
  if (!approved(sha256('reviewed' + b.sha).slice(0, 8), ['Record the privacy review of ' + label(m) + ', "' + m.title + '" (sha256 ' + b.sha.slice(0, 12) + '…):', '  the user looked at its pages and found no names or data of real people that should not leave.', '  Pages:', ...previewPages(b).map(f => '  - ' + f)], 'bundle reviewed "' + where(file) + '"')) return;
  history('privacy reviewed ' + label(m) + '; sha256 ' + b.sha); console.log('Privacy review recorded for ' + label(m) + '.');
}

// ---- removing and restoring installed content (D-P29) ----
const usesLine = x => x.used_by.length ? ' · used by ' + x.used_by.join(', ') + ': they keep their own copy' : '';
// what an installed bundle put into the library leaves it; references another installed bundle delivers, and those made here, stay
function removeBundle(id) {
  const R = B.installed(), e = R.bundles[id]; if (!e) die('no installed bundle "' + id + '" (factory.js bundle list)' + (R.removed_bundles[id] ? ': it was removed; bundle restore ' + id + ' brings it back' : ''));
  const go = [], stay = [];
  for (const i of e.items) {
    if (!fs.existsSync(PATHS.resolveId(i.id))) continue;
    const also = B.listedBy(R, i.id, id); if (also.length) { stay.push(i.id + ': also in ' + also.join(', ')); continue; }
    const here = B.identityOf(i.id), own = B.ownership(i.id, here);
    if (own === 'made in this workspace' || (own && opt.keep)) { stay.push(i.id + ': yours (' + own + ')'); continue; }
    go.push({ id: i.id, here, own, used_by: LIB().dependents(i.id) });
  }
  const forGood = !!opt.delete, lines = ['Remove the bundle ' + id + ' version ' + e.version + ', "' + e.title + '" from the library' + (forGood ? ', FOR GOOD' : '') + ':',
    ...go.map(x => '  - ' + x.id + (x.own ? ' (YOURS, ' + x.own + '; --keep keeps it)' : '') + usesLine(x)), ...stay.map(s => '  - stays: ' + s),
    forGood ? '  The references are deleted and cannot be restored (only by installing the bundle again).' : '  The references go to the archive: bundle restore ' + id + ' brings them back.', '  The bundle file and the Product Experience Hub do not change.'];
  if (!approved(sha256(JSON.stringify(['remove-bundle', id, go.map(x => [x.id, x.here]), forGood])).slice(0, 8), lines, 'bundle remove ' + id + (opt.keep ? ' --keep' : '') + (forGood ? ' --delete' : ''))) return;
  attempt(() => B.remove(go, { by: 'you', bundles: [id], bundle: id, permanent: forGood }));
  history('removed ' + id + ' version ' + e.version + ' from the library' + (forGood ? ' for good' : '') + (go.length ? ': ' + go.map(x => x.id).join(', ') : ''));
  console.log('Removed ' + id + ' from the library' + (go.length ? ': ' + go.map(x => x.id).join(', ') : '') + (stay.length ? '\nStays: ' + stay.join('; ') : ''));
}
function restoreBundle(id) {
  const R = B.installed(), e = R.removed_bundles[id]; if (!e) die(R.bundles[id] ? id + ' is installed' : 'no removed bundle "' + id + '" (factory.js bundle list)');
  const ids = Object.keys(R.removed).filter(r => R.removed[r].by === 'you' && R.removed[r].bundles.includes(id)), done = [], no = [];
  for (const r of ids) { try { if (B.restore(r)) done.push(r); } catch (x) { no.push(x.message); } }
  const S = B.installed(), { removed, permanent, ...entry } = S.removed_bundles[id]; S.bundles[id] = entry; delete S.removed_bundles[id]; B.saveInstalled(S);
  const missing = entry.items.map(i => i.id).filter(r => !fs.existsSync(PATHS.resolveId(r)));
  history('restored ' + id + ' version ' + entry.version + (done.length ? ': ' + done.join(', ') : ''));
  console.log('Restored ' + id + ' version ' + entry.version + (done.length ? ': ' + done.join(', ') : '') + (no.length ? '\nNot restored: ' + no.join('; ') : '') + (missing.length ? '\nNot in the library: ' + missing.join(', ') + ' (removed for good: install the bundle again to get them)' : ''));
}
const LIB = () => require('../library/library.js');
// one reference (library remove|restore): a bundle that delivers it does not bring it back with a later version, until it is restored
function reference(what, name) {
  if (!name) die('which reference? factory.js library ' + what + ' <reference> (factory.js library)');
  if (what === 'restore') { const id = B.kindOf(name) ? name : ['demos', 'guides'].map(k => B.idFor(k, name)).find(i => B.installed().removed[i]) || referenceId(name); const at = attempt(() => B.restore(id)); history('restored ' + id); console.log(at ? 'Restored ' + id + ' → ' + at : id + ' was removed for good: it is no longer held back, and installing its bundle again brings it.'); return; }
  const id = referenceId(name), R = B.installed(), here = B.identityOf(id), x = { id, here, used_by: LIB().dependents(id) }, by = Object.keys(R.bundles).filter(b => R.bundles[b].items.some(i => i.id === id)), forGood = !!opt.delete;
  const lines = ['Remove ' + id + ' from the library' + (forGood ? ', FOR GOOD' : '') + ':' + usesLine(x), ...(by.length ? ['  It came with ' + by.join(', ') + ': their later versions do not bring it back' + (forGood ? '.' : ' until you restore it.')] : []),
    forGood ? '  It is deleted and cannot be restored' + (by.length ? ' (only by installing ' + by.join(', ') + ' again).' : '.') : '  It goes to the archive: library restore ' + B.nameOf(id) + ' brings it back.'];
  if (!approved(sha256(JSON.stringify(['remove', id, here, forGood])).slice(0, 8), lines, 'library remove ' + id + (forGood ? ' --delete' : ''))) return;
  attempt(() => B.remove([x], { by: 'you', bundles: by, permanent: forGood }));
  if (forGood && by.length) { const S = B.installed(); S.removed[id] = { at: null, from: null, date: today(), by: 'you', bundles: by, permanent: true }; B.saveInstalled(S); }   // still declined by those bundles
  history('removed ' + id + ' from the library' + (forGood ? ' for good' : '')); console.log('Removed ' + id + (forGood ? ' for good.' : ' (archived).'));
}

function bundle() {
  const [what, x] = pos;
  if (what === 'list') list(); else if (what === 'inspect') inspect(x); else if (what === 'create') create(x); else if (what === 'import') importBundles(x);
  else if (what === 'approve') approveBundle(x); else if (what === 'reviewed') reviewed(x); else if (what === 'retire' || what === 'delete') remove(x, what);
  else if (what === 'remove') removeBundle(x); else if (what === 'restore') restoreBundle(x);
  else die('usage: factory.js bundle list | inspect <bundle> [--preview] | create <id> [--items a,b] [--add a] [--remove b] [--title "…"] [--description "…"] [--after N] [--reviewed] | import [<bundle>] [--replace all|a,b | --keep] | approve <bundle> | reviewed <bundle> | retire <bundle> | delete <bundle> | remove <installed bundle> [--keep] [--delete] | restore <bundle>');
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
  if (!by.size) console.log('- The library is empty: `get` lists the published Reference Bundles (`get bundle <id>` installs one), or put a bundle into ' + where(PATHS.bundleInbox()) + '/ or a recording into inbox/demos/ or inbox/guides/.');
  for (const i of r.info.filter(x => /^Knowledge Bases|^Chromium/.test(x))) console.log('- ' + i);
  if (r.warnings.length) console.log('- ' + r.warnings.length + ' warning(s): factory.js doctor');
  console.log(r.errors.length ? '\nNot ready:\n- ' + r.errors.join('\n- ') : by.size ? '\nReady: ask for a demo or a guide in your own words.' : '\nThe installation is ready; it needs content.');
  if (r.errors.length) process.exitCode = 1;
}

module.exports = { commands: { bundle, sync }, sync, importBundles, reference, lastVersion };
