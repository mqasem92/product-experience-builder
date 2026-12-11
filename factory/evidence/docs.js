#!/usr/bin/env node
'use strict';

/**
 * Product Experience Builder — optional supporting context for reference generation (deterministic part)
 *
 * Supporting documents (demo scripts, readiness guides, product documentation) are optional. They live in a
 * `context/` folder next to the recording's .pxcap file: inbox/<kind>/<recording>/context/ → after import
 * recordings/<kind>/<id>/original/<recording>/context/, or recordings/<kind>/<id>/context/ (added later with
 * `factory.js context`). Originals are never changed. This step extracts their text once into
 * <intel>/context/ (re-extracted only when a document changes) and writes context.md, the index the AI
 * author reads. No documents → nothing happens and the workflow is unchanged.
 *
 *   node factory/evidence/docs.js --recording <recordings/demos/id> --intel <references/demos/id/_internal/intelligence>
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const PATHS = require('../platform/paths.js'), ROOT = PATHS.ROOT;
const rel = p => path.relative(ROOT, p) || '.';
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const slug = s => s.normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();

// context folders of a recording: <recording>/context and <recording>/original/**/context (one level)
function folders(rec) {
  const out = [path.join(rec, 'context')];
  const o = path.join(rec, 'original');
  if (fs.existsSync(o)) for (const d of fs.readdirSync(o)) out.push(path.join(o, d, 'context'));
  out.push(path.join(o, 'context'));
  return out.filter(d => fs.existsSync(d) && fs.statSync(d).isDirectory());
}
const documents = rec => folders(rec).flatMap(d => fs.readdirSync(d).filter(f => !f.startsWith('.')).map(f => path.join(d, f)).filter(f => fs.statSync(f).isFile()));

const PY_PDF = 'import sys, fitz\nd = fitz.open(sys.argv[1])\nfor i, p in enumerate(d):\n    sys.stdout.write("\\n=== Page %d ===\\n" % (i + 1) + p.get_text())\n';
// cross-platform PDF fallback: pypdfium2 from a Knowledge Engine's locked environment (knowledge/ecosystems.json, optional)
const KB = (require('../platform/ecosystems.js').engines()[0] || { dir: PATHS.engine('-') }).dir;
const PY_PDFIUM = 'import sys, pypdfium2 as P\nsys.stdout.reconfigure(encoding="utf-8")\nd = P.PdfDocument(sys.argv[1])\nfor i in range(len(d)):\n    sys.stdout.write("\\n=== Page %d ===\\n" % (i + 1) + d[i].get_textpage().get_text_range().replace("\\r\\n", "\\n"))\n';
const run = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
// cross-platform DOCX/ODT/HTML fallback: the document XML read with the system tar (bsdtar reads ZIP containers)
const XML_PART = { '.docx': 'word/document.xml', '.odt': 'content.xml' };
const entities = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
const xmlText = x => entities(x.replace(/<w:tab\/>|<text:tab\/>/g, '\t').replace(/<w:(br|cr)\b[^>]*\/>|<text:line-break\/>/g, '\n')
  .replace(/<\/w:p>|<\/text:p>|<\/text:h>/g, '\n').replace(/<[^>]+>/g, '')).replace(/\n{3,}/g, '\n\n');
const htmlText = h => entities(h.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/<br\b[^>]*>/gi, '\n')
  .replace(/<\/(p|div|h[1-6]|li|tr|section|article|table)>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
// text of one document with the first available local tool; null when no tool can read it.
// macOS keeps its tools first (pdftotext, PyMuPDF, textutil); the fallbacks make PDF, DOCX, ODT and HTML work on Windows too.
function extract(file) {
  const ext = path.extname(file).toLowerCase();
  if (['.txt', '.md', '.csv', '.json'].includes(ext)) return { text: fs.readFileSync(file, 'utf8'), method: 'copied' };
  if (ext === '.pdf') {
    let t = run('pdftotext', ['-layout', file, '-']);
    if (t !== null) return { text: t.split('\f').map((p, i) => '\n=== Page ' + (i + 1) + ' ===\n' + p).join(''), method: 'pdftotext' };
    t = run('python3', ['-c', PY_PDF, file]);
    if (t !== null) return { text: t, method: 'PyMuPDF' };
    if (fs.existsSync(path.join(KB, 'pyproject.toml'))) t = run('uv', ['run', '--quiet', '--frozen', '--directory', KB, 'python', '-c', PY_PDFIUM, path.resolve(file)]);
    if (t !== null) return { text: t, method: 'pypdfium2' };
    return null;
  }
  if (['.docx', '.doc', '.rtf', '.rtfd', '.odt', '.html', '.htm', '.webarchive'].includes(ext)) {
    let t = run('textutil', ['-convert', 'txt', '-stdout', file]);
    if (t !== null) return { text: t, method: 'textutil' };
    if (XML_PART[ext]) t = run(require('../platform/os.js').tar(), ['-xOf', file, XML_PART[ext]]);
    if (t) return { text: xmlText(t), method: 'tar + XML text' };
    if (['.html', '.htm'].includes(ext)) return { text: htmlText(fs.readFileSync(file, 'utf8')), method: 'HTML text' };
    return null;   // .doc, .rtf, .rtfd, .webarchive: macOS textutil only
  }
  return null;
}

function prepare(rec, intel) {
  const docs = documents(rec);
  if (!docs.length) return null;
  const dir = path.join(intel, 'context');
  fs.mkdirSync(dir, { recursive: true });
  const idxFile = path.join(dir, 'index.json');
  const prev = fs.existsSync(idxFile) ? JSON.parse(fs.readFileSync(idxFile, 'utf8')) : { documents: [] };
  const list = [];
  for (const f of docs) {
    const h = sha(f), name = slug(path.basename(f)) + '.txt', txt = path.join(dir, name);
    const old = prev.documents.find(d => d.sha256 === h && d.text && fs.existsSync(path.join(dir, d.text)));
    if (old) { list.push({ ...old, file: rel(f) }); continue; }
    const r = extract(f);
    if (!r || !r.text.trim()) { list.push({ file: rel(f), sha256: h, text: null, status: r ? 'no text found (scanned images?)' : 'not extracted: no local tool for ' + (path.extname(f) || 'this file type') + (path.extname(f).toLowerCase() === '.pdf' ? ' (install poppler or PyMuPDF)' : '') }); continue; }
    fs.writeFileSync(txt, r.text);
    list.push({ file: rel(f), sha256: h, text: name, method: r.method, pages: (r.text.match(/=== Page \d+ ===/g) || []).length || null, chars: r.text.length, status: 'extracted' });
  }
  const index = { schema_name: 'reference-context', schema_version: '1', recording: rel(rec), extracted_at: new Date().toISOString(), documents: list };
  fs.writeFileSync(idxFile, JSON.stringify(index, null, 1));
  const md = ['# Supporting context — ' + path.basename(rec), '',
    'Optional supporting documents provided with the recording (factory/standards/demos/AUTHORING.md, "Supporting context"). Text extracted locally; the originals stay unchanged at the paths shown.', '',
    ...list.map(d => '- `' + (d.text ? 'context/' + d.text : '-') + '` · ' + path.basename(d.file) + ' · ' + (d.text ? (d.pages ? d.pages + ' pages · ' : '') + Math.round(d.chars / 1000) + 'k characters' : d.status))];
  fs.writeFileSync(path.join(dir, 'context.md'), md.join('\n') + '\n');
  return index;
}

module.exports = { prepare, documents, extract, xmlText, htmlText };

if (require.main === module) {
  const a = {}; for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) a[process.argv[i].slice(2)] = process.argv[++i];
  if (!a.recording || !a.intel) { console.error('usage: context.js --recording <recordings/demos/id> --intel <intelligence dir>'); process.exit(1); }
  const idx = prepare(path.resolve(a.recording), path.resolve(a.intel));
  if (!idx) console.log('Supporting context: none (optional: documents in ' + rel(path.join(path.resolve(a.recording), 'context')) + ' or next to the HARs in a context/ folder)');
  else console.log('Supporting context: ' + idx.documents.length + ' document(s), ' + idx.documents.filter(d => d.text).length + ' with text → ' + rel(path.join(path.resolve(a.intel), 'context', 'context.md')) + idx.documents.filter(d => !d.text).map(d => '\n  - ' + path.basename(d.file) + ': ' + d.status).join(''));
}
