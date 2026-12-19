'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// L-140: a customer demo must not change the product's own text, must not remember what it no longer uses, and must not leave a
// picture of the source world undecided. Pure rules and the context world's own-entry cleanup; no browser, no user content. Run: npm test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs');
const N = require('../content/native.js'), T = require('../content/text.js'), WD = require('../content/world.js'), PATHS = require('../platform/paths.js');

test('productText: the role of the element and who owns the text decide, never a word', () => {
  const owned = new Set([N.norm('Production Reports'), N.norm('Close Production Reports')]), native = new Set([N.norm('Business Term')]);
  assert.strictEqual(N.productText('Product 360', { kind: 'section' }, { owned, native }), true, 'the product\'s own header: a UI element no record owns');
  assert.strictEqual(N.productText('Data Product Summary', { kind: 'heading' }, { owned, native }), true);
  assert.strictEqual(N.productText('Show Preview', { kind: 'button' }, { owned, native }), true);
  assert.strictEqual(N.productText('Business Term', { kind: 'cell' }, { owned, native }), true, 'a native label of the product concepts, wherever it is');
  assert.strictEqual(N.productText('Close Production Reports', { kind: 'button' }, { owned, native }), false, 'a UI element a record of the world owns is business content');
  assert.strictEqual(N.productText('Production Reports', { kind: 'heading' }, { owned, native }), false);
  assert.strictEqual(N.productText('Ridgeway 538', { kind: 'cell' }, { owned, native }), false, 'a value of a record is data');
  assert.strictEqual(N.productText('Anything', null, { owned, native }), false, 'no evidence item, no native label: not decided here');
  assert.strictEqual(N.productText('', { kind: 'button' }), false);
});

test('image decisions: an entry that can never apply is an error', () => {
  assert.deepStrictEqual(T.imageRuleErrors([{ alt: 'a.jpg', state: 'empty' }, { id: '#12', state: 'empty', screens: ['n1'] }, { alt: 'b.jpg', state: 'keep', reason: 'a generic dashboard' }]), []);
  assert.deepStrictEqual(T.imageRuleErrors(undefined), []);
  const e = T.imageRuleErrors([{ state: 'empty' }, { alt: 'a.jpg' }, { alt: 'b.jpg', state: 'keep' }, { alt: 'c.jpg', state: 'empty', screens: [] }, { alt: 'd.jpg', state: 'empty', screens: 'n1' }]);
  assert.strictEqual(e.length, 5);
  assert.match(e[0], /"alt".*or "id" is required/); assert.match(e[1], /"state" is "empty"/); assert.match(e[2], /needs a "reason"/);
  assert.match(e[3], /empty list applies to none/); assert.match(e[4], /lists the screens/);
});

test('context world: a demo\'s earlier names it no longer uses are removed, another demo\'s and other identities stay', () => {
  const slug = 'zz-prune-' + process.pid, f = PATHS.customers(slug, 'world.json');
  try {
    WD.recordCustomer(slug, [{ value: 'Product', to: 'Materials', asset: 'category:product' }, { value: 'Bookings', to: 'Reservations' }], 'demo-a');
    WD.recordCustomer(slug, [{ value: 'Claims', to: 'Orders' }], 'demo-b');
    // demo A's next build no longer maps "Product": without prune it is remembered (the earlier behavior), with prune it goes
    let r = WD.recordCustomer(slug, [{ value: 'Bookings', to: 'Reservations' }], 'demo-a');
    assert.strictEqual(r.removed, 0); assert.strictEqual(WD.customer(slug).entries.length, 3);
    r = WD.recordCustomer(slug, [{ value: 'Bookings', to: 'Reservations' }], 'demo-a', { prune: true });
    assert.strictEqual(r.removed, 1);
    assert.deepStrictEqual(WD.customer(slug).entries.map(e => e.value).sort(), ['Bookings', 'Claims'], 'demo B\'s "Claims" is untouched');
    r = WD.recordCustomer(slug, [], 'demo-a', { prune: true, adopt: true });   // adopt (the user's decision) never prunes
    assert.strictEqual(r.removed, 0);
  } finally { fs.rmSync(PATHS.customers(slug), { recursive: true, force: true }); }
});

test('context world screens: only the building demo\'s own earlier replacements go; another demo\'s stay', () => {
  const slug = 'zz-prune2-' + process.pid;
  try {
    WD.recordScreens(slug, 'rec-1', { entities: [{ from: 'Product', to: 'Materials', match: 'words' }, { from: 'Ann Lee', to: 'Sara Hamdan' }] }, { demo: 'demo-a' });
    WD.recordScreens(slug, 'rec-1', { entities: [{ from: 'Window', to: 'Rig' }] }, { demo: 'demo-b' });
    const keep = { entities: [{ from: 'Ann Lee', to: 'Sara Hamdan' }] };
    assert.strictEqual(WD.recordScreens(slug, 'rec-1', keep, { demo: 'demo-a' }).removed, 0, 'no prune: it only grows');
    const r = WD.recordScreens(slug, 'rec-1', keep, { demo: 'demo-a', prune: true });
    assert.strictEqual(r.removed, 1);
    const left = (WD.customer(slug).recordings['rec-1'].entities).map(e => e.from).sort();
    assert.deepStrictEqual(left, ['Ann Lee', 'Window']);
    assert.strictEqual(WD.recordScreens(slug, 'rec-1', keep, { prune: true }).removed, 0, 'without a demo nothing is attributed, nothing is removed');
  } finally { fs.rmSync(PATHS.customers(slug), { recursive: true, force: true }); }
});
