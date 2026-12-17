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

// Keep specialty pages on the shared layout and catch broken inquiry or guide paths.
const specialties=[
  "bank-statement-loans.html",
  "self-employed-mortgage-austin.html",
  "1099-only-mortgage-texas.html",
  "p-and-l-mortgage-texas.html",
  "asset-depletion-mortgage-texas.html",
  "non-qm-loans.html",
  "dscr-loans-texas.html",
  "dscr-cash-out-refinance-texas.html",
  "investor-loans.html",
  "loans/jumbo.html",
  "home-equity-loans-texas.html",
  "one-time-close-construction-loan-texas.html",
  "reverse-mortgage-texas.html"
];
for(const path of specialties) {
 const html=read(path);
 const main=html.match(/<main\b[\s\S]*?<\/main>/)?.[0] || '';
 assert.ok(html.includes('/css/specialty.css') && html.includes('/js/specialty.js'),path+' shared assets');
 assert.equal((main.match(/data-quick-form="true"/g)||[]).length,1,path+' one inquiry');
 assert.ok(main.includes('href="#next-step"') && main.includes('id="next-step"'),path+' inquiry destination');
 const hrefs=[...main.matchAll(/href="([^"]+)"/g)].map(x=>x[1]);
 const guides=hrefs.filter(h=>/^\/(?:blog|resources\/detailed-guides)\//.test(h));
 assert.equal(new Set(guides).size,guides.length,path+' duplicate guide');
 for(const h of hrefs.filter(h=>h.startsWith('#')&&h.length>1)) assert.ok(html.includes('id="'+h.slice(1)+'"'),path+' missing '+h);
 checkFaq(path);
}
console.log('Specialty page checks passed for '+specialties.length+' pages.');
