(function (root) {
  'use strict';

  function cleanUrl(value) {
    try {
      var url = new URL(value, root.location.origin);
      return /^https?:$/.test(url.protocol) ? url.origin + url.pathname : '';
    } catch (_) { return ''; }
  }

  // Hardcoded cta_source_page values are the current page, kept for no-JS posts.
  function pageUrlFallback(value) {
    try {
      var preset = new URL(value);
      var here = new URL(root.location.href);
      if (!/^https:$/.test(preset.protocol)) return false;
      if (!/^(www\.)?(the)?styerteam\.com$/i.test(preset.hostname)) return false;
      return preset.pathname === here.pathname || (preset.pathname === '/' && (here.pathname === '/' || here.pathname === '/index.html'));
    } catch (_) { return false; }
  }

  // Keep the established intake contract: all situation-specific answers also
  // travel in its supported situation field, so no backend rollout is needed.
  function makePayload(data, questions, intent, pageUrl) {
    var payload = Object.fromEntries(data.entries());
    payload.form_elapsed_ms = (typeof performance !== 'undefined' ? Math.round(performance.now()) : '');
    // The Contact form keeps its established name/message fields for Forms.
    // Normalize them for the same primary intake used by the specialist forms.
    if (data.get('name') && !payload.first_name) {
      var names = data.get('name').trim().split(/\s+/);
      payload.first_name = names.shift();
      payload.last_name = names.join(' ');
    }
    var details = questions.filter(function (q) { return data.get(q.name); }).map(function (q) {
      return q.label + ': ' + data.get(q.name);
    });
    if (data.get('loan_goal') && !questions.some(function (q) { return q.name === 'loan_goal'; })) details.unshift('Financing goal: ' + data.get('loan_goal'));
    if (data.get('timeline') && !questions.some(function (q) { return q.name === 'timeline'; })) details.push('Timeline: ' + data.get('timeline'));
    if (data.get('loan_type') && !questions.some(function (q) { return q.name === 'loan_type'; })) details.push('Loan type: ' + data.get('loan_type'));
    var context = data.get('situation');
    var message = (data.get('message') || '').trim();
    if (context) details.push('Additional context: ' + context);
    if (message && message !== context) details.push('What I am trying to accomplish: ' + message);
    if (data.get('self_reported_source')) details.push('How I first heard about Adam (self-reported): ' + data.get('self_reported_source'));
    payload.situation = details.join('\n');
    payload.intent = intent;
    payload.page_url = pageUrl;
    payload.lead_source = data.get('form-name') === 'contact' ? 'Website Contact' : 'Website Situation Review';
    payload.tag = 'scenario-review';
    payload.tcpa_consent = data.get('tcpa_consent') === 'on';
    payload.sms_opt_in = data.get('sms_opt_in') === 'on';
    return payload;
  }

  async function capture(payload, data, request) {
    // Confirm immediately on the first durable acceptance. The other transport
    // continues with the same ID, including during navigation after confirmation.
    // LoanOS deduplicates that ID.
    function confirm(response, primary) {
      if (!response.ok || response.redirected) throw new Error('No capture accepted');
      return Promise.resolve().then(function () { return response.json(); }).then(function (receipt) {
        if (receipt && (receipt.captured === true || receipt.preview === true)) {
          return { captured: receipt.captured === true, primary: primary, receipt: receipt };
        }
        throw new Error('No capture accepted');
      }, function (error) {
        // Legacy Netlify Forms responds with HTML. The Vercel backup always
        // returns a JSON receipt and a malformed JSON response must fail.
        var contentType = response.headers && response.headers.get('Content-Type');
        if (!primary && (!contentType || contentType.startsWith('text/html'))) {
          return { captured: true, primary: false, receipt: null };
        }
        throw error;
      });
    }
    return Promise.any([
      Promise.resolve().then(function () {
        return request('/', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(data).toString() }, 20000);
      }).then(function (response) { return confirm(response, false); }),
      Promise.resolve().then(function () {
        return request('/.netlify/functions/lead-intake', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }, 20000);
      }).then(function (response) { return confirm(response, true); })
    ]).catch(function () { throw new Error('No capture accepted'); });
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { makePayload: makePayload, capture: capture };
  if (!root.document) return;

  function init(form) {
    // If shared JavaScript failed to load, leave the native POST operational.
    if (typeof root.StyerInquiryId !== 'function' || typeof root.StyerFetchWithTimeout !== 'function') return;
    if (form.dataset.journeyBound) return;
    form.dataset.journeyBound = 'true';
    var formName = form.getAttribute('name');
    var singleStep = form.dataset.journeyMode === 'conversation';
    var intent = form.dataset.journey;
    var first = form.querySelector('[data-journey-step="1"]') || form.querySelector('[data-journey-step="2"]');
    var second = form.querySelector('[data-journey-step="2"]');
    var next = form.querySelector('[data-journey-next]');
    var back = form.querySelector('[data-journey-back]');
    var progress = form.querySelector('.journey-progress');
    var status = form.querySelector('.journey-status');
    var submit = form.querySelector('[type="submit"]');
    var submitLabel = submit.textContent;
    var step = 1;
    var busy = false;
    var started = false;
    var completed = false;
    var params = new URLSearchParams(root.location.search);
    var goal = form.elements.loan_goal;
    var situation = form.elements.income_type;
    function setKnown(field, value) {
      if (field && value && Array.from(field.options || []).some(function(o) { return o.value === value; })) field.value = value;
    }
    setKnown(goal, ({purchase:'Purchase',refinance:'Refinance',investment:'Invest',construction:'Build',move_up:'Buy before selling'})[params.get('intent')]);
    setKnown(goal, params.get('goal'));
    setKnown(situation, params.get('situation'));
    var draftKey = 'styer:journey-draft:' + formName + ':' + root.location.pathname;
    var analysis = null;
    function storageRead(key) { try { return JSON.parse(root.sessionStorage.getItem(key) || 'null'); } catch (_) { return null; } }
    var draft = storageRead(draftKey);
    // Explicit entry context wins over a prior journey; Back and reload restore it.
    if (draft && Date.now() - draft.at < 2 * 60 * 60 * 1000 && draft.entry === root.location.search) {
      Object.keys(draft.values).forEach(function(name) { var field=form.elements[name]; if(field && field.type!=='checkbox') field.value=draft.values[name]; });
    }
    function remember() {
      var values={};Array.from(form.elements).forEach(function(field) { if(field.name && field.type!=='checkbox' && field.type!=='submit') values[field.name]=field.value; });
      try { root.sessionStorage.setItem(draftKey,JSON.stringify({at:Date.now(),entry:root.location.search,values:values})); } catch (_) {}
    }
    function conditions() {
      first.querySelectorAll('[data-goals],[data-situations]').forEach(function(wrapper) {
        var show=(!wrapper.dataset.goals || wrapper.dataset.goals.split('|').includes(goal.value)) && (!wrapper.dataset.situations || wrapper.dataset.situations.split('|').includes(situation ? situation.value : ''));
        wrapper.hidden=!show;wrapper.querySelectorAll('input,select').forEach(function(field) { field.disabled=!show; });
      });
      intent = ({Purchase:'purchase',Refinance:'refinance','Access equity':'equity',Invest:'investment',Build:'construction','Buy before selling':'move_up'})[goal.value] || 'general';
      form.elements.intent.value=intent;
    }
    if (goal) {
      conditions(); goal.addEventListener('change',conditions); if (situation) situation.addEventListener('change',conditions);
    }
    form.addEventListener('input',remember);form.addEventListener('change',remember);
    // Calculator details travel through same-tab storage, never query strings.
    if (params.get('context') === 'calculator') {
      analysis=storageRead('styer:calculator-review');
      if (!analysis || Date.now()-analysis.at > 2*60*60*1000 || !['dscr','refinance'].includes(analysis.kind)) analysis=null;
      if (analysis && root.StyerAnalysis) { try { analysis=root.StyerAnalysis.normalize(analysis); } catch (_) { analysis=null; } }
    }
    if (analysis && root.StyerAnalysis) {
      var panel=root.document.createElement('div');panel.className='journey-summary';panel.setAttribute('role','region');
      root.StyerAnalysis.render(panel,analysis,'handoff');
      var heading=panel.querySelector('h3');
      if(heading){heading.id=(form.id||formName)+'-calculator-numbers';heading.textContent='Your calculator numbers';panel.setAttribute('aria-labelledby',heading.id);}
      var actions=root.document.createElement('div');actions.className='journey-summary-actions';
      var edit=root.document.createElement('a');edit.className='journey-summary-edit';edit.href=analysis.kind==='dscr'?'/dscr-calculator.html?restore=review#dscr-calculator':'/calculator-refinance-breakeven.html?restore=review';edit.textContent='Edit these numbers';actions.appendChild(edit);
      var remove=root.document.createElement('button');remove.type='button';remove.className='journey-back';remove.textContent='Remove analysis';actions.appendChild(remove);
      panel.appendChild(actions);
      first.before(panel);
      var mapped=analysis.kind==='dscr'?{property_value:analysis.inputs.price,down_payment:analysis.inputs.down+(analysis.inputs.downMode==='pct'?'%':' dollars'),monthly_rent:analysis.inputs.rent}:{current_balance:analysis.inputs.balance};
      Object.keys(mapped).forEach(function(name){if(form.elements[name]) form.elements[name].value=String(mapped[name]);});
      // These answers are already in the editable calculator summary.
      Object.keys(mapped).forEach(function(name){if(form.elements[name]) form.elements[name].closest('.journey-field').hidden=true;});
      root.document.addEventListener('styer:remove-calculator-review', function () {
        analysis = null;
        panel.remove();
        Object.keys(mapped).forEach(function (name) {
          var field = form.elements[name];
          if (!field) return;
          if (field.value === String(mapped[name])) field.value = '';
          field.closest('.journey-field').hidden = false;
        });
        if (goal) conditions();
        remember();
      }, { once: true });
      remove.addEventListener('click', function () {
        try { root.sessionStorage.removeItem('styer:calculator-review'); } catch (_) {}
        root.document.dispatchEvent(new Event('styer:remove-calculator-review'));
      });
    } else if (params.get('context') === 'calculator') {
      var missing=root.document.createElement('p');missing.className='journey-hint';missing.setAttribute('role','status');missing.textContent='Your calculator numbers could not be restored. Go back to the calculator and choose review again, or share the estimates you know below.';first.before(missing);
    }
    var taggedSourcePage = params.has('cta_source_page') ? cleanUrl(params.get('cta_source_page')) : '';
    if (!taggedSourcePage.startsWith(root.location.origin + '/')) taggedSourcePage = '';
    function reconcileSource() {
      if (form.id === 'form-homepage-contact') {
        form.elements.cta_source_page.value = cleanUrl(root.location.href);
        return;
      }
      if (singleStep && /^homepage_(hero|options|case_studies|scenario_section|footer|sticky_mobile)$/.test(params.get('source') || '')) {
        form.elements.cta_source_page.value = root.location.origin + '/';
        form.elements.cta_label.value = 'Get My Mortgage Options';
        return;
      }
      // The five homepage choices are not legacy preapproval CTA clicks. Do not
      // let a stale saved click from another page replace this entry point.
      if (new URLSearchParams(root.location.search).get('source') === 'homepage_situations') {
        form.elements.cta_source_page.value = root.location.origin + '/';
        form.elements.cta_label.value = 'Start with your situation';
      } else if (pageUrlFallback(form.elements.cta_source_page && form.elements.cta_source_page.value)) {
        // Static value is only the no-JS fallback. A real visit records this page.
        form.elements.cta_source_page.value = cleanUrl(root.location.href);
      } else if (taggedSourcePage) {
        // The site’s referrer policy may reduce the contact form’s referrer to the origin.
        form.elements.cta_source_page.value = taggedSourcePage;
      } else if (root.document.referrer) {
        form.elements.cta_source_page.value = cleanUrl(root.document.referrer);
      }
    }
    reconcileSource();
    root.document.addEventListener('styer:attribution-ready', reconcileSource, { once: true });
    // Keep the first decision short; estimates stay available without obscuring
    // the goal, situation and readiness choices. Values survive Back and edits.
    var grid = first.querySelector('.journey-fields');
    if (!singleStep && grid && !first.querySelector('.journey-estimates')) {
      var estimates = root.document.createElement('details');
      estimates.className = 'journey-estimates';
      var summary = root.document.createElement('summary');
      summary.textContent = 'Add estimates or details (optional)';
      var extraFields = root.document.createElement('div');
      extraFields.className = 'journey-fields';
      Array.from(grid.children).forEach(function (wrapper) {
        if (!wrapper.querySelector('[name="loan_goal"],[name="income_type"],[name="readiness"]')) extraFields.appendChild(wrapper);
      });
      estimates.appendChild(summary); estimates.appendChild(extraFields); grid.after(estimates);
    }
      var questions = singleStep ? [] : Array.from(first.querySelectorAll('input,select')).filter(function (field) { return field.type !== 'hidden'; }).map(function (field) {
      var label = first.querySelector('label[for="' + field.id + '"]');
      return { name: field.name, label: label ? label.textContent.replace(/ \*$/, '') : field.name };
    });

    // Events deliberately contain only fixed intent/form identifiers and a clean
    // page path. Financial answers, contact data and arbitrary URL text stay out.
    // Fixed categories only. Keep contact data, receipt IDs and query parameters out of analytics.
    function measure(stage) {
      try {
        var source = form.elements.source && form.elements.source.value;
        var route = source === 'homepage_preapproval' ? 'preapproval' :
          form.elements.loan_type && form.elements.loan_type.value === 'Second look' ? 'comparison' :
          source === 'homepage_income' ? 'income' : 'general';
        form.dispatchEvent(new CustomEvent('styer:funnel', {bubbles:true, detail:{stage:stage,route:route}}));
      } catch (_) { /* Analytics must never interrupt capture. */ }
    }
    var measuredStart = false;
    form.addEventListener('input', function () {
      if (!measuredStart) { measuredStart = true; measure('started'); }
    });
    function attributionEvent(name, inquiryId) {
      if (name === 'generate_lead' && typeof root.StyerTrackGenerateLead === 'function') {
        root.StyerTrackGenerateLead({
          lead_type: intent || 'situation_review',
          form_name: formName,
          form_id: form.id || formName,
          inquiry_id: inquiryId || ''
        }, { scenarioSubmit: false });
        return;
      }
      root.dataLayer = root.dataLayer || [];
      root.dataLayer.push({
        event: name,
        form_name: formName,
        intent: intent,
        page_path: root.location.pathname,
        page_location: (root.location.origin || '') + root.location.pathname
      });
    }
    function showStep(value, focus) {
      if (singleStep) { step = 2; if (second) second.hidden = false; if (progress) progress.hidden = true; return; }
      step = value;
      if (first) first.hidden = step !== 1;
      if (second) second.hidden = step !== 2;
      if (progress) progress.textContent = step === 1 ? 'Step 1 of 2 · Your plans' : 'Step 2 of 2 · Contact & context';
      if (focus) {
        var field = (step === 1 ? first : second).querySelector('input:not([type="hidden"]),select,textarea');
        if (field) field.focus();
      }
    }
    function errorId(field) {
      if (!field.id) field.id = (field.name || 'field') + '-' + Math.random().toString(36).slice(2, 8);
      return field.id + '-error';
    }
    function clearFieldError(field) {
      var id = field.id ? field.id + '-error' : '';
      var node = id && root.document.getElementById(id);
      if (node) node.remove();
      field.removeAttribute('aria-invalid');
      if (!id || !field.hasAttribute('aria-describedby')) return;
      var rest = field.getAttribute('aria-describedby').split(/\s+/).filter(function (item) { return item && item !== id; });
      if (rest.length) field.setAttribute('aria-describedby', rest.join(' '));
      else field.removeAttribute('aria-describedby');
    }
    function showFieldError(field, message) {
      var id = errorId(field);
      var node = root.document.getElementById(id);
      if (!node) {
        node = root.document.createElement('p');
        node.id = id;
        node.className = 'field-error';
        field.insertAdjacentElement('afterend', node);
      }
      node.textContent = message;
      field.setAttribute('aria-invalid', 'true');
      var described = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
      if (described.indexOf(id) === -1) described.push(id);
      field.setAttribute('aria-describedby', described.join(' '));
    }
    function errorSummary(messages) {
      var box = form.querySelector('.form-error-summary');
      if (!box) {
        box = root.document.createElement('div');
        box.className = 'form-error-summary';
        box.setAttribute('aria-live', 'polite');
        box.setAttribute('aria-atomic', 'true');
        form.insertBefore(box, form.firstChild);
      }
      box.textContent = messages.length ? (messages.length === 1 ? '1 field needs attention. ' + messages[0] : messages.length + ' fields need attention. ' + messages[0]) : '';
      box.hidden = !messages.length;
    }
    function valid(section) {
      var fields = Array.from(section.querySelectorAll('input,select,textarea')).filter(function (field) { return field.type !== 'hidden' && !field.disabled; });
      var invalid = [];
      fields.forEach(function (field) {
        // Native required checks allow whitespace-only names; reject those too.
        if (field.required && (field.type === 'text' || field.tagName === 'TEXTAREA')) field.setCustomValidity(field.value.trim() ? '' : 'Please complete this field.');
        if (!field.checkValidity()) {
          showFieldError(field, field.validationMessage || 'Please complete this field.');
          invalid.push(field);
        } else clearFieldError(field);
      });
      if (!invalid.length) {
        if (!Array.from(form.querySelectorAll('[aria-invalid="true"]')).length) errorSummary([]);
        return true;
      }
      measure('invalid');
      errorSummary(invalid.map(function (field) { return field.validationMessage || 'Please complete this field.'; }));
      invalid[0].focus();
      return false;
    }
    function advance() {
      if (!valid(first)) return;
      if (!completed) { attributionEvent('step_1_complete'); completed = true; }
      showStep(2, true);
    }
    if (next) next.hidden = false;
    if (back) back.hidden = false;
    form.noValidate = true;
    showStep(1, false);
    attributionEvent('qualification_funnel_view');
    form.addEventListener('focusin', function () {
      if (!started) { attributionEvent('form_start'); started = true; }
    });
    if (next) next.addEventListener('click', advance);
    if (back) back.addEventListener('click', function () { showStep(1, true); });
    if (singleStep && form.elements.preferred_follow_up && form.elements.phone) {
      function contactPreference() {
        var phone = form.elements.phone;
        phone.required = form.elements.preferred_follow_up.value === 'Phone';
        var phoneLabel = form.querySelector('label[for="' + phone.id + '"]');
        if (phoneLabel) phoneLabel.textContent = phone.required ? 'Phone *' : form.dataset.simpleInquiry === 'true' ? 'Phone number (optional)' : 'Phone (optional)';
        phone.setCustomValidity('');
      }
      form.elements.preferred_follow_up.addEventListener('change', contactPreference);
      contactPreference();
    }
    function showConfirmation(result) {
      if (!status) return;
      busy = true;
      delete status.dataset.tone;
      form.querySelectorAll('fieldset').forEach(function (fieldset) { fieldset.hidden = true; });
      if (progress) progress.hidden = true;
      status.textContent = (result.primary ? 'Your scenario and contact details are saved for review.' : 'Your scenario has been saved. You can also contact Adam directly below.') + (analysis ? ' Your calculator assumptions and results are included.' : '') + ' I’ll review what you shared and follow up using your contact details. I aim to respond within one business day. This is not a loan approval.';
      if (singleStep) {
        var card = form.closest('.journey-card');
        if (card) {
          card.classList.add('journey-confirmed');
          var heading = card.querySelector('h2');
          if (heading) heading.textContent = 'Thank you!';
          card.querySelectorAll('.journey-form-intro, .journey-hint').forEach(function (element) { element.hidden = true; });
        }
        status.textContent = result.primary ? 'Your message has been received. Adam typically replies within one business day.' : 'Your message has been saved. You can also reach Adam directly below.';
      }
      status.classList.add('journey-confirmation');
      var helper=root.document.createElement('p');helper.className='journey-confirmation-intro';helper.textContent='Want to connect sooner?';if (result.primary) status.appendChild(helper);
      var actions=root.document.createElement('div');actions.className='journey-next-actions';
      [['Call Adam','tel:+15129566010'],['Text Adam','sms:+15129566010'],['Schedule a Call','https://calendly.com/adamstyer/15minutes']].forEach(function(item){
        var link=root.document.createElement('a');link.href=item[1];link.textContent=item[0];
        if(item[1].indexOf('https:')===0){link.target='_blank';link.rel='noopener';}
        actions.appendChild(link);
      });
      status.appendChild(actions);
      if (!singleStep) {
        var application=root.document.createElement('div');application.className='journey-application';
        var title=root.document.createElement('h3');title.textContent='Want to get a head start?';application.appendChild(title);
        var detail=root.document.createElement('p');detail.textContent='Contact Adam to arrange the current secure application. Your credit will not be run automatically. This step is entirely optional — it’s fine to wait and talk with Adam first.';application.appendChild(detail);
        var apply=root.document.createElement('a');apply.href='https://gorascal.my1003app.com/513013/register';apply.target='_blank';apply.rel='noopener';apply.className='journey-application-link';apply.append('Start your application');var applyNote=root.document.createElement('span');applyNote.className='gorascal-visually-hidden';applyNote.textContent=' (opens in a new tab)';apply.appendChild(applyNote);application.appendChild(apply);status.appendChild(application);
      }
      var another = root.document.createElement('button');
      another.type = 'button'; another.className = 'journey-back'; another.textContent = 'Send another request';
      another.addEventListener('click', function () {
        try { root.sessionStorage.removeItem(draftKey + ':receipt'); root.sessionStorage.removeItem(draftKey); } catch (_) {}
        form.reset(); root.location.reload();
      });
      status.appendChild(another);
      status.hidden = false;
      status.focus({ preventScroll: true });
      (form.closest('.journey-card') || status).scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (busy) return;
      if (step === 1) { advance(); return; }
      if (singleStep && form.elements.phone.value.trim()) {
        var digits = form.elements.phone.value.replace(/\D/g, '');
        form.elements.phone.setCustomValidity(digits.length >= 10 && digits.length <= 15 ? '' : 'Please enter a phone number with area code.');
      }
      if (!valid(first)) { showStep(1, true); return; }
      if (!valid(second)) return;
      if (form.elements.preferred_follow_up && form.elements.preferred_follow_up.value === 'Phone' && !form.elements.phone.value.trim()) {
        measure('invalid');
        form.elements.phone.setCustomValidity('Add your phone number or choose email.');showFieldError(form.elements.phone, form.elements.phone.validationMessage);errorSummary([form.elements.phone.validationMessage]);form.elements.phone.focus();return;
      }
      measure('attempted');
      busy = true;
      submit.disabled = true;
      if (back) back.disabled = true;
      submit.textContent = 'Sending…';
      status.dataset.tone = 'sending';
      status.textContent = 'Sending your request… Please keep this page open.';
      status.hidden = false;
      try {
        // Reuse the site's stable ID and bounded transport for both captures.
        form.elements.inquiry_id.value = root.StyerInquiryId(form);
        remember();
        var data = new FormData(form);
        // Use the tagged guide as the source page when its shared contact form is submitted.
        var sourcePage = form.id === 'form-contact' && taggedSourcePage ? taggedSourcePage : cleanUrl(root.location.href);
        var payload = makePayload(data, questions, intent, sourcePage);
        if (analysis && root.StyerAnalysis) payload.situation += '\n\n' + root.StyerAnalysis.summary(analysis, 'handoff');
        if (payload.preferred_follow_up) payload.situation += '\nPreferred follow-up: ' + payload.preferred_follow_up;
        ['page_url', 'entry_referrer', 'first_touch_page', 'first_touch_referrer', 'cta_source_page'].forEach(function (key) {
          payload[key] = payload[key] ? cleanUrl(payload[key]) : '';
          data.set(key, payload[key]);
        });
        data.set('intent', intent);
        data.set('situation', payload.situation);
        var result=await capture(payload, data, root.StyerFetchWithTimeout);
        if (result.receipt && result.receipt.preview) {
          status.dataset.tone = 'preview';
          status.textContent = result.captured
            ? 'Preview only. The test inquiry was saved without email delivery.'
            : 'Preview only. No inquiry was saved and no email was sent. Use styerteam.com to send a request.';
          status.focus({ preventScroll: true });
          status.scrollIntoView({ block: 'nearest' });
          submit.disabled = false;
          if (back) back.disabled = false;
          submit.textContent = submitLabel;
          busy = false;
          return;
        }
        // Persist only a receipt, never contact details. Back/reload must not
        // submit an already accepted inquiry or fire another conversion.
        try {
          root.sessionStorage.setItem(draftKey + ':receipt', JSON.stringify({ at: Date.now(), inquiryId: payload.inquiry_id, primary: result.primary }));
          root.sessionStorage.removeItem(draftKey);
        } catch (_) {}
        showConfirmation(result);
        var receiptKey = 'styer:accepted:' + payload.inquiry_id;
        if (!storageRead(receiptKey)) {
          try {
            root.sessionStorage.setItem(receiptKey, 'true');
          } catch (_) {}
          try {
            measure('accepted');
            attributionEvent('accepted_submit');
            attributionEvent('generate_lead', payload.inquiry_id);
          } catch (_) { /* Analytics must not hide a saved request. */ }
        }
      } catch (_) {
        measure('failed');
        status.dataset.tone='error';
        status.textContent = 'We could not confirm that your scenario was saved. Please try again, or call (512) 956-6010. Your answers are still here.';
        if (singleStep) status.textContent = 'We could not confirm that your message was saved. Please try again, or call (512) 956-6010. Your message is still here.';
        status.hidden = false;
        submit.disabled = false;
        if (back) back.disabled = false;
        submit.textContent = submitLabel;
        busy = false;
        status.focus({ preventScroll: true });
        (form.closest('.journey-card') || status).scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
    var savedReceipt = storageRead(draftKey + ':receipt');
    if (savedReceipt && Date.now() - savedReceipt.at < 2 * 60 * 60 * 1000) {
      form.elements.inquiry_id.value = savedReceipt.inquiryId;
      showConfirmation({ primary: savedReceipt.primary });
    }
    form.elements.phone.addEventListener('input',function(){this.setCustomValidity('');});
    if(form.elements.preferred_follow_up) form.elements.preferred_follow_up.addEventListener('change',function(){form.elements.phone.setCustomValidity('');});
  }
  root.document.querySelectorAll('form[data-journey]').forEach(init);
})(typeof window !== 'undefined' ? window : globalThis);
