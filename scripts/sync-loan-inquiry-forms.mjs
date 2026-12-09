import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const fields = readFileSync(new URL('./loan-inquiry-fields.html', import.meta.url), 'utf8').trimEnd();
const retiredPages = JSON.parse(readFileSync(new URL('./retired-pages.json', import.meta.url), 'utf8'));
const check = process.argv.includes('--check');
const pages = ['.', 'loans', 'resources/detailed-guides'].flatMap(directory =>
  readdirSync(directory).filter(file => file.endsWith('.html'))
    .map(file => directory === '.' ? file : `${directory}/${file}`)
).filter(file => !Object.hasOwn(retiredPages, `/${file}`));
const quickForm = /<form\b(?=[^>]*\bdata-quick-form="true")[^>]*>[\s\S]*?<\/form>/g;
const heroInquiryPages = new Set(['non-qm-loans.html', 'investor-loans.html', 'loans/jumbo.html', 'buy-before-you-sell-austin.html']);
const fieldset = /<fieldset\b(?=[^>]*\bdata-journey-step="2")[^>]*>[\s\S]*?<\/fieldset>/;
let formCount = 0;

for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  const main = html.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0];
  if (!main) continue;

  const updatedMain = main.replace(quickForm, (form, offset) => {
    const preceding = main.slice(0, offset);
    const hasHeroInquiry = heroInquiryPages.has(page) &&
      /class="se-hero-copy"[\s\S]*?<p class="(?:hub-hero-body|se-description)">[^<]+<\/p>[\s\S]*?<section class="se-hero-form" id="next-step"/.test(preceding) &&
      /id="can-i-qualify"[\s\S]*?<h2\b[^>]*>[^<]+<\/h2>\s*(?:<\/div>\s*<div>\s*)?<p id="direct-answer">[^<]+<\/p>/.test(main.slice(offset + form.length));
    const hasProgramHeroInquiry =
      /<main\b[^>]*class="[^"]*\bloan-program-layout\b[^"]*"/.test(preceding) &&
      /class="se-hero-copy"[\s\S]*?<p class="se-description loan-program-hero-body">\s*[^<\s][\s\S]*?<\/p>[\s\S]*?<section class="se-hero-form" id="next-step"/.test(preceding) &&
      /<section\b[^>]*id="can-i-qualify"[^>]*>[\s\S]*?<h2\b[^>]*>[^<]+<\/h2>[\s\S]*?<p id="direct-answer">\s*[^<\s][\s\S]*?<\/p>/.test(main.slice(offset + form.length));
    const hasPrecedingEducation =
      /<h2\b[^>]*>[\s\S]*?<\/h2>[\s\S]*?<\/section>[\s\S]*?id="pilot-contact-heading"/.test(preceding);
    if (!/<\/h1>\s*<p\b/.test(preceding) || !(hasPrecedingEducation || hasHeroInquiry || hasProgramHeroInquiry)) {
      throw new Error(`${page} must show a direct answer and loan education alongside the hero form or before the inquiry form.`);
    }
    formCount += 1;
    if (!fieldset.test(form)) throw new Error(`${page} is missing the loan inquiry fieldset.`);
    return form.replace(fieldset, fields);
  });

  if (updatedMain !== main) {
    if (check) {
      console.error(`${page} has outdated loan inquiry fields. Run node scripts/sync-loan-inquiry-forms.mjs.`);
      process.exitCode = 1;
    } else {
      writeFileSync(page, html.replace(main, () => updatedMain));
    }
  }
}

if (!formCount) throw new Error('No loan inquiry forms found.');
console.log(`Loan inquiry fields: ${formCount} forms ${check ? 'checked' : 'synced'}.`);
