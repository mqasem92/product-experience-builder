'use strict';
/**
 * Factory CLI: Capture Assistant (optional, factory/capture/navattic/assistant.js): authorized Navattic flow → validated HAR in inbox/.
 * The capture is staged in a private temporary folder, checked (completeness, sanitization, a trial import there)
 * and only then placed in inbox/ under a new name. A failed capture leaves inbox/ and recordings/ untouched.
 */
const { fs, path, execFileSync, PATHS, ROOT, OS, F, E, rel, die, pos, opt, chrome, node, kebab, taken } = require('./common.js');

async function capture() {
  const CA = require('../capture/navattic/assistant.js');
  const needChrome = () => chrome() || die('no local Chromium: run "npx playwright install chromium" once, or set CHROME');
  if (pos[0] === 'login') {
    const ch = needChrome();
    console.log('A normal browser window opens (not automated). Log in to Navattic yourself, e.g. "Continue with Google", open your demo once, then QUIT the browser: ' + OS.QUIT_BROWSER + '.');
    await CA.login(ch);
    console.log('Browser closed. The session is kept in ' + CA.PROFILE + ' (private to your user; ' + OS.SESSION_PROTECTION + ').');
    return;
  }
  const url = pos[0] || die('capture login | capture "<Navattic editor URL>" --id <name> --demo [--reference] | --guide');
  if (!CA.URL_RE.test(url)) die('give the Navattic editor URL of the flow: https://app.navattic.com/<workspace>/product-demos/<id>?flow_id=<flow>');
  const id = kebab(opt.id || die('--id <name> is required (short kebab-case name of the journey)'));
  // the purpose decides the kind (no silent default): teaching a task = guide recording; showcasing a capability = demo recording
  if (opt.reference) opt.demo = true;   // --reference prepares a Reference Demo: it implies --demo
  if (opt.guide && opt.demo) die(opt.reference ? '--reference prepares a Reference Demo; it applies to demo recordings only (not --guide)' : 'give --demo or --guide, not both');
  if (!opt.guide && !opt.demo) die('say what the capture is for: --demo (showcase a capability: a Reference Demo journey) or --guide (teach a task: a guide recording). The purpose decides it; nothing is assumed and nothing was captured.');
  const ch = needChrome();
  const kind = opt.guide ? 'guides' : 'demos', target = PATHS.inbox(kind, id + '.har');
  if (taken(id)) die(rel(taken(id)) + ' already exists: choose another --id (nothing is overwritten; ids are unique across demos and guides)');
  const stage = fs.mkdtempSync(path.join(require('os').tmpdir(), 'df-capture-'));   // mode 700
  let report;
  try {
    const playwright = require('../platform/browser.js').loadPlaywright();
    const res = await CA.capture({ url, id, outDir: stage, playwright, chrome: ch, headless: opt.headless });
    report = res.report;
    const problems = CA.audit(res.har);
    if (problems.length) throw new Error('sanitization check failed: ' + problems.slice(0, 3).join('; '));
    // trial import into the staging folder, with the Factory importer (as a separate process)
    let out = '';
    try { out = execFileSync(process.execPath, [E('factory/capture/navattic/import-har.js'), '--input', res.har, '--output', path.join(stage, 'trial'), '--id', id], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { throw new Error('the importer rejected the capture: ' + (String(e.stderr || e.message).split('\n').find(l => /ERROR|Error/.test(l)) || 'no details')); }
    const num = re => +((out.match(re) || [])[1] || 0);
    const steps = num(/Flow steps:\s+(\d+)/), caps = num(/Captures:\s+(\d+)/), unresolved = num(/Unresolved:\s+(\d+)/);
    if (!steps || !caps) throw new Error('the trial import found ' + steps + ' flow steps and ' + caps + ' screens');
    report.trial_import = { flow_steps: steps, screens: caps, unresolved_assets: unresolved };
    // place it: copy beside the target under a hidden name, then rename (no half-written file in inbox/)
    fs.mkdirSync(PATHS.inbox(kind), { recursive: true });
    const part = PATHS.inbox(kind, '.' + id + '.har.partial');
    fs.copyFileSync(res.har, part); fs.renameSync(part, target);
  } catch (e) {
    console.error('Capture failed: ' + e.message + '. Nothing was placed in the inbox.');
    process.exitCode = 1;
    return;
  } finally { fs.rmSync(stage, { recursive: true, force: true }); }
  const r = report, miss = r.assets_missing.length;
  console.log('Captured "' + (r.flow || id) + '": ' + r.steps + ' steps, ' + r.screens + ' screens, ' + (r.assets_referenced - miss) + '/' + r.assets_referenced + ' assets' + (miss ? ' (' + miss + ' not available on Navattic: ' + r.assets_missing.slice(0, 2).map(a => { let n = a.url.split('/').pop(); try { const d = Buffer.from(n, 'base64url').toString('utf8'); if (/^https?:\/\//.test(d)) n = d.replace(/^https?:\/\//, ''); } catch {} return n + (a.status ? ' ' + a.status : ''); }).join(', ') + ')' : '') + ' in ' + r.seconds + ' s');
  console.log('Validated: trial import ' + r.trial_import.flow_steps + ' flow steps, ' + r.trial_import.screens + ' screens, ' + r.trial_import.unresolved_assets + ' unresolved assets; sanitization check passed.');
  console.log('Placed: ' + rel(target) + ' (' + (fs.statSync(target).size / 1048576).toFixed(0) + ' MB)');
  if (!opt.reference) { console.log('Next: factory.js import "' + id + '.har" --id ' + id + ', or "process the inbox"'); return; }
  node('factory.js', ['import', id + '.har', '--id', id, ...(opt.authorization ? ['--authorization', opt.authorization] : [])]);
  node('factory.js', ['reference', id]);
}

module.exports = { commands: { capture: () => capture().catch(e => die(e.message)) } };
