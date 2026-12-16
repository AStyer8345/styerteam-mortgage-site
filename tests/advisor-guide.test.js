const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('mortgage-strategies-financial-advisors-texas.html', 'utf8');
const guide = html.slice(html.indexOf('<section id="advisor-library"'), html.indexOf('id="guide-section-2"'));

test('Advisor desk guide topics and examples have working targets', () => {
  const topics = guide.match(/<section id="/g);
  assert.equal(topics.length, 11); // Guide plus ten topics
  assert.equal(guide.match(/id="advisor-case-/g).length, 10);
  for (const [, id] of guide.matchAll(/href="#([^"]+)"/g)) {
    assert.equal(html.split('id="' + id + '"').length, 2, id);
  }
  for (const [, link] of guide.matchAll(/href="\/([^"]+\.html)"/g)) {
    assert.ok(fs.existsSync(link), link);
  }
});

test('search listing, article and visible headline describe the same guide', () => {
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const article = data['@graph'].find(entry => entry['@type'] === 'Article');
  assert.equal(html.match(/<h1>/g).length, 1);
  assert.equal(html.match(/<h1>(.*?)<\/h1>/)[1], article.headline);
  assert.match(article.headline, /Mortgage Planning.*Financial Advisors.*Texas/);
  assert.equal(article.url, 'https://styerteam.com/mortgage-strategies-financial-advisors-texas.html');
  assert.ok(html.includes('href="' + article.url + '" rel="canonical"'));
  assert.ok(html.includes('content="' + article.description + '" name="description"'));
  assert.doesNotMatch(html, /noindex/i);
  assert.ok(fs.readFileSync('sitemap.xml', 'utf8').includes('<loc>' + article.url + '</loc>'));
  assert.ok(fs.readFileSync('asset-depletion-mortgage-texas.html', 'utf8').includes('href="/mortgage-strategies-financial-advisors-texas.html#ira-distributions"'));
});

test('Advisor FAQ text and structured answers agree', () => {
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const faq = data['@graph'].find(entry => entry['@type'] === 'FAQPage');
  const decode = value => value.replaceAll('&amp;', '&');
  const visible = Array.from(html.matchAll(/class="accordion-button"><span>(.*?)<\/span>.*?class="accordion-body"><p>(.*?)<\/p>/g),
    ([, q, a]) => [decode(q), decode(a)]);
  assert.equal(visible.length, 10);
  assert.deepEqual(visible, faq.mainEntity.map(q => [q.name, q.acceptedAnswer.text]));
});

test('worksheets are separate from the referral form and contain no submission fields', () => {
  assert.equal(guide.match(/class="cpa-calc"/g).length, 2);
  assert.doesNotMatch(guide, /<form|<input[^>]+name=|type="submit"/);
  assert.match(html, /name="advisor-client-scenario"/);
  assert.match(html, /Social Security/);
});

test('advisor guide keeps financial decisions distinct from underwriting', () => {
  assert.match(guide, /fixed payment has no minimum receipt history/);
  assert.match(guide, /Variable payments require at least 12 months/);
  assert.equal(guide.match(/class="cpa-sample"/g).length, 5);
  assert.doesNotMatch(html, /I can count|I can qualify you/i);
  assert.match(guide, /data-print="advisor-checklist"/);
});
