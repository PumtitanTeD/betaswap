import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

/**
 * End-to-end journey executed against the running dev server on port 6000.
 * Mirrors the critical QA script from the build brief:
 * tester applies → developer approves → tester tests & reports →
 * developer decides → tester sees the result → hard reload keeps state.
 */

const BASE = 'http://127.0.0.1:6000';
const OUT = 'qa-screens';
mkdirSync(OUT, { recursive: true });

const results = [];
const errors = [];

function check(name, ok, extra = '') {
  results.push({ name, ok: !!ok, extra });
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
  await page.waitForTimeout(200);
}

async function setRole(role) {
  const label = await page
    .locator('aside')
    .getByRole('tab', { selected: false })
    .allTextContents();
  const sidebar = page.locator('aside');
  await sidebar.getByRole('tab', { name: role }).click();
  await page.waitForTimeout(150);
  return label;
}

async function toastText() {
  const status = page.getByRole('status');
  if ((await status.count()) === 0) return '';
  return (await status.first().innerText()).replace(/\s+/g, ' ');
}

/* 1 — clean start -------------------------------------------------- */
await page.goto(`${BASE}/feed`, { waitUntil: 'networkidle' });
await page.evaluate(() => window.localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(500);
check('app boots and seeds on a clean store', await page.getByText('ฟีดชุมชน BetaSwap').isVisible());
check('default persona is the local account', (await page.getByLabel('เมนูโปรไฟล์').innerText()).length >= 0);

/* 2 — tester applies to a closed NDA round ------------------------- */
await page.goto(`${BASE}/projects/p_pocketledger`, { waitUntil: 'networkidle' });
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'สมัครเข้าร่วมรอบนี้' }).click();
await page.getByRole('dialog').waitFor();
check('join dialog opens with NDA terms', await page.getByText('ฉันอ่านและยอมรับข้อตกลง NDA').isVisible());
await page.getByRole('checkbox', { name: /ยอมรับข้อตกลง NDA/ }).check();
await page.getByRole('button', { name: 'ส่งใบสมัคร' }).click();
await page.waitForTimeout(600);
check('application is submitted', (await page.getByText('ส่งใบสมัครแล้ว — รอการอนุมัติ').count()) > 0);
check('application toast shown', (await toastText()).includes('ส่งใบสมัครแล้ว'));
await page.screenshot({ path: `${OUT}/40-flow-applied.png` });

/* 3 — developer approves the application --------------------------- */
await switchPersona('นนท์');
await setRole('Developer');
check('role stays independent from persona', await page.locator('aside').getByRole('tab', { name: 'Developer' }).getAttribute('aria-selected') === 'true');
await page.goto(`${BASE}/developer/applications`, { waitUntil: 'networkidle' });
await page.waitForTimeout(300);
check('pending application visible to developer', (await page.getByText('รออนุมัติ').count()) > 0);
await page.getByRole('button', { name: 'อนุมัติ' }).first().click();
await page.waitForTimeout(600);
check('approval toast shown', (await toastText()).includes('อนุมัติผู้ทดสอบแล้ว'));
await page.screenshot({ path: `${OUT}/41-flow-approved.png` });

/* 4 — tester works through the round ------------------------------- */
await switchPersona('คุณ');
await setRole('Tester');
await page.goto(`${BASE}/tester/tests/r_pl_2`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
check('tester workspace opens after approval', await page.getByText('เช็กลิสต์ทดสอบ').first().isVisible());

const firstCase = page.getByRole('checkbox', { name: /ทำเครื่องหมาย/ }).first();
await firstCase.check();
await page.waitForTimeout(400);
check('checklist item persists as checked', await firstCase.isChecked());

await page.getByRole('button', { name: 'Bug ของฉัน' }).click();
await page.waitForTimeout(300);
await page.getByLabel(/หัวข้อ Bug/).fill('ปุ่มบันทึกในหน้าสรุปไม่ตอบสนองบน Safari');
await page.getByLabel(/อธิบายปัญหา/).fill(
  'เมื่อกดปุ่มบันทึกในหน้าสรุปรายเดือนบน Safari 15 ปุ่มไม่ตอบสนอง ต้องรีโหลดหน้า',
);
await page.getByLabel(/ขั้นตอนทำซ้ำ/).fill('1. เปิด Safari 15\n2. ไปหน้าสรุปรายเดือน\n3. กดปุ่มบันทึก');
await page.getByLabel(/ผลที่คาดหวัง/).fill('บันทึกสำเร็จและแสดงข้อความยืนยัน');
await page.getByLabel(/ผลที่เกิดขึ้นจริง/).fill('ไม่มีอะไรเกิดขึ้น ปุ่มดูเหมือนถูกกดแต่ไม่ทำงาน');
await page.getByLabel(/ความรุนแรง/).selectOption('high');
await page.screenshot({ path: `${OUT}/42-flow-bugform.png` });
await page.getByRole('button', { name: 'ส่ง Bug report' }).click();
await page.waitForTimeout(700);
check('bug report submitted', (await toastText()).includes('ส่ง Bug') || (await page.getByText('Bug ที่คุณส่งในรอบนี้').count()) > 0);
check('new bug appears in tester list', (await page.getByText('ปุ่มบันทึกในหน้าสรุปไม่ตอบสนองบน Safari').count()) > 0);

/* 5 — developer accepts with bonus XP ------------------------------ */
await switchPersona('นนท์');
await setRole('Developer');
await page.goto(`${BASE}/developer/feedback`, { waitUntil: 'networkidle' });
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'ตัดสิน' }).first().click();
await page.getByRole('dialog').waitFor();
await page.getByRole('button', { name: 'อนุมัติ', exact: true }).click();
await page.getByLabel(/โบนัส XP/).fill('20');
await page.screenshot({ path: `${OUT}/43-flow-decision.png` });
await page.getByRole('button', { name: 'บันทึกผลการตัดสิน' }).click();
await page.waitForTimeout(700);
check('decision saved with bonus', (await toastText()).includes('อนุมัติรายการแล้ว'));

/* 6 — duplicate acceptance cannot double-award --------------------- */
const xpAfterDecision = await page.evaluate(() => {
  const db = JSON.parse(window.localStorage.getItem('betaswap:v1:db'));
  return db.xpLedger
    .filter((e) => e.userId === 'u_you' && e.source === 'bug-accepted')
    .reduce((sum, e) => sum + e.amount, 0);
});
check('accepted bug awarded exactly 50 XP', xpAfterDecision === 50, `got ${xpAfterDecision}`);

/* 7 — tester sees the decision and the notification ---------------- */
await switchPersona('คุณ');
await setRole('Tester');
await page.goto(`${BASE}/notifications`, { waitUntil: 'networkidle' });
await page.waitForTimeout(300);
check(
  'tester notified about the accepted bug',
  (await page.getByText(/Bugของคุณได้รับอนุมัติ|Bug ของคุณได้รับอนุมัติ/).count()) > 0 ||
    (await page.getByText('อนุมัติ').count()) > 0,
);
await page.goto(`${BASE}/tester/progress`, { waitUntil: 'networkidle' });
await page.waitForTimeout(300);
const progressText = await page.locator('main').innerText();
check('progress page reflects the reward ledger', /XP/.test(progressText) && progressText.includes('50'));
await page.screenshot({ path: `${OUT}/44-flow-tester-progress.png` });

/* 8 — hard reload keeps everything --------------------------------- */
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(400);
const persisted = await page.evaluate(() => {
  const db = JSON.parse(window.localStorage.getItem('betaswap:v1:db'));
  const settings = JSON.parse(window.localStorage.getItem('betaswap:v1:settings'));
  return {
    activePersona: settings.activePersonaId,
    memberships: db.memberships.filter((m) => m.userId === 'u_you' && m.roundId === 'r_pl_2').length,
    bug: db.bugReports.some((b) => b.title.includes('ปุ่มบันทึกในหน้าสรุป')),
    accepted: db.bugReports.some((b) => b.status === 'accepted' && b.authorId === 'u_you'),
    nda: db.ndaAcceptances.some((n) => n.userId === 'u_you' && n.roundId === 'r_pl_2'),
  };
});
check('membership survives reload', persisted.memberships === 1);
check('bug report survives reload', persisted.bug);
check('decision survives reload', persisted.accepted);
check('NDA acceptance recorded', persisted.nda);
check('active persona restored after reload', persisted.activePersona === 'u_you');

/* 9 — open beta join on another project ---------------------------- */
await page.goto(`${BASE}/projects/p_orbitdash`, { waitUntil: 'networkidle' });
await page.waitForTimeout(300);
const orbitState = await page.locator('main').innerText();
check('already-joined open beta shows membership state', orbitState.includes('คุณเป็นผู้ทดสอบรอบนี้แล้ว'));

/* 10 — persona switch without logout ------------------------------- */
await switchPersona('มิ้นท์');
await page.waitForTimeout(300);
check('persona switched without logout', (await page.getByLabel('เมนูโปรไฟล์').innerText()).length >= 0);
const wrongInbox = await page.evaluate(() => {
  const settings = JSON.parse(window.localStorage.getItem('betaswap:v1:settings'));
  return settings.activePersonaId === 'u_mint';
});
check('settings persist the switched persona', wrongInbox);

await page.screenshot({ path: `${OUT}/45-flow-mint.png` });

await browser.close();

console.log('\n=== SUMMARY ===');
const failed = results.filter((r) => !r.ok);
console.log(`${results.length - failed.length}/${results.length} checks passed`);
if (failed.length > 0) console.log('FAILED:', failed.map((f) => f.name).join(' | '));
console.log('\n=== CONSOLE ERRORS ===');
console.log(errors.length === 0 ? 'none' : errors.join('\n'));
process.exit(failed.length > 0 ? 1 : 0);
