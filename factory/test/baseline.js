#!/usr/bin/env node
'use strict';
/**
 * Product Experience Builder: workspace baseline and migration verification (Phase 2 development tool, not a user command).
 *
 *   node factory/test/baseline.js manifest <root> <out.json> [--only <regex>]   sha256 and size of every file under <root>
 *        (skips .git, node_modules, .cache, .venv); --only keeps paths matching the regex (e.g. deliverables)
 *   node factory/test/baseline.js compare <a.json> <b.json> [--only <regex>]    report missing, extra and changed files;
 *        exit code 1 when they differ
 *
 * Paths in a manifest are relative to its root with forward slashes, so manifests of two copies compare directly.
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const SKIP = new Set(['.git', 'node_modules', '.cache', '.venv']);
const [cmd, a, b, ...rest] = process.argv.slice(2);
const only = rest.includes('--only') ? new RegExp(rest[rest.indexOf('--only') + 1]) : null;

function manifest(root) {
  const out = {};
  const walk = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(p); continue; }
      if (!e.isFile()) continue;
      const rel = path.relative(root, p).split(path.sep).join('/');
      if (only && !only.test(rel)) continue;
      const h = crypto.createHash('sha256'), fd = fs.openSync(p, 'r'), buf = Buffer.alloc(1 << 20);
      let n, size = 0;
      while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) { h.update(buf.subarray(0, n)); size += n; }
      fs.closeSync(fd);
      out[rel] = [size, h.digest('hex')];
    }
  };
  walk(root);
  return out;
}

if (cmd === 'manifest' && a && b) {
  const m = manifest(path.resolve(a));
  fs.writeFileSync(b, JSON.stringify({ root: path.resolve(a), created: new Date().toISOString(), files: m }, null, 0));
  const bytes = Object.values(m).reduce((s, [n]) => s + n, 0);
  console.log(`${Object.keys(m).length} files, ${(bytes / 1e9).toFixed(3)} GB → ${b}`);
} else if (cmd === 'compare' && a && b) {
  const A = JSON.parse(fs.readFileSync(a, 'utf8')).files, B = JSON.parse(fs.readFileSync(b, 'utf8')).files;
  const keep = k => !only || only.test(k);
  const missing = Object.keys(A).filter(k => keep(k) && !(k in B));
  const extra = Object.keys(B).filter(k => keep(k) && !(k in A));
  const changed = Object.keys(A).filter(k => keep(k) && k in B && A[k][1] !== B[k][1]);
  const same = Object.keys(A).filter(k => keep(k) && k in B && A[k][1] === B[k][1]).length;
  console.log(`identical ${same} · changed ${changed.length} · missing ${missing.length} · extra ${extra.length}`);
  for (const [t, l] of [['changed', changed], ['missing', missing], ['extra', extra]]) for (const k of l.slice(0, 200)) console.log(`  ${t}: ${k}`);
  process.exit(changed.length || missing.length || extra.length ? 1 : 0);
} else {
  console.error('usage: baseline.js manifest <root> <out.json> [--only <regex>] | compare <a.json> <b.json> [--only <regex>]');
  process.exit(2);
}
