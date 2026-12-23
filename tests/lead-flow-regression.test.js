const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');

const script = fs.readFileSync('script.js', 'utf8');
const thankYou = fs.readFileSync('thank-you.html', 'utf8');
const leadIntake = fs.readFileSync('netlify/functions/lead-intake.js', 'utf8');
const analytics = fs.readFileSync('analytics.js', 'utf8');
const generateRateUpdate = fs.readFileSync('netlify/functions/generate-rate-update.js', 'utf8');
const ratesJsonUpdater = fs.readFileSync('netlify/functions/lib/rates-json-updater.js', 'utf8');
const austinRates = fs.readFileSync('austin-mortgage-rates.html', 'utf8');
const homepage = fs.readFileSync('index.html', 'utf8');
const scenarioPage = fs.readFileSync('scenario.html', 'utf8');
const nonQmPage = fs.readFileSync('non-qm-loans.html', 'utf8');
const preapprovalGuide = fs.readFileSync('mortgage-pre-approval-austin.html', 'utf8');
const stylesheet = fs.readFileSync('style.css', 'utf8');
const formsRegistry = fs.readFileSync('forms.html', 'utf8');
const subscribeLo = fs.readFileSync('netlify/functions/subscribe-lo.js', 'utf8');
const dpaGuide = fs.readFileSync('ftb-dpa-guide.html', 'utf8');
const rateAlert = fs.readFileSync('rate-alert.html', 'utf8');
const buyerGuide = fs.readFileSync('resources/first-time-buyer-guide/index.html', 'utf8');
const loWaitlist = fs.readFileSync('loanos-waitlist.html', 'utf8');
const rateCheckPages = [
  'rate-check.html',
  'rate-check-buda-kyle.html',
  'rate-check-cedar-park.html',
  'rate-check-georgetown.html',
  'rate-check-new-braunfels.html',
  'rate-check-round-rock.html',
].map((file) => [file, fs.readFileSync(file, 'utf8')]);

test('quick quote redirect does not put contact details in the URL', () => {
  assert.doesNotMatch(script, /tyParams\.set\('(email|name|phone)'/);
  assert.doesNotMatch(thankYou, /URLSearchParams\(window\.location\.search\)\.get\('(email|name|phone)'\)/);
});

test('lead forms only report success after a capture endpoint accepts the lead', () => {
  assert.match(script, /function hasSuccessfulCapture\(results\)/);
  assert.match(script, /if \(!hasSuccessfulCapture\(captureResults\)\)/);
  assert.match(script, /if \(!hasSuccessfulCapture\(quoteCaptureResults\)\)/);
});

test('legacy hero quote flow binds only explicitly designated quote forms', () => {
  assert.match(script, /document\.querySelector\('form\.js-hero-quote'\)/);
  assert.doesNotMatch(script, /querySelector\(['"]form\[data-netlify/);

  const intendedQuotePages = [
    'austin-area-mortgage-lender.html',
    'buda-mortgage-lender.html',
    'cedar-park-mortgage-lender.html',
    'kyle-mortgage-lender.html',
    'westlake-mortgage-lender.html',
    'loans/construction.html',
    'loans/conventional.html',
    'loans/fha.html',
    'loans/investment.html',
    'loans/refinance.html',
    'loans/usda.html',
    'loans/va.html',
  ];
  intendedQuotePages.forEach((file) => {
    assert.match(fs.readFileSync(file, 'utf8'), /<form[^>]+class="[^"]*\bjs-hero-quote\b[^"]*"[^>]*>/, file);
  });

  ['ftb-dpa-guide.html', 'loanos-waitlist.html', 'prequal.html', 'rate-alert.html', 'resources/first-time-buyer-guide/index.html', 'thank-you.html'].forEach((file) => {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /\bjs-hero-quote\b/, file);
  });
});

test('FAQ accordions toggle hidden panels open and closed', () => {
  assert.match(script, /nextElementSibling\.hidden = true/);
  assert.match(script, /nextElementSibling\.hidden = isActive/);
});

test('Non-QM keeps its capture identity through the shared scenario form', () => {
  assert.match(nonQmPage, /<form[^>]+name="non-qm-quote"[^>]+class="[^"]*\bjourney-form\b[^"]*"/);
  assert.match(nonQmPage, /<input type="hidden" name="form-name" value="non-qm-quote">/);
  assert.match(nonQmPage, /\/situation-journeys\.js/);
  assert.doesNotMatch(nonQmPage, /class="js-quick-contact"/);
  assert.match(script, /'form-name': formData\.get\('form-name'\) \|\| form\.getAttribute\('name'\) \|\| ''/);
});

test('homepage prioritizes the short conversation and routes application questions to Adam', () => {
  const heroCtas = homepage.match(/<div class="hero-ctas">([\s\S]*?)<\/div>/)?.[1] || '';
  const heroButtonLabels = Array.from(heroCtas.matchAll(/class="[^"]*\bhero-cta-btn\b[^"]*"[^>]*>([^<]+)<\/a>/g)).map((match) => match[1]);
  const introActions = homepage.match(/<div id="quick-scenario-form" class="quick-contact-actions"[^>]*>([\s\S]*?)<\/div>/)?.[1] || '';
  const introActionLabels = Array.from(introActions.matchAll(/class="[^"]*\bbtn\b[^"]*"[^>]*>([^<]+)<\/a>/g)).map((match) => match[1]);

  assert.match(homepage, /href="#contact-form"[^>]*data-source="homepage_hero"[^>]*>See My Options<\/a>/);
  assert.match(homepage, /href="https:\/\/styerteam\.com\/contact\.html" class="nav-cta nav-apply"[^>]*>Contact Adam<\/a>/);
  assert.deepEqual(heroButtonLabels, ['See My Options']);
  assert.deepEqual(introActionLabels, ['See My Options', 'Contact Adam']);
  assert.match(homepage, /id="quick-scenario-form"/);
  assert.doesNotMatch(homepage, /name="quick-scenario"/);
  assert.doesNotMatch(homepage, /Strong-fit scenarios can schedule immediately/);
  assert.doesNotMatch(homepage, /Book 15-Min Call/);
  assert.doesNotMatch(homepage, /Email Adam Instead/);
  assert.doesNotMatch(homepage, /Start Full Loan Application/);
  assert.doesNotMatch(homepage, /Start Loan Application/);
  assert.doesNotMatch(homepage, /Start Here/);
  assert.match(homepage, /Complex mortgage\./);
  assert.match(homepage, /Austin mortgage broker for business owners, real estate investors/);
  assert.match(homepage, /href="tel:\+15129566010"/);
  assert.match(homepage, /href="#contact-form"[^>]*data-source="homepage_sticky_mobile"/);
  assert.match(homepage, /document\.body\.classList\.add\('sticky-mobile-bar-active'\)/);
  assert.match(stylesheet, /\.home-pilot\.sticky-mobile-bar-active \.mortgage-assistant\{bottom:calc\(5\.75rem \+ env\(safe-area-inset-bottom\)\)\}/);
  assert.match(homepage, /<footer[\s\S]*href="\/texas-complaint-notice\.html"[\s\S]*Texas Complaint Notice[\s\S]*<\/footer>/);
});

test('pre-approval guide routes pre-approval and application CTAs by intent', () => {
  assert.match(preapprovalGuide, /href="\/contact.html?goal=Purchase\.html\?source=preapproval_guide_hero"[^>]*>Get Pre-Approved Now<\/a>/);
  assert.doesNotMatch(preapprovalGuide, /href="\/scenario\.html"[^>]*>(?:Get|Start)[^<]*(?:Pre-Approved|Application)/i);
  assert.match(preapprovalGuide, /href="https:\/\/styerteam\.com\/contact\.html"[^>]*data-source="preapproval_guide_documents"[^>]*>Contact Adam<\/a>/);
  assert.doesNotMatch(preapprovalGuide, /register\?time=[^"']*\?time=/);
});

test('premium homepage puts the simple inquiry in the hero and preserves capture', () => {
  const hero = homepage.match(/<section class="hero"[^>]*>([\s\S]*?)<\/section>/)?.[1] || '';
  assert.match(hero, /id="form-homepage-contact"/);
  assert.match(hero, /href="#contact-form"[^>]*data-track="scenario_review_click"/);
  assert.match(homepage, /<aside[^>]*id="contact-form"[^>]*tabindex="-1"/);
  assert.match(homepage, /<form name="contact"[^>]*id="form-homepage-contact"/);
  assert.match(homepage, /type="hidden" name="tcpa_consent" value="false"/);
  assert.doesNotMatch(hero, /<select|type="checkbox"/);
  assert.equal((hero.match(/ required/g) || []).length, 2);
  assert.match(homepage, /class="hero-glass-card home-hero-layout"/);
  const css = fs.readFileSync('premium-homepage.css', 'utf8');
  assert.match(css, /\.premium-portrait>img\{[^}]*object-fit:contain/);
  assert.match(css, /body\.premium-homepage\.home-pilot main \.hero-cta-btn\{display:inline-flex!important/);
});

test('scenario page puts the short conversion form first and keeps direct contact secondary', () => {
  assert.match(scenarioPage, /Tell me what you’re trying to accomplish/);
  assert.match(scenarioPage, /id="scenario-form"/);
  assert.match(scenarioPage, /name="scenario-review"/);
  assert.match(scenarioPage, /id="form-scenario-review" class="journey-form"/);
  assert.match(scenarioPage, /<button type="submit" class="journey-button journey-submit">See My Options/);
  assert.match(scenarioPage, /name="loan_goal"/);
  assert.match(scenarioPage, /name="email" type="email"/);
  assert.match(scenarioPage, /name="situation"/);
  assert.match(scenarioPage, /name="tcpa_consent"/);
  assert.match(scenarioPage, /class="nav-has-dropdown"/);
  assert.match(scenarioPage, /class="mobile-menu-toggle"/);
  assert.match(scenarioPage, /Contact Adam/);
  assert.match(scenarioPage, /https:\/\/styerteam\.com\/contact\.html/);
  assert.match(scenarioPage, /name="scenario-review"/);
  assert.doesNotMatch(scenarioPage, /lp-header \.nav-links/);
  assert.doesNotMatch(scenarioPage, /Answer the basics/);
  assert.doesNotMatch(scenarioPage, /lead_type: 'scenario_review'/);
  assert.doesNotMatch(scenarioPage, /"@type": "FAQPage"/);
});

test('thank-you page offers direct contact as the next step for a formal application', () => {
  assert.match(thankYou, /Ask Adam about the next step for a formal loan review/);
  assert.match(thankYou, /formal loan review/);
  assert.match(thankYou, /leave sensitive financial information out of the contact form/);
  assert.match(thankYou, /https:\/\/styerteam\.com\/contact\.html/);
  assert.match(thankYou, /type === 'quick-contact'[\s\S]*ty-alt-paths/);
  assert.doesNotMatch(thankYou, /Start the full application/);
  assert.doesNotMatch(thankYou, /full 1003/);
});

test('thank-you page lets GTM load the Google Ads library', () => {
  const adsLoaderMatches = thankYou.match(
    /https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=AW-18028490942/g
  ) || [];

  assert.equal(adsLoaderMatches.length, 0);
});

test('thank-you page strips legacy contact parameters before GTM initializes', () => {
  const scrubIndex = thankYou.indexOf('strip legacy contact parameters');
  const gtmIndex = thankYou.indexOf('<!-- Google Tag Manager -->');

  assert.notEqual(scrubIndex, -1);
  assert.ok(scrubIndex < gtmIndex);
  assert.match(thankYou, /\['email', 'name', 'phone'\]/);
  assert.match(thankYou, /history\.replaceState/);
});

test('lead intake dispatches the durable outbox through the existing automation', () => {
  assert.match(leadIntake, /dispatch_inquiry_id: captured.inquiry_id/);
  assert.match(leadIntake, /api\/intake\/inquiries/);
  assert.doesNotMatch(leadIntake, /api\/contacts\/web-lead/);
});
test('owner delivery is explicitly distinct from capture and recoverable dispatch', () => {
  assert.match(leadIntake, /ownerNotified: null/);
  assert.match(leadIntake, /pending-recovery/);
  assert.match(subscribeLo, /n8nOk \? 200 : 502/);
});

test('custom notification routes have a registered Netlify email fallback', () => {
  assert.match(formsRegistry, /name="notification-backup"/);
  assert.match(formsRegistry, /name="form-name" value="notification-backup"/);
  assert.match(script, /window\.StyerCaptureNotificationBackup = captureNotificationBackup/);
  assert.match(script, /window\.StyerCaptureRateCheckNotificationBackup = captureRateCheckNotificationBackup/);
  assert.match(script, /window\.StyerFetchWithTimeout = fetchWithTimeout/);

  for (const [file, html] of rateCheckPages) {
    assert.match(html, /StyerCaptureRateCheckNotificationBackup\(form,\s*''\)/, file);
    assert.match(html, /StyerFetchWithTimeout\(WEBHOOK_URL,[\s\S]*30000\)/, file);
    assert.match(html, /adamstyer@gorascal.com/, file);
  }
  assert.match(dpaGuide, /sourceForm: 'ftb-dpa-guide-form'/);
  assert.match(rateAlert, /sourceForm: 'rate-alert-form'/);
  assert.match(buyerGuide, /sourceForm: 'first-time-buyer-guide'/);
  assert.match(loWaitlist, /sourceForm: 'loanos-waitlist'/);
});

test('custom owner-notification requests have bounded network waits', () => {
  assert.match(script, /fetchWithTimeout\('\/forms\.html',[\s\S]*12000\)/);
  for (const [file, html] of [
    ['ftb-dpa-guide.html', dpaGuide],
    ['rate-alert.html', rateAlert],
    ['resources/first-time-buyer-guide/index.html', buyerGuide],
    ['loanos-waitlist.html', loWaitlist],
  ]) {
    assert.match(html, /StyerFetchWithTimeout\([\s\S]*15000\)/, file);
  }
});

test('owner notification routes default to the forwarding-safe Styer Team inbox', () => {
  assert.match(leadIntake, /ADAM_NOTIFICATION_EMAIL[\s\S]*adamstyer@gorascal.com/);
  assert.match(subscribeLo, /ADAM_NOTIFICATION_EMAIL[\s\S]*adamstyer@gorascal.com/);
});

test('inline lead handlers reject non-2xx responses before redirecting', () => {
  for (const [file, html] of [
    ['ftb-dpa-guide.html', dpaGuide],
    ['rate-alert.html', rateAlert],
    ['resources/first-time-buyer-guide/index.html', buyerGuide],
  ]) {
    assert.match(html, /if \(!res\.ok\) throw/, file);
  }
  assert.match(thankYou, /if \(!res\.ok\) throw new Error\('Netlify form returned '/);
});

test('subscription funnels distinguish confirmed enrollment from manual recovery', () => {
  assert.match(dpaGuide, /data\.mailchimp !== 'ok'/);
  assert.match(dpaGuide, /type=form-recovery&request=dpa-guide/);
  assert.match(rateAlert, /data\.mailchimp !== 'ok'/);
  assert.match(rateAlert, /type=form-recovery&request=rate-alert/);
  assert.match(loWaitlist, /type=form-recovery&request=loanos-waitlist/);
  assert.match(thankYou, /type === 'form-recovery'/);
  assert.match(thankYou, /automated signup or delivery could not be confirmed/);
});

test('analytics.js does not duplicate lead or phone events already emitted by script.js', () => {
  assert.doesNotMatch(analytics, /styer:lead-submitted/);
  assert.doesNotMatch(analytics, /phone_click/);
  assert.doesNotMatch(analytics, /a\[href\^="tel:"\]/);
});

test('required complex-mortgage routes and metadata exist', () => {
  const buyBeforeSell = fs.readFileSync('buy-before-you-sell-austin.html', 'utf8');
  const businessOwner = fs.readFileSync('resources/mortgage-options-for-business-owners.html', 'utf8');
  const realtor = fs.readFileSync('realtors.html', 'utf8');
  const notFound = fs.readFileSync('404.html', 'utf8');
  assert.match(buyBeforeSell, /<link rel="canonical" href="https:\/\/styerteam\.com\/buy-before-you-sell-austin\.html">/);
  assert.match(buyBeforeSell, /Bridge financing/);
  assert.match(businessOwner, /"@type"\s*:\s*"Article"/);
  assert.match(businessOwner, /href="\/bank-statement-loans\.html"/);
  assert.match(realtor, /name="realtor-scenario"/);
  assert.match(realtor, /netlify-honeypot="bot-field"/);
  assert.doesNotMatch(realtor, /license nationwide/i);
  assert.match(notFound, /<meta name="robots" content="noindex">/);
});

test('direct rate publishing endpoint requires the dispatch secret', () => {
  assert.match(generateRateUpdate, /requireDispatchAuth\(event\)/);
  const guard = fs.readFileSync('netlify/functions/lib/dispatch-auth.js', 'utf8');
  assert.match(guard, /DISPATCH_SECRET/);
  assert.match(guard, /Unauthorized/);
  assert.match(guard, /timingSafeEqual/);
  assert.match(generateRateUpdate, /Content-Type, Authorization/);
});

test('rate JSON updater refuses to stamp incomplete pasted rates as fresh', () => {
  assert.match(generateRateUpdate, /validateRequiredRates\(rates\)/);
  assert.match(ratesJsonUpdater, /missingKeys/);
  assert.match(ratesJsonUpdater, /missing required products/);
  assert.doesNotMatch(ratesJsonUpdater, /fall back to previous rates\.json/);
  assert.doesNotMatch(ratesJsonUpdater, /prev\.adam_rate \?\? null/);
});

test('Austin rates guide explains quotes without a live widget or response deadline', () => {
  assert.match(austinRates, /<title>How Austin Mortgage Rates Work \| Adam Styer<\/title>/);
  assert.match(austinRates, /<h1>How Austin Mortgage Rates Work<\/h1>/);
  assert.match(austinRates, /rate, points, lender fees and cash to close together/);
  assert.doesNotMatch(austinRates, /rate-widget|rates\.json|Austin Mortgage Rate Snapshot|href="#guide-section-1"/);
  assert.doesNotMatch(austinRates, /Austin Mortgage Rates Today|same-day response|written, same-day quotes/i);
  assert.doesNotMatch(austinRates, /Today's Austin Mortgage Rates/);
  assert.doesNotMatch(austinRates, /delivered every Friday/);
});
