const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const { checkSpam, isJunkName, isGmailDotTrick } = require('../netlify/functions/lib/spam-check');
const { handleFormPost } = require('../api/lib/form-post');

// Real bot submissions from the Dec 2026 wave.
const BOT_NAMES = [
  ['LEFdskIwUfPMSADaZ', 'lAamMShRstdDWNUWAeSfjD'],
  ['WUtfWvxzAtbubhpCVJ', 'UdPKgMsNySaqkdUqO'],
  ['MKYOUhvphaLVIISniTWrFSu', 'qCUKzSGRdZeBxXzNoFlid'],
  ['TsLpbogNshCHSiXegzbQtt', 'WxUZsYqLEpNGMZxc'],
  ['YOewPYtSWafjAFFQHxJpx', 'RVaFnIqVnPsZSmqcIUCA'],
  ['IcKDptGDyiKUVAAXJ', 'miQIovICdTkGXuWgQIgx'],
  ['pSifXtRJqlNoTpkJpfKgorK', 'nHTHsFeGUvOjtErSRfkI'],
  ['iEDzTWLOIGHrNVLLIyjE', 'aerikrjttbRVFCkK'],
];
const BOT_EMAILS = ['j.ar.bon.es5.2@gmail.com', 'h.e.i.d.e.n.t.u.b@gmail.com', 'i.l.u.me.f.e.l.02@gmail.com'];

// Real leads and real-world name shapes that must never be blocked.
const REAL_NAMES = [
  ['Brian', 'King'], ['Matthew', 'Merket'], ['Elijah', 'Simpson'], ['Hannah', 'Melotto'],
  ['Luke', 'Lonergan'], ['Jordan', 'Melendez'], ['Alex', 'Sumin'], ['Frank', 'Vacca'],
  ['Ronald', 'McDonald'], ['DeAndre', 'MacKenzie-VanDerBerg'], ['LaShonda', 'DeLaCruz'],
  ['Christopher', 'Vanderbilt-Montgomery'], ['MARYELIZABETH', 'O\'CONNELL'],
];
const REAL_EMAILS = ['homercat24@yahoo.com', 'esimpson786@gmail.com', 'john.smith@gmail.com', 'mary.ann.jones@gmail.com', 'a.b@company.co'];

test('every bot name from the spam wave is caught', () => {
  for (const [f, l] of BOT_NAMES) assert.equal(isJunkName(f, l), true, `${f} ${l}`);
});
test('real and unusual human names pass', () => {
  for (const [f, l] of REAL_NAMES) assert.equal(isJunkName(f, l), false, `${f} ${l}`);
});
test('gmail dot-trick addresses are caught, normal addresses pass', () => {
  for (const e of BOT_EMAILS) assert.equal(isGmailDotTrick(e), true, e);
  for (const e of REAL_EMAILS) assert.equal(isGmailDotTrick(e), false, e);
});
test('timing: under 3 seconds blocks, normal pace passes, missing is allowed by default', () => {
  const base = { first_name: 'Brian', last_name: 'King', email: 'homercat24@yahoo.com' };
  assert.equal(checkSpam({ ...base, form_elapsed_ms: 900 }).reason, 'too_fast');
  assert.equal(checkSpam({ ...base, form_elapsed_ms: 'abc' }).reason, 'too_fast');
  assert.equal(checkSpam({ ...base, form_elapsed_ms: 45000 }).blocked, false);
  assert.equal(checkSpam({ ...base, form_elapsed_ms: '45000' }).blocked, false);
  assert.equal(checkSpam(base).blocked, false);
});
test('REQUIRE_FORM_TIMING blocks missing timing except on no-JS paths', () => {
  const prev = process.env.REQUIRE_FORM_TIMING;
  process.env.REQUIRE_FORM_TIMING = 'true';
  try {
    const base = { first_name: 'Brian', email: 'homercat24@yahoo.com' };
    assert.equal(checkSpam(base).reason, 'missing_timing');
    assert.equal(checkSpam(base, { allowMissingTiming: true }).blocked, false);
  } finally {
    if (prev === undefined) delete process.env.REQUIRE_FORM_TIMING; else process.env.REQUIRE_FORM_TIMING = prev;
  }
});

// lead-intake end to end: spam returns success but touches nothing downstream.
const filename = path.resolve(__dirname, '../netlify/functions/lead-intake.js');
const env = { MAILCHIMP_API_KEY: 'test-us1', MAILCHIMP_BORROWER_LIST_ID: 'test-list', LOANOS_URL: 'https://loanos.example', LOANOS_AGENT_SECRET: 'test-only', N8N_WEB_LEAD_URL: 'https://automation.example' };
async function intake(body, extra = {}) {
  const calls = [];
  const context = { exports: {}, require: createRequire(filename), process: { env }, Buffer, URLSearchParams, AbortSignal,
    console: { warn() {}, error() {} },
    fetch: async (url) => { calls.push(url); return { ok: true, status: 200, json: async () => ({ captured: true, inquiry_id: 'stored-1', contact_id: 'c', task_id: 't' }) }; },
  };
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), context, { filename });
  const res = await context.exports.handler({ httpMethod: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), ...extra });
  return { ...res, calls };
}

test('lead-intake silently drops bot submissions with no LoanOS or webhook call', async () => {
  const r = await intake({ inquiry_id: 'spam-inquiry-1', first_name: 'TsLpbogNshCHSiXegzbQtt', last_name: 'WxUZsYqLEpNGMZxc', email: 'kristaharris@example.com', form_elapsed_ms: 20000 });
  assert.equal(r.statusCode, 200); assert.equal(r.calls.length, 0);
  const fast = await intake({ inquiry_id: 'spam-inquiry-2', first_name: 'Brian', email: 'b@example.com', form_elapsed_ms: 400 });
  assert.equal(fast.statusCode, 200); assert.equal(fast.calls.length, 0);
});
test('lead-intake still captures a real lead', async () => {
  const r = await intake({ inquiry_id: 'real-inquiry-1', first_name: 'Brian', last_name: 'King', email: 'homercat24@yahoo.com', form_elapsed_ms: 60000 });
  assert.equal(r.statusCode, 200); assert.ok(r.calls.some(u => u.includes('loanos.example')));
});
test('a spamChecked flag in the JSON body cannot skip the screen', async () => {
  const r = await intake({ spamChecked: true, inquiry_id: 'spam-inquiry-3', first_name: 'iEDzTWLOIGHrNVLLIyjE', email: 'x@example.com' });
  assert.equal(r.calls.length, 0);
});

test('form-backup drops bot posts before intake and the notification webhook', async () => {
  let intakeCalls = 0; let webhookCalls = 0;
  const body = new URLSearchParams({ 'form-name': 'contact', inquiry_id: 'spam-inquiry-4', name: 'pSifXtRJqlNoTpkJpfKgorK nHTHsFeGUvOjtErSRfkI', email: 'marco@example.com' }).toString();
  const res = await handleFormPost(
    { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body, url: 'https://styerteam.com/api/form-backup' },
    { intake: async () => { intakeCalls += 1; return { statusCode: 200, body: '{}' }; }, webhook: 'https://hook.example', fetch: async () => { webhookCalls += 1; return { ok: true }; } },
  );
  assert.equal(res.status, 200); assert.equal(intakeCalls, 0); assert.equal(webhookCalls, 0);
});
test('form-backup lets a no-JS human through (no timing field) and marks the intake call as screened', async () => {
  let seen;
  const body = new URLSearchParams({ 'form-name': 'contact', inquiry_id: 'real-inquiry-2', name: 'Hannah Melotto', email: 'h.melotto@melottogroup.com' }).toString();
  await handleFormPost(
    { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body, url: 'https://styerteam.com/api/form-backup' },
    { intake: async (event) => { seen = event; return { statusCode: 200, body: '{}' }; }, webhook: '' },
  );
  assert.equal(seen.spamChecked, true);
});
