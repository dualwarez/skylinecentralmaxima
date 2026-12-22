-- User management: names, mobiles and on/off switch for logins, plus the
-- developer (builder) dashboard. A developer login is NOT staff: it reads no
-- CRM table directly, only the totals returned by crm_developer_dashboard().

alter table public.profiles
  add column if not exists full_name text check (full_name is null or char_length(btrim(full_name)) between 1 and 80),
  add column if not exists mobile text check (mobile is null or mobile ~ '^[0-9]{10}$'),
  add column if not exists active boolean not null default true;

-- A switched-off login loses access at once, even while its session is open.
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles r join public.profiles p on p.id = r.user_id
    where r.user_id = _user_id and r.role = _role and p.active
  )
$$;

create or replace function public.crm_has_any_role(_user_id uuid, _roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles r join public.profiles p on p.id = r.user_id
    where r.user_id = _user_id and r.role::text = any(_roles) and p.active
  )
$$;

create or replace function public.is_crm_staff(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles r join public.profiles p on p.id = r.user_id
    where r.user_id = _user_id and r.role::text not in ('channel_partner','developer') and p.active
  )
$$;

-- Team names. Switched-off staff stay listed so old records keep their name.
drop function if exists public.crm_staff_directory();
create function public.crm_staff_directory()
returns table (id uuid, username text, role text, full_name text, active boolean)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.username, public.crm_role_of(p.id), p.full_name, p.active
  from public.profiles p
  where public.is_crm_staff(auth.uid())
    and exists (select 1 from public.user_roles r where r.user_id = p.id and r.role::text not in ('channel_partner','developer'))
  order by coalesce(p.full_name, p.username)
$$;
revoke execute on function public.crm_staff_directory() from public, anon;
grant execute on function public.crm_staff_directory() to authenticated, service_role;

-- Builder's view: inventory, sales and footfall totals. No client name, phone,
-- notes, partner name or brokerage is returned.
create or replace function public.crm_developer_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  _today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.crm_has_any_role(auth.uid(), array['developer','admin','site_head']) then
    raise exception 'Developer access required';
  end if;
  return jsonb_build_object(
    'units', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', u.id, 'tower', u.tower, 'floor', u.floor, 'unit_number', u.unit_number,
        'unit_type', u.unit_type, 'carpet', u.carpet_area_sqft, 'status', u.status)
        order by u.tower, u.floor, u.unit_number), '[]'::jsonb) from public.crm_units u),
    'months', (select jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'),
        'bookings', (select count(*) from public.crm_bookings b where date_trunc('month', b.booked_on::timestamp) = m),
        'value', (select coalesce(sum(b.agreement_value), 0) from public.crm_bookings b where date_trunc('month', b.booked_on::timestamp) = m)) order by m)
        from generate_series(date_trunc('month', _today::timestamp) - interval '5 months', date_trunc('month', _today::timestamp), interval '1 month') m),
    'totals', (select jsonb_build_object('bookings', count(*), 'value', coalesce(sum(agreement_value), 0), 'received', coalesce(sum(payment_received), 0)) from public.crm_bookings),
    'visits', (select jsonb_build_object(
        'today', count(*) filter (where d = _today),
        'week', count(*) filter (where d > _today - 7),
        'month', count(*) filter (where d > _today - 30),
        'total', count(*))
        from (select (coalesce(v.checked_in_at, v.scheduled_at) at time zone 'Asia/Kolkata')::date d
              from public.crm_site_visits v where v.status in ('checked_in','done')) x),
    'stages', (select coalesce(jsonb_object_agg(stage, n), '{}'::jsonb) from (select stage, count(*) n from public.crm_leads group by stage) s),
    'sources', (select coalesce(jsonb_object_agg(source, n), '{}'::jsonb) from (select source, count(*) n from public.crm_leads group by source) s),
    'recent', (select coalesce(jsonb_agg(jsonb_build_object('unit', r.unit_label, 'booked_on', r.booked_on, 'value', r.agreement_value,
        'received', r.payment_received, 'via_partner', r.cp_id is not null) order by r.booked_on desc), '[]'::jsonb)
        from (select unit_label, booked_on, agreement_value, payment_received, cp_id from public.crm_bookings order by booked_on desc, created_at desc limit 25) r)
  );
end;
$$;
revoke execute on function public.crm_developer_dashboard() from public, anon;
grant execute on function public.crm_developer_dashboard() to authenticated, service_role;
