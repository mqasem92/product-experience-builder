'use strict';
/**
 * Implementation Playbook: the forms of a step's content that more than one module reads (contract section 3).
 *
 *   actText(a)          an action's instruction text: the string itself, or a command action's `do`
 *   isCommand(a)        a command action: { do, cmd, where, params: [ { name, means } ] }
 *   pathOf(text)        { choice, option } of a leading "?choice=option:" (an implementation path), or null
 *   pathsOf(text)       every leading path: "?runtime=new: ?agent-os=linux: …" holds when both hold
 *   unpath(text)        the text without its path prefixes
 *   whenOf(x)           { choice, option } of a note's or prerequisite's `when: "choice=option"`, or null
 *   verifyList(v)       a step's verify as a list (a string, or one line per path)
 *   choicesOf(pb)       every declared implementation choice: Map id -> { task, choice }
 *   capsTokens(cmd)     the UPPER_CASE words of a command (a placeholder is declared in params; quality warns on the others)
 *   ACTIVITIES          the activity of a step (PLAYBOOK-46): assess, design, configure, setup, validate, operate
 *   refsIn(text)        the targets of the {ref:ID} or {ref:ID|text} cross-references of a text (PLAYBOOK-48)
 *   refTarget(pb, id)   what a cross-reference points at: { kind: 'task'|'step'|'deliverable', task, applicable } or null
 *
 * The theme (runtime/themes/playbook/theme.js) reads the same forms in the browser; keep them in step.
 */
const PATH = /^\?([a-z][a-z0-9-]*)=([a-z][a-z0-9-]*):\s*/i;
const WHEN = /^([a-z][a-z0-9-]*)=([a-z][a-z0-9-]*)$/i;

const isCommand = a => !!a && typeof a === 'object' && !Array.isArray(a);
const actText = a => typeof a === 'string' ? a : isCommand(a) ? String(a.do == null ? '' : a.do) : '';
const pathsOf = s => { let x = String(s == null ? '' : s), m; const out = []; while ((m = PATH.exec(x))) { out.push({ choice: m[1], option: m[2] }); x = x.slice(m[0].length); } return out; };
const pathOf = s => pathsOf(s)[0] || null;
const unpath = s => { let x = String(s == null ? '' : s), m; while ((m = PATH.exec(x))) x = x.slice(m[0].length); return x; };
const whenOf = x => { const m = x && typeof x.when === 'string' ? WHEN.exec(x.when.trim()) : null; return m ? { choice: m[1], option: m[2] } : null; };
const verifyList = v => v == null ? [] : Array.isArray(v) ? v : [v];
const ACTIVITIES = ['assess', 'design', 'configure', 'setup', 'validate', 'operate'];
const refsIn = s => [...String(s == null ? '' : s).matchAll(/{ref:([^{}|]+)(?:\|[^{}]*)?}/g)].map(m => m[1].trim());
function refTarget(pb, id) {
  const T = (pb && pb.tasks) || {}, D = (pb && pb.deliverables) || {};
  if (T[id]) return { kind: 'task', task: id, applicable: !!T[id].applicable };
  const m = /^(.+)\.s(\d+)$/.exec(id);
  if (m && T[m[1]] && (T[m[1]].steps || []).some(x => x && x.id === id)) return { kind: 'step', task: m[1], applicable: !!T[m[1]].applicable };
  if (D[id] && T[D[id].task]) return { kind: 'deliverable', task: D[id].task, applicable: !!T[D[id].task].applicable };
  return null;
}
const capsTokens = cmd => [...new Set(String(cmd || '').match(/\b[A-Z][A-Z0-9]*_[A-Z0-9_]*[A-Z0-9]\b/g) || [])];

function choicesOf(pb) {
  const out = new Map();
  for (const [id, t] of Object.entries((pb && pb.tasks) || {})) for (const c of (t && t.applicable && t.choices) || []) if (c && c.id) out.set(c.id, { task: id, choice: c });
  return out;
}

module.exports = { PATH, WHEN, isCommand, actText, pathOf, pathsOf, unpath, whenOf, verifyList, choicesOf, capsTokens, ACTIVITIES, refsIn, refTarget };
