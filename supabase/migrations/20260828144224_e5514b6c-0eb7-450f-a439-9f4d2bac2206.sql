create table if not exists public.integration_inbound_events (
  id uuid primary key default gen_random_uuid(),
  peer text not null default 'homeflow',
  dedup_key text not null unique,
  delivery_id text not null,
  event_id uuid not null,
  event_type text not null,
  event_version integer not null,
  occurred_at timestamptz not null,
  received_at timestamptz not null default now(),
  correlation_id uuid not null,
  causation_id uuid,
  subject_type text not null,
  subject_id text not null,
  tenant_ref text,
  actor_ref text,
  purpose text not null,
  permission_context jsonb not null default '[]'::jsonb,
  provenance jsonb not null default '{}'::jsonb,
  envelope jsonb not null,
  verification jsonb not null default '{}'::jsonb,
  processing_state text not null default 'accepted',
  processing_note text
);
create index if not exists integration_inbound_events_correlation_idx on public.integration_inbound_events (correlation_id);
create index if not exists integration_inbound_events_received_idx on public.integration_inbound_events (received_at desc);
grant all on public.integration_inbound_events to service_role;
alter table public.integration_inbound_events enable row level security;

create table if not exists public.integration_outbox (
  id uuid primary key default gen_random_uuid(),
  peer text not null default 'homeflow',
  delivery_id uuid not null unique default gen_random_uuid(),
  event_id uuid not null,
  event_type text not null,
  correlation_id uuid not null,
  causation_id uuid,
  subject_type text not null,
  subject_id text not null,
  tenant_ref text,
  envelope jsonb not null,
  status text not null default 'pending',
  attempt_count integer not null default 0,
  max_attempts integer not null default 8,
  next_attempt_at timestamptz not null default now(),
  claimed_at timestamptz,
  claimed_by text,
  last_error_category text,
  last_error_detail text,
  last_status_code integer,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists integration_outbox_ready_idx on public.integration_outbox (status, next_attempt_at);
create index if not exists integration_outbox_correlation_idx on public.integration_outbox (correlation_id);
grant all on public.integration_outbox to service_role;
alter table public.integration_outbox enable row level security;

create table if not exists public.integration_outbox_attempts (
  id uuid primary key default gen_random_uuid(),
  outbox_id uuid not null references public.integration_outbox(id) on delete cascade,
  attempt_number integer not null,
  attempted_at timestamptz not null default now(),
  status_code integer,
  duration_ms integer,
  outcome text not null,
  error_category text,
  error_detail text,
  response_headers jsonb not null default '{}'::jsonb,
  replay_of uuid,
  triggered_by text not null default 'scheduler'
);
create index if not exists integration_outbox_attempts_outbox_idx on public.integration_outbox_attempts (outbox_id, attempt_number);
grant all on public.integration_outbox_attempts to service_role;
alter table public.integration_outbox_attempts enable row level security;