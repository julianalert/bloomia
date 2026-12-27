-- Bloomia — Supabase schema
-- Run in the Supabase SQL editor. Safe to run more than once: nothing here
-- drops or replaces anything that is not Bloomia's.
--
-- Bloomia shares its Supabase project with other apps, so every table,
-- function, trigger, index, policy and view it owns is prefixed bloomia_.
-- bloomia_orders, bloomia_leads and bloomia_config (and the bloomia_authorize,
-- bloomia_capture_lead, bloomia_has_paid and bloomia_record_paid functions)
-- belong to another app in the same project and are not touched here.

-- ───────────────────────────────────────────────────────────────
-- Orders: one row per assessment started
-- ───────────────────────────────────────────────────────────────
create table if not exists bloomia_protocol_orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  email text,                          -- nullable: added on the last screen of the assessment
  name text,                           -- nullable: added near the end of the assessment
  stripe_session_id text unique,
  status text default 'incomplete',    -- incomplete | pending | paid | delivered | failed
  current_step integer default 1,      -- furthest assessment screen completed (see lib/quiz.ts)
  intake_data jsonb not null default '{}'::jsonb,
  protocol_data jsonb,
  access_token text unique,            -- secret token for the hosted /protocol/<token> page
  error_message text,
  -- Abandoned-cart emails already sent (lib/leadEmails.ts): 101 welcome, 112 day 1,
  -- 113 day 3, 102 confession, 103 open door, 104 offer, 105 reminder, and 111 "did
  -- something go wrong?" after she left the payment page. 0 means the person unsubscribed.
  abandoned_email_sent integer[] default '{}'
);

-- Everything an order holds beyond the Protocol: add-ons bought at checkout, the sleep
-- program and its diary, the buyer emails already sent (lib/extras.ts describes the shape).
-- Added 2026-12-27. Until this line has been run, the site sells and delivers the Protocol
-- as before, but add-ons, the sleep program and the buyer emails cannot be recorded.
alter table bloomia_protocol_orders add column if not exists extras jsonb not null default '{}'::jsonb;

-- Auto-update updated_at on every change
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
  if not exists (select 1 from pg_trigger where tgname = 'bloomia_protocol_orders_updated_at') then
    create trigger bloomia_protocol_orders_updated_at
      before update on bloomia_protocol_orders
      for each row execute function bloomia_touch_updated_at();
  end if;
end
$$;

-- Merge partial intake data into existing jsonb (used by the update-intake route)
create or replace function bloomia_merge_intake_data(p_order_id uuid, p_partial jsonb, p_step integer)
returns void
language sql
set search_path = public
as $$
  update bloomia_protocol_orders
  set
    intake_data = intake_data || p_partial,
    current_step = p_step,
    -- Promote email/name to top-level columns when they appear
    email = coalesce((p_partial->>'email'), email),
    name  = coalesce((p_partial->>'name'),  name)
  where id = p_order_id;
$$;

create index if not exists bloomia_protocol_orders_email_idx on bloomia_protocol_orders(email);
create index if not exists bloomia_protocol_orders_status_idx on bloomia_protocol_orders(status);
create index if not exists bloomia_protocol_orders_created_at_idx on bloomia_protocol_orders(created_at desc);
-- stripe_session_id and access_token already have unique indexes from their column constraints.

-- ───────────────────────────────────────────────────────────────
-- Row Level Security
-- All app access is server-side via the SERVICE ROLE key, which
-- BYPASSES RLS. Enabling RLS with no permissive policies therefore
-- locks out the public anon (and authenticated) roles completely
-- while the app continues to work.
-- ───────────────────────────────────────────────────────────────
alter table bloomia_protocol_orders enable row level security;

-- Explicit (documentation) policy: only the service role may touch the table.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'bloomia_protocol_orders' and policyname = 'service role full access'
  ) then
    create policy "service role full access"
      on bloomia_protocol_orders for all
      to service_role
      using (true)
      with check (true);
  end if;
end
$$;

-- Defense-in-depth: drop the broad grants Supabase hands to anon & authenticated.
revoke all on table bloomia_protocol_orders from anon, authenticated;
revoke all on function bloomia_merge_intake_data(uuid, jsonb, integer) from anon, authenticated, public;
grant execute on function bloomia_merge_intake_data(uuid, jsonb, integer) to service_role;

-- ───────────────────────────────────────────────────────────────
-- Funnel tracking
-- One row per thing a visitor does in the funnel, written by
-- /api/track (lib/track.ts in the browser).
--
-- event          step / step_key          answer
-- quiz_opened    –                        –   (meta: utm_*, referrer, landing_page, resumed)
-- step_completed the screen answered      chosen option(s); never typed text
-- quiz_completed –                        –   (meta: symptom_count, goal_count, stage)
-- result_viewed  –                        –   (meta: symptom_count, feeling_count)
-- order_viewed   –                        –   (meta: from_email)
-- checkout_started                            (meta: source, addons)
-- success_viewed
-- upsell_viewed, upsell_accepted, upsell_declined   (meta: offer = full | starter)
--
-- Kept for 90 days: /api/cleanup-events removes older rows once a day, and
-- /api/track stores at most 100 events per browser and none from crawlers.
--
-- session_id is one browser. order_id links to bloomia_protocol_orders once
-- the first answer has been saved, so paid orders can be traced to a source.
-- ───────────────────────────────────────────────────────────────
create table if not exists bloomia_funnel_events (
  id bigint generated always as identity primary key,
  created_at timestamp with time zone not null default now(),
  session_id uuid not null,
  order_id uuid,
  event text not null,
  step integer,
  step_key text,
  answer jsonb,
  meta jsonb not null default '{}'::jsonb
);

create index if not exists bloomia_funnel_events_created_at_idx on bloomia_funnel_events(created_at desc);
create index if not exists bloomia_funnel_events_session_idx on bloomia_funnel_events(session_id);
create index if not exists bloomia_funnel_events_order_idx on bloomia_funnel_events(order_id);

-- Same rule as orders: only the server (service role) reads or writes.
alter table bloomia_funnel_events enable row level security;
revoke all on table bloomia_funnel_events from anon, authenticated;

-- Report 1: how many visitors reached each stage in the last 30 days, and how
-- many were lost since the stage before.
--   select * from bloomia_funnel_last_30_days;
create or replace view bloomia_funnel_last_30_days with (security_invoker = true) as
with recent as (
  select * from bloomia_funnel_events where created_at > now() - interval '30 days'
),
stages as (
  select
    case event
      when 'quiz_opened' then 0
      when 'step_completed' then step
      when 'quiz_completed' then 100
      when 'result_viewed' then 101
      when 'order_viewed' then 102
      when 'checkout_started' then 103
    end as position,
    case event
      when 'quiz_opened' then 'Quiz opened'
      when 'step_completed' then 'Step ' || step || ': ' || step_key
      when 'quiz_completed' then 'Quiz completed (email given)'
      when 'result_viewed' then 'Result viewed'
      when 'order_viewed' then 'Order page viewed'
      when 'checkout_started' then 'Checkout started'
    end as stage,
    count(distinct session_id) as visitors
  from recent
  where event in ('quiz_opened', 'step_completed', 'quiz_completed', 'result_viewed', 'order_viewed', 'checkout_started')
  group by 1, 2
  union all
  -- Paid comes from the orders table, which Stripe's webhook updates
  select 104, 'Paid', count(distinct e.session_id)
  from recent e
  join bloomia_protocol_orders o on o.id = e.order_id
  where o.status in ('paid', 'delivered')
)
select
  position,
  stage,
  visitors,
  round(100.0 * visitors / nullif(max(visitors) filter (where position = 0) over (), 0), 1) as pct_of_opened,
  visitors - lag(visitors) over (order by position) as change_from_previous
from stages
order by position;

-- Report 2: what people answered, per question, in the last 30 days.
--   select * from bloomia_funnel_answers_last_30_days where step_key = 'stage';
create or replace view bloomia_funnel_answers_last_30_days with (security_invoker = true) as
select
  e.step,
  e.step_key,
  a.value as answer,
  count(distinct e.session_id) as visitors
from bloomia_funnel_events e
cross join lateral jsonb_array_elements_text(
  case when jsonb_typeof(e.answer) = 'array' then e.answer else jsonb_build_array(e.answer) end
) as a(value)
where e.event = 'step_completed'
  and e.answer is not null
  and e.created_at > now() - interval '30 days'
group by 1, 2, 3
order by 1, 4 desc;

-- Report 3: the same funnel split by traffic source.
--   select * from bloomia_funnel_sources_last_30_days;
create or replace view bloomia_funnel_sources_last_30_days with (security_invoker = true) as
with opened as (
  select distinct on (session_id)
    session_id,
    coalesce(meta->>'utm_source', meta->>'referrer', 'direct') as source,
    meta->>'utm_campaign' as campaign
  from bloomia_funnel_events
  where event = 'quiz_opened' and created_at > now() - interval '30 days'
  order by session_id, created_at
)
select
  o.source,
  o.campaign,
  count(*) as opened,
  count(*) filter (where exists (
    select 1 from bloomia_funnel_events e where e.session_id = o.session_id and e.event = 'quiz_completed'
  )) as completed,
  count(*) filter (where exists (
    select 1 from bloomia_funnel_events e where e.session_id = o.session_id and e.event = 'checkout_started'
  )) as checkout_started,
  count(*) filter (where exists (
    select 1 from bloomia_funnel_events e join bloomia_protocol_orders ord on ord.id = e.order_id
    where e.session_id = o.session_id and ord.status in ('paid', 'delivered')
  )) as paid
from opened o
group by 1, 2
order by opened desc;

revoke all on bloomia_funnel_last_30_days, bloomia_funnel_answers_last_30_days, bloomia_funnel_sources_last_30_days
  from anon, authenticated;

-- The lead email cron is handled by Vercel Cron Jobs (vercel.json).
-- No Supabase pg_cron setup needed.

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
