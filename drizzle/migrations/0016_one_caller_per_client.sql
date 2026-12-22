-- Two people cannot dial the same client at the same moment.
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
  -- A Tele Caller and a Sourcing Manager can both reach a partner client, but not in the same half hour of an open call.
  perform pg_advisory_xact_lock(hashtext('crm_dial_lead:' || _lead_id::text));
  select coalesce(p.full_name, p.username) into _name from public.crm_call_sessions s join public.profiles p on p.id = s.caller_id
  where s.lead_id = _lead_id and s.caller_id <> _me and s.finished_at is null and s.last_dialed_at > now() - interval '30 minutes' limit 1;
  if _name is not null then raise exception '% is on a call with this client now', _name; end if;
  if _open.id is null then
    insert into public.crm_call_sessions (caller_id, lead_id) values (_me, _lead_id);
  else
    update public.crm_call_sessions set dial_count = dial_count + 1, last_dialed_at = now() where id = _open.id;
  end if;
  return jsonb_build_object('phone', _lead.phone);
end;
$$;
