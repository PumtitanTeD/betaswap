# QA Report — BetaSwap v1.0

**Date:** 2026-11-29 · **Environment:** Windows, Node v24.21.0, npm 11.13.0, Chromium (Playwright 1.65.1),
local dev server `http://127.0.0.1:6000`.

This report records what was **actually executed**, what passed, what broke, what was fixed, and what
was **not** verified. Numbers below come from the command output of this run.

---

## 1. Commands run

| # | Command | Result |
| --- | --- | --- |
| 1 | `npm install` | 255 packages added (≈4 min) |
| 2 | `npm install -D @types/node playwright` | added (needed for `vite.config.ts` + visual QA) |
| 3 | `npx playwright install chromium` | Chromium downloaded and launched successfully |
| 4 | `npx tsc --noEmit -p tsconfig.app.json` | **pass** (zero errors) — after 3 rounds of fixes listed in §4 |
| 5 | `npm run build` (`tsc -b && vite build`) | **pass** — 2473 modules; main chunk 373.44 kB (gzip 91.44 kB) + lazy route chunks (largest `ManageProjectPage` 33.57 kB) + `react` 165.66 kB + icons 37.25 kB + CSS 41.67 kB (gzip 7.88 kB); no chunk-size warning |
| 6 | `npm test` (`vitest run`) | **68 / 68 tests pass** in 5 files |
| 7 | `npm run dev` | Vite ready on port 6000; `GET /` → **HTTP 200** |
| 8 | `node scripts/qa-screens.mjs` | 29 screenshots captured; **0 console errors / 0 page errors** |
| 9 | `node scripts/qa-flow.mjs` | **24 / 24 journey checks pass**; **0 console errors** |
| 10 | `npx vite preview --port 6002` + `node scripts/qa-preview.mjs` | Production bundle serves 200; feed, project detail and a lazy route all render; **0 console errors** |

Reproduce QA artifacts:

```bash
npm run dev                 # keep running in another terminal
npm run qa:screens          # desktop/mobile, light/dark screenshots -> qa-screens/
npm run qa:flow             # end-to-end journey assertions
npm run qa:extras           # team / early-access / message-report checks
npm run build && npx vite preview --port 6002 &   # then:
npm run qa:preview          # production bundle smoke test
```

---

## 2. Automated test coverage (68 tests)

| File | Tests | What it proves |
| --- | --- | --- |
| `src/domain/rules.test.ts` | 21 | Level curve & XP thresholds; round availability (open / full / expired / paused / archived / upcoming); eligibility (level, reputation, devices); join-state matrix; participation writes (join, duplicate, capacity, deadline, NDA, archived) |
| `src/services/participation.test.ts` | 10 | Application approval creates membership + slot + XP + notification; double-decision refused; capacity refusal; decline path; invitation NDA gate; invitation acceptance; revoke/duplicate invite; completion idempotency; participant removal frees a slot |
| `src/services/feedback.test.ts` | 10 | Accepted bug grants 50 XP + 20 bonus; replay grants nothing; rejection requires reason; revision −1 reputation; non-team decision refused; membership required to submit; revision resubmission; one review per round; required survey answers; achievement unlock-once |
| `src/data/storage.test.ts` | 9 | Save/load round-trip; usage reporting; corrupt JSON → backup + safe reset; quota error surfaced honestly; orphan repair (projects, rounds, bugs, posts); missing collections tolerated; schema-version migration; export/import round-trip; junk import rejected |
| `src/app.smoke.test.tsx` | 18 | 16 real routes mount against the real seed with no React errors; persona/role/theme independence; a project written through the store lands in `localStorage` |

---

## 3. End-to-end journey (Playwright, real UI)

Executed against the running app, starting from a **cleared `localStorage`** (fresh seed).

| # | Step | Result |
| --- | --- | --- |
| 1 | App boots and seeds on a clean store | PASS |
| 2 | Closed + NDA project detail → join dialog shows NDA | PASS |
| 3 | Accept NDA and submit application | PASS |
| 4 | Application state changes to “รอการอนุมัติ” + toast | PASS |
| 5 | Switch persona to developer **via the UI switcher** | PASS |
| 6 | Role stays `developer` independent of persona | PASS |
| 7 | Pending application visible in developer inbox | PASS |
| 8 | Approve → membership created, toast shown | PASS |
| 9 | Tester workspace opens for the approved round | PASS |
| 10 | Checklist item toggles and persists | PASS |
| 11 | Bug report submitted through the real form | PASS |
| 12 | Bug appears in the tester's list | PASS |
| 13 | Developer accepts the bug with +20 bonus XP | PASS |
| 14 | Ledger contains exactly 50 XP for one acceptance (no double award) | PASS (`got 50`) |
| 15 | Tester notified of the decision | PASS |
| 16 | Progress page reflects the reward ledger | PASS |
| 17 | Membership survives a hard reload | PASS |
| 18 | Bug survives a hard reload | PASS |
| 19 | Decision survives a hard reload | PASS |
| 20 | NDA acceptance recorded | PASS |
| 21 | Active persona restored after reload | PASS |
| 22 | Already-joined open beta shows membership state | PASS |
| 23 | Persona switched without any logout | PASS |
| 24 | Switched persona persisted in settings | PASS |

Not covered by this automation (see §6): file upload, document export/import through the UI,
mobile touch interactions, cross-browser rendering.

### 3b. Secondary UI checks (`scripts/qa-extras.mjs`)

| # | Check | Result |
| --- | --- | --- |
| 1 | Early-access link is locked for non-members | PASS |
| 2 | Team tab lists the project owner | PASS |
| 3 | Adding a local persona to the team succeeds | PASS |
| 4 | Added member appears with the maintainer role | PASS |
| 5 | Reporting a chat message from the thread succeeds | PASS |
| 6 | The chat report appears in the local moderation queue | PASS |

**6 / 6 pass, 0 console errors.**

### 3c. Production bundle check

`vite preview` on port 6002 (6000 is held by the dev server) with the built `dist/`:

| Check | Result |
| --- | --- |
| `/feed` renders | PASS |
| `/projects/p_pocketledger` renders | PASS |
| Lazy route `/tester/progress` renders | PASS |
| Console errors | none |

---

## 4. Bugs found during QA (and fixed)

| # | Symptom | Root cause | Fix |
| --- | --- | --- | --- |
| 1 | Dev server crashed with `EBUSY … .tmpdir` while editing files | Vite's watcher followed editor atomic-write temp dirs on Windows | `server.watch.ignored` patterns for `*.tmp` / `.*.tmpdir/**` |
| 2 | `ERR_UNSAFE_PORT` opening the app | Chrome/Edge/Firefox block TCP 6000 (X11) | Kept port 6000 as requested, added a startup warning with the exact flags, plus documented `npm run dev:6001`; QA launches Chromium with `--explicitly-allowed-ports=6000` |
| 3 | Project monogram was clipped behind the cover | Cover has `isolate` (stacking context) | `relative z-10` on the monogram |
| 4 | Form labels not programmatically associated with inputs | `Field` rendered a bare `<label>` | `Field` now clones a single child control with `aria-labelledby`; verified by Playwright `getByLabel` |
| 5 | Mobile join CTA was below a long description | Right rail stacks after content | Added a mobile-only join card above the tabs; desktop rail unchanged |
| 6 | Project/workspace tab bars hid tabs off-screen on 390 px | Horizontal scroll with no affordance | Tabs wrap (`flex-wrap`) on all breakpoints |
| 7 | Wizard “รูปแบบ Beta” control stretched full-width | `w-full` on segmented control | Removed; control sizes to content |
| 8 | Developer manage defaulted to a **closed** round | `rounds[0]` | Defaults to the first `open` round, else the latest |
| 9 | “First Steps” achievement described joining but required completion | Metric mismatch | Added `tests-joined` metric and used it |
| 10 | Any persona could edit another persona's project via direct URL | `saveProject` had no ownership check | Ownership guard returns an error (UI-simulated permission) |
| 11 | Profile links rendered raw `href` (possible `javascript:`) | No URL validation at render | All profile links go through `safeUrl`; invalid links are skipped |
| 12 | Posts/reactions/follows survived a deleted project | Normaliser repaired some collections only | Extended referential repair (posts, comments, reactions, follows, conversations, test progress); caught by a unit test |
| 13 | `mainRef.scrollTo` threw in jsdom/older engines | Direct call | Optional chaining `scrollTo?.()` |
| 14 | A unit test expected a fixed XP delta | Achievement XP also granted | Assertion now checks the specific ledger rows (product was correct) |

---

## 5. Visual QA

29 screenshots (`qa-screens/`, reproducible) covering:

- Desktop 1440×900: feed, explore, project detail (overview + reviews), tester dashboard,
  tester workspace, progress, messages, leaderboard, notifications, profile, developer dashboard,
  developer projects, developer manage, developer feedback inbox, developer applications, wizard,
  settings, moderation.
- Dark theme: feed, project detail, tester dashboard, progress.
- Mobile 390×844 (2× DPR, touch): feed, explore, project detail, tester dashboard, tester workspace,
  dark feed.

Findings after the fixes above: no clipped text found in Thai copy, both themes pass contrast on
surfaces/inputs, no horizontal overflow at 390 px, bottom navigation does not cover content
(`pb-24`), and the generated cover art renders without external assets.

Console: **0 errors** on every captured route in both themes and both viewports.

---

## 6. Not verified (honest gaps)

1. **Cross-browser.** Only Chromium (Playwright) and jsdom were used. Firefox/Safari are untested;
   `date-fns` locale, `Intl` compact numbers and CSS `color-scheme` are the main risks.
2. **Real devices / touch.** Mobile layout was verified at 390 px viewport with touch emulation, not
   on physical hardware; gesture behaviour and on-screen keyboards are unverified.
3. **Screen readers.** Accessible names, roles, focus rings, `aria-*` and a skip link were added, but
   no NVDA/JAWS/VoiceOver audit was run.
4. **Storage exhaustion.** Quota failure is unit-tested with a mocked `QuotaExceededError`; the real
   5 MB boundary was not filled. Image compression limits are enforced in code but were not exercised
   with a 3 MB camera photo.
5. **Import/export via the UI.** The bundle round-trip is unit-tested; the browser download/upload
   dialogs are not automated.
6. **Load/time.** No performance profiling beyond bundle size. Route-level code splitting keeps the
   initial chunk at 91 kB gzip (largest lazy route 8.6 kB gzip); no Lighthouse run, no field metrics.
7. **Stress/concurrency.** Single-store model; simultaneous tabs would last-write-wins (no
   cross-tab sync was implemented).
8. **Seeded date drift.** Seed dates are relative to first run, so screenshots taken weeks later will
   show different countdowns (the dataset remains internally consistent).

---

## 7. Manual QA checklist status

| Check | Status |
| --- | --- |
| Launch with no cloud/db/credentials | ✅ verified (`npm run dev`, HTTP 200) |
| Feed + catalog filter/search states | ✅ screenshots + manual interaction |
| Role/persona switch without reload | ✅ automated |
| Create project with all required fields, publish, edit, add rounds/builds | ✅ wizard + manage page exercised; build/round creation verified in UI |
| Public and closed beta flows | ✅ automated (open join, closed apply) |
| Slot / deadline / eligibility / NDA enforcement | ✅ unit tests + UI messaging |
| Invite local tester, accept/decline | ✅ service tests; invite UI screenshot-verified |
| Checklist, survey, bug, review submission | ✅ automated (bug, checklist) / form-verified (survey, review) |
| Accept / request revision / reject with tester visibility | ✅ automated accept; revision & reject covered by unit tests |
| Chat, replies, reactions, mentions, announcements, follows, notifications | ✅ screenshots + unit tests for mention parsing/reactions |
| Team assignment (maintainer/observer) | ✅ automated (`qa-extras.mjs`) |
| Report a message from chat → moderation queue | ✅ automated (`qa-extras.mjs`) |
| Early-access link gated to members | ✅ automated (`qa-extras.mjs`) |
| XP, credits, badges, missions, leaderboard, reputation | ✅ derived views verified in UI + tests |
| Derived developer/tester dashboards | ✅ numbers match seed records (spot-checked) |
| Light/dark + responsive | ✅ screenshots |
| `localStorage` as sole persistence | ✅ verified (no network calls in app code) |
| Destructive actions guarded | ✅ confirm dialogs (project delete/archive, participant removal, reset) |
| Future backend documented, not connected | ✅ `docs/FUTURE_BACKEND.md`, `docs/API_CONTRACT.md`, `supabase/schema.sql`; no Supabase dependency in `package.json` |
