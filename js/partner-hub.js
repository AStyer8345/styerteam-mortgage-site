(()=>{
 const panel=document.querySelector('#ask-panel'), mobile=matchMedia('(max-width:850px)');
 function layout(){ panel.open=!mobile.matches||['#ask','#client-scenario','#partner-scenario-form','#quick-options'].includes(location.hash); }
 layout();mobile.addEventListener('change',layout);
 function show(){panel.open=true;requestAnimationFrame(()=>{panel.scrollIntoView({block:'start'}); panel.querySelector('[name=name]').focus({preventScroll:true})})}
 document.querySelectorAll('a[href="#ask"]').forEach(a=>a.addEventListener('click',show));
 window.addEventListener('hashchange',()=>{if(['#ask','#client-scenario','#partner-scenario-form','#quick-options'].includes(location.hash))show()});
})();
(() => {
  'use strict';
  const form = document.querySelector('#ask');
  if (!form) return;
  const question = form.elements.situation;
  const submit = form.querySelector('[type="submit"]');
  const status = form.querySelector('[role="status"]');
  let attempted = false;
  form.addEventListener('input', () => {
    question.setCustomValidity('');
    // Shared field validation clears individual errors on input. Clear its
    // previous submit summary as well so a corrected field isn't flagged.
    const summary = form.querySelector('.form-error-summary');
    if (summary) { summary.hidden = true; summary.textContent = ''; }
    if (attempted) {
      form.elements.inquiry_id.value = '';
      attempted = false;
    }
    status.textContent = '';
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    question.setCustomValidity(question.value.trim() ? '' : 'Please enter your question.');
    if (!form.reportValidity()) return;
    if (form.elements['bot-field'].value) return;
    status.textContent = '';
    submit.disabled = true;
    submit.textContent = 'Sending…';
    let saved = null;
    try {
      const id = window.StyerInquiryId(form);
      attempted = true;
      const data = new FormData(form);
      data.set('inquiry_id',id);
      data.set('situation',question.value.trim());
      data.set('page_url',location.origin + location.pathname);
      const body = new URLSearchParams(data).toString();
      const response = await window.StyerFetchWithTimeout('/', {
        method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body
      }, 20000);
      const receipt = await response.json();
      if (response.ok && receipt.preview === true) {
        status.textContent = 'Preview only. No email was sent.';
        return;
      }
      if (!response.ok || receipt.captured !== true || !receipt.inquiry_id) throw new Error('Missing receipt');
      saved = receipt.inquiry_id;
      if (form.elements.inquiry_id.value === id) {
        form.reset();
        attempted = false;
        status.textContent = 'Thanks. Your question was received. I’ll reply by email.';
      } else {
        status.textContent = 'Your first question was received. The edits you made while sending are still here.';
      }
    } catch {
      status.textContent = 'I couldn’t confirm receipt. Please try again or email adamstyer@gorascal.com directly.';
    } finally {
      submit.disabled = false;
      submit.textContent = 'Send question';
    }
    if (saved) window.StyerTrackGenerateLead?.({ lead_type:'professional_question',form_name:'professional-client-scenario',
      form_id:form.id,inquiry_id:saved },{scenarioSubmit:false});
  });
})();
