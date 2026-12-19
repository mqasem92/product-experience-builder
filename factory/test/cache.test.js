'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Shared cache manager (factory/platform/cache.js): budgets, least-recently-used eviction, active-operation protection
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'cache-')), S = path.join(D, 'settings.json');
process.env.FACTORY_CACHE_DIR = path.join(D, 'c'); process.env.FACTORY_CACHE_SETTINGS = S;
const CA = require('../platform/cache.js');
const put = (type, name, kb, ageMin) => { const f = path.join(D, 'c', type, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.alloc(kb * 1024)); const t = new Date(Date.now() - ageMin * 60e3); fs.utimesSync(f, t, t); return f; };

test('cache: report and least-recently-used eviction within the budget', () => {
  fs.writeFileSync(S, JSON.stringify({ budgets: { memo: 1 } }));   // 1 MB
  const old = put('memo', 'a', 600, 30), mid = put('memo', 'b', 600, 20), fresh = put('memo', 'c', 300, 10);
  CA.touch(old);   // used now: becomes the most recent
  assert.strictEqual(CA.report().find(x => x.type === 'memo').files, 3);
  const r = CA.enforce(['memo']);
  assert.strictEqual(r.removed, 1); assert.ok(!fs.existsSync(mid)); assert.ok(fs.existsSync(old) && fs.existsSync(fresh));
});

test('cache: files used since an active operation started are never evicted; clear removes derived data', () => {
  fs.writeFileSync(S, JSON.stringify({ budgets: { render: 1 } }));
  const child = cp.spawn(process.execPath, ['-e', 'setTimeout(()=>{},4000)']);
  fs.mkdirSync(path.join(D, 'c', '.active'), { recursive: true });
  fs.writeFileSync(path.join(D, 'c', '.active', child.pid + '.json'), JSON.stringify({ pid: child.pid, at: Date.now() - 5 * 60e3 }));
  const used = put('render', 'x', 900, 1), stale = put('render', 'y', 900, 60);
  CA.enforce(['render']);
  assert.ok(fs.existsSync(used), 'used during the active operation'); assert.ok(!fs.existsSync(stale));
  child.kill();
  CA.clear(['render']); assert.ok(!fs.existsSync(path.join(D, 'c', 'render')));
});
