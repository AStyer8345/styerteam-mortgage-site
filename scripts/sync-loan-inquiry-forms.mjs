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

for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  const main = html.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0];
  if (!main) continue;

  const updatedMain = main.replace(quickForm, (form, offset) => {
    const preceding = main.slice(0, offset);
    if (!/<\/h1>\s*<p\b/.test(preceding) ||
        !/<h2\b[^>]*>[\s\S]*?<\/h2>[\s\S]*?<\/section>[\s\S]*?id="pilot-contact-heading"/.test(preceding)) {
      throw new Error(`${page} must show a direct answer and an educational section before the loan inquiry form.`);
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
