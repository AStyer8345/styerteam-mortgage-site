(() => {
  'use strict';
  const page = document.querySelector('#main.rg');
  if (!page) return;
  // The site-wide phone bar normally opens a separate buyer intake panel.
  const action = document.querySelector('.advisory-contact-bar-primary');
  if (action) {
    action.removeAttribute('data-scenario-panel');
    action.href = 'https://calendly.com/adamstyer/15minutes';
    action.textContent = 'Book a call';
  }
  page.querySelectorAll('.rg-msg').forEach(box => {
    const button = box.querySelector('button');
    const copy = box.querySelector('p');
    const status = box.querySelector('[role="status"]');
    button.hidden = false;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(copy.textContent);
        status.textContent = 'Copied';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(copy);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        status.textContent = 'Text selected. Use Copy on your device.';
      }
    });
  });
  const dollars = n => n.toLocaleString('en-US', { style:'currency', currency:'USD', maximumFractionDigits:0 });
  function calculator(id, initial, calculate) {
    const box = page.querySelector(id);
    const inputs = Array.from(box.querySelectorAll('input'));
    const output = box.querySelector('.rg-out');
    const reset = box.querySelector('button');
    function update() {
      const nums = inputs.map(input => {
        const raw = input.value.trim();
        if (!raw) return null;
        if (!/^\$?(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw)) return NaN;
        return Number(raw.replace(/[$,]/g, ''));
      });
      const invalid = nums.some(Number.isNaN);
      inputs.forEach((input, i) => input.setAttribute('aria-invalid', String(Number.isNaN(nums[i]))));
      output.replaceChildren();
      if (invalid) { output.textContent = 'Enter positive whole dollars or zero. Check commas and remove cents.'; return; }
      if (nums[0] === 0 || (id === '#rg-gap' && (nums[1] === 0 || nums[2] === 0))) {
        output.textContent = 'Enter prices and property values greater than zero.'; return;
      }
      if (nums.slice(0,id === '#rg-gap' ? 2 : 4).includes(null)) { output.textContent = initial; return; }
      const [label,value,note] = calculate(...nums);
      const amount = document.createElement('strong');
      amount.textContent = dollars(value);
      output.append(label, amount, note);
    }
    inputs.forEach(input => input.addEventListener('input',update));
    reset.hidden = false;
    reset.addEventListener('click', () => { inputs.forEach(input => { input.value = ''; }); update(); inputs[0].focus(); });
    update();
  }
  calculator('#rg-gap','Enter the contract price and appraised value.', (price,value,revised) => {
    const gap = Math.max(0, price-value);
    if (revised === null) return ['Appraisal gap',gap,gap ? 'Enter another price to compare.' : 'The appraisal meets or exceeds the price.'];
    const next = Math.max(0, revised-value);
    return ['Gap at revised price',next,'Original gap '+dollars(gap)+'. '+(next === gap ? 'No change.' : dollars(Math.abs(next-gap))+(next < gap ? ' smaller.' : ' larger.'))];
  });
  calculator('#rg-net','Enter all four amounts. Use zero for items that don’t apply.', (price,payoffs,costs,credits) => {
    const net = price-payoffs-costs-credits;
    return [net < 0 ? 'Estimated seller shortfall' : 'Estimated seller proceeds', Math.abs(net),
      'Total deductions '+dollars(payoffs+costs+credits)+'.'+(net<0 ? ' Deductions exceed the sale price.' : '')];
  });
})();

// The agent's email question is independent of the longer scenario form.
// One request to the form bridge handles intake plus the optional owner alert.
(() => {
  'use strict';
  const form = document.querySelector('#agent-question');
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
    if (saved) window.StyerTrackGenerateLead?.({ lead_type:'agent_question',form_name:'realtor-question',
      form_id:form.id,inquiry_id:saved },{scenarioSubmit:false});
  });
})();

// The shared quick-contact handler sends the same situation to both intake
// paths. Build it from the current form each time, including after a retry.
(() => {
  'use strict';
  const form = document.querySelector('#realtor-contact-form');
  if (!form) return;
  form.addEventListener('formdata', event => {
    const data = event.formData;
    const value = name => String(data.get(name) || '').trim();
    const lines = ['Real estate agent scenario'];
    for (const [field, label] of [
      ['company', 'Company'], ['primaryIssue', 'Financing issue'],
      ['contractStatus', 'Contract status'], ['financingDeadline', 'Financing deadline'],
      ['propertyType', 'Property type'], ['purchasePrice', 'Approximate purchase price']
    ]) {
      if (value(field)) lines.push(label + ': ' + value(field));
    }
    if (value('borrowerPermission') === 'yes' && value('borrowerFirstName')) {
      lines.push('Borrower first name (contact authorized): ' + value('borrowerFirstName'));
    } else {
      data.delete('borrowerFirstName');
    }
    lines.push('Scenario summary: ' + value('notes'));
    data.set('situation', lines.join('\n'));
  });
})();
