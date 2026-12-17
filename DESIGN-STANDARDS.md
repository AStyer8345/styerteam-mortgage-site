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

## Navigation and choices

Preserve the full desktop homepage navigation, gold See My Options action, separate Apply Now link and phone control. Keep the mobile menu and primary action usable together. Keep the homepage photo cards visible. Use static, independently linked choices for loan comparisons. Never nest a card or its links inside another choice. Reserve disclosures for optional detail such as FAQs, a longer biography or a detailed partner request. Give the short and detailed requests distinct purposes.
