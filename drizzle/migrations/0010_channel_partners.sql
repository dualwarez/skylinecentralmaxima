-- Channel partners: directory, their own login, uploads, 45-day tagging,
-- visit codes, bookings and brokerage with offers.
--
-- A channel partner login is NOT staff: it reads nothing from the CRM tables
-- directly and works only through the crm_cp_* functions below, which return
-- just that partner's own numbers and a safe status (no internal notes).

-- Staff = any CRM role except channel partner.
create or replace function public.is_crm_staff(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role <> 'channel_partner')
$$;

-- Settings ---------------------------------------------------------------------
create table if not exists public.crm_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles(id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.crm_settings to authenticated;
grant all on public.crm_settings to service_role;
alter table public.crm_settings enable row level security;
drop policy if exists "Staff read settings" on public.crm_settings;
create policy "Staff read settings" on public.crm_settings for select to authenticated
using ((select public.is_crm_staff((select auth.uid()))));
drop policy if exists "Heads change settings" on public.crm_settings;
create policy "Heads change settings" on public.crm_settings for insert to authenticated
with check ((select public.crm_has_any_role((select auth.uid()), array['admin','site_head'])));
drop policy if exists "Heads update settings" on public.crm_settings;
create policy "Heads update settings" on public.crm_settings for update to authenticated
using ((select public.crm_has_any_role((select auth.uid()), array['admin','site_head'])));
insert into public.crm_settings (key, value, updated_by) values ('default_brokerage_pct', '2'::jsonb, null)
on conflict (key) do nothing;

-- Channel partner directory ----------------------------------------------------
create table if not exists public.crm_channel_partners (
  id uuid primary key default gen_random_uuid(),
  firm_name text not null check (char_length(btrim(firm_name)) between 1 and 120),
  contact_name text not null check (char_length(btrim(contact_name)) between 1 and 80),
  mobile text not null unique check (mobile ~ '^[0-9]{10}$'),
  email text check (email is null or char_length(email) <= 120),
  rera_no text check (rera_no is null or char_length(rera_no) <= 40),
  area text check (area is null or char_length(area) <= 80),
  brokerage_pct numeric(5,2) check (brokerage_pct is null or (brokerage_pct >= 0 and brokerage_pct <= 20)),
  status text not null default 'active' check (status in ('active','inactive')),
  sourcing_manager_id uuid references public.profiles(id) on delete set null,
  user_id uuid unique references public.profiles(id) on delete set null,
  notes text check (notes is null or char_length(notes) <= 1000),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists crm_cp_sm_idx on public.crm_channel_partners (sourcing_manager_id);
grant select, insert, update, delete on public.crm_channel_partners to authenticated;
grant all on public.crm_channel_partners to service_role;
alter table public.crm_channel_partners enable row level security;

drop policy if exists "Staff see channel partners" on public.crm_channel_partners;
create policy "Staff see channel partners" on public.crm_channel_partners for select to authenticated
using ((select public.is_crm_staff((select auth.uid()))));
drop policy if exists "Sourcing adds channel partners" on public.crm_channel_partners;
create policy "Sourcing adds channel partners" on public.crm_channel_partners for insert to authenticated
with check (created_by = (select auth.uid()) and user_id is null
  and (select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','sourcing_manager'])));
drop policy if exists "Heads and own sourcing manager update channel partners" on public.crm_channel_partners;
create policy "Heads and own sourcing manager update channel partners" on public.crm_channel_partners for update to authenticated
using ((select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager']))
  or (sourcing_manager_id = (select auth.uid()) and (select public.crm_has_any_role((select auth.uid()), array['sourcing_manager']))));
drop policy if exists "Admins delete channel partners" on public.crm_channel_partners;
create policy "Admins delete channel partners" on public.crm_channel_partners for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

-- The login link and brokerage % are not changed by a sourcing manager.
create or replace function public.crm_touch_cp()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  if auth.uid() is not null and not public.crm_has_any_role(auth.uid(), array['admin','site_head','manager']) then
    new.user_id := old.user_id;
    new.brokerage_pct := old.brokerage_pct;
    new.sourcing_manager_id := old.sourcing_manager_id;
  end if;
  return new;
end;
$$;
drop trigger if exists crm_cp_touch on public.crm_channel_partners;
create trigger crm_cp_touch before update on public.crm_channel_partners
for each row execute function public.crm_touch_cp();

create or replace function public.crm_current_cp()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.crm_channel_partners where user_id = auth.uid() and status = 'active'
$$;

-- Admin, Site Head, Manager, or the partner's own Sourcing Manager.
create or replace function public.crm_can_manage_cp(_cp_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.crm_has_any_role(auth.uid(), array['admin','site_head','manager'])
    or exists (select 1 from public.crm_channel_partners c where c.id = _cp_id and c.sourcing_manager_id = auth.uid()
               and public.crm_has_any_role(auth.uid(), array['sourcing_manager']))
$$;

-- Clients: who brought them and until when -------------------------------------
alter table public.crm_leads
  add column if not exists cp_id uuid references public.crm_channel_partners(id) on delete set null,
  add column if not exists cp_tag_until timestamptz;
create index if not exists crm_leads_cp_idx on public.crm_leads (cp_id);
alter table public.crm_site_visits
  add column if not exists cp_id uuid references public.crm_channel_partners(id) on delete set null;
create index if not exists crm_site_visits_cp_idx on public.crm_site_visits (cp_id);

-- Lead visibility: staff only; a Sourcing Manager also sees his partners' clients.
drop policy if exists "Staff see their leads" on public.crm_leads;
create policy "Staff see their leads" on public.crm_leads for select to authenticated
using (
  (select public.is_crm_staff((select auth.uid()))) and (
    (select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','receptionist']))
    or owner_id = (select auth.uid()) or closing_manager_id = (select auth.uid()) or created_by = (select auth.uid())
    or (cp_id is not null and exists (select 1 from public.crm_channel_partners c where c.id = cp_id and c.sourcing_manager_id = (select auth.uid())))
  )
);
drop policy if exists "Staff update their leads" on public.crm_leads;
create policy "Staff update their leads" on public.crm_leads for update to authenticated
using (
  (select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','receptionist']))
  or ((owner_id = (select auth.uid()) or closing_manager_id = (select auth.uid()) or created_by = (select auth.uid())
       or (cp_id is not null and exists (select 1 from public.crm_channel_partners c where c.id = cp_id and c.sourcing_manager_id = (select auth.uid()))))
      and (select public.crm_has_any_role((select auth.uid()), array['closing_manager','sales','sourcing_manager','tele_caller'])))
);
drop policy if exists "Staff see visits" on public.crm_site_visits;
create policy "Staff see visits" on public.crm_site_visits for select to authenticated
using (
  (select public.is_crm_staff((select auth.uid()))) and (
    closing_manager_id = (select auth.uid())
    or exists (select 1 from public.crm_leads l where l.id = lead_id)
    or (cp_id is not null and exists (select 1 from public.crm_channel_partners c where c.id = cp_id and c.sourcing_manager_id = (select auth.uid())))
  )
);

drop policy if exists "Desk and owners update visits" on public.crm_site_visits;
create policy "Desk and owners update visits" on public.crm_site_visits for update to authenticated
using (
  (select public.is_crm_staff((select auth.uid()))) and (
    (select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','receptionist']))
    or closing_manager_id = (select auth.uid()) or created_by = (select auth.uid())
  )
);

-- Numbers a partner has given us ----------------------------------------------
create table if not exists public.crm_cp_submissions (
  id uuid primary key default gen_random_uuid(),
  cp_id uuid not null references public.crm_channel_partners(id) on delete cascade,
  phone text not null check (phone ~ '^[0-9]{10}$'),
  name text check (name is null or char_length(name) <= 100),
  status text not null check (status in ('added','duplicate')),
  lead_id uuid references public.crm_leads(id) on delete set null,
  cp_feedback text check (cp_feedback is null or char_length(cp_feedback) <= 500),
  cp_temperature text check (cp_temperature is null or cp_temperature in ('hot','warm','cold','lost')),
  cp_follow_up_at timestamptz,
  cp_feedback_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (cp_id, phone)
);
create index if not exists crm_cp_submissions_lead_idx on public.crm_cp_submissions (lead_id);
grant select on public.crm_cp_submissions to authenticated;
grant all on public.crm_cp_submissions to service_role;
alter table public.crm_cp_submissions enable row level security;
drop policy if exists "Staff see partner submissions" on public.crm_cp_submissions;
create policy "Staff see partner submissions" on public.crm_cp_submissions for select to authenticated
using ((select public.is_crm_staff((select auth.uid()))));

-- Bookings and brokerage ---------------------------------------------------------
create table if not exists public.crm_bookings (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.crm_leads(id) on delete cascade,
  unit_id uuid unique references public.crm_units(id) on delete set null,
  unit_label text check (unit_label is null or char_length(unit_label) <= 60),
  agreement_value numeric(14,2) not null check (agreement_value > 0),
  booked_on date not null default current_date,
  cp_id uuid references public.crm_channel_partners(id) on delete set null,
  brokerage_pct_override numeric(5,2) check (brokerage_pct_override is null or (brokerage_pct_override >= 0 and brokerage_pct_override <= 20)),
  payment_received numeric(14,2) not null default 0 check (payment_received >= 0),
  brokerage_status text not null default 'pending' check (brokerage_status in ('pending','released')),
  brokerage_released_at timestamptz,
  brokerage_released_by uuid references public.profiles(id) on delete set null,
  notes text check (notes is null or char_length(notes) <= 500),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists crm_bookings_cp_idx on public.crm_bookings (cp_id, booked_on);
create index if not exists crm_bookings_lead_idx on public.crm_bookings (lead_id);
grant select, insert, update, delete on public.crm_bookings to authenticated;
grant all on public.crm_bookings to service_role;
alter table public.crm_bookings enable row level security;
drop policy if exists "Sales staff see bookings" on public.crm_bookings;
create policy "Sales staff see bookings" on public.crm_bookings for select to authenticated
using ((select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','closing_manager','sales']))
  or (cp_id is not null and exists (select 1 from public.crm_channel_partners c where c.id = cp_id and c.sourcing_manager_id = (select auth.uid()))));
drop policy if exists "Closing staff record bookings" on public.crm_bookings;
create policy "Closing staff record bookings" on public.crm_bookings for insert to authenticated
with check (created_by = (select auth.uid())
  and (select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager','closing_manager','sales'])));
drop policy if exists "Heads update bookings" on public.crm_bookings;
create policy "Heads update bookings" on public.crm_bookings for update to authenticated
using ((select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager'])));
drop policy if exists "Admins delete bookings" on public.crm_bookings;
create policy "Admins delete bookings" on public.crm_bookings for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

-- Offers: for a date range, all or chosen partners, slabs by number of bookings.
create table if not exists public.crm_cp_offers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  cp_ids uuid[] not null default '{}',
  slabs jsonb not null default '[]',
  active boolean not null default true,
  notes text check (notes is null or char_length(notes) <= 500),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.crm_cp_offers to authenticated;
grant all on public.crm_cp_offers to service_role;
alter table public.crm_cp_offers enable row level security;
drop policy if exists "Staff see offers" on public.crm_cp_offers;
create policy "Staff see offers" on public.crm_cp_offers for select to authenticated
using ((select public.is_crm_staff((select auth.uid()))));
drop policy if exists "Heads add offers" on public.crm_cp_offers;
create policy "Heads add offers" on public.crm_cp_offers for insert to authenticated
with check ((select public.crm_has_any_role((select auth.uid()), array['admin','site_head'])));
drop policy if exists "Heads change offers" on public.crm_cp_offers;
create policy "Heads change offers" on public.crm_cp_offers for update to authenticated
using ((select public.crm_has_any_role((select auth.uid()), array['admin','site_head'])));
drop policy if exists "Heads remove offers" on public.crm_cp_offers;
create policy "Heads remove offers" on public.crm_cp_offers for delete to authenticated
using ((select public.crm_has_any_role((select auth.uid()), array['admin','site_head'])));

-- Tagging rules ---------------------------------------------------------------------
-- Before the site visit, staff feedback (calls, notes) keeps a partner's tag
-- alive for 45 days from the last feedback.
create or replace function public.crm_extend_cp_tag_on_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.kind in ('call','note') and public.is_crm_staff(auth.uid()) then
    update public.crm_leads
    set cp_tag_until = greatest(cp_tag_until, now() + interval '45 days')
    where id = new.lead_id and cp_id is not null and cp_tag_until > now() and cp_tag_until <> 'infinity'
      and stage in ('new','contacted','interested','visit_scheduled');
  end if;
  return null;
end;
$$;
drop trigger if exists crm_lead_activities_cp_tag on public.crm_lead_activities;
create trigger crm_lead_activities_cp_tag after insert on public.crm_lead_activities
for each row execute function public.crm_extend_cp_tag_on_activity();

-- Visit codes: a visit for a partner's client is a CP visit.
create or replace function public.crm_assign_visit_code()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _prefix text;
  _code text;
  _tries int := 0;
begin
  if new.cp_id is null and new.visited_through is distinct from 'DR' then
    select l.cp_id into new.cp_id from public.crm_leads l
    where l.id = new.lead_id and l.cp_id is not null and l.cp_tag_until > now();
  end if;
  if new.visit_code is not null then
    return new;
  end if;
  _prefix := case when new.cp_id is not null then 'CP' else new.visited_through end;
  if _prefix is null then
    select case
      when l.source = 'channel_partner' then 'CP'
      when l.source = 'tele_calling' then 'CL'
      when l.source = 'sourcing' then 'ST'
      when l.source = 'closing' then 'CT'
      else case public.crm_role_of(auth.uid())
        when 'tele_caller' then 'CL'
        when 'sourcing_manager' then 'ST'
        when 'closing_manager' then 'CT'
        when 'sales' then 'CT'
        else 'DR' end
      end
    into _prefix
    from public.crm_leads l where l.id = new.lead_id;
  end if;
  _prefix := coalesce(_prefix, 'DR');
  new.visited_through := coalesce(new.visited_through, _prefix);
  loop
    _tries := _tries + 1;
    _code := _prefix || lpad((floor(random() * 10000))::int::text, 4, '0');
    exit when not exists (select 1 from public.crm_site_visits v where v.visit_code = _code);
    if _tries > 500 then
      raise exception 'No free visit code left for prefix %', _prefix;
    end if;
  end loop;
  new.visit_code := _code;
  return new;
end;
$$;

-- At reception: the partner whose code (or name) is used gets the client for
-- 45 days. A revisit of a tagged client extends the tag by 45 days.
create or replace function public.crm_tag_on_checkin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _lead public.crm_leads;
  _firm text;
  _old_firm text;
begin
  if new.status <> 'checked_in' or (tg_op = 'UPDATE' and old.status = 'checked_in' and new.cp_id is not distinct from old.cp_id) then
    return null;
  end if;
  select * into _lead from public.crm_leads where id = new.lead_id;
  if _lead.cp_tag_until = 'infinity' then
    return null;
  end if;
  if new.cp_id is not null then
    select firm_name into _firm from public.crm_channel_partners where id = new.cp_id;
    if _lead.cp_id is not null and _lead.cp_id <> new.cp_id and _lead.cp_tag_until > now() then
      select firm_name into _old_firm from public.crm_channel_partners where id = _lead.cp_id;
    end if;
    update public.crm_leads set cp_id = new.cp_id, cp_tag_until = now() + interval '45 days',
      source = case when source in ('walk_in','other') then 'channel_partner' else source end,
      source_detail = case when source in ('walk_in','other','channel_partner') then _firm else source_detail end
    where id = new.lead_id;
    insert into public.crm_lead_activities (lead_id, kind, notes)
    values (new.lead_id, 'assign', 'Tagged to channel partner ' || coalesce(_firm, '') || ' for 45 days'
      || case when _old_firm is not null then ' (moved from ' || _old_firm || ')' else '' end);
  elsif _lead.cp_id is not null and _lead.cp_tag_until > now() then
    update public.crm_leads set cp_tag_until = now() + interval '45 days' where id = new.lead_id;
    insert into public.crm_lead_activities (lead_id, kind, notes)
    values (new.lead_id, 'assign', 'Visit: channel partner tag now runs 45 days from today');
  end if;
  return null;
end;
$$;
drop trigger if exists crm_site_visits_cp_tag on public.crm_site_visits;
create trigger crm_site_visits_cp_tag after insert or update of status, cp_id on public.crm_site_visits
for each row execute function public.crm_tag_on_checkin();

-- Booking: the client is sold, the unit is sold, and a partner tag becomes permanent.
create or replace function public.crm_booking_before()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.cp_id is null then
      select l.cp_id into new.cp_id from public.crm_leads l where l.id = new.lead_id and l.cp_id is not null and l.cp_tag_until > now();
    end if;
    if new.unit_id is not null and new.unit_label is null then
      select tower || ' · ' || unit_number into new.unit_label from public.crm_units where id = new.unit_id;
    end if;
  else
    new.updated_at := now();
    new.created_by := old.created_by;
    if new.brokerage_status = 'released' and old.brokerage_status <> 'released' then
      new.brokerage_released_at := now();
      new.brokerage_released_by := auth.uid();
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists crm_bookings_before on public.crm_bookings;
create trigger crm_bookings_before before insert or update on public.crm_bookings
for each row execute function public.crm_booking_before();

create or replace function public.crm_booking_after()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _lead public.crm_leads;
begin
  select * into _lead from public.crm_leads where id = new.lead_id;
  update public.crm_leads set stage = 'sold', next_follow_up_at = null, lost_reason = null,
    cp_tag_until = case when new.cp_id is not null and cp_id = new.cp_id then 'infinity' else cp_tag_until end
  where id = new.lead_id;
  if new.unit_id is not null then
    update public.crm_units set status = 'booked', customer_name = _lead.name, customer_phone = _lead.phone,
      booked_by = auth.uid(), booked_at = now(), block_until = null, updated_at = now()
    where id = new.unit_id and status <> 'booked';
  end if;
  insert into public.crm_lead_activities (lead_id, kind, notes, stage_to)
  values (new.lead_id, 'stage', 'Booked ' || coalesce(new.unit_label, 'a unit') || ' for ₹' || to_char(new.agreement_value, 'FM99,99,99,99,999'), 'sold');
  return null;
end;
$$;
drop trigger if exists crm_bookings_after on public.crm_bookings;
create trigger crm_bookings_after after insert on public.crm_bookings
for each row execute function public.crm_booking_after();

-- Partner functions -----------------------------------------------------------------
-- Which numbers in a list are new, already given by this partner, or already
-- with us. Used for the upload preview.
create or replace function public.crm_cp_check(_phones text[])
returns table (phone text, result text)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  _cp uuid := public.crm_current_cp();
begin
  if _cp is null then raise exception 'Channel partner login required'; end if;
  return query
  select p.phone,
    case
      when p.phone !~ '^[6-9][0-9]{9}$' then 'invalid'
      when exists (select 1 from public.crm_cp_submissions s where s.cp_id = _cp and s.phone = p.phone) then 'already_yours'
      when exists (select 1 from public.crm_leads l where l.phone = p.phone or l.alt_phone = p.phone) then 'duplicate'
      else 'new'
    end
  from (select distinct right(regexp_replace(x, '\D', '', 'g'), 10) as phone from unnest(_phones) as x limit 5000) p;
end;
$$;

-- Adds a partner's numbers. New numbers become clients tagged to the partner for
-- 45 days and go to the calling queue; numbers already with us are recorded but
-- stay with their current owner.
create or replace function public.crm_cp_submit(_rows jsonb)
returns table (phone text, name text, result text)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  _cp uuid := public.crm_current_cp();
  _firm text;
  _row jsonb;
  _phone text;
  _name text;
  _lead uuid;
  _req text[];
begin
  if _cp is null then raise exception 'Channel partner login required'; end if;
  if jsonb_array_length(_rows) > 2000 then raise exception 'Please upload at most 2000 numbers at a time'; end if;
  select firm_name into _firm from public.crm_channel_partners where id = _cp;
  for _row in select * from jsonb_array_elements(_rows) loop
    _phone := right(regexp_replace(coalesce(_row->>'phone', ''), '\D', '', 'g'), 10);
    _name := nullif(left(btrim(coalesce(_row->>'name', '')), 100), '');
    phone := _phone; name := _name;
    if _phone !~ '^[6-9][0-9]{9}$' then
      result := 'invalid'; return next; continue;
    end if;
    if exists (select 1 from public.crm_cp_submissions s where s.cp_id = _cp and s.phone = _phone) then
      result := 'already_yours'; return next; continue;
    end if;
    select l.id into _lead from public.crm_leads l where l.phone = _phone or l.alt_phone = _phone limit 1;
    if _lead is not null then
      insert into public.crm_cp_submissions (cp_id, phone, name, status, lead_id, created_by) values (_cp, _phone, _name, 'duplicate', _lead, auth.uid());
      result := 'duplicate'; return next; continue;
    end if;
    _req := array(select r from unnest(array['1 RK','1 BHK','2 BHK']) r where coalesce(_row->>'requirement', '') ilike '%' || r || '%');
    insert into public.crm_leads (name, phone, source, source_detail, requirement, budget, location, notes, stage, cp_id, cp_tag_until, created_by)
    values (coalesce(_name, 'Client'), _phone, 'channel_partner', _firm, _req,
      nullif(left(btrim(coalesce(_row->>'budget', '')), 60), ''), nullif(left(btrim(coalesce(_row->>'location', '')), 80), ''),
      nullif(left(btrim(concat_ws(' · ', nullif(_row->>'requirement', ''), nullif(_row->>'notes', ''))), 1000), ''),
      'new', _cp, now() + interval '45 days', auth.uid())
    returning id into _lead;
    insert into public.crm_cp_submissions (cp_id, phone, name, status, lead_id, created_by) values (_cp, _phone, _name, 'added', _lead, auth.uid());
    insert into public.crm_lead_activities (lead_id, kind, notes) values (_lead, 'created', 'Given by channel partner ' || _firm);
    _lead := null;
    result := 'added'; return next;
  end loop;
end;
$$;

-- A partner's numbers with a safe status. Staff who manage the partner can pass
-- its id to see the same view.
create or replace function public.crm_cp_dashboard(_cp_id uuid default null)
returns table (
  row_id uuid, kind text, phone text, name text, given_at timestamptz, tag_state text, tag_until timestamptz,
  stage text, temperature text, call_count int, last_outcome text, last_called_at timestamptz, next_follow_up_at timestamptz,
  visit_code text, visit_status text, visit_at timestamptz, booked_on date, booked_value numeric,
  cp_feedback text, cp_temperature text, cp_feedback_at timestamptz, cp_follow_up_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  _cp uuid := coalesce(_cp_id, public.crm_current_cp());
begin
  if _cp is null then raise exception 'Channel partner login required'; end if;
  if _cp_id is not null and not public.crm_can_manage_cp(_cp_id) then raise exception 'Not allowed'; end if;
  return query
  with mine as (
    select s.id as row_id, s.status as kind, s.phone as cp_phone, s.name as cp_name, s.created_at as given_at,
      l.id as lead_id, l.cp_id as lead_cp, l.cp_tag_until as lead_tag_until, l.stage as lead_stage, l.temperature as lead_temp,
      l.last_contacted_at as lead_last_call, l.next_follow_up_at as lead_next,
      s.cp_feedback as fb, s.cp_temperature as fb_temp, s.cp_feedback_at as fb_at, s.cp_follow_up_at as fb_next
    from public.crm_cp_submissions s left join public.crm_leads l on l.id = s.lead_id
    where s.cp_id = _cp
    union all
    select l.id, 'tagged', l.phone, l.name, l.created_at,
      l.id, l.cp_id, l.cp_tag_until, l.stage, l.temperature, l.last_contacted_at, l.next_follow_up_at,
      null, null, null, null
    from public.crm_leads l
    where l.cp_id = _cp and l.cp_tag_until > now()
      and not exists (select 1 from public.crm_cp_submissions s where s.cp_id = _cp and s.phone = l.phone)
  ), shaped as (
    select m.*,
      case when m.lead_cp = _cp and m.lead_tag_until = 'infinity' then 'permanent'
           when m.lead_cp = _cp and m.lead_tag_until > now() then 'active'
           when m.kind = 'duplicate' then 'with_us'
           else 'expired' end as state
    from mine m
  )
  select sh.row_id, sh.kind, sh.cp_phone, sh.cp_name, sh.given_at, sh.state,
    case when sh.state = 'active' then sh.lead_tag_until end,
    case when sh.state in ('active','permanent') then sh.lead_stage end,
    case when sh.state in ('active','permanent') then sh.lead_temp end,
    case when sh.state in ('active','permanent') then (select count(*)::int from public.crm_lead_activities a where a.lead_id = sh.lead_id and a.kind = 'call') end,
    case when sh.state in ('active','permanent') then (select a.outcome from public.crm_lead_activities a where a.lead_id = sh.lead_id and a.kind = 'call' order by a.created_at desc limit 1) end,
    case when sh.state in ('active','permanent') then sh.lead_last_call end,
    case when sh.state in ('active','permanent') then sh.lead_next end,
    v.visit_code, v.status, coalesce(v.checked_in_at, v.scheduled_at),
    b.booked_on, b.agreement_value,
    sh.fb, sh.fb_temp, sh.fb_at, sh.fb_next
  from shaped sh
  left join lateral (
    select vv.visit_code, vv.status, vv.checked_in_at, vv.scheduled_at from public.crm_site_visits vv
    where vv.lead_id = sh.lead_id and (sh.state in ('active','permanent') or vv.cp_id = _cp)
    order by vv.scheduled_at desc limit 1
  ) v on true
  left join lateral (
    select bb.booked_on, bb.agreement_value from public.crm_bookings bb
    where bb.lead_id = sh.lead_id and sh.state in ('active','permanent') and bb.cp_id = _cp
    order by bb.booked_on desc limit 1
  ) b on true
  order by sh.given_at desc;
end;
$$;

-- A partner's own note on a number (also on numbers already with us).
create or replace function public.crm_cp_feedback(_row_id uuid, _temperature text, _note text, _follow_up timestamptz)
returns void
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  _cp uuid := public.crm_current_cp();
  _sub public.crm_cp_submissions;
  _firm text;
begin
  if _cp is null then raise exception 'Channel partner login required'; end if;
  if _temperature is not null and _temperature not in ('hot','warm','cold','lost') then raise exception 'Unknown interest level'; end if;
  select * into _sub from public.crm_cp_submissions where id = _row_id and cp_id = _cp;
  if _sub.id is null then
    -- A client tagged at reception, not uploaded: keep the note with a submission row.
    insert into public.crm_cp_submissions (cp_id, phone, name, status, lead_id, created_by)
    select _cp, l.phone, l.name, 'added', l.id, auth.uid() from public.crm_leads l where l.id = _row_id and l.cp_id = _cp
    on conflict (cp_id, phone) do nothing
    returning * into _sub;
    if _sub.id is null then raise exception 'Number not found'; end if;
  end if;
  update public.crm_cp_submissions set cp_temperature = _temperature, cp_feedback = nullif(left(btrim(coalesce(_note, '')), 500), ''),
    cp_follow_up_at = _follow_up, cp_feedback_at = now()
  where id = _sub.id;
  select firm_name into _firm from public.crm_channel_partners where id = _cp;
  if _sub.lead_id is not null and nullif(btrim(coalesce(_note, '')), '') is not null then
    insert into public.crm_lead_activities (lead_id, kind, notes, temperature)
    values (_sub.lead_id, 'note', 'Channel partner ' || _firm || ': ' || left(btrim(_note), 450), case when _temperature in ('hot','warm','cold') then _temperature end);
  end if;
  -- Feedback on the partner's own client keeps its tag alive before the visit.
  update public.crm_leads set cp_tag_until = greatest(cp_tag_until, now() + interval '45 days')
  where id = _sub.lead_id and cp_id = _cp and cp_tag_until > now() and cp_tag_until <> 'infinity'
    and stage in ('new','contacted','interested','visit_scheduled');
end;
$$;

-- A partner books a site visit and gets the CP visit code to give the client.
create or replace function public.crm_cp_book_visit(_row_id uuid, _when timestamptz, _note text)
returns text
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  _cp uuid := public.crm_current_cp();
  _lead public.crm_leads;
  _firm text;
  _code text;
begin
  if _cp is null then raise exception 'Channel partner login required'; end if;
  if _when is null or _when < now() - interval '1 hour' then raise exception 'Choose a future date and time'; end if;
  select l.* into _lead from public.crm_leads l
  where l.id = coalesce((select s.lead_id from public.crm_cp_submissions s where s.id = _row_id and s.cp_id = _cp),
                        (select l2.id from public.crm_leads l2 where l2.id = _row_id and l2.cp_id = _cp));
  if _lead.id is null then raise exception 'Number not found'; end if;
  if _lead.stage = 'sold' then raise exception 'This client has already booked'; end if;
  if exists (select 1 from public.crm_site_visits v where v.lead_id = _lead.id and v.cp_id = _cp and v.status = 'scheduled' and v.scheduled_at > now() - interval '12 hours') then
    raise exception 'A visit is already booked for this client';
  end if;
  select firm_name into _firm from public.crm_channel_partners where id = _cp;
  insert into public.crm_site_visits (lead_id, scheduled_at, cp_id, visited_through, created_by)
  values (_lead.id, _when, _cp, 'CP', auth.uid())
  returning visit_code into _code;
  if _lead.cp_id = _cp and _lead.stage in ('new','contacted','interested') then
    update public.crm_leads set stage = 'visit_scheduled' where id = _lead.id;
  end if;
  insert into public.crm_lead_activities (lead_id, kind, notes)
  values (_lead.id, 'visit', 'Channel partner ' || _firm || ' booked a site visit for ' || to_char(_when at time zone 'Asia/Kolkata', 'DD Mon, HH12:MI AM')
    || ' (code ' || _code || ')' || case when nullif(btrim(coalesce(_note, '')), '') is not null then '. ' || left(btrim(_note), 300) else '' end);
  return _code;
end;
$$;

-- Bookings and brokerage terms a partner may see.
create or replace function public.crm_cp_bookings(_cp_id uuid default null)
returns table (id uuid, cp_id uuid, client_name text, unit_label text, booked_on date, agreement_value numeric,
  payment_received numeric, brokerage_pct_override numeric, brokerage_status text, brokerage_released_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  _cp uuid := coalesce(_cp_id, public.crm_current_cp());
begin
  if _cp is null then raise exception 'Channel partner login required'; end if;
  if _cp_id is not null and not public.crm_can_manage_cp(_cp_id) then raise exception 'Not allowed'; end if;
  return query
  select b.id, b.cp_id, l.name, b.unit_label, b.booked_on, b.agreement_value, b.payment_received, b.brokerage_pct_override, b.brokerage_status, b.brokerage_released_at
  from public.crm_bookings b join public.crm_leads l on l.id = b.lead_id
  where b.cp_id = _cp
  order by b.booked_on desc;
end;
$$;

create or replace function public.crm_cp_terms(_cp_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  _cp uuid := coalesce(_cp_id, public.crm_current_cp());
begin
  if _cp is null then raise exception 'Channel partner login required'; end if;
  if _cp_id is not null and not public.crm_can_manage_cp(_cp_id) then raise exception 'Not allowed'; end if;
  return jsonb_build_object(
    'default_pct', (select value from public.crm_settings where key = 'default_brokerage_pct'),
    'cp_pct', (select brokerage_pct from public.crm_channel_partners where id = _cp),
    'offers', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'starts_on', o.starts_on, 'ends_on', o.ends_on, 'cp_ids', '[]'::jsonb, 'slabs', o.slabs, 'active', o.active, 'notes', o.notes) order by o.starts_on desc)
      from public.crm_cp_offers o where o.active and (cardinality(o.cp_ids) = 0 or _cp = any(o.cp_ids))), '[]'::jsonb)
  );
end;
$$;

create or replace function public.crm_cp_profile()
returns table (id uuid, firm_name text, contact_name text, mobile text, email text, rera_no text, area text, sourcing_manager text)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.firm_name, c.contact_name, c.mobile, c.email, c.rera_no, c.area, p.username
  from public.crm_channel_partners c left join public.profiles p on p.id = c.sourcing_manager_id
  where c.id = public.crm_current_cp()
$$;

do $$
declare f text;
begin
  foreach f in array array['crm_current_cp()', 'crm_can_manage_cp(uuid)', 'crm_cp_check(text[])', 'crm_cp_submit(jsonb)',
    'crm_cp_dashboard(uuid)', 'crm_cp_feedback(uuid, text, text, timestamptz)', 'crm_cp_book_visit(uuid, timestamptz, text)',
    'crm_cp_bookings(uuid)', 'crm_cp_terms(uuid)', 'crm_cp_profile()']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end;
$$;
