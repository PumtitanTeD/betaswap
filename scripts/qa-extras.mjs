import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

/**
 * Secondary UI checks for features added after the main journey:
 * team assignment, early-access gating, and reporting a chat message.
 */

const BASE = 'http://127.0.0.1:6000';
const OUT = 'qa-screens';
mkdirSync(OUT, { recursive: true });

const results = [];
const errors = [];
function check(name, ok, extra = '') {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
}

const browser = await chromium.launch({ args: ['--explicitly-allowed-ports=6000'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', (err) => errors.push(`[pageerror] ${err.message}`));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`[console] ${msg.text()}`);
});

async function switchPersona(name) {
  await page.getByLabel('เมนูโปรไฟล์').click();
  await page.getByRole('menuitem', { name: new RegExp(name) }).click();
  await page.waitForTimeout(250);
}

/* Fresh seed */
await page.goto(`${BASE}/feed`, { waitUntil: 'networkidle' });
await page.evaluate(() => window.localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(500);

/* 1 — early access is hidden from non-members */
await page.goto(`${BASE}/projects/p_promptsmith`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
check(
  'early-access link is locked for non-members',
  (await page.getByText('Early access (ผู้ทดสอบเท่านั้น)').count()) > 0,
);
await page.screenshot({ path: `${OUT}/50-early-access-locked.png` });

/* 2 — team assignment */
await switchPersona('นนท์');
await page.locator('aside').getByRole('tab', { name: 'Developer' }).click();
await page.goto(`${BASE}/developer/projects/p_pocketledger?tab=team`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
check('team tab lists the owner', (await page.getByText('เจ้าของโปรเจกต์').count()) > 0);
await page.getByLabel('เลือกโปรไฟล์ที่จะเพิ่มเข้าทีม').selectOption({ label: 'มิ้นท์ วรินทร์ (@mintqa)' });
await page.getByRole('button', { name: 'เพิ่มเข้าทีม' }).click();
await page.waitForTimeout(500);
check('team member added', (await page.getByRole('status').innerText()).includes('เพิ่มสมาชิกทีมแล้ว'));
check('added member appears in the team list', (await page.getByText('ผู้ดูแล').count()) > 0);
await page.screenshot({ path: `${OUT}/51-team.png` });

/* 3 — report a chat message */
await page.goto(`${BASE}/messages/c_proj_od_1`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.getByLabel('รายงานข้อความนี้').first().click();
await page.getByRole('dialog').waitFor();
await page.getByRole('button', { name: 'ส่งรายงาน' }).click();
await page.waitForTimeout(500);
check('report submitted from chat', (await page.getByRole('status').innerText()).includes('ส่งรายงานแล้ว'));
await page.goto(`${BASE}/moderation`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
check(
  'chat report appears in moderation queue',
  (await page.getByText(/ข้อความของ @/).count()) > 0,
);
await page.screenshot({ path: `${OUT}/52-moderation.png` });

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) console.log('FAILED:', failed.map((f) => f.name).join(' | '));
console.log('CONSOLE ERRORS:', errors.length ? errors.join('\n') : 'none');
process.exit(failed.length ? 1 : 0);
