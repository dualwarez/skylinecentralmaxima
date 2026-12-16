-- Booking history: one row every time a unit is booked or made available again.
-- Rows are written only by the trigger below, so staff cannot edit or delete history.
-- Safe to run more than once.

create table if not exists public.crm_booking_events (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.crm_units(id) on delete cascade,
  tower text not null,
  unit_number text not null,
  action text not null check (action in ('booked', 'released')),
  customer_name text,
  customer_phone text,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_username text,
  created_at timestamptz not null default now()
);
grant select on public.crm_booking_events to authenticated;
grant all on public.crm_booking_events to service_role;
alter table public.crm_booking_events enable row level security;

drop policy if exists "Signed-in staff can view booking history" on public.crm_booking_events;
create policy "Signed-in staff can view booking history"
on public.crm_booking_events for select to authenticated using (true);

create index if not exists crm_booking_events_unit_idx on public.crm_booking_events (unit_id, created_at desc);
create index if not exists crm_booking_events_created_idx on public.crm_booking_events (created_at desc);

create or replace function public.log_crm_booking_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _actor uuid := auth.uid();
begin
  if new.status is distinct from old.status then
    insert into public.crm_booking_events (unit_id, tower, unit_number, action, customer_name, customer_phone, actor_id, actor_username)
    values (
      new.id,
      new.tower,
      new.unit_number,
      case when new.status = 'booked' then 'booked' else 'released' end,
      case when new.status = 'booked' then new.customer_name else old.customer_name end,
      case when new.status = 'booked' then new.customer_phone else old.customer_phone end,
      _actor,
      (select username from public.profiles where id = _actor)
    );
  end if;
  return new;
end;
$$;
revoke execute on function public.log_crm_booking_event() from public, anon, authenticated;

drop trigger if exists crm_units_log_booking_event on public.crm_units;
create trigger crm_units_log_booking_event
after update of status on public.crm_units
for each row execute function public.log_crm_booking_event();
