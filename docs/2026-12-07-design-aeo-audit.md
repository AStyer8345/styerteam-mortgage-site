# Loan-page design and answer audit

December 7, 2026 · Baseline production commit `4313a06b`

This audit was reconstructed from the live-source baseline and the rollout brief. It records the findings for the 13 pages in the rollout.

| Baseline finding | Rollout check |
| --- | --- |
| All 13 pages had a short contact form before their first educational section. | Move the same form to a sticky desktop sidebar and below the first educational section on mobile. |
| Eleven pages also had a second intake form. Six legacy quick-quote forms had a hidden `situation` field and no free-text control. | Keep every form and its submit contract. Place secondary forms in disclosures at the bottom of the main column. Make the six existing situation fields editable. |
| All 13 pages had FAQs, generally with the questions in disclosure summaries. | Keep the visible questions and answers, make each question an H3, and match the FAQPage data to the displayed copy. |
| Asset utilization and jumbo already had opening paragraphs specified for reuse. The remaining pages used a mix of promotional openings and later definition sections. | Put the answer first and retain the educational sections and supporting copy. |
| Generic audience, process, scenario, and resources headings were repeated across programs. | Make each heading specific to the program while retaining its section content and anchors. |

Run `python3 scripts/audit-loan-page-rollout.py` from the repository root to compare the rollout with the production baseline. The comparison treats the specified terminology removal and update dates as approved copy changes.
