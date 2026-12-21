const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('short mortgage URLs resolve directly to canonical pages with attribution intact', async () => {
  const { matchRequest } = await import('../scripts/vercel-config.mjs');
  const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const aliases = {
    '/self-employed-mortgages': '/self-employed-mortgage-austin.html',
    '/dscr-loans': '/dscr-loans-texas.html',
    '/mortgage-payment-calculator': '/calculator-payment.html',
  };
  const query = '?utm_source=chatgpt.com&utm_campaign=loan%20review&gclid=example';
  for (const [source, target] of Object.entries(aliases)) {
    assert.ok(fs.existsSync(target.slice(1)), target);
    assert.equal(matchRequest(config, { path: target }), null, target);
    for (const host of ['styerteam.com', 'www.styerteam.com', 'styermortgage.com', 'www.styermortgage.com']) {
      for (const suffix of ['', query]) {
        assert.deepEqual(matchRequest(config, { host, path: source + suffix }), {
          kind: 'redirect', status: 301, destination: 'https://styerteam.com' + target + suffix,
        }, host + source + suffix);
      }
    }
  }
});

test('committed vercel.json matches the Netlify redirect and header sources', async () => {
  const { buildConfig, publicConfig, matchRequest } = await import('../scripts/vercel-config.mjs');
  const { published, blocked } = publicConfig(buildConfig());
  assert.deepEqual(JSON.parse(fs.readFileSync('vercel.json', 'utf8')), published);
  assert.deepEqual(JSON.parse(fs.readFileSync('api/lib/blocked-paths.json', 'utf8')), blocked);
  assert.deepEqual(blocked, ['/loanos.html', '/loanos', '/loanos-waitlist.html', '/loanos-waitlist', '/forms.html', '/forms']);

  const host = matchRequest(published, { host: 'adamstyer.com', path: '/loans/conventional' });
  assert.equal(host.status, 301);
  assert.equal(host.destination, 'https://styerteam.com/loans/conventional.html');

  const www = matchRequest(published, { host: 'www.styerteam.com', path: '/contact.html?goal=Purchase' });
  assert.equal(www.status, 301);
  assert.equal(www.destination, 'https://styerteam.com/contact.html?goal=Purchase');

  const extensionless = matchRequest(published, { host: 'styerteam.com', path: '/loans/conventional' });
  assert.equal(extensionless.status, 301);
  assert.equal(extensionless.destination, 'https://styerteam.com/loans/conventional.html');

  const calculator = matchRequest(published, { host: 'styerteam.com', path: '/asset-depletion-calculator' });
  assert.equal(calculator.status, 301);
  assert.equal(calculator.destination, 'https://styerteam.com/asset-depletion-calculator.html');

  const forced = matchRequest(published, { host: 'styerteam.com', path: '/bank-statement-loans-austin-tx.html' });
  assert.equal(forced.destination, 'https://styerteam.com/bank-statement-loans.html');

  const splat = matchRequest(published, { host: 'styermortgage.com', path: '/wp-content/uploads/a.jpg' });
  assert.equal(splat.destination, 'https://styerteam.com/wp-content/uploads/a.jpg');

  const wordpress = matchRequest(published, { host: 'styerteam.com', path: '/wp-content/uploads/a.jpg' });
  assert.equal(wordpress, null);

  const query = matchRequest(published, { host: 'styerteam.com', path: '/get-preapproved.html' });
  assert.equal(query.destination, 'https://styerteam.com/contact.html?goal=Purchase');

  const rewrite = matchRequest({ ...published, blocked }, { host: 'styerteam.com', path: '/resources/first-time-buyer-guide' });
  assert.equal(rewrite.kind, 'rewrite');
  assert.equal(rewrite.destination, '/resources/first-time-buyer-guide/index.html');

  const guideSlash = matchRequest({ ...published, blocked }, { host: 'styerteam.com', path: '/resources/first-time-buyer-guide/' });
  assert.equal(guideSlash.destination, '/resources/first-time-buyer-guide/index.html');

  const blockedHit = matchRequest({ ...published, blocked }, { host: 'styerteam.com', path: '/forms.html' });
  assert.equal(blockedHit.status, 404);

  const functionRewrite = matchRequest({ ...published, blocked }, { host: 'styerteam.com', path: '/.netlify/functions/lead-intake' });
  assert.equal(functionRewrite.destination, '/api/lead-intake');

  const version = matchRequest({ ...published, blocked }, { host: 'styerteam.com', path: '/api/version' });
  assert.equal(version, null);

  const htmlCache = published.headers.find((block) => block.source === '/(.*)\\.html');
  assert.equal(htmlCache.headers.find((header) => header.key === 'Cache-Control').value, 'public, max-age=0, must-revalidate');
  const security = published.headers.find((block) => block.source === '/(.*)');
  assert.equal(security.headers.find((header) => header.key === 'Strict-Transport-Security').value, 'max-age=31536000; includeSubDomains; preload');
  const reportOnly = security.headers.find((header) => header.key === 'Content-Security-Policy-Report-Only').value;
  assert.match(reportOnly, /https:\/\/analytics\.google\.com/);
  assert.match(reportOnly, /https:\/\/ad\.doubleclick\.net/);
  assert.match(reportOnly, /https:\/\/googleads\.g\.doubleclick\.net/);
  assert.match(reportOnly, /https:\/\/www\.googleadservices\.com/);
  assert.equal(security.headers.some((header) => header.key === 'Content-Security-Policy'), false);
  const saved = published.headers.find((block) => block.source === '/saved-analysis.html');
  assert.match(saved.headers.find((header) => header.key === 'Content-Security-Policy').value, /default-src 'none'/);
  assert.equal(published.redirects.filter((rule) => rule.has).length, 10);
  const about = matchRequest(published, { host: 'styermortgage.com', path: '/about' });
  assert.equal(about.status, 301);
  assert.equal(about.destination, 'https://styerteam.com/about.html');
  assert.ok(published.redirects.length > 100);
  assert.deepEqual(published.redirects.filter((rule) => !rule.has && ['/:path*', '/(.*)', '/*'].includes(rule.source)), []);
});

test('trailing-slash legacy rules and host redirects still resolve', async () => {
  const { buildConfig, publicConfig, matchRequest } = await import('../scripts/vercel-config.mjs');
  const config = buildConfig();
  const { published } = publicConfig(config);
  const cfg = { ...published, blocked: config.blocked };
  const legacy = published.redirects.filter((rule) => rule.source.length > 1 && rule.source.endsWith('/') && !rule.has);
  assert.equal(legacy.length, 36);

  const bareTargets = {
    '/mortgage-loan-refinance-options-austin/va-home-loan': '/loans/va.html',
    '/mortgage-loan-refinance-options-austin/usda-loan': '/loans/usda.html',
    '/mortgage-loan-refinance-options-austin/fha-loans-austin': '/loans/fha.html',
    '/mortgage-loan-refinance-options-austin': '/products.html',
    '/mortgage-loan-refinance-options-austin/jumbo-home-loans-austin': '/loans/jumbo.html',
    '/mortgage-loan-refinance-options-austin/investment-vacation-home-loans-austin': '/loans/investment.html',
    '/loan-options/refinance': '/loans/refinance.html',
    '/cash-out-refinance': '/blog/2026-03-24-cash-out-refinance-austin-tx.html',
    '/what-is-an-fha-mortgage-insurance-premium': '/loans/fha.html',
    '/adam-styer': '/about.html',
    '/how-long-does-it-take-to-buy-a-home': '/resources/detailed-guides/how-to-buy-a-house-in-austin-tx.html',
  };

  for (const rule of legacy) {
    const slashed = matchRequest(cfg, { host: 'styerteam.com', path: rule.source });
    assert.equal(slashed && slashed.status, 301, rule.source);
    assert.equal(slashed.destination, rule.destination, rule.source);
    const normalized = rule.source.replace(/\/$/, '');
    const bare = matchRequest(cfg, { host: 'styerteam.com', path: normalized });
    assert.equal(bare && bare.status, 301, normalized);
    if (bareTargets[normalized]) assert.equal(bare.destination, 'https://styerteam.com' + bareTargets[normalized], normalized);
  }

  for (const host of ['styermortgage.com', 'www.styermortgage.com', 'www.styerteam.com']) {
    const root = matchRequest(cfg, { host, path: '/' });
    assert.equal(root.destination, 'https://styerteam.com/');
    const nested = matchRequest(cfg, { host, path: '/adam-styer' });
    assert.equal(nested.status, 301);
    assert.equal(nested.destination, 'https://styerteam.com/about.html');
  }

  const sitemap = fs.readFileSync('sitemap.xml', 'utf8');
  assert.match(sitemap, /<loc>https:\/\/styerteam.com\/resources<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/styerteam.com\/resources\/first-time-buyer-guide<\/loc>/);
  assert.doesNotMatch(sitemap, /<loc>https:\/\/styerteam.com\/resources\/<\/loc>/);
  assert.doesNotMatch(sitemap, /first-time-buyer-guide\/<\/loc>/);

  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
  for (const loc of locs) {
    if (loc === '/' || !loc.endsWith('.html')) continue;
    const extless = loc.slice(0, -'.html'.length);
    const hit = matchRequest(cfg, { host: 'styerteam.com', path: extless });
    assert.equal(hit && hit.status, 301, extless);
    const destination = new URL(hit.destination).pathname;
    assert.equal(fs.existsSync(destination.replace(/^\//, '')), true, `${extless} -> ${destination}`);
  }
});

// Host aliases must retain deep links and acquisition attribution across migration.
test('both retired mortgage hosts preserve specialty paths and query strings', async () => {
  const { buildConfig, publicConfig, matchRequest } = await import('../scripts/vercel-config.mjs');
  const { published } = publicConfig(buildConfig());
  for (const host of ['styermortgage.com', 'www.styermortgage.com']) {
    for (const path of ['/', '/bank-statement-loans.html', '/dscr-loans-texas.html', '/asset-depletion-mortgage-texas.html', '/blog/2026-06-30-bank-statement-loans-texas.html']) {
      const query = '?utm_source=migration-test&utm_campaign=income%20review';
      const result = matchRequest(published, { host, path: path + query });
      assert.equal(result.status, 301);
      assert.equal(result.destination, 'https://styerteam.com' + path + query);
    }
  }
});

test('Austin DSCR and retired article links lead directly to the Texas DSCR page', async () => {
  const { matchRequest } = await import('../scripts/vercel-config.mjs');
  const config = {
    ...JSON.parse(fs.readFileSync('vercel.json', 'utf8')),
    blocked: JSON.parse(fs.readFileSync('api/lib/blocked-paths.json', 'utf8')),
  };
  const canonical = '/dscr-loans-texas.html';
  for (const host of ['styerteam.com', 'styermortgage.com']) {
    for (const path of [
      '/dscr-loan-austin-tx',
      '/dscr-loan-austin-tx.html',
      '/blog/2026-03-31-dscr-loans-austin-tx-2026.html',
    ]) {
      const redirect = matchRequest(config, { host, path: path + '?utm_source=referral' });
      assert.equal(redirect.status, 301);
      assert.equal(redirect.destination, 'https://styerteam.com' + canonical + '?utm_source=referral');
    }
  }
  assert.equal(matchRequest(config, { host: 'styerteam.com', path: canonical }), null);
  const products = fs.readFileSync('products.html', 'utf8');
  assert.match(products, /<a href="\/dscr-loans-texas\.html">DSCR Investor Loans<\/a>/);
  assert.doesNotMatch(products, /href="\/dscr-loan-austin-tx\.html"/);
  const sitemap = fs.readFileSync('sitemap.xml', 'utf8');
  assert.match(sitemap, /<loc>https:\/\/styerteam\.com\/dscr-loans-texas\.html<\/loc>/);
  assert.doesNotMatch(sitemap, /\/dscr-loan-austin-tx\.html/);
});

test('legacy aliases resolve in one permanent hop with campaign, goal and fragment intact', async () => {
  const { buildConfig, matchRequest } = await import('../scripts/vercel-config.mjs');
  const config = buildConfig();
  const origin = 'https://styerteam.com';
  const paths = new Set();
  for (const rule of config.redirects.filter(rule => !rule.has)) {
    assert.ok(!paths.has(rule.source), rule.source);
    paths.add(rule.source);
    const path = rule.source.replace(':path*', 'sample');
    for (const host of ['styermortgage.com', 'www.styermortgage.com']) {
      const hit = matchRequest(config, { host, path: path + '?utm_source=legacy' });
      assert.equal(hit.status, 301, path);
      const url = new URL(hit.destination);
      assert.equal(url.searchParams.get('utm_source'), 'legacy');
      url.searchParams.delete('utm_source');
      assert.equal(url.href, rule.destination, path);
      if (url.origin !== origin) {
        assert.equal(url.hostname, 'gorascal.my1003app.com');
        continue;
      }
      assert.notEqual(matchRequest(config, { path: url.pathname })?.kind, 'redirect', path);
      if (url.pathname === '/') assert.ok(['/home', '/index.html', '/hero-test', '/hero-test.html'].includes(path));
    }
  }
  const aliases = {
    '/rate-check-georgetown': '/contact.html?goal=Refinance&loan=second-look',
    '/reverse-refinance': '/reverse-mortgage-texas.html',
    '/home-equity': '/home-equity-loans-texas.html',
    '/bank-statement-loans-austin-tx.html': '/bank-statement-loans.html',
    '/first-time-buyer-guide': '/resources/first-time-buyer-guide',
  };
  for (const [path, target] of Object.entries(aliases)) {
    assert.equal(matchRequest(config, { host: 'styermortgage.com', path }).destination, origin + target);
  }
});
