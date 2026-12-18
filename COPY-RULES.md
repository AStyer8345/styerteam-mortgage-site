# COPY-RULES.md: read this before writing anything for styerteam.com

**Every AI and every person writing copy for this site must read this file first.** That includes Claude, Claude Code, Codex, ChatGPT and Grok. It covers page copy, FAQs, blog posts, scenarios, meta descriptions, schema and assistant knowledge. If anything you're about to write breaks a rule here, the rule wins. If a request seems to require breaking a rule, stop and ask Adam.

`npm run audit:copy` enforces these rules automatically and runs inside `npm run build`. A banned phrase in any FAQ answer **or anywhere in page copy** fails the build. Verbatim client reviews are allowlisted in `scripts/audit-copy-rules.mjs`; never edit a testimonial to pass the check.

---

## 1. Who is talking

- **Adam Styer, Senior Loan Officer, NMLS #513013.** Brand: **The Styer Team, Powered by Go Rascal Inc.** Legal entity: **Go Rascal Inc.**, company NMLS **2072896**.
- Use first person for actual service, such as explaining a worksheet, collecting documents or arranging a call. For mortgage rules, follow section 2.
- Never call Adam an "independent broker" in any form.
- Lenders are **"capital partners."** Never "wholesale," "wholesale lenders" or "wholesale rates." Never name an investor or capital partner.
- The broker model is disclosed in the footer, on `about.html` and on `mortgage-broker-vs-bank.html`. It is **not** the pitch on product pages or in FAQs.

## 2. The lender rule (non-negotiable)

**The guidelines set the requirements. Underwriting applies them to the file.** This applies across the site, including professional resources, calculators, examples, FAQs, structured answers and assistant responses.

- Lead with the rule or the relevant facts. Identify the agency or program when known and state the condition that changes the answer. Verify the source. Keep program-specific rules within their scope.
- Never imply Adam or the team decides what income counts, sets an expense factor, chooses an add-back, grants an exception or approves a loan. Avoid “I can qualify you,” “we count,” “I typically add back” and similar claims, including in third person.
- Explain what the records establish. If an issue remains open, identify the document or underwriting review needed. Label assumptions and hypothetical numbers. Keep “required,” “permitted” and “subject to review” distinct.
- Keep the voice conversational. “Fannie Mae requires a Schedule C depreciation add-back” and “The program sets the minimum expense factor” are clear. Avoid generic filler like “per guidelines” when you can give the actual rule.
- Preserve genuine borrower questions, signed client reviews and sample letters written in the professional’s own voice.

**Never write in borrower-facing copy:**

| Banned | Write instead |
|---|---|
| "Some / many / most / certain / several lenders…" | Name the applicable program and explain what qualifies. |
| "Requirements vary by lender / investor / program" | Give the requirement and identify the fact or document that affects it. |
| "Depending on the lender…", "the lender may…" | State what the program permits or what underwriting must verify. |
| "wholesale," "shop dozens of lenders" | Explain the specific options worth comparing. |
| "correspondent lender" (to describe us) | Go Rascal Inc. is a mortgage broker |

## 3. No vague copy

Every sentence has to tell the reader something they can use. Delete or replace these:

- Hedge stacks: "may," "might," "generally," "typically," "subject to," "depending on," "eligibility varies," piled two or more into one answer.
- Non-answers: "It depends on the program and lender review." Say *what* it depends on and what the usual answer is.
- **Deflecting to underwriting or "the program" (banned by Adam, December 17, 2026).** Never answer a borrower's question with "underwriting can review…", "underwriting reviews…", "underwriting checks…", "the minimum comes from the program", "the qualifying threshold comes from the program" or "check the program's requirements." Those describe a process and answer nothing. Make the loan or the borrower the subject and give the number: "A bank statement loan uses 12 or 24 months of deposits." "Usually 660 to 680, and 620 works with more equity." "You'll need your operating agreement, articles and EIN." Section 2 still applies: don't write "I can qualify you" or "I count." The fix is a direct fact, not a claim that Adam decides.
- Filler: "navigate," "leverage," "seamless," "tailored solutions," "unlock," "journey."

Keep a caveat only when it's legally required or it changes the reader's decision. Then say it once, plainly.

**No credit-pull selling.** Don't write "no credit pull," "soft pull," "soft credit check," "won't affect your score" or any variation. Adam can do a soft pull, but it isn't a selling point. Don't mention credit pulls as a feature at all.

## 4. Natural language that ranks (AEO + SEO)

The goal is to be **quoted by AI answer engines** (ChatGPT, Perplexity, Google AI Overviews) and to rank in search, while sounding like a person.

- **The first sentence of every answer is the answer.** Start with "Yes," "No," "Usually," a number, or the fact itself. Answer engines quote that sentence.
- Use the words borrowers actually use: "write off most of my income," "rent doesn't cover the payment," "just sold my company."
- Be specific: months of statements, credit ranges, ratios, documents, Texas rules (50(a)(6), 80% cap, 12-day wait). Specifics are what get cited.
- One idea per sentence. Short sentences. Conversational, direct, no corporate tone.
- Work in the place name where it reads naturally ("in Austin," "Texas homestead"). Never stuff keywords.

## 5. FAQ format

- **Question:** how a borrower would type or say it.
- **Answer:** direct answer first, then one or two facts that matter, then an optional next step ("Send me…"). Aim for 40–70 words, with a hard ceiling of 90.
- **No duplicates:** one question lives on one page. Other pages link to it.
- **Sync:** the visible answer text and the `FAQPage` JSON-LD `acceptedAnswer.text` must match word for word.
- Keep every internal link that was in an answer. Links are part of the SEO.

## 6. Page copy: PAS (Problem → Agitate → Solution)

Apply MARKETING-STANDARDS.md and SEO-AEO-STANDARDS.md. Explain consequences factually without amplifying anxiety. Keep the statewide homepage opening neutral and welcoming.

Use PAS for heroes, section intros and CTAs. Not for FAQs.

- **Problem:** the borrower's situation in their words. One sentence.
- **Agitate:** what it costs them right now. One or two sentences. True and specific, with no fear tactics and no invented stats.
- **Solution:** what Adam does and the single next step.

## 7. Compliance (Go Rascal compliance has final sign-off)

- **No guarantees or absolutes:** "guaranteed," "always approve," "never overpay," "almost always approve," "best/lowest rate," "highest buying power."
- **Reg Z (12 CFR 1026.24) trigger terms:** a specific down payment amount or %, a payment amount, a number of payments or term, or a finance charge requires extra disclosures. Any rate requires the APR. Don't add new ones to marketing copy without compliance approval.
- Only advertise terms that are actually available.
- No performance claims ("we close in X days," "same-day approval") unless Adam confirms them.
- Pre-qualification starts with a **soft** credit check. Never say pre-qual requires a hard pull.
- Keep NMLS IDs, the Equal Housing Opportunity statement, licensing links and the Texas complaint notice on every page.
- Never display the raw loan application URL. Hyperlink the words "loan application."
- Never name or identify a borrower.

## 8. Don't break the site

- Do not change URLs, page topics, H1/H2/H3 headings, internal links, form names or fields, or the GTM snippet unless Adam asks.
- **Never delete content.** Rewrite it in place. If something is too technical for the main page, move it into a click-to-expand block.
- For copy-only edits preserve existing structure and classes (for example `accordion-body`). When Adam authorizes structural work, follow DESIGN-STANDARDS.md and RELEASE-CHECKLIST.md. Preserve existing functionality and shared hooks.
- Facts that go stale (conforming limits, rates, tax rates, market stats) must name their year or date.

## 9. Before you hand anything back

- [ ] Zero banned phrases from section 2. Run `npm run audit:copy`.
- [ ] Guidelines set the terms, underwriting applies them, and the loan officer helps explain and document the file. The copy audit flags common violations in new wording. Never add exemptions to `scripts/legacy-decision-copy.json`. Retire its entries as those existing pages are revised.
- [ ] Every FAQ answer opens with the direct answer.
- [ ] No answer hides behind "underwriting reviews" or "the program." If a number exists, it is in the answer.
- [ ] Natural language, short sentences, no filler.
- [ ] No content, headings, URLs or links lost.
- [ ] No guarantees, no new trigger terms, no performance claims.
- [ ] FAQ schema matches the visible text.
