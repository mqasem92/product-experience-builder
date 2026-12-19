'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// W1: a resumed subagent's cumulative line also carries what its last round added (factory/platform/metrics.js)
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const M = require('../platform/metrics.js');

function transcript(dir, rounds) {   // rounds: [[input, output, cache_read, cache_write] per request]
  const f = path.join(dir, 'agent-x1.jsonl'); let t = Date.parse('2026-01-01T00:00:00Z'), i = 0, out = [];
  for (const r of rounds) { t += 10000; out.push(JSON.stringify({ type: 'assistant', timestamp: new Date(t).toISOString(), message: { id: 'm' + i++, model: 'm', usage: { input_tokens: r[0], output_tokens: r[1], cache_read_input_tokens: r[2], cache_creation_input_tokens: r[3] }, content: [] } })); }
  fs.writeFileSync(f, out.join('\n') + '\n'); return f;
}
test('a resumed subagent records the usage, requests and time of its last round', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'peb-metrics-')), saved = M.FILE;
  try {
    M.retarget(dir);
    const first = [[10, 100, 1000, 500], [20, 200, 2000, 0]];
    M.record(transcript(dir, first));
    M.record(transcript(dir, [...first, [30, 300, 3000, 100]]));
    const lines = M.read().filter(r => r.type === 'ai');
    assert.strictEqual(lines.length, 2);
    assert.strictEqual(lines[0].round, undefined);
    assert.deepStrictEqual(lines[1].round.usage, { input: 30, output: 300, cache_read: 3000, cache_write: 100 });
    assert.strictEqual(lines[1].round.requests, 1); assert.strictEqual(lines[1].round.n, 2); assert.strictEqual(lines[1].round.seconds, 10);
    assert.strictEqual(lines[1].tokens, 10 + 100 + 1000 + 500 + 20 + 200 + 2000 + 30 + 300 + 3000 + 100);   // the line stays cumulative
    assert.match(M.summary(), /Resumed subagents, per round[\s\S]*round 2: \+3k tokens/);
    assert.match(M.summary(), /AI subagents: 1 /);   // still counted once
  } finally { M.retarget(path.dirname(path.dirname(saved))); fs.rmSync(dir, { recursive: true, force: true }); }
});
