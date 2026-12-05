-- Clear Quote AI: two tables only. No personal data is stored.
create table if not exists quotes (
  id uuid primary key default gen_random_uuid(),
  share_id text unique not null,
  payload jsonb not null,
  created_at timestamptz default now()
);

create table if not exists events (
  id bigserial primary key,
  session_id text not null,
  type text not null,
  meta jsonb default '{}',
  created_at timestamptz default now()
);

create index if not exists events_type_created_idx on events (type, created_at);
