/* Shared navigation only. Mobile toggle state belongs to script.js. */
(() => {
  const menu = document.querySelector('header .mobile-menu-toggle');
  const directory = document.getElementById('tx-directory');
  const programsLink = directory?.querySelector?.(':scope > li > a[href="/products.html"]');
  if (programsLink) programsLink.textContent = "Loan Programs";
  // Build both menus from the same list of program links.
  const programs = document.querySelector('.tx-bar .tx-programs');
  const source = directory?.querySelector?.('.nav-dropdown-mega');
  if (programs && source) {
    const trigger = programs.querySelector('a');
    // Keep the shared classes, grouped lists, separators and footer intact.
    const panel = source.cloneNode(true);
    panel.classList.add('tx-program-panel');
    panel.id = 'tx-program-panel';
    panel.hidden = true;
    programs.append(panel);
    trigger.setAttribute('aria-controls', panel.id);
    function expand(open) {
      panel.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
    }
    expand(false);
    programs.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') expand(true);
    });
    programs.addEventListener('pointerleave', () => {
      if (!programs.matches(':focus-within')) expand(false);
    });
    programs.addEventListener('focusin', () => expand(true));
    programs.addEventListener('focusout', e => {
      if (!programs.contains(e.relatedTarget)) expand(false);
    });
    programs.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        trigger.focus();
        expand(false);
      } else if (e.key === 'ArrowDown' && e.target === trigger) {
        e.preventDefault();
        expand(true);
        panel.querySelector('a').focus();
      }
    });
  }
  // Desktop menus for Calculators, Resources and About. Each panel is built from the same
  // directory links the mobile menu uses, so the two can't drift apart.
  const bar = document.querySelector('.tx-bar');
  const group = href => directory?.querySelector?.(':scope > li.nav-has-dropdown > a[href="' + href + '"]')?.parentElement;
  const copyLinks = (li, into) => {
    for (const a of li?.querySelectorAll?.('.nav-dropdown a') || []) {
      const item = document.createElement('li');
      item.append(a.cloneNode(true));
      into.append(item);
    }
  };
  function addMenu(href, id, build) {
    const trigger = bar?.querySelector?.(':scope > a[href="' + href + '"]');
    if (!trigger) return;
    const panel = document.createElement('ul');
    panel.className = 'tx-menu-panel';
    panel.id = id;
    build(panel);
    if (!panel.children.length) return;
    const wrap = document.createElement('div');
    wrap.className = 'tx-menu';
    trigger.replaceWith(wrap);
    wrap.append(trigger, panel);
    trigger.setAttribute('aria-controls', id);
    const expand = open => {
      panel.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
    };
    expand(false);
    wrap.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') expand(true); });
    wrap.addEventListener('pointerleave', () => { if (!wrap.matches(':focus-within')) expand(false); });
    wrap.addEventListener('focusin', () => expand(true));
    wrap.addEventListener('focusout', e => { if (!wrap.contains(e.relatedTarget)) expand(false); });
    wrap.addEventListener('keydown', e => {
      if (e.key === 'Escape') { trigger.focus(); expand(false); }
      else if (e.key === 'ArrowDown' && e.target === trigger) { e.preventDefault(); expand(true); panel.querySelector('a').focus(); }
    });
  }
  if (bar && directory) {
    addMenu('/calculators.html', 'tx-menu-calculators', panel => copyLinks(group('/calculators.html'), panel));
    addMenu('/resources', 'tx-menu-resources', panel => {
      const partners = group('/referral-partners-self-employed-clients.html');
      const stories = directory.querySelector(':scope > li > a[href="/scenarios.html"]');
      const all = directory.querySelector(':scope > li > a[href="/resources"]');
      for (const a of [all, stories]) {
        if (!a) continue;
        const item = document.createElement('li');
        item.append(a.cloneNode(true));
        panel.append(item);
      }
      if (partners) {
        const title = document.createElement('li');
        title.className = 'tx-menu-title';
        const hub = partners.firstElementChild.cloneNode(true);
        title.append(hub);
        panel.append(title);
        copyLinks(partners, panel);
      }
    });
    addMenu('/about.html', 'tx-menu-about', panel => copyLinks(group('/about.html'), panel));
  }
  // The compact directory expands on activation at every breakpoint.
  directory.addEventListener('focusin',event=>{
    if(event.target.matches('.nav-has-dropdown > a')) event.stopPropagation();
  },true);
  directory.addEventListener('click',event=>{
    const link=event.target.closest('.nav-has-dropdown > a');
    if(!link||!directory.classList.contains('active'))return;
    event.preventDefault();event.stopPropagation();
    const item=link.parentElement,open=!item.classList.contains('open');
    for(const li of directory.querySelectorAll(':scope > li.nav-has-dropdown')){
      li.classList.toggle('open',li===item&&open);
      li.firstElementChild.setAttribute('aria-expanded',String(li===item&&open));
    }
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(directory.classList.contains('active')){menu.click();menu.focus();return}
  },true);
  document.addEventListener('pointerdown',e=>{
    if(directory.classList.contains('active')&&!directory.contains(e.target)&&!menu.contains(e.target))menu.click();
  });
})();
