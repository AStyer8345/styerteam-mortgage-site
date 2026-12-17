// Regression checks for the reviewed Texas pages. Run alongside the site-wide copy audit.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name => readFileSync(name,'utf8');
const text = s => s.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/\s+/g,' ').trim();
const pages = ['bank-statement-loans.html','products.html','index.html','san-antonio-mortgages.html',
 'guaranteed-backup-contract-texas.html','realtors.html','mortgage-strategies-financial-advisors-texas.html',
 'referral-partners-self-employed-clients.html','houston-mortgages.html','dallas-fort-worth-mortgages.html',
 'blog/2026-06-30-bank-statement-loans-texas.html'];
for (const page of pages) {
 const html = read(page);
 const body = html.split('<body')[1].replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
 assert.doesNotMatch(text(body),/\b(?:does not|doesn['’]t|won['’]t|will not) (?:trigger|require|result in) (?:a )?(?:hard )?credit (?:check|pull|inquiry)\b/i,page+' credit check selling');
 for(const a of body.matchAll(/<a\b[^>]*href="https:\/\/calendly\.com\/[^"]*"[^>]*>([\s\S]*?)<\/a>/gi))
   assert.doesNotMatch(text(a[1]),/\b15[\s-]*min/i,page+' unverified appointment duration');
 for(const input of body.match(/<input\b[^>]*>/gi)||[])
   if(/name="(?:include_referrer_in_follow_up|tcpa_consent|marketing_opt_in|sms_opt_in|borrowerPermission)"/i.test(input))
     assert.doesNotMatch(input,/\schecked\b/i,page+' preselected permission');
}
function checkFaq(page){
 const html=read(page);
 const rendered=[...html.matchAll(/<details\b[^>]*class="[^"]*u-faq-item[^"]*"[^>]*>\s*<summary>([\s\S]*?)<\/summary>\s*<div class="[^"]*u-faq-answer">([\s\S]*?)<\/div>/g)]
   .map(m=>[text(m[1]),text(m[2])]);
 const schema=[];
 function walk(x){
  if(!x || typeof x!=='object')return;
  if(x['@type']==='Question')schema.push([text(x.name),text(x.acceptedAnswer.text)]);
  Object.values(x).forEach(walk);
 }
 for(const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi))walk(JSON.parse(m[1]));
 assert.ok(rendered.length && new Set(rendered.map(x=>x[0])).size===rendered.length,page+' missing or duplicate FAQs');
 assert.deepEqual(schema.sort(),rendered.sort(),page+' visible questions and answers must match structured data');
}
checkFaq('bank-statement-loans.html');
checkFaq('products.html');
assert.ok(!JSON.parse(read('scripts/legacy-decision-copy.json'))['bank-statement-loans.html'],'Do not restore legacy bank statement claims');
const options=read('products.html');
assert.doesNotMatch(options,/simple-flip|situation-flip|independent mortgage broker|\d+% down|down payments? from \d+%/i);
assert.equal((options.match(/<article class="option-path">/g)||[]).length,8,'Check all eight independent paths');
const home=read('index.html');
assert.match(home,/class="tx-talk">See My Options</);
assert.match(home,/data-start="letter">Start pre-approval</);
assert.doesNotMatch(home,/<nav class="site-footer-areas"/);
console.log('Borrower page checks passed for reviewed copy, FAQs, navigation and permissions.');
