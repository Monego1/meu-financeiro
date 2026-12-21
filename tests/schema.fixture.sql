-- Fixture local que reproduz as tabelas e as permissões da etapa 7.
create role anon;
create role authenticated;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;
create table public.workspaces (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null unique references auth.users(id),
 name text not null default 'Meu Financeiro',
 created_at timestamptz not null default now()
);
create table public.workspace_members (
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check (role in ('owner','editor')),
 primary key(workspace_id,user_id)
);
create table public.accounts (
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 id text not null, name text not null, opening bigint not null default 0,
 primary key(workspace_id,id)
);
create table public.categories (
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 id text not null, name text not null, type text not null check(type in ('income','expense')),
 icon text not null default '📌', parent_id text,
 is_root boolean generated always as (parent_id is null) stored,
 parent_must_be_root boolean not null default true check(parent_must_be_root),
 primary key(workspace_id,id), unique(workspace_id,id,type), unique(workspace_id,id,type,is_root),
 foreign key(workspace_id,parent_id,type,parent_must_be_root)
 references public.categories(workspace_id,id,type,is_root),
 check(parent_id is null or parent_id <> id)
);
create table public.transactions (
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 id text not null,type text not null check(type in ('income','expense','transfer')),
 description text not null default '',cents bigint not null check(cents > 0),date date not null,
 account_id text not null,to_account_id text,category_id text,notes text not null default '',
 primary key(workspace_id,id),
 foreign key(workspace_id,account_id) references public.accounts(workspace_id,id),
 foreign key(workspace_id,to_account_id) references public.accounts(workspace_id,id),
 foreign key(workspace_id,category_id,type) references public.categories(workspace_id,id,type),
 check((type='transfer' and to_account_id is not null and to_account_id <> account_id and category_id is null)
 or (type in ('income','expense') and to_account_id is null and category_id is not null))
);
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
revoke all on public.workspaces,public.workspace_members,public.accounts,public.categories,public.transactions from public,anon,authenticated;
grant select on public.workspaces,public.workspace_members to authenticated;
grant select,insert,update,delete on public.accounts,public.categories,public.transactions to authenticated;
create policy members_read_own on public.workspace_members for select to authenticated
using(user_id=(select auth.uid()));
create policy workspaces_read_authorized on public.workspaces for select to authenticated
using(id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
create policy accounts_authorized on public.accounts for all to authenticated
using(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())))
with check(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
create policy categories_authorized on public.categories for all to authenticated
using(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())))
with check(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
create policy transactions_authorized on public.transactions for all to authenticated
using(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())))
with check(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
