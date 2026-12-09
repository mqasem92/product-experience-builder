'use strict';
// Preloaded by npm test (node --require): every test run gets a temporary workspace root, so no test reads or writes
// the user's workspace (workspace/ or a configured one) or leaves files in the installation folder. The root holds one
// link, factory/ → the engine's factory/, because the fixtures and stored test references are written relative to the
// root (factory/test/fixtures/...). Test processes inherit the root from the runner; the runner removes it at exit
// (the link first, so the engine is never touched).
const fs = require('fs'), path = require('path'), os = require('os');
if (!process.env.FACTORY_TEST_ROOT) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-test-ws-')), link = path.join(root, 'factory');
  fs.symlinkSync(path.resolve(__dirname, '..'), link, process.platform === 'win32' ? 'junction' : 'dir');
  process.env.FACTORY_TEST_ROOT = root;
  process.env.FACTORY_WORKSPACE = root;
  process.on('exit', () => {
    try { fs.unlinkSync(link); } catch { try { fs.rmdirSync(link); } catch { return; } }   // never recurse through the link
    if (!fs.existsSync(link)) fs.rmSync(root, { recursive: true, force: true });
  });
}
