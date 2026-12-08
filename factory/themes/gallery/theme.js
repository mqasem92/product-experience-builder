// Gallery theme (website embedding, self-guided tours). Presentation only: breadcrumb, chapter hairline.
(() => {
  const P = window.DemoPlayer, T = P.scope, $ = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, '0');

  const segs = P.chapters.map((c, i) => {
    const end = P.chapters[i + 1]?.start ?? P.steps.length;
    const b = document.createElement('button');
    b.className = 'ga-seg';
    b.style.flexGrow = end - c.start;
    b.setAttribute('aria-label', 'Chapter ' + (i + 1) + ': ' + c.title);
    b.innerHTML = '<i></i><span></span>';
    b.querySelector('span').textContent = c.title;
    b.onclick = () => P.go(c.start);
    $('ga-progress').appendChild(b);
    return { b, start: c.start, end };
  });

  T.on(document, 'demo:step', e => {
    const { index, total, chapter, step } = e.detail;
    segs.forEach((s, i) => {
      const f = index >= s.end ? 1 : index < s.start ? 0 : (index - s.start + 1) / (s.end - s.start);
      s.b.querySelector('i').style.transform = 'scaleX(' + f + ')';
      s.b.classList.toggle('is-current', i === chapter);
    });
    $('ga-chapter').textContent = P.chapters[chapter]?.title || '';
    $('ga-step').textContent = step.title || '';
    $('ga-count').textContent = pad(index + 1) + ' / ' + pad(total);
  });
})();
