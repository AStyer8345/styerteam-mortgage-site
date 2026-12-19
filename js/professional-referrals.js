(function(){
  'use strict';
  function track(event,data){window.dataLayer=window.dataLayer||[];window.dataLayer.push(Object.assign({event:event},data||{}));}
  function openAssistant(event){
    var link=event.target.closest('[data-open-assistant]');
    if(!link)return;
    event.preventDefault();
    var launcher=document.querySelector('.ma-launcher');
    if(launcher){launcher.click();track('professional_assistant_opened',{assistant_mode:document.body.dataset.assistantMode||'professional'});return;}
    window.setTimeout(function(){var retry=document.querySelector('.ma-launcher');if(retry)retry.click();},500);
  }
  async function submit(event){
    var form=event.target.closest('.professional-referral-form');
    if(!form)return;
    event.preventDefault();
    var button=form.querySelector('[type="submit"]');
    var status=form.querySelector('.pro-form-status');
    if(form.dataset.sending==='true')return;
    var phone=form.elements.phone;
    if(phone){phone.setCustomValidity(form.elements.preferred_follow_up.value!=='Email'&&!phone.value.trim()?'Add your phone number or choose email.':'');if(!phone.reportValidity())return;}
    form.dataset.sending='true';
    var data=new FormData(form);
    if(button){button.disabled=true;button.dataset.label=button.textContent;button.textContent='Sending…';}
    if(status)status.textContent='';
    data.set('page_url',window.location.origin+window.location.pathname);
    data.set('form_elapsed_ms',String((typeof performance !== 'undefined' ? Math.round(performance.now()) : '')));
    try{var ref=new URL(document.referrer);data.set('referrer',ref.origin+ref.pathname);}catch(ignore){data.set('referrer','');}
    try{
      var encoded=new URLSearchParams(data).toString();
      var payload=Object.fromEntries(data.entries());
      var advisor=form.getAttribute('name')==='advisor-client-scenario';
      async function confirmed(response,backup){
        if(!response.ok)return false;
        if(backup&&!advisor)return true;
        var receipt=await response.json();
        return receipt.captured===true&&(!advisor||!!receipt.inquiry_id);
      }
      var results=await Promise.allSettled([
        window.StyerFetchWithTimeout('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:encoded},20000).then(function(response){return confirmed(response,true);}),
        window.StyerFetchWithTimeout('/.netlify/functions/lead-intake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)},20000).then(function(response){return confirmed(response,false);})
      ]);
      var accepted=results.some(function(result){return result.status==='fulfilled'&&result.value===true;});
      if(!accepted)throw new Error('capture_failed');
      try{window.sessionStorage.setItem('styer:professional-referral',JSON.stringify({propertyState:String(data.get('property_state')||''),partnerRole:String(data.get('partner_role')||''),includeReferrer:data.get('include_referrer_in_follow_up')==='yes'}));}catch(ignore){}
      try{
        track('accepted_submit',{form_name:form.getAttribute('name'),page_path:window.location.pathname,page_location:window.location.origin+window.location.pathname});
        var leadParams={lead_type:'professional_referral',form_name:form.getAttribute('name')||'professional-referral',form_id:form.id||form.getAttribute('name')||'professional-referral'};
        if(window.StyerTrackGenerateLead) await window.StyerTrackGenerateLead({...leadParams,inquiry_id:String(data.get('inquiry_id')||'')},{waitForTags:true,scenarioSubmit:false});
        else track('generate_lead',Object.assign({page_path:window.location.pathname,page_location:window.location.origin+window.location.pathname},leadParams));
      }catch(ignore){/* Analytics cannot undo a confirmed submission. */}
      window.location.href='/thank-you.html?type=professional-referral';
    }catch(error){
      form.dataset.sending='false';
      if(status)status.textContent='We could not confirm receipt. Please try again or call (512) 956-6010.';
      if(button){button.disabled=false;button.textContent=button.dataset.label||'Send Client Scenario';}
    }
  }
  document.addEventListener('click',openAssistant);
  document.addEventListener('submit',submit);
  document.addEventListener('input',function(event){if(event.target.closest('.professional-referral-form')&&event.target.name==='phone'&&event.target.id!=='a-phone')event.target.setCustomValidity('');});
  document.addEventListener('change',function(event){var form=event.target.closest('.professional-referral-form');if(form&&event.target.name==='preferred_follow_up'&&form.elements.phone&&form.elements.phone.id!=='a-phone')form.elements.phone.setCustomValidity('');});
  document.addEventListener('click',function(event){var link=event.target.closest('a[href*="calendly.com"]');if(link)track('partner_call_click',{source_page:window.location.pathname});});
})();
