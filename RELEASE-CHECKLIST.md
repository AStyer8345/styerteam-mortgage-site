# Website release checklist

Use this for each change. Record the scope, commit, checks run, exceptions and approval in the handoff. Mark irrelevant checks N/A with a reason.

## Plan and build

- [ ] Read AGENTS.md and its required references. Check the current production deployment, latest main and work in progress. Start from the latest applicable revision. Preserve other contributors’ changes and keep an identifiable rollback commit.
- [ ] Name the affected visitor, intended outcome and risk. Confirm approval for structural changes, removals or new personal details. Review the diff before updating any content baseline. Only refresh entries affected by explicitly approved changes.
- [ ] Run `CONTEXT=deploy-preview npm run build`. This includes copy, content, forms, attribution, schema, navigation, design and homepage checks. Address failures at the source. Never skip an audit to obtain a green build.
- [ ] Run relevant tests. For homepage, navigation, form or shared style changes run `npm run test:homepage` with the existing Playwright setup and installed Chrome. Set PLAYWRIGHT_MODULE or CHROME_PATH if needed. Use local assets and mocked submissions only. The browser suite is separate from the build.
- [ ] Check the preview by phone and desktop against DESIGN-STANDARDS.md. Exercise primary and secondary links, menu, review controls, disclosure text, FAQ and forms. Check general inquiry, income question and pre-approval routes. Confirm an empty note cannot submit for pre-approval. Check keyboard access and consent in both capture paths.
- [ ] For calculators, independently recompute sample results. Check blank, zero, invalid and boundary inputs, reset behavior and mobile output. Test download links, file contents, hyperlinks and fillable controls when present.
- [ ] Verify brand, licensing, canonical, structured data, crawlability, redirects, sitemap, old URLs and local links. Keep tracking and the consent flow intact. Never place personal values in analytics.

## Approval and release

- [ ] Provide a working preview for meaningful design, marketing or conversion changes. Wait for Adam’s approval before publishing. Authorization for one release does not cover future releases.
- [ ] Recheck main and the approved diff. If another change landed, integrate it without overwriting it and rerun impacted checks. Deploy the reviewed revision only. Do not promote a stale preview.
- [ ] Confirm Vercel READY, production domain assignment and matching commit. Check /api/version, changed pages, links and redirects. Distinguish deployment status from live HTTP verification.
- [ ] For intake changes, verify one unique inquiry ID, correct note and attribution, consent, duplicate prevention, failure recovery and confirmation. Use synthetic data and mocks locally. Never submit a production lead for QA. For separately authorized end-to-end checks use an approved isolated test path and internal mailboxes. Verify LoanOS capture, owner alert and customer confirmation separately. A provider receipt alone does not prove inbox delivery. Label blocked or simulated checks explicitly.
- [ ] Record production errors and unresolved items. If a critical flow breaks, stop rollout and use the last verified revision under the project’s release authority. Confirm recovery. Update CONTEXT.md and CHANGELOG.md. Report which pages changed and what remains unverified.

## Borrower page regression checks

- [ ] Run the copy audit including scripts/audit-borrower-pages.mjs. Confirm visible FAQs match JSON-LD, legacy claims stay retired, permission choices start blank and scheduling labels are accurate. Review pages outside the automated list manually.
- [ ] Compare phone and desktop screenshots to the production reference. Check every comparison card and link, both pre-approval entry points, the general question route, and professional inquiry options. Verify that a shared footer rebuild preserves statewide navigation.
- [ ] Confirm that no unrelated page baseline changed. Record actual checks and any unavailable end-to-end verification.
