const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const packager = fs.readFileSync(path.join(__dirname, '../scripts/package-public-site.mjs'));
const sharedHeader = '<header><nav><ul class="nav-links" id="tx-directory"><li><a href="/contact.html">Contact</a></li></ul></nav></header>';
const homepage = '<html><head><link href="/assets/homepage.css" rel="stylesheet"><link href="/editorial-polish.css" rel="stylesheet">' +
  '<link rel="stylesheet" href="/assets/site-navigation.css"/><script defer src="/assets/site-navigation.js"></script></head><body>' + sharedHeader + '</body></html>';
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
    // The packager copies the homepage header onto every standard page, so the fixture needs one.
    put('index.html', homepage);
    put('assets/site-navigation.css', 'header{display:block}');
    put('assets/site-navigation.js', '');
    put('editorial-polish.css', 'body{color:black}');
    put('dashboard.html', 'PRIVATE');
    put('.env', 'PRIVATE');
    put('local-draft.html', 'UNREVIEWED');
    execFileSync('git', ['init', '-q'], { cwd: root });
    execFileSync('git', ['add', 'index.html', 'dashboard.html', '.env', 'assets/homepage.css', 'assets/site-navigation.css', 'assets/site-navigation.js'], { cwd: root });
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
  put('index.html', homepage.replace('</head>', '<script defer src="/missing.js?v=1"></script></head>'));
  const result = run();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Public asset missing from package/);
}));
test('standard pages receive the homepage header and logo-only headers are preserved', () => fixture(({root, put, run}) => {
  const oldHeader = '<header><nav><ul class="nav-links"><li><a href="/old.html">Old menu</a></li></ul></nav></header>';
  const logoOnly = '<html><head></head><body><header class="lp-header"><a href="/">Logo</a></header></body></html>';
  put('products.html', '<html><head></head><body>' + oldHeader + '</body></html>');
  put('thank-you.html', logoOnly);
  execFileSync('git', ['add', 'products.html', 'thank-you.html'], { cwd: root });

  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const published = name => fs.readFileSync(path.join(root, '.site-dist', name), 'utf8');
  const page = published('products.html');
  assert(page.includes('id="tx-directory"') && !page.includes('Old menu'), 'standard page keeps its old header');
  assert.equal(page.split('/assets/site-navigation.js').length, 2, 'navigation script must load exactly once');
  assert(/<body data-styer-nav/.test(page), 'standard page is not marked for the shared navigation');
  assert(published('thank-you.html').includes('class="lp-header"') && !published('thank-you.html').includes('tx-directory'));
}));
