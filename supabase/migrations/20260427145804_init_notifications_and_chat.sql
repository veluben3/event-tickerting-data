-- ────────────────────────────────────────────────────────────────────────────
-- EventHub — Supabase local migration
-- Creates the notifications and private-event group-chat tables,
-- enables Realtime, and applies open RLS so the app can read/write freely.
-- ────────────────────────────────────────────────────────────────────────────

-- 1. Notifications
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.notifications (
  id         uuid        default gen_random_uuid() primary key,
  user_id    text        not null,
  type       text        not null,
  title      text        not null,
  body       text        not null,
  data       jsonb       default '{}'::jsonb,
  read       boolean     default false,
  created_at timestamptz default now()
);

create index if not exists notif_user_idx
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "allow_all_notif" on public.notifications;
create policy "allow_all_notif"
  on public.notifications for all
  using (true)
  with check (true);

-- 2. Private-event group chat
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.private_event_messages (
  id           uuid        default gen_random_uuid() primary key,
  event_id     text        not null,
  user_id      text        not null,
  user_name    text        not null,
  user_initial text        not null default '',
  text         text        not null,
  created_at   timestamptz default now()
);

create index if not exists pem_event_idx
  on public.private_event_messages (event_id, created_at asc);

alter table public.private_event_messages enable row level security;

drop policy if exists "allow_all_chat" on public.private_event_messages;
create policy "allow_all_chat"
  on public.private_event_messages for all
  using (true)
  with check (true);

-- 3. Enable Realtime for both tables
-- ─────────────────────────────────────────────────────────────────────────────
-- REPLICA IDENTITY FULL is required so Supabase Realtime broadcasts the full
-- row on INSERT/UPDATE (not just the PK) and so row-level filters like
-- user_id=eq.X and event_id=eq.X work correctly.
alter table public.notifications         replica identity full;
alter table public.private_event_messages replica identity full;

alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.private_event_messages;
