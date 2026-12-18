import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

/**
 * Visual QA capture.
 *
 * Loads the app at http://127.0.0.1:6000, seeds localStorage, then screenshots
 * key routes in desktop/mobile and light/dark. Console errors are collected so
 * runtime problems are visible in the QA report.
 */

const BASE = 'http://127.0.0.1:6000';
const OUT = 'qa-screens';
mkdirSync(OUT, { recursive: true });

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

const errors = [];

async function setSettings(page, partial) {
  await page.evaluate((p) => {
    const raw = window.localStorage.getItem('betaswap:v1:settings');
    const current = raw ? JSON.parse(raw) : {};
    window.localStorage.setItem(
      'betaswap:v1:settings',
      JSON.stringify({ ...current, ...p }),
    );
  }, partial);
}

async function shoot(page, name, path, { full = false } = {}) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
  console.log('shot', name, path);
}

const browser = await chromium.launch({
  // Chromium blocks TCP 6000 as an unsafe port (X11); allow it for this QA run.
  args: ['--explicitly-allowed-ports=6000'],
});

/* ---------------------------------------------------------------- */
/* Desktop                                                           */
/* ---------------------------------------------------------------- */
const desktop = await browser.newContext({ viewport: DESKTOP });
const page = await desktop.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`[console] ${msg.text()}`);
});
page.on('pageerror', (err) => errors.push(`[pageerror] ${err.message}`));

await page.goto(BASE + '/feed', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);

const DEV = { activePersonaId: 'u_nont', role: 'developer', theme: 'light' };
const TESTER = { activePersonaId: 'u_you', role: 'tester', theme: 'light' };

await setSettings(page, TESTER);
await shoot(page, '01-feed-light', '/feed');
await shoot(page, '02-explore-light', '/explore');
await shoot(page, '03-project-light', '/projects/p_pocketledger');
await shoot(page, '04-project-reviews', '/projects/p_pocketledger?tab=reviews');
await shoot(page, '05-tester-dashboard', '/tester');
await shoot(page, '06-tester-workspace', '/tester/tests/r_od_1');
await shoot(page, '07-tester-progress', '/tester/progress');
await shoot(page, '08-messages', '/messages/c_proj_od_1');
await shoot(page, '09-leaderboard', '/leaderboard');
await shoot(page, '10-notifications', '/notifications');
await shoot(page, '11-profile', '/users/mintqa');

await setSettings(page, DEV);
await shoot(page, '12-dev-dashboard', '/developer');
await shoot(page, '13-dev-projects', '/developer/projects');
await shoot(page, '14-dev-manage', '/developer/projects/p_pocketledger');
await shoot(page, '15-dev-feedback', '/developer/feedback');
await shoot(page, '16-dev-applications', '/developer/applications');
await shoot(page, '17-dev-wizard', '/developer/projects/new');
await shoot(page, '18-settings', '/settings');
await shoot(page, '19-moderation', '/moderation');

/* Dark theme */
await setSettings(page, { ...DEV, theme: 'dark' });
await shoot(page, '20-feed-dark', '/feed');
await shoot(page, '21-project-dark', '/projects/p_pocketledger');
await setSettings(page, { ...TESTER, theme: 'dark' });
await shoot(page, '22-tester-dark', '/tester');
await shoot(page, '23-progress-dark', '/tester/progress');

await desktop.close();

/* ---------------------------------------------------------------- */
/* Mobile                                                            */
/* ---------------------------------------------------------------- */
const mobile = await browser.newContext({
  viewport: MOBILE,
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});
const mpage = await mobile.newPage();
mpage.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`[mobile console] ${msg.text()}`);
});
mpage.on('pageerror', (err) => errors.push(`[mobile pageerror] ${err.message}`));

await mpage.goto(BASE + '/feed', { waitUntil: 'networkidle' });
await mpage.waitForTimeout(500);
await setSettings(mpage, TESTER);
await shoot(mpage, '30-mobile-feed', '/feed');
await shoot(mpage, '31-mobile-explore', '/explore');
await shoot(mpage, '32-mobile-project', '/projects/p_pocketledger');
await shoot(mpage, '33-mobile-tester', '/tester');
await shoot(mpage, '34-mobile-workspace', '/tester/tests/r_od_1');
await setSettings(mpage, { ...TESTER, theme: 'dark' });
await shoot(mpage, '35-mobile-dark', '/feed');

await mobile.close();
await browser.close();

console.log('\n=== CONSOLE ERRORS ===');
console.log(errors.length === 0 ? 'none' : errors.join('\n'));
