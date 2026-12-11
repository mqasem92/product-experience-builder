// Final presentation assembly: one self-contained, offline page (player, its template, the screens
// the story uses, no editor code, no external files). Shared by build-demo.js (Node) and the Studio's
// "Build demo.html" (browser), so both produce the same file for the same edits.
(function (root) {
  const safe = v => JSON.stringify(v).replace(/</g, '\\u003c');
  const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  // parts: { css, controlsCss, playerJs, controlsJs, stage, extraJs? }   extraJs: the guide's or the demo's data and runtime
  // demo:  { title, flow, chapters, captures, parts?, uses?, viewports, themes, defaultTheme, appearance: { accent, mode }, source: { demoId, editsRevision } }
  //        brand: the ecosystem's logo and accent (platform/ecosystems.js brandOf), or nothing
  //        embed: HTML after the page's scripts (a demo's interactive guides, factory/demos/guides.js)
  //        parts/uses: shared assets of packed screens (factory/platform/pack.js); only those of embedded screens are kept
  function assembleDemo(parts, demo) {
    if (!demo.themes[demo.defaultTheme]) throw new Error('Unknown theme "' + demo.defaultTheme + '". Available: ' + Object.keys(demo.themes).join(', '));
    // Embed only the screens this story uses
    const captures = {}, viewports = {}, shared = {};
    for (const s of demo.flow.steps) {
      const k = s.node_key;
      if (captures[k]) continue;
      if (!demo.captures[k]) throw new Error('Step "' + (s.title || s.id) + '" uses a screen with no capture: ' + k);
      captures[k] = demo.captures[k];
      for (const h of (demo.uses && demo.uses[k]) || []) {
        if (!demo.parts || !demo.parts[h]) throw new Error('Screen ' + k + ' is missing a shared asset (' + h + '); rebuild the demo');
        shared[h] = demo.parts[h];
      }
      if (demo.viewports[k]) viewports[k] = demo.viewports[k];
    }
    const title = demo.title || 'Demo';
    const src = demo.source || {};
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="Product Experience Builder">
<meta name="demo-source" content="${attr((src.demoId || '') + (src.editsRevision ? '; edits revision ' + src.editsRevision : '; original'))}">
<title>${title.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</title>
<style>
${parts.css}
</style>
<style id="controls-css">
${parts.controlsCss}
</style>
</head>
<body>
<script>
// ---- embedded content (theme-independent) ----
const FLOW      = ${safe(demo.flow)};
const CAPTURES  = ${safe(captures)};
const CAPTURE_PARTS = ${safe(shared)};
const VIEWPORTS = ${safe(viewports)};
const CHAPTERS  = ${safe(demo.chapters || [])};
const DEMO_TITLE = ${safe(title)};
// ---- presentation ----
const THEMES        = ${safe(demo.themes)};
const DEFAULT_THEME = ${safe(demo.defaultTheme)};
const DEFAULT_APPEARANCE = ${safe(demo.appearance || {})};
const BRAND         = ${safe(demo.brand || null)};
const STAGE_HTML    = ${safe(parts.stage)};
// -----------------------

${parts.playerJs}

${parts.controlsJs}${parts.extraJs ? '\n\n' + parts.extraJs : ''}

// Theme script runs last, after the player API and shared controls exist.
(function () {
  const js = THEMES[DemoPlayer.theme].js;
  if (!js) return;
  const s = document.createElement('script');
  s.textContent = js;
  document.body.appendChild(s);
})();
<\/script>${demo.embed ? '\n' + demo.embed : ''}
</body>
</html>`;
    return { html, screens: Object.keys(captures).length };
  }

  const api = { assembleDemo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DemoAssemble = api;
})(this);
