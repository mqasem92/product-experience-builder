'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// common.js twinOn: the same control on another capture of the page (capture ids are renumbered per capture)
const test = require('node:test'), assert = require('node:assert');
const { twinOn } = require('../evidence/lookup.js');

const it = (id, kind, label, x, y, w, h) => ({ id, kind, label, rect: { x, y, w, h } });
const before = { items: [it('930', 'button', 'Asset Picker', 361, 293, 800, 42), it('932', 'button', '', 1161, 304, 28, 19), it('933', 'element', 'Asset Picker', 1161, 307, 12, 12)] };
const after = { items: [it('933', 'button', 'Asset Picker', 361, 293, 800, 42), it('935', 'button', '', 1161, 305, 28, 19)] };

test('twinOn: matches kind, label and box across captures, not the id', () => {
  assert.strictEqual(twinOn(before, '932', after), '935');
  assert.strictEqual(twinOn(before, '930', after), '933');
});
test('twinOn: no match when the control moved, or the match is ambiguous', () => {
  assert.strictEqual(twinOn(before, '932', { items: [it('935', 'button', '', 900, 305, 28, 19)] }), null);
  assert.strictEqual(twinOn(before, '932', { items: [it('1', 'button', '', 1161, 304, 28, 19), it('2', 'button', '', 1162, 304, 28, 19)] }), null);
});
