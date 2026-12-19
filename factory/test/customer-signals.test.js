'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Customer demo authoring aids: the split pack (demos/packfiles.js), the per-screen memos of the quick check (demos/content.js),
// the early contextual-inconsistency signal and configured entities. Synthetic data, no browser.
const test = require('node:test'), assert = require('node:assert');
const T = require('../content/text.js'), BCX = require('../demos/content.js'), PF = require('../demos/packfiles.js');

// ---- pack split ----
const entry = (id, text, state = 'visible', long = false) => ({ id, text, state, kind: 'text', long });
test('pack split: every text of every screen is in shared.md or in that screen\'s file, never both', () => {
  const common = [entry('1', 'Home'), entry('2', 'A long recurring description of something that is shown on many screens of the reference.', 'hidden', true)];
  const screens = [1, 2, 3, 4, 5, 6].map(no => ({ no, node: 'n' + no, name: 'Screen ' + no, labels: {}, seq: {}, entries: [...common, entry('10' + no, 'Only on ' + no), ...(no < 3 ? [entry('20', 'Twice')] : []), ...(no === 2 ? [entry('30', 'A long text of its own with the exact spelling needed for a content map entity, it is shown on one screen only.', 'scroll', true)] : [])] }));
  const lay = PF.layout(screens), shared = PF.sharedMd(lay.shared, screens.length);
  assert.deepStrictEqual(lay.shared.map(x => x.text).sort(), ['A long recurring description of something that is shown on many screens of the reference.', 'Home']);
  for (const s of screens) {
    const md = PF.screenMd(s, lay.rest.get(s.no), s.entries.length - lay.rest.get(s.no).length);
    for (const e of s.entries) {
      const inShared = lay.shared.some(x => x.text === PF.norm(e.text) && x.screens.has(s.no)), inFile = md.includes('"' + e.text + '"');
      assert.ok(inShared !== inFile, s.no + ' ' + e.text + ': in shared ' + inShared + ', in file ' + inFile);
      if (inShared) assert.ok(shared.includes(PF.norm(e.text).slice(0, 100)));
    }
  }
  assert.match(PF.screenMd(screens[1], lay.rest.get(2), 2), /Long texts in full \(1\)[\s\S]*A long text of its own with the exact spelling[\s\S]*shown on one screen only\./);
  assert.match(shared, /all 6 screens/);
});
test('pack split: an element that holds several text nodes lists them in order', () => {
  const s = { no: 1, node: 'n1', name: 'S', labels: { 7: { kind: 'table', label: 'Owner JA' } }, seq: { 7: [{ text: 'Owner', state: 'visible' }, { text: 'JA', state: 'scroll' }] }, entries: [entry('7', 'Owner'), entry('7', 'JA', 'scroll')] };
  const md = PF.screenMd(s, PF.layout([s]).rest.get(1), 0);
  assert.match(md, /#7 table[^\n]*2 text nodes in order:\n  1\. "Owner"\n  2\. "JA" \(scrollable\)/);
});

// ---- per-screen memos: a screen's result depends on the entities that can change it ----
test('relevant entities: personalizing with them alone gives the same screen as with every entity', () => {
  const html = '<div data-capture-id="1"><p data-capture-id="2">Close Customers</p><span data-capture-id="3">snow://GPTS/DW_CLAIMS~com</span><b title="Annual claims review">Annual claims review</b>'
    + '<i data-capture-id="4">One row per policyholder: customer number, name, st…</i><title>Claims Home</title></div>';
  const st = { all: ['Close Customers', 'snow://GPTS/DW_CLAIMS~com', 'Annual claims review', 'One row per policyholder: customer number, name, st…', 'Claims Home'] };
  const ents = [{ from: 'Customers', to: 'Beneficiaries', match: 'exact' }, { from: 'DW_CLAIMS', to: 'DW_REFUNDS', match: 'exact' }, { from: 'claims', to: 'permits' }, { from: 'Claims Home', to: 'Permits Home', match: 'exact' },
    { from: 'One row per policyholder: customer number, name, state and country from DW_CUSTOMERS.', to: 'One row per beneficiary: permit number, name, district and city.', match: 'exact' },
    { from: 'Nothing here', to: 'x' }, { from: 'Elsewhere', to: 'y', screens: ['other'] }, { from: 'review', to: 'check', screens: ['n'] }];
  const rel = BCX.relevant(ents, 'n', st);
  assert.ok(!rel.some(e => ['Nothing here', 'Elsewhere'].includes(e.from)) && rel.length === 6, rel.map(e => e.from).join());
  const run = es => T.personalize(html, T.compile({ entities: es }, 'n'), 'n').html;
  assert.strictEqual(run(rel), run(ents));
});
test('unmatched: a screen\'s answer is remembered by the entities that can change it, not by their values', () => {
  const screens = [{ node: 'n1', texts: ['Sales Report', 'Ann Lee'], all: ['Sales Report', 'Ann Lee'], key: 'k-unmatched-1' }];
  const map = (to, extra = []) => ({ entities: [{ from: 'Sales Report', to }, { from: 'Ghost', to: 'c' }, ...extra] });
  assert.deepStrictEqual(BCX.unmatched(map('a'), screens).map(x => x.from), ['Ghost']);
  assert.deepStrictEqual(BCX.unmatched(map('b'), screens).map(x => x.from), ['Ghost'], 'another value, the same answer');
  assert.deepStrictEqual(BCX.unmatched(map('b', [{ from: 'Ann Lee', to: 'x' }]), screens).map(x => x.from), ['Ghost'], 'a new entity that matches');
  assert.deepStrictEqual(BCX.unmatched(map('b', [{ from: 'Newcomer', to: 'x' }]), screens).map(x => x.from), ['Ghost', 'Newcomer']);
});
test('leftovers: the texts collected while personalizing give the same answer as walking the page again', () => {
  const map = { source_terms: ['retail'], entities: [{ kind: 'person', from: 'Pat Merrow', to: 'Ana Roe' }, { kind: 'person', from: 'Kim Lee', to: 'Kim Poe' }] };
  const html = '<div data-owner="Pat Merrow"><p hidden>Ask Merrow about it</p><p>Retail store</p><p title="Kim Lee">Ana Roe</p></div>';
  const pl = BCX.plan(map), r = T.personalize(html, T.compile(map, 'n1'), 'n1', { collect: true, scan: pl.full });
  assert.deepStrictEqual(BCX.leftovers(map, [{ node: 'n1', finals: r.finals, match: r.match }]), BCX.leftovers(map, [{ node: 'n1', html: r.html }]));
});

// ---- source world on shown screens, configured entities ----
test('source world: shown texts that keep a source term or a raw HTML entity are listed by element', () => {
  const map = { source_terms: ['Retail', 'EU'], entities: [] };
  const finals = [['Retail Supervisor', '12'], ['Fine text', '13'], ['Terms &amp; conditions', '14'], ['Annex for the EU members', '15'], ['Retail Supervisor', '12']];
  const l = BCX.sourceWorld(map, [{ node: 'n1', finals }, { node: 'n2', finals: [['Retail Supervisor', '12']] }]);
  assert.deepStrictEqual(l.map(x => [x.node, x.id, x.text, x.terms, x.raw]), [['n1', '12', 'Retail Supervisor', ['Retail'], false], ['n1', '14', 'Terms &amp; conditions', [], true], ['n1', '15', 'Annex for the EU members', ['EU'], false], ['n2', '12', 'Retail Supervisor', ['Retail'], false]]);
  assert.deepStrictEqual(BCX.sourceWorld({ entities: [] }, [{ node: 'n1', finals: [['Retail', '1'], ['A &amp; B', '2']] }]).map(x => x.id), ['2'], 'without source_terms only raw entities');
});
test('configured entities: with a basis they are reported, without one they are flagged', () => {
  const c = BCX.configured({ entities: [{ from: 'High', to: 'Tier 1', class: 'configured', basis: 'Risk categories, Admin guide p. 4' }, { from: 'Low', to: 'Tier 3', class: 'configured' }, { from: 'A', to: 'B' }] });
  assert.deepStrictEqual([c.adapted.map(e => e.from), c.noBasis.map(e => e.from)], [['High'], ['Low']]);
  assert.deepStrictEqual(BCX.lint({ entities: [{ from: 'High', to: 'Tier 1', class: 'configured', basis: 'x' }], elements: [{ node_key: 'n', id: '1', texts: ['One', 'Two'] }] }).errors, [], 'the new optional fields are accepted');
});
