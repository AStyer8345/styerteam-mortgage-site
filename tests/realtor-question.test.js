const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { handleFormPost } = require('../api/lib/form-post');

test('agent questions accept email only, skip marketing and require a separate preview receipt', async t => {
  const html = fs.readFileSync('realtors.html','utf8');
  const form = html.match(/<form name="realtor-question"[\s\S]*?<\/form>/)[0];
  assert.doesNotMatch(form, /name="(?:phone|marketing_opt_in|sms_opt_in)"/);
  const fields = Object.fromEntries([...form.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]*)"/g)].map(m => m.slice(1)));
  Object.assign(fields, { email:'example@example.org', inquiry_id:'agent-question-123', situation:'Can we compare both payments?' });
  const env = { ...process.env };
  process.env = { ...env, LOANOS_URL:'https://mock.invalid', LOANOS_AGENT_SECRET:'fake',
    N8N_WEB_LEAD_URL:'https://mock.invalid/dispatch', ALLOW_PREVIEW_LIVE_LEADS:'false' };
  t.after(() => { process.env = env; });
  const calls = [];
  t.mock.method(globalThis,'fetch',async (url,options) => {
    assert(url.startsWith('https://mock.invalid/'));
    calls.push([url,JSON.parse(options.body)]);
    return Response.json({ captured:true, inquiry_id:'receipt-id-123' });
  });
  async function send(mode,changes={}) {
    process.env.VERCEL_ENV = mode;
    return handleFormPost({ method:'POST', headers:{'content-type':'application/x-www-form-urlencoded'},
      url:'https://example.invalid/', body:new URLSearchParams({...fields,...changes}).toString() },
      { webhook:'https://mock.invalid/owner-notification' });
  }
  assert.deepEqual(await (await send('preview')).json(), { success:true, captured:false, preview:true });
  assert.equal((await send('preview',{email:'invalid'})).status,400);
  assert.equal(calls.length,0);
  const result = await (await send('production')).json();
  assert.equal(result.captured,true);
  assert.equal(result.automationAccepted,true);
  assert.equal(result.mailchimp,'skipped-backup');
  assert.equal(calls.length,3);
  const payload = calls[0][1];
  assert.equal(payload.partner_role,'realtor');
  assert.equal(payload.preferred_follow_up,'Email');
  assert.equal(payload.situation,fields.situation);
  assert.equal(payload.email,fields.email);
  assert.equal(payload['form-name'],'realtor-question');
  assert.equal(payload.phone,'');
  assert.equal(calls[1][1].dispatch_inquiry_id,'receipt-id-123');
  assert.equal(calls[2][1].data.email,fields.email);
});
