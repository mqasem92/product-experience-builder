'use strict';
/**
 * Implementation Playbook: build playbook.html from the plan and playbook.json (docs/contracts/playbook.md sections 4 and 5).
 *
 *   check(dir)                 { scope, pb, practice, E, W, stats, coverage, gaps }   the plan's resolved scope (PLAYBOOK-10), its
 *                              creation context, the shared scenario (when there is one), the content's validation, its quality
 *                              checks (quality.js) and its practice links against the practice guide
 *   checkPart(dir, phase)      { E, W } of one author's part (parts.js), against the current playbook.json
 *   build(dir, { package, check, reason })   { file, bytes, ms, files, E, W, stats, coverage, revision }   refuses (E) without
 *                              writing when anything is wrong, including the customer's name anywhere in what the learner receives
 *                              (customer-inspired playbooks: the finished page, the decoded practice guide, the title and the file
 *                              names). check: everything but writing. A workspace playbook output records a revision (outputs.js). package (practice only): "single" (default) embeds the practice guide in playbook.html,
 *                              opened from memory on first use; "folder" writes practice/practice.html beside it
 *   assemble(pb, brand, practice)   the page as a string: look.js (appearance before the first paint), the template, its
 *                              runtime and the data without its internal fields (sources and "_"-fields)
 */
const fs = require('fs'), path = require('path');
const PLAN = require('./plan.js'), { validate } = require('./validate.js'), PR = require('./practice.js'), Q = require('./quality.js'), SC = require('./scenario.js'), CTX = require('./context.js');
const PARTS = require('./parts.js'), INSPIRED = require('../content/inspired.js'), zlib = require('zlib');
const ECO = require('../platform/ecosystems.js');

const THEME = path.join(__dirname, '..', 'runtime', 'themes', 'playbook');
const safe = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const internal = dir => path.join(dir, '_internal', 'playbook');

// the plan, its context and its scenario: { scope, ctx, sc, E, W }
function basis(dir) {
  const scope = PLAN.resolveScope(dir);
  if (scope.E.length) return { scope, E: scope.E, W: scope.W || [] };
  const ctx = CTX.of(scope.request), cc = CTX.check(scope.request), E = [...cc.E], W = [...scope.W, ...cc.W];
  let sc = null; try { sc = SC.load(dir); } catch (e) { E.push('scenario.json: ' + e.message); }
  if (sc) { const v = SC.check(sc, scope, { forms: ctx.forms }); E.push(...v.E); W.push(...v.W); }
  return { scope, ctx, sc, E, W };
}
function check(dir) {
  const b = basis(dir), scope = b.scope;
  if (b.E.length) return { scope, E: b.E, W: b.W };
  const f = path.join(internal(dir), 'playbook.json');
  if (!fs.existsSync(f)) return { scope, E: ['no content: ' + f + ' is missing (factory.js playbook skeleton <dir>)'], W: scope.W };
  let pb; try { pb = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return { scope, E: ['playbook.json: ' + e.message], W: scope.W }; }
  const v = validate(pb, scope), q = Q.review(pb, scope, { scenario: b.sc, forms: b.ctx.forms }), src = PR.load(scope);
  if (src && src.E.length) return { scope, pb, E: v.E.concat(q.E, src.E), W: b.W.concat(v.W, q.W), stats: v.stats, gaps: q.gaps, limits: q.limits };
  const p = PR.check(pb, scope, src);
  return { scope, pb, ctx: b.ctx, sc: b.sc, practice: src, E: v.E.concat(q.E, p.E), W: b.W.concat(v.W, q.W, p.W), stats: v.stats, coverage: p.coverage, gaps: q.gaps, limits: q.limits };
}
function checkPart(dir, phase) {
  const b = basis(dir); if (b.E.length) return { E: b.E, W: b.W };
  const f = path.join(internal(dir), 'playbook.json'); if (!fs.existsSync(f)) return { E: ['no content: ' + f + ' (factory.js playbook pack)'], W: [] };
  const pb = JSON.parse(fs.readFileSync(f, 'utf8')), src = PR.load(b.scope), ready = src && !src.E.length;
  const r = PARTS.check(dir, phase, b.scope, pb, { validate: x => validate(x, b.scope), review: (x, tasks) => Q.review(x, b.scope, { scenario: b.sc, forms: b.ctx.forms, tasks }),
    practice: x => ready ? PR.check(x, b.scope, src) : { E: [], W: [] } });
  if (src && !ready) r.W.push('practice links are checked once the practice guide is built (' + src.E[0] + ')');
  return r;
}

// what the learner's page carries: the content without its internal fields (sources, "_"-prefixed notes; contract section 4)
// fp: each task's material fingerprint, so that a learner's completion is offered for review when what it configures changed (contract section 4)
function pageData(pb) {
  const x = JSON.parse(JSON.stringify(pb, (k, v) => k === 'sources' || k.startsWith('_') ? undefined : v));
  for (const [id, t] of Object.entries(pb.tasks || {})) if (t.applicable && x.tasks[id]) x.tasks[id].fp = Q.fingerprint(t);
  return x;
}
// customer-inspired: the customer's names anywhere the learner receives them (the page, the decoded practice guide, the file names)
function leaks(forms, items) { return INSPIRED.find(items, forms).map(h => 'the ' + h.where + ' names the customer ("' + h.name + '" in "' + h.text + '"): nothing was written (customer-inspired, never customer-represented)'); }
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
  if (c.ctx && c.ctx.forms.length) {
    const L = leaks(c.ctx.forms, [{ where: 'page', text: html }, { where: 'practice guide', text: pr ? (pr.payload ? zlib.gunzipSync(Buffer.from(pr.payload, 'base64')).toString('utf8') : pr.practiceHtml) : '' },
      { where: 'playbook folder name', text: path.basename(dir) }, { where: 'title', text: c.pb.title }, { where: 'id', text: c.pb.id }]);
    if (L.length) return { E: L, W: c.W };
  }
  if (opts.check) return { E: [], W: c.W, stats: c.stats, coverage: c.coverage, gaps: c.gaps, limits: c.limits, page: Buffer.byteLength(html), checked: true };
  const file = path.join(dir, 'playbook.html'), files = [file];
  fs.writeFileSync(file, html);
  // the folder package's practice page; a practice page left by an earlier folder build is removed (only ours, by its bridge)
  const pf = path.join(dir, PR.FOLDER, PR.FILE);
  if (pr && pack === 'folder') { fs.mkdirSync(path.dirname(pf), { recursive: true }); fs.writeFileSync(pf, pr.practiceHtml); files.push(pf); }
  else if (fs.existsSync(pf) && fs.readFileSync(pf, 'utf8').includes('id="' + PR.MARK + '"')) { fs.unlinkSync(pf); try { fs.rmdirSync(path.dirname(pf)); } catch (e) { /* other files stay */ } }
  const bytes = files.reduce((n, f) => n + fs.statSync(f).size, 0);
  const out = { file, files, bytes, page: Buffer.byteLength(html), package: pr ? pack : null, ms: Date.now() - t0, E: [], W: c.W, stats: c.stats, coverage: c.coverage };
  fs.writeFileSync(path.join(internal(dir), 'build.json'), JSON.stringify({ built_at: new Date().toISOString(), methodology: c.scope.request.methodology,
    package: out.package, practice: c.practice ? c.practice.ref : null, bytes: out.bytes, page: out.page, ms: out.ms, stats: c.stats, coverage: c.coverage || null, gaps: c.gaps || [], warnings: c.W }, null, 2) + '\n');
  // a workspace playbook output records the artifacts that produced this build (a new revision only when they changed)
  const OUT = require('./outputs.js');
  if (OUT.isOutput(dir)) out.revision = OUT.record(dir, { reason: opts.reason || 'build', page: out.page, bytes: out.bytes, fingerprints: Object.fromEntries(Object.entries(c.pb.tasks).filter(([, t]) => t.applicable).map(([id, t]) => [id, Q.fingerprint(t)])) });
  return out;
}

module.exports = { check, checkPart, build, assemble, pageData, THEME };
