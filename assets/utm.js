// First-touch attribution for Netlify forms.
// Stores only navigation metadata (never contact or scenario fields) and fills
// hidden inputs without overwriting values supplied by a page-specific script.

(function () {
  'use strict';

  var STORAGE_KEY = 'styer:first-touch:v1';
  var LAST_CTA_KEY = 'styer:last-cta:v1';
  // This visit's campaign tags. Kept for the browser session only, so a tag from an
  // older visit can never be reported as how the visitor arrived today.
  var SESSION_KEY = 'styer:session-touch:v1';
  // Internal check labels must never be stored or submitted as a lead source.
  var TEST_SOURCE = /^(migration-test|internal_verification|local-check|qa|test)$/i;
  var MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;
  var LAST_CTA_MAX_AGE_MS = 30 * 60 * 1000;
  var UTM_NAMES = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

  function cleanText(value, maxLength) {
    return typeof value === 'string' ? value.trim().slice(0, maxLength || 300) : '';
  }

  // Keep useful path/origin data while dropping query strings and hashes that
  // could contain information a visitor did not intend to submit.
  function cleanUrl(value) {
    if (!value) return '';
    try {
      var parsed = new URL(value, window.location.origin);
      if (!/^https?:$/.test(parsed.protocol)) return '';
      return cleanText(parsed.origin + parsed.pathname, 500);
    } catch (_) {
      return '';
    }
  }

  function getParam(name) {
    var value = cleanText(new URLSearchParams(window.location.search).get(name) || '', 200);
    // An internal check label is never a lead source, wherever it appears.
    return (name === 'source' || name === 'utm_source') && TEST_SOURCE.test(value) ? '' : value;
  }

  function getStorage(name) {
    try {
      return window[name];
    } catch (_) {
      return null;
    }
  }

  function safeRead(storage) {
    try {
      if (!storage) return null;
      var value = JSON.parse(storage.getItem(STORAGE_KEY) || 'null');
      if (!value || typeof value !== 'object') return null;
      var recordedAt = Date.parse(value.first_touch_at || '');
      if (!recordedAt || Date.now() - recordedAt > MAX_AGE_MS) return null;
      if (TEST_SOURCE.test(value.first_touch_source || '') || TEST_SOURCE.test(value.first_touch_utm_source || '')) return null;
      return value;
    } catch (_) {
      return null;
    }
  }

  function safeWrite(storage, value) {
    try {
      if (!storage) return;
      storage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch (_) {
      // Storage can be unavailable in private browsing or a restricted iframe.
    }
  }

  function readLastCta() {
    try {
      var sessionStorage = getStorage('sessionStorage');
      if (!sessionStorage) return null;
      var value = JSON.parse(sessionStorage.getItem(LAST_CTA_KEY) || 'null');
      var recordedAt = value && Date.parse(value.at || '');
      if (!recordedAt || Date.now() - recordedAt > LAST_CTA_MAX_AGE_MS) return null;
      return value;
    } catch (_) {
      return null;
    }
  }

  function referrerSource(referrer) {
    if (!referrer) return 'direct';
    try {
      var hostname = new URL(referrer).hostname.toLowerCase();
      if (hostname === window.location.hostname.toLowerCase()) return 'site_navigation';
      // Gemini and legacy Bard use Google subdomains; classify them first.
      if (hostname.indexOf('gemini.') !== -1 || hostname.indexOf('bard.') !== -1) return 'gemini';
      if (hostname.indexOf('google.') !== -1) return 'google';
      if (hostname.indexOf('bing.') !== -1) return 'bing';
      if (hostname.indexOf('chatgpt.') !== -1 || hostname.indexOf('openai.') !== -1) return 'chatgpt';
      if (hostname.indexOf('perplexity.') !== -1) return 'perplexity';
      if (hostname.indexOf('claude.') !== -1 || hostname.indexOf('anthropic.') !== -1) return 'claude';
      if (hostname.indexOf('facebook.') !== -1 || hostname.indexOf('fb.') !== -1) return 'facebook';
      if (hostname.indexOf('instagram.') !== -1) return 'instagram';
      return 'referral';
    } catch (_) {
      return 'referral';
    }
  }

  function inferredCtaLabel(intent) {
    if (intent === 'scenario') return 'See My Options';
    if (intent === 'schedule') return 'Schedule Strategy Call';
    return '';
  }

  function makeFirstTouch() {
    var currentPage = cleanUrl(window.location.href);
    var entryReferrer = cleanUrl(document.referrer);
    var firstTouchPage = currentPage;

    // When the immediately preceding page is on this site, it is the earliest
    // page we can reliably recover on pages that did not yet load this script.
    try {
      if (entryReferrer && new URL(entryReferrer).origin === window.location.origin) {
        firstTouchPage = entryReferrer;
      }
    } catch (_) {
      // Keep the current page as the first-touch page.
    }

    var tagged = getParam('source') || getParam('utm_source');
    var isTest = TEST_SOURCE.test(tagged);
    var touch = {
      first_touch_page: firstTouchPage,
      first_touch_referrer: entryReferrer,
      first_touch_at: new Date().toISOString(),
      first_touch_source: (isTest ? '' : tagged) || referrerSource(document.referrer)
    };
    UTM_NAMES.forEach(function (name) {
      touch['first_touch_' + name] = isTest ? '' : getParam(name);
    });
    return touch;
  }

  // Campaign tags for this visit: read from the landing URL once, then carried
  // across pages for the rest of the browser session.
  function getSessionTouch() {
    var storage = getStorage('sessionStorage');
    var current = {};
    var tagged = false;
    UTM_NAMES.forEach(function (name) {
      current[name] = getParam(name);
      if (current[name]) tagged = true;
    });
    if (TEST_SOURCE.test(current.utm_source || '')) { current = {}; tagged = false; }
    try {
      var saved = storage ? JSON.parse(storage.getItem(SESSION_KEY) || 'null') : null;
      if (!saved || typeof saved !== 'object') saved = null;
      // How this visit arrived: a tagged link, or the outside site it came from.
      // Recorded once, so a later page on this site cannot relabel it site_navigation.
      var arrival = getParam('source') || current.utm_source || '';
      var from = referrerSource(document.referrer);
      if (!arrival && !saved && from !== 'site_navigation') arrival = from;
      if (tagged || (arrival && !saved)) {
        current.source = arrival;
        if (storage) storage.setItem(SESSION_KEY, JSON.stringify(current));
        return current;
      }
      return saved || {};
    } catch (_) {
      return tagged ? current : {};
    }
  }

  function getFirstTouch() {
    var sessionStorage = getStorage('sessionStorage');
    var localStorage = getStorage('localStorage');
    var firstTouch = safeRead(sessionStorage) || safeRead(localStorage);
    if (!firstTouch) firstTouch = makeFirstTouch();
    safeWrite(sessionStorage, firstTouch);
    safeWrite(localStorage, firstTouch);
    return firstTouch;
  }

  function fill(name, value) {
    document.querySelectorAll('input[name="' + name + '"]').forEach(function (el) {
      if (el.value === '') el.value = value || '';
    });
  }

  // A prefilled absolute URL for this page is the no-JS fallback. Replace it
  // with the live page so an old host cannot be submitted.
  function samePageFallback(value) {
    try {
      var preset = new URL(value);
      if (!/^https:$/.test(preset.protocol)) return false;
      if (!/^(www\.)?(the)?styerteam\.com$/i.test(preset.hostname)) return false;
      var here = window.location.pathname;
      return preset.pathname === here || (preset.pathname === '/' && (here === '/' || here === '/index.html'));
    } catch (_) { return false; }
  }

  function populate() {
    var firstTouch = getFirstTouch();
    var sessionTouch = getSessionTouch();
    var lastCta = readLastCta();
    var intent = getParam('intent') || cleanText(lastCta && lastCta.intent, 100);
    var entryReferrer = cleanUrl(document.referrer);
    var source = getParam('source') || cleanText(lastCta && lastCta.source, 300) || getParam('utm_source') || cleanText(sessionTouch.utm_source, 200) || cleanText(sessionTouch.source, 200) || referrerSource(document.referrer);
    // `source` is a campaign label such as `homepage_hero`, not a URL. Keep it
    // out of cta_source_page so reports never invent paths like
    // /homepage_hero when the CTA click record is unavailable.
    var ctaSourcePage = cleanUrl(getParam('cta_source_page')) || cleanUrl(lastCta && lastCta.cta_source_page) || entryReferrer || firstTouch.first_touch_page || cleanUrl(window.location.href);
    var ctaLabel = getParam('cta_label') || cleanText(lastCta && lastCta.cta_label, 160) || inferredCtaLabel(intent);
    var pageFallbacks = [];
    document.querySelectorAll('input[name="cta_source_page"]').forEach(function (el) {
      if (samePageFallback(el.value)) pageFallbacks.push(el);
    });

    UTM_NAMES.forEach(function (name) {
      fill(name, getParam(name) || cleanText(sessionTouch[name], 200) || '');
      fill('first_touch_' + name, firstTouch['first_touch_' + name] || '');
    });
    fill('page_url', cleanUrl(window.location.href));
    fill('entry_referrer', entryReferrer);
    // Older forms still use this field name. The pre-approval funnel uses
    // entry_referrer so it cannot collide with Netlify's reserved metadata.
    fill('referrer', entryReferrer);
    fill('first_touch_page', firstTouch.first_touch_page || '');
    fill('first_touch_referrer', firstTouch.first_touch_referrer || '');
    fill('first_touch_at', firstTouch.first_touch_at || '');
    fill('first_touch_source', firstTouch.first_touch_source || '');
    fill('intent', intent);
    fill('source', source);
    fill('cta_source_page', ctaSourcePage);
    fill('cta_label', ctaLabel);
    pageFallbacks.forEach(function (el) { el.value = cleanUrl(window.location.href); });

    window.StyerAttribution = {
      intent: intent,
      source: source,
      cta_source_page: ctaSourcePage,
      cta_label: ctaLabel,
      first_touch_page: firstTouch.first_touch_page || ''
    };
    document.dispatchEvent(new CustomEvent('styer:attribution-ready', {
      detail: window.StyerAttribution
    }));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', populate, { once: true });
  } else {
    populate();
  }
})();
