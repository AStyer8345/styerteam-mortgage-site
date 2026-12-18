// Overwrite guard. Blocks any deploy where a page was gutted or rewritten from scratch,
// no matter which AI (or person) made the change.
//
// Compares every public page against content-baseline.json and fails the build if a page:
//   - disappears (unless it is listed in scripts/retired-pages.json)
//   - loses more than 20% of its visible words
//   - loses any H1/H2/H3 heading (exact text)
//   - loses any FAQ question (FAQPage JSON-LD)
//   - loses any internal link
//   - changes its <title> or meta description
//   - drops a number (a score, ratio, percentage, month count) from an existing FAQ answer
// New pages and added content always pass.
//
// Usage:
//   node scripts/audit-content-preservation.mjs           check (runs in every build)
//   node scripts/audit-content-preservation.mjs --update  accept the current pages as the new baseline
//
// --update is the approval step. Only run it after Adam has approved the removals listed by the check,
// and commit content-baseline.json in the same commit so the approval is visible in the diff.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const BASELINE = path.join(root, 'content-baseline.json');
const MAX_WORD_LOSS = 0.20;
// Same exclusions as audit-copy-rules.mjs, plus internal tooling pages that change by design.
const SKIP = ['node_modules', '.git', '.netlify', '.site-dist', '.snapshots', '_archive', 'audits',
  'design-review', '_deliverables', 'docs', 'run-logs', 'tasks', 'tests'];
const SKIP_FILES = new Set(['dashboard.html', 'ops.html', 'task-dashboard.html', 'loan-dashboard.html',
  'marketing-command-center.html', 'marketing-content.html', 'saved-analysis.html']);

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (SKIP.includes(entry.name)) return [];
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return files(file);
    if (!entry.name.endsWith('.html') || entry.name.startsWith('_') || SKIP_FILES.has(entry.name)) return [];
    return [file];
  });
}

const decode = s => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|&lsquo;/g, "'")
  .replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&mdash;|&ndash;/g, '-').replace(/&[a-z0-9#]+;/gi, ' ');
const norm = s => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ');
const text = s => decode(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

function snapshot(html) {
  // Comments, scripts and templates are invisible to visitors, so they never count as content.
  const body = (html.match(/<body[\s\S]*<\/body>/i) || [html])[0]
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, ' ');
  const visible = norm(text(body));
  const words = text(body).split(' ').filter(Boolean).length;
  const headings = [...body.matchAll(/<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi)].map(m => `h${m[1]}: ${text(m[2])}`).filter(h => h.length > 4);
  const faqs = [];
  // Numbers are what answer engines quote. Record them per question so a rewrite cannot quietly remove them.
  const facts = {};
  const walk = v => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) return v.forEach(walk);
    // Only FAQs a visitor can actually read count: the question must be in the JSON-LD AND on the page.
    if (v['@type'] === 'Question' && v.name && visible.includes(norm(text(v.name)))) {
      faqs.push(text(v.name));
      const numbers = text(v.acceptedAnswer?.text).match(/\d[\d,.]*%?/g) || [];
      facts[text(v.name)] = [...new Set(numbers.map(n => n.replace(/[.,]$/, '')))].sort();
    }
    Object.values(v).forEach(walk);
  };
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1])); } catch { /* audit:schema owns malformed JSON-LD */ }
  }
  // Same-page anchors (href="#section") count too: section menus and in-page CTAs.
  const links = [...body.matchAll(/<a\b[^>]*href=["']([^"'?]+)/gi)]
    .map(m => { const [p, frag] = m[1].trim().split('#'); return p || (frag ? '#' + frag : ''); })
    .filter(Boolean)
    .filter(h => !/^(mailto:|tel:|javascript:|sms:)/i.test(h))
    .filter(h => !/^https?:\/\//i.test(h) || /^https?:\/\/(www\.)?styerteam\.com/i.test(h))
    .map(h => h.replace(/^https?:\/\/(www\.)?styerteam\.com/i, '') || '/');
  const title = text((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]);
  const metaTag = (html.match(/<meta\b[^>]*name=["']description["'][^>]*>/i) || [''])[0];
  const description = text((metaTag.match(/content="([^"]*)"/i) || metaTag.match(/content='([^']*)'/i) || [])[1]);
  return { words, title, description, headings: [...new Set(headings)], faqs: [...new Set(faqs)], facts, links: [...new Set(links)].sort() };
}

const current = {};
for (const file of files(root)) {
  current[path.relative(root, file).split(path.sep).join('/')] = snapshot(fs.readFileSync(file, 'utf8'));
}

if (process.argv.includes('--update')) {
  const sorted = Object.fromEntries(Object.keys(current).sort().map(k => [k, current[k]]));
  fs.writeFileSync(BASELINE, JSON.stringify(sorted, null, 1) + '\n');
  console.log(`content baseline updated: ${Object.keys(sorted).length} pages`);
  process.exit(0);
}

if (!fs.existsSync(BASELINE)) {
  console.error('audit:content — content-baseline.json is missing. Run: node scripts/audit-content-preservation.mjs --update');
  process.exit(1);
}

const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
let retired = {};
try { retired = JSON.parse(fs.readFileSync(path.join(root, 'scripts/retired-pages.json'), 'utf8')); } catch { /* optional */ }

const problems = [];
for (const [page, before] of Object.entries(baseline)) {
  const now = current[page];
  if (!now) {
    if (!retired['/' + page]) problems.push(`${page}\n    page was deleted (add it to scripts/retired-pages.json with a redirect if that is intended)`);
    continue;
  }
  const issues = [];
  if (before.words > 50 && now.words < before.words * (1 - MAX_WORD_LOSS)) {
    issues.push(`lost ${Math.round((1 - now.words / before.words) * 100)}% of its words (${before.words} -> ${now.words})`);
  }
  for (const [kind, label] of [['headings', 'heading'], ['faqs', 'FAQ'], ['links', 'internal link']]) {
    const gone = before[kind].filter(x => !now[kind].includes(x));
    gone.slice(0, 8).forEach(x => issues.push(`removed ${label}: ${x}`));
    if (gone.length > 8) issues.push(`...and ${gone.length - 8} more ${label}s removed`);
  }
  // Baselines written before these checks existed have no title, description or facts yet.
  for (const key of ['title', 'description']) {
    if (before[key] && now[key] !== before[key]) issues.push(`changed ${key}: "${before[key]}" -> "${now[key]}"`);
  }
  for (const [question, numbers] of Object.entries(before.facts || {})) {
    if (!now.facts[question]) continue; // a removed question is already reported above
    const dropped = numbers.filter(n => !now.facts[question].includes(n));
    if (dropped.length) issues.push(`FAQ answer lost ${dropped.join(', ')}: ${question}`);
  }
  if (issues.length) problems.push(`${page}\n    ${issues.join('\n    ')}`);
}

const added = Object.keys(current).filter(p => !baseline[p]);
if (problems.length) {
  console.error(`\naudit:content FAILED — ${problems.length} page(s) lost or changed protected content. Nothing deploys until this is resolved.\n`);
  console.error(problems.join('\n\n'));
  console.error('\nEdit pages in place instead of rewriting them. If Adam approved these removals, run');
  console.error('  node scripts/audit-content-preservation.mjs --update');
  console.error('and commit content-baseline.json with the change.\n');
  process.exit(1);
}
console.log(`audit:content passed — ${Object.keys(baseline).length} pages intact${added.length ? `, ${added.length} new page(s) not yet in baseline` : ''}`);
