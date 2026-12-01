-- Penwise plans: Free / Pro / Business.
-- Apply after schema.sql. Rows in bd_plans are written only by the billing edge functions (service role).

create table if not exists public.bd_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','pro','business')),
  source text check (source in ('play','apple','web','manual')),
  product_id text,
  external_id text unique,              -- Play purchase token, Apple original transaction id or Paystack subscription/customer code
  expires_at timestamptz,               -- null = does not expire (manual grants)
  auto_renew boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.bd_plans enable row level security;
drop policy if exists plans_select_own on public.bd_plans;
create policy plans_select_own on public.bd_plans for select to authenticated using (user_id = (select auth.uid()));

-- Who pays for AI requests: the caller (Docs) or the workspace owner (Books)
alter table public.bd_ai_usage add column if not exists billed_to uuid references auth.users(id) on delete set null;
create index if not exists bd_ai_usage_billed_month_idx on public.bd_ai_usage(billed_to, created_at);
update public.bd_ai_usage u set billed_to = coalesce(
  (select m.user_id from public.bd_members m where m.org_id = u.org_id and m.role = 'owner' limit 1), u.user_id)
  where billed_to is null;

-- Current plan of a user (3 days of grace after the paid period ends, for renewals that arrive late)
create or replace function public.bd_user_plan(u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.plan from public.bd_plans p
    where p.user_id = u and (p.expires_at is null or p.expires_at + interval '3 days' > now())), 'free')
$$;
create or replace function public.bd_org_owner(o uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.user_id from public.bd_members m where m.org_id = o and m.role = 'owner' limit 1
$$;
create or replace function public.bd_plan_workspaces(p text) returns int
language sql immutable set search_path = '' as $$
  select case p when 'business' then 25 when 'pro' then 3 else 1 end
$$;
revoke execute on function public.bd_user_plan(uuid), public.bd_org_owner(uuid), public.bd_plan_workspaces(text) from public, anon;
grant execute on function public.bd_user_plan(uuid), public.bd_org_owner(uuid), public.bd_plan_workspaces(text) to authenticated;

-- Creating a workspace: Free 1, Pro 3, Business 25 owned workspaces
create or replace function public.bd_create_org(p_name text, p_kind text default 'business', p_settings jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid; uid uuid := (select auth.uid()); pl text; owned int;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  pl := public.bd_user_plan(uid);
  select count(*) into owned from public.bd_members m where m.user_id = uid and m.role = 'owner';
  if owned >= public.bd_plan_workspaces(pl) then
    raise exception 'PLAN_LIMIT: Your % plan allows % workspace%. Upgrade to add more.', initcap(pl),
      public.bd_plan_workspaces(pl), case when public.bd_plan_workspaces(pl) = 1 then '' else 's' end;
  end if;
  insert into public.bd_orgs(name, kind, settings, created_by)
    values (trim(p_name), coalesce(p_kind,'business'), coalesce(p_settings,'{}'::jsonb), uid)
    returning id into new_id;
  insert into public.bd_members(org_id, user_id, email, role)
    values (new_id, uid, (select u.email from auth.users u where u.id = uid), 'owner');
  return new_id;
end $$;

-- Inviting team members needs the workspace owner to be on Business
drop policy if exists invites_insert on public.bd_invites;
create policy invites_insert on public.bd_invites for insert to authenticated
  with check (public.bd_is_admin(org_id) and public.bd_user_plan(public.bd_org_owner(org_id)) = 'business');

-- Extra details from the payment provider (e.g. Paystack subscription code)
alter table public.bd_plans add column if not exists meta jsonb not null default '{}'::jsonb;

-- For the Paystack webhook: find a user by email (service role only)
create or replace function public.bd_user_id_by_email(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u where lower(u.email) = lower(p_email) limit 1
$$;
revoke execute on function public.bd_user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.bd_user_id_by_email(text) to service_role;
