-- Hidden numbers and one-at-a-time calling.
--
-- Tele Callers and Sourcing Managers never receive a full client number in a
-- list. They get it for one client at a time through crm_dial(), and cannot
-- dial the next client until crm_finish_call() records how the call went.
-- Every number opened is logged in crm_call_sessions.
--
-- Migration 0015 then removes direct read access to the number columns. It runs
-- only after the app version that uses the crm_visible_* functions is live.

create or replace function public.crm_sees_phones(_user_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select public.crm_has_any_role(_user_id, array['admin','site_head','manager','closing_manager','sales','receptionist','viewer'])
$$;

create or replace function public.crm_mask_phone(_phone text)
returns text language sql immutable set search_path = public
as $$
  select case when _phone is null or _phone = '' then _phone else '******' || right(regexp_replace(_phone, '\D', '', 'g'), 4) end
$$;

-- One open call per person.
create table if not exists public.crm_call_sessions (
  id uuid primary key default gen_random_uuid(),
  caller_id uuid not null references public.profiles(id) on delete cascade,
  lead_id uuid not null references public.crm_leads(id) on delete cascade,
  started_at timestamptz not null default now(),
  last_dialed_at timestamptz not null default now(),
  dial_count int not null default 1,
  finished_at timestamptz,
  status text
);
create unique index if not exists crm_call_sessions_open_idx on public.crm_call_sessions (caller_id) where finished_at is null;
create index if not exists crm_call_sessions_when_idx on public.crm_call_sessions (started_at desc);
revoke all on public.crm_call_sessions from anon, authenticated;
grant select on public.crm_call_sessions to authenticated;
grant all on public.crm_call_sessions to service_role;
alter table public.crm_call_sessions enable row level security;
drop policy if exists "Callers see own calls, heads see all" on public.crm_call_sessions;
create policy "Callers see own calls, heads see all" on public.crm_call_sessions for select to authenticated
using ((select public.is_crm_staff((select auth.uid()))) and (caller_id = (select auth.uid())
  or (select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager']))));

-- Same rule as the "Staff see their leads" policy.
create or replace function public.crm_can_see_lead(_lead public.crm_leads)
returns boolean language sql stable security definer set search_path = public
as $$
  -- coalesce: an empty owner or closing manager must count as "no", never as "unknown".
  select coalesce(public.is_crm_staff(auth.uid()) and (
    public.crm_has_any_role(auth.uid(), array['admin','site_head','manager','receptionist'])
    or _lead.owner_id = auth.uid() or _lead.closing_manager_id = auth.uid() or _lead.created_by = auth.uid()
    or (_lead.cp_id is not null and exists (select 1 from public.crm_channel_partners c where c.id = _lead.cp_id and c.sourcing_manager_id = auth.uid()))
  ), false)
$$;

create or replace function public.crm_visible_leads()
returns setof public.crm_leads language plpgsql stable security definer set search_path = public
as $$
declare
  _me uuid := auth.uid();
  _staff boolean := public.is_crm_staff(_me);
  _all boolean := public.crm_has_any_role(_me, array['admin','site_head','manager','receptionist']);
  _full boolean := public.crm_sees_phones(_me);
begin
  if not _staff then return; end if;
  return query
  select r.* from public.crm_leads l cross join lateral jsonb_populate_record(l, case when _full then '{}'::jsonb else jsonb_build_object(
    'phone', public.crm_mask_phone(l.phone), 'alt_phone', public.crm_mask_phone(l.alt_phone), 'whatsapp', public.crm_mask_phone(l.whatsapp)) end) r
  where _all or l.owner_id = _me or l.closing_manager_id = _me or l.created_by = _me
    or l.cp_id in (select c.id from public.crm_channel_partners c where c.sourcing_manager_id = _me)
    or l.id in (select s.lead_id from public.crm_call_sessions s where s.caller_id = _me and s.finished_at is null);
end;
$$;

create or replace function public.crm_visible_units()
returns setof public.crm_units language plpgsql stable security definer set search_path = public
as $$
declare
  _full boolean := public.crm_sees_phones(auth.uid());
begin
  if not public.is_crm_staff(auth.uid()) then return; end if;
  return query select r.* from public.crm_units u cross join lateral jsonb_populate_record(u, case when _full then '{}'::jsonb else jsonb_build_object('customer_phone', public.crm_mask_phone(u.customer_phone)) end) r;
end;
$$;

create or replace function public.crm_visible_booking_events()
returns setof public.crm_booking_events language plpgsql stable security definer set search_path = public
as $$
declare
  _full boolean := public.crm_sees_phones(auth.uid());
begin
  if not public.is_crm_staff(auth.uid()) then return; end if;
  return query select r.* from public.crm_booking_events e cross join lateral jsonb_populate_record(e, case when _full then '{}'::jsonb else jsonb_build_object('customer_phone', public.crm_mask_phone(e.customer_phone)) end) r;
end;
$$;

-- Gives the number of ONE client for the phone's dialer.
create or replace function public.crm_dial(_lead_id uuid)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  _me uuid := auth.uid();
  _open public.crm_call_sessions;
  _lead public.crm_leads;
  _name text;
begin
  if not public.crm_has_any_role(_me, array['admin','site_head','manager','closing_manager','sales','sourcing_manager','tele_caller','receptionist']) then
    raise exception 'Your login cannot call clients';
  end if;
  perform pg_advisory_xact_lock(hashtext('crm_dial:' || _me::text));
  select * into _open from public.crm_call_sessions where caller_id = _me and finished_at is null;
  if _open.id is not null and _open.lead_id <> _lead_id then
    select name into _name from public.crm_leads where id = _open.lead_id;
    raise exception 'First save how the call with % went', coalesce(_name, 'the last client');
  end if;
  select * into _lead from public.crm_leads where id = _lead_id;
  if _lead.id is null or (_open.id is null and not public.crm_can_see_lead(_lead)) then
    raise exception 'This client is not on your list any more';
  end if;
  if _open.id is null then
    insert into public.crm_call_sessions (caller_id, lead_id) values (_me, _lead_id);
  else
    update public.crm_call_sessions set dial_count = dial_count + 1, last_dialed_at = now() where id = _open.id;
  end if;
  return jsonb_build_object('phone', _lead.phone);
end;
$$;

-- Feedback for the open call. Without it the next number stays closed.
create or replace function public.crm_finish_call(_status text, _remark text, _follow_up timestamptz, _visit_at timestamptz, _reason text)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  _me uuid := auth.uid();
  _open public.crm_call_sessions;
  _lead public.crm_leads;
  _stage text;
  _next timestamptz := _follow_up;
  _code text;
  _note text := nullif(left(btrim(coalesce(_remark, '')), 1000), '');
begin
  if not public.is_crm_staff(_me) then raise exception 'Staff login required'; end if;
  select * into _open from public.crm_call_sessions where caller_id = _me and finished_at is null for update;
  if _open.id is null then raise exception 'Call the client first, then save the feedback'; end if;
  select * into _lead from public.crm_leads where id = _open.lead_id for update;
  if _status is null or _status not in ('hot','warm','cold','follow_up','visit','not_answered','busy','switched_off','lost','invalid') then
    raise exception 'Choose how the call went';
  end if;
  if _status = 'visit' then
    if _visit_at is null or _visit_at < now() then raise exception 'Choose the site visit date and time'; end if;
    if _next is null then
      _next := greatest(least(_visit_at - interval '1 day', _visit_at - interval '2 hours'), now() + interval '15 minutes');
    end if;
  elsif _status in ('lost','invalid') then
    _next := null;
    if _status = 'lost' and nullif(btrim(coalesce(_reason, '')), '') is null then raise exception 'Choose why the client was lost'; end if;
  end if;
  if _status not in ('lost','invalid') and (_next is null or _next < now() - interval '2 minutes' or _next > now() + interval '1 year') then
    raise exception 'Choose the follow-up date and time';
  end if;

  _stage := case
    when _lead.stage = 'sold' then 'sold'
    when _status in ('lost','invalid') then 'lost'
    when _status = 'visit' and _lead.stage in ('new','contacted','interested','lost') then 'visit_scheduled'
    when _status in ('hot','warm') and _lead.stage in ('new','contacted','lost') then 'interested'
    when _status in ('cold','follow_up') and _lead.stage in ('new','lost') then 'contacted'
    else _lead.stage end;
  if _status = 'visit' then
    insert into public.crm_site_visits (lead_id, scheduled_at, closing_manager_id, created_by)
    values (_lead.id, _visit_at, _lead.closing_manager_id, _me) returning visit_code into _code;
  end if;
  update public.crm_leads set
    last_contacted_at = now(), next_follow_up_at = _next, stage = _stage,
    temperature = case when _status in ('hot','warm','cold') then _status else temperature end,
    lost_reason = case when _status = 'lost' then left(btrim(_reason), 200) when _status = 'invalid' then 'Wrong number' when _stage = 'lost' then lost_reason end,
    owner_id = coalesce(owner_id, _me)
  where id = _lead.id;
  insert into public.crm_lead_activities (lead_id, kind, outcome, temperature, notes, next_follow_up_at)
  values (_lead.id, 'call',
    case _status when 'follow_up' then 'call_back' when 'not_answered' then 'not_reachable' when 'busy' then 'busy' when 'switched_off' then 'switched_off'
      when 'lost' then 'not_interested' when 'invalid' then 'wrong_number' else 'connected' end,
    case when _status in ('hot','warm','cold') then _status end, _note, _next);
  if _status = 'visit' then
    insert into public.crm_lead_activities (lead_id, kind, notes)
    values (_lead.id, 'visit', 'Site visit booked for ' || to_char(_visit_at at time zone 'Asia/Kolkata', 'DD Mon, HH12:MI am') || coalesce(' (code ' || _code || ')', ''));
  end if;
  if _stage <> _lead.stage then
    insert into public.crm_lead_activities (lead_id, kind, stage_to) values (_lead.id, 'stage', _stage);
  end if;
  update public.crm_call_sessions set finished_at = now(), status = _status where id = _open.id;
  return jsonb_build_object('name', _lead.name, 'visit_code', _code, 'next', _next);
end;
$$;

-- A Tele Caller with nothing left takes the oldest new number nobody handles
-- (partner uploads arrive this way). One at a time, never shared by two callers.
create or replace function public.crm_claim_next()
returns uuid language plpgsql security definer set search_path = public
as $$
declare
  _me uuid := auth.uid();
  _id uuid;
begin
  if public.crm_role_of(_me) is distinct from 'tele_caller' or not public.is_crm_staff(_me) then return null; end if;
  perform pg_advisory_xact_lock(hashtext('crm_dial:' || _me::text));
  select id into _id from public.crm_leads
  where owner_id = _me and last_contacted_at is null and stage = 'new' order by created_at limit 1;
  if _id is not null then return _id; end if;
  select l.id into _id from public.crm_leads l
  where l.owner_id is null and l.closing_manager_id is null and l.stage = 'new' and l.last_contacted_at is null and l.source <> 'walk_in'
    and (l.created_by is null or coalesce(public.crm_role_of(l.created_by), '') not in ('tele_caller','sourcing_manager'))
    and not exists (select 1 from public.crm_call_sessions s where s.lead_id = l.id and s.finished_at is null)
  order by l.created_at limit 1 for update skip locked;
  if _id is null then return null; end if;
  update public.crm_leads set owner_id = _me where id = _id;
  insert into public.crm_lead_activities (lead_id, kind, notes) values (_id, 'assign', 'Picked from the new numbers list');
  return _id;
end;
$$;

-- Alerts for a partner and the Sourcing Manager when their client turns hot or books.
create table if not exists public.crm_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lead_id uuid references public.crm_leads(id) on delete cascade,
  kind text not null check (kind in ('hot','booked')),
  title text not null check (char_length(title) <= 160),
  body text check (body is null or char_length(body) <= 300),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists crm_alerts_user_idx on public.crm_alerts (user_id, created_at desc);
revoke all on public.crm_alerts from anon, authenticated;
grant all on public.crm_alerts to service_role;
alter table public.crm_alerts enable row level security;

create or replace function public.crm_alert_partner_side()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  _cp public.crm_channel_partners;
  _kind text;
  _was_hot boolean := tg_op = 'UPDATE' and old.temperature is not distinct from 'hot';
  _was_sold boolean := tg_op = 'UPDATE' and old.stage = 'sold';
begin
  if new.cp_id is null or new.cp_tag_until is null or new.cp_tag_until <= now() then return null; end if;
  if new.stage = 'sold' and not _was_sold then _kind := 'booked';
  elsif new.temperature = 'hot' and not _was_hot and new.stage not in ('sold','lost') then _kind := 'hot';
  else return null; end if;
  if exists (select 1 from public.crm_alerts a where a.lead_id = new.id and a.kind = _kind and a.created_at > now() - interval '1 day') then return null; end if;
  select * into _cp from public.crm_channel_partners where id = new.cp_id;
  if _cp.user_id is not null and _cp.status = 'active' then
    insert into public.crm_alerts (user_id, lead_id, kind, title, body) values (_cp.user_id, new.id, _kind,
      case _kind when 'hot' then new.name || ' is a hot client' else new.name || ' has booked' end,
      case _kind when 'hot' then 'Our team marked your client as hot. A call from you now can bring them to site.' else 'Your client''s booking is recorded. See Bookings & brokerage.' end);
  end if;
  if _cp.sourcing_manager_id is not null and _cp.sourcing_manager_id is distinct from auth.uid() then
    insert into public.crm_alerts (user_id, lead_id, kind, title, body) values (_cp.sourcing_manager_id, new.id, _kind,
      case _kind when 'hot' then new.name || ' is a hot client' else new.name || ' has booked' end, 'From your partner ' || _cp.firm_name || '.');
  end if;
  return null;
end;
$$;
drop trigger if exists crm_leads_partner_alert on public.crm_leads;
create trigger crm_leads_partner_alert after insert or update of temperature, stage on public.crm_leads
for each row execute function public.crm_alert_partner_side();

create or replace function public.crm_my_alerts()
returns table (alert_id uuid, lead_id uuid, kind text, title text, body text, created_at timestamptz, read_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select a.id, a.lead_id, a.kind, a.title, a.body, a.created_at, a.read_at from public.crm_alerts a
  where a.user_id = auth.uid() and a.created_at > now() - interval '30 days'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.active)
  order by a.created_at desc limit 50
$$;
create or replace function public.crm_read_alerts()
returns void language sql security definer set search_path = public
as $$ update public.crm_alerts set read_at = now() where user_id = auth.uid() and read_at is null $$;

create or replace function public.crm_cp_dashboard(_cp_id uuid default null)
returns table (
  row_id uuid, kind text, phone text, name text, given_at timestamptz, tag_state text, tag_until timestamptz,
  stage text, temperature text, call_count int, last_outcome text, last_called_at timestamptz, next_follow_up_at timestamptz,
  visit_code text, visit_status text, visit_at timestamptz, booked_on date, booked_value numeric,
  cp_feedback text, cp_temperature text, cp_feedback_at timestamptz, cp_follow_up_at timestamptz,
  requirement text, budget text, location text, remark text
)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  _cp uuid := coalesce(_cp_id, public.crm_current_cp());
  -- A partner sees the numbers they gave. A Sourcing Manager sees them covered.
  _cover boolean := _cp_id is not null and not public.crm_sees_phones(auth.uid());
begin
  if _cp is null then raise exception 'Channel partner login required'; end if;
  if _cp_id is not null and not public.crm_can_manage_cp(_cp_id) then raise exception 'Not allowed'; end if;
  return query
  with mine as (
    select s.id as row_id, s.status as kind, s.phone as cp_phone, s.name as cp_name, s.created_at as given_at,
      l.id as lead_id, l.cp_id as lead_cp, l.cp_tag_until as lead_tag_until, l.stage as lead_stage, l.temperature as lead_temp,
      l.last_contacted_at as lead_last_call, l.next_follow_up_at as lead_next,
      s.cp_feedback as fb, s.cp_temperature as fb_temp, s.cp_feedback_at as fb_at, s.cp_follow_up_at as fb_next,
      s.requirement as gave_need, s.budget as gave_budget, s.location as gave_place, s.remark as gave_remark
    from public.crm_cp_submissions s left join public.crm_leads l on l.id = s.lead_id
    where s.cp_id = _cp
    union all
    select l.id, 'tagged', l.phone, l.name, l.created_at,
      l.id, l.cp_id, l.cp_tag_until, l.stage, l.temperature, l.last_contacted_at, l.next_follow_up_at,
      null, null, null, null, null, null, null, null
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
  select sh.row_id, sh.kind, case when _cover then public.crm_mask_phone(sh.cp_phone) else sh.cp_phone end, sh.cp_name, sh.given_at, sh.state,
    case when sh.state = 'active' then sh.lead_tag_until end,
    case when sh.state in ('active','permanent') then sh.lead_stage end,
    case when sh.state in ('active','permanent') then sh.lead_temp end,
    case when sh.state in ('active','permanent') then (select count(*)::int from public.crm_lead_activities a where a.lead_id = sh.lead_id and a.kind = 'call') end,
    case when sh.state in ('active','permanent') then (select a.outcome from public.crm_lead_activities a where a.lead_id = sh.lead_id and a.kind = 'call' order by a.created_at desc limit 1) end,
    case when sh.state in ('active','permanent') then sh.lead_last_call end,
    case when sh.state in ('active','permanent') then sh.lead_next end,
    v.visit_code, v.status, coalesce(v.checked_in_at, v.scheduled_at),
    b.booked_on, b.agreement_value,
    sh.fb, sh.fb_temp, sh.fb_at, sh.fb_next,
    sh.gave_need, sh.gave_budget, sh.gave_place, sh.gave_remark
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

create or replace function public.crm_cp_upload_log(_cp_id uuid default null)
returns table (upload_id uuid, source text, found int, added int, duplicates int, already_yours int, wrong int, repeated int, issues jsonb, uploaded_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  _cp uuid := coalesce(_cp_id, public.crm_current_cp());
  _cover boolean := _cp_id is not null and not public.crm_sees_phones(auth.uid());
begin
  if _cp is null then raise exception 'Channel partner login required'; end if;
  if _cp_id is not null and not public.crm_can_manage_cp(_cp_id) then raise exception 'Not allowed'; end if;
  return query select u.id, u.source, u.found, u.added, u.duplicates, u.already_yours, u.wrong, u.repeated,
    case when _cover then (select coalesce(jsonb_agg(case when jsonb_typeof(i) = 'object' then i || jsonb_build_object('phone', public.crm_mask_phone(i->>'phone')) else i end), '[]'::jsonb) from jsonb_array_elements(u.issues) i) else u.issues end,
    u.created_at
  from public.crm_cp_uploads u where u.cp_id = _cp order by u.created_at desc limit 50;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['crm_sees_phones(uuid)', 'crm_can_see_lead(public.crm_leads)', 'crm_visible_leads()', 'crm_visible_units()', 'crm_visible_booking_events()',
    'crm_dial(uuid)', 'crm_finish_call(text, text, timestamptz, timestamptz, text)', 'crm_claim_next()', 'crm_my_alerts()', 'crm_read_alerts()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;
