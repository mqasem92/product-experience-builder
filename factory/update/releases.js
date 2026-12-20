'use strict';
/**
 * Release discovery and verified downloads (docs/contracts/distribution.md). Node.js built-ins only: factory/update/ is self-contained.
 * Everything a user is offered (products, packages, versions, sizes, fingerprints, contents and counts) is read from the published releases
 * of the repositories that knowledge/distribution.json names; nothing about them is kept in the Builder.
 *
 *   config(root)                 knowledge/distribution.json ($PEB_GITHUB_API replaces the API address, for tests)
 *   releases(root, repo, o)      the published releases of a repository (drafts and pre-releases left out), newest first, cached in
 *                                <root>/.releases-cache.json (machine-local, ignored by Git). A list checked less than o.maxAge ago (default 10 min) is used
 *                                without asking; otherwise one request, conditional (If-None-Match) so that an unchanged list is not sent again. Without sign-in
 *                                GitHub allows 60 requests an hour per address, and a conditional one may count too: hence the age. o.ms (default 10 s);
 *                                o.refresh: ask now; o.offline: the cache only.
 *                                → { list, fresh, checked, error }: on a failure the cached list and why it failed
 *   catalog(root, o)             { knowledge, bundles, capture, errors, checked }: the newest version of every package, with its earlier versions
 *   download(url, dest, o)       streams to <dest>.part, checks the size and the SHA-256 that GitHub publishes, then renames it to <dest>;
 *                                o.size, o.sha256 ("sha256:…" or hex), o.idle (ms without data before giving up, default 30 s), o.progress(bytes, size)
 *   title(name) · summary(body) · table(body, heading) · newer(a, b)     the parsing, for the tests
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { Readable } = require('stream');

const UA = 'product-experience-builder';
const CACHE = root => process.env.PEB_RELEASES_CACHE || path.join(root, '.releases-cache.json');   // the variable: for tests
function config(root) {
  const c = JSON.parse(fs.readFileSync(path.join(root, 'knowledge', 'distribution.json'), 'utf8'));
  if (process.env.PEB_GITHUB_API) c.api = process.env.PEB_GITHUB_API.replace(/\/+$/, '');
  return c;
}
const readCache = root => { try { return JSON.parse(fs.readFileSync(CACHE(root), 'utf8')); } catch { return {}; } };
// one repository's entry, merged into the file as it is at the moment of writing: lists fetched side by side never erase each other
function saveEntry(root, repo, entry) {
  const c = { ...readCache(root), [repo]: entry }, f = CACHE(root), t = f + '.' + process.pid + '.' + Math.random().toString(36).slice(2) + '.tmp';
  fs.writeFileSync(t, JSON.stringify(c) + '\n'); fs.renameSync(t, f);
}
const trim = r => ({ tag: r.tag_name, name: r.name || r.tag_name, body: r.body || '', published: r.published_at,
  assets: (r.assets || []).map(a => ({ name: a.name, size: a.size, digest: a.digest || null, url: a.browser_download_url })) });
const reason = (e, ms) => e && e.name === 'TimeoutError' ? 'no answer within ' + Math.round(ms / 1000) + ' s'
  : e && e.cause && (e.cause.code || (e.cause.errors && e.cause.errors[0] && e.cause.errors[0].code)) ? 'no connection (' + (e.cause.code || e.cause.errors[0].code) + ')'
  : e && e.message === 'fetch failed' ? 'no connection' : (e && e.message) || String(e);

async function releases(root, repo, o = {}) {
  const C = readCache(root), had = C[repo], ms = o.ms || 10000;
  const cached = error => ({ list: had ? had.list : [], fresh: false, checked: had ? had.checked : null, error });
  if (o.offline) return cached(had ? null : 'not checked yet');
  const age = had && had.checked ? Date.now() - Date.parse(had.checked) : Infinity, maxAge = o.maxAge == null ? 10 * 60000 : o.maxAge;
  if (!o.refresh && age < maxAge) return { list: had.list, fresh: true, checked: had.checked, error: null, recent: true };   // checked moments ago: no request
  try {
    const res = await fetch(config(root).api + '/repos/' + repo + '/releases?per_page=100', { signal: AbortSignal.timeout(ms),
      headers: { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': UA, ...(had && had.etag ? { 'if-none-match': had.etag } : {}) } });
    const now = new Date().toISOString();
    if (res.status === 304 && had) { had.checked = now; saveEntry(root, repo, had); return { list: had.list, fresh: true, checked: now, error: null }; }
    if (!res.ok) {
      const limited = [403, 429].includes(res.status) && res.headers.get('x-ratelimit-remaining') === '0', reset = +res.headers.get('x-ratelimit-reset');
      return cached(limited ? "GitHub's limit for requests without sign-in is reached" + (reset ? ' until ' + new Date(reset * 1000).toLocaleTimeString() : '')
        : res.status === 404 ? 'the repository ' + repo + ' was not found' : 'GitHub answered ' + res.status);
    }
    const list = (await res.json()).filter(r => !r.draft && !r.prerelease).map(trim);
    saveEntry(root, repo, { etag: res.headers.get('etag'), checked: now, list });
    return { list, fresh: true, checked: now, error: null };
  } catch (e) { return cached(reason(e, ms)); }
}

// ---- the release text, written by the Hub's publishing rules (RELEASING.md): "<Product> — <Type> — [<Name> — ]v<N>" ----
function title(name) {
  const p = String(name || '').split(/\s+[—–]\s+/), v = /^v\d+$/i.test(p[p.length - 1] || '') ? p.pop() : null;
  return { product: p[0] || '', type: p[1] || '', name: p.slice(2).join(' — '), version: v };
}
const plain = s => String(s).replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/`([^`]+)`/g, '$1').trim();
// the first paragraph of prose: what the package is
function summary(body) {
  for (const p of String(body || '').replace(/\r\n/g, '\n').split(/\n\s*\n/)) {
    const t = p.trim(); if (!t || /^(\*\*\[|#|\||<|---|!\[)/.test(t)) continue;
    return plain(t.replace(/\s*\n\s*/g, ' '));
  }
  return '';
}
// the table under a "## <heading>" line: [{ <column>: text }] (column names in lower case)
function table(body, heading) {
  const L = String(body || '').replace(/\r\n/g, '\n').split('\n'), i = L.findIndex(l => new RegExp('^#{2,3}\\s+' + heading, 'i').test(l.trim()));
  if (i < 0) return [];
  const rows = []; let j = i + 1; while (j < L.length && !L[j].trim().startsWith('|')) { if (/^#/.test(L[j].trim())) return []; j++; }
  for (; j < L.length && L[j].trim().startsWith('|'); j++) rows.push(L[j].trim().replace(/^\||\|$/g, '').split('|').map(c => plain(c)));
  if (rows.length < 2) return [];
  const head = rows[0].map(h => h.toLowerCase());
  return rows.slice(2).map(r => Object.fromEntries(head.map((h, k) => [h, r[k] || ''])));
}
const parts = v => String(v).split('.').map(Number);
const newer = (a, b) => { const x = parts(a), y = parts(b); for (let k = 0; k < Math.max(x.length, y.length); k++) if ((x[k] || 0) !== (y[k] || 0)) return (x[k] || 0) > (y[k] || 0); return false; };
const digest = a => a.digest && /^sha256:[0-9a-f]{64}$/.test(a.digest) ? a.digest.slice(7) : null;

function ecosystems(root) {
  try { return JSON.parse(fs.readFileSync(path.join(root, 'knowledge', 'ecosystems.json'), 'utf8')).ecosystems.map(e => ({ id: e.id, title: e.title || e.id })); } catch { return []; }
}

async function catalog(root, o = {}) {
  const c = config(root), [H, K] = await Promise.all([releases(root, c.hub.repository, o), releases(root, c.capture.repository, o)]);
  const E = ecosystems(root), ecoOf = p => { const x = E.find(e => e.title.toLowerCase() === p.toLowerCase() || e.id === p.toLowerCase()); return x ? x.id : null; };
  const out = { knowledge: [], bundles: [], capture: null, errors: [], checked: H.checked };
  if (H.error) out.errors.push({ source: 'hub', repository: c.hub.repository, error: H.error, cached: H.list.length > 0 });
  if (K.error) out.errors.push({ source: 'capture', repository: c.capture.repository, error: K.error, cached: K.list.length > 0 });
  const found = new Map();
  for (const r of H.list) for (const kind of ['knowledge', 'bundle']) {
    const spec = c.hub[kind], m = new RegExp(spec.tag).exec(r.tag), a = m && r.assets.find(x => new RegExp(spec.asset, 'i').test(x.name));
    if (!a) continue;   // the file decides: a .kb.zip is never a bundle
    const t = title(r.name), item = { kind, id: m.groups.id, version: +m.groups.version, product: t.product, title: t.name || (t.product + ' ' + t.type).trim(),
      ecosystem: kind === 'knowledge' ? m.groups.id : ecoOf(t.product), summary: summary(r.body), file: a.name, size: a.size, sha256: digest(a), url: a.url,
      page: 'https://github.com/' + c.hub.repository + '/releases/tag/' + r.tag, published: r.published };
    if (kind === 'knowledge') {
      const rows = table(r.body, 'What it covers'), num = rows.length ? Object.keys(rows[0]).find(k => rows.every(x => /^\d[\d,]*$/.test(x[k]))) : null;
      // the count: the numeric column of the coverage table, else the opening "<number> [official] <unit>" of the description
      const lead = /^(\d[\d,]*)\s+(?:official\s+)?([a-z]+)/i.exec(item.summary);
      item.areas = rows.map(x => x[Object.keys(x)[0]]);
      item.documents = num ? rows.reduce((s, x) => s + +x[num].replace(/,/g, ''), 0) : lead ? +lead[1].replace(/,/g, '') : null;
      item.unit = num ? num.toLowerCase() : lead ? lead[2].toLowerCase() : 'documents';
    } else {
      item.items = table(r.body, 'What is inside').map(x => { const k = Object.keys(x); return { title: x[k[0]], type: x.type || '', about: x[k[2]] || '' }; });
      item.demos = item.items.filter(x => /^reference demo/i.test(x.type)).length; item.guides = item.items.filter(x => /^guide reference/i.test(x.type)).length;
      item.cross = /^cross-product$/i.test(t.product);
    }
    const key = kind + ':' + item.id, prev = found.get(key);
    if (!prev) found.set(key, { ...item, versions: [item.version] });
    else if (item.version > prev.version) found.set(key, { ...item, versions: [...prev.versions, item.version].sort((x, y) => y - x) });
    else prev.versions.push(item.version);
    break;
  }
  for (const v of found.values()) (v.kind === 'knowledge' ? out.knowledge : out.bundles).push(v);
  const caps = [];
  for (const r of K.list) {
    const m = new RegExp(c.capture.tag).exec(r.tag); if (!m) continue;
    const assets = {};
    for (const a of r.assets) { const f = new RegExp(c.capture.asset).exec(a.name); if (f && a.name.includes(m.groups.version)) assets[f.groups.family] = { file: a.name, size: a.size, sha256: digest(a), url: a.url }; }
    if (Object.keys(assets).length) caps.push({ version: m.groups.version, published: r.published, summary: summary(r.body), assets, page: 'https://github.com/' + c.capture.repository + '/releases/tag/' + r.tag });
  }
  caps.sort((x, y) => newer(x.version, y.version) ? -1 : newer(y.version, x.version) ? 1 : 0);
  if (caps.length) out.capture = { ...caps[0], versions: caps.map(x => x.version), browsers: c.capture.browsers, names: c.capture.names, kept: c.capture.kept };
  return out;
}

async function download(url, dest, o = {}) {
  const part = dest + '.part', idle = o.idle || 30000, ac = new AbortController(); let timer, out = null;
  const arm = () => { clearTimeout(timer); timer = setTimeout(() => ac.abort(new Error('the download stopped (no data for ' + Math.round(idle / 1000) + ' s)')), idle); };
  fs.mkdirSync(path.dirname(dest), { recursive: true }); arm();
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'follow', signal: ac.signal });
    if (!res.ok || !res.body) throw new Error('the download answered ' + res.status);
    const h = crypto.createHash('sha256'); let n = 0; out = fs.createWriteStream(part);
    for await (const chunk of Readable.fromWeb(res.body)) {
      arm(); h.update(chunk); n += chunk.length;
      if (!out.write(chunk)) await new Promise(r => out.once('drain', r));
      if (o.progress) o.progress(n, o.size);
    }
    await new Promise((r, j) => out.end(e => e ? j(e) : r())); out = null;
    const sha = h.digest('hex'), want = o.sha256 ? String(o.sha256).replace(/^sha256:/, '') : null;
    if (o.size != null && n !== o.size) throw new Error('the download is incomplete (' + n + ' of ' + o.size + ' bytes)');
    if (want && sha !== want) throw new Error('the file does not match the SHA-256 fingerprint published with it');
    fs.renameSync(part, dest);
    return { file: dest, size: n, sha256: sha, verified: !!want };
  } catch (e) {
    if (out) await new Promise(r => { out.once('close', r); out.destroy(); });
    fs.rmSync(part, { force: true });
    throw new Error(ac.signal.aborted && ac.signal.reason instanceof Error ? ac.signal.reason.message : reason(e, idle));
  } finally { clearTimeout(timer); }
}

module.exports = { config, releases, catalog, download, title, summary, table, newer, CACHE };
