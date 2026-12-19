import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const fields = readFileSync(new URL('./loan-inquiry-fields.html', import.meta.url), 'utf8').trimEnd();
const retiredPages = JSON.parse(readFileSync(new URL('./retired-pages.json', import.meta.url), 'utf8'));
const check = process.argv.includes('--check');
const pages = ['.', 'loans', 'resources/detailed-guides'].flatMap(directory =>
  readdirSync(directory).filter(file => file.endsWith('.html'))
    .map(file => directory === '.' ? file : `${directory}/${file}`)
).filter(file => !Object.hasOwn(retiredPages, `/${file}`));
const quickForm = /<form\b(?=[^>]*\bdata-quick-form="true")[^>]*>[\s\S]*?<\/form>/g;
const fieldset = /<fieldset\b(?=[^>]*\bdata-journey-step="2")[^>]*>[\s\S]*?<\/fieldset>/;
let formCount = 0;
let closingCount = 0;

for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  const main = html.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0];
  if (!main) continue;

  // Custom worksheets use the loan layout but do not share quick-form fields.
  if (/\b(?:statewide-loan-guide|loan-program-layout)\b/.test(main.split('>')[0]) || main.includes('data-quick-form="true"')) {
    if (!/<script\b[^>]*src="\/assets\/utm\.js(?:\?[^"]*)?"/.test(html)) {
      throw new Error(`${page} is missing the campaign attribution script.`);
    }
    const target = main.indexOf('id="next-step"');
    const inquiry = main.slice(target);
    const prior = main.slice(0, target);
    if (target < 0 || !/<\/h1>\s*<p\b/.test(prior) ||
        !/<h2\b[\s\S]*?<\/h2>[\s\S]*?id="faq"/.test(prior) ||
        !/id="pilot-contact-heading"[\s\S]*?<form\b/.test(inquiry) ||
        (main.match(/id="next-step"/g) || []).length !== 1 ||
        (inquiry.match(/<form\b/g) || []).length !== 1 ||
        /<\/form>[\s\S]*?<(?:h2|section)\b/i.test(inquiry) ||
        !/href="#next-step"/.test(prior) ||
        (prior.includes('href="#quick-options"') && !inquiry.includes('id="quick-options"')) ||
        (prior.match(/href="#(?:next-step|quick-options)"/g) || []).length < 2 ||
        /<form\b[^>]*data-quick-form/.test(prior)) {
      throw new Error(`${page} must link to one closing inquiry section after the loan details and FAQs.`);
    }
    closingCount += 1;
  }

  const updatedMain = main.replace(quickForm, (form) => {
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

console.log(`Loan pages with a closing inquiry: ${closingCount} checked.`);
if (!formCount) throw new Error('No loan inquiry forms found.');
console.log(`Loan inquiry fields: ${formCount} forms ${check ? 'checked' : 'synced'}.`);
