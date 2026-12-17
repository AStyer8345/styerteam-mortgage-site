/* Planning inputs stay local. No new form or analytics events. */
(() => {
  const panel = document.getElementById('tx-panel');
  if (!panel) return;
  const menu = document.querySelector('#tx-home .mobile-menu-toggle');
  const directory = document.getElementById('tx-directory');
  const choices = [...document.querySelectorAll('.tx-paths button')];
  const money = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',maximumFractionDigits:0});
  const paths = [
    {
      label:'Business income', title:'Where do your customers pay you?',
      types:['Business account','Personal account'],
      notes:['Compare tax returns with business bank statements. Underwriting checks ownership, expenses and which deposits came from customers.','Use only eligible deposits you can trace to your business. Leave out transfers between your own accounts.'],
      fields:['Eligible monthly deposits ($)','Business expenses (%)','Your ownership (%)'],
      metric:'Estimated monthly income',legend:['Estimated income','Remaining deposits'],
      formula:'Deposits after expenses × ownership share. The program sets the expense rules and underwriting verifies the figures.',
      links:[['Explore bank statement loans','bank-statement-loans'],['Full income calculator','bank-statement-calculator'],['How a homeowner documented 1099 income','scenarios/self-employed-refinance-deposit-review']]
    },
    {
      label:'Rental property',title:'Does the rent cover the payment?',
      types:['Buying a rental','Refinancing a rental'],
      notes:['Use the expected rent and the proposed payment. Include principal, interest, property taxes, insurance and association dues.','Use your rental income and the proposed new payment including taxes, insurance and association dues.'],
      fields:['Monthly rent ($)','Total monthly housing payment ($)'],
      metric:'Estimated debt service coverage',legend:['Rent','Payment'],
      formula:'Monthly rent divided by the housing payment. A ratio of 1 means the two match. Repairs and vacancies are excluded.',
      links:[['Explore DSCR loans','dscr-loans-texas'],['Full rental calculator','dscr-calculator'],['How two rental properties compared','scenarios/two-rental-properties-cash-out-review']]
    },
    {
      label:'Buying a home',title:'How much would you borrow?',
      types:['First home','Moving up'],
      notes:['Set aside cash for closing costs and reserves before choosing your down payment.','If your current home has yet to sell, try the numbers with only the cash available today.'],
      fields:['Home price ($)','Down payment ($)'],metric:'Estimated loan amount',legend:['Borrowed','Cash down'],
      formula:'Home price less cash down. Closing costs, prepaid expenses and financed fees are excluded.',
      links:[['First-time buyer guide','first-time-home-buyer'],['Estimate your budget','calculator-affordability'],['Buying a home with a family gift','scenarios/buying-current-rental-gift-funds']],
      alt:[['Buying before selling','buy-before-you-sell-austin'],['Estimate your budget','calculator-affordability'],['How one Austin family planned their move','blog/bank-statement-loan-buy-before-selling-austin']]
    },
    {
      label:'Second opinion',title:'What would you like to review?',
      types:['Two offers','A loan setback'],
      notes:['Use two estimates for the same loan amount and term. Compare loan costs after subtracting lender credits.','Start with the reason in writing. Knowing whether the issue is income, the property or documentation helps narrow the next step.'],
      fields:['Offer A net loan costs ($)','Offer B net loan costs ($)'],
      metric:'Difference in upfront costs',legend:['Offer A','Offer B'],
      formula:'This compares net loan costs only. Check the monthly payments, rate lock and how long you expect to keep the loan before deciding.',
      links:[['Compare two offers','blog/how-to-compare-two-mortgage-offers'],['Read a Loan Estimate','blog/how-to-read-a-loan-estimate'],['When switching makes sense','blog/can-i-switch-lenders-after-going-under-contract-texas']],
      alt:[['Review a loan denial','blog/mortgage-denied-second-opinion'],['Explore documentation options','non-qm-loans'],['How a buyer used assets after two declines','scenarios/oil-gas-royalty-asset-depletion']]
    }
  ];
  const values = new Map();
  function show(i,variant=0) {
    const d = paths[i], key = i+'-'+variant;
    const fields = i===3 && variant ? [] : d.fields.slice(0,i===0 && variant ? 1 : d.fields.length);
    const links = variant && d.alt || d.links;
    const saved = values.get(key)||[];
    panel.innerHTML = `
      <div class="tx-entry"><div class="tx-label">${d.label}</div>
      <h3 tabindex="-1">${d.title}</h3>
      <div class="tx-switch">${d.types.map((v,n)=>`<button type="button" data-variant="${n}" aria-pressed="${n===variant}">${v}</button>`).join('')}</div>
      <p>${d.notes[variant]}</p>
      <div class="tx-fields">${fields.map((f,n)=>`<label>${f}<input autocomplete="off" type="number" inputmode="decimal" min="0" ${f.includes('%')?'max="100"':''} step="any" placeholder="Enter amount" aria-describedby="tx-feedback" data-field="${n}"></label>`).join('')}</div>
      ${fields.length?'<button class="tx-reset" type="button">Clear numbers</button>':''}
      </div>
      <div class="tx-readout">
      ${fields.length?`<div class="tx-label">${d.metric}</div><output aria-live="polite">—</output>
      <div class="tx-bars" aria-hidden="true"><i></i><i></i></div>
      <div class="tx-legend"></div><p id="tx-feedback" role="status"></p>
      <p>${i===0&&variant?'This starts with the eligible deposits you entered. Underwriting verifies the income and documentation.':d.formula}</p>
      <small>For planning only. No loan decision or quote.</small>`:
      '<div class="tx-label">What to gather</div><h3>Start with the decision letter.</h3><p>Have the written explanation, application timeline and any request for additional documents handy. Keep sensitive information out of the contact form.</p>'}
      <a class="tx-primary" href="#contact-form" data-source="homepage_path" data-track="scenario_review_click">Review with Adam <span aria-hidden="true">↓</span></a>
      </div>
      <div class="tx-next">${links.map(([title,url])=>`<a href="/${url}.html">${title} <span aria-hidden="true">↗</span></a>`).join('')}</div>
      <button class="tx-close" type="button" aria-label="Close loan options">×</button>`;
    panel.hidden=false;
    panel.querySelectorAll('[data-variant]').forEach(b=>b.onclick=()=>{
      show(i,Number(b.dataset.variant)); panel.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    });
    panel.querySelector('.tx-close').onclick=()=>{close(); choices[i].focus()};
    if (!fields.length) return;
    const inputs=[...panel.querySelectorAll('input')];
    const output=panel.querySelector('output'), feedback=panel.querySelector('#tx-feedback');
    const bars=panel.querySelectorAll('i'),legend=panel.querySelector('.tx-legend');
    function redraw(){
      const raw=inputs.map(f=>f.value); values.set(key,raw);
      const [a,b,c]=raw.map(Number);
      let error='';
      let amount,parts,extra='';
      if(inputs.some(f=>!f.validity.valid||f.valueAsNumber>1e10)) error='Check the entries. Use positive amounts and percentages between 0 and 100.';
      else if(raw.includes('')) error='Enter your figures to see the estimate.';
      else if(i===0){
        if(!variant&&!c) error='Enter an ownership share greater than zero.';
        amount=variant?a:a*(1-b/100)*c/100;
        parts=[amount,Math.max(0,a-amount)];
      } else if(i===1){
        if(!b)error='Enter a housing payment greater than zero.';
        amount=a/b;parts=[a,b];
        extra=money.format(Math.abs(a-b))+(a>=b?' remaining after the payment.':' short of the payment.');
      } else if(i===2){
        if(!a||b>a)error='Enter a home price at least as large as your down payment.';
        amount=a-b;parts=[amount,b];
      } else {
        amount=Math.abs(a-b);parts=[a,b];
        extra=a===b?'Both offers have the same upfront costs.':(a<b?'Offer A':'Offer B')+' costs less upfront.';
      }
      output.textContent=error?'—':i===1?amount.toFixed(2)+'×':money.format(amount);
      feedback.textContent=error||extra;
      legend.textContent='';
      bars.forEach((bar,n)=>{
        bar.style.width=error?'0%':(100*parts[n]/(parts[0]+parts[1]||1))+'%';
        if(!error){const span=document.createElement('span');span.textContent=d.legend[n]+' '+money.format(parts[n]);legend.append(span)}
      });
    }
    inputs.forEach((f,n)=>{f.value=saved[n]||'';f.oninput=redraw});
    panel.querySelector('.tx-reset').onclick=()=>{inputs.forEach(f=>f.value='');redraw();inputs[0].focus()};
    redraw();
  }
  function close(){
    choices.forEach(b=>b.setAttribute('aria-expanded','false'));panel.hidden=true;panel.replaceChildren();
  }
  choices.forEach((b,i)=>b.onclick=()=>{
    const wasOpen=b.getAttribute('aria-expanded')==='true';
    close(); if(wasOpen)return;
    b.setAttribute('aria-expanded','true');show(i);
    panel.querySelector('h3').focus({preventScroll:true});
    const dest=matchMedia('(max-width:750px)').matches?panel:document.getElementById('loan-options');
    dest.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  });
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
    if(panel.contains(e.target)){const active=choices.find(b=>b.getAttribute('aria-expanded')==='true');close();active?.focus()}
  },true);
  document.addEventListener('pointerdown',e=>{
    if(directory.classList.contains('active')&&!directory.contains(e.target)&&!menu.contains(e.target))menu.click();
  });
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
})();
