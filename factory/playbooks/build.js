'use strict';
/**
 * Implementation Playbook: build playbook.html from the plan and playbook.json (docs/contracts/playbook.md sections 4 and 5).
 *
 *   check(dir)                 { scope, pb, practice, E, W, stats, coverage }   the plan's resolved scope (PLAYBOOK-10), the
 *                              content's validation and its practice links against the practice guide
 *   build(dir, { package })    { file, bytes, ms, files, E, W, stats, coverage }   refuses (E) without writing when anything is
 *                              wrong. package (practice only): "single" (default) embeds the practice guide in playbook.html,
 *                              opened from memory on first use; "folder" writes practice/practice.html beside it
 *   assemble(pb, brand, practice)   the page as a string: look.js (appearance before the first paint), the template, its
 *                              runtime and the data without its internal fields (sources and "_"-fields)
 */
const fs = require('fs'), path = require('path');
const PLAN = require('./plan.js'), { validate } = require('./validate.js'), PR = require('./practice.js');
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
  const v = validate(pb, scope), src = PR.load(scope);
  if (src && src.E.length) return { scope, pb, E: v.E.concat(src.E), W: scope.W.concat(v.W), stats: v.stats };
  const p = PR.check(pb, scope, src);
  return { scope, pb, practice: src, E: v.E.concat(p.E), W: scope.W.concat(v.W, p.W), stats: v.stats, coverage: p.coverage };
}

// what the learner's page carries: the content without its internal fields (sources, "_"-prefixed notes; contract section 4)
const pageData = pb => JSON.parse(JSON.stringify(pb, (k, v) => k === 'sources' || k.startsWith('_') ? undefined : v));
// the brand as the page needs it (the logo, its accent, the plate it stands on in the dark theme)
const pageBrand = b => b ? { id: b.id, title: b.title, accent: b.accent, logo: b.logo, height: b.height, ground: b.ground } : null;

function assemble(pb, brand, practice) {
  const read = f => fs.readFileSync(path.join(THEME, f), 'utf8');
  // the appearance (theme, accent, sidebar) applies before the first paint: the brand and look.js come first, in <head>
  return '<!DOCTYPE html>\n<html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="generator" content="Product Experience Builder">' +
    '<title>' + esc(pb.title) + '</title><script>window.PLAYBOOK_BRAND=' + safe(pageBrand(brand)) + ';</script><script>' + read('look.js') + '</script>' +
    '<style>' + read('theme.css') + '</style></head><body>' + read('shell.html') +
    '<script>window.PLAYBOOK=' + safe(pageData(pb)) + ';window.PLAYBOOK_PRACTICE=' + safe((practice && practice.data) || null) + ';</script>' +
    // the practice guide (single file): gzip, base64; not parsed as script, read once when Practice Mode first opens
    (practice && practice.payload ? '<script type="application/octet-stream" id="pebpx" data-encoding="gzip-base64">' + practice.payload + '</script>' : '') +
    '<script>' + read('theme.js') + '</script></body></html>\n';
}

function build(dir, opts = {}) {
  const t0 = Date.now(), c = check(dir);
  if (c.E.length) return { E: c.E, W: c.W };
  const pack = opts.package || (c.scope.request && c.scope.request.package) || 'single';
  if (!PR.PACKAGES.includes(pack)) return { E: ['package: "' + pack + '"; one of ' + PR.PACKAGES.join(', ')], W: c.W };
  const pr = c.practice ? PR.page(c.pb, c.practice, pack) : null;
  const html = assemble(c.pb, ECO.brandOfEcosystem(c.scope.m.meta.ecosystem), pr);
  const file = path.join(dir, 'playbook.html'), files = [file];
  fs.writeFileSync(file, html);
  // the folder package's practice page; a practice page left by an earlier folder build is removed (only ours, by its bridge)
  const pf = path.join(dir, PR.FOLDER, PR.FILE);
  if (pr && pack === 'folder') { fs.mkdirSync(path.dirname(pf), { recursive: true }); fs.writeFileSync(pf, pr.practiceHtml); files.push(pf); }
  else if (fs.existsSync(pf) && fs.readFileSync(pf, 'utf8').includes('id="' + PR.MARK + '"')) { fs.unlinkSync(pf); try { fs.rmdirSync(path.dirname(pf)); } catch (e) { /* other files stay */ } }
  const bytes = files.reduce((n, f) => n + fs.statSync(f).size, 0);
  const out = { file, files, bytes, page: Buffer.byteLength(html), package: pr ? pack : null, ms: Date.now() - t0, E: [], W: c.W, stats: c.stats, coverage: c.coverage };
  fs.writeFileSync(path.join(internal(dir), 'build.json'), JSON.stringify({ built_at: new Date().toISOString(), methodology: c.scope.request.methodology,
    package: out.package, practice: c.practice ? c.practice.ref : null, bytes: out.bytes, page: out.page, ms: out.ms, stats: c.stats, coverage: c.coverage || null, warnings: c.W }, null, 2) + '\n');
  return out;
}

module.exports = { check, build, assemble, pageData, THEME };
