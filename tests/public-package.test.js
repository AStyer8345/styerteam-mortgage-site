const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const packager = fs.readFileSync(path.join(__dirname, '../scripts/package-public-site.mjs'));
function fixture(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'styer-package-'));
  const put = (name, value) => { const file = path.join(root, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, value); };
  try {
    put('scripts/package-public-site.mjs', packager);
    for (const name of ['optimize-homepage.mjs', 'optimize-published-assets.mjs', 'critical-css.mjs']) {
      put('scripts/' + name, fs.readFileSync(path.join(__dirname, '../scripts', name)));
    }
    put('assets/homepage.css', 'body{margin:0}');
    put('scripts/admin-paths.json', '["dashboard.html"]');
    put('scripts/retired-pages.json', '{}');
    put('scripts/public-release-files.json', '["editorial-polish.css"]');
    put('index.html', '<link href="/assets/homepage.css" rel="stylesheet"><link href="/editorial-polish.css" rel="stylesheet">');
    put('editorial-polish.css', 'body{color:black}');
    put('dashboard.html', 'PRIVATE');
    put('.env', 'PRIVATE');
    put('local-draft.html', 'UNREVIEWED');
    execFileSync('git', ['init', '-q'], { cwd: root });
    execFileSync('git', ['add', 'index.html', 'dashboard.html', '.env', 'assets/homepage.css'], { cwd: root });
    fn({ root, put, run: () => spawnSync(process.execPath, ['scripts/package-public-site.mjs'], { cwd: root, encoding: 'utf8' }) });
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
test('packages explicitly reviewed files while excluding private and unreviewed files', () => fixture(({root, run}) => {
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert(fs.existsSync(path.join(root, '.site-dist/editorial-polish.css')));
  for (const name of ['dashboard.html', '.env', 'local-draft.html', 'scripts']) assert(!fs.existsSync(path.join(root, '.site-dist', name)));
}));
test('missing release file fails before replacing an existing package', () => fixture(({root, put, run}) => {
  put('.site-dist/sentinel.txt', 'previous package');
  fs.unlinkSync(path.join(root, 'editorial-polish.css'));
  const result = run();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Required public release file/);
  assert.equal(fs.readFileSync(path.join(root, '.site-dist/sentinel.txt'), 'utf8'), 'previous package');
}));
test('unpackaged referenced assets fail the build', () => fixture(({put, run}) => {
  put('index.html', '<script defer src="/missing.js?v=1"></script>');
  const result = run();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Public asset missing from package/);
}));
test('adds Contact to the shared header once and preserves logo-only headers', () => fixture(({root, put, run}) => {
  const contact = '<li><a href="/contact.html">Contact</a></li>';
  const phone = '<li class="nav-phone-li"><a href="tel:+15129566010">Call</a></li>';
  const shared = `<header><nav><ul class="nav-links">${phone}</ul></nav></header>`;
  const withContact = shared.replace(phone, contact + phone);
  const logoOnly = shared.replace('<header>', '<header class="lp-header">');
  put('products.html', shared);
  put('about.html', withContact);
  put('thank-you.html', logoOnly);
  execFileSync('git', ['add', 'products.html', 'about.html', 'thank-you.html'], { cwd: root });

  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const published = name => fs.readFileSync(path.join(root, '.site-dist', name), 'utf8');
  assert.equal(published('products.html'), shared.replace(phone, contact + '\n' + phone));
  assert.equal(published('about.html'), withContact);
  assert.equal(published('thank-you.html'), logoOnly);
}));
