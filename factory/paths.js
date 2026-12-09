'use strict';
/**
 * INFA Demo Factory — the workspace layout (G1.5). The only place that knows the lifecycle folders:
 *
 *   inbox/{demos,guides}/                  waiting recordings (and, for demos, exported Studio edits and looks)
 *   recordings/{demos,guides}/<id>/        imported recordings; guide recordings keep their task catalogs in _internal/catalog/
 *   references/demos/<id>/                 Reference Demos (the customer library)
 *   references/guides/<id>/                Guide References (validated, directly playable guide.html)
 *   outputs/demos/<customer>/<demo>/       customer demos
 *   outputs/guides/<customer>/<guide>/     customer guides; outputs/guides/general/<guide>/ generic composed guides
 *                                          (plans and pins since C1; the guide build is C2, not available yet)
 *   customers/<slug>/                      customer research, shared by demos and guides; world.json = its business world (F1)
 *   references/worlds/<recording>/         the business world of a guide recording (F1; shared by its Guide References)
 *   references/knowledge/<product>/        product concepts retained from the Knowledge Base (F1; shared, cited, versioned)
 *
 * Stored references between items are repo-relative paths (pins) or ids (recording ids, demo ids).
 */
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const KINDS = ['demos', 'guides'];
const STAGES = ['inbox', 'recordings', 'references', 'outputs'];
const at = (stage, kind, ...p) => {
  if (!STAGES.includes(stage) || !KINDS.includes(kind)) throw new Error('unknown workspace folder ' + stage + '/' + kind);
  return path.join(ROOT, stage, kind, ...p);
};
const LABELS = {
  'recordings/demos': 'Recording', 'recordings/guides': 'Guide recording',
  'references/demos': 'Reference demo', 'references/guides': 'Guide reference',
  'outputs/demos': 'Customer demo', 'outputs/guides': 'Customer guide',
};

// where a folder sits in the layout: { stage, kind, label } (null outside the lifecycle folders)
function kindOf(dir) {
  const r = path.relative(ROOT, path.resolve(dir)).split(path.sep);
  if (r[0] === '..' || !STAGES.includes(r[0]) || !KINDS.includes(r[1])) return null;
  return { stage: r[0], kind: r[1], label: LABELS[r[0] + '/' + r[1]] || null };
}
// a stored repo-relative path (pins, requests) ⇄ an absolute folder
const store = dir => path.relative(ROOT, path.resolve(dir)).split(path.sep).join('/');
const resolveStored = p => path.resolve(ROOT, p);

module.exports = {
  ROOT, KINDS, STAGES, LABELS, kindOf, store, resolveStored,
  inbox: (kind, ...p) => at('inbox', kind, ...p),
  recordings: (kind, ...p) => at('recordings', kind, ...p),
  references: (kind, ...p) => at('references', kind, ...p),
  outputs: (kind, ...p) => at('outputs', kind, ...p),
  customers: (...p) => path.join(ROOT, 'customers', ...p),
  cache: (...p) => path.join(ROOT, '.cache', ...p),
  worlds: (...p) => path.join(ROOT, 'references', 'worlds', ...p),
  knowledge: (...p) => path.join(ROOT, 'references', 'knowledge', ...p),
};
