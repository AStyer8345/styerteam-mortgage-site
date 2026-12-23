// Offline only. Intercept every request before navigation, including both lead routes.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'https://styerteam.com';
const root = process.cwd();
const note = 'Looking in Texas this spring.';
const primary = '/.netlify/functions/lead-intake';

async function check(browser, width, mode) {
  const context = await browser.newContext({
    viewport: { width, height: 900 }, reducedMotion: 'reduce',
    javaScriptEnabled: mode !== 'nojs', serviceWorkers: 'block'
  });
  const calls = [], errors = [];
  try {
    await context.route('**/*', route => {
      const req = route.request(), url = new URL(req.url());
      if (url.origin !== origin) return route.abort();
      if (req.method() === 'POST') {
        calls.push({ path: url.pathname, body: req.postData() });
        if (mode === 'nojs') return route.fulfill({ contentType: 'text/html', body: '<h1>Mock receipt</h1>' });
        const ok = mode === 'both' || (mode === 'primary' && url.pathname === primary) ||
          (mode === 'backup' && url.pathname === '/');
        return route.fulfill({ status: ok ? 200 : 502, json: { captured: ok } });
      }
      const local = path.resolve(root, url.pathname.slice(1) || 'index.html');
      if (!local.startsWith(root + path.sep) || !fs.existsSync(local) || !fs.statSync(local).isFile()) return route.abort();
      return route.fulfill({ path: local });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push(e.message));
    // Exercise both a campaign and the internal tag intentionally stripped by assets/utm.js.
    const source = mode === 'backup' ? 'local-check' : 'newsletter';
    await page.goto(origin + '/?utm_source=' + source);
    const form = page.locator('#form-homepage-contact');
    const message = form.locator('#message');
    const submit = form.locator('button[type=submit]');
    const checkbox = form.locator('input[type=checkbox][name=tcpa_consent]');
    const askAboutIncome = async () => {
      await page.locator('#faq .accordion-button').filter({ hasText: "How do I get pre-approved if I'm self-employed" }).click();
      await page.locator('[data-source="homepage_income"]').click();
    };
    const fit = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Horizontal overflow');
    await fit();
    assert.ok(await page.locator('h1').isVisible());
    assert.ok(await page.locator('.tx-talk').isVisible());
    assert.equal(await message.inputValue(), '');
    assert.equal(await checkbox.isChecked(), false);
    if (mode !== 'nojs') {
      if (mode === 'both') {
        const cards = page.locator('#who-i-help a.tx-guide');
        assert.equal(await cards.count(), 6);
        for (const card of await cards.all()) {
          await card.scrollIntoViewIfNeeded();
          assert.ok(await card.evaluate(link => ['img', 'h3', '.tx-guide-link'].every(selector => {
            const rect = link.querySelector(selector).getBoundingClientRect();
            return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.closest('a') === link;
          })), 'The image, heading and action must all open the same guide');
        }
        await page.locator('.tx-bio summary').click();
        assert.ok(await page.locator('.tx-bio p').last().isVisible());
        assert.equal(await page.locator('#about-adam .m-more-btn:visible').count(), 0);
        await fit();
        await page.locator('.tx-bio summary').click();
        await page.locator('[data-source="homepage_preapproval"]').click();
        await message.fill(note);
        await askAboutIncome();
        assert.equal(await form.locator('[name=source]').inputValue(), 'homepage_income');
        assert.equal(await message.inputValue(), note);
        assert.equal(await message.evaluate(e => e.required), false);
        await message.fill('');
      }
      if (mode !== 'backup') await page.locator('[data-source="homepage_preapproval"]').click();
      else if (width <= 768) {
        await page.locator('#how-it-works').evaluate(el => el.scrollIntoView());
        await page.locator('#sticky-mobile-bar [data-source="homepage_sticky_mobile"]').click();
        await page.locator('#sticky-mobile-bar').waitFor({state: 'hidden'});
      } else await askAboutIncome();
      await page.waitForFunction(() => document.querySelector('#form-homepage-contact').noValidate);
      assert.equal(await message.inputValue(), '');
      assert.equal(await message.evaluate(e => e.required), mode !== 'backup');
    }
    await form.locator('[name=first_name]').fill('Local');
    await form.locator('[name=last_name]').fill('Test');
    await form.locator('[name=email]').fill('local@example.invalid');
    await message.fill(note);
    if (mode === 'both') {
      await submit.click();
      assert.equal(await checkbox.evaluate(el => el.checkValidity()), false);
      assert.deepEqual(await form.evaluate(el => new FormData(el).getAll('tcpa_consent')), ['false']);
      assert.equal(calls.length, 0);
    }
    await checkbox.check();
    if (mode === 'both') {
      for (const blank of ['', '   ']) {
        await message.fill(blank);
        await submit.click();
        assert.equal(await message.evaluate(el => el.checkValidity()), false);
        assert.equal(calls.length, 0);
      }
      await message.fill(note);
    }
    await submit.click();
    if (mode === 'nojs') {
      await page.waitForURL('**/contact-thank-you.html');
      assert.equal(calls[0].path, '/contact-thank-you.html');
      assert.equal(new URLSearchParams(calls[0].body).get('message'), note);
    } else {
      const status = page.locator('.journey-status');
      await page.waitForFunction(() => {
        const s = document.querySelector('.journey-status');
        return !s.hidden && /has been (received|saved)|could not confirm/.test(s.innerText);
      });
      await page.waitForLoadState('networkidle');
      assert.equal(calls.length, 2);
      const a = JSON.parse(calls.find(c => c.path === primary).body);
      const b = new URLSearchParams(calls.find(c => c.path === '/').body);
      assert.ok(a.inquiry_id && a.inquiry_id === b.get('inquiry_id'));
      assert.equal(a.utm_source, source === 'local-check' ? '' : source);
      assert.equal(a.source, mode === 'backup' ? (width <= 768 ? 'homepage_sticky_mobile' : 'homepage_income') : 'homepage_preapproval');
      assert.equal(a.intent, mode === 'backup' ? 'general' : 'purchase');
      assert.ok(a.situation.includes(note));
      assert.equal(b.get('situation'), a.situation);
      assert.equal(a.tcpa_consent, true);
      assert.equal(a.sms_opt_in, false);
      assert.deepEqual(b.getAll('tcpa_consent'), ['on']);
      if (mode === 'failure') {
        assert.match(await status.innerText(), /could not confirm/);
        assert.equal(await message.inputValue(), note);
        assert.equal(await form.locator('[name=first_name]').inputValue(), 'Local');
        await submit.click();
        await page.waitForLoadState('networkidle');
        assert.equal(calls.length, 4);
        assert.equal(JSON.parse(calls.filter(c => c.path === primary)[1].body).inquiry_id, a.inquiry_id);
      } else {
        assert.match(await status.innerText(), mode === 'backup' ? /has been saved/ : mode === 'primary' ? /has been received/ : /has been (saved|received)/);
        assert.equal(await page.locator('.journey-application').count(), 0);
        assert.ok(await page.locator('.journey-confirmed h2').evaluate(h => h.scrollWidth <= h.clientWidth));
        await fit();
        await page.reload();
        await page.waitForFunction(() => !document.querySelector('.journey-status').hidden, null, {timeout: 12000});
        assert.equal(calls.length, 2);
      }
    }
    await fit();
    assert.deepEqual(errors, []);
    console.log('PASS', width, mode);
  } catch (e) {
    throw new Error(width + 'px ' + mode + ' — ' + e.message, { cause: e });
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  try {
    for (const width of [320, 390, 540, 768, 1440]) {
      for (const mode of ['both','primary','backup','failure','nojs']) await check(browser, width, mode);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
