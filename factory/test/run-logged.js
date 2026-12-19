'use strict';
// npm run test:log — the engine tests with their logs kept, so a failure keeps its test name and details (L-161):
//   .metrics/tests/<time>.txt   the full spec output (what npm test prints)
//   .metrics/tests/<time>.xml   JUnit: every test with its file, duration and failure message
// Prints the failing tests' names at the end and exits with the test run's code. The tests themselves use a temporary
// workspace (factory/test/env.js); only these two log files are written, in the installation's ignored .metrics folder.
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..'), DIR = path.join(ROOT, '.metrics', 'tests');
fs.mkdirSync(DIR, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-'), txt = path.join(DIR, stamp + '.txt'), xml = path.join(DIR, stamp + '.xml');
const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js')).map(f => path.join('factory', 'test', f));
const r = spawnSync(process.execPath, ['--require', './factory/test/env.js', '--test', '--test-reporter=spec', '--test-reporter-destination=stdout',
  '--test-reporter=junit', '--test-reporter-destination=' + xml, ...files], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
const out = (r.stdout || '') + (r.stderr || '');
fs.writeFileSync(txt, out);
const sum = out.split('\n').filter(l => /^ℹ (tests|pass|fail|duration_ms)/.test(l)).join('\n');
const failed = fs.existsSync(xml) ? [...fs.readFileSync(xml, 'utf8').matchAll(/<testcase name="([^"]*)"[^>]*?(?:file="([^"]*)")?[^>]*>\s*<failure/g)].map(m => m[1] + (m[2] ? ' (' + path.basename(m[2]) + ')' : '')) : [];
console.log(sum);
if (failed.length) console.log('Failed:\n' + failed.map(f => '  - ' + f).join('\n'));
console.log('Logs: ' + path.relative(ROOT, txt) + ' · ' + path.relative(ROOT, xml));
process.exit(r.status == null ? 1 : r.status);
