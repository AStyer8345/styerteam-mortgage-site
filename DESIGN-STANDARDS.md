# Design standards

Use the Texas homepage as the visual reference for new work. Preserve a page’s working controls, reading order, URLs and shared components. Make the smallest change that solves the stated problem. For an approved structural change, check every affected template and shared selector.

## Visual language

- Aim for a calm, precise financial advisory experience. Prefer readable typography, generous spacing and real Texas imagery. Avoid decorative badges, excessive card grids, competing banners and automatic carousels.
- Reuse the site’s existing styles. The homepage uses Source Serif 4 for headings, Inter for controls and body text, ink #101e2e, paper #fbf9f5 and gold #ffcd59. See assets/texas-home.css. Its selectors are scoped to the homepage. Use the shared interior styles on other pages.
- Use dark text on gold. Keep text clear of busy photography. Check contrast over the brightest crop on mobile and desktop. Use approved photos with appropriate rights, useful alternative text and explicit dimensions. Keep decorative imagery out of the accessibility tree.
- Use one clear H1 and a short opening explanation. A primary button should stand out from secondary text links. Retain the existing brand, powered-by treatment and licensing disclosures.
- Use cards only when they make options easier to compare. Keep essential information visible without hovering, flipping a card or opening multiple disclosures. Never put an expandable biography inside a second truncation control.

## Interaction and review

- Start with a 320 px viewport. Also review a typical phone, tablet and desktop. Check zoom, landscape orientation, keyboard navigation, visible focus and reduced motion. Aim for 44 px touch targets.
- Check the sticky header, menu, form errors, open disclosures, calculator output and footer. Avoid horizontal scrolling and overlays that hide actions. Allow room for a phone keyboard.
- Use native links, buttons, labels and disclosures where possible. Keep calculator values local unless the visitor intentionally requests a handoff.
- Compare screenshots and complete the main task at each size. A passing stylesheet audit alone cannot establish that a page is usable. Follow RELEASE-CHECKLIST.md.

## Loan program pages

Use the live Conventional and Bank Statement pages as visual references. Load `/css/specialty-finish.css` after the existing loan program styles. Keep the shared navigation, footer, consent and inquiry behavior. Use the navy opening section, approved local photography, gold primary action, outlined secondary action and cream summary. Check the actual image crop and text contrast at each width.

- For visual work, preserve the existing page text, headings, FAQ answers, schema, destinations, calculator behavior and forms. Limit markup changes to the approved scope. Compare against current production before release. Never refresh the content baseline to make an unapproved removal pass.
- When a relevant public guide exists, put one visible “Want to get into the weeds?” link immediately after the worked example or calculator and outside any collapsed content. Reuse the existing destination, including relevant fragments. Use the shared `st-guide` markup with a topic-specific sentence and a clear action. Keep the entire callout keyboard accessible. Preserve unrelated links. Check the guide content and destination before linking. Keep the main decision and inquiry available without opening a guide.
- Keep rental topics distinct. Use `/loans/investment.html` for a specific purchase, rental offsets, down payment and conventional versus DSCR qualification. Use `/investor-loans.html` for portfolio planning, multiple properties, cash-out and renovation exits. Preserve the two existing canonical URLs and review search data before proposing consolidation.
- Check the example, guide destination, primary action, forms and FAQ controls at 320, 390, 768 and 1440 pixels. Test shared styling against existing specialty pages. Follow the release checklist for approval and publication.
