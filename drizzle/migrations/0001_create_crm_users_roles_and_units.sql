create type public.app_role as enum ('admin', 'manager', 'sales', 'viewer');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  created_at timestamptz not null default now(),
  constraint username_format check (username = lower(username) and username ~ '^[a-z0-9][a-z0-9._-]{2,31}$')
);
grant select on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  )
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users can read own profile and admins can read all"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create policy "Users can read own roles and admins can read all"
on public.user_roles for select to authenticated
using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can assign roles"
on public.user_roles for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can change roles"
on public.user_roles for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin')))
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can remove roles"
on public.user_roles for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create index user_roles_user_id_idx on public.user_roles (user_id);

create table public.crm_units (
  id uuid primary key default gen_random_uuid(),
  tower text not null,
  floor integer not null,
  unit_number text not null,
  status text not null default 'available' check (status in ('available', 'booked')),
  customer_name text,
  customer_phone text,
  booked_by uuid references public.profiles(id) on delete set null,
  booked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tower, unit_number)
);
grant select, insert, update, delete on public.crm_units to authenticated;
grant all on public.crm_units to service_role;
alter table public.crm_units enable row level security;

create policy "Signed-in staff can view units"
on public.crm_units for select to authenticated using (true);
create policy "Booking staff can update units"
on public.crm_units for update to authenticated
using (
  (select public.has_role((select auth.uid()), 'admin')) or
  (select public.has_role((select auth.uid()), 'manager')) or
  (select public.has_role((select auth.uid()), 'sales'))
)
with check (
  (select public.has_role((select auth.uid()), 'admin')) or
  (select public.has_role((select auth.uid()), 'manager')) or
  (select public.has_role((select auth.uid()), 'sales'))
);
create policy "Admins can add units"
on public.crm_units for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can delete units"
on public.crm_units for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create index crm_units_tower_floor_idx on public.crm_units (tower, floor, unit_number);
create index crm_units_status_idx on public.crm_units (status);
create index crm_units_booked_by_idx on public.crm_units (booked_by);

insert into public.crm_units (tower, floor, unit_number)
select 'Tower 1', f, (f * 100 + u)::text
from generate_series(1, 17) as f
cross join generate_series(1, 10) as u
where not ((f = 8 or f = 13) and u = 9);

insert into public.crm_units (tower, floor, unit_number)
select 'Tower 2', f, (f * 100 + u)::text
from generate_series(1, 17) as f
cross join lateral (
  select generate_series(1, case when f = 1 then 4 when f = 2 then 5 else 10 end) as u
) as units;
