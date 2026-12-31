# styerteam.com — Context

December 31, 2026. Adam approved publication of the AI visibility edits (audit items 1–10). Open: the 20–25% down payment range for the DSCR requirements guide is held for Go Rascal compliance. Item 11 and the jumbo table digits need facts from Adam. See CHANGELOG.md.

December 22, 2026. Audit batch 1 is pending preview approval. The shared header omits Construction. Keep the construction guide in Products and the sitemap. The homepage links to Products below the borrower cards. Preserve the pre-approval, income FAQ and mobile question routes to the shared form. The Austin rates guide has no rate widget. The rate updater still needs public rates.json for weekly comparisons. The June 14 DSCR comparison has a retained reference with an older score range, outside this batch. The glossary analytics fix is on main. Preserve the VA Loan heading and its `#va` link. The three short URL redirects for self-employed mortgages, DSCR loans and the payment calculator are live at `313bf92d`. The separate investigation of Meta image requests ending in `/null` found no recurrence after December 10 through the December 21 morning check. Those paths are unchanged.

Current state only. Replace, don't append. Updated December 22, 2026. Adam approved the homepage cards and loan inquiry layout for publication. Each homepage borrower card opens one guide. All 23 loan pages, including the custom construction worksheet, place their inquiry forms after the FAQs, with an early and a mid-page link to each form. Keep the separate homepage income FAQ link pointed at the homepage form. The Austin-area guide cites a 2026 estimate for a new aerobic septic installation in Bastrop County. Keep the EPA inspection guidance alongside the local cost reference. The public build uses the index.html header on all pages with standard navigation. Edit the shared menu in index.html and assets/site-navigation.css and .js. Keep the navigation source audit in sync. The partner hub uses the professional-client-scenario LoanOS intake, a mobile question panel and a six-page fillable guide with QR links and calculators. The Texas homepage opens with “Your Income Is Complicated. Getting a Mortgage Doesn’t Have to Be.” and a linked review bar. It uses a dark Loan Programs menu, full desktop navigation, visible borrower cards, one statewide guide row linking to Austin, Dallas–Fort Worth, Houston and San Antonio, and no separate list of Austin suburbs. It features a single inquiry form with a required pre-approval note and an expandable biography. Dallas–Fort Worth, Houston and San Antonio guides link to that form. The live agent page includes short email questions, six scenarios, a fillable worksheet, two calculators and a linked Texas guaranteed backup contract guide. The detailed form includes the agent’s selected answers in the email summary. The live advisor page includes four local calculators, the fillable Texas guide and case links. The calculator inputs stay separate from the referral form. Latest article: Texas barndominium cash-out refinancing with bank statements.

The DSCR and K-1 guides expand the existing articles. Asset utilization, 1099 and P&L have dedicated calculation guides. Twenty loan pages use css/specialty-finish.css. Preserve one visible “Want to get into the weeds?” callout after the example or calculator on bank statement, self-employed/K-1, DSCR, asset utilization, 1099, P&L, Conventional, VA, FHA, Refinance, First-Time Buyer, Buy Before You Sell and Investment Property pages. Keep the existing contextual references and guide URLs. See [the guide workflow](SPECIALTY-GUIDE-WORKFLOW.md) and [review dates](SPECIALTY-GUIDE-TRACKER.md). The bank statement loan page links to the expanded June 30 guide below the statement period comparison. The guide explains how deposits, expenses and ownership affect qualifying income. The Texas guide to CPA mortgage letters and self-employed income includes ten short letter samples with copy and print controls, Fannie Mae references, illustrative income worksheets and printable checklists. Confirm current program rules before quoting an expense method. The professional referral form is unchanged. The site copy rule reserves first person for service. Attribute eligibility and income treatment to the applicable guidelines and underwriting. Keep the full text clickable across line breaks.

December 17 releases are live: direct answers (#138) and audit fixes (#139: desktop dropdown menus, session-scoped lead source, realtor form attribution, advisor consent, redirects, stronger audit:content). Published December 18 (#140): direct FAQ answers in the 1099, P&L, asset utilization, refinance and FHA-vs-conventional guides. Branch `claude/lead-safety-1218` (preview only until Adam approves): LoanOS-failure backup alert (`LEAD_FAILURE_ALERT_URL`, n8n workflow MiwO09QXSSWrcvOs), form funnel events, 680 bank statement score and 2026–2027 FHA limit labels. Still open: `/api/subscribe-lead`, compliance questions for Go Rascal, 2027 FHA county limits in dated guides.

## Read this first

* Start with AGENTS.md. Read [DESIGN-STANDARDS.md](DESIGN-STANDARDS.md), [MARKETING-STANDARDS.md](MARKETING-STANDARDS.md), [SEO-AEO-STANDARDS.md](SEO-AEO-STANDARDS.md), [RELEASE-CHECKLIST.md](RELEASE-CHECKLIST.md) before editing. Apply them to the requested scope. COPY-RULES.md controls financial wording and compliance.

* **Read `COPY-RULES.md` before writing any copy.** No "some lenders," "varies by lender," "wholesale" or "independent broker." Answer-first natural language for AEO and SEO. `npm run audit:copy` runs inside the build and fails on a banned phrase in any FAQ answer.
* **Edit pages in place; never rewrite a whole page.** `npm run audit:content` (in the build) blocks any deploy where a page loses >20% of its words, a heading, an FAQ question or an internal link. Removals need Adam's approval, then `npm run baseline:content` and commit `content-baseline.json`.
* Do NOT read or use GOALS.md, or anything in `_archive/`. Outdated.
* Do not push to production or merge into the production branch without Adam's approval. Keep QA out of production lead intake.
* Preserve unrelated work, including the separate DSCR hub branch. Check GitHub for current status before integrating.

## What the site is

Mortgage website for Adam Styer, Senior Loan Officer, NMLS #513013, licensed in Texas only. Focus: self-employed and non-QM lending, including DSCR.

* Live domain: https://styerteam.com
* Company: Go Rascal Inc., Company NMLS #2072896. Corporate office: 185 Wythe Ave, Suite A2, Brooklyn, NY 11249.
* Austin office: 7600 N Capital of Texas Hwy, Suite 230, #105, Austin, TX 78731.
* Public name: "The Styer Team, Powered by Go Rascal Inc."
* Secure application: https://gorascal.my1003app.com/513013/register, linked as "loan application" in body copy.
* Source of truth for Organization, Person, and WebSite JSON-LD: `config/business-entities.json`. Person `sameAs` includes the NMLS Consumer Access record for 513013. Do not run `scripts/sync-structured-data.py` without reviewing its diff.

## DSCR hub (December 10, 2026)

* December 22 score guidance for this preview is 660 for short-term rentals, 680 for bank statements and 660 for 1099 loans. Keep general DSCR and short-term rental scores distinct.

* `/dscr-loans-texas.html` is the Texas DSCR hub. Guideline ranges Adam confirmed: 660–680 credit floor for 1–4 units (620+ at lower LTV); 20–25% down / 75–80% purchase LTV; cash-out up to 75% LTV; ratios below 1.00 including no-ratio; prepayment options of 0, 1, 2, 3, 4, or 5 years (step-down or flat 5%). Reserves, property types beyond 1–4 units, and loan amounts vary by lender and loan size.
* `/dscr-loan-austin-tx.html` keeps Adam's Austin StoryBrand copy. Guideline numbers match the hub. Location notes stay to property taxes and local short-term rental permits, with a link to the statewide page. `/dscr-cash-out-refinance-texas.html` owns the cash-out query. The June 5 post is the BRRRR strategy spoke.
* `/blog/2026-03-31-dscr-loans-austin-tx-2026.html` is retired in `scripts/retired-pages.json` and 301s to `https://styerteam.com/dscr-loan-austin-tx.html`. Do not link to it.

## FAQ rewrite (December 10, 2026, live)

* All 906 FAQ answers on 155 pages audited. 355 rewritten answer-first, with lender-variance language and hedging removed; the rest were already clean. Visible text and FAQPage JSON-LD match. Every internal link, wrapper class and bold lead sentence was kept. Question wording (headings) unchanged.
* Check Vercel’s production domain and commit at release time. Historical deployment IDs do not establish what is live.
* Body copy (Dec 10, evening, live): 353 text blocks on 107 pages rewritten to remove "some lenders," "varies by lender," "wholesale," "independent broker" and "correspondent lender." The only matches left are verbatim client testimonials and "Costco Wholesale." `npm run audit:copy:body` now reports 9.
* Conforming limit updated to 2027 FHFA values: $855,400 one-unit; $1,095,250 / $1,323,900 / $1,645,350 for 2–4 units; high-cost ceiling $1,283,100. Bee Cave math recomputed. The Travis County FHA limit ($571,550) was left as is because sources conflict on 2027; confirm with HUD's lookup.
* Needs Adam: verify that the Lakeway testimonial ("David & Christine") is a real review. Down-payment % and payment examples on FHA, conventional, suburb and blog pages need Go Rascal compliance review.
* 28 tests were already failing before this work. None were added by it.

## Stack and release

* Static HTML / CSS / JS. Build: `node scripts/vercel-build.mjs`. Output: `.site-dist/`.
* `vercel.json` is generated by `node scripts/vercel-config.mjs` from `_redirects`, `netlify.toml`, and `scripts/retired-pages.json`. Do not edit `_redirects` or `netlify.toml` for a retired page. Do not touch `styermortgage.com` host redirects.
* Host: Vercel project `styerteam-site`. Confirm the live production branch in Vercel before any release. A push to a feature branch is a preview, not production.
* Run `CONTEXT=deploy-preview npm run build` when a build is required. A bare `npm run build` can submit URLs to IndexNow.
* No live or fake production leads during QA.

## Writing rules

* No advertised rates, APRs, payment or savings examples, closing-speed promises, or guarantees.
* Say "scenario review" or "pre-qualified." Do not say "pre-approved" unless income, assets, and credit are verified.
* Senior Loan Officer. No Founder or CEO title. No Kyber, HyperSmart, or Mortgage Solutions.
* Loans are arranged through third party lenders. Texas properties only.
