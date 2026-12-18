'use strict';
/**
 * Implementation Playbook: build playbook.html from the plan and playbook.json (docs/contracts/playbook.md section 4).
 *
 *   check(dir)            { scope, pb, E, W, stats }   the plan's resolved scope (PLAYBOOK-10) and the content's validation
 *   build(dir)            { file, bytes, ms, E, W, stats }   refuses (E) without writing when anything is wrong
 *   assemble(pb, brand)   the page as a string (one offline file: the template, its runtime and the data)
 */
const fs = require('fs'), path = require('path');
const PLAN = require('./plan.js'), { validate } = require('./validate.js');
const ECO = require('../platform/ecosystems.js');

const THEME = path.join(__dirname, '..', 'runtime', 'themes', 'playbook');
const safe = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const internal = dir => path.join(dir, '_internal', 'playbook');

function check(dir) {
  const scope = PLAN.resolveScope(dir);
  if (scope.E.length) return { scope, E: scope.E, W: scope.W || [] };
  const f = path.join(internal(dir), 'playbook.json');
  if (!fs.existsSync(f)) return { scope, E: ['no content: ' + f + ' is missing (factory.js playbook skeleton <dir>)'], W: scope.W };
  let pb; try { pb = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return { scope, E: ['playbook.json: ' + e.message], W: scope.W }; }
  const v = validate(pb, scope);
  return { scope, pb, E: v.E, W: scope.W.concat(v.W), stats: v.stats };
}

function assemble(pb, brand) {
  const read = f => fs.readFileSync(path.join(THEME, f), 'utf8');
  return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="generator" content="Product Experience Builder">' +
    '<title>' + esc(pb.title) + '</title><style>' + read('theme.css') + '</style></head><body>' + read('shell.html') +
    '<script>window.PLAYBOOK=' + safe(pb) + ';window.PLAYBOOK_BRAND=' + safe(brand || null) + ';</script>' +
    '<script>' + read('theme.js') + '</script></body></html>\n';
}

function build(dir) {
  const t0 = Date.now(), c = check(dir);
  if (c.E.length) return { E: c.E, W: c.W };
  const html = assemble(c.pb, ECO.brandOfEcosystem(c.scope.m.meta.ecosystem));
  const file = path.join(dir, 'playbook.html');
  fs.writeFileSync(file, html);
  const out = { file, bytes: Buffer.byteLength(html), ms: Date.now() - t0, E: [], W: c.W, stats: c.stats };
  fs.writeFileSync(path.join(internal(dir), 'build.json'), JSON.stringify({ built_at: new Date().toISOString(), methodology: c.scope.request.methodology,
    bytes: out.bytes, ms: out.ms, stats: c.stats, warnings: c.W }, null, 2) + '\n');
  return out;
}

module.exports = { check, build, assemble, THEME };
