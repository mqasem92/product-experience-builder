'use strict';
/**
 * Product Experience Builder — guide writing checks (factory/standards/shared/WRITING.md), deterministic and product-neutral.
 * Used by Guide Reference validation (guides/guide.js: warnings) and the composed guide build
 * (guides/build-composed.js: errors for the titles the composition sets).
 *
 *   titleCase(s)           words that break Title Case (a lowercase word that is not a minor word, or a minor word first/last)
 *   sentenceCase(s, product) a problem description, or null (first letter capital; not written in Title Case)
 *   repeatsProduct(s, p)   the title repeats the product name
 *   newWords(t, original)  content words of t that the original does not have (a concise rewording keeps the meaning)
 *   stems(s)               content-word stems (for overlap checks)
 *   referenceWarnings(story, guide)   the WRITING.md checks of one Guide Reference (task, chapter, step and group titles)
 *
 * Words that already contain a capital or a digit (product names, acronyms, native UI labels) are never questioned.
 */
const MINOR = new Set('a an the and but or nor for so yet as at by in of off on per to up via from into onto with over than vs'.split(' '));
const PARTICLE = new Set('in up on off out over down'.split(' '));   // phrasal verbs: Sign In, Set Up (either case)
const GENERIC = new Set('a an the and or of to in on for with from by into your you its it this that new create add find open use set make'.split(' '));
const words = s => String(s || '').replace(/\*\*/g, '').split(/\s+/).filter(Boolean);
const bare = w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const fixed = w => /[\p{Lu}\p{N}]/u.test(w.slice(1)) || /\d/.test(w);           // iPhone, CDGC, BT-HR-017: official casing
const stem = w => { w = w.toLowerCase().replace(/[^a-z0-9]/g, ''); return w.replace(/ies$/, 'y').replace(/(ing|ed|es|s)$/, '').slice(0, 7); };

function titleCase(s) {
  const ws = words(s).map(bare).filter(Boolean), bad = [];
  ws.forEach((w, k) => {
    for (const part of w.split('-').filter(Boolean)) {
      if (fixed(part)) continue;
      const lower = part[0] === part[0].toLowerCase() && part[0] !== part[0].toUpperCase();
      const minor = MINOR.has(part.toLowerCase()) && k > 0 && k < ws.length - 1;
      if (lower && !minor) bad.push(part);
      if (!lower && minor && part !== part.toUpperCase() && !PARTICLE.has(part.toLowerCase())) bad.push(part);
    }
  });
  return bad;
}
function sentenceCase(s, product) {
  const own = new Set(words(product).map(bare).map(w => w.toLowerCase()));   // the product's own name keeps its capitals
  const ws = words(s).map(bare).filter(Boolean); if (!ws.length) return 'empty';
  if (ws[0][0] !== ws[0][0].toUpperCase()) return 'starts with a lowercase letter';
  const rest = ws.slice(1).filter(w => !MINOR.has(w.toLowerCase()) && !fixed(w) && !own.has(w.toLowerCase()));
  const caps = rest.filter(w => w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase());
  return caps.length >= 3 && caps.length / rest.length > 0.6 ? 'looks like Title Case (' + caps.join(', ') + '); use sentence case, keeping native UI labels as shown' : null;
}
const repeatsProduct = (s, p) => !!p && String(s || '').toLowerCase().includes(String(p).toLowerCase());
const stems = s => words(s).map(bare).filter(w => w && !GENERIC.has(w.toLowerCase())).map(stem).filter(Boolean);
function newWords(t, original) {
  const have = new Set(words(original).map(bare).map(stem));
  return words(t).map(bare).filter(w => w && !MINOR.has(w.toLowerCase()) && !have.has(stem(w)));
}

function referenceWarnings(story, guide) {
  const W = [], product = guide && guide.task && guide.task.product;
  const tc = (what, s) => { const b = titleCase(s); if (b.length) W.push('writing: ' + what + ' "' + s + '" should be Title Case (' + b.join(', ') + ')'); if (repeatsProduct(s, product)) W.push('writing: ' + what + ' "' + s + '" repeats the product name'); };
  const sc = (what, s) => { const p = sentenceCase(s, product); if (p) W.push('writing: ' + what + ' "' + s + '" ' + p); };
  tc('task title', story.title);
  for (const c of story.chapters || []) { tc('chapter title', c.title); for (const st of c.steps || []) if (st.title) sc('step title', st.title); }
  for (const g of (guide && guide.groups) || []) if (g.title) sc('group title', g.title);
  return W;
}
// ---- learner summaries (WRITING.md "Summaries"): introductions, transitions, completion, outcomes, achievements ----
const plainText = s => String(s || '').replace(/\*\*|`/g, '').trim();
const sentenceCount = s => (plainText(s).match(/[^.!?]+[.!?]+(\s|$)/g) || [plainText(s)].filter(Boolean)).length;
const wordCount = s => plainText(s).split(/\s+/).filter(Boolean).length;
// the scenario's sample values (names, descriptions, people, dates, chosen options) do not belong in summaries;
// only values of 4+ characters, matched as a whole phrase
function sampleHits(text, samples) {
  const t = ' ' + plainText(text).toLowerCase().replace(/[.,;:!?)](?=\s|$)/g, ' ').replace(/[^\p{L}\p{N}/.-]+/gu, ' ') + ' ';
  // an all-capitals sample (a technical or column name such as "NAME") matches only in capitals: "name" in prose is not it
  const caps = ' ' + plainText(text).replace(/[^\p{L}\p{N}_/.-]+/gu, ' ') + ' ';
  return [...new Set(samples)].filter(v => { const s = String(v || ''); if (/^[A-Z0-9_]{4,}$/.test(s)) return caps.includes(' ' + s + ' '); const n = s.toLowerCase().replace(/[^\p{L}\p{N}/.-]+/gu, ' ').trim(); return n.length >= 4 && t.includes(' ' + n + ' '); });
}
// narrating how the guide was made: recordings, references, examples kept apart, composition decisions
const MAKING = /\b(recording|recorded|captured?|screenshots?|guide references?|this reference|its own example|separate examples?|example data|not (related|linked) to the \w+ you (just )?created|composed|composition)\b/i;
// a guide title that strings task titles together instead of naming the collective learning objective
function concatenates(title, taskTitles) {
  const have = new Set(stems(title));
  return taskTitles.filter(tt => { const k = stems(tt); return k.length && k.every(w => have.has(w)); }).length >= 2;
}
module.exports = { titleCase, sentenceCase, repeatsProduct, newWords, stems, referenceWarnings, MINOR, sentenceCount, wordCount, sampleHits, MAKING, concatenates };
