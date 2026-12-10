const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const page = fs.readFileSync('dscr-calculator.html', 'utf8');
const journey = fs.readFileSync('calculator-journey.js', 'utf8');
const sticky = fs.readFileSync('calculator-sticky-result.js', 'utf8');
const blog = fs.readFileSync('blog/2026-06-14-dscr-vs-conventional-investment-property-loan-texas.html', 'utf8');
const NMLS = 'https://www.nmlsconsumeraccess.org/EntityDetails.aspx/INDIVIDUAL/513013';
const AWAITING = 'Enter your rate to see the ratio';
const DSCR_PAGES = [
  'dscr-calculator.html',
  'dscr-loans-texas.html',
  'dscr-loan-austin-tx.html',
  'dscr-cash-out-refinance-texas.html',
  'blog/2026-06-23-no-ratio-low-dscr-loans-texas.html',
  'blog/2026-06-16-dscr-loan-requirements-texas.html',
  'blog/2026-06-14-dscr-vs-conventional-investment-property-loan-texas.html',
  'blog/2026-06-05-dscr-cash-out-refinance-texas-brrrr.html',
  'blog/2026-06-05-dscr-airbnb-str-loan-texas.html',
  'blog/2026-03-31-dscr-loans-austin-tx-2026.html',
];
const FAQ = [
  ['How does a DSCR calculator work?', 'A DSCR calculator divides the property\'s eligible monthly rent by its full monthly payment: principal, interest, taxes, insurance, and any HOA dues. A result of 1.25 means the rent is 1.25 times the payment. Lenders set their own minimums, so treat the result as a screening estimate only.'],
  ['Which interest rate should I enter?', 'Use the interest rate from your lender\'s written quote. This calculator does not supply or predict a rate, and results change as the rate, taxes, insurance, or HOA dues change. Enter your own figures, then ask for a current quote before you write an offer.'],
  ['Is this calculator a loan approval?', 'No. This calculator is an educational estimate, not a loan approval, a rate quote, or a commitment to lend. Underwriting reviews the property, verified rent, your credit, down payment, and reserves. Lending is offered on Texas properties only, through The Styer Team, Powered by Go Rascal Inc.'],
];

function calculatorScript() {
  const start = page.indexOf('START DSCR CALCULATOR MODULE — JAVASCRIPT');
  const end = page.indexOf('END DSCR CALCULATOR MODULE — JAVASCRIPT');
  return page.slice(page.indexOf('<script>', start) + '<script>'.length, page.lastIndexOf('</script>', end));
}

function classList(initial = []) {
  const set = new Set(initial);
  return {
    add(...names) { names.forEach((name) => set.add(name)); },
    remove(...names) { names.forEach((name) => set.delete(name)); },
    toggle(name, force) {
      const on = force === undefined ? !set.has(name) : !!force;
      if (on) set.add(name); else set.delete(name);
      return on;
    },
    contains: (name) => set.has(name),
  };
}

function element(tag, value = '') {
  const attrs = {};
  const listeners = {};
  return {
    tagName: tag,
    value,
    textContent: '',
    hidden: false,
    style: {},
    classList: classList(),
    listeners,
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    dispatchEvent(event) { (listeners[event.type] || []).forEach((fn) => fn(event)); },
    setAttribute(name, attrValue) { attrs[name] = String(attrValue); },
    getAttribute(name) { return Object.hasOwn(attrs, name) ? attrs[name] : null; },
    removeAttribute(name) { delete attrs[name]; },
  };
}

function loadCalculator(search = '') {
  const ids = {
    'dscr-price': element('INPUT', '500000'),
    'dscr-down': element('INPUT', '20'),
    'dscr-down-suffix': element('SPAN'),
    'dscr-loan-amount': element('STRONG'),
    'dscr-rate': element('INPUT', ''),
    'dscr-term': element('SELECT', '30'),
    'dscr-tax': element('INPUT', '9000'),
    'dscr-ins': element('INPUT', '2500'),
    'dscr-hoa': element('INPUT', '0'),
    'dscr-rent': element('INPUT', '3500'),
    'dscr-down-pct-btn': element('BUTTON'),
    'dscr-down-dollar-btn': element('BUTTON'),
    'dscr-score': element('SPAN'),
    'dscr-band-label': element('SPAN'),
    'dscr-meter-marker': element('DIV'),
    'dscr-cashflow': element('SPAN'),
    'dscr-status': element('DIV'),
    'dscr-status-title': element('STRONG'),
    'dscr-status-msg': element('SPAN'),
    'dscr-pi': element('SPAN'),
    'dscr-tax-m': element('SPAN'),
    'dscr-ins-m': element('SPAN'),
    'dscr-hoa-m': element('SPAN'),
    'dscr-pitia': element('SPAN'),
    'dscr-app-link': element('A'),
  };
  ids['dscr-down-pct-btn'].classList.add('is-active');
  const bandDot = element('SPAN');
  const scoreX = element('SPAN');
  const root = {
    querySelector(selector) {
      if (selector === '#dscr-band-tag .dscr-band-dot') return bandDot;
      if (selector === '.dscr-score-x') return scoreX;
      if (selector.startsWith('#')) return ids[selector.slice(1)] || null;
      return null;
    },
  };
  ids.scoreX = scoreX;
  const sandbox = {
    document: { querySelector: (selector) => selector === '.dscr-calculator-module' ? root : null },
    Intl, Math, Number, isFinite, parseInt, String,
    location: { search, href: `https://styerteam.com/dscr-calculator.html${search}`, origin: 'https://styerteam.com', pathname: '/dscr-calculator.html' },
    sessionStorage: { getItem: () => '{"kind":"dscr","inputs":{"rate":7.5}}', setItem() {} },
    localStorage: { getItem: () => '7.5', setItem() { throw new Error('calculator stored a rate'); } },
    URLSearchParams,
  };
  sandbox.window = sandbox;
  vm.runInNewContext(calculatorScript(), sandbox, { filename: 'dscr-calculator.html' });
  return ids;
}

test('the worked example does not assume a 6.25% rate', () => {
  assert.doesNotMatch(blog, /6\.25/);
  assert.match(blog, /Consider a hypothetical single-family rental in San Antonio\./);
  assert.match(blog, /Use your lender’s written quote for the actual interest rate and payment\./);
  assert.match(blog, /Illustrative total PITIA:<\/strong> \$2,150 per month/);
  assert.doesNotMatch(blog, /qualifies cleanly|still approvable|most lenders will still fund/);
  assert.match(blog, /Principal and interest: about \$1,500 per month \(illustrative only; your lender's written quote sets the actual figure\)\./);
});

test('the DSCR rate field has no prefilled or scripted default', () => {
  const input = page.match(/<input[^>]*id="dscr-rate"[^>]*>/)[0];
  assert.equal(input.includes('value='), false);
  assert.match(input, /placeholder="Quoted rate"/);
  assert.match(page, /id="dscr-rate-help">Use the interest rate from your lender's written quote\. This calculator does not supply or predict a rate\./);
  const script = calculatorScript();
  assert.doesNotMatch(script, /localStorage|sessionStorage|rateEl\.value\s*=(?!=)|value\s*=\s*['"]7\.5['"]|\|\|\s*7\.5|get\(['"]rate['"]\)/);
  assert.doesNotMatch(journey, /params\.get\(['"]rate['"]\)|localStorage/);
  assert.deepEqual([...journey.matchAll(/params\.get\('([^']+)'\)/g)].map((match) => match[1]), ['restore']);
});

test('an empty rate stays empty and shows the ratio prompt until a rate is entered', () => {
  const ids = loadCalculator('?rate=7.5&share=1');
  assert.equal(ids['dscr-rate'].value, '');
  assert.equal(ids['dscr-rate'].getAttribute('aria-invalid'), 'false');
  assert.equal(ids['dscr-score'].textContent, '—');
  assert.equal(ids['dscr-score'].getAttribute('data-empty-label'), AWAITING);
  assert.equal(ids['dscr-band-label'].textContent, AWAITING);
  assert.equal(ids['dscr-status-title'].textContent, AWAITING);
  assert.equal(ids['dscr-pi'].textContent, '—');
  assert.match(ids['dscr-loan-amount'].textContent, /\$400,000/);

  ids['dscr-rate'].value = '7.5';
  ids['dscr-rate'].dispatchEvent({ type: 'input' });
  assert.equal(ids['dscr-score'].getAttribute('data-empty-label'), null);
  assert.match(ids['dscr-score'].textContent, /^0\.93$/);
  assert.match(ids['dscr-pi'].textContent, /^\$2,797$/);
  assert.equal(ids.scoreX.hidden, false);

  ids['dscr-rate'].value = '';
  ids['dscr-rate'].dispatchEvent({ type: 'input' });
  assert.equal(ids['dscr-band-label'].textContent, AWAITING);
  assert.equal(ids['dscr-score'].textContent, '—');
  assert.equal(ids['dscr-pi'].textContent, '—');
});

test('the sticky bar repeats the empty-rate prompt and a typed rate still calculates', () => {
  const ids = loadCalculator();
  const created = [];
  class MutationObserver {
    constructor(fn) { this.fn = fn; }
    observe() {}
  }
  class IntersectionObserver {
    observe() {}
  }
  const inputs = element('DIV');
  const result = element('DIV');
  const main = {
    addEventListener() {},
    querySelector(selector) {
      if (selector === '.dscr-grid > .dscr-card') return inputs;
      if (selector === '.dscr-score-card') return result;
      if (selector === '#dscr-score') return ids['dscr-score'];
      return null;
    },
    appendChild(node) { created.push(node); },
  };
  const document = {
    readyState: 'complete',
    querySelector: (selector) => selector === '#dscr-calc-main' ? main : null,
    createElement(tag) {
      const node = element(tag);
      node.className = '';
      node.href = '';
      node.children = [];
      node.append = (...kids) => { node.children.push(...kids); };
      return node;
    },
    addEventListener() {},
  };
  const sandbox = { document, MutationObserver, IntersectionObserver };
  sandbox.window = sandbox;
  vm.runInNewContext(sticky, sandbox, { filename: 'calculator-sticky-result.js' });
  const summary = created[0];
  const amount = summary.children[1];
  assert.equal(amount.textContent, AWAITING);
  assert.equal(summary.classList.contains('calc-mobile-summary-empty'), true);
  ids['dscr-rate'].value = '0';
  ids['dscr-rate'].dispatchEvent({ type: 'input' });
  summary.children[1].textContent = '';
  // The live page observes result text. Re-run the same refresh path by editing the score and reconstructing.
  vm.runInNewContext(sticky, sandbox, { filename: 'calculator-sticky-result.js' });
  const updated = created[1];
  assert.match(updated.children[1].textContent, /^\d+\.\d{2}x$/);
  assert.equal(updated.classList.contains('calc-mobile-summary-empty'), false);
});

test('saved review state and share links do not invent a rate', () => {
  const rate = element('INPUT', '');
  const elements = {
    'dscr-calculator': {},
    'dscr-price': { value: '500000', getAttribute: () => null },
    'dscr-down': { value: '20', getAttribute: () => null },
    'dscr-rate': rate,
    'dscr-term': { value: '30', getAttribute: () => null },
    'dscr-tax': { value: '9000', getAttribute: () => null },
    'dscr-ins': { value: '2500', getAttribute: () => null },
    'dscr-hoa': { value: '0', getAttribute: () => null },
    'dscr-rent': { value: '3500', getAttribute: () => null },
    'dscr-down-pct-btn': { classList: { contains: () => true } },
  };
  rate.getAttribute = () => null;
  let saved = null;
  const storage = new Map();
  function run(search) {
    let transfer;
    let status;
    const context = {
      window: { StyerAnalysis: { normalize: (value) => value } },
      location: { search },
      URLSearchParams,
      Date, DOMException,
      Event: class Event { constructor(type) { this.type = type; } },
      sessionStorage: {
        getItem: (key) => storage.get(key) || null,
        setItem: (key, value) => { saved = { key, value: JSON.parse(value) }; storage.set(key, value); },
      },
      document: {
        getElementById: (id) => elements[id] || null,
        createElement: () => ({ setAttribute() {}, className: '', textContent: '' }),
        querySelector: (selector) => selector === '[data-calculator-actions]' ? { after(node) { status = node; } } : null,
        querySelectorAll: (selector) => selector === '[data-review-calculator]' ? [{ addEventListener: (_, handler) => { transfer = handler; } }] : [],
      },
    };
    vm.runInNewContext(journey, context, { filename: 'calculator-journey.js' });
    return { transfer, status };
  }
  const seeded = run('?rate=7.5');
  assert.equal(rate.value, '');
  seeded.transfer({ preventDefault() {} });
  assert.match(seeded.status.textContent, /lender's written quote/);
  assert.equal(saved, null);
  storage.set('styer:calculator-review', JSON.stringify({ kind: 'dscr', inputs: { price: 500000, down: 20, downMode: 'pct', rate: 6.125, years: 30, tax: 9000, ins: 2500, hoa: 0, rent: 3500 } }));
  run('?share=1&rate=9');
  assert.equal(rate.value, '');
  rate.value = '6.5';
  for (const node of Object.values(elements)) node.dispatchEvent = () => {};
  elements['dscr-down-pct-btn'] = { click() {} };
  elements['dscr-down-dollar-btn'] = { click() {} };
  run('?restore=review');
  assert.equal(rate.value, 6.125);
  assert.equal(saved, null);
});

test('the visible FAQ matches FAQPage JSON-LD', () => {
  const blocks = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
  const graph = blocks.flatMap((block) => block['@graph'] || [block]);
  const faq = graph.find((node) => node['@type'] === 'FAQPage');
  assert.equal(faq['@id'], 'https://styerteam.com/dscr-calculator.html#faq');
  assert.deepEqual(faq.mainEntity.map((item) => [item.name, item.acceptedAnswer.text]), FAQ);
  for (const [question, answer] of FAQ) {
    assert.equal(page.includes(`<h3>${question}</h3>`), true);
    assert.equal(page.includes(`<p>${answer}</p>`), true);
  }
});

test('each public DSCR page links Adam to the NMLS consumer record', () => {
  const template = JSON.parse(fs.readFileSync('config/business-entities.json', 'utf8'));
  const adam = template.find((node) => node['@id'] === 'https://styerteam.com/#adam');
  assert.equal(adam.sameAs.filter((url) => url === NMLS).length, 1);
  for (const file of DSCR_PAGES) {
    const html = fs.readFileSync(file, 'utf8');
    const graph = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .flatMap((match) => JSON.parse(match[1])['@graph'] || []);
    const person = graph.find((node) => node['@type'] === 'Person' && node['@id'] === 'https://styerteam.com/#adam');
    assert.ok(person, file);
    assert.equal(person.sameAs.filter((url) => url === NMLS).length, 1, file);
    assert.deepEqual(person, adam, file);
  }
});
