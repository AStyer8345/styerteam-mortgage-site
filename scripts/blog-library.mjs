import fs from 'node:fs'
import assert from 'node:assert/strict'

const {posts} = JSON.parse(fs.readFileSync('blog/manifest.json', 'utf8'))
const topics = {
 stories:['stories','Real Borrower Stories','/scenarios.html','All borrower stories'],
 self:['self-employed','Self-Employed','/self-employed-mortgage-austin.html','Self-employed guide','/bank-statement-calculator.html','Bank statement calculator','/1099-only-mortgage-texas.html','1099 income','/p-and-l-mortgage-texas.html','P&L loans','/bank-statement-loans.html','Bank statement loans','/blog/2026-07-16-self-employed-income-calculation-underwriting-texas.html#guide-k-1s-and-corporations-same-idea-more-layers','K-1 income'],
 investor:['investment-property','Investment Property','/dscr-loans-texas.html','DSCR guide','/dscr-calculator.html','DSCR calculator','/loans/investment.html','Conventional rental loans','/dscr-cash-out-refinance-texas.html','Rental cash-out'],
 assets:['assets-and-jumbo','Assets and Jumbo','/asset-depletion-mortgage-texas.html','Asset utilization guide','/asset-depletion-calculator.html','Asset income calculator','/loans/jumbo.html','Jumbo loans'],
 buying:['buying-a-home','Buying a Home','/resources/first-time-buyer-guide','First-time buyer guide','/calculator-payment.html','Payment calculator'],
 bridge:['buy-before-you-sell','Buy Before You Sell','/buy-before-you-sell-austin.html','Moving before closing','/guaranteed-backup-contract-texas.html','Backup contracts'],
 refi:['refinancing-and-equity','Refinancing and Equity','/loans/refinance.html','Refinancing guide','/calculator-refinance-breakeven.html','Break-even calculator'],
 market:['market-updates','Market Updates','/calculator-affordability.html','Affordability calculator'],
 va:['va-and-military-buyers','VA and Military Buyers','/loans/va.html','VA loan guide'],
 offers:['comparing-offers','Comparing Offers','/rate-buydown-calculator.html','Rate buydown calculator'],
 personal:['adam-s-perspective',"Adam's Perspective",'/about.html','About Adam']
}
const labels={investor:'Investors & DSCR',assets:'Assets & Jumbo',va:'VA',market:'Market',buying:'Home Buying',refi:'Refinance',stories:'Borrower Stories'}
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const link=(url,title)=>'<a href="'+esc(url)+'">'+esc(title)+'</a>'
const origin='https://styerteam.com'
const seen=new Set()
posts.sort((a,b)=>b.date.localeCompare(a.date))
for(const p of posts){
 assert(/^\/[\w./-]+\.html$/.test(p.url)&&!p.url.includes('..')&&fs.existsSync('.'+p.url)&&!seen.has(p.url),p.url)
 seen.add(p.url)
 assert(p.title.trim() && p.answer?.trim() && p.topics?.length && p.topics.every(t=>Object.hasOwn(topics,t)), 'Add answer and topics to '+p.url)
 assert.equal(new Date(p.date).toISOString().slice(0,10),p.date)
}
const picks=posts.filter(p=>p.featured).sort((a,b)=>a.featured-b.featured)
assert.deepEqual(picks.map(p=>p.featured),[1,2,3])
const template=fs.readFileSync('blog.html','utf8')
const old=template.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]
const graph=JSON.parse(old)
const page=graph['@graph'].find(x=>x['@type']==='CollectionPage')
page.name='Texas Mortgage Insights'
page.author={'@id':origin+'/#adam'}
page.mainEntity={'@type':'ItemList',numberOfItems:posts.length,itemListElement:posts.map((p,i)=>({
 '@type':'ListItem',position:i+1,url:origin+p.url,name:p.title,
 item:{'@type':'Article','@id':origin+p.url+'#article',url:origin+p.url,headline:p.title,datePublished:p.date,description:p.answer}
}))}
const date=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
function row(p){
 const t=p.topics.includes('stories')?'stories':p.topics[0]
 return `<article data-tags="${p.topics.join(' ')}" data-order="${posts.indexOf(p)}">
<div class="bl-meta"><span>${esc(labels[t]||topics[t][1])}</span> <time datetime="${p.date}">${date.format(new Date(p.date))}</time></div>
<h3>${link(p.url,p.title)}</h3><p>${esc(p.answer)}</p></article>`
}
const filters=Object.entries(topics).map(([t,[id,title]])=>`<a data-filter="${t}" href="#topic-${id}">${esc(labels[t]||title)}</a>`)
const guides=Object.entries(topics).map(([t,[id,title,...links]])=>{
 const list=[]
 for(let i=0;i<links.length;i+=2)list.push(link(links[i],links[i+1]))
 return `<section data-guide="${t}" id="topic-${id}"><h2>${esc(title)}</h2><div>${list.join(' ')}</div></section>`
}).join('\n')
const body=`<div id="blog-library">
<div class="bl-intro"><div><h1>Texas Mortgage Insights</h1>
<p>Texas home loans with ${link('/about.html','Adam Styer')} · Austin, Texas</p></div>
<label hidden for="bl-search">Search ${posts.length} articles<input id="bl-search" type="search" placeholder="Try bank statements or DSCR" autocomplete="off"></label></div>
<nav id="topic-browsing" aria-label="Filter articles by topic">
<a data-filter="" href="#full-archive">All articles</a>${filters.slice(0,5).join('')}
<details id="bl-extra"><summary>More topics</summary><div>${filters.slice(5).join('')}</div></details></nav>
<section id="featured-articles"><div class="bl-line"><h2>Featured</h2>${link('/scenarios.html','Real Borrower Stories →')}</div>
<div class="bl-picks">${picks.map(row).join('\n')}</div></section>
<div id="bl-guides">${guides}</div>
<section id="full-archive"><div class="bl-line"><h2>Latest articles</h2><span role="status" id="bl-count">${posts.length} articles</span>
<button hidden id="bl-reset" type="button">Clear filters</button></div>
<div id="bl-list">${posts.filter(p=>!p.featured).map(row).join('\n')}</div>
<button hidden id="bl-more" type="button">Load more articles</button></section>
<div class="bl-end">${link('#topic-browsing','Browse topics')} ${link('#featured-articles','Featured')} ${link('#full-archive','Complete archive ('+posts.length+')')}</div>
</div>`
const output=template.replace(old,()=> '\n'+JSON.stringify(graph,null,2).replaceAll('<','\\u003c')+'\n')
 .replace(/(<main id="main">)[\s\S]*?(?=<section class="u-closing")/,(_,main)=>main+'\n'+body+'\n')
assert(output.includes(body))
if(template!==output) fs.writeFileSync('blog.html',output)
