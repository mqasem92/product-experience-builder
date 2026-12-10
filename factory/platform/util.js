'use strict';
/**
 * Product Experience Builder: small shared utilities (platform layer).
 *
 *   readJSON(f)          parsed JSON, or null when the file is missing or unreadable
 *   loadJSON(f, what?)   parsed JSON; throws "cannot read <what or path>: <reason>"
 *   sha256(s, enc?)      SHA-256 of a string or buffer (hex by default)
 *   reEscape(s)          a string escaped for use inside a regular expression
 *   pageConstant(html, n) one constant of a built page (runtime/player/assemble.js writes one per line), or undefined
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = require('./paths.js').WORKSPACE;

const readJSON = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const loadJSON = (f, what) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error('cannot read ' + (what || path.relative(ROOT, f)) + ': ' + e.message); } };
const sha256 = (s, enc = 'hex') => crypto.createHash('sha256').update(s).digest(enc);
const reEscape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function pageConstant(html, name) {
  const at = html.indexOf('\nconst ' + name + ' ='); if (at < 0) return undefined;
  const from = html.indexOf('=', at) + 1;
  return JSON.parse(html.slice(from, html.indexOf('\n', from)).trim().replace(/;$/, ''));
}

module.exports = { readJSON, loadJSON, sha256, reEscape, pageConstant };
