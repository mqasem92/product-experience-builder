'use strict';
/**
 * Factory CLI: get, the content a user can install, straight from where it is published (docs/contracts/distribution.md). Products,
 * packages, versions, sizes and contents are read from the published releases (factory/update/releases.js); every download is checked
 * against its published size and SHA-256, then installed the way a file put into the inbox is (knowledge, bundle import).
 *
 *   get [--json] [--offline | --refresh]     what can be installed, by product, and what is installed here (a list checked in the last 10 minutes is
 *                                            used without asking GitHub; --refresh asks now; --offline: the last list)
 *   get knowledge <id or product> [--force]  downloads a Knowledge Base into inbox/knowledge/ and installs it (needs the knowledge runtime: uv, setup)
 *   get bundle <id> [--force]                downloads a Reference Bundle into inbox/bundles/ and installs it (bundle import rules: your changes are kept)
 *   get capture <browser> [--folder <path>] [--force]
 *                                            Product Experience Capture for chrome, edge, brave, firefox or safari, unpacked into one fixed folder
 *                                            (an existing installation stays where it is; new: <home>/Product Experience Capture/<chromium|firefox|safari>,
 *                                            which OneDrive and iCloud Drive do not synchronize), replaced in place by a newer
 *                                            version so that the browser keeps it; the previous download is kept. Prints the steps of a browser new to the
 *                                            folder; a browser that already loads it only reloads it after a newer version.
 * A failed or refused download changes nothing and names the link and the inbox folder for a manual download.
 */
const { fs, path, PATHS, rel, die, pos, opt, readJSON, today } = require('./common.js');
const os = require('os'), { execFileSync } = require('child_process');
const R = require('../update/releases.js'), ZIP = require('../platform/zip.js');

const ENGINE = PATHS.ENGINE, LOCAL = process.env.PEB_LOCAL_FILE || path.join(ENGINE, 'factory.local.json');   // the variable: tests
const local = () => readJSON(LOCAL) || {};
// a list checked in the last 10 minutes is used as it is (fewer requests to GitHub); --refresh asks now, --offline never asks
const ASK = () => ({ offline: !!opt.offline, refresh: !!opt.refresh });
// factory.local.json keeps machine-local choices (workspace, Capture): one key changes, the others stay
function remember(key, value) { const j = { ...local(), [key]: value }, t = LOCAL + '.' + process.pid + '.tmp'; fs.writeFileSync(t, JSON.stringify(j, null, 2) + '\n'); fs.renameSync(t, LOCAL); }
const mb = n => n == null ? '' : n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';   // decimal, as GitHub and the Hub show sizes
const count = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
const where = p => path.relative(ENGINE, p).startsWith('..') ? p : rel(p);

// ---- what is installed here ----
function installedHere() {
  const RT = require('../platform/knowledge.js'), B = require('../library/bundle.js');
  const kb = {}; if (RT.ready()) for (const s of RT.status()) kb[s.id] = +s.version || s.version; else for (const id of RT.installed()) kb[id] = true;
  const bundles = {}; try { for (const [id, b] of Object.entries(B.installed().bundles)) bundles[id] = b.version; } catch { /* no library yet */ }
  let capture = local().capture || null;
  if (!capture) { try { const seen = require('./setup.js').captureSeen(); if (seen) capture = { version: seen.version, seen_in_recording: true, browser: seen.browser }; } catch { /* no recordings */ } }
  return { kb, bundles, capture, runtime: RT.ready() };
}

async function list() {
  const C = await R.catalog(ENGINE, ASK()), H = installedHere(), ECO = require('../platform/ecosystems.js');
  // by product: a registered ecosystem by its title, another product by the name its releases give, bundles of several products together
  const products = new Map(), at = (e, product, cross) => { const k = cross ? 'cross-product' : e || String(product).toLowerCase(); if (!products.has(k)) products.set(k, { ecosystem: e || null, title: cross ? 'Cross-Product' : e && ECO.title(e) !== e ? ECO.title(e) : product || e, knowledge: [], bundles: [] }); return products.get(k); };
  for (const k of C.knowledge) { const have = H.kb[k.id]; at(k.ecosystem, k.product).knowledge.push({ ...k, installed: have || null, update: typeof have === 'number' && have < k.version }); }
  for (const b of C.bundles) { const have = H.bundles[b.id]; at(b.ecosystem, b.product, b.cross).bundles.push({ ...b, installed: have || null, update: !!have && have < b.version }); }
  const cap = C.capture && { ...C.capture, installed: H.capture, update: !!(H.capture && H.capture.version && R.newer(C.capture.version, H.capture.version)) };
  const out = { products: [...products.values()], capture: cap, errors: C.errors, checked: C.checked, runtime: H.runtime };
  if (opt.json) return console.log(JSON.stringify(out, null, 2));
  for (const e of C.errors) console.log((e.cached ? 'Not refreshed' : 'Not available') + ' (' + e.repository + '): ' + e.error + (e.cached ? '; showing the last list.' : '.'));
  if (!out.products.length && !cap) return console.log('Nothing to show: the published content could not be read. Nothing was changed.');
  const state = x => x.update ? 'version ' + x.installed + ' installed, update available' : x.installed ? 'installed' : 'not installed';
  for (const p of out.products) {
    console.log('\n' + p.title);
    for (const k of p.knowledge) console.log('  Knowledge Base [' + k.id + ']  version ' + k.version + ' · ' + (k.documents ? k.documents.toLocaleString('en-US') + ' ' + (k.unit || 'documents') + ' · ' : '') + mb(k.size) + ' · ' + state(k));
    for (const b of p.bundles) console.log('  Bundle [' + b.id + '] "' + b.title + '"  version ' + b.version + ' · ' + [[b.demos && count(b.demos, 'Reference Demo'), b.guides && count(b.guides, 'Guide Reference')].filter(Boolean).join(', '), mb(b.size), state(b)].filter(Boolean).join(' · '));
  }
  if (cap) {
    const fam = f => Object.keys(cap.browsers).filter(b => cap.browsers[b] === f && cap.assets[f]).map(b => cap.names[b]);
    const have = cap.installed ? (cap.installed.seen_in_recording ? '; the newest recording was made with ' + cap.installed.version : '; installed here: ' + cap.installed.version + ' for ' + (cap.names[cap.installed.browser] || cap.installed.browser)) : '';
    console.log('\nProduct Experience Capture ' + cap.version + ' · ' + Object.keys(cap.assets).map(f => fam(f).join(', ')).filter(Boolean).join(' · ') + have + (cap.update ? ' (update available)' : ''));
  }
  console.log('\nTo install: get knowledge <id> · get bundle <id> · get capture <browser>');
}

async function find(kind) {
  const want = String(pos[1] || '').toLowerCase(); if (!want) die('which one? factory.js get lists what can be installed');
  const C = await R.catalog(ENGINE, ASK()), all = kind === 'knowledge' ? C.knowledge : C.bundles;
  const x = all.find(i => i.id === want) || all.find(i => (i.ecosystem === want || i.product.toLowerCase() === want || i.title.toLowerCase() === want));
  if (!x) die((C.errors.length ? 'the published content could not be read (' + C.errors.map(e => e.error).join('; ') + '). ' : '') + 'No ' + (kind === 'knowledge' ? 'Knowledge Base' : 'Reference Bundle') + ' "' + pos[1] + '" is published' + (all.length ? '; available: ' + all.map(i => i.id).join(', ') : '') + '.');
  return x;
}
async function fetchTo(x, dir) {
  const dest = path.join(dir, x.file);
  console.log('Downloading ' + x.file + ' (' + mb(x.size) + ') …');
  try { return await R.download(x.url, dest, { size: x.size, sha256: x.sha256 }); }
  catch (e) { die('the download failed: ' + e.message + '. Nothing was changed.\nTo do it by hand: download ' + x.url + ' and put it, without unzipping, into ' + where(dir) + '/.'); }
}

async function knowledge() {
  const x = await find('knowledge'), H = installedHere(), have = H.kb[x.id], K = require('./knowledge.js');
  if (typeof have === 'number' && have >= x.version && !opt.force) return console.log(x.product + ' Knowledge Base version ' + have + ' is installed, the newest published. Nothing to do.');
  const first = !Object.keys(H.kb).length, d = await fetchTo(x, PATHS.knowledgeInbox());
  console.log('Verified: ' + (d.verified ? 'size and SHA-256 match the published file.' : 'size matches (no fingerprint was published).'));
  if (!H.runtime) return console.log('It waits in ' + where(PATHS.knowledgeInbox()) + '/: Knowledge Bases need the knowledge runtime (install uv, then node factory/factory.js setup), which installs it.');
  K.install();
  if (first && !process.exitCode) console.log('This is the first Knowledge Base here: it can be searched right away.');
}

async function bundle() {
  const x = await find('bundle'), H = installedHere(), have = H.bundles[x.id];
  if (have && have >= x.version && !opt.force) return console.log('"' + x.title + '" version ' + have + ' is installed, the newest published. Nothing to do.');
  const d = await fetchTo(x, PATHS.bundleInbox());
  console.log('Verified: ' + (d.verified ? 'size and SHA-256 match the published file.' : 'size matches (no fingerprint was published).'));
  require('./bundles.js').importBundles(d.file);
}

// ---- Product Experience Capture: one fixed folder per browser family, replaced in place ----
function documents() {
  if (process.platform === 'win32') try {
    const o = execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Shell Folders', '/v', 'Personal'], { encoding: 'utf8', windowsHide: true, timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] });
    const m = /Personal\s+REG_\w+\s+(.+)/.exec(o); if (m && fs.existsSync(m[1].trim())) return m[1].trim();   // also when Documents is moved, e.g. to OneDrive
  } catch { /* the usual place */ }
  return path.join(os.homedir(), 'Documents');
}
// where Capture goes: --folder; else an existing installation stays where it is (the recorded folder, or <Documents>/<folder> from before);
// else the home folder, which OneDrive and iCloud Drive do not synchronize (a synchronized copy can be offline or locked when the browser loads it)
function captureBase(fam) {
  const name = R.config(ENGINE).capture.folder, had = local().capture;
  if (opt.folder) return path.resolve(String(opt.folder));
  if (had && had.folder && had.family === fam && fs.existsSync(path.join(had.folder, 'manifest.json'))) return path.dirname(had.folder);
  const old = path.join(documents(), name); if (fs.existsSync(path.join(old, fam, 'manifest.json'))) return old;
  return path.join(os.homedir(), name);
}
// the browsers installed on this computer, from the program locations in knowledge/distribution.json → [{ id, name, kept }]
function browsers() {
  const c = R.config(ENGINE).capture, at = (c.programs || {})[process.platform] || {};
  const expand = p => p.replace(/%([^%]+)%/g, (m, v) => process.env[v] || m).replace(/^~(?=\/)/, os.homedir());
  return Object.keys(at).filter(id => at[id].some(p => !/%/.test(expand(p)) && fs.existsSync(expand(p))))
    .map(id => ({ id, name: c.names[id], kept: c.kept.includes(id) }));
}
// the entries of the package below its one top folder; a name that could leave the folder refuses the whole package
function unpack(file, dir) {
  const E = ZIP.read(fs.readFileSync(file), /./), names = [...E.keys()].filter(n => !n.endsWith('/'));
  const top = names.length && names.every(n => n.split('/')[0] === names[0].split('/')[0] && n.includes('/')) ? names[0].split('/')[0] + '/' : '';
  if (!names.some(n => n === top + 'manifest.json')) throw new Error('the package has no manifest.json');
  for (const n of names) { const r = n.slice(top.length); if (!r || r.split('/').some(s => s === '..' || s === '') || path.isAbsolute(r) || /[\\:]/.test(r)) throw new Error('the package contains an unsafe name: ' + n); }
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  for (const n of names) { const t = path.join(dir, ...n.slice(top.length).split('/')); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, E.get(n)()); }
}
function steps(browser, folder, update) {
  const scheme = { chrome: 'chrome', edge: 'edge', brave: 'brave' }[browser];
  if (scheme) return update ? ['Open ' + scheme + '://extensions and click Reload on Product Experience Capture. It keeps its recordings and settings.']
    : ['Open ' + scheme + '://extensions (type it in the address bar).', 'Turn on Developer mode (' + (browser === 'edge' ? 'on the left' : 'top right') + ').', 'Choose Load unpacked and select the folder ' + folder, 'Pin it: the puzzle icon in the toolbar, then the pin next to Product Experience Capture.',
      'It stays installed. If Developer mode cannot be turned on, the browser is managed by your company: ask your IT team.'];
  if (browser === 'firefox') return ['Open about:debugging#/runtime/this-firefox', 'Choose Load Temporary Add-on… and select manifest.json in ' + folder,
    'Firefox removes it when it closes (it is not signed by Mozilla): repeat these two steps after each start. Recordings stay. Never choose Remove: that deletes the recordings.'];
  return ['Safari > Settings > Advanced: turn on Show features for web developers.', 'Settings > Developer: Add Temporary Extension…, allow unsigned extensions, select ' + folder,
    'Settings > Extensions: switch on Product Experience Capture and allow it on the sites you record.', 'Safari removes it when it quits and after 24 hours: add it again then. Save recordings as files before quitting Safari.'];
}
async function capture() {
  const b = String(pos[1] || '').toLowerCase(), C = await R.catalog(ENGINE, ASK()), cap = C.capture;
  if (!cap) die('Product Experience Capture could not be found (' + (C.errors.map(e => e.error).join('; ') || 'no release') + '). Nothing was changed.');
  const fam = cap.browsers[b]; if (!fam) die('which browser? ' + Object.keys(cap.browsers).join(', '));
  if (b === 'safari' && process.platform !== 'darwin') die('Safari is on a Mac only. On this computer: ' + Object.keys(cap.browsers).filter(x => x !== 'safari').join(', '));
  const a = cap.assets[fam]; if (!a) die('version ' + cap.version + ' has no package for ' + cap.names[b]);
  const base = captureBase(fam), dir = path.join(base, fam), had = local().capture || {};
  const prepared = had.family === fam && had.folder === dir ? (had.browsers || (had.browser ? [had.browser] : [])) : [];   // browsers already given this folder
  const was = (readJSON(path.join(dir, 'manifest.json')) || {}).version || null;
  if (was === cap.version && !opt.force) {
    remember('capture', { browser: b, browsers: [...new Set([...prepared, b])], family: fam, version: was, folder: dir, installed: had.installed || today() });
    if (prepared.includes(b)) return console.log('Product Experience Capture ' + was + ' is in ' + dir + ', the newest version. Nothing to do.');
    // the same folder serves another browser of the family: no download, only that browser's steps
    return console.log('Product Experience Capture ' + was + ' is already in ' + dir + ' (the newest version).\nIn ' + cap.names[b] + ':\n' + steps(b, dir, false).map((s, i) => '  ' + (i + 1) + '. ' + s).join('\n'));
  }
  const keep = path.join(base, 'downloads'), d = await (async () => { console.log('Downloading ' + a.file + ' (' + mb(a.size) + ') …'); try { return await R.download(a.url, path.join(keep, a.file), { size: a.size, sha256: a.sha256 }); } catch (e) { die('the download failed: ' + e.message + '. Nothing was changed.\nTo do it by hand: ' + cap.page); } })();
  const tmp = dir + '.new';
  try { unpack(d.file, tmp); } catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); die('the package was not unpacked: ' + e.message + '. Nothing was changed.'); }
  // in place: the browser loads the extension from this folder, so it stays the same folder (Chrome, Edge and Brave then only need Reload)
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) fs.rmSync(path.join(dir, f), { recursive: true, force: true });
  for (const f of fs.readdirSync(tmp)) fs.renameSync(path.join(tmp, f), path.join(dir, f));
  fs.rmSync(tmp, { recursive: true, force: true });
  for (const f of fs.readdirSync(keep).filter(f => f.endsWith('-' + fam + '.zip')).sort((x, y) => fs.statSync(path.join(keep, y)).mtimeMs - fs.statSync(path.join(keep, x)).mtimeMs).slice(2)) fs.rmSync(path.join(keep, f), { force: true });
  const all = [...new Set([...prepared, b])];
  remember('capture', { browser: b, browsers: all, family: fam, version: cap.version, folder: dir, installed: today() });
  console.log('Product Experience Capture ' + cap.version + (was ? ' replaces ' + was : '') + ' in ' + dir + ' (verified: ' + (d.verified ? 'size and SHA-256' : 'size') + '; the download is kept in ' + keep + ').');
  // a newer version in a folder a browser already loads: that browser only reloads it; a browser new to the folder gets the full steps
  for (const x of all) if (x === b || (was && cap.kept.includes(x))) console.log('In ' + cap.names[x] + ':\n' + steps(x, dir, !!was && prepared.includes(x) && cap.kept.includes(x)).map((s, i) => '  ' + (i + 1) + '. ' + s).join('\n'));
}

function get() {
  const what = pos[0], run = { knowledge, bundle, capture }[what];
  if (!what) return list();
  if (!run) die('usage: factory.js get [--json] | get knowledge <id> | get bundle <id> | get capture <chrome|edge|brave|firefox|safari> [--folder <path>]');
  return run();
}

module.exports = { commands: { get: () => Promise.resolve(get()).catch(e => die(e.message)) }, documents, unpack, steps, browsers };
