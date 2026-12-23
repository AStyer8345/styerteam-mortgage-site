import fs from 'node:fs';
import path from 'node:path';
import mortgageMenuModule from '../netlify/functions/lib/mortgage-menu.js';

const { mortgageMenu, compactMortgageMenu, fallbackMortgageMenu } = mortgageMenuModule;

const root = process.cwd();
const checkOnly = process.argv.includes('--check');

const mortgageMenuOnly = process.argv.includes('--mortgage-menu');
const retiredPages = JSON.parse(fs.readFileSync(path.join(root, 'scripts/retired-pages.json'), 'utf8'));
const toolsAndGuides = '<li class="nav-has-dropdown"><a href="/calculators.html">Calculators</a><ul class="nav-dropdown"><li><a href="/resources/">Guides</a></li><li><a href="/calculators.html">All Calculators</a></li><li><a href="/dscr-calculator.html">DSCR Calculator</a></li><li><a href="/asset-depletion-calculator.html">Asset Utilization Calculator</a></li><li><a href="/bank-statement-calculator.html">Bank Statement Calculator</a></li><li><a href="/wrap-mortgage-calculator.html">WRAP Calculator</a></li><li><a href="/self-employed-mortgage-austin.html">Self-Employed Qualification Guide</a></li><li><a href="/resources/first-time-buyer-guide/">First-Time Buyer Guide</a></li><li><a href="/contact.html?goal=Refinance&loan=second-look">Compare a Mortgage Offer</a></li><li><a href="/blog.html">Articles &amp; Market Updates</a></li><li><a href="/mortgage-glossary.html">Mortgage Glossary</a></li></ul></li>';
const partners = '<li class="nav-has-dropdown"><a href="/referral-partners-self-employed-clients.html">For Partners</a><ul class="nav-dropdown"><li><a href="/realtors.html">For Realtors</a></li><li><a href="/mortgage-resources-for-cpas-texas.html">For CPAs</a></li><li><a href="/mortgage-strategies-financial-advisors-texas.html">For Financial Advisors</a></li><li><a href="/mortgage-case-studies-for-advisors-cpas.html">Partner Case Studies</a></li></ul></li>';
const about = '<li class="nav-has-dropdown"><a href="/about.html">About Adam</a><ul class="nav-dropdown"><li><a href="/about.html">Meet Adam</a></li><li><a href="/testimonials.html">Client Reviews</a></li><li><a href="/contact.html">Contact Adam</a></li></ul></li>';
const leadingItems = [toolsAndGuides, '<li><a href="/scenarios.html">Real Scenarios</a></li>', partners, about];

function htmlFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === '.git' || ['node_modules', '.netlify', '.site-dist', '.snapshots'].includes(entry.name)) return [];
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) return htmlFiles(absolute);
    return entry.isFile() && entry.name.endsWith('.html') ? [absolute] : [];
  });
}

function replaceMortgageMenu(items, megaMenu) {
  const start = items.search(/<li\b[^>]*>\s*<a href="\/products\.html">(Mortgage Options|Loan Programs)<\/a>/);
  if (start < 0) return items;
  const original = items.slice(start);
  let depth = 0;
  for (const token of original.matchAll(/<li\b[^>]*>|<\/li>/g)) {
    depth += token[0] === '</li>' ? -1 : 1;
    if (depth === 0) {
      const end = start + token.index + token[0].length;
      const menu = items.slice(start, end).includes('nav-mega-item') ? megaMenu : compactMortgageMenu;
      return items.slice(0, start) + menu + items.slice(end);
    }
  }
  throw new Error('Mortgage Options menu is missing a closing list item');
}

const changed = [];
const malformed = [];
let navigationCount = 0;

// The article builders must produce the same navigation as the existing pages.
const templateFiles = ['blog-page-builder.js', 'realtor-page-builder.js', 'page-builder.js', 'rate-page-builder.js'].map(file => 'netlify/functions/lib/' + file).map(file => path.join(root, file));
for (const file of [...htmlFiles(root), ...templateFiles]) {
  const relative = path.relative(root, file);
  if (retiredPages['/' + relative] || /^(?:_archive|run-logs|design-review|docs|audits|tasks)\//.test(relative)) continue;
  const html = fs.readFileSync(file, 'utf8');
  const navStart = html.indexOf('<ul class="nav-links"');
  if (navStart === -1) continue;
  navigationCount += 1;

  const openEnd = html.indexOf('>', navStart);
  const navEnd = html.indexOf('</nav>', openEnd);
  const listEnd = html.lastIndexOf('</ul>', navEnd);
  if (openEnd === -1 || navEnd === -1 || listEnd < openEnd) {
    malformed.push(path.relative(root, file));
    continue;
  }

  const existingItems = html.slice(openEnd + 1, listEnd);
  // package-public-site.mjs copies the shared directory to every public page.
  const hasFallback = relative !== 'index.html' && existingItems.includes('href="/one-time-close-construction-loan-texas.html"');
  const megaMenu = hasFallback ? fallbackMortgageMenu : mortgageMenu;
  if (checkOnly) {
    if (!/tel:\+15129566010/.test(existingItems)) changed.push(relative + ' (missing business phone)');
    if (replaceMortgageMenu(existingItems, megaMenu) !== existingItems) changed.push(relative + ' (stale Mortgage Options menu)');
    continue;
  }
  if (mortgageMenuOnly) {
    const updatedItems = replaceMortgageMenu(existingItems, megaMenu);
    if (updatedItems !== existingItems) {
      changed.push(relative);
      fs.writeFileSync(file, html.slice(0, openEnd + 1) + updatedItems + html.slice(listEnd));
    }
    continue;
  }
  const actionStart = existingItems.indexOf('<li class="nav-phone-li">');
  if (actionStart === -1) {
    malformed.push(path.relative(root, file));
    continue;
  }
  const rawTail = existingItems.slice(actionStart).trim();
  const tail = rawTail.replaceAll(
    '<a href="/contact.html" class="nav-cta">See My Options</a>',
    '<a href="/contact.html?goal=Purchase" class="nav-cta">See My Options</a>',
  );
  const replacement = `\n${[megaMenu, ...leadingItems].map((item) => `          ${item}`).join('\n')}\n          ${tail}\n        `;
  const updated = `${html.slice(0, openEnd + 1)}${replacement}${html.slice(listEnd)}`
    .replaceAll('<a href="/mortgage-for-business-owners-austin.html">Loan Programs</a>', '<a href="/products.html">Mortgage Options</a>')
    .replaceAll('<a href="/products.html">Loan Programs</a>', '<a href="/products.html">Mortgage Options</a>');
  if (updated === html) continue;
  changed.push(path.relative(root, file));
  if (!checkOnly) fs.writeFileSync(file, updated);
}

if (malformed.length) {
  console.error(`Malformed navigation in ${malformed.length} file(s):\n${malformed.join('\n')}`);
  process.exitCode = 1;
} else if (checkOnly && changed.length) {
  console.error(`Navigation is out of sync in ${changed.length} of ${navigationCount} file(s):\n${changed.join('\n')}`);
  process.exitCode = 1;
} else if (checkOnly) {
  console.log(`Navigation check passed for ${navigationCount} HTML files.`);
} else {
  console.log(`Synchronized navigation in ${changed.length} of ${navigationCount} HTML files.`);
}
