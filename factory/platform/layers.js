'use strict';
/**
 * Product Experience Builder: the engine's layers (Phase 2A), one table for two uses:
 *   - factory/test/layers.test.js: dependencies point to the same folder or a lower layer; the Demo, Guide and Playbook domains never use each other;
 *   - platform/memo.js: a component's validation fingerprint covers its own folder and every lower layer (a superset of
 *     what it can use, guaranteed by the test), so a change elsewhere keeps its validation results valid.
 *
 *   LAYER        top-level folder of factory/ → layer (factory.js and factory/cli/ are the CLI: "cli"; update/ is self-contained, layer 0)
 *   SAME         allowed uses between different folders of one layer ("from>to")
 *   folderOf(rel)   the top-level folder of a path relative to factory/
 *   scope(folder)   the folders a component's fingerprint covers (null: the whole engine)
 */
const LAYER = { update: 0, platform: 0, capture: 1, evidence: 2, content: 2, knowledge: 2, library: 3, runtime: 3, guides: 4, demos: 4, playbooks: 4, cli: 5 };
const SAME = new Set(['content>knowledge', 'library>runtime', 'platform>update']);   // update/: the self-contained update core (Node.js built-ins and Git); the registry shares its insertService
const folderOf = rel => rel.startsWith('cli/') || !rel.includes('/') ? 'cli' : rel.split('/')[0];
function scope(folder) {
  if (!(folder in LAYER) || folder === 'cli') return null;
  return Object.keys(LAYER).filter(f => f !== 'cli' && (f === folder || LAYER[f] < LAYER[folder] || (LAYER[f] === LAYER[folder] && SAME.has(folder + '>' + f))));
}

module.exports = { LAYER, SAME, folderOf, scope };
