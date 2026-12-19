'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Documentation lint (Phase 2A-6; docs/DOCS.md). Structure plus one automatic check, no approval steps:
//   1. every governed document states its type (standard, reference, state or record)
//   2. decision ids and lesson ids are unique; every lesson is absorbed (where) or open (and listed in CURRENT-STATE)
//   3. standard rule ids (<STANDARD>-<n>) are defined once; every rule id cited anywhere exists
//   4. links and named documents exist
//   5. no active instruction (standards, skills, agents, CLAUDE.md, state documents) points into docs/history/
//   6. every `factory.js <command>` named in active documents exists in the CLI
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..'), R = p => path.join(ROOT, ...p.split('/'));
const read = p => fs.readFileSync(R(p), 'utf8');
const ls = (d, re) => fs.existsSync(R(d)) ? fs.readdirSync(R(d)).filter(f => re.test(f)).map(f => d + '/' + f) : [];
const lsDeep = (d, re, out = []) => { if (!fs.existsSync(R(d))) return out; for (const e of fs.readdirSync(R(d), { withFileTypes: true })) { const p = d + '/' + e.name; if (e.isDirectory()) lsDeep(p, re, out); else if (re.test(e.name)) out.push(p); } return out; };

const STANDARDS = lsDeep('factory/standards', /\.md$/);
// docs/ by audience (docs/project/DOCS.md): every document outside docs/history/ is governed
const GOVERNED = [...lsDeep('docs', /\.md$/).filter(p => !p.startsWith('docs/history/')), ...STANDARDS];
const P = { state: 'docs/project/CURRENT-STATE.md', roadmap: 'docs/project/ROADMAP.md', decisions: 'docs/project/DECISIONS.md', lessons: 'docs/project/LESSONS-LEARNED.md' };
const AGENT_FILES = [...lsDeep('.claude/skills', /^SKILL\.md$/), ...ls('.claude/agents', /\.md$/), 'CLAUDE.md'];
const ACTIVE_ROOT = ['README.md', 'QUICK-START.md'].filter(f => fs.existsSync(R(f)));
const typeOf = p => { const m = /^Type: (standard|reference|state|record)\b/m.exec(read(p).split('\n').slice(0, 12).join('\n')); return m ? m[1] : null; };
const STEMS = STANDARDS.map(p => path.basename(p, '.md'));
const RULE_REF = new RegExp('\\b(' + STEMS.map(s => s.replace(/[-]/g, '\\-')).join('|') + ')-(\\d+)\\b', 'g');

test('docs: every governed document states its type', () => {
  const missing = GOVERNED.filter(p => !typeOf(p));
  assert.deepStrictEqual(missing, [], 'add "Type: standard|reference|state|record" near the top (docs/DOCS.md)');
  for (const p of STANDARDS) assert.strictEqual(typeOf(p), 'standard', p);
  for (const p of [P.state, P.roadmap]) assert.strictEqual(typeOf(p), 'state', p);
  for (const p of [P.decisions, P.lessons]) assert.strictEqual(typeOf(p), 'record', p);
});

test('docs: decision ids are unique', () => {
  const ids = [...read(P.decisions).matchAll(/^#{2,4} (D-[A-Z0-9.]+)\b/gm)].map(m => m[1]);
  assert.ok(ids.length > 0, 'decisions are headed "### D-<id>: <title>"');
  assert.deepStrictEqual(ids.filter((x, i) => ids.indexOf(x) !== i), []);
});

test('docs: standard rule ids are defined once and every cited rule id exists', () => {
  const defs = new Map();
  for (const p of STANDARDS) for (const m of read(p).matchAll(/\*\*([A-Z][A-Z-]*-\d+)\*\*/g)) { const stem = m[1].replace(/-\d+$/, ''); if (stem !== path.basename(p, '.md')) assert.fail(p + ': rule id ' + m[1] + ' belongs to ' + stem + '.md'); assert.ok(!defs.has(m[1]), 'rule id defined twice: ' + m[1]); defs.set(m[1], p); }
  assert.ok(defs.size > 0, 'standards number their rules: **WRITING-4** …');
  const bad = [];
  for (const p of [...GOVERNED, ...AGENT_FILES, ...ACTIVE_ROOT]) for (const m of read(p).matchAll(RULE_REF)) if (!defs.has(m[0])) bad.push(p + ': ' + m[0]);
  assert.deepStrictEqual(bad, [], 'cited rule ids that no standard defines');
});

test('docs: lessons are unique and each one is absorbed (where) or open (and listed in CURRENT-STATE)', () => {
  const t = read(P.lessons), blocks = t.split(/^(?=### L-\d+)/m).filter(b => /^### L-\d+/.test(b));
  assert.ok(blocks.length > 0, 'lessons are headed "### L-<n>: <title>"');
  const ids = blocks.map(b => /^### (L-\d+)/.exec(b)[1]);
  assert.deepStrictEqual(ids.filter((x, i) => ids.indexOf(x) !== i), []);
  const state = read(P.state), bad = [];
  for (const b of blocks) {
    const id = /^### (L-\d+)/.exec(b)[1], absorbed = /^\*\*Absorbed in:\*\* \S/m.test(b), open = /^\*\*Status:\*\* open\b/m.test(b);
    if (!/^\*\*Cause:\*\* \S/m.test(b)) bad.push(id + ': no **Cause:**');
    if (absorbed === open) bad.push(id + ': exactly one of **Absorbed in:** or **Status:** open');
    if (open && !new RegExp('\\b' + id + '\\b').test(state)) bad.push(id + ': open, but not listed in docs/CURRENT-STATE.md');
  }
  assert.deepStrictEqual(bad, []);
});

test('docs: links and named documents exist', () => {
  const bad = [];
  for (const p of [...GOVERNED, ...AGENT_FILES, ...ACTIVE_ROOT]) {
    const t = read(p), dir = path.dirname(R(p));
    for (const m of t.matchAll(/\]\(([^)#\s]+\.md)(#[^)]*)?\)/g)) if (!/^[a-z]+:/.test(m[1]) && !fs.existsSync(path.resolve(dir, m[1])) && !fs.existsSync(R(m[1]))) bad.push(p + ': link ' + m[1]);
    for (const m of t.matchAll(/(?<![\w/.-])((?:docs|factory\/standards)\/[\w./-]+?\.md)\b/g)) if (!fs.existsSync(R(m[1]))) bad.push(p + ': names ' + m[1]);
    // engine files and folders in code spans (records may name what existed then)
    if (typeOf(p) !== 'record') for (const m of t.matchAll(/`(factory\/[\w./-]+)`/g)) if (!fs.existsSync(R(m[1].replace(/[/.]+$/, '')))) bad.push(p + ': names ' + m[1]);
  }
  assert.deepStrictEqual(bad, []);
});

test('docs: no active instruction points into docs/history/', () => {
  const active = [...STANDARDS, ...AGENT_FILES, ...GOVERNED.filter(p => typeOf(p) === 'state')];
  assert.deepStrictEqual(active.filter(p => /(docs\/|\.\.\/)history\//.test(read(p))), [], 'history is read only when asked; state the rule in a standard instead');
});

test('docs: every factory.js command named in active documents exists', () => {
  const g = /const GROUP = \{([\s\S]*?)\};/.exec(read('factory/factory.js'));
  const cmds = new Set([...g[1].matchAll(/([a-z][a-z-]*)\s*:/g)].map(m => m[1]));
  const active = [...STANDARDS, ...AGENT_FILES, ...ACTIVE_ROOT, ...GOVERNED.filter(p => ['reference', 'state'].includes(typeOf(p)))], bad = [];
  // commands as written in code spans (`factory.js guide build …`, `node factory/factory.js status`); prose ("factory.js is …") is not a command
  for (const p of active) for (const span of read(p).matchAll(/`([^`\n]*)`/g)) for (const m of span[1].matchAll(/factory\.js ([a-z][a-z-]*)\b/g)) if (!cmds.has(m[1])) bad.push(p + ': factory.js ' + m[1]);
  assert.deepStrictEqual([...new Set(bad)], []);
});

test('docs: code embedded in built pages names no documentation path (moving a document never changes deliverables)', () => {
  const embedded = [...lsDeep('factory/runtime', /\.(js|css|json|html)$/), 'factory/demos/studio/studio.js'].filter(p => fs.existsSync(R(p)));
  assert.deepStrictEqual(embedded.filter(p => /\bdocs\/[A-Za-z]/.test(read(p))), [], 'cite a decision or contract by name, not by path');
});

// .gitattributes stores every file byte-exact (no line-ending conversion), so an editor that switches a file's line endings
// turns a small change into a whole-file diff. A text file is either all LF (the convention), or all CRLF and listed below
// (files that were CRLF before this check; converting them is a separate, whole-file change). Mixed endings always fail.
const CRLF_KNOWN = ['factory/cli/demos.js', 'factory/standards/demos/CUSTOMER-DEMO.md', 'docs/architecture/SOLUTION-GUIDE.md', 'docs/project/CURRENT-STATE.md',
  'docs/project/LESSONS-LEARNED.md', 'docs/project/ROADMAP.md', 'docs/user/USER-GUIDE.md', 'knowledge/methodologies/informatica/informatica-cdgc.md'];
test('text files keep one line-ending convention (byte-exact repository)', () => {
  const bad = [], EXT = /\.(js|json|md|css|html|txt|py|sh|yml|yaml)$/i;
  const judge = (abs, rel) => { const s = fs.readFileSync(abs, 'latin1'), crlf = (s.match(/\r\n/g) || []).length; if (!crlf) return;
    const lf = (s.match(/\n/g) || []).length; if (crlf !== lf) bad.push(rel + ': mixed (' + crlf + ' of ' + lf + ' lines CRLF)'); else if (!CRLF_KNOWN.includes(rel)) bad.push(rel + ': CRLF (the convention is LF)'); };
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (/^(node_modules|workspace|\.git|\.venv|bases|model|fixtures)$/.test(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (EXT.test(e.name)) judge(p, path.relative(ROOT, p).split(path.sep).join('/'));
  } };
  for (const d of ['factory', 'docs', 'knowledge', '.claude', 'tools']) if (fs.existsSync(R(d))) walk(R(d));
  for (const f of ['CLAUDE.md', 'README.md', 'QUICK-START.md', 'package.json']) if (fs.existsSync(R(f))) judge(R(f), f);
  assert.deepStrictEqual(bad, []);
});
