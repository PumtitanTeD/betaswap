-- =====================================================================
-- BetaSwap — FUTURE PostgreSQL/Supabase schema
-- =====================================================================
-- DOCUMENTATION ARTIFACT ONLY.
-- Nothing in the running v1 app executes this file: v1 persists everything
-- in browser localStorage. This schema is the target for a future,
-- owner-approved migration (see docs/FUTURE_BACKEND.md).
--
-- Conventions
--   * snake_case columns, camelCase JSON at the API edge
--   * uuid primary keys (gen_random_uuid)
--   * created_at/updated_at on mutable rows
--   * money does not exist; XP/credits are non-monetary integers
--   * all client-facing tables have RLS enabled
-- =====================================================================

create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- ---------------------------------------------------------------------
-- Enumerations
-- ---------------------------------------------------------------------
create type platform_kind   as enum ('web','android','ios','windows','macos','linux','roblox','console','api');
create type category_kind   as enum ('web-app','mobile-app','game','desktop-app','ai-tool','saas','api-tool','other');
create type project_status  as enum ('draft','published','paused','closed','archived');
create type beta_access     as enum ('open','closed');
create type round_status    as enum ('draft','scheduled','open','closed','archived');
create type application_status as enum ('pending','approved','declined','withdrawn');
create type invitation_status  as enum ('pending','accepted','declined','revoked','expired');
create type membership_status  as enum ('active','completed','removed');
create type membership_source  as enum ('open-join','application','invitation');
create type feedback_status as enum ('submitted','needs-revision','accepted','rejected');
create type submission_kind as enum ('bug','review','survey');
create type severity_kind   as enum ('low','medium','high','critical');
create type question_type   as enum ('rating','scale','single','multi','text');
create type xp_source       as enum ('test-joined','checklist-completed','bug-accepted','review-accepted','survey-submitted','bonus','mission','achievement');
create type notification_kind as enum ('application','invitation','feedback','decision','message','mention','reward','achievement','mission','announcement','system');
create type report_target   as enum ('profile','project','message','post');
create type report_status   as enum ('open','reviewing','resolved','dismissed');
create type team_role       as enum ('owner','maintainer','observer');
create type post_kind       as enum ('update','launch','discussion','milestone','question');

-- ---------------------------------------------------------------------
-- Profiles & identity
-- ---------------------------------------------------------------------
create table profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  handle        citext unique not null check (handle ~ '^[a-z0-9_]{3,32}$'),
  display_name  text not null check (char_length(display_name) between 1 and 60),
  headline      text not null default '',
  bio           text not null default '',
  avatar_url    text,
  avatar_color  text not null default '#5b5bd6',
  location      text not null default '',
  skills        text[] not null default '{}',
  interests     text[] not null default '{}',
  links         jsonb not null default '[]'::jsonb,
  is_demo       boolean not null default false,
  legacy_id     text unique,                 -- v1 `u_*` id, for migration traceability
  migrated_at   timestamptz,
  deleted_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index profiles_handle_idx on profiles (handle);

create table user_devices (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  label      text not null,
  platform   platform_kind not null,
  os         text not null default '',
  created_at timestamptz not null default now()
);
create index user_devices_user_idx on user_devices (user_id);

create table user_roles (
  user_id uuid not null references profiles(id) on delete cascade,
  role    text not null check (role in ('tester','developer','moderator')),
  primary key (user_id, role)
);

-- ---------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------
create table projects (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references profiles(id) on delete restrict,
  slug          citext unique not null,
  title         text not null check (char_length(title) between 3 and 80),
  tagline       text not null check (char_length(tagline) between 10 and 160),
  description   text not null check (char_length(description) between 60 and 5000),
  category      category_kind not null,
  tags          text[] not null default '{}' check (array_length(tags,1) is null or array_length(tags,1) <= 8),
  platforms     platform_kind[] not null check (array_length(platforms,1) >= 1),
  access        beta_access not null default 'closed',
  status        project_status not null default 'draft',
  links         jsonb not null default '{"website":"","download":"","earlyAccess":""}'::jsonb,
  terms         text not null default '',
  nda_required  boolean not null default false,
  nda_text      text not null default '',
  min_level     int not null default 1 check (min_level between 1 and 50),
  min_reputation int not null default 0 check (min_reputation >= 0),
  legacy_id     text unique,
  published_at  timestamptz,
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index projects_status_idx on projects (status, published_at desc);
create index projects_category_idx on projects (category);
create index projects_owner_idx on projects (owner_id);
create index projects_tags_gin on projects using gin (tags);
create index projects_platforms_gin on projects using gin (platforms);

create table project_media (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  kind       text not null check (kind in ('image','video','link')),
  url        text not null check (url ~ '^https://'),
  caption    text not null default '',
  embedded   boolean not null default false,
  sort_order int not null default 0
);
create index project_media_project_idx on project_media (project_id, sort_order);

create table project_team (
  project_id uuid not null references projects(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  role       team_role not null default 'observer',
  added_at   timestamptz not null default now(),
  primary key (project_id, user_id)
);

create table beta_rounds (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references projects(id) on delete cascade,
  number         int not null check (number >= 1),
  name           text not null check (char_length(name) >= 3),
  access         beta_access not null,
  status         round_status not null default 'draft',
  slots          int not null check (slots between 1 and 500),
  starts_at      timestamptz not null,
  ends_at        timestamptz not null,
  instructions   text not null,
  reward_xp      int not null default 80 check (reward_xp between 0 and 1000),
  reward_credits int not null default 20 check (reward_credits between 0 and 500),
  nda_required   boolean not null default false,
  legacy_id      text unique,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (project_id, number),
  check (ends_at > starts_at)
);
create index beta_rounds_open_idx on beta_rounds (status, ends_at);

create table eligibility_rules (
  round_id          uuid primary key references beta_rounds(id) on delete cascade,
  min_level         int not null default 1 check (min_level between 1 and 50),
  min_reputation    int not null default 0,
  required_platforms platform_kind[] not null default '{}',
  notes             text not null default ''
);

create table build_versions (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  round_id    uuid not null references beta_rounds(id) on delete cascade,
  version     text not null,
  notes       text not null default '',
  released_at timestamptz not null default now(),
  created_at  timestamptz not null default now()
);
create index build_versions_round_idx on build_versions (round_id, released_at desc);

-- ---------------------------------------------------------------------
-- Test plans & surveys
-- ---------------------------------------------------------------------
create table test_cases (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  round_id    uuid not null references beta_rounds(id) on delete cascade,
  title       text not null check (char_length(title) >= 3),
  description text not null default '',
  order_index int not null default 0,
  required    boolean not null default true,
  created_at  timestamptz not null default now()
);
create index test_cases_round_idx on test_cases (round_id, order_index);

create table test_case_progress (
  test_case_id uuid not null references test_cases(id) on delete cascade,
  user_id      uuid not null references profiles(id) on delete cascade,
  done         boolean not null default false,
  note         text not null default '',
  updated_at   timestamptz not null default now(),
  primary key (test_case_id, user_id)
);

create table surveys (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  round_id    uuid not null references beta_rounds(id) on delete cascade unique,
  title       text not null,
  description text not null default '',
  created_at  timestamptz not null default now()
);

create table survey_questions (
  id         uuid primary key default gen_random_uuid(),
  survey_id  uuid not null references surveys(id) on delete cascade,
  type       question_type not null,
  label      text not null,
  help       text not null default '',
  required   boolean not null default false,
  options    jsonb not null default '[]'::jsonb,
  sort_order int not null default 0
);
create index survey_questions_survey_idx on survey_questions (survey_id, sort_order);

create table survey_responses (
  id           uuid primary key default gen_random_uuid(),
  survey_id    uuid not null references surveys(id) on delete cascade,
  project_id   uuid not null references projects(id) on delete cascade,
  round_id     uuid not null references beta_rounds(id) on delete cascade,
  user_id      uuid not null references profiles(id) on delete cascade,
  answers      jsonb not null default '{}'::jsonb,
  status       text not null default 'draft' check (status in ('draft','submitted')),
  submitted_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (survey_id, user_id)
);

-- ---------------------------------------------------------------------
-- Participation
-- ---------------------------------------------------------------------
create table applications (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references projects(id) on delete cascade,
  round_id      uuid not null references beta_rounds(id) on delete cascade,
  user_id       uuid not null references profiles(id) on delete cascade,
  message       text not null default '' check (char_length(message) <= 500),
  status        application_status not null default 'pending',
  decided_at    timestamptz,
  decided_by    uuid references profiles(id),
  decision_note text not null default '',
  legacy_id     text unique,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index applications_open_unique
  on applications (round_id, user_id)
  where status in ('pending','approved');
create index applications_project_idx on applications (project_id, status);

create table invitations (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references projects(id) on delete cascade,
  round_id     uuid not null references beta_rounds(id) on delete cascade,
  user_id      uuid not null references profiles(id) on delete cascade,
  invited_by   uuid not null references profiles(id),
  message      text not null default '',
  status       invitation_status not null default 'pending',
  responded_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index invitations_pending_unique
  on invitations (round_id, user_id) where status = 'pending';

create table nda_acceptances (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references profiles(id) on delete cascade,
  project_id   uuid not null references projects(id) on delete cascade,
  round_id     uuid not null references beta_rounds(id) on delete cascade,
  nda_version  text not null default 'v1',
  content_hash text not null,          -- sha256 of the rendered NDA text
  accepted_at  timestamptz not null default now(),
  ip           inet,
  user_agent   text,
  unique (user_id, round_id, nda_version)
);

create table memberships (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references projects(id) on delete cascade,
  round_id          uuid not null references beta_rounds(id) on delete cascade,
  user_id           uuid not null references profiles(id) on delete cascade,
  status            membership_status not null default 'active',
  source            membership_source not null,
  nda_acceptance_id uuid references nda_acceptances(id),
  joined_at         timestamptz not null default now(),
  completed_at      timestamptz,
  updated_at        timestamptz not null default now(),
  unique (round_id, user_id)
);
create index memberships_round_idx on memberships (round_id, status);
create index memberships_user_idx on memberships (user_id, status);

-- ---------------------------------------------------------------------
-- Feedback
-- ---------------------------------------------------------------------
create table bug_reports (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references projects(id) on delete cascade,
  round_id     uuid not null references beta_rounds(id) on delete cascade,
  build_id     uuid references build_versions(id),
  author_id    uuid not null references profiles(id) on delete cascade,
  title        text not null check (char_length(title) between 8 and 140),
  description  text not null check (char_length(description) >= 20),
  severity     severity_kind not null,
  steps        text not null check (char_length(steps) >= 10),
  expected     text not null,
  actual       text not null,
  environment  jsonb not null,
  status       feedback_status not null default 'submitted',
  legacy_id    text unique,
  submitted_at timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index bug_reports_round_idx on bug_reports (round_id, status);
create index bug_reports_author_idx on bug_reports (author_id);

create table reviews (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references projects(id) on delete cascade,
  round_id     uuid not null references beta_rounds(id) on delete cascade,
  author_id    uuid not null references profiles(id) on delete cascade,
  rating       int not null check (rating between 1 and 5),
  title        text not null,
  body         text not null check (char_length(body) >= 20),
  status       feedback_status not null default 'submitted',
  legacy_id    text unique,
  submitted_at timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (round_id, author_id)
);
create index reviews_project_idx on reviews (project_id, status);

create table feedback_decisions (
  id            uuid primary key default gen_random_uuid(),
  submission_kind submission_kind not null,
  submission_id uuid not null,
  status        feedback_status not null check (status in ('accepted','needs-revision','rejected')),
  reason        text not null default '',
  bonus_xp      int not null default 0 check (bonus_xp between 0 and 200),
  decided_by    uuid not null references profiles(id),
  decided_at    timestamptz not null default now()
);
create index feedback_decisions_submission_idx on feedback_decisions (submission_kind, submission_id);

create table feedback_events (
  id            uuid primary key default gen_random_uuid(),
  submission_kind submission_kind not null,
  submission_id uuid not null,
  status        feedback_status not null,
  note          text not null default '',
  actor_id      uuid references profiles(id),
  at            timestamptz not null default now()
);

create table attachments (
  id            uuid primary key default gen_random_uuid(),
  submission_kind submission_kind not null,
  submission_id uuid not null,
  kind          text not null check (kind in ('image','video','link')),
  storage_path  text,
  url           text,
  name          text not null,
  bytes         bigint not null default 0,
  check (storage_path is not null or url ~ '^https://')
);

-- ---------------------------------------------------------------------
-- Progression (server-authoritative)
-- ---------------------------------------------------------------------
create table xp_ledger (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  key        text not null,
  amount     int not null,
  source     xp_source not null,
  reason     text not null default '',
  source_id  text,
  created_at timestamptz not null default now(),
  unique (user_id, key)                 -- idempotency guarantee
);
create index xp_ledger_user_idx on xp_ledger (user_id, created_at desc);

create table credit_ledger (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  key        text not null,
  amount     int not null,
  reason     text not null default '',
  source_id  text,
  created_at timestamptz not null default now(),
  unique (user_id, key)
);

create table reputation_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  delta      int not null,
  reason     text not null,
  source_id  text,
  created_at timestamptz not null default now(),
  unique (user_id, reason, source_id)
);

create table achievements (
  code        text primary key,
  name        text not null,
  description text not null,
  criteria    text not null,
  tier        text not null check (tier in ('bronze','silver','gold')),
  metric      text not null,
  threshold   int not null,
  xp_reward   int not null default 0
);

create table user_achievements (
  user_id    uuid not null references profiles(id) on delete cascade,
  code       text not null references achievements(code),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, code)
);

create table missions (
  code          text primary key,
  title         text not null,
  description   text not null,
  cadence       text not null check (cadence in ('daily','weekly')),
  metric        text not null,
  target        int not null,
  xp_reward     int not null default 0,
  credit_reward int not null default 0
);

create table mission_claims (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references profiles(id) on delete cascade,
  mission_code text not null references missions(code),
  period_key   text not null,
  claimed_at   timestamptz not null default now(),
  unique (user_id, mission_code, period_key)      -- claim once per period
);

-- ---------------------------------------------------------------------
-- Communication & community
-- ---------------------------------------------------------------------
create table conversations (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('dm','project')),
  project_id uuid references projects(id) on delete cascade,
  round_id   uuid references beta_rounds(id) on delete cascade,
  title      text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'project') = (project_id is not null))
);

create table conversation_participants (
  conversation_id uuid not null references conversations(id) on delete cascade,
  user_id         uuid not null references profiles(id) on delete cascade,
  joined_at       timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  author_id       uuid not null references profiles(id) on delete cascade,
  body            text not null check (char_length(body) between 1 and 2000),
  reply_to_id     uuid references messages(id) on delete set null,
  mentions        uuid[] not null default '{}',
  edited_at       timestamptz,
  deleted_at      timestamptz,
  created_at      timestamptz not null default now()
);
create index messages_conversation_idx on messages (conversation_id, created_at desc);

create table message_reactions (
  message_id uuid not null references messages(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  emoji      text not null check (char_length(emoji) <= 8),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table read_receipts (
  conversation_id uuid not null references conversations(id) on delete cascade,
  user_id         uuid not null references profiles(id) on delete cascade,
  last_read_at    timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table announcements (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  round_id   uuid references beta_rounds(id) on delete cascade,
  author_id  uuid not null references profiles(id),
  title      text not null,
  body       text not null,
  pinned     boolean not null default false,
  created_at timestamptz not null default now()
);

create table notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  kind       notification_kind not null,
  title      text not null,
  body       text not null default '',
  link       text not null default '/',
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications (user_id, created_at desc);

create table follows (
  user_id     uuid not null references profiles(id) on delete cascade,
  target_type text not null check (target_type in ('project','user')),
  target_id   uuid not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

create table posts (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid not null references profiles(id) on delete cascade,
  project_id uuid references projects(id) on delete cascade,
  round_id   uuid references beta_rounds(id) on delete set null,
  kind       post_kind not null default 'update',
  body       text not null check (char_length(body) between 10 and 2000),
  pinned     boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index posts_created_idx on posts (created_at desc);

create table post_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references posts(id) on delete cascade,
  author_id  uuid not null references profiles(id) on delete cascade,
  body       text not null,
  reply_to_id uuid references post_comments(id) on delete set null,
  mentions   uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create table post_reactions (
  post_id    uuid not null references posts(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  emoji      text not null,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, emoji)
);

create table user_reports (
  id              uuid primary key default gen_random_uuid(),
  reporter_id     uuid not null references profiles(id) on delete cascade,
  target_type     report_target not null,
  target_id       uuid not null,
  target_label    text not null default '',
  reason          text not null,
  details         text not null default '',
  status          report_status not null default 'open',
  resolved_at     timestamptz,
  resolved_by     uuid references profiles(id),
  resolution_note text not null default '',
  created_at      timestamptz not null default now()
);
create index user_reports_status_idx on user_reports (status, created_at desc);

create table audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid references profiles(id),
  action     text not null,
  entity     text not null,
  entity_id  text not null,
  before     jsonb,
  after      jsonb,
  at         timestamptz not null default now()
);
create index audit_log_entity_idx on audit_log (entity, entity_id, at desc);

-- ---------------------------------------------------------------------
-- Derived views
-- ---------------------------------------------------------------------
create view user_stats as
select p.id as user_id,
       coalesce((select sum(amount) from xp_ledger where user_id = p.id), 0)::int as xp,
       coalesce((select sum(amount) from credit_ledger where user_id = p.id), 0)::int as credits,
       coalesce((select sum(delta) from reputation_events where user_id = p.id), 0)::int as reputation,
       (select count(*) from memberships m where m.user_id = p.id and m.status = 'completed') as completed_tests,
       (select count(*) from bug_reports b where b.author_id = p.id and b.status = 'accepted') as accepted_bugs,
       (select count(*) from reviews r where r.author_id = p.id and r.status = 'accepted') as accepted_reviews
from profiles p;

create view project_ratings as
select project_id, avg(rating)::numeric(3,2) as average, count(*) as review_count
from reviews
where status <> 'rejected'
group by project_id;

-- ---------------------------------------------------------------------
-- Helper functions
-- ---------------------------------------------------------------------
create or replace function is_project_team(p_project uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from projects p where p.id = p_project and p.owner_id = auth.uid())
      or exists (select 1 from project_team t where t.project_id = p_project and t.user_id = auth.uid());
$$;

create or replace function is_participant(p_round uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from memberships m
    where m.round_id = p_round and m.user_id = auth.uid() and m.status <> 'removed'
  );
$$;

create or replace function is_moderator()
returns boolean language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'moderator', false);
$$;

create or replace function level_from_xp(total int)
returns int language sql immutable as $$
  select greatest(1, floor((1 + sqrt(1 + 4 * (total::numeric / 50))) / 2)::int);
$$;

-- Capacity guard: a round can never exceed its slots.
create or replace function enforce_round_capacity()
returns trigger language plpgsql as $$
declare used int; cap int;
begin
  select count(*) into used from memberships
   where round_id = new.round_id and status in ('active','completed');
  select slots into cap from beta_rounds where id = new.round_id;
  if used >= cap then
    raise exception 'ROUND_FULL' using errcode = 'P0001';
  end if;
  return new;
end; $$;

create trigger memberships_capacity_guard
before insert on memberships
for each row when (new.status = 'active')
execute function enforce_round_capacity();

-- Closed/archived/expired rounds reject new memberships at the DB level.
create or replace function enforce_round_open()
returns trigger language plpgsql as $$
declare r record; p record;
begin
  select * into r from beta_rounds where id = new.round_id;
  select * into p from projects where id = new.project_id;
  if p.status in ('draft','closed','archived') or r.status <> 'open' or now() > r.ends_at then
    raise exception 'ROUND_CLOSED' using errcode = 'P0001';
  end if;
  return new;
end; $$;

create trigger memberships_round_open_guard
before insert on memberships
for each row execute function enforce_round_open();

-- NDA guard: required rounds need an acceptance for the same user.
create or replace function enforce_nda()
returns trigger language plpgsql as $$
declare requires boolean;
begin
  select nda_required into requires from beta_rounds where id = new.round_id;
  if requires and new.nda_acceptance_id is null then
    raise exception 'NDA_REQUIRED' using errcode = 'P0001';
  end if;
  return new;
end; $$;

create trigger memberships_nda_guard
before insert on memberships
for each row execute function enforce_nda();

-- ---------------------------------------------------------------------
-- Server-authoritative reward RPC (called by the API layer only)
-- ---------------------------------------------------------------------
create or replace function decide_feedback(
  p_kind submission_kind,
  p_id uuid,
  p_status feedback_status,
  p_reason text,
  p_bonus_xp int default 0
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_project uuid;
  v_author  uuid;
  v_title   text;
  v_bonus   int := greatest(0, least(200, coalesce(p_bonus_xp, 0)));
  v_key     text;
begin
  if p_kind = 'bug' then
    select project_id, author_id, title into v_project, v_author, v_title
      from bug_reports where id = p_id for update;
  elsif p_kind = 'review' then
    select project_id, author_id, title into v_project, v_author, v_title
      from reviews where id = p_id for update;
  else
    raise exception 'UNSUPPORTED_SUBMISSION' using errcode = 'P0001';
  end if;

  if v_project is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if not is_project_team(v_project) then
    raise exception 'NOT_PROJECT_TEAM' using errcode = 'P0003';
  end if;
  if p_status = 'rejected' and coalesce(char_length(p_reason), 0) < 5 then
    raise exception 'VALIDATION_FAILED' using errcode = 'P0004';
  end if;

  insert into feedback_decisions (submission_kind, submission_id, status, reason, bonus_xp, decided_by)
  values (p_kind, p_id, p_status, coalesce(p_reason, ''), v_bonus, auth.uid());

  insert into feedback_events (submission_kind, submission_id, status, note, actor_id)
  values (p_kind, p_id, p_status, coalesce(p_reason, ''), auth.uid());

  if p_kind = 'bug' then
    update bug_reports set status = p_status, updated_at = now() where id = p_id;
  else
    update reviews set status = p_status, updated_at = now() where id = p_id;
  end if;

  if p_status = 'accepted' then
    v_key := case when p_kind = 'bug' then 'bug-accepted:' || p_id::text
                  else 'review-accepted:' || p_id::text end;
    insert into xp_ledger (user_id, key, amount, source, reason, source_id)
    values (v_author, v_key,
            case when p_kind = 'bug' then 50 else 30 end,
            case when p_kind = 'bug' then 'bug-accepted'::xp_source else 'review-accepted'::xp_source end,
            'อนุมัติ: ' || v_title, p_id::text)
    on conflict (user_id, key) do nothing;   -- idempotent

    if v_bonus > 0 then
      insert into xp_ledger (user_id, key, amount, source, reason, source_id)
      values (v_author, 'bonus:' || p_id::text, v_bonus, 'bonus', 'โบนัสคุณภาพ: ' || v_title, p_id::text)
      on conflict (user_id, key) do nothing;
    end if;
  elsif p_status = 'needs-revision' then
    insert into reputation_events (user_id, delta, reason, source_id)
    values (v_author, -1, 'ถูกขอให้แก้ไข: ' || v_title, p_id::text)
    on conflict do nothing;
  elsif p_status = 'rejected' then
    insert into reputation_events (user_id, delta, reason, source_id)
    values (v_author, -4, 'ไม่ได้รับอนุมัติ: ' || v_title, p_id::text)
    on conflict do nothing;
  end if;

  insert into notifications (user_id, kind, title, body, link)
  values (v_author, 'decision', 'ฟีดแบ็กของคุณมีผลตัดสินแล้ว', coalesce(p_reason, ''), '/feedback/' || p_id::text);

  return jsonb_build_object('ok', true, 'bonusXp', v_bonus);
end; $$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table profiles                enable row level security;
alter table user_devices            enable row level security;
alter table user_roles              enable row level security;
alter table projects                enable row level security;
alter table project_media           enable row level security;
alter table project_team            enable row level security;
alter table beta_rounds             enable row level security;
alter table eligibility_rules       enable row level security;
alter table build_versions          enable row level security;
alter table test_cases              enable row level security;
alter table test_case_progress      enable row level security;
alter table surveys                 enable row level security;
alter table survey_questions        enable row level security;
alter table survey_responses        enable row level security;
alter table applications            enable row level security;
alter table invitations             enable row level security;
alter table nda_acceptances         enable row level security;
alter table memberships             enable row level security;
alter table bug_reports             enable row level security;
alter table reviews                 enable row level security;
alter table feedback_decisions      enable row level security;
alter table feedback_events         enable row level security;
alter table attachments             enable row level security;
alter table xp_ledger               enable row level security;
alter table credit_ledger           enable row level security;
alter table reputation_events       enable row level security;
alter table achievements            enable row level security;
alter table user_achievements       enable row level security;
alter table missions                enable row level security;
alter table mission_claims          enable row level security;
alter table conversations           enable row level security;
alter table conversation_participants enable row level security;
alter table messages                enable row level security;
alter table message_reactions       enable row level security;
alter table read_receipts           enable row level security;
alter table announcements           enable row level security;
alter table notifications           enable row level security;
alter table follows                 enable row level security;
alter table posts                   enable row level security;
alter table post_comments           enable row level security;
alter table post_reactions          enable row level security;
alter table user_reports            enable row level security;
alter table audit_log               enable row level security;

-- Profiles: public read of public fields, self update.
create policy profiles_read on profiles for select using (deleted_at is null);
create policy profiles_self_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy devices_own on user_devices for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy roles_self_read on user_roles for select using (user_id = auth.uid());

-- Projects: published visible to all; team/moderator see everything.
create policy projects_read on projects for select using (
  status = 'published' or owner_id = auth.uid() or is_project_team(id) or is_moderator()
);
create policy projects_insert on projects for insert with check (owner_id = auth.uid());
create policy projects_update on projects for update using (owner_id = auth.uid() or is_moderator());

create policy media_read on project_media for select using (true);
create policy media_write on project_media for all using (is_project_team(project_id)) with check (is_project_team(project_id));

create policy team_read on project_team for select using (true);
create policy team_write on project_team for all using (is_project_team(project_id)) with check (is_project_team(project_id));

create policy rounds_read on beta_rounds for select using (
  exists (select 1 from projects p where p.id = project_id and (p.status <> 'draft' or p.owner_id = auth.uid()))
  or is_project_team(project_id)
);
create policy rounds_write on beta_rounds for all using (is_project_team(project_id)) with check (is_project_team(project_id));

create policy eligibility_read on eligibility_rules for select using (true);
create policy eligibility_write on eligibility_rules for all using (is_project_team(
  (select project_id from beta_rounds r where r.id = round_id)
));

create policy builds_read on build_versions for select using (is_participant(round_id) or is_project_team(project_id));
create policy builds_write on build_versions for all using (is_project_team(project_id)) with check (is_project_team(project_id));

create policy test_cases_read on test_cases for select using (is_participant(round_id) or is_project_team(project_id));
create policy test_cases_write on test_cases for all using (is_project_team(project_id)) with check (is_project_team(project_id));

create policy progress_read on test_case_progress for select using (user_id = auth.uid() or is_project_team(
  (select project_id from test_cases t where t.id = test_case_id)
));
create policy progress_write on test_case_progress for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy surveys_read on surveys for select using (is_participant(round_id) or is_project_team(project_id));
create policy surveys_write on surveys for all using (is_project_team(project_id)) with check (is_project_team(project_id));
create policy questions_read on survey_questions for select using (true);
create policy questions_write on survey_questions for all using (is_project_team(
  (select project_id from surveys s where s.id = survey_id)
)) with check (true);

create policy responses_read on survey_responses for select using (user_id = auth.uid() or is_project_team(project_id));
create policy responses_write on survey_responses for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Applications: applicant sees own; team decides.
create policy applications_read on applications for select using (user_id = auth.uid() or is_project_team(project_id));
create policy applications_insert on applications for insert with check (
  user_id = auth.uid() and exists (select 1 from beta_rounds r where r.id = round_id and r.access = 'closed')
);
create policy applications_update on applications for update using (
  (user_id = auth.uid() and status = 'pending') or is_project_team(project_id)
);

create policy invitations_read on invitations for select using (user_id = auth.uid() or is_project_team(project_id));
create policy invitations_insert on invitations for insert with check (is_project_team(project_id) and invited_by = auth.uid());
create policy invitations_update on invitations for update using (
  (user_id = auth.uid() and status = 'pending') or is_project_team(project_id)
);

create policy nda_read on nda_acceptances for select using (user_id = auth.uid() or is_project_team(project_id));
create policy nda_insert on nda_acceptances for insert with check (user_id = auth.uid());

create policy memberships_read on memberships for select using (user_id = auth.uid() or is_project_team(project_id));
create policy memberships_update on memberships for update using (
  (user_id = auth.uid() and status = 'active') or is_project_team(project_id)
);

create policy bugs_read on bug_reports for select using (
  author_id = auth.uid() or is_project_team(project_id) or is_moderator()
);
create policy bugs_insert on bug_reports for insert with check (author_id = auth.uid() and is_participant(round_id));
create policy bugs_update on bug_reports for update using (
  (author_id = auth.uid() and status <> 'accepted') or is_project_team(project_id)
);

create policy reviews_read on reviews for select using (true);
create policy reviews_insert on reviews for insert with check (author_id = auth.uid() and is_participant(round_id));
create policy reviews_update on reviews for update using (
  (author_id = auth.uid() and status <> 'accepted') or is_project_team(project_id)
);

create policy decisions_read on feedback_decisions for select using (true);
create policy events_read on feedback_events for select using (true);
-- No client INSERT/UPDATE policies: decisions are written by RPC only.

create policy attachments_read on attachments for select using (
  exists (
    select 1 from bug_reports b
    where b.id = submission_id and (b.author_id = auth.uid() or is_project_team(b.project_id))
  )
);
create policy attachments_insert on attachments for insert with check (auth.uid() is not null);

-- Ledgers: read own (or moderator); never writable by clients.
create policy xp_read on xp_ledger for select using (user_id = auth.uid() or is_moderator());
create policy credits_read on credit_ledger for select using (user_id = auth.uid() or is_moderator());
create policy reputation_read on reputation_events for select using (user_id = auth.uid() or is_moderator());

create policy achievements_read on achievements for select using (true);
create policy user_achievements_read on user_achievements for select using (true);
create policy missions_read on missions for select using (true);
create policy mission_claims_read on mission_claims for select using (user_id = auth.uid());

create policy conversations_read on conversations for select using (
  exists (select 1 from conversation_participants cp where cp.conversation_id = conversations.id and cp.user_id = auth.uid())
  or is_moderator()
);
create policy participants_read on conversation_participants for select using (
  exists (select 1 from conversation_participants cp where cp.conversation_id = conversation_id and cp.user_id = auth.uid())
);

create policy messages_read on messages for select using (
  exists (select 1 from conversation_participants cp where cp.conversation_id = conversation_id and cp.user_id = auth.uid())
);
create policy messages_insert on messages for insert with check (
  author_id = auth.uid()
  and exists (select 1 from conversation_participants cp where cp.conversation_id = conversation_id and cp.user_id = auth.uid())
);
create policy messages_update on messages for update using (
  author_id = auth.uid() and created_at > now() - interval '15 minutes'
);

create policy reactions_read on message_reactions for select using (true);
create policy reactions_write on message_reactions for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy receipts_own on read_receipts for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy announcements_read on announcements for select using (true);
create policy announcements_write on announcements for all using (is_project_team(project_id)) with check (is_project_team(project_id));

create policy notifications_read on notifications for select using (user_id = auth.uid());
create policy notifications_update on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy follows_read on follows for select using (true);
create policy follows_write on follows for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy posts_read on posts for select using (true);
create policy posts_insert on posts for insert with check (author_id = auth.uid());
create policy posts_update on posts for update using (author_id = auth.uid());
create policy comments_read on post_comments for select using (true);
create policy comments_insert on post_comments for insert with check (author_id = auth.uid());
create policy post_reactions_read on post_reactions for select using (true);
create policy post_reactions_write on post_reactions for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy reports_insert on user_reports for insert with check (reporter_id = auth.uid());
create policy reports_read on user_reports for select using (reporter_id = auth.uid() or is_moderator());
create policy reports_update on user_reports for update using (is_moderator());

create policy audit_read on audit_log for select using (is_moderator());

-- ---------------------------------------------------------------------
-- Seed reference data (catalogue only; no user content)
-- ---------------------------------------------------------------------
insert into achievements (code, name, description, criteria, tier, metric, threshold, xp_reward) values
  ('first-steps','First Steps','เข้าร่วมการทดสอบ Beta ครั้งแรก','เข้าร่วม 1 โปรเจกต์','bronze','tests-joined',1,25),
  ('bug-hunter','Bug Hunter','มี Bug ที่ได้รับอนุมัติ 3 รายการ','Bug ได้รับอนุมัติ 3 รายการ','bronze','bugs-accepted',3,40),
  ('bug-hunter-plus','Bug Hunter Plus','มี Bug ที่ได้รับอนุมัติ 10 รายการ','Bug ได้รับอนุมัติ 10 รายการ','silver','bugs-accepted',10,100),
  ('sharp-eye','Sharp Eye','รีวิวที่ได้รับอนุมัติ 3 รายการ','รีวิวได้รับอนุมัติ 3 รายการ','silver','reviews-accepted',3,80),
  ('beta-veteran','Beta Veteran','จบรอบทดสอบ 5 โปรเจกต์','จบรอบ 5 โปรเจกต์','gold','tests-completed',5,150),
  ('level-5','Rising Tester','ขึ้นถึงเลเวล 5','เลเวล 5','bronze','level',5,50),
  ('level-10','Community Pillar','ขึ้นถึงเลเวล 10','เลเวล 10','gold','level',10,120),
  ('conversationalist','Conversationalist','ส่งข้อความ 20 ข้อความ','ส่งข้อความ 20 ข้อความ','bronze','messages',20,45)
on conflict (code) do nothing;

insert into missions (code, title, description, cadence, metric, target, xp_reward, credit_reward) values
  ('daily-bug','ส่ง Bug Report 1 รายการ','ส่ง Bug ที่มีขั้นตอนทำซ้ำชัดเจนภายในวันนี้','daily','bug-accepted',1,30,5),
  ('daily-checklist','ทำเช็กลิสต์ให้เสร็จ 3 ข้อ','ติ๊ก test case ที่ทดสอบแล้ว','daily','checklist-completed',3,20,3),
  ('daily-message','พูดคุยกับชุมชน 2 ข้อความ','ส่งข้อความในแชทหรือ DM','daily','message-sent',2,10,1),
  ('weekly-bugs','Bug ที่ได้รับอนุมัติ 3 รายการ','สะสม Bug ที่อนุมัติภายในสัปดาห์','weekly','bug-accepted',3,90,15),
  ('weekly-reviews','เขียนรีวิว 2 โปรเจกต์','ส่งรีวิวที่มีประโยชน์','weekly','review-submitted',2,60,10),
  ('weekly-join','เข้าร่วมทดสอบ 1 โปรเจกต์ใหม่','สมัครหรือเข้าร่วมรอบใหม่','weekly','test-joined',1,50,8)
on conflict (code) do nothing;
