// Enforces COPY-RULES.md on every FAQ answer (FAQPage JSON-LD).
// Fails the build if an answer uses banned lender-variance or guarantee language.
// Usage: node scripts/audit-copy-rules.mjs  (checks FAQ answers and visible page copy; fails the build on any hit)
import fs from 'node:fs';
import path from 'node:path';
import { decisionClaims } from './decision-claims.mjs';

const root = process.cwd();
const SKIP = ['node_modules', '.git', '.netlify', '.site-dist', '.snapshots', '_archive', 'audits', 'design-review', '_deliverables', 'docs'];

// Banned in FAQ answers. Keep in sync with COPY-RULES.md section 2 and 7.
const BANNED = [
  /\b(some|many|most|other|certain|several|select)\s+(wholesale\s+)?(lenders?|capital partners)\b/i,
  /\bvar(y|ies)\s+(widely\s+)?by\s+(lender|investor)\b/i,
  /\bwholesale\b/i,
  /\bindependent\s+(austin\s+|texas\s+|mortgage\s+)?broker\b/i,
  /\bthe lender may\b/i,
  /\blenders?\s+(may|might|vary|differ)\b/i,
  /\bdepending on the lender\b/i,
  /\bnever overpay\b/i,
  /\bguaranteed (approval|rates?|closing)\b/i,
  /\b(lowest|best) rate (guaranteed|in (austin|texas))\b/i,
  // Credit pulls are not a selling point. No-credit-pull / soft-pull selling is banned (COPY-RULES §3).
  /\bno\s+(hard\s+)?credit\s+(pull|check|inquiry|impact)\b/i,
  /\bsoft\s+(credit\s+)?(pull|check)\b/i,
  /\bzero\s+hard\s+credit\b/i,
  /\b(won't|will not|no)\s+(effect on|affect|hurt|touch|hit to)\s+your\s+(credit|score)\b/i,
];

// Verbatim client reviews and proper names that legitimately contain a banned word.
// Never "fix" a testimonial: quotes stay word for word.
const BODY_ALLOW = [
  'No credit pull, no document review', // describes generic pre-qualification in the how-long blog post, not Adam's process
  'Costco Wholesale',
  'shopped around with four other lenders',
  'when other lenders declined',
  'when other lenders couldn',
  'no other lender we',
  'access to many capital partners meant we got a rate',
];

// Questions whose answer must mention a banned term to define it.
const ALLOW = new Set([
  "what's a correspondent lender, and why does it matter?",
]);

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (SKIP.includes(entry.name)) return [];
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? files(file) : file.endsWith('.html') ? [file] : [];
  });
}

const strip = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const failures = [];
// Only allow an existing sentence once in its original file and context.
// Remove these entries as older pages are edited. Never expand this list.
const legacy = JSON.parse(fs.readFileSync(new URL('./legacy-decision-copy.json', import.meta.url), 'utf8'));
const seen = new Set();
function checkAuthority(text, file, location) {
  const name = path.relative(root, file).split(path.sep).join('/');
  for (const claim of decisionClaims(text)) {
    const key = JSON.stringify([name, location, claim]);
    const allowed = legacy[name]?.[claim]?.split('+') || [];
    if (!seen.has(key) && allowed.includes(location)) {
      seen.add(key);
      continue;
    }
    failures.push(`${name} (${location})\n    Attribute this decision to the guidelines or underwriting: "${claim}"`);
  }
}
const bodyHits = [];
let answers = 0;

function walk(value, file) {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) return value.forEach(v => walk(v, file));
  if (value['@type'] === 'Question') {
    const q = strip(value.name);
    const a = strip(value.acceptedAnswer && value.acceptedAnswer.text);
    answers++;
    checkAuthority(a, file, 'FAQ');
    if (!ALLOW.has(q.toLowerCase().replace(/[‘’]/g, "'"))) {
      for (const re of BANNED) {
        const m = a.match(re);
        if (m) { failures.push(`${path.relative(root, file)}\n    Q: ${q}\n    banned: "${m[0]}"`); break; }
      }
    }
  }
  Object.values(value).forEach(v => walk(v, file));
}

for (const file of files(root)) {
  const html = fs.readFileSync(file, 'utf8');
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1]), file); } catch { /* malformed JSON-LD is audit:schema's job */ }
  }
  // Page copy: every visible sentence is checked too. Allowed only inside BODY_ALLOW contexts.
  if (!/scenarios\/_TEMPLATE\.html$/.test(file)) {
    const text = strip(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' '));
    checkAuthority(text, file, 'page');
    for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
      const content = tag.match(/\bcontent="([^"]*)"/i)?.[1];
      if (content) checkAuthority(content, file, 'metadata');
    }
    for (const re of BANNED) {
      for (const m of text.matchAll(new RegExp(re.source, 'gi'))) {
        const ctx = text.slice(Math.max(0, m.index - 120), m.index + m[0].length + 120);
        if (BODY_ALLOW.some(a => ctx.includes(a))) continue;
        bodyHits.push([path.relative(root, file), m[0], ctx.trim()]);
      }
    }
  }
}

for (const [f, word, ctx] of bodyHits) failures.push(`${f}\n    page copy: "${word}" in: …${ctx}…`);
if (failures.length) {
  console.error(`COPY-RULES violation in ${failures.length} place(s) (FAQ answers or page copy). See COPY-RULES.md section 2.\n` + failures.map(f => '  ' + f).join('\n'));
  process.exit(1);
}
console.log(`audit:copy passed: ${answers} FAQ answers and all page copy checked against COPY-RULES.md`);
