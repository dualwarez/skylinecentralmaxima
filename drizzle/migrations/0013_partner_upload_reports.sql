-- What a partner wrote about each client (need, budget, area, remark) is kept
-- with their number and shown back to them, and every upload keeps a report of
-- what was added and what was wrong.

alter table public.crm_cp_submissions
  add column if not exists requirement text check (requirement is null or char_length(requirement) <= 80),
  add column if not exists budget text check (budget is null or char_length(budget) <= 60),
  add column if not exists location text check (location is null or char_length(location) <= 80),
  add column if not exists remark text check (remark is null or char_length(remark) <= 300);

-- Numbers given before this change, only where our team has not edited the client.
update public.crm_cp_submissions s
set requirement = nullif(array_to_string(l.requirement, ', '), ''), budget = left(l.budget, 60), location = left(l.location, 80),
    remark = left(l.notes, 300)
from public.crm_leads l
where l.id = s.lead_id and s.status = 'added' and l.cp_id = s.cp_id
  and s.requirement is null and s.budget is null and s.location is null and s.remark is null
  and l.updated_at < l.created_at + interval '1 minute';

create table if not exists public.crm_cp_uploads (
  id uuid primary key default gen_random_uuid(),
  cp_id uuid not null references public.crm_channel_partners(id) on delete cascade,
  source text not null check (char_length(source) between 1 and 160),
  found int not null check (found between 0 and 100000),
  added int not null check (added >= 0),
  duplicates int not null check (duplicates >= 0),
  already_yours int not null check (already_yours >= 0),
  wrong int not null check (wrong >= 0),
  repeated int not null check (repeated >= 0),
  issues jsonb not null default '[]'::jsonb check (jsonb_typeof(issues) = 'array' and pg_column_size(issues) <= 200000),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists crm_cp_uploads_cp_idx on public.crm_cp_uploads (cp_id, created_at desc);
revoke all on public.crm_cp_uploads from anon, authenticated;
grant all on public.crm_cp_uploads to service_role;
alter table public.crm_cp_uploads enable row level security;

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
  _need text;
  _budget text;
  _place text;
  _remark text;
begin
  if _cp is null then raise exception 'Channel partner login required'; end if;
  if jsonb_array_length(_rows) > 2000 then raise exception 'Please upload at most 2000 numbers at a time'; end if;
  select firm_name into _firm from public.crm_channel_partners where id = _cp;
  for _row in select * from jsonb_array_elements(_rows) loop
    _phone := right(regexp_replace(coalesce(_row->>'phone', ''), '\D', '', 'g'), 10);
    _name := nullif(left(btrim(coalesce(_row->>'name', '')), 100), '');
    _need := nullif(left(btrim(coalesce(_row->>'requirement', '')), 80), '');
    _budget := nullif(left(btrim(coalesce(_row->>'budget', '')), 60), '');
    _place := nullif(left(btrim(coalesce(_row->>'location', '')), 80), '');
    _remark := nullif(left(btrim(coalesce(_row->>'notes', '')), 300), '');
    phone := _phone; name := _name;
    if _phone !~ '^[6-9][0-9]{9}$' then
      result := 'invalid'; return next; continue;
    end if;
    if exists (select 1 from public.crm_cp_submissions s where s.cp_id = _cp and s.phone = _phone) then
      result := 'already_yours'; return next; continue;
    end if;
    select l.id into _lead from public.crm_leads l where l.phone = _phone or l.alt_phone = _phone limit 1;
    if _lead is not null then
      insert into public.crm_cp_submissions (cp_id, phone, name, status, lead_id, requirement, budget, location, remark, created_by) values (_cp, _phone, _name, 'duplicate', _lead, _need, _budget, _place, _remark, auth.uid());
      result := 'duplicate'; return next; continue;
    end if;
    _req := array(select r from unnest(array['1 RK','1 BHK','2 BHK']) r where replace(lower(coalesce(_row->>'requirement', '')), ' ', '') like '%' || replace(lower(r), ' ', '') || '%');
    insert into public.crm_leads (name, phone, source, source_detail, requirement, budget, location, notes, stage, cp_id, cp_tag_until, created_by)
    values (coalesce(_name, 'Client'), _phone, 'channel_partner', _firm, _req,
      _budget, _place, nullif(concat_ws(' · ', _need, _remark), ''),
      'new', _cp, now() + interval '45 days', auth.uid())
    returning id into _lead;
    insert into public.crm_cp_submissions (cp_id, phone, name, status, lead_id, requirement, budget, location, remark, created_by) values (_cp, _phone, _name, 'added', _lead, _need, _budget, _place, _remark, auth.uid());
    insert into public.crm_lead_activities (lead_id, kind, notes) values (_lead, 'created', 'Given by channel partner ' || _firm);
    _lead := null;
    result := 'added'; return next;
  end loop;
end;
$$;

drop function if exists public.crm_cp_dashboard(uuid);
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

create or replace function public.crm_cp_log_upload(_report jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _cp uuid := public.crm_current_cp();
begin
  if _cp is null then raise exception 'Channel partner login required'; end if;
  insert into public.crm_cp_uploads (cp_id, source, found, added, duplicates, already_yours, wrong, repeated, issues, created_by)
  values (_cp, left(coalesce(nullif(btrim(_report->>'source'), ''), 'List'), 160),
    coalesce((_report->>'found')::int, 0), coalesce((_report->>'added')::int, 0), coalesce((_report->>'duplicates')::int, 0),
    coalesce((_report->>'already_yours')::int, 0), coalesce((_report->>'wrong')::int, 0), coalesce((_report->>'repeated')::int, 0),
    coalesce(_report->'issues', '[]'::jsonb), auth.uid());
end;
$$;

-- The partner's own reports, or a partner's reports for staff who manage them.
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
begin
  if _cp is null then raise exception 'Channel partner login required'; end if;
  if _cp_id is not null and not public.crm_can_manage_cp(_cp_id) then raise exception 'Not allowed'; end if;
  return query select u.id, u.source, u.found, u.added, u.duplicates, u.already_yours, u.wrong, u.repeated, u.issues, u.created_at
  from public.crm_cp_uploads u where u.cp_id = _cp order by u.created_at desc limit 50;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['crm_cp_submit(jsonb)', 'crm_cp_dashboard(uuid)', 'crm_cp_log_upload(jsonb)', 'crm_cp_upload_log(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;
