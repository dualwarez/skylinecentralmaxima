-- Only signed-in users who hold a CRM role (admin, manager, sales, viewer) can
-- read CRM data. A login with no role (for example a self sign-up) sees nothing.

create or replace function public.is_crm_staff(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id)
$$;
revoke execute on function public.is_crm_staff(uuid) from public, anon;
grant execute on function public.is_crm_staff(uuid) to authenticated, service_role;

drop policy if exists "Signed-in staff can view units" on public.crm_units;
create policy "CRM staff can view units"
on public.crm_units for select to authenticated
using ((select public.is_crm_staff((select auth.uid()))));

drop policy if exists "Signed-in staff can view booking history" on public.crm_booking_events;
create policy "CRM staff can view booking history"
on public.crm_booking_events for select to authenticated
using ((select public.is_crm_staff((select auth.uid()))));

drop policy if exists "Signed-in team can view projection scenarios" on public.projection_scenarios;
create policy "CRM staff can view projection scenarios"
on public.projection_scenarios for select to authenticated
using ((select public.is_crm_staff((select auth.uid()))));

drop policy if exists "Signed-in team can save projection scenarios" on public.projection_scenarios;
create policy "CRM staff can save projection scenarios"
on public.projection_scenarios for insert to authenticated
with check (auth.uid() = created_by and (select public.is_crm_staff((select auth.uid()))));

drop policy if exists "Creators can delete their projection scenarios" on public.projection_scenarios;
create policy "CRM staff can delete their projection scenarios"
on public.projection_scenarios for delete to authenticated
using (auth.uid() = created_by and (select public.is_crm_staff((select auth.uid()))));
