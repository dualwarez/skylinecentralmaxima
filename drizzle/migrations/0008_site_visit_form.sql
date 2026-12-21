-- Site Visit & Client Profiling Form: client profile fields on leads, and
-- visit codes (CP / CL / CT / ST / DR + 4 digits) on site visits.

-- Two more ways a client can come in: through the sourcing or closing team.
alter table public.crm_leads drop constraint if exists crm_leads_source_check;
alter table public.crm_leads add constraint crm_leads_source_check
  check (source in ('walk_in','tele_calling','channel_partner','digital','referral','hoarding','sourcing','closing','other'));

-- Client profile --------------------------------------------------------------
alter table public.crm_leads
  add column if not exists salutation text check (salutation is null or salutation in ('mr','ms','mrs','dr')),
  add column if not exists whatsapp text check (whatsapp is null or whatsapp ~ '^[0-9]{10}$'),
  add column if not exists occupation text check (occupation is null or occupation in ('salaried','business','professional','nri','retired')),
  add column if not exists company text check (company is null or char_length(company) <= 120),
  add column if not exists designation text check (designation is null or char_length(designation) <= 120),
  add column if not exists parking text check (parking is null or parking in ('none','stack','podium')),
  add column if not exists purpose text check (purpose is null or purpose in ('self_use','investment','upgrade')),
  add column if not exists funding text check (funding is null or funding in ('home_loan','self','both')),
  add column if not exists budget_range text check (budget_range is null or budget_range in ('40_50','50_65','65_75','75_100','100_plus')),
  add column if not exists timeline text check (timeline is null or timeline in ('immediate','1_3','3_6','exploring')),
  add column if not exists heard_from text[] not null default '{}',
  add column if not exists heard_other text check (heard_other is null or char_length(heard_other) <= 120),
  add column if not exists cp_firm text check (cp_firm is null or char_length(cp_firm) <= 120),
  add column if not exists cp_executive text check (cp_executive is null or char_length(cp_executive) <= 80),
  add column if not exists cp_mobile text check (cp_mobile is null or cp_mobile ~ '^[0-9]{10}$'),
  add column if not exists cp_rera text check (cp_rera is null or char_length(cp_rera) <= 40),
  add column if not exists sourcing_manager_id uuid references public.profiles(id) on delete set null,
  add column if not exists consent_at timestamptz;

-- Site visit details ------------------------------------------------------------
alter table public.crm_site_visits
  add column if not exists visit_code text unique check (visit_code is null or visit_code ~ '^(CP|CL|CT|ST|DR)[0-9]{4}$'),
  add column if not exists visited_through text check (visited_through is null or visited_through in ('DR','CP','CL','ST','CT')),
  add column if not exists visit_type text check (visit_type is null or visit_type in ('first','revisit','family','booking')),
  add column if not exists consent_at timestamptz,
  add column if not exists profile_done_at timestamptz,
  add column if not exists checked_out_at timestamptz;

-- Every visit gets a code when it is booked. The prefix says who brought the
-- client: CP channel partner, CL tele caller, ST sourcing, CT closing, DR direct.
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
  if new.visit_code is not null then
    return new;
  end if;
  _prefix := new.visited_through;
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
drop trigger if exists crm_site_visits_code on public.crm_site_visits;
create trigger crm_site_visits_code before insert on public.crm_site_visits
for each row execute function public.crm_assign_visit_code();

-- A visit code never changes once given.
create or replace function public.crm_touch_visit()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  new.created_by := old.created_by;
  new.visit_code := coalesce(old.visit_code, new.visit_code);
  return new;
end;
$$;
