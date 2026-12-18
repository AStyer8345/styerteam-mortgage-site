// Today's lead source must come from today's visit. An older visit's campaign tag, or an
// internal check label, must never be reported as how the visitor arrived.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const script = fs.readFileSync('assets/utm.js', 'utf8');
const store = data => ({ getItem: key => (key in data ? data[key] : null), setItem: (key, value) => { data[key] = String(value); } });
const daysAgo = n => new Date(Date.now() - n * 864e5).toISOString();

function visit(search, { local = {}, session = {} } = {}) {
  const names = ['utm_source', 'utm_campaign', 'source', 'first_touch_source', 'first_touch_utm_source'];
  const inputs = Object.fromEntries(names.map(name => [name, { value: '' }]));
  const window = {
    location: { href: 'https://styerteam.com/products.html' + search, search, origin: 'https://styerteam.com', pathname: '/products.html' },
    localStorage: store(local), sessionStorage: store(session),
  };
  const document = {
    referrer: '', readyState: 'complete', dispatchEvent() {},
    querySelectorAll: selector => { const name = selector.match(/name="([^"]+)"/)?.[1]; return inputs[name] ? [inputs[name]] : []; },
  };
  vm.runInNewContext(script, { window, document, URL, URLSearchParams, Date, JSON, CustomEvent: function () {} });
  return Object.fromEntries(Object.entries(inputs).map(([name, input]) => [name, input.value]));
}

test('an old campaign is kept as first touch but is not today\'s source', () => {
  const local = { 'styer:first-touch:v1': JSON.stringify({ first_touch_at: daysAgo(40), first_touch_source: 'newsletter', first_touch_utm_source: 'newsletter', first_touch_utm_campaign: 'october' }) };
  const fields = visit('', { local });
  assert.equal(fields.utm_source, '');
  assert.equal(fields.utm_campaign, '');
  assert.equal(fields.source, 'direct');
  assert.equal(fields.first_touch_source, 'newsletter');
});

test('campaign tags carry across pages within one visit', () => {
  const session = {};
  visit('?utm_source=google&utm_campaign=dscr', { session });
  const next = visit('', { session });
  assert.equal(next.utm_source, 'google');
  assert.equal(next.utm_campaign, 'dscr');
  assert.equal(next.source, 'google');
});

test('internal check labels are never stored or submitted', () => {
  const stale = { 'styer:first-touch:v1': JSON.stringify({ first_touch_at: daysAgo(40), first_touch_source: 'migration-test', first_touch_utm_source: 'migration-test' }) };
  for (const fields of [visit('', { local: stale }), visit('?utm_source=migration-test')]) {
    assert.ok(!Object.values(fields).includes('migration-test'), JSON.stringify(fields));
    assert.equal(fields.source, 'direct');
  }
});
