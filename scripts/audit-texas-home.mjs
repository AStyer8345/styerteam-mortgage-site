// Fast source checks for the shared homepage flow. Browser interactions run separately.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(file, 'utf8');
const html = read('index.html').replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
const tags = (name, source = html) => source.match(new RegExp('<' + name + '\\b[^>]*>', 'gi')) || [];
const attr = (tag, key) => tag.match(new RegExp('\\s' + key + '\\s*=\\s*["\\x27]([^"\\x27]*)["\\x27]', 'i'))?.[1];
const flag = (tag, key) => new RegExp('\\s' + key + '(?:\\s|=|/?>)', 'i').test(tag);
const only = (items, label) => {
  assert.equal(items.length, 1, 'Expected exactly one ' + label + ', found ' + items.length);
  return items[0];
};

only(tags('h1'), 'homepage H1');
const canonical = only(tags('link').filter(t => attr(t,'rel') === 'canonical'), 'canonical');
assert.equal(attr(canonical,'href'), 'https://styerteam.com/');
assert.ok(tags('meta').some(t => attr(t,'name') === 'viewport' && /width=device-width/.test(attr(t,'content'))), 'Missing mobile viewport');
const links = tags('a');
assert.ok(tags('script',read('index.html')).some(t => attr(t,'src')?.split('?')[0] === '/assets/texas-home.js'), 'Homepage script missing');
const faqTitle = html.match(/<section\b[^>]*\bid=["']faq["'][^>]*>[\s\S]*?<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1];
assert.ok(faqTitle && !/\b(Austin|Dallas|Houston|San Antonio|Fort Worth)\b/i.test(faqTitle), 'Keep the homepage FAQ heading statewide');
for (const path of ['self-employed-mortgage-austin.html','dallas-fort-worth-mortgages.html','houston-mortgages.html','san-antonio-mortgages.html']) {
  assert.ok(links.some(t => attr(t,'href') === '/' + path), 'Missing regional link to ' + path);
  assert.ok(read(path).length, 'Empty regional page ' + path);
}
const cards = html.match(/<section\b[^>]*id="who-i-help"[^>]*>([\s\S]*?)<\/section>/i)?.[1];
assert.ok(cards, 'Missing borrower cards');
const routes = [
  '/self-employed-mortgage-austin.html', '/investor-loans.html', '/resources/first-time-buyer-guide/',
  '/loans/va.html', '/buy-before-you-sell-austin.html', '/asset-depletion-mortgage-texas.html'
];
const cardLinks = tags('a', cards).filter(t => attr(t, 'class') === 'tx-guide');
assert.deepEqual(tags('a', cards).map(t => attr(t, 'href')), [...routes, '/products.html'], 'Six cards followed by the comparison link');
assert.deepEqual(cardLinks.map(t => attr(t, 'href')), routes, 'One destination per borrower card');
assert.ok(!/id="(?:programs|why-adam-title)"/.test(html), 'Keep the homepage comparison and repeated steps out');
for (const route of routes) assert.ok(read(route.slice(1) + (route.endsWith('/') ? 'index.html' : '')).length, route);

const forms = [...html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi)].map(m => m[0]);
const form = only(forms.filter(s => tags('textarea',s).some(t => attr(t,'name') === 'message') ||
  attr(tags('form',s)[0],'name') === 'contact'), 'homepage inquiry form');
const start = tags('form',form)[0];
assert.equal(attr(start,'name'),'contact');
assert.equal(attr(start,'id'),'form-homepage-contact');
assert.equal(attr(start,'method')?.toUpperCase(),'POST');
assert.equal(attr(start,'action'),'/contact-thank-you.html');
only(html.match(/\sid=["']contact-form["']/gi) || [], 'contact anchor');
for (const source of ['homepage_preapproval','homepage_sticky_mobile','homepage_income']) {
  const actions = links.filter(t => attr(t,'data-source') === source);
  assert.ok(actions.length && actions.every(t => attr(t,'href') === '#contact-form'), 'Route to the shared form: ' + source);
  if (source === 'homepage_preapproval') assert.ok(actions.every(t => attr(t,'data-start') === 'letter'), 'Pre-approval must select the letter flow');
}
const field = name => only(tags('input',form).filter(t => attr(t,'name') === name), name);
for (const key of ['first_name','last_name','email']) assert.ok(flag(field(key),'required'), 'Missing required ' + key);
for (const key of ['inquiry_id','source','cta_label','loan_goal','utm_source']) field(key);
const consent = only(tags('input',form).filter(t => attr(t,'name') === 'tcpa_consent' && attr(t,'type') === 'checkbox'), 'consent checkbox');
assert.ok(flag(consent,'required') && !flag(consent,'checked'), 'Require an explicit consent choice');
const note = only(tags('textarea',form).filter(t => attr(t,'name') === 'message'), 'message field');
assert.ok(!flag(note,'required') && form.split(note)[1].split('</textarea>')[0].trim() === '', 'General notes must start empty and optional');

// Exercise the actual homepage handlers without a network or browser dependency.
// The separate browser suite checks layout, native validation, the full DOM and POSTs.
const handlers = {};
const register = (type, fn) => { handlers[type] = fn; };
const message = { value: '', placeholder: '', setAttribute() {}, setCustomValidity() {}, hasAttribute: () => false };
const checkbox = { checked: false };
const inquiry = {
  elements: { message, source: {}, loan_goal: { dispatchEvent() {} }, cta_label: {} },
  addEventListener: register,
  querySelector: selector => selector.includes('checkbox') ? checkbox : {textContent: ''}
};
const document = {
  getElementById: id => id === 'form-homepage-contact' ? inquiry : { textContent: '', addEventListener() {} },
  querySelector: () => ({ textContent: '' }), addEventListener: register
};
runInNewContext(read('assets/texas-home.js'), {
  document, location: {hostname: 'styerteam.com', pathname: '/'}, Event
}, {timeout: 2000});
function choose(source) {
  const link = links.find(t => attr(t,'data-source') === source);
  const action = { dataset: {source, start: attr(link,'data-start')}, textContent: 'Local check', hasAttribute: () => false };
  handlers.click({ target: { closest: () => action } });
  assert.equal(inquiry.elements.source.value, source);
}
choose('homepage_preapproval');
assert.equal(message.required, true, 'Pre-approval must require context');
assert.equal(message.value, '', 'Never prefill the pre-approval note');
assert.equal(inquiry.elements.loan_goal.value, 'Purchase');
message.value = 'My own draft';
for (const source of ['homepage_income', 'homepage_sticky_mobile']) {
  choose(source);
  assert.equal(message.required, false);
  assert.equal(message.value, 'My own draft');
}
for (const checked of [false, true]) {
  checkbox.checked = checked;
  const formData = new URLSearchParams();
  formData.append('tcpa_consent','false');
  if (checked) formData.append('tcpa_consent','on');
  handlers.formdata({formData});
  assert.deepEqual(formData.getAll('tcpa_consent'), [checked ? 'on' : 'false']);
}
console.log('Homepage audit passed: local links, metadata, shared form, note behavior and consent.');
