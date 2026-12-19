'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Native product labels (factory/content/native.js): the strict and the broad strength of the one rule.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const N = require('../content/native.js'), PATHS = require('../platform/paths.js');

const screen = items => ({ items });
const ev = { screens: [
  screen([{ kind: 'tab', label: 'Overview' }, { kind: 'button', region: 'nav', label: 'Create' }, { kind: 'heading', region: 'header', label: 'Customer Orders' }, { kind: 'button', region: 'dialog', label: 'Save' }, { kind: 'link', region: 'nav', label: 'Browse' }]),
  screen([{ kind: 'button', region: 'nav', label: 'Create' }, { kind: 'button', region: 'main', label: 'Jane Doe' }]),
  screen([{ kind: 'button', region: 'nav', label: 'Create' }]),
] };

test('native labels: strict takes tabs, recurring navigation buttons and header headings unless business', () => {
  assert.deepStrictEqual([...N.strict(ev)].sort(), ['create', 'customer orders', 'overview']);
  assert.deepStrictEqual([...N.strict(ev, new Set(['customer orders']))].sort(), ['create', 'overview']);
});

test('native labels: broad adds navigation links and dialog/header controls, never an entered value', () => {
  assert.deepStrictEqual([...N.broad(ev)].sort(), ['browse', 'create', 'customer orders', 'overview', 'save']);
  assert.ok(!N.broad(ev, new Set(['customer orders'])).has('customer orders'));
  assert.ok(!N.broad(ev).has('jane doe') && !N.strict(ev).has('jane doe'));
});

test('native labels: on every guide recording the strict set is a subset of the broad set', () => {
  const files = PATHS.ids('recordings', 'guides').map(id => PATHS.internal(PATHS.recordings('guides', id), 'catalog', 'evidence', 'evidence.json')).filter(f => fs.existsSync(f));
  for (const f of files) { const e = JSON.parse(fs.readFileSync(f, 'utf8')), b = N.broad(e);
    assert.deepStrictEqual([...N.strict(e)].filter(x => !b.has(x)), [], f); }
});
