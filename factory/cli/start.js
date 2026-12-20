'use strict';
/**
 * Factory CLI: start, the guided setup's checklist (skill getting-started, after install.ps1 / install.sh). Setup → Configure → Create, each step
 * recognized from what is there (resumable: nothing is repeated), plus the few choices that cannot be seen, kept in factory.local.json ("onboarding").
 *
 *   start [--json] [--offline]       the checklist and the one next step
 *   start --products <ids>           the products the user works with (ecosystem ids, comma-separated)
 *   start --bundles <ids|none>       the Reference Bundles the user chose (installed with get bundle); none: decided, nothing for now
 *   start --capture <browser|later>  where the user records (installed with get capture), or later; --loaded: the user confirmed Capture shows
 *                                    in that browser (extensions cannot be inspected: otherwise "not confirmed", or in use when a recording shows it)
 * Products with published content are offered first; the catalog comes from factory/update/releases.js (a recent list is not asked for again).
 */
const { fs, path, PATHS, die, opt, readJSON } = require('./common.js');
const R = require('../update/releases.js');

const LOCAL = process.env.PEB_LOCAL_FILE || path.join(PATHS.ENGINE, 'factory.local.json');   // the variable: tests
const choices = () => (readJSON(LOCAL) || {}).onboarding || {};
function remember(patch) { const j = readJSON(LOCAL) || {}, t = LOCAL + '.' + process.pid + '.tmp'; j.onboarding = { ...(j.onboarding || {}), ...patch, updated: new Date().toISOString() }; fs.writeFileSync(t, JSON.stringify(j, null, 2) + '\n'); fs.renameSync(t, LOCAL); }
const list = v => String(v).split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

async function state() {
  const S = require('./setup.js').summary(), ECO = require('../platform/ecosystems.js'), C = await R.catalog(PATHS.ENGINE, { offline: !!opt.offline }), ch = choices();
  const capture = (readJSON(LOCAL) || {}).capture || null, uv = require('../platform/knowledge.js') && pathHas('uv');
  // Capture: downloaded here (the folder), in the browser (confirmed by the user, or a recording made with it), or unknown (a browser cannot be inspected)
  const newest = C.capture ? C.capture.version : null, seen = S.capture, ver = v => String(v || '0').split('.').map(Number), atLeast = (a, b) => { const x = ver(a), y = ver(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return true; };
  const hereFor = b => capture && capture.folder && fs.existsSync(path.join(capture.folder, 'manifest.json')) && (capture.browsers || [capture.browser]).includes(b);
  const inBrowser = b => (ch.loaded || []).includes(b) ? 'confirmed' : seen ? 'a recording made with Capture ' + seen.version + ' is here' : 'unknown';
  // the products: every registered ecosystem, those with published content first
  const eco = JSON.parse(fs.readFileSync(PATHS.engine('knowledge', 'ecosystems.json'), 'utf8')).ecosystems.map(e => e.id);
  const products = eco.map(id => ({ id, title: ECO.title(id), knowledge: C.knowledge.filter(k => k.ecosystem === id).map(k => ({ id: k.id, version: k.version, size: k.size, documents: k.documents, unit: k.unit })),
    bundles: C.bundles.filter(b => b.ecosystem === id).map(b => ({ id: b.id, title: b.title, version: b.version, size: b.size, demos: b.demos, guides: b.guides, summary: b.summary })) }))
    .sort((a, b) => (b.knowledge.length + b.bundles.length > 0) - (a.knowledge.length + a.bundles.length > 0));
  const chosen = ch.products || null, mine = chosen ? products.filter(p => chosen.includes(p.id)) : [];
  const haveKb = new Map(S.setup.knowledge_bases.map(b => [b.id, b.version])), haveB = new Map(S.content.bundles.map(b => [b.id, b.version]));
  const kbNeeded = mine.flatMap(p => p.knowledge.map(k => ({ ...k, product: p.title, installed: haveKb.get(k.id) || null })));
  const offered = mine.flatMap(p => p.bundles.map(b => ({ ...b, product: p.title, installed: haveB.get(b.id) || null })));
  const steps = {
    setup: { node: S.setup.node, installation: S.setup.browser_engine, uv, knowledge_runtime: S.setup.knowledge_runtime },
    configure: { products: chosen, knowledge: kbNeeded, bundles: { chosen: ch.bundles || null, offered }, capture: { choice: ch.capture || null, newest, downloaded: capture, in_browser: ch.capture && ch.capture !== 'later' ? inBrowser(ch.capture) : null, seen_in_recording: seen || null, browsers: require('./get.js').browsers() } },
    create: { references: { demos: S.content.demo_references, guides: S.content.guide_references }, recordings: S.content.demo_recordings + S.content.guide_recordings, can_make: S.can_make, made: { demos: S.content.demos, guides: S.content.guides, playbooks: S.content.playbooks } },
  };
  const next =
    !S.setup.node.ok ? { step: 'node', say: 'Install Node.js ' + S.setup.node.needs + ' or newer' }
    : !S.setup.browser_engine ? { step: 'setup', say: 'Finish the installation: node factory/factory.js setup' }
    : !chosen ? { step: 'products', say: 'Ask which products the user works with: start --products <ids>' }
    : kbNeeded.some(k => !k.installed) && !S.setup.knowledge_runtime ? { step: 'runtime', say: uv ? 'Set up the knowledge runtime: node factory/factory.js setup' : 'Install uv, then node factory/factory.js setup (Knowledge Bases need it)' }
    : kbNeeded.some(k => !k.installed || k.installed < k.version) ? { step: 'knowledge', say: 'Install: ' + kbNeeded.filter(k => !k.installed || k.installed < k.version).map(k => 'get knowledge ' + k.id).join(', ') }
    : !ch.bundles ? { step: 'bundles', say: offered.length ? 'Offer the Reference Bundles of the chosen products, then start --bundles <ids|none>' : 'No Reference Bundles are published for these products: start --bundles none' }
    : (ch.bundles !== 'none' && ch.bundles.some(id => !haveB.get(id))) ? { step: 'bundles', say: 'Install: ' + ch.bundles.filter(id => !haveB.get(id)).map(id => 'get bundle ' + id).join(', ') }
    : !ch.capture ? { step: 'capture', say: 'Ask whether and where the user will record: start --capture <browser|later>' }
    // already in use (a recording made with the newest version) or already here for this browser: nothing to install again
    : (ch.capture !== 'later' && !hereFor(ch.capture) && !(seen && newest && atLeast(seen.version, newest))) ? { step: 'capture', say: 'Install: get capture ' + ch.capture }
    : { step: 'create', say: 'Ready: summarize and suggest first experiences from what is installed' };
  return { installation: PATHS.ENGINE, workspace: S.workspace.folder, builder: S.builder, products, steps, next, catalog_errors: C.errors };
}
// whether a program is on PATH (the knowledge module has already added uv's usual folder when it was missing)
function pathHas(name) {
  const exe = process.platform === 'win32' ? name + '.exe' : name;
  return (process.env.PATH || '').split(path.delimiter).some(d => d && fs.existsSync(path.join(d, exe)));
}

function print(s) {
  const L = [], st = s.steps, ok = b => b ? 'done' : 'missing', mb = n => n == null ? '' : (n / 1e6).toFixed(1) + ' MB';
  L.push('Installation: ' + s.installation + '\nWorkspace: ' + s.workspace);
  L.push('\nSetup');
  L.push('  Node.js ' + st.setup.node.version + ': ' + (st.setup.node.ok ? 'done' : 'version ' + st.setup.node.needs + ' or newer needed'));
  L.push('  Installation (setup): ' + ok(st.setup.installation));
  L.push('  Knowledge runtime (uv, for Knowledge Bases): ' + (st.setup.knowledge_runtime ? 'done' : st.setup.uv ? 'uv found; run setup' : 'uv not installed'));
  L.push('\nConfigure');
  L.push('  Products: ' + (st.configure.products ? st.configure.products.map(id => (s.products.find(p => p.id === id) || { title: id }).title).join(', ') : 'not chosen yet'));
  if (!st.configure.products) for (const p of s.products) L.push('    ' + p.id + ': ' + p.title + (p.knowledge.length || p.bundles.length ? ' (' + [p.knowledge.length && 'Knowledge Base v' + p.knowledge[0].version + ' ' + mb(p.knowledge[0].size), p.bundles.length && p.bundles.length + ' Reference Bundle(s)'].filter(Boolean).join(', ') + ')' : ' (no published content yet: start from a recording)'));
  for (const k of st.configure.knowledge) L.push('  Knowledge Base ' + k.product + ' v' + k.version + ' (' + mb(k.size) + (k.documents ? ', ' + k.documents.toLocaleString('en-US') + ' ' + k.unit : '') + '): ' + (k.installed >= k.version ? 'installed' : k.installed ? 'v' + k.installed + ' installed, newer available' : 'not installed'));
  const b = st.configure.bundles;
  if (st.configure.products) L.push('  Reference Bundles: ' + (b.chosen === 'none' ? 'none for now' : b.chosen ? b.chosen.join(', ') : b.offered.length ? 'not chosen yet' : 'none published for these products'));
  if (!b.chosen) for (const x of b.offered) L.push('    ' + x.id + ': "' + x.title + '" v' + x.version + ', ' + [x.demos && x.demos + ' Reference Demo(s)', x.guides && x.guides + ' Guide Reference(s)'].filter(Boolean).join(', ') + ', ' + mb(x.size) + (x.installed ? ', installed' : '') + (x.summary ? '. ' + x.summary : ''));
  const c = st.configure.capture;
  const nm = id => (((R.config(PATHS.ENGINE).capture || {}).names || {})[id] || id), d = c.downloaded;
  L.push('  Capture: ' + (c.choice === 'later' ? 'later' : !c.choice ? 'not chosen yet' + (c.browsers.length ? ' (browsers on this computer: ' + c.browsers.map(b => b.name + (b.kept ? '' : ', loaded again after each start')).join('; ') + ')' : '')
    : (d && d.folder ? 'version ' + d.version + ' downloaded to ' + d.folder + (c.newest && d.version !== c.newest ? ' (' + c.newest + ' is published)' : '') : c.seen_in_recording ? 'in use (version ' + c.seen_in_recording.version + ', seen in a recording)' : 'not downloaded yet')
      + '; in ' + nm(c.choice) + ': ' + (c.in_browser === 'unknown' ? 'not confirmed' : c.in_browser)));
  L.push('\nCreate');
  L.push('  Library: ' + st.create.references.demos + ' Reference Demo(s), ' + st.create.references.guides + ' Guide Reference(s), ' + st.create.recordings + ' recording(s)');
  L.push('  You can make: ' + st.create.can_make.join('; '));
  for (const e of s.catalog_errors) L.push('\nPublished content not refreshed (' + e.repository + '): ' + e.error + (e.cached ? '; the last list is used' : ''));
  L.push('\nNext: ' + s.next.say);
  console.log(L.join('\n'));
}

async function start() {
  const eco = JSON.parse(fs.readFileSync(PATHS.engine('knowledge', 'ecosystems.json'), 'utf8')).ecosystems.map(e => e.id);
  if (opt.products !== undefined) { const p = list(opt.products), bad = p.filter(x => !eco.includes(x)); if (!p.length || bad.length) die('products: ' + (bad.join(', ') || 'none given') + ' unknown; known: ' + eco.join(', ')); remember({ products: p }); }
  if (opt.bundles !== undefined) remember({ bundles: String(opt.bundles).toLowerCase() === 'none' ? 'none' : list(opt.bundles) });
  if (opt.capture !== undefined) { const v = String(opt.capture).toLowerCase(), ok = ['chrome', 'edge', 'brave', 'firefox', 'safari', 'later']; if (!ok.includes(v)) die('capture: ' + ok.join(', ')); remember({ capture: v }); }
  // the user confirmed that Capture shows in the chosen browser (a browser's extensions cannot be inspected)
  if (opt.loaded) { const b = (opt.capture !== undefined ? String(opt.capture) : choices().capture || '').toLowerCase(); if (!b || b === 'later') die('loaded: choose the browser first (start --capture <browser>)'); remember({ loaded: [...new Set([...(choices().loaded || []), b])] }); }
  const s = await state();
  if (opt.json) console.log(JSON.stringify(s, null, 1)); else print(s);
}

module.exports = { commands: { start: () => start().catch(e => die(e.message)) }, state };
