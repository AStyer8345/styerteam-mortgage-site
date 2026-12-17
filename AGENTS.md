# AGENTS.md: styerteam.com

Instructions for any AI coding or writing agent (Codex, ChatGPT, Grok, Cursor, Claude) working in this repo.

Improve borrower understanding, trust, usability, qualified inquiries or search visibility. Preserve what works. Keep the page as simple as the decision allows.

## Before you write anything

1. **Read `COPY-RULES.md` in full.** It is mandatory for every page, FAQ, blog post, scenario, meta description and schema text. Short version:
   - Never write "some lenders," "varies by lender," "the lender may," "wholesale" or "independent broker." Adam finds the right capital partner. The borrower never hears about the lender market.
   - State the applicable guideline and what underwriting verifies. Never give Adam or the team authority over eligibility, income treatment, exceptions or approval. Use first person for service only.
   - No vague copy or stacked hedges. Every answer starts with the direct answer.
   - Natural, conversational language written to be quoted by AI answer engines (AEO) and to rank in search (SEO).
   - Compliant: no guarantees, no new Reg Z trigger terms, no performance claims, NMLS and Equal Housing on every page.
2. Read `CLAUDE.md` for the brand, NMLS and contact contract, and `CONTEXT.md` for current status.
3. Read [DESIGN-STANDARDS.md](DESIGN-STANDARDS.md), [MARKETING-STANDARDS.md](MARKETING-STANDARDS.md), [SEO-AEO-STANDARDS.md](SEO-AEO-STANDARDS.md), [RELEASE-CHECKLIST.md](RELEASE-CHECKLIST.md) before editing. Apply them to the requested scope. COPY-RULES.md controls financial wording and compliance.

4. For specialty mortgage guides, follow [SPECIALTY-GUIDE-WORKFLOW.md](SPECIALTY-GUIDE-WORKFLOW.md) and update [SPECIALTY-GUIDE-TRACKER.md](SPECIALTY-GUIDE-TRACKER.md). Keep lender comparisons private.

## Edit in place. Preserve unrelated work.

- Change the specific sentences, sections or elements you were asked to change. Never regenerate, replace or paste over a whole page or file.
- `npm run audit:content` runs in every build. It blocks the deploy if any page loses more than 20% of its words, or any heading, FAQ question or internal link, or is deleted without a redirect in `scripts/retired-pages.json`.
- If the check fails, put the content back. Only Adam can approve a removal. After he names it, run `npm run baseline:content` and commit `content-baseline.json` in the same commit.
- Only Claude Code and Codex commit to this repo. ChatGPT and Grok suggest edits; they never hand back full-file replacements.

## Don't break the site

- Preserve content, URLs, headings, internal links, fields, attribution, consent and GTM by default. Only change protected elements within Adam’s explicit scope. Preserve working behavior and recheck shared components.
- For copy edits preserve structure and classes. For approved design changes, update only the required markup, styles and interactions. Follow the preview and testing steps in RELEASE-CHECKLIST.md.
- FAQ visible text and FAQPage JSON-LD must match word for word.

## Before you hand back work

Run `CONTEXT=deploy-preview npm run build` including the copy, content and homepage audits. Run `npm run test:homepage` for homepage or shared UI changes. Record actual results. Show a working preview for material website changes and obtain Adam’s approval before publication.

## Before designing or revising a visitor page

Check the latest published homepage and the target page against the current main branch. Compare the header, mobile menu, primary action and footer before editing. Preserve changes published in parallel. If a live view is blocked, use the production commit, test its rendering and note the limitation. Apply these rules to previews and scheduled drafts as well as direct edits. A preview never authorizes publication.
