const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('mortgage-resources-for-cpas-texas.html', 'utf8');
const guide = html.slice(html.indexOf('<section id="cpa-library"'), html.indexOf('id="guide-section-2"'));

test('CPA desk guide topics and examples have working targets', () => {
  const topics = guide.match(/<section id="cpa-/g);
  assert.equal(topics.length, 10); // Guide plus nine topics
  assert.equal(guide.match(/id="cpa-example-/g).length, 10);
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
  assert.match(article.headline, /CPA Mortgage Letters.*Self-Employed.*Texas/);
  assert.equal(article.url, 'https://styerteam.com/mortgage-resources-for-cpas-texas.html');
  assert.ok(html.includes('href="' + article.url + '" rel="canonical"'));
  assert.ok(html.includes('content="' + article.description + '" name="description"'));
  assert.doesNotMatch(html, /noindex/i);
  assert.ok(fs.readFileSync('sitemap.xml', 'utf8').includes('<loc>' + article.url + '</loc>'));
  assert.ok(fs.readFileSync('bank-statement-loans.html', 'utf8').includes('href="/mortgage-resources-for-cpas-texas.html#expense-letter"'));
});

test('CPA FAQ text and structured answers agree', () => {
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const faq = data['@graph'].find(entry => entry['@type'] === 'FAQPage');
  const decode = value => value.replaceAll('&amp;', '&');
  const visible = Array.from(html.matchAll(/class="accordion-button"><span>(.*?)<\/span>.*?class="accordion-body"><p>(.*?)<\/p>/g),
    ([, q, a]) => [decode(q), decode(a)]);
  assert.equal(visible.length, 9);
  assert.deepEqual(visible, faq.mainEntity.map(q => [q.name, q.acceptedAnswer.text]));
});

test('worksheets are separate from the referral form and contain no submission fields', () => {
  assert.equal(guide.match(/class="cpa-calc"/g).length, 2);
  assert.doesNotMatch(guide, /<form|<input[^>]+name=|type="submit"/);
  assert.match(html, /name="cpa-client-scenario"/);
  assert.match(html, /Do not paste tax returns/);
});

test('CPA guidance explains the rules without narrating personal decisions', () => {
  const page = html.split('<main id="main">')[1].split('</main>')[0];
  const copy = page.replace(/<form[\s\S]*?<\/form>|<div class="cpa-sample">[\s\S]*?<\/div>|<[^>]*>/g, ' ');
  assert.doesNotMatch(copy, /\b(?:I|me|my)\b/i);
  assert.match(copy, /Fannie Mae requires depreciation deducted on Schedule C/);
});

test('CPA letter bodies use short factual statements without worksheets or refusal language', () => {
  const letters = guide.slice(guide.indexOf('id="cpa-letters"'), guide.indexOf('id="cpa-deductions"'));
  const samples = [...letters.matchAll(/<div class="cpa-sample">\s*<h4>.*?<\/h4>\s*<p>(.*?)<\/p>/g)];
  assert.equal(samples.length, 10);
  for (const [, body] of samples) assert.ok(body.split(/\s+/).length <= 35, body);
  assert.match(letters, /expenses did not exceed 50% of gross revenue/);
  assert.match(letters, /expenses were 25% of gross revenue/);
  assert.match(letters, /\[Business Name\] was established on \[date\]\./);
  assert.doesNotMatch(letters, /solvency|earliest business activity|decline|dividing|our engagement/i);
});
