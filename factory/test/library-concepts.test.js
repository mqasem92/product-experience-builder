'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Optional concept metadata in library.json (factory/library/library.js): concepts, creates, requires, roles.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs');
const L = require('../library/library.js'), PATHS = require('../platform/paths.js');
const base = { schema_name: 'library-meta', summary: 's', products: ['p'], capabilities: ['c'], also_known_as: [] };

test('library concepts: absent fields are allowed (not assessed); explicit unknown and not-applicable are valid', () => {
  assert.deepStrictEqual(L.metaProblems(base), []);
  assert.deepStrictEqual(L.metaProblems({ ...base, concepts: 'unknown', creates: 'not-applicable', requires: [], roles: 'unknown' }), []);
});

test('library concepts: ids must be product-qualified concept ids; other values are refused', () => {
  assert.match(L.metaProblems({ ...base, concepts: ['asset-type:policy'] }).join(' '), /needs its product/);
  assert.match(L.metaProblems({ ...base, creates: ['no-such-product/asset-type:policy'] }).join(' '), /no concepts for product/);
  assert.match(L.metaProblems({ ...base, roles: 'maybe' }).join(' '), /list of non-empty strings/);
  assert.match(L.metaProblems({ ...base, requires: [''] }).join(' '), /list of non-empty strings/);
});

test('library concepts: a real concept id of an installed product validates', { skip: !fs.existsSync(PATHS.knowledge('cdgc', 'concepts.json')) }, () => {
  const c = JSON.parse(fs.readFileSync(PATHS.knowledge('cdgc', 'concepts.json'), 'utf8')).concepts[0].id;
  assert.deepStrictEqual(L.metaProblems({ ...base, concepts: ['cdgc/' + c], creates: ['cdgc/' + c], roles: ['Governance Administrator'] }), []);
  assert.match(L.metaProblems({ ...base, concepts: ['cdgc/asset-type:no-such-thing'] }).join(' '), /is not a concept of cdgc/);
});
