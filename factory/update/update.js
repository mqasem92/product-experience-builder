'use strict';
/**
 * The update of an installation (docs/contracts/update.md). Run by bootstrap.js from a temporary copy of the NEW version's factory/update/,
 * so an update is always applied by the updater it brings (older installations included). Node.js built-ins and Git only.
 *
 *   node update.js --installation <dir> --ref <remote ref> [--json] [--again "<command>"]   the plan; nothing changes. Ends with its code.
 *   … --apply --approve <code> --statement "<the user's words>" [--prefer new|mine] [--mine "<item>,…"] [--no-setup]
 *   … --undo                                                     back to the version before the last update, with the files as they were
 *
 * Fast-forward (a merge when the installation has commits of its own that merge cleanly). Local changes are kept: those the update does not
 * touch stay as they are; product concepts and services registered here are merged with the new version (merge.js); other files changed on
 * both sides are merged by Git when the changes do not overlap. Only an overlap, or a change on one side against a removal on the other, needs
 * the user's decision (--prefer, --mine). Every file the update changes or moves is first copied, as it was, to
 * <workspace>/archive/updates/<time>/ with a patch of all local changes; on any failure the files are put back. No branch, stash or reset.
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawnSync } = require('child_process');
const { git } = require('./git.js'), V = require('./versions.js'), MERGE = require('./merge.js');

const DATA = p => /^knowledge\/products\/[^/]+\/concepts\.json$/.test(p) ? 'concepts' : p === 'knowledge/ecosystems.json' ? 'registry' : null;
const DEPS = p => /^(package\.json|package-lock\.json|knowledge\/runtime\/)/.test(p);
const RESTART = p => /^(CLAUDE\.md|\.mcp\.json|\.claude\/)/.test(p);

function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (!a.startsWith('--')) { o._.push(a); continue; } const k = a.slice(2); if (['json', 'apply', 'undo', 'no-setup', 'force'].includes(k)) o[k] = true; else o[k] = argv[++i]; }
  return o;
}
const blob = (root, rev, p) => { const r = git(root, ['cat-file', 'blob', rev + ':' + p], { ok: true, buffer: true }); return r.status === 0 ? r.stdout : null; };
const str = b => b == null ? null : b.toString('utf8');
const readHere = (root, p) => { const f = path.join(root, p); return fs.existsSync(f) && fs.statSync(f).isFile() ? fs.readFileSync(f) : null; };
// a working file in the form Git stores it (line endings normalized by core.autocrlf or .gitattributes), for comparing and merging
const clean = (root, p, b) => { if (b == null || !b.includes(13)) return b; const oid = git(root, ['hash-object', '-w', '--stdin', '--path', p], { input: b }).trim(); return git(root, ['cat-file', 'blob', oid], { buffer: true }); };
const sameBuf = (a, b) => (a == null && b == null) || (a != null && b != null && Buffer.compare(a, b) === 0);
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
// retention: the newest KEEP update archives stay (the last one is what undo uses); older ones are removed after a successful update, as the plan says
const KEEP = 5, archives = dir => fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory() && /^\d{4}-\d{2}-\d{2}-/.test(e.name)).map(e => e.name).sort() : [];
const prune = dir => { for (const d of archives(dir).slice(0, -KEEP)) fs.rmSync(path.join(dir, d), { recursive: true, force: true }); };
const rev = (root, r) => git(root, ['rev-parse', '--verify', '--quiet', r + '^{commit}']).trim();
const ancestor = (root, a, b) => git(root, ['merge-base', '--is-ancestor', a, b], { ok: true }).status === 0;

function status(root) {
  const z = git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames']).split('\0').filter(Boolean);
  return z.map(e => ({ xy: e.slice(0, 2), path: e.slice(3) }));
}

// ---- analysis: what the update would do here; changes nothing ----
function analyze(root, ref, o = {}) {
  const A = { items: [], open: 0, notes: [], root }, B = V.branches(root), gitDir = path.resolve(root, git(root, ['rev-parse', '--git-dir']).trim());
  A.branch = B.branch; A.default = B.default;
  if (!B.branch) return { ...A, blocked: 'This installation is not on a branch (a specific commit is checked out). Ask the maintainer.' };
  if (B.branch !== B.default) return { ...A, blocked: 'This installation is on the branch "' + B.branch + '"; updates apply to "' + B.default + '". Switch back to it first, or ask the maintainer.' };
  for (const f of ['MERGE_HEAD', 'rebase-merge', 'rebase-apply', 'CHERRY_PICK_HEAD', 'REVERT_HEAD']) if (fs.existsSync(path.join(gitDir, f))) return { ...A, blocked: 'A Git operation is unfinished in this installation (' + f + '). Ask the maintainer.' };
  const repo = V.repository(root);
  if (!repo.ok) return { ...A, blocked: 'This installation fetches from ' + (repo.actual || 'no repository') + ", not from the Builder's repository (" + repo.expected + '). Nothing was changed; ask the maintainer.' };
  A.head = rev(root, 'HEAD'); A.target = rev(root, ref);
  if (!ancestor(root, A.target, 'refs/remotes/origin/' + B.default)) return { ...A, blocked: 'The version to install (' + A.target.slice(0, 12) + ") is not part of the Builder's published history (it may have been withdrawn). Nothing was changed; show the plan again." };
  A.from = V.entries(str(blob(root, 'HEAD', 'CHANGES.md')))[0] || null; A.to = V.entries(str(blob(root, A.target, 'CHANGES.md')))[0] || null;
  A.entries = V.newer(str(blob(root, 'HEAD', 'CHANGES.md')), str(blob(root, A.target, 'CHANGES.md')));
  if (A.head === A.target || ancestor(root, A.target, A.head)) return { ...A, current: true };
  A.ff = ancestor(root, A.head, A.target); A.result = A.target;
  if (!A.ff) {   // commits of this installation's own: merged when Git finds no conflict
    const r = git(root, ['merge-tree', '--write-tree', A.head, A.target], { ok: true });
    if (r.status !== 0) return { ...A, blocked: r.status === 1 ? 'This installation has its own commits that conflict with the new version. Nothing was changed; ask the maintainer (a problem report helps).' : 'Git could not compare the versions (Git 2.38 or newer is needed): ' + String(r.stderr).trim() };
    A.result = r.stdout.split('\n')[0].trim();
  }
  A.changed = git(root, ['diff', '--name-only', '-z', '--no-renames', A.head, A.result]).split('\0').filter(Boolean);
  const touched = new Set(A.changed);
  A.setup = A.changed.some(DEPS); A.restart = A.changed.some(RESTART); A.behind = +git(root, ['rev-list', '--count', A.head + '..' + A.target]).trim();
  const choose = key => (o.mine || []).some(m => m === key || key.startsWith(m + '#') || key.endsWith('#' + m)) ? 'mine' : o.prefer;
  for (const s of status(root)) {
    const p = s.path, base = blob(root, 'HEAD', p), raw = readHere(root, p), mine = clean(root, p, raw), theirs = blob(root, A.result, p), item = { path: p, untracked: s.xy === '??' };
    if (!touched.has(p)) { if (!item.untracked) A.items.push({ ...item, action: 'keep' }); continue; }
    item.mine = raw; item.base = base;   // the archive and "keep yours" use the file exactly as it is
    if (sameBuf(mine, theirs)) { A.items.push({ ...item, action: 'same', result: theirs }); continue; }
    const kind = DATA(p);
    if (kind && mine && theirs) {
      if (kind === 'concepts') {
        let r; try { r = MERGE.concepts(str(base), str(mine), str(theirs), id => choose(p + '#' + id)); } catch (e) { r = null; A.notes.push(p + ' could not be read as product concepts (' + e.message + '); merged as text'); }
        if (r) { A.open += r.open; A.items.push({ ...item, action: 'concepts', merge: r, result: r.text == null ? null : Buffer.from(r.text) }); continue; }
      } else {
        const r = MERGE.registry(str(base), str(mine), str(theirs));
        if (r) { A.items.push({ ...item, action: 'registry', merge: r, result: Buffer.from(r.text) }); continue; }
      }
    }
    if (base == null && mine != null && theirs != null) { A.items.push({ ...item, action: 'aside', result: theirs }); continue; }   // the new version adds a file where one of yours is
    let why = null, merged = null;
    if (mine == null) why = 'removed here, changed in the new version';
    else if (theirs == null) why = 'changed here, removed in the new version';
    else { const t = MERGE.text(root, str(base), str(mine), str(theirs)); if (t.clean) merged = Buffer.from(t.text); else why = 'changed here and in the new version at the same place'; }
    if (!why) { A.items.push({ ...item, action: 'merged', result: merged }); continue; }
    const c = choose(p); if (!c) A.open++;
    A.items.push({ ...item, action: 'conflict', why, choice: c || null, result: c === 'mine' ? raw : c === 'new' ? theirs : undefined });
  }
  A.code = crypto.createHash('sha256').update(JSON.stringify([A.head, A.target, A.items.map(i => [i.path, i.action, i.choice || null, i.mine ? crypto.createHash('sha1').update(i.mine).digest('hex') : null,
    i.merge?.conflicts?.map(c => [c.id, c.choice])])])).digest('hex').slice(0, 8);
  return A;
}

// ---- the plan, for the assistant to present (COMMUNICATION.md) ----
function describe(A, again) {
  const L = [];
  if (A.blocked) return ['Update not possible: ' + A.blocked];
  const v = e => e ? e.version + (e.title ? ' (' + e.title + ')' : '') : 'unknown';
  if (A.current) return ['Up to date: version ' + v(A.from) + '.'];
  L.push('New version: ' + v(A.to) + '. This installation: ' + v(A.from) + '.');
  if (A.entries.length) { L.push('', "What's new:"); for (const e of A.entries) L.push('  ' + e.version + '  ' + e.title + (e.action ? '  [Action needed: ' + e.action + ']' : '')); }
  else L.push('', "No announced changes (CHANGES.md has no new entry): improvements and fixes only.");
  L.push('', 'What happens:', '  - The Builder moves to the new version' + (A.ff ? '' : ', merged with the commits made in this installation (Git found no conflict)') + '. The workspace is not touched.');
  const by = a => A.items.filter(i => i.action === a);
  for (const i of by('concepts')) {
    const m = i.merge, parts = [m.kept.length && m.kept.length + ' kept from here', m.taken.length && m.taken.length + ' updated by the new version', m.combined.length && m.combined.length + ' combined'].filter(Boolean);
    L.push('  - Product concepts ' + i.path + ': merged with the new version' + (parts.length ? ' (' + parts.join(', ') + ')' : ''));
  }
  for (const i of by('registry')) L.push('  - Product registry: services registered here are kept (' + i.merge.kept.join(', ') + ')' + (i.merge.taken.length ? '; registered by the new version too: ' + i.merge.taken.join(', ') : ''));
  if (by('merged').length) L.push('  - Changed here and in the new version, at different places, combined: ' + by('merged').map(i => i.path).join(', '));
  if (by('keep').length) L.push('  - Local changes the update does not touch stay as they are: ' + by('keep').map(i => i.path).join(', '));
  if (by('aside').length) L.push('  - Set aside in the archive, because the new version adds a file at the same place: ' + by('aside').map(i => i.path).join(', '));
  if (A.items.some(i => i.action !== 'keep')) L.push('  - Every file that changes is first kept as it is now in the archive (archive/updates/), so nothing is lost.');
  if (A.setup) L.push('  - Afterwards setup runs, because the Builder\'s components changed (needs the internet; a few minutes).');
  if (A.restart) L.push('  - Afterwards Claude Code must be restarted: its instructions changed.');
  for (const n of A.notes) L.push('  - ' + n);
  const open = [];
  for (const i of by('concepts')) for (const c of i.merge.conflicts) open.push('  - concept ' + c.id + ' in ' + i.path + ': ' + c.why + (c.fields.length ? ' (' + c.fields.join(', ') + ')' : '') + (c.choice ? ' -> ' + (c.choice === 'mine' ? 'keep yours' : 'take the new version') : ''));
  for (const i of by('conflict')) open.push('  - ' + i.path + ': ' + i.why + (i.choice ? ' -> ' + (i.choice === 'mine' ? 'keep yours' : 'take the new version') : ''));
  if (open.length) {
    L.push('', (A.open ? 'Decision needed' : 'Decided') + ' (' + open.length + '):', ...open);
    if (A.open) L.push('  Choices: --prefer new (recommended: take the new version; yours stays in the archive) | --prefer mine (keep yours) | --mine "<concept id or file>,…" for single items');
  }
  L.push('', 'Plan code: ' + A.code + '. Nothing has been changed.');
  const old = archives(path.join(V.workspace(A.root), 'archive', 'updates')).slice(0, -(KEEP - 1));
  if (A.items.some(i => i.action !== 'keep') && old.length) L.push('Older update archives removed afterwards (the newest ' + KEEP + ' stay): ' + old.join(', '));
  L.push('To apply after the user approved: ' + again + ' --apply --to ' + A.target + ' --approve ' + A.code + ' --statement "<the user\'s words>"' + (A.open ? ' --prefer new|mine' : ''));
  return L;
}

// ---- apply ----
function apply(root, ref, o) {
  const A = analyze(root, ref, o);
  if (A.blocked || A.current) return { A };
  if (o.approve !== A.code) throw new Error('the plan changed since it was approved (its code is now ' + A.code + '): show it again and ask the user again. Nothing was changed.');
  if (!o.statement) throw new Error('--statement "<the user\'s answer, in their words>" is missing');
  if (A.open) throw new Error(A.open + ' decision(s) still open: add --prefer new|mine (or --mine for single items). Nothing was changed.');
  const d = new Date(), z = n => String(n).padStart(2, '0'), stamp = d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds());   // local time, as the user reads it
  const J = path.join(V.workspace(root), 'archive', 'updates', stamp), act = A.items.filter(i => i.action !== 'keep');
  fs.mkdirSync(path.join(J, 'before'), { recursive: true });
  for (const i of act) if (i.mine) { const f = path.join(J, 'before', i.path); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, i.mine); }
  const patch = git(root, ['diff', 'HEAD', '--binary'], { buffer: true }); if (patch.length) fs.writeFileSync(path.join(J, 'local-changes.patch'), patch);
  const record = { from: A.head, to: A.target, from_version: A.from, to_version: A.to, approved: o.statement, at: new Date().toISOString(), status: 'started',
    items: act.map(i => ({ path: i.path, action: i.action, existed: !!i.mine, choice: i.choice || undefined, concepts: i.merge?.conflicts?.length ? i.merge.conflicts.map(c => ({ id: c.id, choice: c.choice })) : undefined })) };
  const save = () => fs.writeFileSync(path.join(J, 'update.json'), JSON.stringify(record, null, 2) + '\n'); save();
  const restore = () => { for (const i of act) { const f = path.join(root, i.path); if (i.mine) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, i.mine); } else fs.rmSync(f, { force: true }); } };   // as it was: a file removed here stays removed
  try {
    for (const i of act) {   // back to this version's state, so that Git can move the files; their content is in the archive
      if (i.base != null) git(root, ['checkout', '--quiet', 'HEAD', '--', i.path]);
      else { git(root, ['rm', '--cached', '--quiet', '--ignore-unmatch', '--', i.path]); fs.rmSync(path.join(root, i.path), { force: true }); }
    }
    if (A.ff) git(root, ['merge', '--ff-only', '--quiet', A.target]);
    else { const who = git(root, ['config', 'user.email'], { ok: true }).status === 0 ? [] : ['-c', 'user.name=Product Experience Builder', '-c', 'user.email=update@localhost'];
      git(root, [...who, 'merge', '--no-edit', '--quiet', A.target]); }
  } catch (e) { restore(); record.status = 'failed: ' + e.message; save(); throw new Error('the update could not be applied, and nothing was changed: ' + e.message); }
  try {
    for (const i of act) {
      const f = path.join(root, i.path);
      if (i.result == null) { if (i.action === 'conflict' && fs.existsSync(f)) fs.rmSync(f); continue; }
      if (!sameBuf(readHere(root, i.path), i.result)) { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + '.update-tmp'; fs.writeFileSync(t, i.result); fs.renameSync(t, f); }
      if (DATA(i.path)) JSON.parse(fs.readFileSync(f, 'utf8'));
    }
  } catch (e) { restore(); record.status = 'new version installed; merging the local changes failed, they were put back as they were: ' + e.message; save(); throw new Error(record.status); }
  for (const r of record.items) { const b = readHere(root, r.path); r.result_sha = b ? sha(b) : null; }   // what the update wrote: undo recognizes later work by it
  record.status = 'done'; save();
  prune(path.dirname(J));
  const s = V.readState(root); V.writeState(root, { ...s, local: A.to, latest: A.to, new_entries: [], behind: 0, notified: V.key(A.to), checked_at: s.checked_at || new Date().toISOString() });
  return { A, journal: J };
}

// ---- undo: the version before the last update, with the files as they were before it ----
// Work done here since the update is never replaced silently: a file the update wrote that differs from what it wrote, or another local change to a
// file that differs between the two versions, stops the undo (nothing changes) and is named; --force keeps those files in after/ of the same archive
// folder first. Checks come first; if moving back fails, every file is put back as it was.
function undo(root, o = {}) {
  const dir = path.join(V.workspace(root), 'archive', 'updates'), last = fs.existsSync(dir) ? fs.readdirSync(dir).sort().reverse().find(d => { try { return JSON.parse(fs.readFileSync(path.join(dir, d, 'update.json'), 'utf8')).status === 'done'; } catch { return false; } }) : null;
  if (!last) throw new Error('no update to undo');
  const J = path.join(dir, last), R = JSON.parse(fs.readFileSync(path.join(J, 'update.json'), 'utf8'));
  if (rev(root, 'HEAD') !== R.to) throw new Error('this installation has changed since that update (it is no longer at the version it installed); nothing was changed. Ask the maintainer');
  const written = new Set(R.items.map(i => i.path)), between = new Set(git(root, ['diff', '--name-only', '-z', '--no-renames', R.from, R.to]).split('\0').filter(Boolean));
  const cur = p => { const b = readHere(root, p); return b ? sha(b) : null; };
  const later = R.items.filter(i => i.result_sha !== undefined && cur(i.path) !== i.result_sha).map(i => i.path);
  for (const s of status(root)) if (!written.has(s.path) && between.has(s.path)) later.push(s.path);
  if (later.length && !o.force) throw new Error('since the update, work was done here on: ' + later.join(', ') + '. Undoing would replace it, so nothing was changed. To undo anyway, keeping those versions in ' + path.join(J, 'after') + ': --undo --force');
  const touch = [...new Set([...written, ...later])], after = path.join(J, 'after'), now = new Map(touch.map(p => [p, readHere(root, p)]));
  for (const [p, b] of now) if (b) { const t = path.join(after, p); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, b); }
  const putBack = () => { for (const [p, b] of now) { const f = path.join(root, p); if (b) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); } else fs.rmSync(f, { force: true }); } };
  try {
    for (const p of touch) { if (blob(root, 'HEAD', p) != null) git(root, ['checkout', '--quiet', 'HEAD', '--', p]); else fs.rmSync(path.join(root, p), { force: true }); }
    git(root, ['reset', '--keep', '--quiet', R.from]);
  } catch (e) { putBack(); throw new Error('the undo could not be done, and nothing was changed: ' + e.message); }
  for (const i of R.items) { const f = path.join(root, i.path), b = path.join(J, 'before', i.path);
    if (i.existed) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(b, f); } else fs.rmSync(f, { force: true }); }
  R.status = 'undone'; R.kept_in_after = later; R.undone_at = new Date().toISOString(); fs.writeFileSync(path.join(J, 'update.json'), JSON.stringify(R, null, 2) + '\n');
  // a version from before the update check does not ignore its cache: leave no untracked file behind
  if (git(root, ['check-ignore', '-q', '.update-state.json'], { ok: true }).status !== 0) fs.rmSync(V.STATE(root), { force: true });
  else { const s = V.readState(root); V.writeState(root, { ...s, local: R.from_version }); }
  return R;
}

function main(argv) {
  const o = args(argv), root = path.resolve(o.installation || process.cwd()), ref = o.ref || 'refs/remotes/origin/main', again = o.again || 'node factory/factory.js update';
  o.mine = o.mine ? String(o.mine).split(',').map(s => s.trim()).filter(Boolean) : [];
  if (o.prefer && !['new', 'mine'].includes(o.prefer)) throw new Error('--prefer new or --prefer mine');
  if (o.undo) { const R = undo(root, o); const out = { undone: true, to_version: R.from_version, journal: R }; if (o.json) console.log(JSON.stringify(out, null, 2)); else console.log('Back to version ' + (R.from_version ? R.from_version.version + ' (' + R.from_version.title + ')' : R.from.slice(0, 7)) + '. The files the update had changed are as they were before it.'); return; }
  if (!o.apply) {
    const A = analyze(root, ref, o);
    if (o.json) console.log(JSON.stringify(summary(A), null, 2)); else console.log(describe(A, again).join('\n'));
    if (A.blocked) process.exitCode = 2; return;
  }
  const { A, journal } = apply(root, ref, o);
  if (A.blocked || A.current) { if (o.json) console.log(JSON.stringify(summary(A), null, 2)); else console.log(describe(A, again).join('\n')); if (A.blocked) process.exitCode = 2; return; }
  const engine = path.join(root, 'factory', 'factory.js'), ran = { setup: false };
  if (A.setup && !o['no-setup'] && fs.existsSync(engine)) { console.log('Running setup for the new components …'); ran.setup = spawnSync(process.execPath, [engine, 'setup'], { cwd: root, stdio: 'inherit' }).status === 0; }
  const out = { ...summary(A), applied: true, journal, setup_ran: ran.setup };
  if (o.json) { console.log(JSON.stringify(out, null, 2)); return; }
  console.log(['Updated to version ' + (A.to ? A.to.version + ' (' + A.to.title + ')' : A.target.slice(0, 7)) + '.',
    ...A.entries.filter(e => e.action).map(e => 'Action needed (' + e.version + '): ' + e.action),
    A.restart ? 'Restart Claude Code: its instructions changed.' : null,
    A.setup && !ran.setup ? 'Run setup: node factory/factory.js setup (the components changed).' : null,
    act(A) ? 'The files as they were before the update: ' + journal : null].filter(Boolean).join('\n'));
}
const act = A => A.items.some(i => i.action !== 'keep');
function summary(A) {
  return { blocked: A.blocked || null, current: !!A.current, branch: A.branch, from: A.from, to: A.to, target: A.target || null, entries: (A.entries || []).map(e => ({ version: e.version, title: e.title, action: e.action })),
    fast_forward: A.ff ?? null, setup: !!A.setup, restart: !!A.restart, open: A.open || 0, code: A.code || null, notes: A.notes,
    items: (A.items || []).map(i => ({ path: i.path, action: i.action, why: i.why, choice: i.choice || undefined, kept: i.merge?.kept, taken: i.merge?.taken, combined: i.merge?.combined, conflicts: i.merge?.conflicts })) };
}

if (require.main === module) try { main(process.argv.slice(2)); } catch (e) { console.error('ERROR: ' + e.message); process.exit(1); }
module.exports = { analyze, apply, undo, describe, main };
