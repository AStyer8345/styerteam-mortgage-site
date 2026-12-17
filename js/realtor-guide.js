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
