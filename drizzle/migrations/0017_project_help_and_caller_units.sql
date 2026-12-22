-- Tele Callers do not see units, prices per flat or booking history.
create or replace function public.crm_sees_units(_user_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select public.is_crm_staff(_user_id) and public.crm_role_of(_user_id) is distinct from 'tele_caller'
$$;
revoke execute on function public.crm_sees_units(uuid) from public, anon;
grant execute on function public.crm_sees_units(uuid) to authenticated, service_role;

-- Restrictive: narrows the existing "CRM staff can view" policies, whatever else allows a read.
drop policy if exists "Tele Callers do not see units" on public.crm_units;
create policy "Tele Callers do not see units" on public.crm_units as restrictive for select to authenticated
using ((select public.crm_sees_units((select auth.uid()))));
drop policy if exists "Tele Callers do not see booking history" on public.crm_booking_events;
create policy "Tele Callers do not see booking history" on public.crm_booking_events as restrictive for select to authenticated
using ((select public.crm_sees_units((select auth.uid()))));

create or replace function public.crm_visible_units()
returns setof public.crm_units language plpgsql stable security definer set search_path = public
as $$
declare
  _full boolean := public.crm_sees_phones(auth.uid());
begin
  if not coalesce(public.crm_sees_units(auth.uid()), false) then return; end if;
  return query select r.* from public.crm_units u cross join lateral jsonb_populate_record(u, case when _full then '{}'::jsonb else jsonb_build_object('customer_phone', public.crm_mask_phone(u.customer_phone)) end) r;
end;
$$;

create or replace function public.crm_visible_booking_events()
returns setof public.crm_booking_events language plpgsql stable security definer set search_path = public
as $$
declare
  _full boolean := public.crm_sees_phones(auth.uid());
begin
  if not coalesce(public.crm_sees_units(auth.uid()), false) then return; end if;
  return query select r.* from public.crm_booking_events e cross join lateral jsonb_populate_record(e, case when _full then '{}'::jsonb else jsonb_build_object('customer_phone', public.crm_mask_phone(e.customer_phone)) end) r;
end;
$$;

-- The office's own answers for Project help. `key` replaces a built-in answer (src/crm/faq.ts).
create table if not exists public.crm_faqs (
  id uuid primary key default gen_random_uuid(),
  key text unique check (key is null or char_length(key) <= 40),
  topic text not null check (char_length(topic) between 1 and 40),
  question text not null check (char_length(question) between 1 and 200),
  answer text not null check (char_length(answer) between 1 and 2000),
  keywords text not null default '' check (char_length(keywords) <= 300),
  created_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references public.profiles(id) on delete set null
);
revoke all on public.crm_faqs from anon, authenticated;
grant select, insert, update, delete on public.crm_faqs to authenticated;
grant all on public.crm_faqs to service_role;
alter table public.crm_faqs enable row level security;
drop policy if exists "Staff read project help" on public.crm_faqs;
create policy "Staff read project help" on public.crm_faqs for select to authenticated using ((select public.is_crm_staff((select auth.uid()))));
drop policy if exists "Heads write project help" on public.crm_faqs;
create policy "Heads write project help" on public.crm_faqs for all to authenticated
using ((select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager'])))
with check ((select public.crm_has_any_role((select auth.uid()), array['admin','site_head','manager'])));
