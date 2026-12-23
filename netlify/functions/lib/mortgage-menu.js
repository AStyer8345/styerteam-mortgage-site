// Shared by the article builders and the navigation sync for static pages.
const columns = [
  [
    ['Self-Employed', [
      ['/self-employed-mortgage-austin.html', 'Self-Employed Mortgages'],
      ['/bank-statement-loans.html', 'Bank Statement Loans'],
      ['/1099-only-mortgage-texas.html', '1099 Income Mortgages'],
      ['/p-and-l-mortgage-texas.html', 'P&amp;L Mortgages'],
      ['/non-qm-loans.html', 'Non-QM Loan Directory'],
    ]],
  ],
  [
    ['Assets &amp; Investing', [
      ['/asset-depletion-mortgage-texas.html', 'Asset Utilization'],
      ['/loans/jumbo.html', 'Jumbo Loans'],
      ['/loans/investment.html', 'Investment Property Loans'],
      ['/dscr-loans-texas.html', 'DSCR Investor Loans'],
      ['/dscr-cash-out-refinance-texas.html', 'Rental Cash-Out Refinance'],
    ]],
  ],
  [
    ['Homeowners', [
      ['/home-equity-loans-texas.html', 'Home Equity Loans (HELOAN)'],
      ['/loans/refinance.html', 'Refinance Options'],
      ['/buy-before-you-sell-austin.html', 'Buy Before You Sell'],
      ['/reverse-mortgage-texas.html', 'Reverse Mortgages'],
    ]],
    ['Traditional Loans', [
      ['/loans/conventional.html', 'Conventional Loans'],
      ['/loans/fha.html', 'FHA Loans'],
      ['/loans/va.html', 'VA Home Loans'],
      ['/first-time-home-buyer.html', 'First-Time Home Buyers'],
      ['/resources/detailed-guides/fixed-vs-adjustable.html', 'Fixed vs. Adjustable'],
    ]],
  ],
];

const renderLinks = links => links.map(([url, label]) => `<li><a href="${url}">${label}</a></li>`).join('\n');

const renderColumn = groups => '<div class="nav-mega-col">\n' + groups.map(([heading, links], index) => {
  const spacing = index ? ' style="margin-top: 14px;"' : '';
  const items = renderLinks(links);
  return `<span class="nav-mega-title"${spacing}>${heading}</span>\n<ul>\n${items}\n</ul>`;
}).join('\n') + '\n</div>';

const renderMenu = groups => `<li class="nav-has-dropdown nav-mega-item"><a href="/products.html">Mortgage Options</a>
<div class="nav-dropdown nav-dropdown-mega">
<div class="nav-mega-grid">
${groups.map(renderColumn).join('\n')}
</div>
<div class="nav-mega-footer">
<span class="nav-mega-note">Mortgage financing across Texas.</span>
<a class="nav-mega-all" href="/products.html">View All Mortgage Options →</a>
</div>
</div>
</li>`;

const mortgageMenu = renderMenu(columns);

// Existing interior HTML has a fallback header replaced by the index.html
// header during packaging. Check those stored copies without changing their
// content baselines or putting this group in either published menu.
const fallbackColumns = columns.map(groups => [...groups]);
fallbackColumns[1].push(['Building', [
  ['/one-time-close-construction-loan-texas.html', 'One-Time-Close Construction'],
]]);
const fallbackMortgageMenu = renderMenu(fallbackColumns);

// The server-generated article templates use the compact dropdown styles.
const compactLinks = columns.flatMap(column => column.flatMap(([, links]) => links));
const compactMortgageMenu = `<li class="nav-has-dropdown"><a href="/products.html">Mortgage Options</a>
<ul class="nav-dropdown" style="max-height: 65vh; overflow-y: auto;">
${renderLinks([...compactLinks, ['/products.html', 'View All Mortgage Options']])}
</ul>
</li>`;

module.exports = { mortgageMenu, compactMortgageMenu, fallbackMortgageMenu };
