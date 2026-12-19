// netlify/functions/lead-intake.js
// Durable lead ingress. LoanOS owns inquiry identity, matching, tasks and delivery state.
//
// Behavior:
//   1. Atomically captures an inquiry and delivery outbox in LoanOS.
//   2. Dispatches that outbox through n8n; tests skip all marketing.
//
// Accepts BOTH payload shapes (backward-compatible with existing site forms):
//   - legacy: { email, fname, lname, phone, tag, loan_goal, lead_source, utm_*, page_url, referrer }
//   - plan  : { email, first_name, last_name, phone, loan_goal, purchase_price, down_payment,
//               credit_score, income_type, property_use, target_city, timeline, lender_status,
//               documentation_issue, situation, page_url, form-name, utm_*, entry_referrer,
//               first_touch_*, intent, source, cta_source_page, cta_label }
//
// Accepts both application/json and application/x-www-form-urlencoded bodies.
//
// Required Netlify env vars (preserves names from subscribe-lead.js):
//   MAILCHIMP_API_KEY              — datacenter derived from key suffix, with server-prefix fallback
//   MAILCHIMP_BORROWER_LIST_ID     — list ID (no hard-coded fallback)
//   MAILCHIMP_SERVER_PREFIX        — fallback datacenter (e.g. "us1") if key has no suffix
//   LOANOS_URL                     — base URL to LoanOS (e.g. https://app.loanos.io)
//   LOANOS_AGENT_SECRET            — bearer token for /api/intake/inquiries
//   N8N_WEB_LEAD_URL               — optional override for active Web Lead Automation webhook
//   LEAD_FAILURE_ALERT_URL         — optional webhook that emails Adam when LoanOS fails to save a lead

const crypto = require("crypto");
const { qualifyLead } = require("./lib/lead-qualification");
const { checkSpam, logBlocked } = require("./lib/spam-check");

const LIST_ID   = process.env.MAILCHIMP_BORROWER_LIST_ID || "";
const _apiKey   = process.env.MAILCHIMP_API_KEY || process.env.mailchimp_api_key || "";
const DC        = (_apiKey.includes("-") ? _apiKey.split("-").pop() : null)
                  || process.env.MAILCHIMP_SERVER_PREFIX
                  || process.env.mailchimp_server_prefix
                  || "";
const API_BASE  = DC ? `https://${DC}.api.mailchimp.com/3.0` : "";

const LOANOS_URL    = process.env.LOANOS_URL || process.env.LOANOS_API_URL || "";
const LOANOS_SECRET = process.env.LOANOS_AGENT_SECRET || "";
const N8N_WEB_LEAD_URL = process.env.N8N_WEB_LEAD_URL || "https://styer.app.n8n.cloud/webhook/web-lead";
const INTERNAL_TEST_MAILBOXES = new Set(["adamstyer@gorascal.com", "adam.styerassistant@gmail.com"]);
const PREVIEW_RECEIPT_FORMS = new Set(["contact", "realtor-question", "asset-depletion-calculator", "investment-property-scenario"]);
const ADAM_NOTIFICATION_EMAIL = process.env.ADAM_NOTIFICATION_EMAIL || "adamstyer@gorascal.com";

function firstText(...values) {
  const parts = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const text = value.trim();
    if (!text || parts.some((part) => part.includes(text))) continue;
    parts.push(text.slice(0, 4000));
  }
  return parts.join("\n") || null;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin":  "https://styerteam.com",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json",
};

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: CORS_HEADERS, body: "" };
  }
  if (event.httpMethod !== "POST") {
    return respond(405, { error: "Method not allowed" });
  }

  if (Buffer.byteLength(event.body || '', 'utf8') > 65536) {
    return respond(413, { error: 'Body too large' });
  }

  let body;
  try {
    const ctype = (event.headers["content-type"] || event.headers["Content-Type"] || "").toLowerCase();
    if (ctype.includes("application/json")) {
      body = JSON.parse(event.body || "{}");
    } else {
      body = Object.fromEntries(new URLSearchParams(event.body || ""));
    }
  } catch {
    return respond(400, { error: "Invalid body" });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return respond(400, { error: 'Body must be an object' });
  }
  // Honeypot — silently succeed
  if (body["bot-field"] || body.honeypot) {
    return respond(200, { ok: true });
  }

  // Junk-name and timing screen. The form-backup path screens before calling
  // in (event.spamChecked is set in-process only; HTTP requests can't set it).
  if (!event.spamChecked) {
    const spam = checkSpam(body);
    if (spam.blocked) {
      logBlocked(spam.reason, body, "lead-intake");
      return respond(200, { ok: true });
    }
  }

  if (typeof body.email !== 'string' || body.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
    return respond(400, { error: 'Valid email required' });
  }

  // Normalize field names (plan shape + legacy shape).
  // A single `name` or `full_name` splits the same way situation-journeys.js does,
  // so the JSON copy and the raw-form backup describe the same person.
  let firstName = body.first_name ?? body["first-name"] ?? body.fname ?? "";
  let lastName  = body.last_name  ?? body["last-name"]  ?? body.lname ?? "";
  if (!String(firstName).trim()) {
    const source = body.name || body.full_name || "";
    if (String(source).trim()) {
      const parts = String(source).trim().split(/\s+/);
      firstName = parts.shift() || "";
      lastName = parts.join(" ");
    }
  }
  const email      = (body.email || "").toLowerCase().trim();
  const phone      = body.phone ?? "";
  const loanGoal   = body.loan_goal ?? body.loan_type ?? body.goal ?? "";
  const tag        = body.tag ?? (loanGoal ? `goal-${loanGoal}` : "web-lead");
  const leadSource = body.lead_source ?? "Website";
  const formName   = body["form-name"] ?? body.form_name ?? "unknown";

  if (!email) {
    return respond(400, { error: "email required" });
  }

  // Vercel preview and development share production secrets. Sandbox those
  // deploys unless someone explicitly opts in. Unset VERCEL_ENV (Netlify
  // production) and VERCEL_ENV=production keep the live path.
  const vercelEnv = process.env.VERCEL_ENV || "";
  const previewSandbox = vercelEnv !== "" && vercelEnv !== "production" && process.env.ALLOW_PREVIEW_LIVE_LEADS !== "true";
  const requestedTest = body.test_mode === true || body.test_mode === "true";
  const isTest = previewSandbox || requestedTest;
  const inquiryId = String(body.inquiry_id || "");
  if (!/^[A-Za-z0-9:_-]{8,200}$/.test(inquiryId)) return respond(400, { error: "A stable inquiry_id is required" });

  if (isTest && !INTERNAL_TEST_MAILBOXES.has(email)) {
    if (previewSandbox && PREVIEW_RECEIPT_FORMS.has(formName)) {
      return respond(200, { success: true, captured: false, preview: true });
    }
    return respond(400, { error: "Test mode requires a verified internal mailbox" });
  }

  const leadPayload = {
    inquiryId, isTest, parentInquiryId: body.parent_inquiry_id || null,
    firstName, lastName, email, phone,
    loanGoal, leadSource, formName,
    purchasePrice: body.purchase_price ?? null,
    propertyValue: body.property_value ?? null,
    loanAmount:    body.loan_amount ?? null,
    downPayment:   body.down_payment ?? null,
    householdIncome: body.household_income ?? null,
    creditScore:   body.credit_score ?? null,
    incomeType:    body.income_type ?? body.employment_type ?? null,
    propertyUse:   body.property_use ?? null,
    propertyType:  body.property_type ?? null,
    underContract: body.under_contract ?? null,
    targetCity:    body.target_city ?? body.property_location ?? null,
    timeline:      body.timeline ?? null,
    lenderStatus:  body.lender_status ?? null,
    documentationIssue: body.documentation_issue ?? null,
    situation:     firstText(body.situation, body.notes, body.message),
    tcpaConsent:   body.tcpa_consent ?? null,
    smsOptIn:      body.sms_opt_in ?? null,
    sourcePage:    body.page_url ?? body.source_page ?? null,
    utmSource:     body.utm_source ?? null,
    utmMedium:     body.utm_medium ?? null,
    utmCampaign:   body.utm_campaign ?? null,
    utmTerm:       body.utm_term ?? null,
    utmContent:    body.utm_content ?? null,
    entryReferrer: body.entry_referrer ?? body.referrer ?? null,
    firstTouchPage: body.first_touch_page ?? null,
    firstTouchReferrer: body.first_touch_referrer ?? null,
    firstTouchAt: body.first_touch_at ?? null,
    firstTouchSource: body.first_touch_source ?? null,
    selfReportedSource: typeof body.self_reported_source === "string" ? body.self_reported_source.trim().slice(0, 100) : null,
    firstTouchUtmSource: body.first_touch_utm_source ?? null,
    firstTouchUtmMedium: body.first_touch_utm_medium ?? null,
    firstTouchUtmCampaign: body.first_touch_utm_campaign ?? null,
    firstTouchUtmTerm: body.first_touch_utm_term ?? null,
    firstTouchUtmContent: body.first_touch_utm_content ?? null,
    intent: body.intent ?? null,
    attributionSource: body.source ?? null,
    ctaSourcePage: body.cta_source_page ?? null,
    ctaLabel: body.cta_label ?? null,
    audienceType:  body.audience_type ?? null,
    partnerRole:   body.partner_role ?? null,
    scenarioCategory: body.scenario_category ?? null,
    propertyState: body.property_state ?? null,
    assistantMode: body.assistant_mode ?? null,
    clientGoal:    body.client_goal ?? null,
    includeReferrerInFollowUp: body.include_referrer_in_follow_up ?? null,
    preferredFollowUp: body.preferred_follow_up ?? null,
    notificationEmail: ADAM_NOTIFICATION_EMAIL,
  };
  const qualification = qualifyLead({ ...body, ...leadPayload });
  leadPayload.qualificationTier = qualification.tier;
  leadPayload.qualificationScore = qualification.score;

  // Persist contact matching, task and outbox atomically before any alert.
  let captured;
  try { captured = await createLoanosContact(leadPayload); }
  catch (error) {
    console.error("[lead-intake] LoanOS capture failed", { upstreamStatus: error.status ?? null, reason: error.code ?? "network_error" });
    // LoanOS did not save this lead. Send the contact details straight to the
    // backup alert so the request is not lost. A quarantined lead is already
    // stored in LoanOS for review, and test or preview traffic never alerts.
    if (!isTest && error.code !== "quarantined") {
      await sendMissedLeadAlert({
        inquiry_id: inquiryId, name: [firstName, lastName].filter(Boolean).join(" "), email, phone,
        loan_type: loanGoal || "", preferred_follow_up: body.preferred_follow_up || "",
        message: String(firstText(body.situation, body.notes, body.message) || "").slice(0, 2000),
        page_url: body.page_url || body.source_page || "", source: body.source || leadSource || "",
        reason: `${error.code ?? "network_error"}${error.status ? " (HTTP " + error.status + ")" : ""}`,
        created_at: new Date().toISOString(),
      });
    }
    return respond(502, { success: false, captured: false, ownerNotified: null, error: "Inquiry capture unavailable; retry with the same inquiry ID" });
  }
  // Requested scenario contact is separate from optional marketing enrollment.
  // Preserve an existing unsubscribe; a duplicate inquiry cannot enroll twice.
  // The raw-form backup sets this header. It still dispatches the web-lead
  // webhook, because either copy may be the one LoanOS accepts.
  const backupCapture = event.headers["x-styer-internal-backup"] === "1" || event.headers["X-Styer-Internal-Backup"] === "1";
  const sendTestLeads = process.env.N8N_SEND_TEST_LEADS === "true";
  const skipN8n = previewSandbox || (isTest && !sendTestLeads);
  const marketingAllowed = !backupCapture && (body.marketing_opt_in === true || body.marketing_opt_in === "on") && !captured.duplicate;
  const [marketing, delivery] = await Promise.allSettled([
    isTest || !marketingAllowed ? Promise.resolve("skipped") : addToMailchimp({ email, firstName, lastName, tag }),
    skipN8n ? Promise.resolve("skipped") : dispatchWebLead(captured.inquiry_id),
  ]);
  // Captured work remains recoverable even if the immediate dispatcher fails.
  return respond(200, { success: true, captured: true, inquiry_id: captured.inquiry_id,
    ...(previewSandbox ? { preview: true } : {}),
    contact_id: captured.contact_id, task_id: captured.task_id, duplicate: captured.duplicate,
    automationAccepted: !skipN8n && delivery.status === "fulfilled", ownerNotified: null,
    mailchimp: isTest ? "skipped-test" : backupCapture ? "skipped-backup" : !marketingAllowed ? "skipped-no-new-consent" : marketing.status === "fulfilled" ? "ok" : "failed",
    loanos: "ok", webLeadAutomation: skipN8n ? "skipped-test" : delivery.status === "fulfilled" ? "accepted" : "pending-recovery",
    qualification: { tier: qualification.tier, score: qualification.score } });
};

// Optional. Set LEAD_FAILURE_ALERT_URL to a webhook that emails Adam. It is
// called only when LoanOS fails to save a real lead, and never throws.
async function sendMissedLeadAlert(lead) {
  const url = process.env.LEAD_FAILURE_ALERT_URL || "";
  if (!url) return false;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lead),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) console.error("[lead-intake] Missed-lead alert rejected", { status: response.status });
    return response.ok;
  } catch (alertError) {
    console.error("[lead-intake] Missed-lead alert failed", { reason: alertError.name });
    return false;
  }
}

async function dispatchWebLead(inquiryId) {
  const response = await fetch(N8N_WEB_LEAD_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dispatch_inquiry_id: inquiryId }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("Delivery dispatch unavailable");
}

// ── Mailchimp ─────────────────────────────────────────────────────────────────
// List add only. No PA/DPA journey tagging — Workflow DevKit owns drip content now.
// We still apply the tag for segmentation/reporting, but it no longer fires a Journey.

async function addToMailchimp({ email, firstName, lastName, tag }) {
  if (!_apiKey || !LIST_ID || !API_BASE) {
    throw new Error("Mailchimp capture is not configured");
  }

  const authHeader = "Basic " + Buffer.from(`anystring:${_apiKey}`).toString("base64");
  const emailHash  = crypto.createHash("md5").update(email).digest("hex");

  const memberRes = await fetch(`${API_BASE}/lists/${LIST_ID}/members/${emailHash}`, {
    method: "PUT",
    headers: { Authorization: authHeader, "Content-Type": "application/json" },
    body: JSON.stringify({
      email_address: email,
      status_if_new: "subscribed",
      merge_fields:  { FNAME: firstName || "", LNAME: lastName || "" },
    }),
  });
  if (!memberRes.ok) {
    const err = await memberRes.json().catch(() => ({}));
    throw new Error(`Mailchimp PUT failed: ${err.detail || memberRes.status}`);
  }

  // Segmentation tag — no Journey tied to it anymore.
  if (tag) {
    const tagRes = await fetch(`${API_BASE}/lists/${LIST_ID}/members/${emailHash}/tags`, {
      method: "POST",
      headers: { Authorization: authHeader, "Content-Type": "application/json" },
      body: JSON.stringify({ tags: [{ name: tag, status: "active" }] }),
    });
    if (!tagRes.ok) {
      const err = await tagRes.json().catch(() => ({}));
      throw new Error(`Mailchimp tag failed: ${err.detail || tagRes.status}`);
    }
  }
}

// ── LoanOS ────────────────────────────────────────────────────────────────────

async function createLoanosContact(p) {
  if (!LOANOS_URL || !LOANOS_SECRET) {
    throw Object.assign(new Error("LoanOS capture is not configured"), { code: "missing_configuration" });
  }

  const res = await fetch(`${LOANOS_URL}/api/intake/inquiries`, {
    method: "POST",
    headers: {
      "Content-Type":  "application/json",
      "Authorization": `Bearer ${LOANOS_SECRET}`,
    },
    body: JSON.stringify({
      org_slug:       "adam-styer-mslp",
      inquiry_id: p.inquiryId,
      parent_inquiry_id: p.parentInquiryId,
      test_mode: p.isTest,
      first_name:     p.firstName,
      last_name:      p.lastName,
      email:          p.email,
      phone:          p.phone,
      loan_goal:      p.loanGoal,
      loan_type:      p.loanGoal,
      lead_source:    p.leadSource,
      referral_type:  "web_lead",
      "form-name":    p.formName,
      purchase_price: p.purchasePrice,
      property_value: p.propertyValue,
      loan_amount: p.loanAmount,
      down_payment:   p.downPayment,
      household_income: p.householdIncome,
      credit_score:   p.creditScore,
      income_type:    p.incomeType,
      property_use:   p.propertyUse,
      property_type:  p.propertyType,
      under_contract: p.underContract,
      target_city:    p.targetCity,
      timeline:       p.timeline,
      lender_status:  p.lenderStatus,
      documentation_issue: p.documentationIssue,
      situation:      p.situation,
      tcpa_consent:   p.tcpaConsent,
      sms_opt_in:     p.smsOptIn,
      source_page:    p.sourcePage,
      utm_source:     p.utmSource,
      utm_medium:     p.utmMedium,
      utm_campaign:   p.utmCampaign,
      utm_term:       p.utmTerm,
      utm_content:    p.utmContent,
      campaign:       p.utmCampaign || p.utmSource || "",
      entry_referrer: p.entryReferrer,
      referrer:       p.entryReferrer, // Backward-compatible downstream alias; not a Netlify form field.
      first_touch_page: p.firstTouchPage,
      first_touch_referrer: p.firstTouchReferrer,
      first_touch_at: p.firstTouchAt,
      first_touch_source: p.firstTouchSource,
      self_reported_source: p.selfReportedSource,
      first_touch_utm_source: p.firstTouchUtmSource,
      first_touch_utm_medium: p.firstTouchUtmMedium,
      first_touch_utm_campaign: p.firstTouchUtmCampaign,
      first_touch_utm_term: p.firstTouchUtmTerm,
      first_touch_utm_content: p.firstTouchUtmContent,
      intent: p.intent,
      source: p.attributionSource,
      cta_source_page: p.ctaSourcePage,
      cta_label: p.ctaLabel,
      audience_type:  p.audienceType,
      partner_role:   p.partnerRole,
      scenario_category: p.scenarioCategory,
      property_state: p.propertyState,
      assistant_mode: p.assistantMode,
      client_goal:    p.clientGoal,
      include_referrer_in_follow_up: p.includeReferrerInFollowUp,
      preferred_follow_up: p.preferredFollowUp,
      qualification_tier: p.qualificationTier,
      qualification_score: p.qualificationScore,
    }),
  });

  const payload = await res.json().catch(() => ({}));
  const duplicate = acceptedDuplicate(res.status, payload, p.inquiryId);
  if (duplicate) return duplicate;
  if (!res.ok) {
    throw Object.assign(new Error("LoanOS rejected capture"), { status: res.status, code: "rejected" });
  }
  if (!payload.captured || !payload.inquiry_id) throw Object.assign(new Error("Capture receipt missing"), { status: res.status, code: payload.quarantined ? "quarantined" : "missing_receipt" });
  return payload;
}

function acceptedDuplicate(status, body, inquiryId) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const stated = body.inquiry_id || body.inquiryId || null;
  if (stated && String(stated) !== String(inquiryId)) return null;
  const text = `${body.error || ""} ${body.message || ""} ${body.detail || ""} ${body.code || ""}`.toLowerCase();
  const flagged = body.duplicate === true || body.already_exists === true || /duplicate|already exists|already captured/.test(text) || (status === 409 && /conflict/.test(text));
  if (!flagged) return null;
  return {
    captured: true,
    duplicate: true,
    inquiry_id: stated || inquiryId,
    contact_id: body.contact_id || null,
    task_id: body.task_id || null,
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function respond(statusCode, body) {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) };
}
