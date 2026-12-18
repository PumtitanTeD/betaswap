# BetaSwap — Decisions & Assumptions

Two categories are used throughout:

- **[OWNER]** — confirmed product requirement from the brief; implemented as specified.
- **[ENG]** — engineering default chosen here, reversible without changing the product.

---

## 1. Stack & tooling **[ENG]**

| Decision | Choice | Rationale |
| --- | --- | --- |
| Frontend stack | React 18 + TypeScript + Vite | Most widely understood SPA stack; fast dev server; typed models keep a 30-entity domain coherent. Brief allowed “React/Vite or another equally practical stack”. |
| Routing | React Router 6 | Real URLs/deep links, nested layout via `<Outlet/>`, query-param tabs. |
| State | Zustand | One small store, no provider tree, selector-based subscriptions; easy to test outside React. Redux Toolkit was heavier than needed; Context would scatter writes. |
| Styling | Tailwind 3 + CSS variables | Token-driven theming with utility speed; the token layer keeps light/dark consistent. |
| Validation | Hand-written domain validators + Zod for future contracts | Validators need Thai, field-level messages and cross-field rules (date windows, capacity). Zod is reserved for the future API contract to avoid duplicating two schema sources today. |
| Tests | Vitest + Testing Library (jsdom) | Same transform pipeline as Vite; fast, no browser download required for CI. |
| Icons | lucide-react | Consistent, tree-shaken, no icon font request. |
| Port | **6000** | Explicitly requested (“ใช้ port test 6000”); `strictPort` so a busy port fails loudly instead of silently moving. |

---

## 2. Product requirements — implemented as confirmed **[OWNER]**

- Marketplace for **all product types**; categories include web, mobile, games (incl. Roblox),
  desktop, AI tools, SaaS and APIs.
- One profile can switch **Developer / Tester** modes instantly; persona switching is separate from
  role switching.
- Discovery combines a **community feed** and a **catalog**; recommendations are rules-based.
- Full project submission fields (title, description, media, category, platforms, links,
  eligibility, slots, instructions, window, XP/credit rewards, terms/NDA, builds, rounds).
- Open betas join instantly; closed betas need approval; developers can request revisions.
- Feedback tools: ratings/reviews, structured bug reports, surveys, test-case checklists.
- Messaging: DMs, per-round project chat, announcements, follows, replies, reactions, mentions.
- Reputation/XP/levels/badges/missions/leaderboards/reports; credits exist but are non-monetary and
  **never required to publish**.
- Local personas simulate two sides; no real authentication.
- Light + dark themes, Notion-like calm layout with Discord-like friendliness, responsive mobile.
- 100% free, no payments, no paywalls.
- `localStorage` is the sole persistence layer; backend only documented, never connected.
- Thai-first UI copy with English technical terms; no full i18n framework.

---

## 3. Engineering defaults (reversible) **[ENG]**

| Area | Default chosen | Why / how to reverse |
| --- | --- | --- |
| Level curve | `XP(n) = 50·(n−1)·n` | Simple, deterministic, easy to explain; a single constant in `domain/leveling.ts` changes it. |
| XP amounts | Join 10, checklist 20, bug accepted 50, review accepted 30, survey 15, completion 80–120, bonus 0–200 | Balances small actions vs quality feedback; `domain/rewards.ts` centralises them. |
| Reputation | +8 bug accepted, +6 review accepted, +2 survey, +10 completion, −1 revision, −4 rejection, +3 bonus | Quality-weighted rather than volume-weighted, as the brief requires. |
| Mission cadence | Daily resets at local midnight; weekly resets Monday 00:00 local | Uses device timezone consistently; no server clock, no background jobs. |
| Completion rule | Tester may complete when all *required* checklist items are done **and** at least one feedback item exists | Prevents empty completions while staying forgiving; developer can complete on behalf. |
| Credits | 1–30 per activity, displayed but non-transferable | Brief requires a local balance without monetisation; no store/pricing invented. |
| Attachment policy | Images ≤3 MB input, downscaled to ≤960 px / ≤ ~140 KB embedded; ≤3 attachments; video/large files as URLs | `localStorage` budget (~5 MB) with honest UI notes. |
| Seeds | 7 personas, 5 projects, 8 rounds, 16 feedback items, 4 conversations, 6 feed posts | Enough to demo every state (open/closed/full/expired/draft/full) without overwhelming. |
| Seeded identities | `isDemo: true` → `DEMO` badge; the local account `คุณ` is not demo | Transparency requirement in the brief. |
| Persona default | `คุณ` (local account), Tester mode | First-run lands on the friendlier “discover” side; both modes remain one click away. |
| Cover art | Generated deterministic gradients + orbital motif; uploaded covers override | Avoids network images and broken placeholders entirely. |
| Language | Thai UI copy, English technical terms; numbers/dates via `th-TH` locale | Owner default; copy is centralised per screen so a future i18n pass is mechanical. |
| Theme default | `light`, with `system` option | Notion-like calm default; respects OS when chosen. |
| Persistence unit | Whole `Database` JSON per mutation | Atomicity and simplicity at this scale; IndexedDB would be the upgrade path, not a rewrite. |
| Notifications | Persisted records with in-app links; no email/push | Brief forbids pretending remote delivery. |
| Chart library | None (CSS bars/progress) | Avoids a heavy dependency; charts in scope are simple distributions. |
| Media URLs | `https:` only (plus safe `data:image/…`) | Blocks `javascript:`/`data:text/html` XSS vectors. |
| Team roles | owner / maintainer / observer | Minimal model that supports “team workspace” without inventing permissions. |

---

## 4. Assumptions explicitly recorded (editable)

1. **AI tools are a category, not a feature.** No language model is called anywhere; “recommendation
   engine” is deterministic scoring shown with reasons.
2. **Credits have no external value** and no redemption path. No prices, invoices or payouts exist.
3. **NDA text is supplied by the developer** per project and acknowledged locally per round; the app
   does not claim legal enforceability.
4. **Timezones** are the device's local zone for deadlines and mission windows. Stored timestamps are
   ISO-8601 UTC.
5. **Moderation is local.** Anyone can open `/moderation` in this simulator; a real deployment would
   require roles and server enforcement.
6. **Seeded activity is fictional but internally consistent** — every XP/credit/reputation point is
   derived from a seeded record, not typed as a static number.
7. **No copy of a seeded persona is “the real user”.** Switching personas rewrites who is acting;
   records keep their original author.

---

## 5. What was intentionally *not* built

- No backend, API server, socket server, cron, email, push, or OAuth.
- No payment/subscription/paywall code.
- No real file upload service; no CDN; no remote analytics.
- No fabricated live metrics, online presence, or AI-generated feedback.
- No multi-language switcher (copy is Thai-first by design).
- No cross-browser automated matrix (Chromium via Playwright only).
