const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const crypto = require('node:crypto');

const page = fs.readFileSync('bank-statement-calculator.html', 'utf8');
const loans = fs.readFileSync('bank-statement-loans.html', 'utf8');
const blog = fs.readFileSync('blog/2026-06-30-bank-statement-loans-texas.html', 'utf8');
const sticky = fs.readFileSync('calculator-sticky-result.js', 'utf8');
const shared = fs.readFileSync('script.js', 'utf8');

function extractFunction(name) {
  const start = page.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name);
  let end = page.indexOf('{', start);
  let depth = 1;
  while (depth) {
    end += 1;
    if (page[end] === '{') depth += 1;
    if (page[end] === '}') depth -= 1;
  }
  return page.slice(start, end + 1);
}

const math = { Math, Number, isFinite };
vm.createContext(math);
vm.runInContext(
  ['num', 'optionalMoney', 'monthlyPI', 'loanFromPayment', 'scenarioFromInputs'].map(extractFunction).join('\n'),
  math,
);

function estimate(inputs) {
  return math.scenarioFromInputs(inputs, { income: true, budget: true, terms: inputs.rate !== null, loan: true });
}

function oracleFactor(rate, years) {
  const n = years * 12;
  if (rate === 0) return n;
  const r = rate / 100 / 12;
  let factor = 0;
  for (let month = 1; month <= n; month += 1) factor += Math.pow(1 + r, -month);
  return factor;
}

const base = {
  account: 'business',
  months: 12,
  deposits: 20000,
  expense: 50,
  ownership: 100,
  rate: 7.5,
  debts: 0,
  dti: 45,
  housing: 1100,
  years: 30,
  loanAmount: null,
};

test('qualifying income is deposits times one minus the expense ratio times ownership', () => {
  assert.equal(estimate(base).income, 10000);
  assert.equal(estimate({ ...base, expense: 0 }).income, 20000);
  assert.equal(estimate({ ...base, expense: 100 }).income, 0);
  assert.equal(estimate({ ...base, ownership: 1 }).income, 100);
  assert.equal(estimate({ ...base, ownership: 40, deposits: 12500 }).income, 2500);
  assert.equal(estimate({ ...base, deposits: 0 }).income, 0);
  assert.equal(estimate({ ...base, deposits: 1000.5, expense: 0, ownership: 100 }).income, 1000.5);
});

test('personal accounts ignore the expense ratio and ownership share', () => {
  const personal = estimate({ ...base, account: 'personal', expense: 50, ownership: 40 });
  assert.equal(personal.expense, 0);
  assert.equal(personal.ownership, 100);
  assert.equal(personal.income, 20000);
});

test('the statement period does not divide an average that is already monthly', () => {
  assert.equal(estimate({ ...base, months: 24 }).income, estimate(base).income);
});

test('parsers accept commas and zero and reject blank or partial numbers', () => {
  assert.equal(math.num({ value: '20,000' }), 20000);
  assert.equal(math.num({ value: '1,000.50' }), 1000.5);
  assert.equal(math.num({ value: '0' }), 0);
  assert.equal(math.num({ value: '-10' }), -10);
  for (const value of ['', ' ', '12bad', '1.2.3', 'Infinity']) assert.ok(Number.isNaN(math.num({ value })), value);
  assert.equal(math.optionalMoney({ value: '' }), null);
  assert.equal(math.optionalMoney({ value: '   ' }), null);
  assert.equal(math.optionalMoney({ value: '400,000' }), 400000);
  assert.equal(math.optionalMoney({ value: '0' }), 0);
  assert.ok(Number.isNaN(math.optionalMoney({ value: '12bad' })));
});

test('maximum loan uses the payment budget and a blank loan amount follows that maximum', () => {
  const snap = estimate(base);
  assert.equal(snap.allowance, 4500);
  assert.equal(snap.piBudget, 3400);
  const expected = 3400 * oracleFactor(7.5, 30);
  assert.ok(Math.abs(snap.maxLoan - expected) < 0.01);
  assert.equal(snap.paymentLoan, snap.maxLoan);
  assert.ok(Math.abs(snap.pi - 3400) < 0.02);
});

test('a chosen loan amount, a zero rate, and no remaining payment room stay explicit', () => {
  const chosen = estimate({ ...base, loanAmount: 400000 });
  assert.equal(chosen.paymentLoan, 400000);
  assert.ok(Math.abs(chosen.pi - 400000 / oracleFactor(7.5, 30)) < 0.01);
  const zeroRate = estimate({ ...base, rate: 0 });
  assert.equal(zeroRate.maxLoan, 3400 * 360);
  assert.equal(zeroRate.pi, 3400);
  const crowded = estimate({ ...base, debts: 5000 });
  assert.equal(crowded.maxLoan, 0);
  assert.equal(crowded.piBudget, 0);
  assert.equal(crowded.pi, 0);
});

test('payment and loan functions round-trip, including a zero rate', () => {
  for (const rate of [0, 7.5, 20]) {
    for (const years of [15, 30]) {
      const loan = 400000;
      const payment = math.monthlyPI(loan, rate, years);
      assert.ok(Math.abs(payment - loan / oracleFactor(rate, years)) < 0.000001);
      assert.ok(Math.abs(math.loanFromPayment(payment, rate, years) - loan) < 0.01);
    }
  }
});

test('an absent rate leaves income and the payment budget without quoting a loan or payment', () => {
  const snap = estimate({ ...base, rate: null });
  assert.equal(snap.income, 10000);
  assert.equal(snap.piBudget, 3400);
  assert.equal(snap.maxLoan, null);
  assert.equal(snap.pi, null);
});

test('the loans page keeps its income anchor and adds a calculator link without replacing the guide copy', () => {
  const anchor = loans.indexOf('id="income-calculation"');
  const cta = loans.indexOf('class="bsc-income-cta"', anchor);
  assert.ok(anchor > 0 && cta > anchor);
  assert.match(loans, /Open the bank statement calculator/);
  assert.match(loans, /Lenders look for recurring business revenue/);
  assert.match(loans, /What documents help with a review\?/);
  assert.match(loans, /Start with consecutive statements for the account that receives business income/);
  assert.match(blog, /href="\/bank-statement-loans\.html#income-calculation"/);
});

test('the page states the compliance facts and does not make a rate or approval claim', () => {
  assert.match(page, /The Styer Team, Powered by Go Rascal Inc\./);
  assert.match(page, /NMLS #513013/);
  assert.match(page, /NMLS #2072896/);
  assert.match(page, /185 Wythe Ave, Suite A2, Brooklyn, NY 11249/);
  assert.match(page, /Equal Housing Opportunity/);
  assert.match(page, /Licensed in: TX/);
  assert.match(page, /Loans are arranged through third party lenders\./);
  assert.match(page, /href="\/licensing\.html"/);
  assert.match(page, /Educational planning estimate only/);
  assert.match(page, /name="form-name" type="hidden" value="bank-statement-calculator"/);
  assert.match(page, /name="lead_source" type="hidden" value="Bank Statement Calculator"/);
  assert.match(page, /name="tag" type="hidden" value="bank-statement-calculator"/);
  assert.match(page, /name="intent" type="hidden" value="bank_statement_calculator"/);
  assert.match(page, /href="https:\/\/gorascal\.my1003app\.com\/513013\/register"/);
  assert.match(page, />loan application<span/);
  assert.match(sticky, /#bsc-main/);
  assert.match(sticky, /#bsc-income/);
  assert.doesNotMatch(page, /pre-approved|Kyber|HyperSmart|Mortgage Solutions|styermortgage\.com|Founder|CEO|1,000\+|guarantee/i);
  assert.doesNotMatch(page, /name="phone"|type="tel"/);
});

function matchSelector(element, selector) {
  return selector.split(',').some((part) => {
    const tokens = part.trim().match(/([#.][\w-]+|\[[^\]]+\]|[a-zA-Z][\w-]*)/g) || [];
    return tokens.length > 0 && tokens.every((token) => {
      if (token[0] === '#') return element.id === token.slice(1);
      if (token[0] === '.') return element.classList.contains(token.slice(1));
      if (token[0] === '[') {
        const attr = token.match(/^\[([^\]=~]+)(?:="([^"]*)")?\]$/);
        if (!attr) return false;
        const actual = element.getAttribute(attr[1]);
        return attr[2] == null ? actual != null : actual === attr[2];
      }
      return element.tagName === token.toUpperCase();
    });
  });
}

function createElement(tag) {
  const element = {
    tagName: String(tag || 'div').toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    value: '',
    defaultValue: '',
    textContent: '',
    disabled: false,
    readOnly: false,
    parentNode: null,
    children: [],
    attributes: {},
    style: {},
    listeners: {},
  };
  const classes = new Set();
  const syncClass = () => { element.className = [...classes].join(' '); element.attributes.class = element.className; };
  element.classList = {
    add(...names) { names.forEach((name) => classes.add(name)); syncClass(); },
    remove(...names) { names.forEach((name) => classes.delete(name)); syncClass(); },
    toggle(name, force) {
      const on = force === undefined ? !classes.has(name) : !!force;
      if (on) classes.add(name); else classes.delete(name);
      syncClass();
      return on;
    },
    contains(name) { return classes.has(name); },
  };
  element.setAttribute = (name, value) => {
    element.attributes[name] = String(value);
    if (name === 'id') element.id = String(value);
    if (name === 'class') {
      classes.clear();
      String(value).split(/\s+/).filter(Boolean).forEach((item) => classes.add(item));
      syncClass();
    }
    if (name === 'hidden') element.hidden = true;
  };
  element.getAttribute = (name) => (Object.prototype.hasOwnProperty.call(element.attributes, name) ? element.attributes[name] : null);
  element.removeAttribute = (name) => { delete element.attributes[name]; };
  element.addEventListener = (type, fn) => { (element.listeners[type] ||= []).push(fn); };
  element.dispatchEvent = async (event) => {
    event.target ||= element;
    event.preventDefault ||= () => {};
    for (const fn of element.listeners[event.type] || []) await fn(event);
  };
  element.appendChild = (child) => { child.parentNode = element; element.children.push(child); return child; };
  element.matches = (selector) => matchSelector(element, selector);
  element.closest = (selector) => {
    let node = element;
    while (node) {
      if (node.matches && node.matches(selector)) return node;
      node = node.parentNode;
    }
    return null;
  };
  element.querySelector = (selector) => {
    for (const child of walk(element)) if (child !== element && matchSelector(child, selector)) return child;
    return null;
  };
  element.querySelectorAll = (selector) => walk(element).filter((child) => child !== element && matchSelector(child, selector));
  element.reset = function reset() {
    walk(element).forEach((child) => {
      if (child.tagName === 'INPUT' || child.tagName === 'TEXTAREA') child.value = child.defaultValue;
    });
  };
  return element;
}

function walk(node, list = []) {
  list.push(node);
  node.children.forEach((child) => walk(child, list));
  return list;
}

function parsePage(html) {
  const source = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const root = createElement('document');
  const stack = [root];
  const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9]+)>|<([a-zA-Z0-9]+)([^>]*?)(\/?)>|([^<]+)/g;
  let match;
  while ((match = re.exec(source))) {
    if (match[0].startsWith('<!--')) continue;
    if (match[1]) {
      while (stack.length > 1 && stack.at(-1).tagName !== match[1].toUpperCase()) stack.pop();
      if (stack.length > 1) stack.pop();
      continue;
    }
    if (match[2]) {
      const element = createElement(match[2]);
      const attrRe = /([^\s=\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
      let attr;
      while ((attr = attrRe.exec(match[3] || ''))) {
        const value = attr[2] ?? attr[3] ?? attr[4] ?? '';
        element.setAttribute(attr[1], value);
        if (attr[1] === 'value') {
          element.value = value;
          element.defaultValue = value;
        }
      }
      stack.at(-1).appendChild(element);
      if (!match[4] && !voidTags.has(match[2].toLowerCase())) stack.push(element);
      continue;
    }
    const text = match[5].replace(/\s+/g, ' ').trim();
    if (text && stack.length > 1) stack.at(-1).textContent += (stack.at(-1).textContent ? ' ' : '') + text;
  }
  root.getElementById = (id) => walk(root).find((node) => node.id === id) || null;
  root.querySelector = (selector) => root.querySelectorAll(selector)[0] || null;
  root.querySelectorAll = (selector) => walk(root).filter((node) => node !== root && matchSelector(node, selector));
  return root;
}

function loadCalculator(fetchImpl) {
  const document = parsePage(page);
  const storage = new Map();
  const calls = [];
  const sandbox = {
    console,
    crypto,
    Intl,
    URL,
    URLSearchParams,
    Promise,
    setTimeout,
    clearTimeout,
    AbortController,
    document,
    location: {
      href: 'https://styerteam.com/bank-statement-calculator.html?email=secret@example.com',
      origin: 'https://styerteam.com',
      pathname: '/bank-statement-calculator.html',
      search: '?email=secret@example.com',
    },
    sessionStorage: {
      getItem: (key) => storage.get(key) || null,
      setItem: (key, value) => storage.set(key, value),
    },
    CustomEvent: class CustomEvent {
      constructor(type, init) { this.type = type; this.detail = init && init.detail; }
    },
    dataLayer: [],
    fetch: async (url, options) => {
      calls.push({ url: String(url), options });
      return fetchImpl(url, options);
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  const helperStart = shared.indexOf('function styerInquiryId');
  const helperEnd = shared.indexOf('window.StyerTrackGenerateLead = dispatchLeadSubmitted') + 'window.StyerTrackGenerateLead = dispatchLeadSubmitted'.length;
  const timeoutStart = shared.indexOf('async function fetchWithTimeout');
  const timeoutEnd = shared.indexOf('window.StyerFetchWithTimeout = fetchWithTimeout') + 'window.StyerFetchWithTimeout = fetchWithTimeout'.length;
  const calculatorStart = page.indexOf('START BANK STATEMENT CALCULATOR MODULE — JAVASCRIPT');
  const calculatorEnd = page.indexOf('END BANK STATEMENT CALCULATOR MODULE — JAVASCRIPT');
  const calculator = page.slice(page.indexOf('<script>', calculatorStart) + '<script>'.length, page.lastIndexOf('</script>', calculatorEnd));
  vm.runInNewContext(`${shared.slice(helperStart, helperEnd)};\n${shared.slice(timeoutStart, timeoutEnd)};\n${calculator}`, sandbox, { filename: 'bank-statement-calculator.html' });
  return { document, sandbox, calls };
}

function text(document, id) {
  return document.getElementById(id).textContent;
}

async function type(document, id, value) {
  const el = document.getElementById(id);
  el.value = value;
  await el.dispatchEvent({ type: 'input' });
}

test('the page calculator updates income, edges, account type, and the payment loan', async () => {
  const { document } = loadCalculator(async () => ({ ok: true, json: async () => ({ captured: true }) }));
  assert.equal(text(document, 'bsc-income'), '$10,000');
  assert.match(text(document, 'bsc-formula'), /\$20,000 × \(1 − 50%\) × 100% = \$10,000/);
  assert.match(text(document, 'bsc-summary'), /not a quoted|planning rate you entered|Estimated qualifying income \$10,000/);
  assert.equal(document.getElementById('bsc-rate').value, '');
  assert.equal(text(document, 'bsc-max-loan'), '—');
  assert.equal(text(document, 'bsc-pi'), '—');
  assert.equal(document.getElementById('bsc-use-max').disabled, true);
  await type(document, 'bsc-rate', '7.125');
  assert.equal(text(document, 'bsc-max-loan'), '$504,662');

  await type(document, 'bsc-deposits', '12,500');
  await type(document, 'bsc-ownership', '80');
  assert.equal(text(document, 'bsc-income'), '$5,000');

  await document.getElementById('bsc-account-personal').dispatchEvent({ type: 'click' });
  assert.equal(document.getElementById('bsc-expense').value, '0');
  assert.equal(document.getElementById('bsc-ownership').value, '100');
  assert.equal(document.getElementById('bsc-expense').readOnly, true);
  assert.equal(text(document, 'bsc-income'), '$12,500');

  await document.getElementById('bsc-account-business').dispatchEvent({ type: 'click' });
  assert.equal(document.getElementById('bsc-expense').value, '50');
  assert.equal(document.getElementById('bsc-ownership').value, '80');
  assert.equal(text(document, 'bsc-income'), '$5,000');

  await document.getElementById('bsc-period-24').dispatchEvent({ type: 'click' });
  assert.equal(text(document, 'bsc-period-note'), '24-month average');
  assert.equal(text(document, 'bsc-income'), '$5,000');

  await type(document, 'bsc-deposits', '0');
  assert.equal(text(document, 'bsc-income'), '$0');
  assert.equal(text(document, 'bsc-max-loan'), '$0');

  await type(document, 'bsc-deposits', '');
  assert.equal(text(document, 'bsc-income'), '—');
  await type(document, 'bsc-deposits', '12bad');
  assert.equal(text(document, 'bsc-income'), '—');
  await type(document, 'bsc-deposits', '-10');
  assert.match(text(document, 'bsc-deposits-err'), /cannot be negative/);

  await type(document, 'bsc-deposits', '20000');
  await type(document, 'bsc-ownership', '100');
  await type(document, 'bsc-rate', '0');
  assert.equal(text(document, 'bsc-max-loan'), '$1,224,000');
  await type(document, 'bsc-rate', '21');
  assert.match(text(document, 'bsc-rate-err'), /0 to 20%/);
  assert.equal(text(document, 'bsc-income'), '$10,000');
  assert.equal(text(document, 'bsc-max-loan'), '—');

  await type(document, 'bsc-rate', '7.125');
  assert.equal(text(document, 'bsc-pi-label'), 'Principal and interest at 7.125%');
  assert.doesNotMatch(text(document, 'bsc-summary'), /7\.1%/);
  await type(document, 'bsc-rate', '7.5');
  await type(document, 'bsc-loan', '400,000');
  assert.match(text(document, 'bsc-summary'), /loan amount you entered/);
  assert.equal(text(document, 'bsc-payment-loan'), '$400,000');
  const payment = 400000 / oracleFactor(7.5, 30);
  assert.equal(text(document, 'bsc-pi'), `$${Math.round(payment).toLocaleString('en-US')}`);

  await type(document, 'bsc-loan', '');
  await document.getElementById('bsc-use-max').dispatchEvent({ type: 'click' });
  assert.match(document.getElementById('bsc-loan').value, /^\d+$/);
  assert.match(text(document, 'bsc-summary'), /loan amount you entered/);
});

function jsonResponse(body, ok = true) {
  return { ok, status: ok ? 200 : 502, json: async () => body };
}

async function submit(document, values) {
  const form = document.getElementById('bsc-lead-form');
  if (values.name != null) document.getElementById('bsc-lead-name').value = values.name;
  if (values.email != null) document.getElementById('bsc-lead-email').value = values.email;
  if (values.notes != null) document.getElementById('bsc-lead-notes').value = values.notes;
  if (values.honeypot != null) form.querySelector('[name="bot-field"]').value = values.honeypot;
  if (values.utm != null) form.querySelector('[name="utm_source"]').value = values.utm;
  await form.dispatchEvent({ type: 'submit', preventDefault() {} });
  return form;
}

test('a confirmed submission serializes the scenario and does not copy the page query', async () => {
  const { document, sandbox, calls } = loadCalculator(async () => jsonResponse({ captured: true, inquiry_id: 'stored-inquiry-123' }));
  await type(document, 'bsc-rate', '7.5');
  await submit(document, { name: 'Ada Borrower', email: 'ada@example.com', notes: 'Personal account deposits', utm: 'newsletter' });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, '/.netlify/functions/lead-intake');
  const payload = JSON.parse(calls[1].options.body);
  assert.equal(payload['form-name'], 'bank-statement-calculator');
  assert.equal(payload.lead_source, 'Bank Statement Calculator');
  assert.equal(payload.tag, 'bank-statement-calculator');
  assert.equal(payload.intent, 'bank_statement_calculator');
  assert.equal(payload.name, 'Ada Borrower');
  assert.equal(payload.email, 'ada@example.com');
  assert.equal(payload.page_url, 'https://styerteam.com/bank-statement-calculator.html');
  assert.equal(payload.utm_source, 'newsletter');
  assert.equal(payload.phone, undefined);
  assert.match(payload.situation, /Educational planning estimate only/);
  assert.match(payload.situation, /Average monthly eligible deposits: \$20,000/);
  assert.match(payload.situation, /Expense ratio: 50%/);
  assert.match(payload.situation, /Ownership: 100%/);
  assert.match(payload.situation, /Qualifying monthly income: \$10,000/);
  assert.match(payload.situation, /deposits × \(1 − expense ratio\) × ownership %/);
  assert.match(payload.situation, /Planning interest rate \(entered by the visitor, not a quote\): 7\.5%/);
  assert.match(payload.situation, /Visitor notes: Personal account deposits/);
  assert.doesNotMatch(payload.situation, /secret@example.com/);
  assert.equal(JSON.stringify(payload).includes('secret@'), false);
  const leadEvents = sandbox.dataLayer.filter((entry) => entry.event === 'generate_lead');
  assert.equal(leadEvents.length, 1);
  assert.equal(leadEvents[0].lead_type, 'bank_statement_calculator');
  assert.equal(leadEvents[0].form_name, 'bank-statement-calculator');
  assert.equal(leadEvents[0].page_path, '/bank-statement-calculator.html');
  assert.equal(JSON.stringify(leadEvents[0]).includes('ada@'), false);
  assert.equal(document.getElementById('bsc-lead-status').textContent, 'Thanks — Adam will follow up shortly.');
});

test('an eighth-point planning rate stays exact in the labels and the lead handoff', async () => {
  const { document, calls } = loadCalculator(async () => jsonResponse({ captured: true }));
  await type(document, 'bsc-rate', '7.125');
  assert.equal(text(document, 'bsc-pi-label'), 'Principal and interest at 7.125%');
  await submit(document, { name: 'Ada Borrower', email: 'ada@example.com' });
  const payload = JSON.parse(calls[1].options.body);
  assert.match(payload.situation, /Planning interest rate \(entered by the visitor, not a quote\): 7\.125%/);
  assert.doesNotMatch(payload.situation, /7\.1%/);
});

test('income-only review sends real income without supplying a rate, loan, or payment', async () => {
  const { document, calls } = loadCalculator(async () => jsonResponse({ captured: true }));
  await submit(document, { name: 'Ada Borrower', email: 'ada@example.com' });
  const payload = JSON.parse(calls[1].options.body);
  assert.match(payload.situation, /Qualifying monthly income: \$10,000/);
  assert.match(payload.situation, /Maximum loan estimate was not available/);
  assert.match(payload.situation, /Payment estimate was not available/);
  assert.doesNotMatch(payload.situation, /Planning interest rate|7\.5%|Rough monthly principal/);
});

test('cleared assumptions, unreasonable amounts, and rates outside the displayed precision are rejected', async () => {
  const { document } = loadCalculator(async () => jsonResponse({ captured: true }));
  await type(document, 'bsc-expense', '');
  await type(document, 'bsc-ownership', '');
  await document.getElementById('bsc-account-personal').dispatchEvent({ type: 'click' });
  await document.getElementById('bsc-account-business').dispatchEvent({ type: 'click' });
  assert.equal(document.getElementById('bsc-expense').value, '');
  assert.equal(document.getElementById('bsc-ownership').value, '');

  await type(document, 'bsc-expense', '50');
  await type(document, 'bsc-ownership', '100');
  await type(document, 'bsc-rate', '7.123');
  assert.equal(text(document, 'bsc-pi-label'), 'Principal and interest at 7.123%');
  await type(document, 'bsc-rate', '7.1234');
  assert.match(text(document, 'bsc-rate-err'), /3 decimal places/);
  assert.equal(text(document, 'bsc-pi'), '—');

  await type(document, 'bsc-rate', '0');
  await type(document, 'bsc-deposits', '1e308');
  assert.equal(document.getElementById('bsc-deposits').getAttribute('aria-invalid'), 'true');
  assert.equal(text(document, 'bsc-max-loan'), '—');
  await type(document, 'bsc-deposits', '10,000,001');
  assert.match(text(document, 'bsc-deposits-err'), /\$10,000,000/);
  assert.equal(text(document, 'bsc-income'), '—');
});

test('an unconfirmed receipt or a honeypot does not emit generate_lead', async () => {
  const failed = loadCalculator(async () => jsonResponse({ captured: false }, false));
  await submit(failed.document, { name: 'Ada Borrower', email: 'ada@example.com' });
  assert.equal(failed.sandbox.dataLayer.filter((entry) => entry.event === 'generate_lead').length, 0);
  assert.match(failed.document.getElementById('bsc-lead-status').textContent, /Something went wrong/);

  const honeypot = loadCalculator(async () => jsonResponse({ captured: true }));
  await submit(honeypot.document, { name: 'Ada Borrower', email: 'ada@example.com', honeypot: 'robot' });
  assert.equal(honeypot.calls.length, 0);
  assert.equal(honeypot.sandbox.dataLayer.length, 0);
});
