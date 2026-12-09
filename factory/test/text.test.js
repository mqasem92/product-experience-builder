'use strict';
// F1: personalization rules of factory/customer/text.js that customer guides depend on (no files, no browser).
// Run: npm test
const test = require('node:test'), assert = require('node:assert');
const T = require('../customer/text.js');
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
