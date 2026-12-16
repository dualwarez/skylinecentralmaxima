-- RERA carpet, total area and room sizes per unit, plus the flat data from the
-- developer's floor plan (M/s. Om Rajlaxmi Infra, 29-11-2025).
-- carpet_area_sqft holds the usable carpet area from the same table.

alter table public.crm_units add column if not exists rera_carpet_sqft numeric(7, 2);
alter table public.crm_units add column if not exists total_area_sqft numeric(7, 2);
alter table public.crm_units add column if not exists rooms jsonb;

alter table public.crm_units drop constraint if exists crm_units_rera_carpet_check;
alter table public.crm_units add constraint crm_units_rera_carpet_check check (rera_carpet_sqft is null or rera_carpet_sqft > 0);
alter table public.crm_units drop constraint if exists crm_units_total_area_check;
alter table public.crm_units add constraint crm_units_total_area_check check (total_area_sqft is null or total_area_sqft > 0);
alter table public.crm_units drop constraint if exists crm_units_rooms_check;
alter table public.crm_units add constraint crm_units_rooms_check check (rooms is null or jsonb_typeof(rooms) = 'array');

create or replace function public.enforce_crm_unit_rules()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  _actor uuid := auth.uid();
  _is_admin boolean := _actor is not null and public.has_role(_actor, 'admin');
begin
  if _actor is null then
    return new;
  end if;
  if old.status = 'booked' and new.status <> 'booked' and not _is_admin then
    raise exception 'Only an admin can undo a sale';
  end if;
  if not _is_admin and (
    new.unit_type is distinct from old.unit_type or
    new.carpet_area_sqft is distinct from old.carpet_area_sqft or
    new.rera_carpet_sqft is distinct from old.rera_carpet_sqft or
    new.total_area_sqft is distinct from old.total_area_sqft or
    new.rooms is distinct from old.rooms or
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

update public.crm_units as u
set unit_type = p.unit_type,
    carpet_area_sqft = p.usable,
    rera_carpet_sqft = p.rera,
    total_area_sqft = p.total,
    rooms = p.rooms::jsonb
from (values
  ('Tower 1', 1, 17, 5, '1 RK', 207.00, 212.00, 244.00, '[{"name": "Living room", "size": "8''0\" x 13''9\""}, {"name": "Kitchen", "size": "7''0\" x 9''5\""}, {"name": "Toilet", "size": "7''0\" x 4''0\""}]'),
  ('Tower 1', 1, 17, 1, '1 BHK', 344.00, 352.00, 408.00, '[{"name": "Living room", "size": "13''9\" x 8''0\""}, {"name": "Bedroom", "size": "9''5\" x 11''10\""}, {"name": "Kitchen", "size": "9''5\" x 6''2\""}, {"name": "Toilet", "size": "6''0\" x 5''0\""}, {"name": "Toilet 2", "size": "4''0\" x 7''7\""}]'),
  ('Tower 1', 1, 17, 2, '1 BHK', 335.00, 343.00, 407.00, '[{"name": "Living room", "size": "8''0\" x 13''9\""}, {"name": "Bedroom", "size": "11''10\" x 9''5\""}, {"name": "Kitchen", "size": "6''2\" x 9''5\""}, {"name": "Toilet", "size": "7''7\" x 4''0\""}, {"name": "Toilet 2", "size": "3''0\" x 6''10\""}]'),
  ('Tower 1', 1, 17, 3, '1 BHK', 312.00, 320.00, 376.00, '[{"name": "Living room", "size": "8''0\" x 13''9\""}, {"name": "Bedroom", "size": "8''6\" x 9''5\""}, {"name": "Kitchen", "size": "6''2\" x 9''5\""}, {"name": "Toilet", "size": "7''7\" x 4''0\""}, {"name": "Toilet 2", "size": "3''0\" x 6''2\""}]'),
  ('Tower 1', 1, 17, 4, '1 BHK', 312.00, 320.00, 376.00, '[{"name": "Living room", "size": "8''0\" x 13''9\""}, {"name": "Bedroom", "size": "8''6\" x 9''5\""}, {"name": "Kitchen", "size": "6''2\" x 9''5\""}, {"name": "Toilet", "size": "7''7\" x 4''0\""}, {"name": "Toilet 2", "size": "3''0\" x 6''2\""}]'),
  ('Tower 1', 1, 17, 6, '1 BHK', 330.00, 341.00, 388.00, '[{"name": "Living room", "size": "13''9\" x 8''0\""}, {"name": "Bedroom", "size": "9''5\" x 8''6\""}, {"name": "Kitchen", "size": "9''5\" x 7''0\""}, {"name": "Toilet", "size": "4''0\" x 8''0\""}, {"name": "Toilet 2", "size": "3''0\" x 8''4\""}]'),
  ('Tower 1', 1, 17, 7, '1 BHK', 340.00, 350.00, 404.00, '[{"name": "Living room", "size": "13''9\" x 8''0\""}, {"name": "Bedroom", "size": "9''5\" x 8''6\""}, {"name": "Kitchen", "size": "9''5\" x 6''2\""}, {"name": "Toilet", "size": "4''0\" x 7''7\""}, {"name": "Toilet 2", "size": "6''2\" x 3''0\""}, {"name": "Toilet 3", "size": "4''0\" x 7''0\""}]'),
  ('Tower 1', 1, 17, 8, '1 BHK', 340.00, 350.00, 404.00, '[{"name": "Living room", "size": "13''9\" x 8''0\""}, {"name": "Bedroom", "size": "9''5\" x 8''6\""}, {"name": "Kitchen", "size": "9''5\" x 6''2\""}, {"name": "Toilet", "size": "4''0\" x 7''7\""}, {"name": "Toilet 2", "size": "6''2\" x 3''0\""}, {"name": "Toilet 3", "size": "4''0\" x 7''0\""}]'),
  ('Tower 1', 1, 17, 9, '1 BHK', 312.00, 320.00, 376.00, '[{"name": "Living room", "size": "8''0\" x 13''9\""}, {"name": "Bedroom", "size": "8''6\" x 9''5\""}, {"name": "Kitchen", "size": "6''2\" x 9''5\""}, {"name": "Toilet", "size": "7''7\" x 4''0\""}, {"name": "Toilet 2", "size": "3''0\" x 6''2\""}]'),
  ('Tower 1', 1, 17, 10, '1 BHK', 312.00, 320.00, 376.00, '[{"name": "Living room", "size": "8''0\" x 13''9\""}, {"name": "Bedroom", "size": "8''6\" x 9''5\""}, {"name": "Kitchen", "size": "6''2\" x 9''5\""}, {"name": "Toilet", "size": "7''7\" x 4''0\""}, {"name": "Bath", "size": "3''0\" x 6''2\""}]'),
  ('Tower 2', 1, 1, 1, '1 BHK', 354.00, 371.15, 414.00, '[{"name": "Living room", "size": "9''0\" x 14''0\""}, {"name": "Bedroom", "size": "8''6\" x 10''0\""}, {"name": "Kitchen", "size": "7''0\" x 10''0\""}, {"name": "Toilet", "size": "7''0\" x 4''0\""}, {"name": "Toilet 2", "size": "4''0\" x 7''0\""}]'),
  ('Tower 2', 1, 1, 2, '2 BHK', 489.00, 508.80, 575.00, '[{"name": "Living room", "size": "9''0\" x 14''0\""}, {"name": "Bedroom 1", "size": "10''8\" x 9''6\""}, {"name": "Bedroom 2", "size": "8''6\" x 10''0\""}, {"name": "Kitchen", "size": "7''0\" x 10''0\""}, {"name": "Toilet", "size": "7''0\" x 4''0\""}, {"name": "Toilet 2", "size": "4''0\" x 7''0\""}]'),
  ('Tower 2', 1, 1, 3, '1 BHK', 360.00, 378.00, 420.00, '[{"name": "Living room", "size": "14''0\" x 9''0\""}, {"name": "Bedroom", "size": "10''6\" x 8''6\""}, {"name": "Kitchen", "size": "10''6\" x 7''0\""}, {"name": "Toilet", "size": "4''0\" x 7''0\""}, {"name": "Toilet 2", "size": "7''0\" x 4''0\""}]'),
  ('Tower 2', 1, 1, 4, '2 BHK', 555.00, 580.70, 646.00, '[{"name": "Living room", "size": "14''0\" x 9''0\""}, {"name": "Bedroom 1", "size": "14''0\" x 12''6\""}, {"name": "Bedroom 2", "size": "10''6\" x 8''6\""}, {"name": "Kitchen", "size": "10''6\" x 7''0\""}, {"name": "Toilet", "size": "4''0\" x 7''0\""}, {"name": "Toilet 2", "size": "7''0\" x 4''0\""}]'),
  ('Tower 2', 2, 2, 1, '1 BHK', 367.00, 384.50, null, '[{"name": "Living room", "size": "9''0\" x 14''0\""}, {"name": "Bedroom", "size": "9''0\" x 10''6\""}, {"name": "Kitchen", "size": "7''0\" x 10''6\""}, {"name": "Toilet", "size": "4''0\" x 7''0\""}, {"name": "Toilet 2", "size": "7''0\" x 4''0\""}]'),
  ('Tower 2', 2, 2, 2, '1 BHK', 354.00, 371.15, 414.00, '[{"name": "Living room", "size": "9''0\" x 14''0\""}, {"name": "Bedroom", "size": "8''6\" x 10''0\""}, {"name": "Kitchen", "size": "7''0\" x 10''0\""}, {"name": "Toilet", "size": "7''0\" x 4''0\""}, {"name": "Toilet 2", "size": "4''0\" x 7''0\""}]'),
  ('Tower 2', 2, 2, 3, '2 BHK', 489.00, 508.80, 575.00, '[{"name": "Living room", "size": "9''0\" x 14''0\""}, {"name": "Bedroom 1", "size": "10''8\" x 9''6\""}, {"name": "Bedroom 2", "size": "8''6\" x 10''0\""}, {"name": "Kitchen", "size": "7''0\" x 10''0\""}, {"name": "Toilet", "size": "7''0\" x 4''0\""}, {"name": "Toilet 2", "size": "4''0\" x 7''0\""}]'),
  ('Tower 2', 2, 2, 4, '1 BHK', 360.00, 378.00, 420.00, '[{"name": "Living room", "size": "14''0\" x 9''0\""}, {"name": "Bedroom", "size": "10''6\" x 8''6\""}, {"name": "Kitchen", "size": "10''6\" x 7''0\""}, {"name": "Toilet", "size": "4''0\" x 7''0\""}, {"name": "Toilet 2", "size": "7''0\" x 4''0\""}]'),
  ('Tower 2', 2, 2, 5, '2 BHK', 555.00, 580.70, 646.00, '[{"name": "Living room", "size": "14''0\" x 9''0\""}, {"name": "Bedroom 1", "size": "14''0\" x 12''6\""}, {"name": "Bedroom 2", "size": "10''6\" x 8''6\""}, {"name": "Kitchen", "size": "10''6\" x 7''0\""}, {"name": "Toilet", "size": "4''0\" x 7''0\""}, {"name": "Toilet 2", "size": "7''0\" x 4''0\""}]'),
  ('Tower 2', 3, 17, 1, '1 BHK', 367.00, 384.50, 428.00, '[{"name": "Living room", "size": "9''0\" x 14''0\""}, {"name": "Bedroom", "size": "9''0\" x 10''6\""}, {"name": "Kitchen", "size": "7''0\" x 10''6\""}, {"name": "Toilet", "size": "4''0\" x 7''0\""}, {"name": "Toilet 2", "size": "7''0\" x 4''0\""}]'),
  ('Tower 2', 3, 17, 2, '1 BHK', 367.00, 384.50, 428.00, '[{"name": "Living room", "size": "9''0\" x 14''0\""}, {"name": "Bedroom", "size": "9''0\" x 10''6\""}, {"name": "Kitchen", "size": "7''0\" x 10''6\""}, {"name": "Toilet", "size": "7''0\" x 4''0\""}, {"name": "Toilet 2", "size": "4''0\" x 7''0\""}]'),
  ('Tower 2', 3, 17, 3, '1 BHK', 360.00, 378.00, 420.00, '[{"name": "Living room", "size": "14''0\" x 9''0\""}, {"name": "Bedroom", "size": "10''6\" x 8''6\""}, {"name": "Kitchen", "size": "10''6\" x 7''0\""}, {"name": "Toilet", "size": "4''0\" x 7''0\""}, {"name": "Toilet 2", "size": "7''0\" x 4''0\""}]'),
  ('Tower 2', 3, 17, 4, '2 BHK', 492.00, 517.65, 572.00, '[{"name": "Living room", "size": "14''0\" x 9''0\""}, {"name": "Bedroom 1", "size": "10''6\" x 8''6\""}, {"name": "Bedroom 2", "size": "10''6\" x 8''6\""}, {"name": "Kitchen", "size": "10''6\" x 7''0\""}, {"name": "Toilet", "size": "4''0\" x 7''0\""}, {"name": "Toilet 2", "size": "7''0\" x 4''0\""}]'),
  ('Tower 2', 3, 17, 5, '1 BHK', 368.00, 386.20, 428.00, '[{"name": "Living room", "size": "14''0\" x 9''0\""}, {"name": "Bedroom", "size": "10''6\" x 8''6\""}, {"name": "Kitchen", "size": "10''6\" x 7''0\""}, {"name": "Toilet", "size": "7''0\" x 4''0\""}, {"name": "Toilet 2", "size": "3''6\" x 7''4\""}]'),
  ('Tower 2', 3, 17, 6, '2 BHK', 471.00, 492.90, 581.00, '[{"name": "Living room", "size": "9''0\" x 14''0\""}, {"name": "Bedroom 1", "size": "9''6\" x 9''9\""}, {"name": "Bedroom 2", "size": "8''0\" x 10''6\""}, {"name": "Kitchen", "size": "7''0\" x 9''9\""}, {"name": "Toilet", "size": "7''0\" x 4''0\""}, {"name": "Toilet 2", "size": "7''0\" x 4''0\""}, {"name": "Balcony", "size": "3''3\" wide"}, {"name": "Service slab", "size": "5''3\" x 4''0\""}]'),
  ('Tower 2', 3, 17, 7, '1 BHK', 377.00, 395.60, 447.00, '[{"name": "Living room", "size": "9''0\" x 14''0\""}, {"name": "Bedroom", "size": "9''0\" x 10''6\""}, {"name": "Kitchen", "size": "7''0\" x 10''0\""}, {"name": "Toilet", "size": "7''0\" x 4''0\""}, {"name": "Toilet 2", "size": "4''0\" x 7''0\""}, {"name": "Balcony", "size": "3''6\" wide"}]'),
  ('Tower 2', 3, 17, 8, '2 BHK', 459.00, 480.50, 556.00, '[{"name": "Living room", "size": "9''0\" x 13''6\""}, {"name": "Bedroom 1", "size": "10''8\" x 9''6\""}, {"name": "Bedroom 2", "size": "9''0\" x 10''6\""}, {"name": "Kitchen", "size": "7''0\" x 9''6\""}, {"name": "Toilet", "size": "4''0\" x 7''0\""}, {"name": "Toilet 2", "size": "7''0\" x 4''0\""}, {"name": "Balcony", "size": "3''6\" wide"}]'),
  ('Tower 2', 3, 17, 9, '1 BHK', 354.00, 371.15, 423.00, '[{"name": "Living room", "size": "9''0\" x 14''0\""}, {"name": "Bedroom", "size": "8''6\" x 10''0\""}, {"name": "Kitchen", "size": "7''0\" x 10''0\""}, {"name": "Toilet", "size": "4''0\" x 7''0\""}, {"name": "Toilet 2", "size": "7''0\" x 4''0\""}, {"name": "Balcony", "size": "3''6\" wide"}]'),
  ('Tower 2', 3, 17, 10, '1 BHK', 354.00, 371.15, 414.00, '[{"name": "Living room", "size": "9''0\" x 14''0\""}, {"name": "Bedroom", "size": "8''6\" x 10''0\""}, {"name": "Kitchen", "size": "7''0\" x 10''0\""}, {"name": "Toilet", "size": "7''0\" x 4''0\""}, {"name": "Toilet 2", "size": "4''0\" x 7''0\""}]')
) as p (tower, floor_from, floor_to, flat_no, unit_type, usable, rera, total, rooms)
where u.tower = p.tower
  and u.floor between p.floor_from and p.floor_to
  and u.unit_number::int % 100 = p.flat_no;
