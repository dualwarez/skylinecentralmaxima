-- Unit details (type, RERA carpet area, layout) and a "blocked" status.
-- status values: available, blocked (reserved for a client), booked (sold).
-- Only an admin can change a sold unit back or edit unit details.
-- Safe to run more than once.

alter table public.crm_units drop constraint if exists crm_units_status_check;
alter table public.crm_units add constraint crm_units_status_check check (status in ('available', 'blocked', 'booked'));

alter table public.crm_units add column if not exists unit_type text;
alter table public.crm_units add column if not exists carpet_area_sqft numeric(7, 2);
alter table public.crm_units add column if not exists layout text;
alter table public.crm_units add column if not exists blocked_by uuid references public.profiles(id) on delete set null;
alter table public.crm_units add column if not exists blocked_at timestamptz;
alter table public.crm_units add column if not exists block_until date;

alter table public.crm_units drop constraint if exists crm_units_unit_type_check;
alter table public.crm_units add constraint crm_units_unit_type_check check (unit_type is null or unit_type in ('1 RK', '1 BHK', '2 BHK'));
alter table public.crm_units drop constraint if exists crm_units_carpet_area_check;
alter table public.crm_units add constraint crm_units_carpet_area_check check (carpet_area_sqft is null or carpet_area_sqft > 0);

create index if not exists crm_units_unit_type_idx on public.crm_units (unit_type);

create or replace function public.enforce_crm_unit_rules()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  _actor uuid := auth.uid();
  _is_admin boolean := _actor is not null and public.has_role(_actor, 'admin');
begin
  -- Requests without a signed-in user (service role, SQL editor) are trusted.
  if _actor is null then
    return new;
  end if;
  if old.status = 'booked' and new.status <> 'booked' and not _is_admin then
    raise exception 'Only an admin can undo a sale';
  end if;
  if not _is_admin and (
    new.unit_type is distinct from old.unit_type or
    new.carpet_area_sqft is distinct from old.carpet_area_sqft or
    new.layout is distinct from old.layout or
    new.tower is distinct from old.tower or
    new.floor is distinct from old.floor or
    new.unit_number is distinct from old.unit_number
  ) then
    raise exception 'Only an admin can change unit details';
  end if;
  return new;
end;
$$;

drop trigger if exists crm_units_enforce_rules on public.crm_units;
create trigger crm_units_enforce_rules
before update on public.crm_units
for each row execute function public.enforce_crm_unit_rules();

alter table public.crm_booking_events drop constraint if exists crm_booking_events_action_check;
alter table public.crm_booking_events add constraint crm_booking_events_action_check check (action in ('booked', 'released', 'blocked', 'unblocked'));

create or replace function public.log_crm_booking_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _actor uuid := auth.uid();
  _action text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  _action := case
    when new.status = 'booked' then 'booked'
    when new.status = 'blocked' then 'blocked'
    when old.status = 'booked' then 'released'
    else 'unblocked'
  end;
  insert into public.crm_booking_events (unit_id, tower, unit_number, action, customer_name, customer_phone, actor_id, actor_username)
  values (
    new.id,
    new.tower,
    new.unit_number,
    _action,
    case when new.status = 'available' then old.customer_name else new.customer_name end,
    case when new.status = 'available' then old.customer_phone else new.customer_phone end,
    _actor,
    (select username from public.profiles where id = _actor)
  );
  return new;
end;
$$;
revoke execute on function public.log_crm_booking_event() from public, anon, authenticated;
