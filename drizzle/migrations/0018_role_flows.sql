-- Closing Managers see hot clients and fixed visits before the client arrives,
-- heads see every employee, and the developer sees sales progress only.

create or replace function public.crm_is_closer(_user_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select public.is_crm_staff(_user_id) and coalesce(public.crm_role_of(_user_id) in ('closing_manager','sales'), false)
$$;

-- Hot clients and coming visits: this Closing Manager's own, plus those nobody has taken.
-- The number stays covered until the client is taken. Heads see all of them.
create or replace function public.crm_closing_clients()
returns table (
  lead_id uuid, name text, phone text, mine boolean, closing_manager_id uuid, closing_manager text,
  temperature text, stage text, requirement text[], budget text, location text, source text,
  visit_at timestamptz, visit_code text, caller text, last_call_at timestamptz, last_remark text, next_follow_up_at timestamptz
)
language plpgsql stable security definer set search_path = public
as $$
#variable_conflict use_column
declare
  _me uuid := auth.uid();
  _head boolean := public.is_crm_staff(_me) and public.crm_has_any_role(_me, array['admin','site_head','manager']);
begin
  if not _head and not public.crm_is_closer(_me) then return; end if;
  return query
  select l.id, l.name::text, case when _head or l.closing_manager_id = _me then l.phone::text else public.crm_mask_phone(l.phone) end,
    coalesce(l.closing_manager_id = _me, false), l.closing_manager_id, coalesce(cm.full_name, cm.username)::text,
    l.temperature::text, l.stage::text, l.requirement::text[], l.budget::text, l.location::text, l.source::text,
    v.scheduled_at, v.visit_code::text, coalesce(o.full_name, o.username)::text, l.last_contacted_at, a.notes::text, l.next_follow_up_at
  from public.crm_leads l
  left join public.profiles cm on cm.id = l.closing_manager_id
  left join public.profiles o on o.id = l.owner_id
  left join lateral (
    select s.scheduled_at, s.visit_code from public.crm_site_visits s
    where s.lead_id = l.id and s.status = 'scheduled' and s.scheduled_at > now() - interval '12 hours' order by s.scheduled_at limit 1
  ) v on true
  left join lateral (
    select x.notes from public.crm_lead_activities x
    where x.lead_id = l.id and x.kind = 'call' and x.notes is not null order by x.created_at desc limit 1
  ) a on true
  where l.stage not in ('sold','lost') and (l.temperature = 'hot' or v.scheduled_at is not null)
    and (_head or l.closing_manager_id = _me or l.closing_manager_id is null)
  order by v.scheduled_at nulls last, l.last_contacted_at desc nulls last limit 200;
end;
$$;

-- First Closing Manager to take a client keeps them. Two cannot take the same one.
create or replace function public.crm_take_client(_lead_id uuid)
returns text language plpgsql security definer set search_path = public
as $$
declare
  _me uuid := auth.uid();
  _lead public.crm_leads;
begin
  if not public.crm_is_closer(_me) then raise exception 'Only a Closing Manager can take a client'; end if;
  select * into _lead from public.crm_leads where id = _lead_id for update;
  if _lead.closing_manager_id = _me then return _lead.name; end if;
  if _lead.closing_manager_id is not null then
    raise exception '% has already taken this client', coalesce((select coalesce(full_name, username) from public.profiles where id = _lead.closing_manager_id), 'Another Closing Manager');
  end if;
  if _lead.id is null or _lead.stage in ('sold','lost') or not (coalesce(_lead.temperature = 'hot', false)
    or exists (select 1 from public.crm_site_visits s where s.lead_id = _lead_id and s.status = 'scheduled' and s.scheduled_at > now() - interval '12 hours')) then
    raise exception 'This client is not on the list any more';
  end if;
  update public.crm_leads set closing_manager_id = _me where id = _lead_id;
  update public.crm_site_visits set closing_manager_id = _me where lead_id = _lead_id and status = 'scheduled' and closing_manager_id is null;
  insert into public.crm_lead_activities (lead_id, kind, notes) values (_lead_id, 'assign', 'Taken by the Closing Manager');
  return _lead.name;
end;
$$;

-- Alerts for Closing Managers.
alter table public.crm_alerts drop constraint if exists crm_alerts_kind_check;
alter table public.crm_alerts add constraint crm_alerts_kind_check check (kind in ('hot','booked','visit'));

create or replace function public.crm_tell_closers(_lead public.crm_leads, _to uuid, _kind text, _title text, _body text)
returns void language sql security definer set search_path = public
as $$
  insert into public.crm_alerts (user_id, lead_id, kind, title, body)
  select p.id, _lead.id, _kind, left(_title, 160), nullif(left(_body, 300), '')
  from public.profiles p
  where p.active and p.id is distinct from auth.uid() and (p.id = _to or (_to is null and public.crm_is_closer(p.id)))
    and not (_kind = 'hot' and exists (select 1 from public.crm_alerts a where a.user_id = p.id and a.lead_id = _lead.id and a.kind = 'hot' and a.created_at > now() - interval '1 day'))
$$;

create or replace function public.crm_alert_closer_hot()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.temperature is distinct from 'hot' or new.stage in ('sold','lost') then return null; end if;
  if tg_op = 'UPDATE' and old.temperature is not distinct from 'hot'
    and (new.closing_manager_id is null or old.closing_manager_id is not distinct from new.closing_manager_id) then return null; end if;
  perform public.crm_tell_closers(new, new.closing_manager_id, 'hot', new.name || ' is a hot client',
    concat_ws(' · ', nullif(array_to_string(new.requirement, ', '), ''), new.budget, case when new.closing_manager_id is null then 'Not taken yet' end));
  return null;
end;
$$;
-- "z": runs after crm_leads_partner_alert, which skips a client that already has a hot alert today.
drop trigger if exists crm_leads_z_closer_alert on public.crm_leads;
create trigger crm_leads_z_closer_alert after insert or update of temperature, closing_manager_id on public.crm_leads
for each row execute function public.crm_alert_closer_hot();

create or replace function public.crm_alert_closer_visit()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  _lead public.crm_leads;
begin
  select * into _lead from public.crm_leads where id = new.lead_id;
  if new.status = 'checked_in' and new.closing_manager_id is not null
    and (tg_op = 'INSERT' or old.status <> 'checked_in' or old.closing_manager_id is distinct from new.closing_manager_id) then
    perform public.crm_tell_closers(_lead, new.closing_manager_id, 'visit', _lead.name || ' is at site for you', concat_ws(' · ', nullif(array_to_string(_lead.requirement, ', '), ''), _lead.budget));
  elsif tg_op = 'INSERT' and new.status = 'scheduled' then
    perform public.crm_tell_closers(_lead, coalesce(new.closing_manager_id, _lead.closing_manager_id), 'visit', _lead.name || ' has fixed a site visit',
      concat_ws(' · ', to_char(new.scheduled_at at time zone 'Asia/Kolkata', 'FMDD Mon, FMHH12:MI am'), nullif(array_to_string(_lead.requirement, ', '), ''), _lead.budget));
  end if;
  return null;
end;
$$;
drop trigger if exists crm_site_visits_closer_alert on public.crm_site_visits;
create trigger crm_site_visits_closer_alert after insert or update of status, closing_manager_id on public.crm_site_visits
for each row execute function public.crm_alert_closer_visit();

-- Every employee, for heads only. Partner and developer logins are not employees.
create or replace function public.crm_team_details()
returns table (id uuid, username text, full_name text, mobile text, role text, active boolean, created_at timestamptz, last_sign_in_at timestamptz, partners int, partner_numbers int)
language plpgsql stable security definer set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.is_crm_staff(auth.uid()) or not public.crm_has_any_role(auth.uid(), array['admin','site_head','manager']) then return; end if;
  return query
  select p.id, p.username::text, p.full_name::text, p.mobile::text, public.crm_role_of(p.id), p.active, p.created_at, u.last_sign_in_at,
    (select count(*)::int from public.crm_channel_partners c where c.sourcing_manager_id = p.id),
    (select count(*)::int from public.crm_cp_submissions s join public.crm_channel_partners c on c.id = s.cp_id where c.sourcing_manager_id = p.id and s.created_at > now() - interval '30 days')
  from public.profiles p left join auth.users u on u.id = p.id
  where exists (select 1 from public.user_roles r where r.user_id = p.id and r.role::text not in ('channel_partner','developer'))
  order by p.active desc, coalesce(p.full_name, p.username);
end;
$$;

-- The builder sees sales progress and nothing else: no money, enquiries, visits, sources or bookings list.
-- The empty keys at the end keep a page that was opened before this version working.
create or replace function public.crm_developer_dashboard()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare
  _month timestamp := date_trunc('month', now() at time zone 'Asia/Kolkata');
begin
  if not public.crm_has_any_role(auth.uid(), array['developer','admin','site_head']) then
    raise exception 'Developer access required';
  end if;
  return jsonb_build_object(
    'units', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', u.id, 'tower', u.tower, 'floor', u.floor, 'unit_number', u.unit_number,
        'unit_type', u.unit_type, 'carpet', u.carpet_area_sqft, 'status', u.status)
        order by u.tower, u.floor, u.unit_number), '[]'::jsonb) from public.crm_units u),
    'months', (select jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'), 'value', 0,
        'bookings', (select count(*) from public.crm_units u where u.status = 'booked' and date_trunc('month', u.booked_at at time zone 'Asia/Kolkata') = m)) order by m)
        from generate_series(_month - interval '5 months', _month, interval '1 month') m),
    'totals', '{"bookings":0,"value":0,"received":0}'::jsonb,
    'visits', '{"today":0,"week":0,"month":0,"total":0}'::jsonb,
    'stages', '{}'::jsonb, 'sources', '{}'::jsonb, 'recent', '[]'::jsonb
  );
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['crm_is_closer(uuid)', 'crm_closing_clients()', 'crm_take_client(uuid)', 'crm_team_details()', 'crm_developer_dashboard()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
  foreach f in array array['crm_tell_closers(public.crm_leads, uuid, text, text, text)', 'crm_alert_closer_hot()', 'crm_alert_closer_visit()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;
