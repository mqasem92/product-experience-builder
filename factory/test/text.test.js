'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// F1: personalization rules of factory/content/text.js that customer guides depend on (no files, no browser).
// Run: npm test
const test = require('node:test'), assert = require('node:assert');
const T = require('../content/text.js');
const run = (html, entities) => T.personalize(html, T.compile({ entities }, 'n'), 'n').html;

test('a value ending in punctuation matches in run-together text', () => {
  const out = run('<p data-capture-id="1">rules apply.Customer relationships matter.Effective management</p>', [{ from: 'Customer relationships matter.', to: 'Permit holders matter.', match: 'words' }]);
  assert.match(out, /apply\.Permit holders matter\.Effective/);
});

test('a long exact value shown truncated by the product follows the value', () => {
  const from = 'One row per policyholder: customer number, name, state and country from DW_CUSTOMERS.';
  const out = run('<p data-capture-id="1">One row per policyholder: customer number, name, st…</p>', [{ from, to: 'One row per beneficiary: permit number, name, district and city.', match: 'exact' }]);
  assert.match(out, /One row per beneficiary: permit number, name, distr…</);   // the displayed length is kept
});

test('an exact asset name also follows behind a product action label', () => {
  const out = run('<button data-capture-id="1" aria-label="Close Customers">x</button>', [{ from: 'Customers', to: 'Beneficiaries', match: 'exact' }]);
  assert.match(out, /aria-label="Close Beneficiaries"/);
});

test('a technical name follows inside a catalog path, after whole values and words', () => {
  const ents = [{ from: 'DW_CLAIMS', to: 'DW_REFUNDS', match: 'exact' }, { from: 'used for claims reporting from DW_CLAIMS', to: 'used for refund reporting', match: 'words' }];
  assert.match(run('<span data-capture-id="1">snow://GPTS/DW_CLAIMS~com.infa.Table</span>', ents), /GPTS\/DW_REFUNDS~com/);
  assert.match(run('<span data-capture-id="1">Note: used for claims reporting from DW_CLAIMS</span>', ents), /Note: used for refund reporting</);   // the sentence wins
  assert.match(run('<span data-capture-id="1">STG_DW_CLAIMS_X</span>', ents), /STG_DW_CLAIMS_X/);   // no partial identifier
});

// element "texts": several text nodes of one element, replaced one for one in document order
const elem = (html, e) => T.personalize(html, T.compile({ elements: [{ node_key: 'n', ...e }] }, 'n'), 'n');
test('an element entry with texts replaces its non-blank text nodes in order, nothing else', () => {
  const html = '<div data-capture-id="7" class="c" title="t"><b>Alpha</b> <i> </i><span data-capture-id="8">Beta</span>\n  Gamma</div><p>Alpha</p>';
  const r = elem(html, { id: '7', texts: ['One', 'Two', 'Three'] });
  assert.deepStrictEqual(r.problems, []);
  assert.strictEqual(r.html, '<div data-capture-id="7" class="c" title="t"><b>One</b> <i> </i><span data-capture-id="8">Two</span>\n  Three</div><p>Alpha</p>');
  assert.strictEqual(r.hits.length, 3);
  assert.strictEqual(T.personalize('<p data-capture-id="1">Old &amp; new</p>', T.compile({ elements: [{ node_key: 'n', id: '1', texts: ['A & <B>'] }] }, 'n'), 'n').html, '<p data-capture-id="1">A &amp; &lt;B&gt;</p>');   // re-encoded
});
test('a texts entry with the wrong number of texts is a clear problem and changes nothing', () => {
  const html = '<div data-capture-id="7"><b>Alpha</b><i>Beta</i></div>';
  const r = elem(html, { id: '7', texts: ['Only'] });
  assert.strictEqual(r.html, html);
  assert.match(r.problems.join(), /element #7 on n: "texts" has 1 entry but the element holds 2 non-blank text node\(s\)/);
  assert.match(elem(html, { id: '7', to: 'x', texts: ['a', 'b'] }).problems.join(), /not both/);
});
test('an element entry with to still needs exactly one text', () => {
  assert.strictEqual(elem('<p data-capture-id="1">Old</p>', { id: '1', to: 'New' }).html, '<p data-capture-id="1">New</p>');
  assert.match(elem('<p data-capture-id="1"><b>A</b><i>B</i></p>', { id: '1', to: 'New' }).problems.join(), /holds 2 separate texts/);
});
