-- Client numbers can no longer be read straight from the tables by any login.
-- The app reads through crm_visible_leads(), crm_visible_units() and
-- crm_visible_booking_events(), which cover numbers by designation.
-- Columns added to these tables later must be granted here-style by hand.
do $$
declare
  t record;
  cols text;
begin
  for t in select * from (values ('crm_leads', array['phone','alt_phone','whatsapp']), ('crm_units', array['customer_phone']),
      ('crm_booking_events', array['customer_phone']), ('crm_cp_submissions', array['phone'])) v(name, hidden) loop
    select string_agg(quote_ident(c.column_name), ', ' order by c.ordinal_position) into cols
    from information_schema.columns c where c.table_schema = 'public' and c.table_name = t.name and c.column_name <> all (t.hidden);
    execute format('revoke select on public.%I from anon, authenticated', t.name);
    execute format('grant select (%s) on public.%I to authenticated', cols, t.name);
  end loop;
end $$;
