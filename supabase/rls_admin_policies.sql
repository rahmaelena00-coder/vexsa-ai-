-- Vexsa AI: Supabase Tables, Admin Role, & Row Level Security (RLS) Policies
-- Run this script in Supabase SQL Editor.

create table if not exists public.users (
  id text primary key,
  auth_uid uuid,
  visitor_id text not null default 'anon',
  name text not null default 'User',
  email text not null default '',
  phone text not null default '',
  role text not null default 'user',
  entered_at bigint not null,
  last_seen_at bigint not null,
  message_count integer not null default 0,
  image_count integer not null default 0,
  monthly_image_count integer not null default 0,
  image_month_key text
);

-- Ensure role column exists on existing deployments and mark rahmaelena00@gmail.com as admin
alter table public.users add column if not exists role text not null default 'user';
update public.users
set role = 'admin'
where lower(email) = 'rahmaelena00@gmail.com';

create index if not exists idx_vexsa_users_email on public.users (lower(email));
create index if not exists idx_vexsa_users_phone on public.users (phone);
create index if not exists idx_vexsa_users_role on public.users (role);
create index if not exists idx_vexsa_users_last_seen on public.users (last_seen_at desc);

create table if not exists public.conversations (
  id text primary key,
  user_id text not null,
  auth_uid uuid,
  user_email text not null default '',
  user_phone text not null default '',
  title text not null default '',
  mode text not null default 'chat',
  created_at bigint not null,
  updated_at bigint not null
);

create index if not exists idx_vexsa_conversations_user_id on public.conversations (user_id);
create index if not exists idx_vexsa_conversations_user_email on public.conversations (lower(user_email));
create index if not exists idx_vexsa_conversations_updated_at on public.conversations (updated_at desc);

create table if not exists public.messages (
  id text primary key,
  conversation_id text not null default '',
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

alter table public.messages add column if not exists conversation_id text not null default '';

create index if not exists idx_vexsa_messages_conversation_id on public.messages (conversation_id);
create index if not exists idx_vexsa_messages_user_email on public.messages (lower(user_email));
create index if not exists idx_vexsa_messages_user_phone on public.messages (user_phone);
create index if not exists idx_vexsa_messages_user_id on public.messages (user_id);
create index if not exists idx_vexsa_messages_created_at on public.messages (created_at desc);

alter table public.users enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

-- Helper function (SECURITY DEFINER avoids recursive RLS lookup on public.users)
create or replace function public.is_vexsa_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'rahmaelena00@gmail.com'
    or lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) = 'admin'
    or exists (
      select 1
      from public.users u
      where lower(coalesce(u.role, '')) = 'admin'
        and (
          (auth.uid() is not null and u.auth_uid = auth.uid())
          or (
            coalesce(auth.jwt() ->> 'email', '') <> ''
            and lower(u.email) = lower(auth.jwt() ->> 'email')
          )
        )
    )
  );
$$;

-- Clean up old policies if re-running
drop policy if exists "Users can read own profile row" on public.users;
drop policy if exists "Users can upsert own profile row" on public.users;
drop policy if exists "Users can update own profile row" on public.users;
drop policy if exists "Admin can read all users" on public.users;
drop policy if exists "Admin can update all users" on public.users;
drop policy if exists "Admin can delete users" on public.users;

drop policy if exists "Users can read own conversations" on public.conversations;
drop policy if exists "Users can upsert own conversations" on public.conversations;
drop policy if exists "Users can update own conversations" on public.conversations;
drop policy if exists "Admin can read all conversations" on public.conversations;
drop policy if exists "Admin can delete conversations" on public.conversations;

drop policy if exists "Users can read own messages" on public.messages;
drop policy if exists "Users can insert own messages" on public.messages;
drop policy if exists "Users can update own messages" on public.messages;
drop policy if exists "Admin can read all messages" on public.messages;
drop policy if exists "Admin can delete messages" on public.messages;

-- Regular authenticated users: only access their own user row
create policy "Users can read own profile row"
  on public.users
  for select
  to authenticated
  using (
    auth.uid() = auth_uid
    or (
      coalesce(auth.jwt() ->> 'email', '') <> ''
      and lower(auth.jwt() ->> 'email') = lower(email)
    )
  );

create policy "Users can upsert own profile row"
  on public.users
  for insert
  to authenticated
  with check (
    (
      auth.uid() = auth_uid
      or (
        coalesce(auth.jwt() ->> 'email', '') <> ''
        and lower(auth.jwt() ->> 'email') = lower(email)
      )
    )
    and (
      role = 'user'
      or public.is_vexsa_admin()
      or lower(coalesce(auth.jwt() ->> 'email', '')) = 'rahmaelena00@gmail.com'
    )
  );

create policy "Users can update own profile row"
  on public.users
  for update
  to authenticated
  using (
    auth.uid() = auth_uid
    or (
      coalesce(auth.jwt() ->> 'email', '') <> ''
      and lower(auth.jwt() ->> 'email') = lower(email)
    )
  )
  with check (
    (
      auth.uid() = auth_uid
      or (
        coalesce(auth.jwt() ->> 'email', '') <> ''
        and lower(auth.jwt() ->> 'email') = lower(email)
      )
    )
    and (
      role = 'user'
      or public.is_vexsa_admin()
      or lower(coalesce(auth.jwt() ->> 'email', '')) = 'rahmaelena00@gmail.com'
    )
  );

-- Regular authenticated users: only read and write their own conversations
create policy "Users can read own conversations"
  on public.conversations
  for select
  to authenticated
  using (
    auth.uid() = auth_uid
    or (
      coalesce(auth.jwt() ->> 'email', '') <> ''
      and lower(auth.jwt() ->> 'email') = lower(user_email)
    )
  );

create policy "Users can upsert own conversations"
  on public.conversations
  for insert
  to authenticated
  with check (
    auth.uid() = auth_uid
    or (
      coalesce(auth.jwt() ->> 'email', '') <> ''
      and lower(auth.jwt() ->> 'email') = lower(user_email)
    )
  );

create policy "Users can update own conversations"
  on public.conversations
  for update
  to authenticated
  using (
    auth.uid() = auth_uid
    or (
      coalesce(auth.jwt() ->> 'email', '') <> ''
      and lower(auth.jwt() ->> 'email') = lower(user_email)
    )
  )
  with check (
    auth.uid() = auth_uid
    or (
      coalesce(auth.jwt() ->> 'email', '') <> ''
      and lower(auth.jwt() ->> 'email') = lower(user_email)
    )
  );

-- Regular authenticated users: only read and insert their own chat messages
create policy "Users can read own messages"
  on public.messages
  for select
  to authenticated
  using (
    auth.uid() = auth_uid
    or (
      coalesce(auth.jwt() ->> 'email', '') <> ''
      and lower(auth.jwt() ->> 'email') = lower(user_email)
    )
  );

create policy "Users can insert own messages"
  on public.messages
  for insert
  to authenticated
  with check (
    auth.uid() = auth_uid
    or (
      coalesce(auth.jwt() ->> 'email', '') <> ''
      and lower(auth.jwt() ->> 'email') = lower(user_email)
    )
  );

-- Admin role policies: allow role = 'admin' (e.g. rahmaelena00@gmail.com) to read ALL users, conversations, and messages
create policy "Admin can read all users"
  on public.users
  for select
  to authenticated
  using (public.is_vexsa_admin());

create policy "Admin can update all users"
  on public.users
  for update
  to authenticated
  using (public.is_vexsa_admin())
  with check (public.is_vexsa_admin());

create policy "Admin can delete users"
  on public.users
  for delete
  to authenticated
  using (public.is_vexsa_admin());

create policy "Admin can read all conversations"
  on public.conversations
  for select
  to authenticated
  using (public.is_vexsa_admin());

create policy "Admin can delete conversations"
  on public.conversations
  for delete
  to authenticated
  using (public.is_vexsa_admin());

create policy "Admin can read all messages"
  on public.messages
  for select
  to authenticated
  using (public.is_vexsa_admin());

create policy "Admin can delete messages"
  on public.messages
  for delete
  to authenticated
  using (public.is_vexsa_admin());
