-- Barbellio cloud tables. Run this once in the Supabase SQL Editor.
-- All reads and writes go through the server (service role). No anon access.

create table if not exists platform_settings (
  id int primary key default 1,
  owner_price numeric not null default 9999,
  owner_price_period text not null default 'year',
  price_monthly numeric not null default 999,
  price_quarterly numeric not null default 2799,
  price_yearly numeric not null default 9999,
  admin_upi text default '',
  admin_qr text default '',
  updated_at timestamptz default now()
);
insert into platform_settings (id) values (1) on conflict (id) do nothing;

create table if not exists workspaces (
  id uuid primary key,
  gym_name text not null default 'My Gym',
  owner_name text,
  owner_email text,
  join_code text unique not null,
  owner_upi text default '',
  owner_qr text default '',
  plan text default 'yearly',
  paid_until date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists membership_plans (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  name text not null,
  months int not null default 1,
  price numeric not null default 0,
  note text default '',
  color text default '#3dffa2',
  active boolean default true,
  sort int default 0,
  updated_at timestamptz default now()
);

create table if not exists gym_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  user_id uuid,
  name text not null,
  email text,
  phone text,
  plan_id uuid references membership_plans(id),
  start_date date,
  expiry date,
  dues numeric default 0,
  status text default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists member_payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  member_id uuid references gym_members(id),
  user_id uuid,
  plan_id uuid references membership_plans(id),
  amount numeric not null,
  method text default 'UPI QR',
  txn_id text,
  status text not null default 'pending',
  receipt_no text,
  note text,
  created_at timestamptz default now(),
  approved_at timestamptz
);

create table if not exists workspace_payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  owner_id uuid,
  plan text default 'yearly',
  amount numeric not null,
  method text default 'UPI QR',
  txn_id text,
  status text not null default 'pending',
  period_start date,
  period_end date,
  note text,
  created_at timestamptz default now(),
  approved_at timestamptz
);

-- Idempotent upgrades for databases that already ran an older version of this file.
alter table platform_settings add column if not exists price_monthly numeric not null default 999;
alter table platform_settings add column if not exists price_quarterly numeric not null default 2799;
alter table platform_settings add column if not exists price_yearly numeric not null default 9999;
alter table workspaces add column if not exists plan text default 'yearly';
alter table workspace_payments add column if not exists plan text default 'yearly';

alter table platform_settings enable row level security;
alter table workspaces enable row level security;
alter table membership_plans enable row level security;
alter table gym_members enable row level security;
alter table member_payments enable row level security;
alter table workspace_payments enable row level security;
