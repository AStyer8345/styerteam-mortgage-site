const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const filename = path.resolve(__dirname, '../netlify/functions/lead-intake.js');
const configured = { MAILCHIMP_API_KEY: 'test-us1', MAILCHIMP_BORROWER_LIST_ID: 'test-list', LOANOS_URL: 'https://loanos.example', LOANOS_AGENT_SECRET: 'test-only', N8N_WEB_LEAD_URL: 'https://automation.example' };

async function submit({ env = configured, failures = [], body = { inquiry_id: 'fixture-inquiry-123', email: 'fixture@example.com', first_name: 'Fixture' } } = {}) {
  const calls = [];
  const context = { exports: {}, require: createRequire(filename), process: { env }, Buffer, URLSearchParams, AbortSignal,
    console: { warn() {}, error() {} },
    fetch: async (url, options) => {
      calls.push({ url, body: JSON.parse(options.body) });
      return { ok: !failures.some(host => url.includes(host)), status: 503, json: async () => ({ captured: true, inquiry_id: 'stored-inquiry-123', contact_id: 'contact-1', task_id: 'task-1' }) };
    },
  };
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), context, { filename });
  const response = await context.exports.handler({ httpMethod: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { ...response, result: JSON.parse(response.body), calls };
}

test('unconfigured durable capture cannot report success or notify', async () => {
  const r = await submit({ env: { N8N_WEB_LEAD_URL: 'https://automation.example' } });
  assert.equal(r.statusCode, 502); assert.equal(r.result.captured, false); assert.equal(r.calls.length, 0);
});
test('capture failure stops all downstream effects', async () => {
  const r = await submit({ failures: ['loanos.example'] });
  assert.equal(r.statusCode, 502); assert.equal(r.result.captured, false); assert.equal(r.calls.length, 1);
});
test('failed immediate dispatch leaves a captured, recoverable outbox', async () => {
  const r = await submit({ failures: ['automation.example'] });
  assert.equal(r.statusCode, 200); assert.equal(r.result.captured, true);
  assert.equal(r.result.automationAccepted, false); assert.equal(r.result.webLeadAutomation, 'pending-recovery');
});
test('handoff supplies one stored inquiry ID and never claims delivered email', async () => {
  const r = await submit(); assert.equal(r.statusCode, 200); assert.equal(r.result.ownerNotified, null);
  const dispatch = r.calls.filter(c=>c.url==='https://automation.example');
  assert.equal(dispatch.length, 1); assert.deepEqual(dispatch[0].body, {dispatch_inquiry_id:'stored-inquiry-123'});
});
test('marketing failure cannot erase the stored inquiry', async () => {
  const r = await submit({ failures: ['mailchimp.com'], body: {inquiry_id:'fixture-inquiry-123',email:'fixture@example.com',marketing_opt_in:true} });
  assert.equal(r.result.captured, true); assert.equal(r.result.mailchimp, 'failed');
});
test('internal tests skip every marketing request', async () => {
  const r = await submit({body:{inquiry_id:'internal-test-1234',email:'adam.styerassistant@gmail.com',test_mode:true}});
  assert.equal(r.result.mailchimp, 'skipped-test');
  assert.equal(r.result.webLeadAutomation, 'skipped-test');
  assert.equal(r.calls.some(c=>c.url.includes('mailchimp.com')),false);
  assert.equal(r.calls.some(c=>c.url==='https://automation.example'),false);
});
test('test mode can dispatch the web-lead webhook when that env flag is set', async () => {
  const r = await submit({
    env: { ...configured, N8N_SEND_TEST_LEADS: 'true' },
    body: { inquiry_id: 'internal-test-1234', email: 'adam.styerassistant@gmail.com', test_mode: true, marketing_opt_in: true },
  });
  assert.equal(r.result.mailchimp, 'skipped-test');
  assert.equal(r.result.webLeadAutomation, 'accepted');
  assert.equal(r.calls.filter(c => c.url === 'https://automation.example').length, 1);
  assert.equal(r.calls.some(c => c.url.includes('mailchimp.com')), false);
});
test('a single name field reaches LoanOS as first and last name', async () => {
  const r = await submit({ body: { inquiry_id: 'fixture-inquiry-123', email: 'fixture@example.com', name: 'Pat Lee' } });
  const captured = r.calls.find(call => call.url.includes('/api/intake/inquiries')).body;
  assert.equal(captured.first_name, 'Pat');
  assert.equal(captured.last_name, 'Lee');
});
test('a duplicate LoanOS claim is success and still dispatches the webhook', async () => {
  const calls = [];
  const filename = path.resolve(__dirname, '../netlify/functions/lead-intake.js');
  const context = { exports: {}, require: createRequire(filename), process: { env: configured }, Buffer, URLSearchParams, AbortSignal,
    console: { warn() {}, error() {} },
    fetch: async (url, options) => {
      calls.push({ url, body: JSON.parse(options.body), signal: options.signal });
      if (String(url).includes('/api/intake/inquiries')) {
        return { ok: false, status: 409, json: async () => ({ error: 'already exists', inquiry_id: 'fixture-inquiry-123' }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    },
  };
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), context, { filename });
  const response = await context.exports.handler({
    httpMethod: 'POST',
    headers: { 'content-type': 'application/json', 'x-styer-internal-backup': '1' },
    body: JSON.stringify({ inquiry_id: 'fixture-inquiry-123', email: 'fixture@example.com', first_name: 'Pat', last_name: 'Lee' }),
  });
  const result = JSON.parse(response.body);
  assert.equal(response.statusCode, 200);
  assert.equal(result.captured, true);
  assert.equal(result.duplicate, true);
  assert.equal(result.webLeadAutomation, 'accepted');
  assert.equal(result.mailchimp, 'skipped-backup');
  const webhook = calls.find(call => call.url === 'https://automation.example');
  assert.deepEqual(webhook.body, { dispatch_inquiry_id: 'fixture-inquiry-123' });
  assert.equal(typeof webhook.signal, 'object');
});
test('test mode cannot target a borrower', async () => {
  const r = await submit({body:{inquiry_id:'internal-test-1234',email:'borrower@example.com',test_mode:true}});
  assert.equal(r.statusCode,400); assert.equal(r.calls.length,0);
});
test('explicit marketing consent does not overwrite an existing Mailchimp unsubscribe', async () => {
  const r = await submit({body:{inquiry_id:'fixture-inquiry-123',email:'fixture@example.com',marketing_opt_in:true}});
  const member = r.calls.find(c => c.url.includes('/members/') && !c.url.endsWith('/tags'));
  assert.equal(member.body.status_if_new, 'subscribed');
  assert.equal(Object.hasOwn(member.body, 'status'), false);
});
test('honeypot exits without calling any external service', async () => {
  const r = await submit({ body: { email: 'fixture@example.com', 'bot-field': 'filled' } });
  assert.equal(r.statusCode, 200);
  assert.equal(r.calls.length, 0);
});

test('scenario contact without marketing consent never enrolls a borrower', async()=>{const r=await submit();assert.equal(r.result.mailchimp,'skipped-no-new-consent');assert.equal(r.calls.some(c=>c.url.includes('mailchimp.com')),false);});

test('authoritative capture retains independent self-reported discovery without changing automatic source or inquiry identity', async () => {
  for (const answer of ['', 'Gemini']) {
    const r = await submit({ body: { inquiry_id: 'fixture-inquiry-source-123', email: 'fixture@example.invalid', self_reported_source: answer, first_touch_source: 'google', source: 'homepage_options', situation: 'Asset qualification question' } });
    assert.equal(r.statusCode, 200);
    const captured = r.calls.find(call => call.url.includes('/api/intake/inquiries')).body;
    assert.equal(captured.self_reported_source, answer);
    assert.equal(captured.first_touch_source, 'google');
    assert.equal(captured.source, 'homepage_options');
    assert.equal(captured.situation, 'Asset qualification question');
    assert.equal(captured.inquiry_id, 'fixture-inquiry-source-123');
  }
});

for (const body of [null, [], { email: 42 }, { email: 'invalid' }, { email: 'a@example.com', situation: 'x'.repeat(65536) }]) {
  test('invalid lead input is rejected before external requests: ' + JSON.stringify(body).slice(0,60), async () => {
    const r = await submit({ body });
    assert.ok([400, 413].includes(r.statusCode));
    assert.equal(r.calls.length, 0);
  });
}


test('preview validates both affected forms without forwarding ordinary email addresses', async () => {
  for (const formName of ['contact', 'asset-depletion-calculator']) {
    const r = await submit({
      env: { ...configured, VERCEL_ENV: 'preview', N8N_SEND_TEST_LEADS: 'true' },
      body: { inquiry_id: 'fixture-inquiry-123', email: 'fixture@example.com', 'form-name': formName },
    });
    assert.equal(r.statusCode, 200);
    assert.equal(r.result.preview, true);
    assert.equal(r.result.captured, false);
    assert.equal(r.calls.length, 0);
  }
});

test('verified internal preview tests still exercise LoanOS capture without email dispatch', async () => {
  const r = await submit({
    env: { ...configured, VERCEL_ENV: 'preview', N8N_SEND_TEST_LEADS: 'true' },
    body: { inquiry_id: 'fixture-inquiry-123', email: 'adamstyer@gorascal.com', 'form-name': 'contact' },
  });
  assert.equal(r.result.preview, true);
  assert.equal(r.result.captured, true);
  assert.equal(r.calls.length, 1);
  assert.equal(r.calls[0].body.test_mode, true);
});

// When LoanOS fails to save a real lead, the contact details go to the backup alert.
const withAlert = { ...configured, LEAD_FAILURE_ALERT_URL: 'https://backup-alert.example/hook' };
test('a lead LoanOS fails to save is sent to the backup alert', async () => {
  const r = await submit({ env: withAlert, failures: ['loanos.example'], body: { inquiry_id: 'fixture-inquiry-123', email: 'fixture@example.com', first_name: 'Fixture', phone: '5125550100', message: 'Call me', page_url: 'https://styerteam.com/contact.html' } });
  assert.equal(r.statusCode, 502); assert.equal(r.result.captured, false);
  const alerts = r.calls.filter(c => c.url === 'https://backup-alert.example/hook');
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].body.email, 'fixture@example.com');
  assert.equal(alerts[0].body.inquiry_id, 'fixture-inquiry-123');
  assert.equal(alerts[0].body.message, 'Call me');
});
test('a saved lead does not trigger the backup alert', async () => {
  const r = await submit({ env: withAlert });
  assert.equal(r.statusCode, 200);
  assert.equal(r.calls.filter(c => c.url.includes('backup-alert.example')).length, 0);
});
test('a failing backup alert never changes the response', async () => {
  const r = await submit({ env: withAlert, failures: ['loanos.example', 'backup-alert.example'] });
  assert.equal(r.statusCode, 502); assert.equal(r.result.captured, false);
});
test('test-mode traffic never reaches the backup alert', async () => {
  const r = await submit({ env: withAlert, failures: ['loanos.example'], body: { inquiry_id: 'fixture-inquiry-123', email: 'fixture@example.com', test_mode: true } });
  assert.equal(r.calls.filter(c => c.url.includes('backup-alert.example')).length, 0);
});
