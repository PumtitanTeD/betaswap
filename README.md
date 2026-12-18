# BetaSwap — Beta Testing Marketplace (local-first)

**Project #046 · BetaSwap v1.0** — a fully working, 100% local web application that simulates a
two-sided beta-testing marketplace: developers publish beta projects and testers join, test, and
report. Every workflow runs in the browser with **`localStorage` as the only persistence layer**.
There is no backend, no hosted database, no real authentication provider, and no network dependency
for any core flow.

> This is a **simulator**, not a live marketplace. All seeded people are demo personas and are
> labelled `DEMO` in the UI. One browser can play both sides through the **Local Persona Simulator**.

---

## Stack

| Layer | Choice |
| --- | --- |
| UI | React 18 + TypeScript 5, Vite 6 |
| Routing | React Router 6 (`BrowserRouter`, real deep links) |
| State | Zustand 5 (single store, all writes go through one `commit()` path) |
| Styling | Tailwind CSS 3 + CSS variable design tokens, light/dark |
| Validation | Domain validators + Zod (schemas for future API contracts) |
| Icons | lucide-react |
| Tests | Vitest + Testing Library (jsdom) |

Rationale for the stack is documented in [`docs/DECISIONS.md`](docs/DECISIONS.md).

---

## Quick start

```bash
npm install
npm run dev        # http://127.0.0.1:6000
```

The dev server is pinned to **port 6000** (`strictPort`), the port requested for this build.

> ### ⚠️ Port 6000 is blocked by browsers
> Chrome, Edge and Firefox treat TCP **6000** as an unsafe port (it is the X11 port) and refuse to
> open it (`ERR_UNSAFE_PORT`). The app itself works on 6000 — the browser just declines to connect.
> Pick one:
>
> ```bash
> # a) allow the port for one browser session
> chrome.exe --explicitly-allowed-ports=6000
> # or, in Firefox: about:config →
> #    network.security.ports.banned.override = 6000
>
> # b) use the documented fallback port
> npm run dev:6001        # http://127.0.0.1:6001
> ```
>
> The dev server prints this hint on startup. Headless QA runs used
> `--explicitly-allowed-ports=6000` so port 6000 itself was verified.

Other commands:

```bash
npm run build      # type-check (tsc -b) + production build into dist/
npm run preview    # serve the production build on port 6000
npm run typecheck  # types only
npm test           # unit + render smoke tests (Vitest)
npm run test:smoke # route smoke tests only
```

No `.env`, credentials, database server, or cloud account is required.

---

## What actually works

### Discovery
- Community **feed** with post types (update / launch / question / milestone), reactions, comment
  threads with replies, and follow-based filtering.
- Steam-like **catalog** with search, category / platform / access filters, sort by recommended,
  newest, trending, rating or deadline, plus empty-state recovery.
- **Project detail** with cover art, description, rounds, checklist preview, reviews with rating
  distribution, discussion board, announcements, team, and a sticky join panel.
- Global search (`Ctrl/Cmd + K`), profile pages, leaderboard, notification centre.

### Developer (Journey A + C)

- Five-step **project wizard**: basics → details/media → round → test plan → review & publish.
  Draft saving, field validation, NDA text, eligibility, slots, rewards, checklist builder and
  survey builder.
- Project lifecycle: publish, pause, reopen, close, archive/unarchive, delete (cascades related
  records with confirmation).
- Round management: multiple rounds, build versions, per-round slots, windows, instructions,
  rewards and eligibility. Round/capacity/deadline states are enforced by domain rules.
- Team workspace: assign local personas as maintainer/observer; maintainers can triage feedback.
- Applicants: approve / decline with a note; approval creates a membership, consumes a slot, grants
  join XP and adds the tester to the project chat.
- Participants: progress, feedback counts, mark complete (idempotent reward), remove.
- Invitations: search local tester personas with skill/device context, invite, see accepted /
  declined / pending, revoke.
- Feedback inbox: filters by status and type, accept / request revision / reject with a reason and
  optional bonus XP (0–200).

### Tester (Journey B)

- Opportunities with explainable recommendations (interest tags + device/platform + eligibility —
  rules only, no AI service).
- Open betas: join immediately when eligible and capacity remains. Closed betas: apply and wait.
  NDA acceptance is recorded per person/round; duplicate joins/applications are blocked.
- Testing workspace: checklist with per-item notes, survey (draft + submit), bug reports with
  severity, reproduction steps, expected vs actual, environment, and attachments (small compressed
  images embedded, large media by URL only), reviews, completion flow, round chat and announcements.
- Early-access links are shown to the owner, team and joined testers only; everyone else sees a
  locked hint (UI simulation, not real distribution security).
- Progress: XP ledger, level formula, credits, reputation breakdown with reasons, achievements,
  daily/weekly missions with claim-once rewards, leaderboard.

### Community & trust (Journey D + E)

- Direct messages and per-round project chat with replies, reactions, `@mentions`, unread counts and
  read receipts.
- Announcements notify everyone in the round. Follow projects and people.
- Report a profile, project, message or post; inspect and resolve reports in a local moderation
  surface.
- Full XP/credit/reputation **ledger** with stable idempotency keys — awarding twice is impossible.

---

## Local persona simulation (how to test both sides)

1. Bottom-left rail → **Local Persona Simulator** → pick a persona (e.g. `แพรว` developer, `มิ้นท์`
   tester). The demo badge marks seeded identities.
2. Switch workspace mode with the **Developer / Tester** toggle in the sidebar or top bar. Persona
   and mode are independent settings.
3. Every write is persisted to `localStorage` under `betaswap:v1:*`, so switching persona and hard
   reloading keeps state.

This is **not authentication** — it is the minimal local substitute for multi-user sessions.
Restrictions are UI simulation only, not enforceable security.

### Suggested 10-minute script

1. As **คุณ** (tester mode) → Explore → open **PocketLedger** → try the closed round → accept NDA →
   send application.
2. Switch persona to **นนท์** → Developer → Applications → approve the application.
3. Switch back to **คุณ** → Tester → Tests → open the round → tick checklist, answer the survey,
   submit a bug and a review.
4. Switch to **นนท์** → Project → Feedback → request a revision on the bug.
5. Switch to **คุณ** → bug detail → edit & resubmit.
6. Switch to **นนท์** → accept with bonus XP → check the XP ledger, achievements, leaderboard.
7. Hard reload → everything persists. Toggle dark mode and narrow the window to 390px.

---

## Known limitations (honest list)

- **Single browser, single store.** Two real people cannot message each other; DMs become visible
  when you switch personas. No realtime, no presence, no email or push.
- **`localStorage` only.** ~5 MB per origin. Uploaded images are downscaled to ≤ ~140 KB and embedded;
  videos/large attachments are URL references only and are not stored.
- **No real security.** Persona switching, “ownership” checks and moderation are UI/business-logic
  simulations. XSS is mitigated by rendering text as text and validating URL protocols, but there is
  no server-side authority.
- **NDA acceptance is a local acknowledgement**, not a legally enforceable agreement.
- **No payments, subscriptions, or cash-out.** Credits are non-monetary; publishing is free.
- **No background jobs.** Missions and levels recompute on app open; nothing runs while the browser
  is closed.
- **Recommendations are deterministic rules**, not machine learning or an AI integration.
- **Browser automation** was run against a local headless Chromium (see
  [`docs/QA_REPORT.md`](docs/QA_REPORT.md)); it is not a cross-browser matrix.

---

## Project structure

```
src/
  domain/        types, labels, leveling, missions, rewards, rules (pure functions)
  data/          storage gateway, defensive normaliser, seed dataset
  services/      project / participation / feedback / social / progression writes
  store/         Zustand store (single write path) + selectors
  components/    ui primitives, forms, overlays, brand art, layout shell
  features/      projects, feedback forms, messaging, feed, moderation, search
  pages/         public, developer and tester route screens
  test/          fixtures + jsdom setup
  docs/          (root) architecture, decisions, future backend, API contract, QA report
```

---

## Documentation

| File | Contents |
| --- | --- |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Feature map, state flow, localStorage model, ER diagram, engineering decisions |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Owner-confirmed requirements vs engineering defaults |
| [`docs/FUTURE_BACKEND.md`](docs/FUTURE_BACKEND.md) | Supabase + PostgreSQL migration blueprint (not connected) |
| [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) | Future service/API shapes and repository swap points |
| [`docs/QA_REPORT.md`](docs/QA_REPORT.md) | Commands actually run, evidence, bugs fixed, untested areas |
| [`supabase/schema.sql`](supabase/schema.sql) | Future-only SQL schema (documentation artifact) |

---

## Data & privacy

Everything lives in your browser. “Reset workspace” in Settings deletes the namespace and re-seeds
the demo dataset. Export a JSON backup first if you want to keep your data. No analytics, no
telemetry, no outbound requests for core flows.

## License

The source code is released under the [MIT License](LICENSE). BetaSwap is a local-first **simulator** that stores everything in your browser (localStorage); it is not a real marketplace and has no hosted demo yet. Run it locally as described in Quick start.
