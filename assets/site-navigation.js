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
