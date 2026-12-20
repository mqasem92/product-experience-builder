'use strict';
require('./env.js');
// Distribution (docs/contracts/distribution.md): the catalog read from published releases, conditional requests and the cache, failures that
// change nothing, verified downloads, the Capture package, and `get` end to end. Against a local mock of GitHub's release service only.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), crypto = require('crypto');
const { execFile } = require('child_process');
const R = require('../update/releases.js'), ZIP = require('../platform/zip.js'), G = require('../cli/get.js');
const ENGINE = path.resolve(__dirname, '..', '..'), CLI = path.join(ENGINE, 'factory', 'factory.js');
const made = []; test.after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'peb-get-')); made.push(d); return d; };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');

// ---- a mock of GitHub: release lists with ETags, redirects to the files, and the failures that happen in practice ----
const KB = Buffer.from('knowledge package bytes'.repeat(100)), BUNDLE = Buffer.from('not really a bundle'), CAP = ZIP.write([
  ['product-experience-capture/manifest.json', Buffer.from(JSON.stringify({ manifest_version: 3, name: 'Product Experience Capture', version: '1.10.0' }))],
  ['product-experience-capture/background/worker.js', Buffer.from('// worker')]]);
const kbBody = n => `**[⬇ Download acme-v${n}.kb.zip](x)** · Version ${n} · 1 MB · [All Acme content](x)\n\n1,200 official guides to Acme Cloud, searchable by the Product Experience Builder.\n\n## What it covers\n\n| Area | Guides | Includes |\n|---|---|---|\n| **Catalog** | 1,000 | a |\n| **Quality** | 200 | b |\n\n## Install\nx`;
const bundleBody = `**[⬇ Download glossary-v2.pxbundle](x)** · Version 2 · 1 MB\n\nTwo guides and a demo about the **business glossary**.\n\n## What is inside\n\n| Reference | Type | What it teaches |\n|---|---|---|\n| Create a term | Guide Reference, 9 steps | a |\n| Create a domain | Guide Reference, 6 steps | b |\n| The glossary | Reference Demo, 30 steps | c |\n`;
function releasesOf(base) {
  const asset = (name, buf, digest = 'sha256:' + sha(buf)) => ({ name, size: buf.length, digest, browser_download_url: base + '/download/' + name });
  return {
    hub: [
      { tag_name: 'acme-kb-v3', name: 'Acme — Knowledge Base — v3', body: kbBody(3), published_at: '2026-12-19T00:00:00Z', assets: [asset('acme-v3.kb.zip', KB)] },
      { tag_name: 'glossary-v2', name: 'Acme — Reference Bundle — Glossary Essentials — v2', body: bundleBody, published_at: '2026-12-18T00:00:00Z', assets: [asset('glossary-v2.pxbundle', BUNDLE)] },
      { tag_name: 'glossary-v3', name: 'Acme — Reference Bundle — Glossary Essentials — v3', body: bundleBody, draft: true, assets: [asset('glossary-v3.pxbundle', BUNDLE)] },
      { tag_name: 'acme-kb-v4', name: 'Acme — Knowledge Base — v4', body: kbBody(4), prerelease: true, assets: [asset('acme-v4.kb.zip', KB)] },
      { tag_name: 'acme-kb-v2', name: 'Acme — Knowledge Base — v2', body: kbBody(2), published_at: '2026-12-01T00:00:00Z', assets: [asset('acme-v2.kb.zip', KB)] },
      { tag_name: 'mix-v1', name: 'Cross-Product — Reference Bundle — Acme and Other — v1', body: bundleBody, assets: [asset('mix-v1.pxbundle', BUNDLE)] },
      { tag_name: 'broken-v1', name: 'Acme — Reference Bundle — Broken — v1', body: '', assets: [asset('broken-v1.pxbundle', BUNDLE, 'sha256:' + '0'.repeat(64))] },
      { tag_name: 'notes', name: 'Announcement', body: 'no package', assets: [] }],
    capture: [
      { tag_name: 'v1.10.0', name: 'v1.10.0', body: 'Faster saving.', assets: [asset('product-experience-capture-1.10.0-chromium.zip', CAP), asset('product-experience-capture-1.10.0-firefox.zip', CAP)] },
      { tag_name: 'v1.9.0', name: 'v1.9.0', body: '', assets: [asset('product-experience-capture-1.9.0-chromium.zip', CAP)] },
      { tag_name: 'v1.0.2', name: 'v1.0.2', body: '', assets: [asset('product-experience-capture-1.0.2.zip', CAP)] }] };
}
async function mock() {
  const S = { mode: 'ok', calls: [], files: { 'acme-v3.kb.zip': KB, 'acme-v2.kb.zip': KB, 'glossary-v2.pxbundle': BUNDLE, 'broken-v1.pxbundle': BUNDLE, 'product-experience-capture-1.10.0-chromium.zip': CAP, 'product-experience-capture-1.10.0-firefox.zip': CAP } };
  const server = http.createServer((q, s) => {
    S.calls.push({ url: q.url, etag: q.headers['if-none-match'] || null });
    const m = /^\/repos\/[^/]+\/[^/]*?(hub|capture)\/releases/.exec(q.url);   // o/hub, or the real names in the distribution file
    if (m) {
      if (S.mode === 'hang') return;   // never answers
      if (S.mode === 'limited') { s.writeHead(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 600) }); return s.end('{}'); }
      if (S.mode === 'missing') { s.writeHead(404); return s.end('{}'); }
      const etag = '"' + m[1] + '-1"';
      if (q.headers['if-none-match'] === etag) { s.writeHead(304); return s.end(); }
      s.writeHead(200, { 'content-type': 'application/json', etag }); return s.end(JSON.stringify([...releasesOf(S.base)[m[1]], ...((S.extra || {})[m[1]] || [])]));
    }
    const d = /^\/download\/(.+)$/.exec(q.url); if (d) { s.writeHead(302, { location: S.base + '/files/' + d[1] }); return s.end(); }
    const f = /^\/files\/(.+)$/.exec(q.url), b = f && S.files[decodeURIComponent(f[1])];
    if (!b) { s.writeHead(404); return s.end(); }
    if (S.mode === 'truncate') { s.writeHead(200, { 'content-length': b.length }); s.write(b.subarray(0, 10)); return setTimeout(() => s.destroy(), 20); }
    if (S.mode === 'stall') { s.writeHead(200, { 'content-length': b.length }); s.write(b.subarray(0, 10)); return; }
    s.writeHead(200, { 'content-length': b.length }); s.end(b);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  S.base = 'http://127.0.0.1:' + server.address().port; S.close = () => { server.closeAllConnections(); return new Promise(r => server.close(r)); };
  return S;
}
// an installation root with the distribution file pointing at the mock (and an ecosystem "acme")
function root() {
  const r = tmp(); fs.mkdirSync(path.join(r, 'knowledge'));
  const d = JSON.parse(fs.readFileSync(path.join(ENGINE, 'knowledge', 'distribution.json'), 'utf8')); d.hub.repository = 'o/hub'; d.capture.repository = 'o/capture';
  fs.writeFileSync(path.join(r, 'knowledge', 'distribution.json'), JSON.stringify(d));
  fs.writeFileSync(path.join(r, 'knowledge', 'ecosystems.json'), JSON.stringify({ ecosystems: [{ id: 'acme', title: 'Acme' }] }));
  return r;
}
async function withMock(fn) { const S = await mock(), was = process.env.PEB_GITHUB_API; process.env.PEB_GITHUB_API = S.base; try { await fn(S); } finally { if (was === undefined) delete process.env.PEB_GITHUB_API; else process.env.PEB_GITHUB_API = was; await S.close(); } }

test('catalog: packages, newest versions, contents and counts are read from the releases; drafts, pre-releases and other releases are left out', () => withMock(async () => {
  const C = await R.catalog(root());
  assert.deepStrictEqual(C.errors, []);
  assert.deepStrictEqual(C.knowledge.map(k => [k.id, k.ecosystem, k.version, k.versions, k.documents, k.unit, k.areas]), [['acme', 'acme', 3, [3, 2], 1200, 'guides', ['Catalog', 'Quality']]]);
  const g = C.bundles.find(b => b.id === 'glossary');
  assert.deepStrictEqual([g.version, g.versions, g.ecosystem, g.title, g.product, g.demos, g.guides, g.summary], [2, [2], 'acme', 'Glossary Essentials', 'Acme', 1, 2, 'Two guides and a demo about the business glossary.']);
  assert.strictEqual(g.sha256, sha(BUNDLE)); assert.match(g.page, /releases\/tag\/glossary-v2$/);
  const x = C.bundles.find(b => b.id === 'mix'); assert.deepStrictEqual([x.cross, x.ecosystem], [true, null]);
  assert.ok(!C.bundles.some(b => b.id === 'acme-kb'), 'a Knowledge Base release is never read as a bundle');
  assert.deepStrictEqual([C.capture.version, Object.keys(C.capture.assets), C.capture.versions], ['1.10.0', ['chromium', 'firefox'], ['1.10.0', '1.9.0']], '1.10.0 is newer than 1.9.0; a release without a browser package is left out');
}));

test('releases: a list checked moments ago is used without a request; an older one is asked for conditionally; failures keep the last list and say why', () => withMock(async S => {
  const r = root(); process.env.PEB_RELEASES_CACHE = path.join(r, 'cache.json');
  try {
    const a = await R.releases(r, 'o/hub'); assert.ok(a.fresh && a.list.length === 6 && !a.error);
    const n0 = S.calls.length, q = await R.releases(r, 'o/hub'); assert.ok(q.recent); assert.strictEqual(S.calls.length, n0, 'a list checked moments ago: no request at all');
    const b = await R.releases(r, 'o/hub', { maxAge: 0 }); assert.ok(b.fresh); assert.strictEqual(JSON.stringify(b.list), JSON.stringify(a.list)); assert.strictEqual(S.calls.at(-1).etag, '"hub-1"', 'If-None-Match sent; 304 answered');
    S.mode = 'limited'; const c = await R.releases(r, 'o/hub', { maxAge: 0 }); assert.match(c.error, /limit for requests without sign-in is reached until/); assert.strictEqual(c.list.length, 6);
    S.mode = 'missing'; assert.match((await R.releases(r, 'o/hub', { maxAge: 0 })).error, /was not found/);
    S.mode = 'hang'; const h = await R.releases(r, 'o/hub', { ms: 300, maxAge: 0 }); assert.match(h.error, /no answer within/); assert.strictEqual(h.list.length, 6);
    assert.match((await R.releases(r, 'o/capture', { ms: 300 })).error, /no answer/); assert.deepStrictEqual((await R.releases(r, 'o/capture', { ms: 300 })).list, [], 'nothing cached: nothing listed');
    const n = S.calls.length, off = await R.releases(r, 'o/hub', { offline: true }); assert.strictEqual(S.calls.length, n, '--offline asks nothing'); assert.strictEqual(off.list.length, 6); 
  } finally { delete process.env.PEB_RELEASES_CACHE; }
  process.env.PEB_GITHUB_API = 'http://127.0.0.1:9'; const r2 = root(); process.env.PEB_RELEASES_CACHE = path.join(r2, 'cache.json');
  try { assert.match((await R.catalog(r2, { ms: 2000 })).errors[0].error, /no connection|no answer/); } finally { delete process.env.PEB_RELEASES_CACHE; }
}));

test('download: verified through the redirect; a wrong fingerprint, a cut connection or a stalled one leave nothing behind', () => withMock(async S => {
  const d = tmp(), f = path.join(d, 'acme-v3.kb.zip');
  const ok = await R.download(S.base + '/download/acme-v3.kb.zip', f, { size: KB.length, sha256: 'sha256:' + sha(KB) });
  assert.deepStrictEqual([ok.verified, ok.size, fs.readFileSync(f).equals(KB)], [true, KB.length, true]);
  const fail = async (o, re, mode = 'ok') => { S.mode = mode; const t = path.join(d, 'x-' + Math.random() + '.zip');
    await assert.rejects(R.download(S.base + '/download/acme-v3.kb.zip', t, o), re); assert.deepStrictEqual(fs.readdirSync(d).filter(n => n.startsWith('x-')), [], 'no file, no .part'); };
  await fail({ size: KB.length, sha256: '1'.repeat(64) }, /does not match the SHA-256/);
  await fail({ size: KB.length + 1 }, /incomplete/);
  await fail({ size: KB.length }, /answered 404|incomplete|terminated|no connection|other side closed/, 'truncate');
  await fail({ size: KB.length, idle: 300 }, /no data for/, 'stall');
}));

test('capture package: unpacked below its top folder; an unsafe name or a missing manifest refuses the whole package', () => {
  const d = tmp(), z = path.join(d, 'c.zip'), out = path.join(d, 'chromium');
  fs.writeFileSync(z, CAP); G.unpack(z, out);
  assert.deepStrictEqual(fs.readdirSync(out).sort(), ['background', 'manifest.json']);
  for (const [name, re] of [['product-experience-capture/../evil.js', /unsafe name/], ['other/manifest.json', /no manifest|unsafe/]]) {
    fs.writeFileSync(z, ZIP.write([['product-experience-capture/manifest.json', Buffer.from('{}')], [name, Buffer.from('x')]]));
    assert.throws(() => G.unpack(z, path.join(d, 'bad')), re);
  }
  fs.writeFileSync(z, ZIP.write([['product-experience-capture/readme.txt', Buffer.from('x')]])); assert.throws(() => G.unpack(z, path.join(d, 'bad')), /no manifest/);
  assert.match(G.steps('edge', 'F', false).join(' '), /edge:\/\/extensions[\s\S]*Load unpacked and select the folder F/);
  assert.match(G.steps('chrome', 'F', true).join(' '), /Reload/); assert.match(G.steps('firefox', 'F').join(' '), /removes it when it closes/);
});

// grouped by product: Acme is not a registered ecosystem here, so its releases' own name; several products together; no empty fields
const RE_LIST = /\nAcme\n  Knowledge Base \[acme\][^\n]*\n  Bundle \[glossary\] "Glossary Essentials"  version 2 · 1 Reference Demo, 2 Guide References · 1 KB · not installed[\s\S]*Bundle \[broken\] "Broken"  version 1 · 1 KB · not installed[\s\S]*\nCross-Product\n  Bundle \[mix\]/;
const cli = (args, env) => new Promise(r => execFile(process.execPath, [CLI, ...args], { cwd: os.tmpdir(), env: { ...process.env, ...env }, encoding: 'utf8' }, (e, out, err) => r({ code: e ? e.code : 0, out: out + err })));
test('get: the list says what is installed here; downloads are verified and handed to the usual installation; a bad fingerprint changes nothing', () => withMock(async S => {
  const ws = tmp(), env = { PEB_GITHUB_API: S.base, PEB_RELEASES_CACHE: path.join(ws, 'cache.json'), FACTORY_WORKSPACE: ws, FACTORY_CACHE_DIR: path.join(ws, '.cache'), FACTORY_KNOWLEDGE_BASES: path.join(ws, 'kb') };
  await cli(['init', ws], env);
  const L = await cli(['get', '--json'], env), J = JSON.parse(L.out); if (!J.products.length) console.log(L.out); const acme = J.products.flatMap(p => [...p.knowledge, ...p.bundles]);
  assert.deepStrictEqual(acme.map(x => [x.id, x.version, x.installed]).sort(), [['acme', 3, null], ['broken', 1, null], ['glossary', 2, null], ['mix', 1, null]]);
  assert.strictEqual(J.capture.version, '1.10.0');
  assert.match((await cli(['get'], env)).out, RE_LIST);
  const inbox = path.join(ws, 'inbox', 'bundles'), files = () => fs.readdirSync(inbox).filter(n => n !== 'README.md');
  const B = await cli(['get', 'bundle', 'glossary'], env);
  assert.match(B.out, /Verified: size and SHA-256 match[\s\S]*glossary-v2\.pxbundle: NOT imported[\s\S]*stays where it is/, 'the bundle import decides; a package it refuses stays in the inbox');
  assert.deepStrictEqual(files(), ['glossary-v2.pxbundle']);
  const X = await cli(['get', 'bundle', 'broken'], env); assert.notStrictEqual(X.code, 0);
  assert.match(X.out, /does not match the SHA-256[\s\S]*Nothing was changed[\s\S]*download .*broken-v1\.pxbundle and put it, without unzipping, into/); assert.deepStrictEqual(files(), ['glossary-v2.pxbundle']);
  assert.match((await cli(['get', 'bundle', 'nothing'], env)).out, /No Reference Bundle "nothing" is published; available: glossary, mix, broken/);
  S.mode = 'hang'; const O = await cli(['get', '--offline'], env); assert.match(O.out, /Glossary Essentials/, '--offline lists the last known catalog without asking');
}));

test('start: the checklist follows what is installed and the choices made; every step is recognized again, nothing is repeated', () => withMock(async S => {
  const asset = (name, buf) => ({ name, size: buf.length, digest: 'sha256:' + sha(buf), browser_download_url: S.base + '/download/' + name });
  S.extra = { hub: [
    { tag_name: 'informatica-kb-v9', name: 'Informatica — Knowledge Base — v9', body: kbBody(9), assets: [asset('informatica-v9.kb.zip', KB)] },
    { tag_name: 'gov-v1', name: 'Informatica — Reference Bundle — Governance — v1', body: bundleBody, assets: [asset('gov-v1.pxbundle', BUNDLE)] }] };
  const ws = tmp(), kb = path.join(ws, 'kb'), env = { PEB_GITHUB_API: S.base, PEB_RELEASES_CACHE: path.join(ws, 'cache.json'), PEB_LOCAL_FILE: path.join(ws, 'local.json'), FACTORY_WORKSPACE: ws, FACTORY_CACHE_DIR: path.join(ws, '.cache'), FACTORY_KNOWLEDGE_BASES: kb };
  await cli(['init', ws], env);
  const st = async (...a) => { const r = await cli(['start', '--json', ...a], env); assert.strictEqual(r.code, 0, r.out); return JSON.parse(r.out); };
  let s = await st();
  if (!s.steps.setup.installation) return;   // a machine without the browser engine stops at setup (covered by the clean-environment run)
  assert.strictEqual(s.next.step, 'products'); assert.strictEqual(s.products[0].id, 'informatica', 'products with published content first');
  assert.deepStrictEqual(s.products[0].bundles.map(b => b.id), ['gov']);
  assert.match((await cli(['start', '--products', 'informatica,nowhere'], env)).out, /nowhere unknown; known: informatica/);
  s = await st('--products', 'Informatica');
  assert.deepStrictEqual(s.steps.configure.products, ['informatica']);
  assert.ok(['knowledge', 'runtime'].includes(s.next.step)); if (s.next.step === 'knowledge') assert.match(s.next.say, /get knowledge informatica/);
  // the Knowledge Base as the knowledge install leaves it
  fs.mkdirSync(path.join(kb, 'informatica'), { recursive: true }); fs.writeFileSync(path.join(kb, 'informatica', 'kb.json'), '{"title":"Informatica"}'); fs.writeFileSync(path.join(kb, 'informatica', 'current.json'), '{"version":9}');
  s = await st(); assert.strictEqual(s.next.step, 'bundles'); assert.match(s.next.say, /Offer the Reference Bundles/);
  s = await st('--bundles', 'gov'); assert.match(s.next.say, /get bundle gov/);
  fs.writeFileSync(path.join(ws, 'library', 'bundles.json'), JSON.stringify({ bundles: { gov: { version: 1, title: 'Governance' } } }));
  s = await st(); assert.strictEqual(s.next.step, 'capture');
  s = await st('--capture', 'later'); assert.strictEqual(s.next.step, 'create');
  const calls = S.calls.filter(c => /releases/.test(c.url)).length; assert.ok(calls <= 2, 'one request per repository for the whole setup (' + calls + ')');
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(env.PEB_LOCAL_FILE, 'utf8')).onboarding.capture, 'later');
  assert.match((await cli(['start'], env)).out, /Products: Informatica[\s\S]*Reference Bundles: gov[\s\S]*Capture: later[\s\S]*Next: Ready/);
}));

test('get capture and the checklist: a second browser gets only its own steps, nothing is repeated, and Capture is downloaded, confirmed or not confirmed', () => withMock(async S => {
  const ws = tmp(), dir = path.join(ws, 'cap'), env = { PEB_GITHUB_API: S.base, PEB_RELEASES_CACHE: path.join(ws, 'cache.json'), PEB_LOCAL_FILE: path.join(ws, 'local.json'), FACTORY_WORKSPACE: ws, FACTORY_CACHE_DIR: path.join(ws, '.cache'), FACTORY_KNOWLEDGE_BASES: path.join(ws, 'kb') };
  await cli(['init', ws], env);
  const n = () => S.calls.filter(c => /\/files\//.test(c.url)).length;
  const a = await cli(['get', 'capture', 'edge', '--folder', dir], env); assert.strictEqual(a.code, 0, a.out);
  assert.match(a.out, /In Microsoft Edge:\n  1\. Open edge:\/\/extensions[\s\S]*Load unpacked/); const d1 = n();
  const b = await cli(['get', 'capture', 'brave', '--folder', dir], env);
  assert.match(b.out, /already in [\s\S]*In Brave:\n  1\. Open brave:\/\/extensions/); assert.doesNotMatch(b.out, /Microsoft Edge|Downloading/); assert.strictEqual(n(), d1, 'no second download');
  assert.match((await cli(['get', 'capture', 'brave', '--folder', dir], env)).out, /Nothing to do/);
  const st = async (...x) => JSON.parse((await cli(['start', '--json', ...x], env)).out).steps.configure.capture;
  let c = await st('--capture', 'edge');
  assert.strictEqual(c.in_browser, 'unknown'); assert.strictEqual(c.downloaded.folder, path.join(dir, 'chromium')); assert.deepStrictEqual(c.downloaded.browsers, ['edge', 'brave']);
  c = await st('--loaded'); assert.strictEqual(c.in_browser, 'confirmed');
  assert.match((await cli(['start'], env)).out, /Capture: version 1\.10\.0 downloaded to [^\n]*chromium; in Microsoft Edge: confirmed/);
  assert.ok(Array.isArray(c.browsers), 'the browsers found on this computer');
}));
