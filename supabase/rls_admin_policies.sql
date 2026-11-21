-- Vexsa AI: Supabase Tables & Row Level Security (RLS) Policies for Admin & Users
-- Run this script in Supabase SQL Editor.

create table if not exists public.users (
  id text primary key,
  auth_uid uuid,
  visitor_id text not null default 'anon',
  name text not null default 'User',
  email text not null default '',
  phone text not null default '',
  entered_at bigint not null,
  last_seen_at bigint not null,
  message_count integer not null default 0,
  image_count integer not null default 0,
  monthly_image_count integer not null default 0,
  image_month_key text
);

create index if not exists idx_vexsa_users_email on public.users (lower(email));
create index if not exists idx_vexsa_users_phone on public.users (phone);
create index if not exists idx_vexsa_users_last_seen on public.users (last_seen_at desc);

create table if not exists public.messages (
  id text primary key,
  user_id text not null,
  auth_uid uuid,
  user_name text not null default 'User',
  user_email text not null default '',
  user_phone text not null default '',
  text text not null default '',
  reply text not null default '',
  mode text not null default 'chat',
  has_image boolean not null default false,
  has_audio boolean not null default false,
  visitor_tag text not null default '',
  created_at bigint not null
);

create index if not exists idx_vexsa_messages_user_email on public.messages (lower(user_email));
create index if not exists idx_vexsa_messages_user_phone on public.messages (user_phone);
create index if not exists idx_vexsa_messages_user_id on public.messages (user_id);
create index if not exists idx_vexsa_messages_created_at on public.messages (created_at desc);

alter table public.users enable row level security;
alter table public.messages enable row level security;

-- Clean up old policies if re-running
drop policy if exists "Users can read own profile row" on public.users;
drop policy if exists "Users can upsert own profile row" on public.users;
drop policy if exists "Users can update own profile row" on public.users;
drop policy if exists "Admin can read all users" on public.users;

drop policy if exists "Users can read own messages" on public.messages;
drop policy if exists "Users can insert own messages" on public.messages;
drop policy if exists "Admin can read all messages" on public.messages;
drop policy if exists "Admin can delete messages" on public.messages;
drop policy if exists "Admin can delete users" on public.users;

-- Regular authenticated users: only access their own user row
create policy "Users can read own profile row"
  on public.users
  for select
  to authenticated
  using (
    auth.uid() = auth_uid
    or lower(coalesce(auth.jwt() ->> 'email', '')) = lower(email)
  );

create policy "Users can upsert own profile row"
  on public.users
  for insert
  to authenticated
  with check (
    auth.uid() = auth_uid
    or lower(coalesce(auth.jwt() ->> 'email', '')) = lower(email)
  );

create policy "Users can update own profile row"
  on public.users
  for update
  to authenticated
  using (
    auth.uid() = auth_uid
    or lower(coalesce(auth.jwt() ->> 'email', '')) = lower(email)
  )
  with check (
    auth.uid() = auth_uid
    or lower(coalesce(auth.jwt() ->> 'email', '')) = lower(email)
  );

-- Regular authenticated users: only read and insert their own chat messages
create policy "Users can read own messages"
  on public.messages
  for select
  to authenticated
  using (
    auth.uid() = auth_uid
    or lower(coalesce(auth.jwt() ->> 'email', '')) = lower(user_email)
  );

create policy "Users can insert own messages"
  on public.messages
  for insert
  to authenticated
  with check (
    auth.uid() = auth_uid
    or lower(coalesce(auth.jwt() ->> 'email', '')) = lower(user_email)
  );

-- Admin policy: ONLY admin email can SELECT all users and ALL messages across every user
create policy "Admin can read all users"
  on public.users
  for select
  to authenticated
  using (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'rahmaelena00@gmail.com'
  );

create policy "Admin can delete users"
  on public.users
  for delete
  to authenticated
  using (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'rahmaelena00@gmail.com'
  );

create policy "Admin can read all messages"
  on public.messages
  for select
  to authenticated
  using (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'rahmaelena00@gmail.com'
  );

create policy "Admin can delete messages"
  on public.messages
  for delete
  to authenticated
  using (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'rahmaelena00@gmail.com'
  );
