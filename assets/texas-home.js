/* Homepage inquiry and compact menu. */
(() => {
  // This branch is for review. Keep all preview submissions out of LoanOS.
  if(!['styerteam.com','www.styerteam.com'].includes(location.hostname)){
    const form=document.getElementById('form-homepage-contact');
    if(form){
      const button=form.querySelector('button[type=submit]');
      button.textContent='Preview only · Sending disabled';
      button.disabled=true;
      window.addEventListener('submit',e=>{if(e.target===form){e.preventDefault();e.stopImmediatePropagation()}},true);
    }
  }
  const menu = document.querySelector('#tx-home .mobile-menu-toggle');
  const directory = document.getElementById('tx-directory');
  const programsLink = directory?.querySelector?.(':scope > li > a[href="/products.html"]');
  if (programsLink) programsLink.textContent = "Loan Programs";
  // Build both menus from the same list of program links.
  const programs = document.querySelector('.tx-bar .tx-programs');
  const source = directory?.querySelector?.('.nav-mega-grid');
  if (programs && source) {
    const trigger = programs.querySelector('a');
    const panel = document.createElement('div');
    panel.className = 'tx-program-panel';
    panel.id = 'tx-program-panel';
    panel.hidden = true;
    for (const col of source.children) {
      const group = document.createElement('div');
      for (const item of col.querySelectorAll('.nav-mega-title, a')) {
        const copy = item.cloneNode(true);
        copy.removeAttribute('class');
        copy.removeAttribute('style');
        group.append(copy);
      }
      panel.append(group);
    }
    const footer = document.createElement('div');
    footer.className = 'tx-program-footer';
    const note = document.createElement('small');
    note.textContent = directory.querySelector('.nav-mega-note').textContent;
    footer.append(note, directory.querySelector('.nav-mega-all').cloneNode(true));
    footer.lastChild.className = 'tx-all-programs';
    panel.append(footer);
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
  const inquiry = document.getElementById('form-homepage-contact');
  // Send one value on both capture paths, based only on the visible checkbox.
  inquiry.addEventListener('formdata', event => {
    const consent = inquiry.querySelector('input[type="checkbox"][name="tcpa_consent"]');
    event.formData.set('tcpa_consent', consent?.checked ? 'on' : 'false');
  });
  const note = inquiry.elements.message;
  const intro = document.querySelector('#contact-form .journey-form-intro');
  const defaultIntro = intro.textContent;
  const heading = document.getElementById('home-conversation-title');
  const originalHeading = heading.textContent;
  const noteLabel=inquiry.querySelector('label[for="message"]');
  const defaultLabel=noteLabel.textContent;
  const defaultHint=note.placeholder;
  // Remove only a known generated line from an older same-tab draft.
  function clearLegacyPrompt(){
    const key='styer:tx-summary:'+location.pathname;
    const first=note.value.split('\n',1)[0];
    if(!['I’d like to start pre-approval.','How does my self-employment income affect my options?'].includes(first))return;
    let hash=0;
    for(let j=0;j<first.length;j++)hash=(Math.imul(hash,31)+first.charCodeAt(j))|0;
    try {
      if(sessionStorage.getItem(key)!==first.length+'-'+hash)return;
      sessionStorage.removeItem(key);
    }catch{return}
    note.value=note.value.slice(first.length).replace(/^\n\n?/,'');
    note.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function showPrompt(pre,income){
    note.required=pre;
    note.setAttribute('aria-required',String(pre));
    noteLabel.textContent=pre?'Where are you looking, and when would you like to move? *':defaultLabel;
    note.placeholder=pre?'Example: We’re looking near Dallas this spring and need to sell our current home first.':income?'How do you get paid, and what would you like to know?':defaultHint;
    note.setCustomValidity('');
    if(note.hasAttribute('aria-invalid')){
      document.getElementById('message-error')?.remove();
      note.removeAttribute('aria-invalid');
      note.setAttribute('aria-describedby','homepage-form-hint');
    }
    heading.textContent=pre?'Start pre-approval':income?'Ask about your income':originalHeading;
    intro.textContent=pre?'A sentence or two is enough. I’ll follow up with how to apply and what to gather. A letter requires a separate application and review.':defaultIntro;
  }
  inquiry.addEventListener('focusin',()=>{
    clearLegacyPrompt();
    if(inquiry.elements.source.value==='homepage_preapproval'&&!note.required)showPrompt(true,false);
  },{once:true});
  // All homepage inquiries use the same contact fields and consent.
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href="#contact-form"], a[data-scenario-panel]');
    if(!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
    const pre=link.dataset.start==='letter',income=link.dataset.start==='income';
    clearLegacyPrompt();
    showPrompt(pre,income);
    inquiry.elements.loan_goal.value=pre?'Purchase':'';
    inquiry.elements.source.value=link.dataset.source||'homepage_options';
    inquiry.elements.cta_label.value=link.textContent.trim();
    inquiry.elements.loan_goal.dispatchEvent(new Event('change',{bubbles:true}));
    if(link.hasAttribute('data-scenario-panel')){
      e.preventDefault();
      if(directory.classList.contains('active'))menu.click();
      const target=document.getElementById('contact-form');
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'start'});
    }
  },true);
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
