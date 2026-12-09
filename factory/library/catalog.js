'use strict';
/**
 * Product Experience Builder: Task Catalogs of guide recordings, read-only (library layer). The catalog file format is written
 * by task discovery (factory/guides/tasks.js) and read here by the library, the guide domain and the CLI.
 *
 *   guideRecordings()   ids of the guide recordings in the workspace
 *   recDirOf(id)        a guide recording's folder · catDirOf(id) its _internal/catalog/ folder
 *   loadCatalog(id)     { id, catalog, stale, why } (null without a catalog); stale when the recording changed after it
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../platform/paths.js');
const readJSON = require('../platform/util.js').loadJSON;

const recDirOf = id => PATHS.recordings('guides', id);
const catDirOf = id => PATHS.internal(recDirOf(id), 'catalog');
const guideRecordings = () => fs.existsSync(PATHS.recordings('guides')) ? fs.readdirSync(PATHS.recordings('guides')).filter(d => fs.existsSync(PATHS.internal(PATHS.recordings('guides', d), 'flow.json'))) : [];

function loadCatalog(id) {
  const f = path.join(catDirOf(id), 'catalog.json');
  if (!fs.existsSync(f)) return null;
  const catalog = readJSON(f), flow = readJSON(PATHS.internal(recDirOf(id), 'flow.json'));
  const stale = !!catalog.source_fingerprint && catalog.source_fingerprint !== flow.source_fingerprint;
  return { id, catalog, stale, why: stale ? 'the recording changed (' + String(flow.source_fingerprint).slice(0, 8) + ' ≠ ' + String(catalog.source_fingerprint).slice(0, 8) + '); run: factory.js guide discover ' + id : '' };
}

module.exports = { guideRecordings, recDirOf, catDirOf, loadCatalog };
