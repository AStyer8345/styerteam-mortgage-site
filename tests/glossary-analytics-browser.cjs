// Run after CONTEXT=deploy-preview VERCEL_ENV=preview npm run build.
// Keep Chrome offline. The Vercel SDK queues calls while the collector is absent.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const root = path.resolve('.site-dist');
const origin = 'https://styerteam.com';
const glossary = origin + '/mortgage-glossary.html';

async function check(browser, width) {
  const context = await browser.newContext({
    offline: true, serviceWorkers: 'block', viewport: { width, height: 900 },
  });
  try {
    await context.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      const file = path.resolve(root, '.' + url.pathname);
      if (request.method() !== 'GET' || url.origin !== origin || !file.startsWith(root + path.sep) ||
          !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(glossary + '?utm_source=newsletter#va');
    assert.equal(await page.locator(':target').textContent(), 'VA Loan');
    assert.deepEqual(errors, []);
    assert.equal(await page.locator('script[data-sdkn="@vercel/analytics"]').count(), 1);

    const result = await page.evaluate(() => {
      const beforeSend = window.vaq.find(([kind]) => kind === 'beforeSend')[1];
      window.dataLayer.push({ event: 'gtm.load' });
      document.addEventListener('click', event => event.preventDefault(), true);
      for (const selector of ['a[href^="tel:"]', 'a[href^="mailto:"]', 'a[href^="https://calendly.com/"]', 'a.nav-apply']) {
        document.querySelector(selector).click();
      }
      return {
        pageview: beforeSend({ type: 'pageview', url: location.href }).url,
        vercel: window.vaq.filter(([kind]) => kind === 'event').map(([, payload]) => payload.name),
        google: window.dataLayer.filter(e => e[0] === 'event').map(e => [e[1], e[2].send_to, e[2].page_location]),
        legacy: window.dataLayer.filter(e => e.event).map(e => e.event),
      };
    });
    const events = ['click_to_call', 'click_to_email', 'booking_click', 'application_click'];
    assert.equal(result.pageview, glossary);
    assert.deepEqual(result.vercel, events);
    assert.deepEqual(result.google, events.map(name => [name, 'G-DDY0H0319S', glossary]));
    for (const name of ['call_click', 'email_click', 'book_call_click', 'apply_click']) {
      assert.equal(result.legacy.filter(event => event === name).length, 1, name);
    }
    assert.deepEqual(errors, []);
    // An earlier loader may already own window.va when this script starts.
    await page.addInitScript(() => {
      window.vaq = [];
      window.originalTracker = window.va = (...args) => window.vaq.push(args);
    });
    await page.reload();
    assert.ok(await page.evaluate(() => window.va === window.originalTracker && window.vaq[0][0] === 'beforeSend'));
    assert.deepEqual(errors, []);
    console.log('PASS', width, 'VA anchor, analytics startup, clean URL, single events and existing tracker');
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const width of [390, 1440]) await check(browser, width);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
