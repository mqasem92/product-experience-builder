// Appearance form (theme, accent, Keynote tooltip style). One component shared by the player's
// ⋯ → Appearance popover and the Studio's demo defaults, so the options never diverge.
window.AppearanceForm = (() => {
  const LABELS = { keynote: 'Keynote', storyline: 'Storyline', gallery: 'Gallery' };
  const ACCENTS = ['#ff6a1a', '#2f5bff', '#0f9d76', '#7c3aed', '#e11d48', '#0ea5e9', '#15171c'];
  const make = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  const seg = (label, options, current, fn) => {
    const row = make('div', 'pc-field', '<label></label><div class="pc-seg" role="radiogroup"></div>');
    row.querySelector('label').textContent = label;
    const g = row.querySelector('.pc-seg');
    g.setAttribute('aria-label', label);
    options.forEach(([value, text]) => {
      const b = make('button', value === current ? 'is-on' : '');
      b.type = 'button';
      b.textContent = text;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(value === current));
      b.onclick = () => fn(value);
      g.appendChild(b);
    });
    return row;
  };
  // state: { themes: [names], theme, accent (hex|null = theme default), tooltip ('dark'|'light') }
  // on:    { theme(name), accent(hex|null), tooltip(style) }
  function render(container, state, on) {
    const themes = Object.keys(LABELS).filter(t => state.themes.includes(t));
    container.appendChild(seg('Theme', themes.map(t => [t, LABELS[t]]), state.theme, on.theme));

    const acc = make('div', 'pc-field', '<label>Accent</label><div class="pc-swatches"></div>');
    const sw = acc.querySelector('.pc-swatches');
    const cur = (state.accent || '').toLowerCase();
    const def = make('button', 'pc-sw pc-sw-auto' + (!cur ? ' is-on' : ''));
    def.type = 'button';
    def.title = 'Theme default';
    def.setAttribute('aria-label', 'Theme default accent');
    def.onclick = () => on.accent(null);
    sw.appendChild(def);
    ACCENTS.forEach(c => {
      const b = make('button', 'pc-sw' + (c === cur ? ' is-on' : ''));
      b.type = 'button';
      b.style.setProperty('--sw', c);
      b.title = c;
      b.setAttribute('aria-label', 'Accent ' + c);
      b.onclick = () => on.accent(c);
      sw.appendChild(b);
    });
    const custom = make('label', 'pc-sw pc-sw-custom' + (cur && !ACCENTS.includes(cur) ? ' is-on' : ''), '<input type="color" aria-label="Custom accent colour">');
    custom.title = 'Custom colour';
    const input = custom.querySelector('input');
    input.value = /^#[0-9a-f]{6}$/i.test(cur) ? cur : '#ff6a1a';
    input.oninput = () => on.accent(input.value);
    if (cur && !ACCENTS.includes(cur)) custom.style.setProperty('--sw', cur);
    sw.appendChild(custom);
    container.appendChild(acc);

    if (state.theme === 'keynote') {
      container.appendChild(seg('Mode', [['dark', 'Dark'], ['light', 'Light']], state.tooltip || 'dark', on.tooltip));   // the whole presentation UI; stored as 'tooltip' (unchanged format)
    }
  }
  return { render, LABELS, ACCENTS };
})();
