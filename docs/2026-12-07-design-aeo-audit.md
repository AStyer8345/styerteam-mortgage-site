# styerteam.com — Design Simplification + AEO Audit
**Date:** 2026-12-07
**Scope:** Homepage, /bank-statement-loans, /non-qm-loans, /dscr-loans-texas, /dscr-loan-austin-tx, /self-employed-mortgage-austin, /asset-depletion-mortgage-texas, /1099-only-mortgage-texas, /investor-loans, /loans/jumbo, /about, one blog post. Review only. No code changed.

**Standing rules (do not break):** no URL changes. Keep page topics, FAQs and internal links. Cut duplicates only, never unique content. Every lead form keeps its free-text box. Never name capital partners. Never use "wholesale." Don't change GTM.

---

## 0. Cleared: the firewall is not the cause
Bot Protection was turned on around Nov 10–11, two months after the Sept 18 drop in AEO leads. Adam searched the challenged traffic for GPTBot, OAI-SearchBot, ChatGPT and Perplexity: none were challenged. The custom rule (Contact Form Protection) is log-only and applies only to form POSTs. **No firewall changes needed.**

So the drop is on-page. The findings below are the likely causes.

---

## P1 — AEO fixes (do these first)

### 1.1 The answer sits below the lead form on every money page
On every loan page, the first H2 is "Tell me a little bit about your situation," so the form comes before the definition. The opening paragraph is often a tagline, not an answer:
- /non-qm-loans: "Bank Statements. 1099s. Asset Utilization. DSCR Investor Loans."
- /1099-only-mortgage-texas: "Qualify on Gross 1099 Earnings. Flat 10% Expense Factor. No Tax Returns."
- /investor-loans: "Financing for your first Texas rental or the next property in your portfolio."

**Fix:** directly under each H1, add a 40–60 word plain answer: what the loan is, who it's for, and the one thing that makes it different. Then the "What is…" section. Then the form. Moving the form changes order only; no content is cut.
**Good model already on the site:** the opening paragraph of /asset-depletion-mortgage-texas.

### 1.2 /bank-statement-loans has no FAQ and no FAQPage schema
It's your #1 specialty page and the only money page without them. It also has no H3s, and its subheads are bold inline text.
**Fix:** add 5–6 FAQs as H3 questions with matching FAQPage JSON-LD. Turn the bold subheads ("Business statements," "Personal statements") into H3s.

### 1.3 Duplicate forms and headings
/dscr-loans-texas and /investor-loans each repeat the H2 "Tell me a little bit about your situation" twice. Most money pages have two forms.
**Fix:** one form per page, placed after the main content. Keep the free-text box.

### 1.4 Several pages compete for the same answer
- DSCR: /dscr-loans-texas, /dscr-loan-austin-tx, /investor-loans, plus 4 DSCR blog posts
- Self-employed: /self-employed-mortgage-austin and /blog/2026-04-02-self-employed-mortgage-austin-tx
- Bank statement: /bank-statement-loans and /blog/2026-06-30-bank-statement-loans-texas

AI engines pick one page to cite. When several pages say the same thing, that choice is split.
**Fix (no URL changes):** pick one "answer page" per topic. Give the others a distinct angle (Austin vs statewide vs requirements vs case study). Add a line near the top of each linking to the answer page, e.g. "Full guide: DSCR loans in Texas." **Adam to confirm** which page is the answer page for each topic.

### 1.5 "Updated" dates are missing on most money pages
Only /bank-statement-loans and the blog posts show one.
**Fix:** add a visible "Updated [date]" under the byline on every money page, plus `dateModified` in the Article schema.

### 1.6 Homepage is missing a business-level schema entity
The homepage has Person, WebSite and FAQPage, but no Organization or FinancialService. /about and /non-qm-loans have Organization.
**Fix:** add one FinancialService block (name, NMLS IDs, address, phone, `areaServed`, and `sameAs` links to the Google Business Profile, Zillow and NMLS Consumer Access) to the homepage. Reference it from other pages by `@id`.

### 1.7 Homepage FAQ questions aren't headings
**Fix:** make each question an H3. The schema is already there.

### 1.8 "At a glance" facts for each loan
Answer engines quote specifics. Add a short "At a glance" list per loan type, inside a click-to-expand block so the page doesn't read like an underwriting guide. Use typical ranges: months of statements, credit tier, reserves, LLC allowed.
⚠ **Compliance:** a specific down payment percentage is a Reg Z advertising trigger term that requires extra disclosures. Leave down payment numbers out unless compliance signs off.

---

## P2 — Design simplification

### 2.1 Color: navy and gold dominate
The most-used colors in the code: navy (#182e3e, #0b151d, #11212e, #243740) and gold (#f5c443, #c6a46c, #e6c67b, #70531f).
**Fix:** three colors total: the warm off-white #f6f4ef as background, one near-black ink for text, and one non-gold accent used only on the primary button. **Adam to pick the accent.**

### 2.2 Five design passes are stacked on top of each other
The homepage CSS mixes class prefixes `v2-`, `v3-`, `pwe-`, `modern-` and `premium-`, plus heavy `!important` overrides. Fonts are declared three ways (`--pwe-sans/serif`, `--font-primary/display`, and literal Inter / Source Serif 4).
**Fix:** one set of style tokens with one font pair (Source Serif 4 for headings, Inter for body). Delete the dead layers. This is the biggest single "looks custom, not AI-built" win.

### 2.3 Templated section headings across pages
/non-qm-loans, /1099-only-mortgage-texas, /investor-loans and /loans/jumbo all use the same H2 set: "Who This Program Is Built For," "Simple Options & 3-Step Process," "In Action: A Clear Scenario," "Explore the Details." That's a strong template signal to readers and AI.
**Fix:** rewrite those H2s as questions specific to each page (e.g. "Who qualifies for a 1099-only mortgage?"). ⚠ This changes headings, which your standing rule protects. **Needs Adam's OK.**

### 2.4 "Wholesale" appears on the jumbo page
/loans/jumbo has the H2 "Wholesale Jumbo Financing Options." That breaks the naming rule.
**Fix:** change it to "Jumbo Financing Options," or phrase it around capital partners.

### 2.5 Homepage: 12 sections down to about 7 (no unique content cut)
- The quick-start pill buttons render twice. Delete one.
- Merge "Who I help" (flip cards) with "Which loan fits" (programs table). Turn the flip cards into plain cards so the text is visible.
- Merge "How it works" and "Why work with me."
- Fold the service-area and partner sections into the footer.

### 2.6 Calls to action
About 25 on the homepage. The header has three CTAs.
**Fix:** one primary action ("Send your scenario") plus the phone number. Keep Apply Now in the header only.

### 2.7 Navigation and footer
The mega-menu has about 25 links; cut it to about 5 top-level items. Replace the 26-city footer list with one "Areas I serve" link to a page holding that list, so no links are lost.

---

## Build order for Codex
1. P1.1 + P1.3: move the answer up and the form down, one form per page (all money pages)
2. P1.2: FAQ + schema on /bank-statement-loans
3. P2.4: remove "wholesale"
4. P1.5 + P1.6 + P1.7: updated dates, FinancialService schema, FAQ headings
5. P2.2 + P2.1: CSS consolidation and the three-color palette (after Adam picks the accent)
6. P2.5–2.7: homepage sections, CTAs, nav
7. Needs Adam's decision first: P1.4 (answer page per topic), P1.8 (at-a-glance facts), P2.3 (heading rewrites)

**Verify after each step:** the page is live, GTM still fires, forms submit to /api/lead-intake, and the JSON-LD passes Google's Rich Results Test.

---

## Decisions and findings (updated 2026-12-07, later the same day)
- **Firewall:** cleared. No AI crawlers are being challenged.
- **Website leads:** forms work. Leads reach LoanOS and send "New inquiry — [Name]" alerts to adamstyer@gorascal.com, from that same address, so they're easy to miss. Bot spam has been rising since Dec 4. About 10 more leads sit in the LoanOS identity-review queue with no alert. Fix in a separate LoanOS task: a distinct sender and subject, a Gmail filter, alerts for review-queue leads, and a bot check (the bot check needs Adam's OK).
- **Approved:** rewriting the template headings.
- **Answer pages:** DSCR is /dscr-loans-texas, self-employed is /self-employed-mortgage-austin, bank statement is /bank-statement-loans.
- **Round 1 (Codex task 01):** the 3 pilot pages, the sidebar form, and Contact in the nav.
- **Round 2:** homepage (plain answer under the H1, form moved to the side/below), then the remaining money pages, the CSS and palette cleanup, and the nav and footer.
- **Accent color:** still to choose. Options: forest #2F5D50 (recommended), clay #A94A2A, oxblood #7A2E2E, sage teal #3D6B66.
- **Deploy hygiene:** production has been deploying from feature branches and local folders, not main. Run the Codex housekeeping task, then deploy only from main.
