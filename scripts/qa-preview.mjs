import { chromium } from 'playwright';

/**
 * Smoke test the production bundle (vite preview) to catch anything that only
 * works through the dev server (HMR, dev-only imports, etc.).
 * Preview is served on 6002 because the dev server owns 6000 during QA.
 */
const BASE = 'http://127.0.0.1:6002';
const errors = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});

await page.goto(`${BASE}/feed`, { waitUntil: 'networkidle' });
await page.waitForTimeout(700);

const checks = [
  ['feed renders', (await page.getByText('ฟีดชุมชน BetaSwap').count()) > 0],
  [
    'project detail renders',
    (await (async () => {
      await page.goto(`${BASE}/projects/p_pocketledger`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
      return (await page.getByText('PocketLedger').count()) > 0;
    })()),
  ],
  [
    'lazy workspace route renders',
    (await (async () => {
      await page.goto(`${BASE}/tester/progress`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(600);
      return (await page.getByText('ความก้าวหน้าและชื่อเสียง').count()) > 0;
    })()),
  ],
];

let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failed += 1;
}
console.log('CONSOLE ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
process.exit(failed || errors.length ? 1 : 0);
