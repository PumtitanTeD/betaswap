# Future Backend — Supabase + PostgreSQL Migration Blueprint

> **Not connected.** v1 runs entirely on `localStorage`. Nothing in this document is executed at
> runtime; there is no Supabase client, no network call, no service-role key. This is the plan for a
> future, owner-approved deployment.

The goal is a migration that keeps the existing domain model, service boundaries and UI intact:
repositories swap their implementation, screens keep calling the same actions.

---

## 1. Why Supabase + PostgreSQL

| Need | How Supabase/Postgres covers it |
| --- | --- |
| Relational marketplace data (projects ↔ rounds ↔ memberships ↔ feedback) | Foreign keys, constraints, transactions |
| Real authentication + row ownership | Supabase Auth (JWT) + RLS policies |
| Server-authoritative XP/credits | Postgres functions + `unique` event keys, called only from trusted RPC |
| Realtime chat / notifications | Supabase Realtime on `messages`, `notifications` (RLS-filtered) |
| Attachments | Storage buckets with signed URLs and size/MIME policies |
| Moderation & audit | Tables + append-only audit log |
| Operational simplicity | Managed Postgres, migrations as SQL, no custom server fleet |

Alternative stack (Node/Fastify + Postgres + Postgres LISTEN/NOTIFY) is viable; the schema below is
portable. Supabase is chosen because it collapses auth, storage, RLS and realtime into one audited
platform with a free tier.

---

## 2. Target architecture

```
React SPA (this app, repositories swapped)
        │  supabase-js (JWT from Auth)
        ▼
Supabase API ── PostgREST (RLS enforced) ── PostgreSQL 16
        │                                    ├─ tables + constraints
        ├─ Realtime (messages, notifications)├─ RPC functions (authoritative rewards)
        ├─ Storage (covers, attachments)     ├─ triggers (audit, counters)
        └─ Auth (email/OAuth, MFA)           └─ RLS policies per role
```

Rules that must survive the migration:

1. **The client never decides a reward.** `POST /rpc/decide_feedback` validates membership in the
   project team, writes the decision, and computes XP/credits server-side inside one transaction.
2. **Idempotency is a database constraint**, not UI logic: `unique (user_id, key)` on
   `xp_ledger` and `credit_ledger`.
3. **Capacity is enforced by a constraint/trigger**, not just a client check: a round cannot exceed
   `slots` active+completed memberships.
4. **Client-side checks become UX hints**; Postgres policies become the authority.

---

## 3. Schema overview

Full DDL: [`supabase/schema.sql`](../supabase/schema.sql). Summary:

| Table | Key columns | Notes |
| --- | --- | --- |
| `profiles` | `id uuid pk → auth.users`, `handle citext unique`, `display_name`, `bio`, `skills text[]`, `interests text[]`, `is_demo bool` | Profile row created by trigger on signup |
| `user_devices` | `user_id`, `platform platform_kind`, `label`, `os` | Max 20 per user (trigger) |
| `projects` | `owner_id`, `status project_status`, `access beta_access`, `category`, `platforms platform_kind[]`, `links jsonb`, `nda_text`, `terms` | `slug citext unique` for SEO-friendly URLs |
| `project_media` | `project_id`, `kind`, `url`, `caption`, `embedded bool` | `embedded=false` for Storage/CDN URLs |
| `project_team` | `(project_id, user_id)` pk, `role team_role` | Drives `is_project_team()` in RLS |
| `beta_rounds` | `project_id`, `number`, `status`, `access`, `slots`, `starts_at`, `ends_at`, `reward_xp`, `reward_credits`, `nda_required` | `unique (project_id, number)` |
| `build_versions` | `round_id`, `version`, `notes`, `released_at` | |
| `eligibility_rules` | `round_id pk`, `min_level`, `min_reputation`, `required_platforms` | 1:1 with round |
| `test_cases` | `round_id`, `title`, `order_index`, `required` | |
| `test_case_progress` | `(test_case_id, user_id)` pk, `done`, `note` | |
| `surveys`, `survey_questions` | `round_id`, ordered questions, `type`, `options jsonb` | |
| `survey_responses` | `survey_id`, `user_id` unique, `answers jsonb`, `status` | Drafts allowed |
| `applications` | `round_id`, `user_id`, `status`, `decided_by`, `decision_note` | Partial unique: one open application per (round,user) |
| `invitations` | `round_id`, `user_id`, `status`, `invited_by` | Partial unique while pending |
| `memberships` | `round_id`, `user_id`, `status`, `source`, `nda_acceptance_id` | `unique (round_id, user_id)` |
| `nda_acceptances` | `round_id`, `user_id`, `nda_version`, `accepted_at`, `ip inet`, `user_agent` | Immutable; one per round/user/version |
| `bug_reports` | `round_id`, `author_id`, `severity`, `steps`, `expected`, `actual`, `environment jsonb`, `status` | `history` in `feedback_events` |
| `reviews` | `round_id`, `author_id`, `rating 1..5`, `title`, `body`, `status` | Unique per round/author |
| `feedback_decisions` | `submission_kind`, `submission_id`, `status`, `reason`, `bonus_xp`, `decided_by` | Append-only decisions |
| `feedback_events` | `submission_kind`, `submission_id`, `status`, `note`, `actor_id` | Status timeline |
| `attachments` | `submission_kind`, `submission_id`, `kind`, `storage_path`/`url`, `bytes` | Storage-backed |
| `xp_ledger` | `user_id`, `key text`, `amount int`, `source xp_source`, `source_id`, `created_at` | `unique (user_id, key)` |
| `credit_ledger` | same shape | `unique (user_id, key)` |
| `reputation_events` | `user_id`, `delta`, `reason`, `source_id` | Unique `(user_id, reason, source_id)` |
| `achievements` | catalogue: `code`, `threshold`, `metric`, `xp_reward` | Seeded reference table |
| `user_achievements` | `(user_id, code)` pk, `unlocked_at` | |
| `missions`, `mission_claims` | definition + `(user_id, mission_code, period_key)` unique | Claim-once per period |
| `conversations`, `conversation_participants` | DM (`kind='dm'`) or project chat | Participants table enables RLS |
| `messages`, `message_reactions`, `read_receipts` | `body`, `reply_to_id`, `mentions uuid[]` | Realtime on `messages` |
| `announcements` | `project_id`, `round_id`, `pinned` | |
| `notifications` | `user_id`, `kind`, `link`, `read_at` | Realtime per user |
| `follows` | `(user_id, target_type, target_id)` unique | |
| `posts`, `post_comments`, `post_reactions` | feed + discussions | |
| `user_reports` | `reporter_id`, `target_type`, `target_id`, `status`, `resolved_by` | |
| `audit_log` | `actor_id`, `action`, `entity`, `entity_id`, `before jsonb`, `after jsonb` | Append-only, service-owned |

### Derived values, not stored counters

- `level` is computed from `sum(xp_ledger.amount)` — either on the fly in a view
  `user_stats` or maintained by a trigger that recomputes on insert.
- `reputation` = `sum(reputation_events.delta)`.
- `slots_used` = `count(memberships where status in ('active','completed'))`; enforced with
  `BEFORE INSERT/UPDATE` trigger raising `ROUND_FULL`.
- Project rating = `avg(reviews.rating)` excluding rejected reviews (view `project_ratings`).

---

## 4. Authentication & authorization

### Auth

- Supabase Auth: email magic link + Google/GitHub OAuth (owner decision), optional MFA.
- A `profiles` row is created by an `after insert on auth.users` trigger; `handle` is generated and
  must be unique.
- `is_demo` profiles are **not** created in production; seeded demo data is excluded from the
  production dataset entirely.

### Roles

- `authenticated` — every signed-in user.
- `service_role` — server jobs/migrations only; never in the browser.
- Moderation is a `moderators` table (or `app_metadata.role = 'moderator'`); RLS checks
  `is_moderator()`.

### RLS policy outline (see `schema.sql` for executable versions)

| Table | Read | Write |
| --- | --- | --- |
| `profiles` | public (public fields) | own row only |
| `projects` | published, or owner/team/member, or moderator | owner/team (`is_project_team`) |
| `beta_rounds` | if project readable | project owner |
| `applications` | applicant + project team + moderator | applicant inserts/withdraws; team decides |
| `invitations` | invitee + project team | project team creates/revokes; invitee responds |
| `memberships` | participant + project team | team approves/removes; participant completes own |
| `nda_acceptances` | own + project team | insert only, own user, no update/delete |
| `bug_reports` / `reviews` | author + project team (+ public accepted reviews if configured) | author before acceptance; team decides |
| `survey_responses` | respondent + project team | respondent until submitted |
| `xp_ledger` / `credit_ledger` / `reputation_events` | own; team sees aggregates | **no client writes** — RPC only |
| `messages` | conversation participants | participants, own messages, edit window |
| `notifications` | own | update own `read_at` only |
| `user_reports` | reporter + moderator | reporter creates; moderator resolves |
| `audit_log` | moderator only | service only |

Key helper functions:

```sql
create function is_project_team(p_project uuid) returns boolean language sql stable as $$
  select exists (
    select 1 from project_team t
    where t.project_id = p_project and t.user_id = auth.uid()
  ) or exists (
    select 1 from projects p where p.id = p_project and p.owner_id = auth.uid()
  );
$$;
```

---

## 5. Server-authoritative rewards

All reward writes become RPC functions with `security definer`, `set search_path = public`:

```sql
create or replace function decide_feedback(
  p_kind submission_kind,
  p_id uuid,
  p_status feedback_status,
  p_reason text,
  p_bonus_xp int default 0
) returns jsonb
language plpgsql security definer as $$
declare v_project uuid; v_author uuid; v_title text;
begin
  -- resolve submission → project/author, verify is_project_team(v_project)
  -- insert into feedback_decisions + feedback_events
  -- on accepted: insert xp_ledger(user_id, key, amount, source, source_id)
  --   with unique (user_id, key) → duplicate awards raise unique_violation and are swallowed
  -- on accepted with bonus: insert xp_ledger(... 'bonus:...', p_bonus_xp)
  -- on rejected/needs-revision: insert reputation_events
  -- call sync_achievements(v_author)
  return jsonb_build_object('ok', true, 'granted', true);
end; $$;
```

Rules:

- `p_bonus_xp` clamped to `0..200` in SQL (`greatest(0, least(200, p_bonus_xp))`).
- Ledger keys are derived in SQL exactly as in v1 (`'bug-accepted:'||p_id`) so retries are safe.
- Rate limit: `decide_feedback` limited by a per-user token bucket (see §7).

Level formula stays identical to keep historic XP meaningful:

```sql
create function level_from_xp(total int) returns int language sql immutable as $$
  select greatest(1, floor((1 + sqrt(1 + 4 * (total::numeric / 50))) / 2)::int);
$$;
```

---

## 6. Storage strategy

| Bucket | Public | Contents | Policy |
| --- | --- | --- | --- |
| `project-covers` | yes (CDN) | cover images | owner write, ≤ 4 MB, `image/*` |
| `attachments` | no (signed URLs, 7 days) | bug screenshots, videos | author write, ≤ 25 MB; project team read |
| `avatars` | yes | profile pictures | own write, ≤ 2 MB |

- Validate MIME by magic bytes in an Edge Function before moving into the durable bucket.
- Store `storage_path` (not a public URL) for private objects; generate signed URLs on read.
- Video: prefer signed URL + client-side thumbnail; never base64 in Postgres.

---

## 7. Realtime, notifications, rate limiting

- `messages`, `message_reactions`, `notifications`: Supabase Realtime with RLS; clients subscribe to
  their `conversation_id`/`user_id`.
- Notifications are rows (not push). Email/push are out of scope unless separately approved.
- Rate limits: `rate_limit_events(user_id, action, window_start, count)` with `check_rate_limit()`
  called by RPCs — e.g. 30 messages/min, 10 applications/hour, 60 feedback decisions/hour,
  5 reports/hour.
- Mentions: parse `@handle` server-side into `mentions uuid[]` and fan out notifications.

---

## 8. Moderation, audit, NDA

- `user_reports` with `status`, `resolution_note`, `resolved_by`; moderators see a queue.
- `audit_log` written by triggers for `projects`, `memberships`, `feedback_decisions`,
  `xp_ledger`, `user_reports` (service-owned; not writable by clients).
- NDA: store `nda_version`, `accepted_at`, `ip inet`, `user_agent`, and a SHA-256 of the rendered
  text (`content_hash`) so a later dispute can verify *which* text was accepted. Do not claim legal
  enforceability in the UI without legal review.
- Account deletion: soft-delete `profiles.deleted_at`, anonymise authored content where required,
  keep ledger rows for audit with `user_id` retained but profile anonymised.

---

## 9. Data migration from `localStorage`

Two paths; both recommended:

### A. One-off importer (per user)
1. Read bundle: `{ app, version, exportedAt, database, settings }` (v1 export).
2. Map v1 collections → tables with the ID mapping table below.
3. Insert with `service_role` in a single transaction per user; rewrite all `*Id` references using
   the mapping.
4. Recompute derived values from ledgers; ignore stale counters (there are none stored).
5. Verify counts + spot-check 10 records, then mark `profiles.migrated_at`.

### B. Seed script for the demo dataset
- Run the same mapping over `createSeedDatabase()` output to populate a staging project with demo
  personas (`is_demo = true`), useful for previews and QA.

### ID mapping

| v1 id | production |
| --- | --- |
| `u_*` | `profiles.id` (new uuid, keep `legacy_id text` for traceability) |
| `p_*` | `projects.id` |
| `r_*` | `beta_rounds.id` |
| `m_*`, `app_*`, `inv_*` | respective tables |
| `bug_*`, `rev_*`, `sr_*` | `submissions`-style tables (+ `kind`) |
| ledger `key` | preserved verbatim → idempotency survives migration |

Rollback: keep the v1 JSON bundle uploaded to a private bucket before import; importer is idempotent
per `legacy_id` so a retry does not duplicate.

---

## 10. Client changes after migration

| Concern | Change |
| --- | --- |
| Repository layer | `data/storage.ts` replaced by `repositories/pg/*` implementing the same interfaces (`ProjectRepo`, `ParticipationRepo`, …) |
| Store | `commit(mutator)` becomes async command → optimistic update → server result reconcile |
| Session | `Local Persona Simulator` removed; `AuthProvider` supplies `user.id` |
| Theme/persona settings | `user_settings` table or `localStorage` (non-authoritative preference) |
| Recommendations | Still rules-based client/edge function; no fabricated AI unless separately approved |
| Errors | Map Postgres error codes (`ROUND_FULL`, `NOT_TEAM_MEMBER`, `UNIQUE_VIOLATION`) to the same Thai messages used today |

---

## 11. Non-negotiables for go-live

1. Remove `is_demo` data from production tables.
2. Enable RLS on every table; test policies with `authenticated` and `anon` roles.
3. Move all reward logic to RPC; drop any client write path to ledgers.
4. Enforce capacity/deadline/NDA inside SQL triggers, not only in the UI.
5. Add rate limiting to messaging, applications, reports and decisions.
6. Legal review of NDA copy, privacy policy and data-retention.
7. Backups: PITR enabled, weekly restore drill.
8. Observability: slow-query log + error tracking; no PII in logs.
