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
  const inquiry = document.getElementById('form-homepage-contact');
  const note = inquiry.elements.message;
  const intro = document.querySelector('#contact-form .journey-form-intro');
  const defaultIntro = intro.textContent;
  const heading = document.getElementById('home-conversation-title');
  const originalHeading = heading.textContent;
  // Remember only a fingerprint of generated copy, never a second copy of the draft.
  const summaryKey='styer:tx-summary:'+location.pathname;
  let previous='';
  try { previous=sessionStorage.getItem(summaryKey)||'' } catch {}
  function fingerprint(line){
    let result=0;
    for(let j=0;j<line.length;j++)result=(Math.imul(result,31)+line.charCodeAt(j))|0;
    return line.length+'-'+result;
  }
  // Only replace the exact summary we inserted. Leave any borrower edits intact.
  function setSummary(summary){
    let body=note.value;
    const firstLine=body.split('\n',1)[0];
    if(previous && fingerprint(firstLine)===previous)body=body.slice(firstLine.length).replace(/^\n\n?/,'');
    if(summary && (body===summary || body.startsWith(summary+'\n')))body=body.slice(summary.length).trimStart();
    const combined=[summary,body].filter(Boolean).join('\n\n');
    if(combined.length>note.maxLength)return;
    previous=summary?fingerprint(summary):'';
    try { sessionStorage.setItem(summaryKey,previous) } catch {}
    note.value=combined;
    note.dispatchEvent(new Event('input',{bubbles:true}));
  }

  // All homepage inquiries use the same contact fields and consent.
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href="#contact-form"], a[data-scenario-panel]');
    if(!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
    const pre=link.dataset.start==='letter',income=link.dataset.start==='income';
    const label=pre?'I’d like to start pre-approval.':income?'How does my self-employment income affect my options?':'';
    inquiry.elements.loan_goal.value=pre?'Purchase':'';
    inquiry.elements.source.value=link.dataset.source||'homepage_options';
    inquiry.elements.cta_label.value=link.textContent.trim();
    inquiry.elements.loan_goal.dispatchEvent(new Event('change',{bubbles:true}));
    if(previous||label)setSummary(label);
    heading.textContent=pre?'Start pre-approval':income?'Ask about your income':originalHeading;
    intro.textContent=pre?'I’ll follow up with what to gather and how to apply. A letter requires a separate application and review.':defaultIntro;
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
