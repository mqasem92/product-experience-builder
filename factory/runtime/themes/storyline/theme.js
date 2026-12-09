// Storyline theme (guided walkthroughs, training). Presentation only: story panel on demand.
(() => {
  const P = window.DemoPlayer, T = P.scope, $ = id => document.getElementById(id);
  document.body.classList.add('st-collapsed');           // product first; panel opens on demand

  const list = $('st-chapters');
  const stepBtns = [];
  const chapters = P.chapters.map((c, i) => {
    const end = P.chapters[i + 1]?.start ?? P.steps.length;
    const li = document.createElement('li');
    li.className = 'st-ch';
    const head = document.createElement('button');
    head.innerHTML = '<span class="st-ch-n"></span><span class="st-ch-t"></span><span class="st-ch-p"></span>';
    head.querySelector('.st-ch-n').textContent = i + 1;
    head.querySelector('.st-ch-t').textContent = c.title;
    head.onclick = () => P.go(c.start);
    const ol = document.createElement('ol');
    ol.className = 'st-steps';
    for (let s = c.start; s < end; s++) {
      const b = document.createElement('button');
      b.textContent = P.steps[s].title || 'Step ' + (s + 1);
      b.onclick = () => P.go(s);
      const item = document.createElement('li');
      item.appendChild(b);
      ol.appendChild(item);
      stepBtns[s] = b;
    }
    li.append(head, ol);
    list.appendChild(li);
    return { li, p: head.querySelector('.st-ch-p'), start: c.start, end };
  });

  $('st-back').onclick = () => P.prev();
  $('st-next').onclick = () => P.next();

  T.on(document, 'demo:step', e => {
    const { index, total, chapter, step } = e.detail;
    chapters.forEach((c, i) => {
      c.li.classList.toggle('is-current', i === chapter);
      c.li.classList.toggle('is-done', index >= c.end);
      c.p.textContent = i === chapter ? (index - c.start + 1) + '/' + (c.end - c.start) : '';
    });
    stepBtns.forEach((b, i) => {
      b.classList.toggle('is-current', i === index);
      b.classList.toggle('is-done', i < index);
      b.toggleAttribute('aria-current', i === index);
    });
    $('st-count').textContent = (index + 1) + ' / ' + total;
    $('st-now-chapter').textContent = P.chapters[chapter]?.title || '';
    $('st-now-count').textContent = (index + 1) + ' / ' + total;
    $('st-now-title').textContent = step.title || '';
    $('st-now-body').innerHTML = P.narrationHtml(index);
    $('st-back').disabled = index === 0;
    $('st-next').disabled = index === total - 1;
    const now = $('st-now-title').parentElement;
    now.classList.remove('is-fresh'); void now.offsetWidth; now.classList.add('is-fresh');
    if (!document.body.classList.contains('st-collapsed')) stepBtns[index]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });

  const toggle = () => {
    const open = document.body.classList.toggle('st-collapsed') === false;
    $('st-toggle').setAttribute('aria-expanded', String(open));
    if (open) stepBtns[P.index]?.scrollIntoView({ block: 'nearest' });
  };
  $('st-toggle').onclick = toggle;
  T.shortcut({ keys: ['S'], label: 'Show or hide the story panel' });
  T.key(e => {
    if (e.key.toLowerCase() !== 's') return false;
    toggle();
    return true;
  });
})();
