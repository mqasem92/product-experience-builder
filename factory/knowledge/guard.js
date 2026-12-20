'use strict';
/**
 * Claude Code hook (PreToolUse, .claude/settings.json): a search of the knowledge server must name installed Knowledge Bases by id.
 * The server would otherwise choose by words in the question, and a product's name can mean another product's documentation.
 */
const RT = require('../platform/knowledge.js');
let s = ''; process.stdin.on('data', d => s += d).on('end', () => {
  let a = {}; try { a = JSON.parse(s).tool_input || {}; } catch (e) { /* refused below */ }
  const asked = [].concat(a.knowledge_bases || []), have = RT.installed(), bad = asked.filter(x => !have.includes(x));
  if (asked.length && !bad.length) return;
  console.error((asked.length ? 'Not an installed Knowledge Base: ' + bad.join(', ') : 'Name the Knowledge Bases to search in knowledge_bases') + '. Installed: ' + (have.join(', ') || 'none')
    + '. Use only those of the product in question; a product without one installed: check the Hub on demand (skill marketplace), else the web (PRODUCT-DOCS-15). For a reference, demo or guide: factory.js knowledge search "<words>" --for <item>.');
  process.exitCode = 2;
});
