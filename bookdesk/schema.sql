-- BookDesk online (installed inside the Ace Supabase project; every object is prefixed bd_): workspaces, team roles, records and AI usage, all protected by row level security.

create table public.bd_orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  kind text not null default 'business' check (kind in ('personal','business','shop','company')),
  settings jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.bd_members (
  org_id uuid not null references public.bd_orgs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text,
  role text not null check (role in ('owner','admin','bookkeeper','viewer')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index bd_members_user_idx on public.bd_members(user_id);

create table public.bd_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.bd_orgs(id) on delete cascade,
  email text not null check (position('@' in email) > 1),
  role text not null check (role in ('admin','bookkeeper','viewer')),
  invited_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (org_id, email)
);
create index bd_invites_email_idx on public.bd_invites(lower(email));

create table public.bd_records (
  org_id uuid not null references public.bd_orgs(id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  kind text not null check (kind in ('bank','txn','invoice','rule','rec','datarow')),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  primary key (org_id, id)
);
create index bd_records_org_kind_idx on public.bd_records(org_id, kind);

create table public.bd_ai_usage (
  id bigint generated always as identity primary key,
  org_id uuid references public.bd_orgs(id) on delete cascade,   -- null = personal use of the Docs AI tools
  user_id uuid references auth.users(id) on delete set null,
  task text,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  created_at timestamptz not null default now()
);
create index bd_ai_usage_org_month_idx on public.bd_ai_usage(org_id, created_at);
create index bd_ai_usage_user_month_idx on public.bd_ai_usage(user_id, created_at) where org_id is null;

-- Role helpers (security definer so policies can read members without recursion)
create or replace function public.bd_org_role(o uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.bd_members m where m.org_id = o and m.user_id = (select auth.uid())
$$;
create or replace function public.bd_is_member(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.bd_org_role(o) is not null
$$;
create or replace function public.bd_can_edit(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.bd_org_role(o) in ('owner','admin','bookkeeper'), false)
$$;
create or replace function public.bd_is_admin(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.bd_org_role(o) in ('owner','admin'), false)
$$;

-- Keep updated_at / updated_by current
create or replace function public.bd_touch_record() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := (select auth.uid());
  return new;
end $$;
create trigger bd_records_touch before insert or update on public.bd_records
for each row execute function public.bd_touch_record();

-- Create a workspace: the caller becomes its owner
create or replace function public.bd_create_org(p_name text, p_kind text default 'business', p_settings jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid; uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Not signed in'; end if;
  insert into public.bd_orgs(name, kind, settings, created_by)
    values (trim(p_name), coalesce(p_kind,'business'), coalesce(p_settings,'{}'::jsonb), uid)
    returning id into new_id;
  insert into public.bd_members(org_id, user_id, email, role)
    values (new_id, uid, (select u.email from auth.users u where u.id = uid), 'owner');
  return new_id;
end $$;

-- Join every workspace the caller's confirmed email was invited to
create or replace function public.bd_accept_invites() returns int
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); em text; n int := 0;
begin
  if uid is null then return 0; end if;
  select u.email into em from auth.users u where u.id = uid and u.email_confirmed_at is not null;
  if em is null then return 0; end if;
  insert into public.bd_members(org_id, user_id, email, role)
    select i.org_id, uid, em, i.role from public.bd_invites i where lower(i.email) = lower(em)
    on conflict (org_id, user_id) do nothing;
  get diagnostics n = row_count;
  delete from public.bd_invites i where lower(i.email) = lower(em);
  return n;
end $$;

revoke execute on function public.bd_org_role(uuid), public.bd_is_member(uuid), public.bd_can_edit(uuid), public.bd_is_admin(uuid),
  public.bd_create_org(text,text,jsonb), public.bd_accept_invites() from public, anon;
grant execute on function public.bd_org_role(uuid), public.bd_is_member(uuid), public.bd_can_edit(uuid), public.bd_is_admin(uuid),
  public.bd_create_org(text,text,jsonb), public.bd_accept_invites() to authenticated;

-- Row level security
alter table public.bd_orgs enable row level security;
alter table public.bd_members enable row level security;
alter table public.bd_invites enable row level security;
alter table public.bd_records enable row level security;
alter table public.bd_ai_usage enable row level security;

create policy orgs_select on public.bd_orgs for select to authenticated using (public.bd_is_member(id));
create policy orgs_update on public.bd_orgs for update to authenticated using (public.bd_is_admin(id)) with check (public.bd_is_admin(id));
create policy orgs_delete on public.bd_orgs for delete to authenticated using (public.bd_org_role(id) = 'owner');

create policy members_select on public.bd_members for select to authenticated using (public.bd_is_member(org_id));
create policy members_update on public.bd_members for update to authenticated
  using (public.bd_is_admin(org_id) and role <> 'owner') with check (public.bd_is_admin(org_id) and role in ('admin','bookkeeper','viewer'));
create policy members_delete on public.bd_members for delete to authenticated
  using (role <> 'owner' and (public.bd_is_admin(org_id) or user_id = (select auth.uid())));

create policy invites_select on public.bd_invites for select to authenticated using (public.bd_is_admin(org_id));
create policy invites_insert on public.bd_invites for insert to authenticated with check (public.bd_is_admin(org_id));
create policy invites_delete on public.bd_invites for delete to authenticated using (public.bd_is_admin(org_id));

create policy records_select on public.bd_records for select to authenticated using (public.bd_is_member(org_id));
create policy records_insert on public.bd_records for insert to authenticated with check (public.bd_can_edit(org_id));
create policy records_update on public.bd_records for update to authenticated using (public.bd_can_edit(org_id)) with check (public.bd_can_edit(org_id));
create policy records_delete on public.bd_records for delete to authenticated using (public.bd_can_edit(org_id));

create policy ai_usage_select on public.bd_ai_usage for select to authenticated using (public.bd_is_admin(org_id));
create policy ai_usage_select_own on public.bd_ai_usage for select to authenticated using (org_id is null and user_id = (select auth.uid()));
-- ai_usage rows are written only by the AI edge function with the service role.

grant select, insert, update, delete on public.bd_orgs, public.bd_members, public.bd_invites, public.bd_records to authenticated;
grant select on public.bd_ai_usage to authenticated;
revoke all on public.bd_orgs, public.bd_members, public.bd_invites, public.bd_records, public.bd_ai_usage from anon;
