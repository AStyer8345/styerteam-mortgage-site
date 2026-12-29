// One ID survives primary/fallback transport and retry; a reset starts a new inquiry.
function styerInquiryId(form) {
  let field = form.querySelector('input[name="inquiry_id"]');
  if (!field) { field = document.createElement('input'); field.type = 'hidden'; field.name = 'inquiry_id'; form.appendChild(field); }
  if (!field.value) field.value = crypto.randomUUID();
  const formName = form.getAttribute('name') || form.querySelector('[name="form-name"]')?.value || '';
  try {
    if (['qualification-followup', 'quick-quote-followup'].includes(formName)) {
      let parent = form.querySelector('input[name="parent_inquiry_id"]');
      if (!parent) { parent = document.createElement('input'); parent.type = 'hidden'; parent.name = 'parent_inquiry_id'; form.appendChild(parent); }
      parent.value = sessionStorage.getItem('styer:parent-inquiry-id') || '';
    } else if (formName !== 'notification-backup') {
      sessionStorage.setItem('styer:parent-inquiry-id', field.value);
    }
  } catch (_) { /* Capture remains available when browser storage is disabled. */ }
  return field.value;
}
window.StyerInquiryId = styerInquiryId;
document.addEventListener('submit', event => { if (event.target.tagName === 'FORM') styerInquiryId(event.target); }, true);
document.addEventListener('formdata', event => { event.formData.set('inquiry_id', styerInquiryId(event.target)); event.formData.set('form_elapsed_ms', String((typeof performance !== 'undefined' ? Math.round(performance.now()) : ''))); const parent = event.target.querySelector('[name="parent_inquiry_id"]'); if (parent) event.formData.set('parent_inquiry_id', parent.value); }, true);
document.addEventListener('reset', event => { const field = event.target.querySelector('input[name="inquiry_id"]'); if (field) field.value = ''; }, true);

/* ==========================================================================
   The Styer Team, Powered by Go Rascal Inc. - Main JavaScript
   ========================================================================== */

// ========================================================================
// UTILITIES
// ========================================================================

function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(value);
}

function formatPhone(phone) {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  }
  return phone;
}

function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    const notification = document.createElement('div');
    notification.textContent = 'Copied!';
    notification.className = 'toast toast--success';
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 2000);
  }).catch(() => {
    console.error('Failed to copy');
  });
}

const LEAD_PARAM_KEYS = ['lead_type', 'form_name', 'form_id'];
const trackedInquiries = new Set();

function sanitizeLeadParams(detail) {
  const source = detail && typeof detail === 'object' ? detail : {};
  const clean = {};
  LEAD_PARAM_KEYS.forEach((key) => {
    const value = source[key];
    if (typeof value !== 'string') return;
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > 120 || trimmed.includes('@')) return;
    clean[key] = trimmed;
  });
  const path = window.location.pathname || '/';
  clean.page_path = path;
  clean.page_location = (window.location.origin || '') + path;
  return clean;
}

function dispatchLeadSubmitted(detail, options) {
  const params = sanitizeLeadParams(detail);
  // Use the receipt ID only for local deduplication. Analytics cannot join it
  // back to a LoanOS record.
  const inquiryId = detail?.inquiry_id;
  const inquiryKey = typeof inquiryId === 'string' && inquiryId ? 'styer:generate-lead:' + inquiryId : '';
  if (inquiryKey) {
    if (trackedInquiries.has(inquiryKey)) return Promise.resolve();
    trackedInquiries.add(inquiryKey);
    try {
      if (sessionStorage.getItem(inquiryKey) === '1') return Promise.resolve();
      sessionStorage.setItem(inquiryKey, '1');
    } catch (_) { /* Emit once even when storage is blocked. */ }
  }
  document.dispatchEvent(new CustomEvent('styer:lead-submitted', { detail: params }));
  // GA4 form_submit: fires only here, after the capture path has accepted the
  // lead. Form name and page path only.
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: 'form_submit', form_name: params.form_name || '', page_path: params.page_path });
  // One GA4 lead event, after the caller has a confirmed capture. Parameters
  // are form and page identifiers only. page_location is the path without a
  // query string so a lead hit cannot blank the landing page or carry PII.
  window.dataLayer = window.dataLayer || [];
  if (!options || options.scenarioSubmit !== false) {
    window.dataLayer.push(Object.assign({ event: 'scenario_submit' }, params));
  }
  const eventPayload = Object.assign({ event: 'generate_lead' }, params);

  if (!options || options.waitForTags !== true) {
    window.dataLayer.push(eventPayload);
    return Promise.resolve();
  }

  const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : 1200;

  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };

    window.dataLayer.push(Object.assign(eventPayload, {
      eventCallback: done,
      eventTimeout: timeoutMs,
    }));

    setTimeout(done, timeoutMs + 250);
  });
}
window.StyerTrackGenerateLead = dispatchLeadSubmitted;

// Click-to-load video. Nothing is requested from YouTube until a visitor presses play.
document.addEventListener('click', function (event) {
  const button = event.target.closest && event.target.closest('.video-facade-play');
  const box = button && button.closest('.video-facade');
  if (!box || !/^[\w-]{6,20}$/.test(box.dataset.videoId || '')) return;
  const frame = document.createElement('iframe');
  frame.src = 'https://www.youtube-nocookie.com/embed/' + box.dataset.videoId + '?autoplay=1';
  frame.title = box.dataset.videoTitle || 'Video';
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
  box.replaceChildren(frame);
  frame.focus();
});

// GA4 contact-intent events for every page. Each carries the page path and,
// for forms, the form name. Nothing a visitor types is ever sent.
(function () {
  function send(name, extra) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: name, page_path: window.location.pathname || '/' }, extra || {}));
  }
  document.addEventListener('click', function (event) {
    const link = event.target.closest && event.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (href.indexOf('tel:') === 0) send('call_click');
    // analytics.js already sends text_click on the pages that load it.
    else if (href.indexOf('sms:') === 0) { if (!document.querySelector('script[src*="analytics.js"]')) send('text_click'); }
    else if (href.indexOf('calendly.com') !== -1) send('calendly_click');
    else if (href.indexOf('my1003app.com') !== -1) send('apply_click');
  }, true);
  const started = new WeakSet();
  function formStart(event) {
    const form = event.target && event.target.closest && event.target.closest('form');
    // Journey forms report their own form_start from situation-journeys.js.
    if (!form || started.has(form) || form.classList.contains('journey-form')) return;
    if (!event.target.matches('input:not([type=hidden]), textarea, select')) return;
    started.add(form);
    send('form_start', { form_name: form.getAttribute('name') || form.id || '' });
  }
  document.addEventListener('focusin', formStart, true);
  document.addEventListener('input', formStart, true);
})();

// ========================================================================
// 1. NAVIGATION & HEADER
// ========================================================================

function initNavigation() {
  const header = document.querySelector('header');
  const mobileMenuToggle = document.querySelector('.mobile-menu-toggle');
  const navLinks = document.querySelector('.nav-links');

  if (mobileMenuToggle && navLinks) {
    if (!navLinks.id) navLinks.id = 'site-nav-links';
    mobileMenuToggle.setAttribute('aria-expanded', 'false');
    mobileMenuToggle.setAttribute('aria-controls', navLinks.id);
  }

  // One owner updates both the visible dropdown and its accessibility state.
  function syncDropdownStates() {
    if (!navLinks) return;
    navLinks.querySelectorAll('.nav-has-dropdown').forEach(item => {
      const link = item.querySelector(':scope > a');
      if (link) link.setAttribute('aria-expanded', String(item.classList.contains('open')));
    });
  }
  syncDropdownStates();
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !navLinks) return;
    if (window.innerWidth > 1280) {
      const item = document.activeElement && document.activeElement.closest('.nav-has-dropdown');
      if (item && navLinks.contains(item)) {
        item.setAttribute('data-dismissed', '');
        item.classList.remove('open');
        syncDropdownStates();
        item.querySelector(':scope > a').focus();
      }
      return;
    }
    if (!navLinks.classList.contains('active')) return;
    navLinks.classList.remove('active');
    navLinks.querySelectorAll('.open').forEach(item => item.classList.remove('open'));
    syncDropdownStates();
    mobileMenuToggle.setAttribute('aria-expanded', 'false');
    mobileMenuToggle.focus();
  });

  // Allow desktop dropdowns to reopen after keyboard dismissal.
  if (navLinks) navLinks.querySelectorAll('.nav-has-dropdown').forEach(item => {
    item.addEventListener('mouseenter', () => item.removeAttribute('data-dismissed'));
    item.addEventListener('focusout', event => {
      if (window.innerWidth > 1280 && !item.contains(event.relatedTarget)) {
        item.removeAttribute('data-dismissed');
      }
    });
  });

  // Mobile menu toggle
  if (mobileMenuToggle) {
    mobileMenuToggle.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('active');
      mobileMenuToggle.setAttribute('aria-expanded', String(isOpen));
      if (!isOpen) navLinks.querySelectorAll('.open').forEach(item => item.classList.remove('open'));
      syncDropdownStates();
    });

    // Close menu when a link is clicked (event delegation)
    // Skip: dropdown parent links (they toggle the sub-menu instead)
    navLinks.addEventListener('click', (e) => {
      if (e.target.matches('a') && !e.target.closest('.nav-has-dropdown > a')) {
        navLinks.classList.remove('active');
        navLinks.querySelectorAll('.nav-has-dropdown').forEach(el => el.classList.remove('open'));
        syncDropdownStates();
        mobileMenuToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Mobile dropdown toggle (click on parent link)
  if (navLinks) {
    navLinks.addEventListener('click', (e) => {
      const dropdownParent = e.target.closest('.nav-has-dropdown');
      // 2026-11-17: Loan Programs (the mega menu) opens on click at every
      // width; on phones (< 1000px) every dropdown opens inside the menu.
      // On desktop the other parents (Calculators, About Adam) have no
      // visible dropdown, so they navigate like normal links.
      const opensHere = dropdownParent && (dropdownParent.classList.contains('nav-mega-item') || window.innerWidth < 1000);
      if (opensHere) {
        // Only intercept the parent <a> click, not the child dropdown links
        if (e.target.closest('.nav-dropdown')) return;
        e.preventDefault();
        const isOpen = dropdownParent.classList.toggle('open');
        // Close other open dropdowns
        navLinks.querySelectorAll('.nav-has-dropdown').forEach(el => {
          if (el !== dropdownParent) el.classList.remove('open');
        });
        syncDropdownStates();
      }
    });
  }

  // Close an open Loan Programs menu on desktop when clicking elsewhere.
  document.addEventListener('click', (e) => {
    if (!navLinks || window.innerWidth < 1000 || e.target.closest('.nav-has-dropdown')) return;
    let changed = false;
    navLinks.querySelectorAll('.nav-has-dropdown.open').forEach(el => { el.classList.remove('open'); changed = true; });
    if (changed) syncDropdownStates();
  });

  // Close mobile menu when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('nav') && navLinks && navLinks.classList.contains('active')) {
      navLinks.classList.remove('active');
      navLinks.querySelectorAll('.nav-has-dropdown').forEach(el => el.classList.remove('open'));
        syncDropdownStates();
      if (mobileMenuToggle) {
        mobileMenuToggle.setAttribute('aria-expanded', 'false');
      }
    }
  });

  // Smooth scroll for anchor links (event delegation on document)
  document.addEventListener('click', (e) => {
    const anchor = e.target.closest('a[href^="#"]:not([data-native-anchor])');
    if (!anchor) return;

    const href = anchor.getAttribute('href');
    if (href !== '#') {
      let target;
      try { target = document.getElementById(decodeURIComponent(href.slice(1))); } catch (_) { return; }
      if (target) {
        e.preventDefault();
        revealAnchorTarget(target);
        target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      }
    }
  });
}

// ========================================================================
// 3. ACCORDION FUNCTIONALITY
// ========================================================================

function initAccordion() {
  // Generate unique IDs for ARIA relationships
  document.querySelectorAll('.accordion').forEach((accordion, aIdx) => {
    accordion.querySelectorAll('.accordion-button').forEach((button, bIdx) => {
      const panel = button.nextElementSibling;
      if (!panel) return;

      const id = panel.id || `accordion-${aIdx}-panel-${bIdx}`;
      panel.id = id;
      panel.setAttribute('role', 'region');
      button.id = button.id || `${id}-btn`;
      panel.setAttribute('aria-labelledby', button.id);
      button.setAttribute('aria-expanded', String(button.classList.contains('active')));
      panel.hidden = !button.classList.contains('active');
      button.setAttribute('aria-controls', id);
    });
  });

  // Event delegation — single listener for all accordion buttons
  document.addEventListener('click', (e) => {
    const button = e.target.closest('.accordion-button');
    if (!button) return;

    const accordion = button.closest('.accordion');
    const isActive = button.classList.contains('active');

    // Close all other items in the same accordion
    if (accordion) {
      accordion.querySelectorAll('.accordion-button.active').forEach(btn => {
        if (btn !== button) {
          btn.classList.remove('active');
          btn.setAttribute('aria-expanded', 'false');
          btn.nextElementSibling.classList.remove('active');
          btn.nextElementSibling.hidden = true;
        }
      });
    }

    // Toggle current item
    button.classList.toggle('active', !isActive);
    button.setAttribute('aria-expanded', String(!isActive));
    button.nextElementSibling.classList.toggle('active', !isActive);
    button.nextElementSibling.hidden = isActive;
  });

  // Keyboard navigation within accordions
  document.addEventListener('keydown', (e) => {
    const button = e.target.closest('.accordion-button');
    if (!button) return;

    const accordion = button.closest('.accordion');
    if (!accordion) return;

    const buttons = [...accordion.querySelectorAll('.accordion-button')];
    const index = buttons.indexOf(button);

    let next;
    if (e.key === 'ArrowDown') {
      next = buttons[(index + 1) % buttons.length];
    } else if (e.key === 'ArrowUp') {
      next = buttons[(index - 1 + buttons.length) % buttons.length];
    } else if (e.key === 'Home') {
      next = buttons[0];
    } else if (e.key === 'End') {
      next = buttons[buttons.length - 1];
    }

    if (next) {
      e.preventDefault();
      next.focus();
    }
  });
}

// Keep incoming links usable when their answer lives inside a disclosure.
function revealAnchorTarget(target) {
  for (let parent = target; parent; parent = parent.parentElement) {
    if (parent.tagName === 'DETAILS') parent.open = true;
    if (parent.classList.contains('accordion-content')) {
      const button = parent.previousElementSibling;
      parent.hidden = false;
      parent.classList.add('active');
      if (button && button.classList.contains('accordion-button')) {
        button.classList.add('active');
        button.setAttribute('aria-expanded', 'true');
      }
    }
  }
  const button = target.closest('.accordion-button');
  if (button && button.nextElementSibling) {
    button.classList.add('active');
    button.setAttribute('aria-expanded', 'true');
    button.nextElementSibling.hidden = false;
    button.nextElementSibling.classList.add('active');
  }
}

function initDisclosureNavigation() {
  document.querySelectorAll('.advisory-contents').forEach(details => {
    details.open = window.matchMedia('(min-width: 900px)').matches;
  });
  function revealHash() {
    let target;
    try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (_) { return; }
    if (!target) return;
    revealAnchorTarget(target);
    requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
  }
  revealHash();
  window.addEventListener('hashchange', revealHash);
}

// ========================================================================
// 4. TABS FUNCTIONALITY
// ========================================================================

function initTabs() {
  document.querySelectorAll('[data-tabs]').forEach((tabGroup, gIdx) => {
    const buttons = tabGroup.querySelectorAll('.tab-button');
    const panels = tabGroup.querySelectorAll('.tab-content');

    // Set ARIA roles
    const tabList = tabGroup.querySelector('.tabs-wrapper') || tabGroup.querySelector('.calculator-tabs');
    if (tabList) {
      tabList.setAttribute('role', 'tablist');
    }

    buttons.forEach((button, bIdx) => {
      const tabId = button.getAttribute('data-tab');
      const panel = tabGroup.querySelector(`[data-tab-content="${tabId}"]`);

      // Set ARIA attributes
      const btnId = `tab-${gIdx}-${bIdx}`;
      const panelId = `tabpanel-${gIdx}-${bIdx}`;

      button.setAttribute('role', 'tab');
      button.id = btnId;
      button.setAttribute('aria-selected', bIdx === 0 ? 'true' : 'false');
      button.setAttribute('tabindex', bIdx === 0 ? '0' : '-1');

      if (panel) {
        panel.setAttribute('role', 'tabpanel');
        panel.id = panelId;
        button.setAttribute('aria-controls', panelId);
        panel.setAttribute('aria-labelledby', btnId);
      }

      // Set first tab active by default
      if (bIdx === 0) {
        button.classList.add('active');
        if (panel) panel.classList.add('active');
      }
    });

    // Click handler via event delegation
    tabGroup.addEventListener('click', (e) => {
      const button = e.target.closest('.tab-button');
      if (!button) return;

      // Deactivate all
      buttons.forEach(btn => {
        btn.classList.remove('active');
        btn.setAttribute('aria-selected', 'false');
        btn.setAttribute('tabindex', '-1');
      });
      panels.forEach(panel => panel.classList.remove('active'));

      // Activate clicked
      button.classList.add('active');
      button.setAttribute('aria-selected', 'true');
      button.setAttribute('tabindex', '0');

      const tabId = button.getAttribute('data-tab');
      const panel = tabGroup.querySelector(`[data-tab-content="${tabId}"]`);
      if (panel) panel.classList.add('active');
    });

    // Keyboard navigation within tabs
    tabGroup.addEventListener('keydown', (e) => {
      const button = e.target.closest('.tab-button');
      if (!button) return;

      const btnArr = [...buttons];
      const index = btnArr.indexOf(button);
      let next;

      if (e.key === 'ArrowRight') {
        next = btnArr[(index + 1) % btnArr.length];
      } else if (e.key === 'ArrowLeft') {
        next = btnArr[(index - 1 + btnArr.length) % btnArr.length];
      } else if (e.key === 'Home') {
        next = btnArr[0];
      } else if (e.key === 'End') {
        next = btnArr[btnArr.length - 1];
      }

      if (next) {
        e.preventDefault();
        next.focus();
        next.click();
      }
    });
  });
}

// ========================================================================
// 5. FORM VALIDATION
// ========================================================================

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePhone(phone) {
  return /^(\+\d{1,2}\s?)?\(?-?\d{3}\)?-?\d{3}-?\d{4}$/.test(phone.replace(/\s/g, ''));
}

function fieldErrorId(input) {
  if (!input.id) input.id = `${input.name || 'field'}-${Math.random().toString(36).slice(2, 8)}`;
  return `${input.id}-error`;
}

function linkFieldError(input, errorContainer, isValid) {
  errorContainer.id = errorContainer.id || fieldErrorId(input);
  const described = new Set((input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
  if (isValid) described.delete(errorContainer.id);
  else described.add(errorContainer.id);
  if (described.size) input.setAttribute('aria-describedby', [...described].join(' '));
  else input.removeAttribute('aria-describedby');
}

function formErrorSummary(form, messages) {
  if (!form) return;
  let summary = form.querySelector('.form-error-summary');
  if (!summary) {
    summary = document.createElement('div');
    summary.className = 'form-error-summary';
    summary.setAttribute('aria-live', 'polite');
    summary.setAttribute('aria-atomic', 'true');
    form.insertBefore(summary, form.firstChild);
  }
  summary.hidden = !messages.length;
  summary.textContent = !messages.length
    ? ''
    : messages.length === 1
      ? `1 field needs attention. ${messages[0]}`
      : `${messages.length} fields need attention. ${messages[0]}`;
}

function validateField(input) {
  const value = typeof input.value === 'string' ? input.value.trim() : '';
  let errorContainer = input.parentElement.querySelector('.error-message');

  if (!errorContainer) {
    errorContainer = document.createElement('div');
    errorContainer.className = 'error-message';
    input.parentElement.appendChild(errorContainer);
  }

  let isValid = true;
  let errorMessage = '';

  if (input.type === 'checkbox') {
    if (input.required && !input.checked) {
      isValid = false;
      errorMessage = 'Please check this box to continue';
    }
  } else if (input.type === 'radio') {
    const radioGroup = document.querySelectorAll(`input[type="radio"][name="${input.name}"]`);
    if (input.required && ![...radioGroup].some((radio) => radio.checked)) {
      isValid = false;
      errorMessage = 'Please select an option';
    }
  } else if (input.hasAttribute('required') && !value) {
    isValid = false;
    errorMessage = 'This field is required';
  } else if (input.type === 'email' && value && !validateEmail(value)) {
    isValid = false;
    errorMessage = 'Please enter a valid email address';
  } else if (input.type === 'tel' && value && !validatePhone(value)) {
    isValid = false;
    errorMessage = 'Please enter a valid phone number';
  } else if (input.type === 'number' && input.min && value && parseFloat(value) < parseFloat(input.min)) {
    isValid = false;
    errorMessage = `Value must be at least ${input.min}`;
  }

  input.classList.toggle('form-error', !isValid);
  input.setAttribute('aria-invalid', String(!isValid));
  errorContainer.textContent = isValid ? '' : errorMessage;
  linkFieldError(input, errorContainer, isValid);

  return isValid;
}

function showQuickContactSuccess(form) {
  const successMessage = document.createElement('div');
  successMessage.className = 'alert alert-success quick-contact-success';
  successMessage.setAttribute('role', 'status');
  successMessage.textContent = "Thank you! We'll be in touch soon.";

  form.insertBefore(successMessage, form.firstChild);

  successMessage.style.opacity = '0';
  successMessage.style.transition = 'opacity 220ms ease-out';

  requestAnimationFrame(() => {
    successMessage.style.opacity = '1';
  });

  dispatchLeadSubmitted({
    lead_type: 'quick_contact',
    form_name: form.getAttribute('name') || form.id || 'quick-contact',
    form_id: form.id || form.getAttribute('name') || 'quick-contact',
    inquiry_id: form.querySelector('[name="inquiry_id"]')?.value || ''
  });

  setTimeout(() => {
    form.reset();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      successMessage.remove();
    } else {
      successMessage.style.transition = 'opacity 160ms ease-in';
      successMessage.style.opacity = '0';
      setTimeout(() => successMessage.remove(), 180);
    }
  }, 2600);
}

function hasSuccessfulCapture(results) {
  return results.some((result) => result.status === 'fulfilled' && result.value && result.value.ok);
}

async function fetchWithTimeout(resource, options = {}, timeoutMs = 15000) {
  if (typeof AbortController !== 'function' || !timeoutMs) return fetch(resource, options);
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(resource, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timeoutId);
  }
}

window.StyerFetchWithTimeout = fetchWithTimeout;

/**
 * Independent email capture for public forms whose primary submission path is
 * a custom webhook. The hidden form is registered in /forms.html and covered
 * by the site's global Netlify submission-email notification. Uploaded files
 * and binary data must never be included here; send only enough metadata for
 * Adam to contact the visitor and recover the request manually.
 */
async function captureNotificationBackup(options = {}) {
  const text = (value, max = 1000) => String(value == null ? '' : value).slice(0, max);
  let details = options.details || '';
  if (typeof details !== 'string') {
    try {
      details = JSON.stringify(details);
    } catch (error) {
      details = 'Additional details could not be serialized.';
    }
  }

  const body = new URLSearchParams({
    'form-name': 'notification-backup',
    'bot-field': '',
    source_form: text(options.sourceForm || 'unknown', 120),
    name: text(options.name, 180),
    email: text(options.email, 254),
    phone: text(options.phone, 40),
    subject: text(options.subject || 'New website form submission', 180),
    details: text(details, options.sourceForm === 'mortgage-assistant-contact' ? 60000 : 4000),
    source_page: text(options.sourcePage || window.location.href, 1000),
    failed_endpoint: text(options.failedEndpoint, 500),
    submitted_at: new Date().toISOString(),
  });

  const response = await fetchWithTimeout('/forms.html', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  }, 12000);
  if (!response.ok) throw new Error(`notification backup failed: ${response.status}`);
  return true;
}

window.StyerCaptureNotificationBackup = captureNotificationBackup;

function captureRateCheckNotificationBackup(form, failedEndpoint) {
  const data = new FormData(form);
  const firstName = String(data.get('first_name') || '').trim();
  const lastName = String(data.get('last_name') || '').trim();
  const upload = data.get('loan_estimate');
  return captureNotificationBackup({
    sourceForm: `rate-check:${window.location.pathname}`,
    name: [firstName, lastName].filter(Boolean).join(' '),
    email: data.get('email') || '',
    phone: data.get('phone') || '',
    subject: failedEndpoint
      ? 'Rate-check upload notification failed — contact visitor'
      : 'New rate-check review request',
    details: {
      closing_date: data.get('closing_date') || '',
      loan_amount: data.get('loan_amount') || '',
      loan_type: data.get('loan_type') || '',
      credit_score: data.get('credit_score') || '',
      notes: data.get('notes') || '',
      loan_estimate_filename: upload && upload.name ? upload.name : '',
      important: failedEndpoint
        ? 'The PDF itself was not copied to this backup. Contact the visitor to recover it securely.'
        : 'The PDF is never copied into this email alert. Verify that it arrived in the secure review workflow; if it did not, contact the visitor for a secure resend.',
    },
    failedEndpoint,
  });
}

window.StyerCaptureRateCheckNotificationBackup = captureRateCheckNotificationBackup;

function showQuickContactError(form) {
  let errorMessage = form.querySelector('.quick-contact-submit-error');
  if (!errorMessage) {
    errorMessage = document.createElement('div');
    errorMessage.className = 'alert alert-error quick-contact-submit-error';
    errorMessage.setAttribute('role', 'alert');
    errorMessage.style.cssText = 'background:#FEE2E2;color:#991B1B;padding:1rem;border-radius:.5rem;margin-bottom:1rem;border-left:4px solid #EF4444;';
    form.insertBefore(errorMessage, form.firstChild);
  }
  errorMessage.textContent = 'Something went wrong. Please try again or call Adam at (512) 956-6010.';
}

function appendSelfReportedSource(formData) {
  const answer = formData.get('self_reported_source');
  if (!answer) return;
  const line = 'How I first heard about Adam (self-reported): ' + answer;
  const situation = String(formData.get('situation') || formData.get('notes') || '');
  formData.set('situation', [situation, line].filter(Boolean).join('\n'));
}

async function submitForm(form) {
  const formData = new FormData(form);
  appendSelfReportedSource(formData);
  const fullName = (formData.get('name') || '').trim();
  const nameParts = fullName.split(' ');
  // Forms with separate first and last name fields leave the combined field empty.
  const fname = nameParts[0] || (formData.get('first_name') || '').trim();
  const lname = nameParts.slice(1).join(' ') || (formData.get('last_name') || '').trim();
  const email = formData.get('email') || '';
  const phone = formData.get('phone') || '';
  const loanGoal = formData.get('loanGoal') || '';
  const params = new URLSearchParams(window.location.search);

  const captureResults = await Promise.allSettled([
    fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(formData).toString(),
    }),
    fetch('/.netlify/functions/lead-intake', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email, fname, lname, phone,
        inquiry_id: formData.get('inquiry_id'),
        form_elapsed_ms: (typeof performance !== 'undefined' ? Math.round(performance.now()) : ''),
        tag: 'quick-contact-lead',
        loan_goal: loanGoal,
        lead_source: 'Quick Contact',
        'form-name': formData.get('form-name') || form.getAttribute('name') || '',
        purchase_price: formData.get('purchase_price') || formData.get('loan_amount') || '',
        down_payment: formData.get('down_payment') || '',
        credit_score: formData.get('credit_score') || '',
        income_type: formData.get('income_type') || '',
        property_use: formData.get('property_use') || '',
        target_city: formData.get('target_city') || formData.get('property_location') || '',
        timeline: formData.get('timeline') || '',
        lender_status: formData.get('lender_status') || '',
        documentation_issue: formData.get('documentation_issue') || '',
        self_reported_source: formData.get('self_reported_source') || '',
        situation: formData.get('situation') || formData.get('notes') || formData.get('message') || '',
        tcpa_consent: formData.get('tcpa_consent') === 'on',
        sms_opt_in: formData.get('sms_opt_in') === 'on',
        page_url: window.location.origin + window.location.pathname,
        source: formData.get('source') || '',
        utm_source: formData.get('utm_source') || params.get('utm_source') || '',
        utm_medium: formData.get('utm_medium') || params.get('utm_medium') || '',
        utm_campaign: formData.get('utm_campaign') || params.get('utm_campaign') || '',
        first_touch_page: formData.get('first_touch_page') || '',
        first_touch_at: formData.get('first_touch_at') || '',
        first_touch_source: formData.get('first_touch_source') || '',
        first_touch_utm_source: formData.get('first_touch_utm_source') || '',
      }),
    }),
  ]);

  if (!hasSuccessfulCapture(captureResults)) {
    showQuickContactError(form);
    return;
  }

  // Fire GA4 lead event (waits briefly for tags), then land on /thank-you so the
  // Google Ads conversion (thank_you_page_view) counts this submission.
  await dispatchLeadSubmitted(
    {
      lead_type: 'quick_contact',
      form_name: form.getAttribute('name') || form.id || 'quick-contact',
      form_id: form.id || form.getAttribute('name') || 'quick-contact',
      inquiry_id: form.querySelector('[name="inquiry_id"]')?.value || ''
    },
    { waitForTags: true }
  );
  window.location.href = '/thank-you?type=quick-contact';
}

function initFormValidation() {
  // Bind every quick-contact form on the page (hero compact form + full form).
  document.querySelectorAll('.js-quick-contact').forEach(bindQuickContactForm);
}

function bindQuickContactForm(form) {
  if (!form) return;

  // Skip forms that submit to external services (e.g., Mailchimp)
  try {
    const formAction = new URL(form.action, window.location.href);
    if (formAction.origin !== window.location.origin) return;
  } catch (e) { /* proceed if URL parsing fails */ }

  form.addEventListener('blur', (e) => {
    if (e.target.matches('input, textarea, select')) {
      validateField(e.target);
    }
  }, true);

  form.addEventListener('input', (e) => {
    if (e.target.matches('.form-error')) {
      validateField(e.target);
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const inputs = form.querySelectorAll('input, textarea, select');
    let isValid = true;

    const invalid = [];
    inputs.forEach(input => {
      if (!validateField(input)) invalid.push(input);
    });

    if (!invalid.length) {
      formErrorSummary(form, []);
      submitForm(form);
      return;
    }
    isValid = false;
    formErrorSummary(form, invalid.map((input) => input.parentElement.querySelector('.error-message')?.textContent || 'Please complete this field.'));
    invalid[0].focus();
  });
}

// ========================================================================
// 6. HERO QUICK QUOTE FORM (Netlify + success message)
// ========================================================================

function initHeroQuickForm() {
  // Bind only forms explicitly designated as legacy hero quote forms. Using a
  // stable class prevents specialized Netlify forms from inheriting this flow.
  const form = document.querySelector('form.js-hero-quote');
  if (!form) return;

  let wrap = document.getElementById('hero-quick-form-wrap');
  let successEl = document.getElementById('hero-quick-form-success');
  let successText = successEl && successEl.querySelector('.hero-quick-form-success-text');

  // Some legacy quote cards do not ship a dedicated wrapper/success panel.
  if (!wrap) {
    // Create minimal wrapper/success elements dynamically
    wrap = form.parentElement;
    if (!successEl) {
      successEl = document.createElement('div');
      successEl.hidden = true;
      successText = document.createElement('p');
      successText.textContent = 'Thanks! Adam will reach out within 1 business day.';
      successEl.appendChild(successText);
      form.parentElement.appendChild(successEl);
    }
  }
  if (!form || !wrap) return;

  form.addEventListener('blur', (e) => {
    if (e.target.matches('input, select, textarea')) validateField(e.target);
  }, true);
  form.addEventListener('input', (e) => {
    if (e.target.matches('.form-error')) validateField(e.target);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const inputs = form.querySelectorAll('input, select, textarea');
    const invalid = [];
    inputs.forEach((input) => {
      if (!validateField(input)) invalid.push(input);
    });
    if (invalid.length) {
      formErrorSummary(form, invalid.map((input) => input.parentElement.querySelector('.error-message')?.textContent || 'Please complete this field.'));
      invalid[0].focus();
      return;
    }
    formErrorSummary(form, []);

    const formData = new FormData(form);
    appendSelfReportedSource(formData);
    const formValue = (...names) => {
      for (const name of names) {
        const value = formData.get(name);
        if (typeof value === 'string' && value.trim()) return value.trim();
      }
      return '';
    };
    const fullName = formValue('name', 'full_name');
    const nameParts = fullName.split(' ');
    const fname = nameParts[0] || '';
    const lname = nameParts.slice(1).join(' ') || '';
    const email = formValue('email');
    const phone = formValue('phone');
    const loanGoal = formValue('loanGoal', 'loan_goal', 'loan-purpose', 'loan_purpose');
    const params = new URLSearchParams(window.location.search);
    let firstTouch = {};
    try {
      firstTouch = JSON.parse(sessionStorage.getItem('styer:first-touch:v1') || localStorage.getItem('styer:first-touch:v1') || '{}');
    } catch (_) {
      firstTouch = {};
    }
    // Tags from this visit only (see assets/utm.js). An older visit's campaign is not today's source.
    let sessionTouch = {};
    try {
      sessionTouch = JSON.parse(sessionStorage.getItem('styer:session-touch:v1') || '{}') || {};
    } catch (_) {
      sessionTouch = {};
    }

    const quoteCaptureResults = await Promise.allSettled([
      fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(formData).toString(),
      }),
      fetch('/.netlify/functions/lead-intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email, fname, lname, phone,
        inquiry_id: formData.get('inquiry_id'),
          form_elapsed_ms: (typeof performance !== 'undefined' ? Math.round(performance.now()) : ''),
          tag: 'quick-quote-lead',
          loan_goal: loanGoal,
          lead_source: 'Quick Quote',
          'form-name': formData.get('form-name') || form.getAttribute('name') || '',
          purchase_price: formValue('purchase_price', 'property_value', 'loan_amount', 'loan-amount'),
          down_payment: formValue('down_payment', 'down-payment'),
          credit_score: formValue('credit_score', 'credit-score'),
          income_type: formValue('income_type', 'income-type'),
          property_use: formValue('property_use', 'property-use'),
          target_city: formValue('target_city', 'property_location', 'city'),
          timeline: formValue('timeline'),
          lender_status: formValue('lender_status'),
          documentation_issue: formValue('documentation_issue'),
          self_reported_source: formValue('self_reported_source'),
          situation: formValue('situation', 'notes', 'message'),
          tcpa_consent: formData.get('tcpa_consent') === 'on',
          sms_opt_in: formData.get('sms_opt_in') === 'on',
          page_url: window.location.origin + window.location.pathname,
          entry_referrer: firstTouch.first_touch_referrer || '',
          first_touch_page: firstTouch.first_touch_page || '',
          first_touch_referrer: firstTouch.first_touch_referrer || '',
          first_touch_at: firstTouch.first_touch_at || '',
          first_touch_source: firstTouch.first_touch_source || '',
          first_touch_utm_source: firstTouch.first_touch_utm_source || '',
          first_touch_utm_medium: firstTouch.first_touch_utm_medium || '',
          first_touch_utm_campaign: firstTouch.first_touch_utm_campaign || '',
          first_touch_utm_term: firstTouch.first_touch_utm_term || '',
          first_touch_utm_content: firstTouch.first_touch_utm_content || '',
          intent: params.get('intent') || 'quick_quote',
          source: params.get('source') || window.location.pathname,
          cta_source_page: window.location.origin + window.location.pathname,
          cta_label: (form.querySelector('button[type="submit"]')?.textContent || 'Quick Quote').trim(),
          utm_source: params.get('utm_source') || sessionTouch.utm_source || '',
          utm_medium: params.get('utm_medium') || sessionTouch.utm_medium || '',
          utm_campaign: params.get('utm_campaign') || sessionTouch.utm_campaign || '',
          utm_term: params.get('utm_term') || sessionTouch.utm_term || '',
          utm_content: params.get('utm_content') || sessionTouch.utm_content || '',
        }),
      }),
    ]);

    if (!hasSuccessfulCapture(quoteCaptureResults)) {
      showQuickContactError(form);
      return;
    }

    await dispatchLeadSubmitted(
      {
        lead_type: 'quick_quote',
        form_name: form.getAttribute('name') || 'hero-quick-form',
        form_id: form.id || form.getAttribute('name') || 'hero-quick-form',
        inquiry_id: form.querySelector('[name="inquiry_id"]')?.value || ''
      },
      { waitForTags: true, timeoutMs: 1200 }
    );

    var tyParams = new URLSearchParams({ type: 'quick-quote' });
    try {
      sessionStorage.setItem('styer:quick-quote-contact', JSON.stringify({
        email: email,
        name: [fname, lname].filter(Boolean).join(' '),
        phone: phone,
      }));
    } catch (err) {
      console.warn('[quick-quote] session storage unavailable:', err.message);
    }
    window.location.href = '/thank-you?' + tyParams.toString();
  });
}

// ========================================================================
// 7. QUICK CONTACT SCROLL TRIGGER
// ========================================================================

// initQuickContactScroll removed — "Read All Reviews" now links directly to /testimonials.html

// ========================================================================
// TESTIMONIAL FILTER
// ========================================================================

function initTestimonialFilter() {
  const filterContainer = document.querySelector('.testimonial-filter');
  if (!filterContainer) return;

  const testimonials = document.querySelectorAll('.testimonials-grid .testimonial');
  if (!testimonials.length) return;
  filterContainer.querySelectorAll('.testimonial-filter-btn').forEach(b => b.setAttribute('aria-pressed', String(b.classList.contains('active'))));

  filterContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('.testimonial-filter-btn');
    if (!btn) return;

    // Update active button
    filterContainer.querySelectorAll('.testimonial-filter-btn').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');

    const filter = btn.dataset.filter;

    testimonials.forEach(t => {
      const categories = t.dataset.category || '';
      if (filter === 'all' || categories.includes(filter)) {
        t.classList.remove('hidden');
        t.style.animation = 'fadeIn 300ms ease-in-out';
      } else {
        t.classList.add('hidden');
      }
    });
  });

  // Keyboard support for filter buttons
  filterContainer.addEventListener('keydown', (e) => {
    const btn = e.target.closest('.testimonial-filter-btn');
    if (!btn) return;
    const buttons = [...filterContainer.querySelectorAll('.testimonial-filter-btn')];
    const index = buttons.indexOf(btn);

    if (e.key === 'ArrowRight' && index < buttons.length - 1) {
      e.preventDefault();
      buttons[index + 1].focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      buttons[index - 1].focus();
    }
  });
}

// ========================================================================
// PRE-QUALIFICATION MULTI-STEP FORM
// ========================================================================

function initPrequalForm() {
  const form = document.getElementById('prequal-form');
  if (!form) return;

  const fieldsets = form.querySelectorAll('.prequal-fieldset');
  const steps = document.querySelectorAll('.prequal-step');
  const progressFill = document.querySelector('.prequal-progress-fill');
  const progressBar = document.querySelector('.prequal-progress');
  let currentStep = 1;
  const totalSteps = fieldsets.length;

  function showStep(step) {
    fieldsets.forEach((fs, i) => {
      fs.classList.toggle('hidden', i + 1 !== step);
    });

    steps.forEach((s, i) => {
      s.classList.remove('active', 'completed');
      if (i + 1 < step) s.classList.add('completed');
      if (i + 1 === step) s.classList.add('active');
    });

    if (progressFill) {
      progressFill.style.width = `${(step / totalSteps) * 100}%`;
    }
    if (progressBar) {
      progressBar.setAttribute('aria-valuenow', step);
    }

    // Focus the first input in the current step
    const currentFieldset = form.querySelector(`.prequal-fieldset[data-step="${step}"]`);
    if (currentFieldset) {
      const firstInput = currentFieldset.querySelector('input, select, textarea');
      if (firstInput) {
        setTimeout(() => firstInput.focus(), 100);
      }
    }
  }

  function validateStep(step) {
    const currentFieldset = form.querySelector(`.prequal-fieldset[data-step="${step}"]`);
    if (!currentFieldset) return true;

    const requiredFields = currentFieldset.querySelectorAll('[required]');
    let valid = true;

    requiredFields.forEach(field => {
      // Clear previous errors
      field.classList.remove('form-error');
      field.removeAttribute('aria-invalid');
      const existingError = field.parentElement.querySelector('.error-message');
      if (existingError) existingError.remove();

      if (!field.value.trim()) {
        valid = false;
        field.classList.add('form-error');
        field.setAttribute('aria-invalid', 'true');
        const error = document.createElement('span');
        error.className = 'error-message';
        error.textContent = 'This field is required';
        field.parentElement.appendChild(error);
        linkFieldError(field, error, false);
      }

      // Email validation
      if (field.type === 'email' && field.value.trim()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(field.value.trim())) {
          valid = false;
          field.classList.add('form-error');
          field.setAttribute('aria-invalid', 'true');
          const error = document.createElement('span');
          error.className = 'error-message';
          error.textContent = 'Please enter a valid email address';
          field.parentElement.appendChild(error);
          linkFieldError(field, error, false);
        }
      }

      // Phone validation
      if (field.type === 'tel' && field.value.trim()) {
        const phoneRegex = /^(\+\d{1,2}\s?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}$/;
        if (!phoneRegex.test(field.value.trim())) {
          valid = false;
          field.classList.add('form-error');
          field.setAttribute('aria-invalid', 'true');
          const error = document.createElement('span');
          error.className = 'error-message';
          error.textContent = 'Please enter a valid phone number';
          field.parentElement.appendChild(error);
          linkFieldError(field, error, false);
        }
      }
    });

    if (!valid) {
      const invalid = [...requiredFields].filter((field) => field.getAttribute('aria-invalid') === 'true');
      formErrorSummary(form, invalid.map((field) => field.parentElement.querySelector('.error-message')?.textContent || 'Please complete this field.'));
      if (invalid[0]) invalid[0].focus();
    } else if (![...form.querySelectorAll('[aria-invalid="true"]')].length) {
      formErrorSummary(form, []);
    }
    return valid;
  }

  // Event delegation for Next/Prev buttons
  form.addEventListener('click', (e) => {
    if (e.target.closest('.prequal-next')) {
      e.preventDefault();
      if (validateStep(currentStep) && currentStep < totalSteps) {
        currentStep++;
        showStep(currentStep);
      }
    }

    if (e.target.closest('.prequal-prev')) {
      e.preventDefault();
      if (currentStep > 1) {
        currentStep--;
        showStep(currentStep);
      }
    }
  });

  // Form submission — sends data to Mailchimp + LoanOS via lead-intake function
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validateStep(currentStep)) return;

    const submitBtn = form.querySelector('[type="submit"]');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Submitting…'; }

    const get = (name) => {
      const el = form.querySelector(`[name="${name}"]`);
      return el ? el.value.trim() : '';
    };

    const params = new URLSearchParams(window.location.search);
    const payload = {
      inquiry_id: window.StyerInquiryId(form),
      form_elapsed_ms: (typeof performance !== 'undefined' ? Math.round(performance.now()) : ''),
      'form-name': form.getAttribute('name') || 'prequal',
      fname:        get('first_name'),
      lname:        get('last_name'),
      email:        get('email'),
      phone:        get('phone'),
      tag:          'prequal-lead',
      loan_goal:    get('loan_purpose'),
      lead_source:  'Pre-Approval Funnel',
      purchase_price: get('property_value'),
      down_payment: get('down_payment'),
      credit_score: get('credit_score'),
      income_type: get('employment_status'),
      property_use: get('property_type'),
      target_city: get('property_location'),
      situation: get('additional_notes'),
      tcpa_consent: form.querySelector('[name="tcpa_consent"]')?.checked || false,
      sms_opt_in:   form.querySelector('[name="sms_opt_in"]')?.checked || false,
      utm_source:   params.get('utm_source') || '',
      utm_medium:   params.get('utm_medium') || '',
      utm_campaign: params.get('utm_campaign') || '',
      page_url:     window.location.href,
    };

    try {
      // Post to Netlify Forms first (backup capture), then the lead-intake pipeline.
      const results = await Promise.allSettled([
        fetch('/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(new FormData(form)).toString(),
        }),
        fetch('/.netlify/functions/lead-intake', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }),
      ]);
      if (!hasSuccessfulCapture(results)) throw new Error('all capture endpoints failed');
    } catch (err) {
      console.error('[prequal] lead capture failed:', err);
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Submit Pre-Qualification'; }
      showQuickContactError(form);
      return;
    }

    // Fire GA4 lead event, then land on /thank-you so the Google Ads
    // conversion (thank_you_page_view) counts this submission.
    await dispatchLeadSubmitted(
      {
        lead_type: 'prequal',
        form_name: form.getAttribute('name') || 'prequal',
        form_id: form.id || form.getAttribute('name') || 'prequal',
        inquiry_id: form.querySelector('[name="inquiry_id"]')?.value || ''
      },
      { waitForTags: true }
    );
    window.location.href = '/thank-you?type=prequal';
  });

  // Clear errors on input
  form.addEventListener('input', (e) => {
    const field = e.target;
    if (field.classList.contains('form-error')) {
      field.classList.remove('form-error');
      field.removeAttribute('aria-invalid');
      const error = field.parentElement.querySelector('.error-message');
      if (error) error.remove();
    }
  });
}

// ========================================================================
// INIT - Single DOMContentLoaded entry point
// ========================================================================

function initNativeFormErrors() {
  const pending = new Map();
  document.addEventListener('invalid', (event) => {
    const field = event.target;
    if (!field || !field.matches || !field.matches('input, textarea, select')) return;
    if (field.closest('[data-calculator-validation]')) return;
    event.preventDefault();
    const message = field.validationMessage || 'Please complete this field.';
    let errorContainer = field.parentElement && field.parentElement.querySelector('.error-message, .field-error');
    if (!errorContainer) {
      errorContainer = document.createElement('p');
      errorContainer.className = 'field-error';
      field.insertAdjacentElement('afterend', errorContainer);
    }
    errorContainer.textContent = message;
    field.classList.add('form-error');
    field.setAttribute('aria-invalid', 'true');
    linkFieldError(field, errorContainer, false);
    const form = field.form;
    if (!form) return;
    const list = pending.get(form) || [];
    list.push(field);
    pending.set(form, list);
    if (list.length === 1) {
      queueMicrotask(() => {
        const fields = pending.get(form) || [];
        pending.delete(form);
        formErrorSummary(form, fields.map((item) => item.validationMessage || 'Please complete this field.'));
        if (fields[0]) fields[0].focus();
      });
    }
  }, true);

  document.addEventListener('input', (event) => {
    const field = event.target;
    if (!field || !field.matches || !field.matches('input, textarea, select')) return;
    if (field.closest('[data-calculator-validation]')) return;
    if (field.getAttribute('aria-invalid') !== 'true' || !field.checkValidity()) return;
    const errorContainer = field.parentElement && field.parentElement.querySelector('.error-message, .field-error');
    if (errorContainer) {
      errorContainer.textContent = '';
      linkFieldError(field, errorContainer, true);
    }
    field.removeAttribute('aria-invalid');
    field.classList.remove('form-error');
  });
}

function initAutocompleteHints() {
  const rules = [
    [/^(name|full_name|fullname)$/i, 'name'],
    [/^(email|e-mail)$/i, 'email'],
    [/^(phone|tel|mobile|phone_number)$/i, 'tel'],
    [/first[-_ ]?name|fname/i, 'given-name'],
    [/last[-_ ]?name|lname|surname/i, 'family-name'],
  ];
  document.querySelectorAll('input').forEach((input) => {
    if (input.name === 'bot-field' || input.type === 'hidden' || input.type === 'checkbox' || input.type === 'radio') return;
    if (input.name === 'tcpa_consent' && input.required) input.setAttribute('aria-required', 'true');
    if (input.autocomplete) return;
    if (input.type === 'email') { input.autocomplete = 'email'; return; }
    if (input.type === 'tel') { input.autocomplete = 'tel'; return; }
    const match = rules.find(([pattern]) => pattern.test(input.name || input.id || ''));
    if (match) input.autocomplete = match[1];
  });
  document.querySelectorAll('input[name="tcpa_consent"][required]').forEach((input) => {
    input.setAttribute('aria-required', 'true');
  });
}

function initFaqAccordions() {
  document.querySelectorAll('.faq-question').forEach((button, index) => {
    const answer = button.nextElementSibling;
    if (!answer) return;
    if (!answer.id) answer.id = `faq-panel-${index}`;
    button.setAttribute('aria-controls', answer.id);
    if (button.getAttribute('aria-expanded') !== 'true' && !answer.hidden) button.setAttribute('aria-expanded', 'true');
    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', String(!open));
      answer.hidden = open;
    });
  });
  document.querySelectorAll('details.u-faq-item, details.faq-item').forEach((details) => {
    const summary = details.querySelector('summary');
    if (!summary) return;
    const sync = () => summary.setAttribute('aria-expanded', details.open ? 'true' : 'false');
    sync();
    details.addEventListener('toggle', sync);
  });
}

function bootSite() {
  if (window.__styerSiteBooted) return;
  window.__styerSiteBooted = true;
  initNavigation();
  initAccordion();
  initFaqAccordions();
  initDisclosureNavigation();
  initTabs();
  initNativeFormErrors();
  initAutocompleteHints();
  initFormValidation();
  initHeroQuickForm();
  // initQuickContactScroll(); — removed, no longer needed
  initTestimonialFilter();
  initPrequalForm();
  initNativeLeadForms();
  initCityToggle();
  scheduleMortgageAssistant();
}

function initNativeLeadForms() {
  const form = document.getElementById('form-ftb');
  if (!form || form.dataset.leadBound === 'true') return;
  form.dataset.leadBound = 'true';
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (form.dataset.sending === 'true') return;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    form.dataset.sending = 'true';
    const button = form.querySelector('[type="submit"]');
    const originalLabel = button ? button.textContent : '';
    if (button) {
      button.disabled = true;
      button.textContent = 'Sending…';
    }
    try {
      const response = await fetchWithTimeout(form.getAttribute('action') || '/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString(),
      }, 20000);
      if (!response.ok) throw new Error('capture failed');
      await dispatchLeadSubmitted({
        lead_type: 'first_time_buyer',
        form_name: form.getAttribute('name') || 'first-time-buyer',
        form_id: form.id,
        inquiry_id: form.querySelector('[name="inquiry_id"]')?.value || ''
      }, { waitForTags: true, scenarioSubmit: false });
      window.location.href = form.getAttribute('action') || '/thank-you';
    } catch (_) {
      form.dataset.sending = 'false';
      if (button) {
        button.disabled = false;
        button.textContent = originalLabel;
      }
      showQuickContactError(form);
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootSite);
} else {
  bootSite();
}

function initMortgageAssistant() {
  if (document.querySelector('script[data-mortgage-assistant]')) return;
  var script = document.createElement('script');
  script.src = '/assistant-widget.js?v=20261101-ga4-lead';
  script.defer = true;
  script.dataset.mortgageAssistant = 'true';
  document.head.appendChild(script);
}

function scheduleMortgageAssistant() {
  if (window.__styerAssistantScheduled) return;
  window.__styerAssistantScheduled = true;
  var started = false;
  function start() {
    if (started) return;
    started = true;
    initMortgageAssistant();
  }
  ['pointerdown', 'keydown', 'scroll'].forEach(function (eventName) {
    window.addEventListener(eventName, start, { once: true, passive: true });
  });
  window.addEventListener('load', function () {
    var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 4000); };
    idle(start, { timeout: 5000 });
  }, { once: true });
}

function initCityToggle() {
  var btn = document.getElementById('show-all-cities');
  var overflow = document.getElementById('city-cards-overflow');
  if (!btn || !overflow) return;
  btn.addEventListener('click', function () {
    var hidden = overflow.style.display === 'none';
    overflow.style.display = hidden ? '' : 'none';
    btn.innerHTML = hidden ? 'Show Fewer Cities &uarr;' : 'Show All 24 Cities &darr;';
  });
}

// ========================================================================
// PHONE CLICK TRACKING
// Global delegated listener — fires for every tel: link click on any page
// ========================================================================
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="tel:"]');
  if (link) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'phone_click',
      page_path: window.location.pathname,
      page_location: window.location.origin + window.location.pathname
    });
  }
});

// First and last name boxes: keep the hidden "name" field current so every
// existing submit handler and the backup copy still receive a full name.
(function () {
  function sync(wrap) {
    var full = wrap.querySelector('input[data-full-name]');
    if (!full) return;
    var first = wrap.querySelector('input[name="first_name"]');
    var last = wrap.querySelector('input[name="last_name"]');
    full.value = ((first ? first.value : '') + ' ' + (last ? last.value : '')).trim();
  }
  function syncAll(root) { root.querySelectorAll('.name-split').forEach(sync); }
  ['input', 'change'].forEach(function (type) {
    document.addEventListener(type, function (event) {
      var wrap = event.target.closest && event.target.closest('.name-split');
      if (wrap) sync(wrap);
    }, true);
  });
  document.addEventListener('submit', function (event) { syncAll(event.target); }, true);
  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('button, input[type="submit"]');
    if (button && button.form) syncAll(button.form);
  }, true);
})();


// 2026-11-17: on phones, long homepage sections open partly with a
// "Show more" button. Content stays in the page for readers and crawlers.
(function () {
  if (!document.body || !document.body.classList.contains('simple-home')) return;
  if (!window.matchMedia || !window.matchMedia('(max-width: 767px)').matches) return;
  function setup() {
    ['how-it-works', 'why-adam', 'programs', 'about-adam'].forEach(function (id) {
      var section = document.getElementById(id);
      if (!section) return;
      var body = section.querySelector(':scope > .container, :scope > div') || section.firstElementChild;
      if (!body || body.classList.contains('m-collapsible') || body.scrollHeight < 560) return;
      body.classList.add('m-collapsible');
      if (!body.id) body.id = id + '-more';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'm-more-btn';
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-controls', body.id);
      btn.textContent = 'Show more';
      btn.addEventListener('click', function () {
        var open = body.classList.toggle('is-expanded');
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? 'Show less' : 'Show more';
        if (!open) section.scrollIntoView({ block: 'start' });
      });
      body.insertAdjacentElement('afterend', btn);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
