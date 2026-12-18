# BetaSwap — Architecture

This document describes the v1 local-first architecture: how screens, domain rules, services and
storage fit together, and why.

---

## 1. Shape of the system

```
┌──────────────────────────────────────────────────────────────────────┐
│ React pages / feature components                                     │
│  (no direct localStorage, no direct business rules)                  │
└───────────────┬───────────────────────────────┬──────────────────────┘
                │ reads derived data            │ dispatches actions
                ▼                               ▼
┌──────────────────────────────┐  ┌────────────────────────────────────┐
│ store/selectors.ts           │  │ store/useAppStore.ts               │
│  projectCards, activeTests,  │  │  state: { db, settings, toasts }   │
│  recommendations, leaderboard│  │  commit(mutator) → clone → save    │
└──────────────┬───────────────┘  └───────────────┬────────────────────┘
               │                                  │ calls
               ▼                                  ▼
┌──────────────────────────────┐  ┌────────────────────────────────────┐
│ domain/ rules (pure)         │  │ services/* (mutations on a DB copy)│
│  roundAvailability           │  │  projects, participation, feedback │
│  checkEligibility            │  │  social, progression               │
│  joinState, userStats        │  └───────────────┬────────────────────┘
│  leveling, missions, rewards │                  │
└──────────────────────────────┘                  ▼
                                   ┌────────────────────────────────────┐
                                   │ data/storage.ts  (only writer)     │
                                   │  versioned keys, quota handling,   │
                                   │  corrupt backup, import/export     │
                                   └────────────────┬───────────────────┘
                                                    ▼
                                             window.localStorage
```

**Rule of thumb:** a screen never contains an invariant. It asks `domain/rules` what is allowed and
calls a store action whose service re-checks the same rule before writing.

---

## 2. Data flow for a write

```
UI event
  → store action (e.g. participate)
      → cloneDb(state.db)            // shallow-clone every collection
      → service mutates the clone     // may return {ok,error}
      → syncAchievements(activeUser)  // derived, idempotent
      → saveDatabase(clone)           // JSON under betaswap:v1:db
      → set({ db: clone, ... })       // React re-renders
      → pushToast(success | error)
```

Consequences:

- **One write path.** A single `commit()` helper means persistence, quota errors and achievement
  recalculation cannot be forgotten in one screen and present in another.
- **Atomic-ish.** A service throwing aborts before `set()`, so the UI never sees a half-write.
- **Derived counters.** XP, level, credits, reputation, slots used, ratings, unread counts and
  dashboards are recomputed from records/ledgers — never stored as independent numbers.

---

## 3. Entity model

`src/domain/types.ts` defines 30+ typed entities matching the brief. Relationship overview:

```mermaid
erDiagram
  LocalUser ||--o{ Project : owns
  LocalUser ||--o{ UserDevice : has
  Project ||--o{ ProjectMedia : shows
  Project ||--o{ BetaRound : has
  Project ||--o{ ProjectTeamMember : staffed_by
  BetaRound ||--o{ BuildVersion : ships
  BetaRound ||--o{ TestCase : defines
  BetaRound ||--o{ Survey : asks
  Survey ||--o{ SurveyQuestion : contains
  LocalUser ||--o{ Application : submits
  LocalUser ||--o{ Invitation : receives
  BetaRound ||--o{ Membership : enrolls
  LocalUser ||--o{ NdaAcceptance : acknowledges
  Membership ||--o{ TestCaseProgress : tracks
  LocalUser ||--o{ BugReport : authors
  LocalUser ||--o{ Review : authors
  Survey ||--o{ SurveyResponse : answered_by
  BugReport ||--o{ AttachmentRef : attaches
  LocalUser ||--o{ XpEntry : earns
  LocalUser ||--o{ CreditEntry : earns
  LocalUser ||--o{ ReputationEvent : accrues
  LocalUser ||--o{ UserAchievement : unlocks
  LocalUser ||--o{ MissionClaim : claims
  Conversation ||--o{ Message : contains
  Message ||--o{ MessageReaction : reacts
  Conversation ||--o{ ReadReceipt : tracks
  Project ||--o{ Announcement : posts
  LocalUser ||--o{ Notification : receives
  LocalUser ||--o{ Follow : follows
  Project ||--o{ Post : discussed_in
  Post ||--o{ PostComment : has
  LocalUser ||--o{ UserReport : files
```

Identity notes:

- IDs are stable strings (`p_…`, `r_…`, `bug_…`) generated locally, with seeded readable IDs for
  demo records (`p_pocketledger`, `r_od_1`).
- Every record carries `createdAt`; mutable records carry `updatedAt`.
- Feedback carries `status`, `decision` and an append-only `history` of `FeedbackEvent`.
- Reward ledgers carry a **stable `key`** derived from the business event.

---

## 4. Invariants and where they live

| Invariant | Implementation |
| --- | --- |
| One participation per tester per round | `requestParticipation` checks membership + active application before writing |
| Capacity never exceeded | `occupiedSlots` / `slotsRemaining`; approval re-checks capacity |
| Closed / archived / expired / paused rounds deny joins | `roundAvailability` + `joinState` |
| Private betas need approval | `round.access === 'closed'` → `Application` instead of `Membership` |
| NDA recorded per person/round/version | `NdaAcceptance` unique by `(userId, roundId)`; join refuses without acceptance |
| Rewards are idempotent | ledger `key` uniqueness in `grantXp` / `grantCredits` / `grantReputation` |
| Level is deterministic | `levelFromXp` from the quadratic threshold `50·(n−1)·n` |
| Missions reset by local period | `periodFor(cadence)` + derived counts; no timers |
| Feedback belongs to a valid round and member | `assertMembership` in bug/review/survey writes |
| Decisions only by project team | `decideFeedback` checks owner/maintainer |
| Mentions/reactions are local-only | text tokens resolved against local handles at send time |

Pure functions are unit tested directly (see `docs/QA_REPORT.md`).

---

## 5. Persistence & resilience

Namespace: `betaswap:v1:*`

| Key | Content |
| --- | --- |
| `betaswap:v1:db` | `Database` JSON (schemaVersion + 31 collections) |
| `betaswap:v1:settings` | theme, active persona, workspace role, reduce-motion, seededAt |
| `betaswap:v1:corrupt:<ts>` | raw backup of unparseable payload (best effort) |

Failure handling:

1. **Empty store** → seed once (`seededAt` recorded). Never re-seeded over user edits.
2. **Corrupt JSON** → copy raw payload to a corrupt-backup key, warn in the shell, start from seed.
3. **Old schema / missing fields** → `normalizeDatabase` rebuilds every record field-by-field with
   fallbacks, drops records without ids, and repairs referential integrity (orphaned rounds, bugs,
   posts, reactions, progress… are removed). A report of what was repaired is surfaced as a banner.
4. **Quota exceeded** → `saveDatabase` returns `{ok:false, kind:'quota'}`; the shell shows a
   persistent error bar and a toast, and Settings explains how to free space. Nothing pretends to
   have saved.
5. **Blocked storage** (private mode) → probe fails, the UI warns that data will not persist.
6. **Attachments** → images are downscaled/re-encoded (≤960 px, ≤ ~140 KB data URL); videos and
   large files are stored as URLs only with an explicit note.

Import/export bundles (`{app, version, exportedAt, database, settings}`) allow backup and restore.

---

## 6. Theming and design system

- CSS custom properties (`--surface`, `--ink`, `--brand`, …) exposed as Tailwind colours
  (`bg-surface`, `text-ink`, `border-line`). One token set, two palettes (`.light` / `.dark`).
- Theme is applied to `<html>` **before paint** by a small inline script in `index.html` to avoid a
  flash of the wrong palette.
- `data-reduce-motion="true"` plus `prefers-reduced-motion` disable transitions/animations.
- Typography: Inter with Thai-capable fallbacks (`IBM Plex Sans Thai`, `Noto Sans Thai`,
  `Leelawadee UI`) — all system-local, no web-font request.
- Reusable primitives: `Button`, `Badge`, `Card`, `Avatar`, `ProgressBar`, `Stars`, `EmptyState`,
  `StatTile`, `Modal`, `ConfirmDialog`, `Menu`, `Toaster`; form controls `Field`, `Input`,
  `Textarea`, `Select`, `Checkbox`, `Switch`, `SegmentedControl`, `TagInput`, `StarsInput`.
- Cover art is generated locally (deterministic gradient + orbital SVG motif per project) so no
  broken images and no network dependency; uploaded covers override it.

---

## 7. Routing

`React Router` with real URLs: `/feed`, `/explore`, `/projects/:projectId?tab=…&round=…`,
`/tester/tests/:roundId`, `/developer/projects/:projectId`, `/feedback/:feedbackId`,
`/users/:handle`, `/messages/:conversationId`, `/moderation`, `/settings`, `/leaderboard`.
Tabs are query-param driven so a link can deep-link into a specific tab.

Mobile navigation: fixed bottom bar with role-relevant destinations + "เพิ่มเติม" sheet; the
sidebar becomes a drawer. Content is not merely compressed desktop layout.

---

## 8. Testing strategy

- **Domain unit tests** (`src/domain/rules.test.ts`): levels, availability (open/full/expired/paused),
  eligibility, join-state matrix, participation writes, capacity, NDA, archived projects.
- **Service tests** (`src/services/*.test.ts`): application approval, duplicate decisions, capacity
  refusal, invitation/Nda flows, completion idempotency, removal, reward idempotency, rejection
  reasons, resubmission, survey validation, achievement single-unlock.
- **Persistence tests** (`src/data/storage.test.ts`): round-trip, usage, corrupt backup, quota
  failure mode, orphan repair, schema-version migration, export/import.
- **Render smoke tests** (`src/app.smoke.test.tsx`): mounts 16 real routes against the real store and
  seed, asserting no React runtime errors; plus a store-integration test that writes a project and
  verifies it lands in `localStorage`.
- **Visual QA**: headless Chromium screenshots of desktop/mobile, light/dark (see `docs/QA_REPORT.md`).

---

## 9. Deliberate trade-offs

| Trade-off | Why |
| --- | --- |
| Full-DB JSON write per mutation | Simplicity + atomicity at this data size; no partial-collection drift |
| No IndexedDB | Owner selected `localStorage`; keeps the model easy to inspect and migrate |
| Client-side derived analytics | Avoids duplicate counters; rebuilds from source events |
| Rules duplicated in UI and service | UI needs to explain *why* it blocks; the service is the enforcement point |
| No i18n framework | Brief asks Thai-first copy with English technical terms; i18n is not a v1 goal |
| Generated cover art | No network, no broken images, deterministic visual identity |
