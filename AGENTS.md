# AGENTS.md: styerteam.com

Instructions for any AI coding or writing agent (Codex, ChatGPT, Grok, Cursor, Claude) working in this repo.

## Before you write anything

1. **Read `COPY-RULES.md` in full.** It is mandatory for every page, FAQ, blog post, scenario, meta description and schema text. Short version:
   - Never write "some lenders," "varies by lender," "the lender may," "wholesale" or "independent broker." Adam finds the right capital partner. The borrower never hears about the lender market.
   - State the applicable guideline and what underwriting verifies. Never give Adam or the team authority over eligibility, income treatment, exceptions or approval. Use first person for service only.
   - No vague copy or stacked hedges. Every answer starts with the direct answer.
   - Natural, conversational language written to be quoted by AI answer engines (AEO) and to rank in search (SEO).
   - Compliant: no guarantees, no new Reg Z trigger terms, no performance claims, NMLS and Equal Housing on every page.
2. Read `CLAUDE.md` for the brand, NMLS and contact contract, and `CONTEXT.md` for current status.

## Edit in place. Never rewrite a page.

- Change the specific sentences, sections or elements you were asked to change. Never regenerate, replace or paste over a whole page or file.
- `npm run audit:content` runs in every build. It blocks the deploy if any page loses more than 20% of its words, or any heading, FAQ question or internal link, or is deleted without a redirect in `scripts/retired-pages.json`.
- If the check fails, put the content back. Only Adam can approve a removal. After he names it, run `npm run baseline:content` and commit `content-baseline.json` in the same commit.
- Only Claude Code and Codex commit to this repo. ChatGPT and Grok suggest edits; they never hand back full-file replacements.

## Don't break the site

- Never delete content, change URLs or headings, remove internal links, or change form fields or the GTM snippet.
- Change text, not HTML structure or classes.
- FAQ visible text and FAQPage JSON-LD must match word for word.

## Before you hand back work

Run `npm run audit:copy`, `npm run audit:content` and `npm run build`. All three must pass.
