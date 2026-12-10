'use strict';
// Parser-safe nesting for serialized captures.
// A live DOM can hold nestings the HTML parser cannot reproduce from markup: a <button> inside a <button>,
// an <a> inside an <a>, blocks inside a <p>, rows outside a table, text directly inside a table.
// The parser closes, drops or moves such elements, and everything after them can land in the wrong
// place. The serializer wraps each such element in an inert <template data-nv-nest> (template content
// is parsed on its own), and every renderer unwraps it with the DOM API after load (`unnest`), which
// restores the captured tree exactly. Without unwrapping, the layout is still right; only the wrapped
// elements are missing.

const BOUNDARY = new Set(['template', 'table', 'td', 'th', 'caption', 'marquee', 'object', 'applet', 'svg', 'math']);
const CLOSES_P = new Set(['address', 'article', 'aside', 'blockquote', 'center', 'details', 'dialog', 'dir', 'div', 'dl', 'fieldset', 'figcaption', 'figure', 'footer', 'header', 'hgroup', 'main', 'menu', 'nav', 'ol', 'p', 'search', 'section', 'summary', 'ul', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre', 'listing', 'form', 'li', 'dd', 'dt', 'plaintext', 'table', 'hr', 'xmp']);
const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const TABLE_KIDS = {
  table: new Set(['caption', 'colgroup', 'tbody', 'thead', 'tfoot', 'tr']),   // a <tr> directly in <table> is wrapped (the parser would add a <tbody>)
  tbody: new Set(['tr']), thead: new Set(['tr']), tfoot: new Set(['tr']),
  tr: new Set(['td', 'th']), colgroup: new Set(['col']),
};
TABLE_KIDS.table.delete('tr');
const TABLE_PART = { tr: ['tbody', 'thead', 'tfoot'], td: ['tr'], th: ['tr'], tbody: ['table'], thead: ['table'], tfoot: ['table'], caption: ['table'], colgroup: ['table'], col: ['colgroup'] };
const ALWAYS_OK = new Set(['script', 'style', 'template']);

// stack: ancestor tag names (lowercase, innermost last) since the last <template> (template content starts a new parse).
function needsWrap(tag, stack) {
  const parent = stack[stack.length - 1] || '';
  if (stack.includes('svg') || stack.includes('math')) return false;            // foreign content: XML-like nesting
  if (ALWAYS_OK.has(tag)) return false;
  if (TABLE_PART[tag] && !TABLE_PART[tag].includes(parent)) return true;        // the parser drops misplaced table parts
  if (TABLE_KIDS[parent] && !TABLE_KIDS[parent].has(tag)) return true;          // or moves other content out of the table
  if (parent === 'select' && !['option', 'optgroup', 'hr'].includes(tag)) return true;
  const inScope = (name, extra) => { for (let i = stack.length - 1; i >= 0; i--) { const t = stack[i]; if (t === name) return true; if (BOUNDARY.has(t) || (extra && extra.has(t))) return false; } return false; };
  if (tag === 'button' && inScope('button')) return true;
  if (tag === 'a' && stack.includes('a')) return true;
  if (tag === 'form' && stack.includes('form')) return true;
  if (tag === 'nobr' && inScope('nobr')) return true;
  if (CLOSES_P.has(tag) && inScope('p', new Set(['button']))) return true;
  if (tag === 'li' && inScope('li', new Set(['ol', 'ul']))) return true;
  if ((tag === 'dd' || tag === 'dt') && (parent === 'dd' || parent === 'dt')) return true;
  if (HEADINGS.has(tag) && HEADINGS.has(parent)) return true;
  if ((tag === 'option' || tag === 'optgroup') && parent === 'option') return true;
  if (tag === 'optgroup' && parent === 'optgroup') return true;
  return false;
}
// non-whitespace text directly inside table structure is moved out by the parser
const textNeedsWrap = (text, stack) => !!TABLE_KIDS[stack[stack.length - 1]] && /\S/.test(text || '');

const wrap = html => '<template data-nv-nest="">' + html + '</template>';

// Runs in the rendered document (also inside shadow roots): restore wrapped elements in place, then recorded scroll positions.
function unnest(doc) {
  doc = doc || document;
  const roots = [doc];
  let n = 0;
  for (let i = 0; i < roots.length; i++) {
    let t;
    while ((t = roots[i].querySelector('template[data-nv-nest]'))) { t.replaceWith(t.content); n++; }
    for (const e of roots[i].querySelectorAll('*')) if (e.shadowRoot && !roots.includes(e.shadowRoot)) roots.push(e.shadowRoot);
  }
  // recorded scroll positions (data-capture-scroll="x,y"); without effect while the page is not displayed
  for (const r of roots) for (const e of r.querySelectorAll('[data-capture-scroll]')) { const [left, top] = e.getAttribute('data-capture-scroll').split(',').map(Number); if (left >= 0 && top >= 0) e.scrollTo({ left, top, behavior: 'instant' }); }
  return n;
}

module.exports = { needsWrap, textNeedsWrap, wrap, unnest };
