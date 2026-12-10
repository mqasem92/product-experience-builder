// The Studio's form for a demo's default appearance: accent, and light or dark. The accents are those of the demo's own menu.
window.AppearanceForm = (() => {
  const ACCENTS = ['#e2570b', '#2b62d4', '#0b8276', '#b07a12', '#47566b'];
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
  // state: { accent (hex|null = the template's own), mode ('light'|'dark') }   on: { accent(hex|null), mode(mode) }
  function render(container, state, on) {
    const acc = make('div', 'pc-field', '<label>Accent</label><div class="pc-swatches"></div>');
    const sw = acc.querySelector('.pc-swatches');
    const cur = (state.accent || '').toLowerCase();
    const def = make('button', 'pc-sw pc-sw-auto' + (!cur ? ' is-on' : ''));
    def.type = 'button';
    def.title = 'Default accent';
    def.setAttribute('aria-label', 'Default accent');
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
    input.value = /^#[0-9a-f]{6}$/i.test(cur) ? cur : '#e2570b';
    input.oninput = () => on.accent(input.value);
    if (cur && !ACCENTS.includes(cur)) custom.style.setProperty('--sw', cur);
    sw.appendChild(custom);
    container.appendChild(acc);

    container.appendChild(seg('Mode', [['light', 'Light'], ['dark', 'Dark']], state.mode, on.mode));
  }
  return { render, ACCENTS };
})();
