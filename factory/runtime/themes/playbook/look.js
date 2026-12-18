/* Implementation Playbook appearance, applied before the first paint (in <head>, after window.PLAYBOOK_BRAND): no flash of
   the wrong theme. The learner's choice is kept per installation brand in localStorage "peb-playbook-look:<brand id|none>" =
   { theme: light|dark|system, accent: <preset id>, nav: true|false }.
   Accent presets: the brand's own accent first (named by the brand), then curated neutral presets. Every preset becomes a
   full light and dark ramp whose roles pass contrast: the fill carries white text at 4.5:1 (light) or dark text (dark), the
   accent as text reaches 4.5:1 on the page and on its own tints, rings and bars reach 3:1. A colour that fails a role gets a
   darker or lighter tone of the same hue, never another hue (the contrast method of the Interactive Guide, copied).
   window.PBLOOK: { KEY, PRESETS, DEF, look, apply(look), save(), ramp(hex, dark?), contrast(a, b), dark() } for theme.js. */
(function () {
  'use strict';
  var B = window.PLAYBOOK_BRAND || null, root = document.documentElement;
  var KEY = 'peb-playbook-look:' + (B && B.id ? B.id : 'none');
  var PRESETS = [];
  if (B && /^#[0-9a-f]{6}$/i.test(B.accent || '')) PRESETS.push({ id: 'brand', name: B.title || 'Brand', l: B.accent });
  PRESETS.push({ id: 'cobalt', name: 'Cobalt', l: '#2557d6', d: '#7a9fff' }, { id: 'teal', name: 'Teal', l: '#0c7a6d', d: '#45c3b2' },
    { id: 'violet', name: 'Violet', l: '#6446d6', d: '#a391ff' }, { id: 'graphite', name: 'Graphite', l: '#29313d', d: '#cfd5de' });
  var DEF = { theme: 'light', accent: PRESETS[0].id, nav: true };
  var THEMES = ['light', 'dark', 'system'];

  var rgb = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); };
  var hex = function (c) { return '#' + c.map(function (v) { return Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0'); }).join(''); };
  var lum = function (c) { var f = function (v) { return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  var contrast = function (a, b) { if (typeof a === 'string') a = rgb(a); if (typeof b === 'string') b = rgb(b); var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  var mix = function (a, b, t) { return a.map(function (v, i) { return v + (b[i] - v) * t; }); };
  var toward = function (c, to, ok) { for (var s = 0, x = c; s <= 1.001; s += 0.03) { x = mix(c, to, s); if (ok(x)) return x; } return to; };
  var W = [1, 1, 1], K = [0, 0, 0], CARD_D = rgb('#13171d'), INK = rgb('#161d27');

  /* one preset as CSS custom properties (the accent primitives the roles read; theme.css) */
  function ramp(p) {
    var base = rgb(p.l);
    // light: fill with white text, text on the page and its tints, tints and line
    var fill = toward(base, K, function (x) { return contrast(x, W) >= 4.5; });
    var t50 = mix(W, base, 0.06), t100 = mix(W, base, 0.12), t200 = mix(W, base, 0.32);
    var text = toward(mix(fill, K, 0.1), INK, function (x) { return contrast(x, W) >= 4.6 && contrast(x, t100) >= 4.5; });
    // dark: a lifted tone that reads on the dark surface; its fill carries dark text
    var d0 = p.d ? rgb(p.d) : base;
    var f4 = toward(d0, W, function (x) { return contrast(x, CARD_D) >= 6; });
    var onD = mix(f4, K, 0.86);
    f4 = toward(f4, W, function (x) { return contrast(x, mix(x, K, 0.86)) >= 4.5 && contrast(x, CARD_D) >= 6; }); onD = mix(f4, K, 0.86);
    var tint2d = mix(CARD_D, f4, 0.21);
    var t3 = toward(mix(f4, W, 0.12), W, function (x) { return contrast(x, CARD_D) >= 4.6 && contrast(x, tint2d) >= 4.5; });
    return { '--a-50': hex(t50), '--a-100': hex(t100), '--a-200': hex(t200), '--a-600': hex(fill), '--a-700': hex(text), '--a-h': hex(mix(fill, K, 0.16)),
      '--a-400': hex(f4), '--a-300': hex(t3), '--a-h-d': hex(mix(f4, W, 0.2)), '--a-on-dark': hex(onD) };
  }
  var cache = {};
  var rampOf = function (id) { var p = PRESETS.filter(function (x) { return x.id === id; })[0] || PRESETS[0]; return cache[p.id] || (cache[p.id] = ramp(p)); };
  var darkQ = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : { matches: false };

  var look = { theme: DEF.theme, accent: DEF.accent, nav: DEF.nav };
  try {
    var s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && typeof s === 'object') {
      if (THEMES.indexOf(s.theme) >= 0) look.theme = s.theme;
      if (PRESETS.some(function (x) { return x.id === s.accent; })) look.accent = s.accent;   // an unknown accent falls back to the default
      if (typeof s.nav === 'boolean') look.nav = s.nav;
    }
  } catch (e) { /* storage blocked or corrupt: the defaults */ }

  var isDark = function () { return look.theme === 'dark' || (look.theme === 'system' && darkQ.matches); };
  function apply() {
    root.setAttribute('data-theme', isDark() ? 'dark' : 'light'); root.setAttribute('data-theme-pref', look.theme);
    root.setAttribute('data-accent', look.accent); root.setAttribute('data-nav', look.nav ? 'on' : 'off');
    var r = rampOf(look.accent); for (var k in r) root.style.setProperty(k, r[k]);
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(look)); } catch (e) { /* in memory */ } }
  apply();
  window.PBLOOK = { KEY: KEY, PRESETS: PRESETS, DEF: DEF, look: look, apply: apply, save: save, dark: isDark, darkQ: darkQ, ramp: rampOf, contrast: contrast };
})();
