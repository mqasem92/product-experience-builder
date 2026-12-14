'use strict';
/**
 * Business content checks (factory/standards/shared/BUSINESS-CONTENT.md): product-neutral, shared. Used by guide business
 * contexts (factory/guides/context.js); available to other paths later (Presales Demos: W4 evaluation).
 *
 *   role(value, hint)            'name' | 'description' | 'comment' | 'code' | 'list' | 'person': the field a value fills
 *                                (hint: a content-choice field label or a source such as "people and organizations")
 *   lint(text, { role, type, name })  → { errors: [], warnings: [] }   high-confidence rules are errors, heuristics warnings
 *   budget(role, baseline)       the length a value of that role may take before the build warns (characters)
 *   form(s) / nameForm(to, { from, naming, source, what })   name form by naming class (BUSINESS-CONTENT-14): business names
 *                                in words, technical identifiers in their convention, codes in their pattern; the class is semantic (world.js namingOf)
 */
const words = s => String(s || '').trim().split(/\s+/).filter(Boolean);
const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set(['a', 'an', 'the', 'of', 'for', 'and', 'or', 'to', 'in', 'on', 'by', 'with', 'its', 'is', 'are', 'be', 'that', 'this']);

function role(value, hint = '') {
  const v = String(value || '').trim(), h = String(hint || '').toLowerCase();
  if (/people|person|stakeholder|user|owner/.test(h)) return 'person';
  if (/description|definition|comment|note|summary|purpose/.test(h)) return /comment|note/.test(h) ? 'comment' : 'description';
  if (/alias|synonym|abbreviation/.test(h)) return v.includes(', ') ? 'list' : 'name';
  if (/^[A-Z0-9][A-Z0-9_.-]{1,11}$/.test(v)) return 'code';
  if (/\b(i|you|we|thanks|thank you|great|nice|good job|well done)\b/i.test(v) && words(v).length <= 14) return 'comment';   // before lists: "I like it, thanks for this."
  if (v.includes(', ') && v.split(', ').every(x => words(x).length <= 3)) return 'list';
  if (/[.!?]$/.test(v) || words(v).length >= 7) return 'description';
  return 'name';
}

// category phrases that name the kind of content instead of giving it
const CATEGORY = /^(data quality rules?|quality rules?|rules?|business concepts?|concepts?|information|details|data|records?|terms?|guidelines?|standards?)\s+(for|about|on|of|related to|regarding)\b/i;
const META = /^(this|the)\s+(asset|policy|domain|term|data ?set|system|record|standard|rule|concept|table)\s+(is|contains|describes|holds|covers|defines)\b/i;
const REQUIREMENT = /\b(must|shall|required?|requires|mandatory|prohibited|may only|only be|at least|at most|no later than|no more than|within \d+|every|each|all \w+ (records?|applications?|requests?|data))\b/i;
const PRAISE = /^(good|nice|great|clear|ok|okay|thanks?|thank you|i like it|looks good|well done)\b/i;

function lint(text, o = {}) {
  const errors = [], warnings = [], t = String(text || '').trim(), r = o.role || role(t), type = String(o.type || '').toLowerCase(), w = words(t);
  if (r === 'description') {
    if (CATEGORY.test(t)) errors.push('names a category instead of the content ("' + t.match(CATEGORY)[0] + ' …"): say what it actually covers, defines or requires');
    if (META.test(t)) errors.push('describes the asset or field instead of its content');
    if (o.name) { const n = new Set(norm(o.name).split(' ').filter(x => !STOP.has(x))), d = norm(t).split(' ').filter(x => !STOP.has(x));
      if (d.length && d.filter(x => n.has(x)).length / d.length >= 0.6) errors.push('mostly restates the name "' + o.name + '"'); }
    if (/^(policy|standard|rule|regulation)$/.test(type) && !REQUIREMENT.test(t)) errors.push('a ' + type + ' description states the requirement: what must be true, for which data or activity, when, and who is accountable');
    if (w.length < 7) warnings.push('thin (' + w.length + ' words): one or two sentences that give the scope, definition or requirement');
  }
  if (r === 'comment' && PRAISE.test(t) && w.length < 8) warnings.push('generic praise: a comment says something specific about the asset');
  return { errors, warnings };
}

// Name form (BUSINESS-CONTENT-14): the form of a value follows the asset type and the field it fills, never the recorded spelling.
// form(s): the programming convention a value is written in (UPPER_SNAKE, camelCase, lower_snake) or null (words, a code, a sentence)
const form = s => /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(s) ? 'UPPER_SNAKE' : /^[a-z]+([A-Z][a-z0-9]*)+$/.test(s) ? 'camelCase' : /^[a-z0-9]+(_[a-z0-9]+)+$/.test(s) ? 'lower_snake' : null;
// The naming class of a value is semantic: declared by the author on the entry, inherited through the asset's identity, or given by the
// product concept of its asset type or field (world.js namingOf). Spelling only detects the form; it never decides the class.
const NAMINGS = ['business', 'technical', 'code'];
// a code: upper-case letters and digits in segments (BT_CUST_005, DOM-SALES-PERF); its pattern is its case and separators
const isCode = s => /^[A-Z0-9]+([-_.][A-Z0-9]+)*$/.test(s) && /[-_.0-9]/.test(s);
const codeSig = s => (/[a-z]/.test(s) ? 'a' : '') + (/[A-Z]/.test(s) ? 'A' : '') + [...new Set(String(s).match(/[-_.s]/g) || [])].sort().join('');
// nameForm(to, { from, naming, source, what }) → { errors, warnings }
//   naming business: never in programming form · technical: keeps the recorded convention · code: keeps the recorded code pattern
//   undeclared (null): a value in programming form (or a programming-form value that changes form) asks for the class to be declared;
//   source: the business world, the source of every name (an error there, a warning in personalization, which inherits the class)
function nameForm(to, o = {}) {
  const errors = [], warnings = [], t = String(to || '').trim(), f = form(t), from = o.from == null ? null : String(o.from).trim(), was = from == null ? null : form(from);
  if (from !== null && from === t) return { errors, warnings };
  const n = NAMINGS.includes(o.naming) ? o.naming : null, what = o.what ? ' (' + o.what + ')' : '';
  if (n === 'technical') { if (was && f !== was) errors.push('technical identifier "' + from + '" → "' + t + '"' + what + ' changes its naming convention (' + was + '): keep it (BUSINESS-CONTENT-14)'); }
  else if (n === 'code') { if (from && isCode(from) && codeSig(from) !== codeSig(t)) errors.push('code "' + from + '" → "' + t + '"' + what + ' changes its pattern: keep the case and separators of the code (BUSINESS-CONTENT-14)'); }
  else if (n === 'business') { if (f) errors.push('"' + t + '"' + what + ' is a business name written in programming form (' + f + '): write it as people say it ("' + words2(t) + '") (BUSINESS-CONTENT-14)'); }
  else if (f || was) (o.source ? errors : warnings).push('"' + t + '"' + (from !== null ? ' (from "' + from + '")' : '') + what + ': the naming class is not known and the value is in programming form: declare "naming": "business", "technical" or "code" on the entry, or on the product concept of its asset type (BUSINESS-CONTENT-14)');
  return { errors, warnings };
}
// the words of a programming-form name, in Title Case (a suggestion only)
const words2 = s => String(s).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[_\s]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');

// typed: the learner enters the value (a content choice), so it is also the step's example (at most 160 characters)
const budget = (r, baseline, typed) => r === 'description' || r === 'comment' ? (typed ? 160 : Math.max(180, String(baseline || '').length * 1.4)) : Math.max(String(baseline || '').length * 1.4, String(baseline || '').length + 12);

module.exports = { role, lint, budget, form, nameForm, NAMINGS };
