(() => {
  'use strict';
  const guide = document.querySelector('#cpa-library');
  if (!guide) return;
  const search = guide.querySelector('#cpa-find');
  const reset = guide.querySelector('#cpa-clear');
  const sections = [...guide.querySelectorAll('.cpa-book > section')];
  const entries = [...guide.querySelectorAll('details')];
  const normalize = text => text.toLowerCase()
    .replace(/(k|1120|w)[ -](1|s|2)\b/g, '$1$2')
    .replace(/p\s*(&|and)\s*l\b/g, 'profit loss')
    .replace(/[^a-z0-9]+/g, ' ').trim();
  const index = sections.map(section => {
    const intro = [...section.children].filter(el => !el.matches('details, .cpa-cites, button'));
    return {
      section,
      text: normalize(intro.map(el => el.textContent).join(' ')),
      items: [...section.querySelectorAll('details')].map(item => ({
        item, text: normalize(item.textContent)
      }))
    };
  });
  let saved;
  function filter() {
    const query = normalize(search.value);
    const terms = query.split(' ');
    const matches = text => terms.every(term => text.includes(term));
    if (query && !saved) saved = entries.filter(item => item.open);
    let count = 0;
    for (const { section, text, items } of index) {
      const introMatches = matches(text);
      let visible = introMatches;
      for (const { item, text: body } of items) {
        const match = matches(body);
        item.hidden = !introMatches && !match && !matches(text + ' ' + body);
        if (query) item.open = match;
        else if (saved) item.open = saved.includes(item);
        if (!item.hidden) visible = true;
      }
      section.hidden = !visible;
      if (visible) count++;
    }
    if (!query) saved = null;
    reset.hidden = !search.value;
    guide.querySelector('#cpa-none').hidden = count > 0;
    guide.querySelector('#cpa-count').textContent = query ? count + (count === 1 ? ' section' : ' sections') : '';
  }
  function clearSearch() {
    search.value = '';
    filter();
  }
  guide.querySelector('.cpa-search').hidden = false;
  search.addEventListener('input', filter);
  reset.addEventListener('click', () => { clearSearch(); search.focus(); });
  // Restore filtered topics before batch3-hybrid opens and scrolls to a deep link.
  function restoreTarget(hash) {
    if (search.value && guide.contains(document.getElementById(hash.slice(1)))) clearSearch();
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link) restoreTarget(link.hash);
  }, true);
  window.addEventListener('hashchange', () => restoreTarget(location.hash), true);

  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  guide.querySelectorAll('.cpa-calc').forEach(calc => {
    const fields = [...calc.querySelectorAll('input, select')];
    const defaults = fields.map(field => field.value);
    const result = calc.querySelector('output');
    function update() {
      if (fields.some(field => !field.validity.valid)) {
        result.textContent = 'Complete each field. Use 0–100 for percentages. Only net profit or loss can be negative.';
        return;
      }
      const [a, b, c, d] = fields.map(field => Number(field.value));
      const bank = calc.dataset.method === 'bank';
      const monthly = bank ? a * ((100 - c) / 100) * (d / 100) / b : (a + b + c - d) / 12;
      result.textContent = !Number.isFinite(monthly) ? 'Check the amounts entered.' :
        money.format(monthly) + ' per month' +
        (bank ? ' · ' + Number((100 - c).toFixed(4)) + '% margin' : ' · ' + money.format(monthly * 12) + ' annually');
    }
    calc.addEventListener('input', update);
    calc.querySelector('button').addEventListener('click', () => {
      fields.forEach((field, i) => { field.value = defaults[i]; });
      update();
    });
    calc.hidden = false;
    update();
  });

  guide.querySelectorAll('.cpa-sample').forEach(sample => {
    const body = sample.querySelector('p');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cpa-copy';
    button.textContent = 'Copy';
    button.setAttribute('aria-label', 'Copy ' + sample.querySelector('h4').textContent);
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    status.className = 'cpa-copy-status';
    sample.append(button, status);
    let timer;
    button.addEventListener('click', async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(body.textContent.trim());
        status.textContent = 'Copied';
      } catch {
        window.getSelection().selectAllChildren(body);
        status.textContent = 'Text selected. Use your device’s copy command.';
      }
      timer = setTimeout(() => { status.textContent = ''; }, 4000);
    });
  });

  let restorePrint;
  function preparePrint(id) {
    if (restorePrint) return;
    const target = id === 'all' ? null : document.getElementById(id);
    const states = [...sections, ...entries].map(el => [el, el.hidden, el.open]);
    for (const [el] of states) {
      el.hidden = !!target && !el.contains(target) && !target.contains(el);
      if (el.matches('details')) el.open = true;
    }
    guide.dataset.printing = id;
    restorePrint = () => {
      for (const [el, hidden, open] of states) {
        el.hidden = hidden;
        if (el.matches('details')) el.open = open;
      }
      delete guide.dataset.printing;
      restorePrint = null;
    };
  }
  guide.querySelectorAll('[data-print]').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', () => {
      preparePrint(button.dataset.print);
      window.print();
    });
  });
  window.addEventListener('beforeprint', () => preparePrint('all'));
  window.addEventListener('afterprint', () => restorePrint?.());
})();
