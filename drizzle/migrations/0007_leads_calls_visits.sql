-- Phase 1 of the designation-wise CRM: client leads, call / follow-up history
-- and site visits, with access decided by designation.

-- Helpers -------------------------------------------------------------------
create or replace function public.crm_has_any_role(_user_id uuid, _roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role::text = any(_roles))
$$;
revoke execute on function public.crm_has_any_role(uuid, text[]) from public, anon;
grant execute on function public.crm_has_any_role(uuid, text[]) to authenticated, service_role;

create or replace function public.crm_role_of(_user_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role::text from public.user_roles where user_id = _user_id
  order by case role::text
    when 'admin' then 1 when 'site_head' then 2 when 'manager' then 3
    when 'closing_manager' then 4 when 'sales' then 5 when 'sourcing_manager' then 6
    when 'tele_caller' then 7 when 'receptionist' then 8 else 9 end
  limit 1
$$;
revoke execute on function public.crm_role_of(uuid) from public, anon;
grant execute on function public.crm_role_of(uuid) to authenticated, service_role;

-- Units: Site Head and Closing Manager can block / sell (Sourcing, Tele Caller
-- and Reception only view).
drop policy if exists "Booking staff can update units" on public.crm_units;
create policy "Booking staff can update units"
on public.crm_units for update to authenticated
using ((select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','closing_manager','sales'])))
with check ((select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','closing_manager','sales'])));

-- Leads ---------------------------------------------------------------------
create table if not exists public.crm_leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  phone text not null unique check (phone ~ '^[0-9]{10}$'),
  alt_phone text check (alt_phone is null or alt_phone ~ '^[0-9]{10}$'),
  email text check (email is null or char_length(email) <= 120),
  source text not null default 'walk_in' check (source in ('walk_in','tele_calling','channel_partner','digital','referral','hoarding','other')),
  source_detail text check (source_detail is null or char_length(source_detail) <= 120),
  requirement text[] not null default '{}',
  budget text check (budget is null or char_length(budget) <= 60),
  location text check (location is null or char_length(location) <= 80),
  stage text not null default 'new' check (stage in ('new','contacted','interested','visit_scheduled','visited','negotiation','blocked','sold','lost')),
  temperature text check (temperature is null or temperature in ('hot','warm','cold')),
  lost_reason text check (lost_reason is null or char_length(lost_reason) <= 200),
  notes text check (notes is null or char_length(notes) <= 1000),
  owner_id uuid references public.profiles(id) on delete set null,
  closing_manager_id uuid references public.profiles(id) on delete set null,
  next_follow_up_at timestamptz,
  last_contacted_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists crm_leads_owner_idx on public.crm_leads (owner_id);
create index if not exists crm_leads_cm_idx on public.crm_leads (closing_manager_id);
create index if not exists crm_leads_follow_up_idx on public.crm_leads (next_follow_up_at);
create index if not exists crm_leads_stage_idx on public.crm_leads (stage);
grant select, insert, update, delete on public.crm_leads to authenticated;
grant all on public.crm_leads to service_role;
alter table public.crm_leads enable row level security;

-- Admin, Site Head, Manager and Reception see every lead. Others see the leads
-- they own, created, or are the Closing Manager for.
drop policy if exists "Staff see their leads" on public.crm_leads;
create policy "Staff see their leads"
on public.crm_leads for select to authenticated
using (
  (select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','receptionist']))
  or owner_id = (select auth.uid()) or closing_manager_id = (select auth.uid()) or created_by = (select auth.uid())
);
drop policy if exists "Staff add leads" on public.crm_leads;
create policy "Staff add leads"
on public.crm_leads for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','closing_manager','sales','sourcing_manager','tele_caller','receptionist']))
);
drop policy if exists "Staff update their leads" on public.crm_leads;
create policy "Staff update their leads"
on public.crm_leads for update to authenticated
using (
  (select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','receptionist']))
  or ((owner_id = (select auth.uid()) or closing_manager_id = (select auth.uid()) or created_by = (select auth.uid()))
      and (select public.crm_has_any_role((select auth.uid()), array['closing_manager','sales','sourcing_manager','tele_caller'])))
);
drop policy if exists "Admins delete leads" on public.crm_leads;
create policy "Admins delete leads"
on public.crm_leads for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

-- Lead history (calls, notes, stage changes). Permanent: no update or delete.
create table if not exists public.crm_lead_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.crm_leads(id) on delete cascade,
  kind text not null check (kind in ('created','call','note','visit','stage','assign')),
  outcome text check (outcome is null or char_length(outcome) <= 40),
  temperature text check (temperature is null or temperature in ('hot','warm','cold')),
  notes text check (notes is null or char_length(notes) <= 1000),
  stage_to text,
  next_follow_up_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  actor_username text,
  created_at timestamptz not null default now()
);
create index if not exists crm_lead_activities_lead_idx on public.crm_lead_activities (lead_id, created_at desc);
create index if not exists crm_lead_activities_created_idx on public.crm_lead_activities (created_at desc);
grant select, insert on public.crm_lead_activities to authenticated;
grant all on public.crm_lead_activities to service_role;
alter table public.crm_lead_activities enable row level security;

drop policy if exists "Staff see history of visible leads" on public.crm_lead_activities;
create policy "Staff see history of visible leads"
on public.crm_lead_activities for select to authenticated
using (exists (select 1 from public.crm_leads l where l.id = lead_id));
drop policy if exists "Staff add history to visible leads" on public.crm_lead_activities;
create policy "Staff add history to visible leads"
on public.crm_lead_activities for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (select 1 from public.crm_leads l where l.id = lead_id)
  and (select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','closing_manager','sales','sourcing_manager','tele_caller','receptionist']))
);

-- Site visits ---------------------------------------------------------------
create table if not exists public.crm_site_visits (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.crm_leads(id) on delete cascade,
  scheduled_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','checked_in','done','no_show','cancelled')),
  checked_in_at timestamptz,
  closing_manager_id uuid references public.profiles(id) on delete set null,
  feedback text check (feedback is null or char_length(feedback) <= 1000),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists crm_site_visits_when_idx on public.crm_site_visits (scheduled_at);
create index if not exists crm_site_visits_cm_idx on public.crm_site_visits (closing_manager_id);
grant select, insert, update on public.crm_site_visits to authenticated;
grant all on public.crm_site_visits to service_role;
alter table public.crm_site_visits enable row level security;

drop policy if exists "Staff see visits" on public.crm_site_visits;
create policy "Staff see visits"
on public.crm_site_visits for select to authenticated
using (closing_manager_id = (select auth.uid()) or exists (select 1 from public.crm_leads l where l.id = lead_id));
drop policy if exists "Staff book visits" on public.crm_site_visits;
create policy "Staff book visits"
on public.crm_site_visits for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (select 1 from public.crm_leads l where l.id = lead_id)
  and (select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','closing_manager','sales','sourcing_manager','tele_caller','receptionist']))
);
drop policy if exists "Desk and owners update visits" on public.crm_site_visits;
create policy "Desk and owners update visits"
on public.crm_site_visits for update to authenticated
using (
  (select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','receptionist']))
  or closing_manager_id = (select auth.uid()) or created_by = (select auth.uid())
);

-- Triggers ------------------------------------------------------------------
create or replace function public.crm_touch_lead()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  return new;
end;
$$;
drop trigger if exists crm_leads_touch on public.crm_leads;
create trigger crm_leads_touch before update on public.crm_leads
for each row execute function public.crm_touch_lead();

create or replace function public.crm_stamp_lead_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.created_by := auth.uid();
  new.created_at := now();
  new.actor_username := (select username from public.profiles where id = auth.uid());
  return new;
end;
$$;
drop trigger if exists crm_lead_activities_stamp on public.crm_lead_activities;
create trigger crm_lead_activities_stamp before insert on public.crm_lead_activities
for each row execute function public.crm_stamp_lead_activity();

create or replace function public.crm_touch_visit()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  new.created_by := old.created_by;
  return new;
end;
$$;
drop trigger if exists crm_site_visits_touch on public.crm_site_visits;
create trigger crm_site_visits_touch before update on public.crm_site_visits
for each row execute function public.crm_touch_visit();

-- Lookups for staff ---------------------------------------------------------
-- Duplicate check by phone across ALL leads, returning only what is needed to
-- say "already with X", so nobody can register a client twice.
create or replace function public.crm_lookup_phone(_phone text)
returns table (lead_id uuid, name text, stage text, source text, source_detail text, owner_name text, closing_manager_name text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select l.id, l.name, l.stage, l.source, l.source_detail, o.username, c.username, l.created_at
  from public.crm_leads l
  left join public.profiles o on o.id = l.owner_id
  left join public.profiles c on c.id = l.closing_manager_id
  where public.is_crm_staff(auth.uid())
    and (l.phone = right(regexp_replace(_phone, '\D', '', 'g'), 10) or l.alt_phone = right(regexp_replace(_phone, '\D', '', 'g'), 10))
  limit 1
$$;
revoke execute on function public.crm_lookup_phone(text) from public, anon;
grant execute on function public.crm_lookup_phone(text) to authenticated, service_role;

-- Names and designations of the team, for assigning leads and visits.
create or replace function public.crm_staff_directory()
returns table (id uuid, username text, role text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.username, public.crm_role_of(p.id)
  from public.profiles p
  where public.is_crm_staff(auth.uid()) and public.is_crm_staff(p.id)
  order by p.username
$$;
revoke execute on function public.crm_staff_directory() from public, anon;
grant execute on function public.crm_staff_directory() to authenticated, service_role;
