// Browser checks: every page loads without script errors and never scrolls sideways.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const types = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.html': 'text/html', '.xml': 'application/xml', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const filename = path.resolve(root, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname));
  if (!filename.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(filename, (error, data) => {
    if (error) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(filename)] || 'application/octet-stream' });
    res.end(data);
  });
});

const pages = ['/', ...fs.readdirSync(path.join(root, 'blog')).filter(f => f.endsWith('.html')).map(f => '/blog/' + f)];

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let failures = 0;
  try {
    for (const width of [360, 390, 768, 1024, 1440, 1692]) {
      for (const motion of ['no-preference', 'reduce']) {
        for (const p of pages) {
          if (p !== '/' && motion === 'reduce') continue;
          const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: motion });
          const errors = [];
          page.on('pageerror', error => errors.push(error.message));
          await page.goto(url + p, { waitUntil: 'load' });
          await page.waitForTimeout(800);
          // scroll through so lazy sections and animations start
          await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); });
          await page.waitForTimeout(300);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          const title = await page.title();
          try {
            assert.deepEqual(errors, [], `${p} at ${width}px (${motion}) threw: ${errors.join(' | ')}`);
            assert.ok(overflow <= 1, `${p} at ${width}px scrolls sideways by ${overflow}px`);
            assert.ok(title.length > 0, `${p} has no title`);
          } catch (e) { failures++; console.error('FAIL', e.message); }
          await page.close();
        }
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (failures) { console.error(`${failures} browser check(s) failed`); process.exit(1); }
  console.log(`Browser checks passed: ${pages.length} pages at 6 widths.`);
})();
