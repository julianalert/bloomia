-- ───────────────────────────────────────────────────────────────
-- The agents' system
-- Everything the AI agents of Bloomia write, and everything the owner answers, in one
-- table: reports, meetings, decisions, actions, recommendations, approvals, incidents,
-- directives, the agents' memory notes, and the system's own settings (type 'setting':
-- the owner's address for the meeting email, the test inboxes, what the SEO agent spent
-- today). Written by the site (lib/system/store.ts, through /api/system/agent) and read
-- and answered by the owner's dashboard, quizOS.
--
-- Run in the Supabase SQL editor. Safe to run more than once. Until it has run, the
-- agents' commands that read the business (metrics, funnel, orders…) work, and those
-- that need this table (brief, post, list…) answer that it is missing.
-- ───────────────────────────────────────────────────────────────
create table if not exists bloomia_system_items (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('report', 'meeting', 'decision', 'action', 'recommendation', 'approval', 'incident', 'directive', 'note', 'setting')),
  agent text not null,                 -- slug of the agent that wrote it (lib/system/agents.ts), or 'owner'
  to_agent text,                       -- who it is for: an agent slug, 'owner', or null for everyone
  title text not null,                 -- for a setting: its key
  summary text,
  body text,                           -- Markdown
  data jsonb,                          -- for a setting: { "value": … }
  status text not null default 'logged',
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  parent_id uuid references bloomia_system_items (id) on delete cascade,
  owner_note text,                     -- what the owner wrote when he decided
  decided_at timestamp with time zone, -- and when
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create index if not exists bloomia_system_items_type_idx on bloomia_system_items(type, status, created_at desc);
create index if not exists bloomia_system_items_agent_idx on bloomia_system_items(agent, created_at desc);
create index if not exists bloomia_system_items_parent_idx on bloomia_system_items(parent_id);
create index if not exists bloomia_system_items_created_at_idx on bloomia_system_items(created_at desc);

-- Auto-update updated_at on every change: the brief reads what changed in the last days.
-- (The same function as the orders table uses; repeated so this block stands alone.)
create or replace function bloomia_touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'bloomia_system_items_updated_at') then
    create trigger bloomia_system_items_updated_at
      before update on bloomia_system_items
      for each row execute function bloomia_touch_updated_at();
  end if;
end
$$;

-- Same rule as orders: only the server (service role) reads or writes.
alter table bloomia_system_items enable row level security;
revoke all on table bloomia_system_items from anon, authenticated;
grant all on table bloomia_system_items to service_role;
