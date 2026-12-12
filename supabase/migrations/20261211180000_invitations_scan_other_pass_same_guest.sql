-- 11 Dec 2026 (already applied live): a guest who shows their other pass at a door
-- (e.g. the conference QR at the cocktail) is the same person, so the pass for this door is used.
CREATE OR REPLACE FUNCTION public.inv_scan_core(p_code text, p_kind text DEFAULT NULL::text, p_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_device text DEFAULT ''::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'inv', 'extensions'
AS $function$
declare t inv.tickets%rowtype; t2 inv.tickets%rowtype; g inv.guests%rowtype; ev inv.events%rowtype; at timestamptz; d date; s inv.scans%rowtype; days jsonb; v_code text;
begin
  if not inv.is_staff() then raise exception 'Only TMS staff can scan'; end if;
  v_code := regexp_replace(coalesce(p_code, ''), '^TMS1:', '');
  at := coalesce(p_at, now());
  if at > now() + interval '10 minutes' or at < now() - interval '2 days' then at := now(); end if;
  d := inv.day(at);
  select * into t from inv.tickets where code = v_code;
  if not found then return json_build_object('result', 'unknown'); end if;
  select * into g from inv.guests where id = t.guest_id;
  select * into ev from inv.events where id = t.event_id;
  -- 11 Dec: the guest showed their other pass at this door (e.g. the conference QR at the cocktail): same person,
  -- so the pass for this door is used.
  if p_kind is not null and p_kind <> '' and t.kind <> p_kind then
    select * into t2 from inv.tickets where guest_id = t.guest_id and kind = p_kind limit 1;
    if found then t := t2; end if;
  end if;
  if g.demo and (p_kind is null or p_kind = '' or t.kind = p_kind) then
    return json_build_object('result', 'ok', 'demo', true, 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'at', at, 'branch', g.branch, 'category', g.category);
  end if;
  if g.rsvp <> 'yes' then return json_build_object('result', 'not_confirmed', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind); end if;
  if p_kind is not null and p_kind <> '' and t.kind <> p_kind then
    return json_build_object('result', 'wrong_pass', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind);
  end if;
  if not ev.rehearsal then
    select p->'days' into days from jsonb_array_elements(ev.passes) p where p->>'kind' = t.kind;
    if days is not null and jsonb_array_length(days) > 0 and not (days ? d::text) then
      return json_build_object('result', 'wrong_day', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'day', d);
    end if;
  end if;
  perform pg_advisory_xact_lock(hashtext('inv_scan:' || t.id::text));
  select * into s from inv.scans where ticket_id = t.id and day = d order by scanned_at limit 1;
  if found then
    return json_build_object('result', 'already', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'at', s.scanned_at, 'branch', g.branch);
  end if;
  insert into inv.scans (ticket_id, guest_id, event_id, kind, day, scanned_at, scanned_by, device)
  values (t.id, g.id, t.event_id, t.kind, d, at, auth.uid(), left(coalesce(p_device, ''), 80))
  on conflict (ticket_id, day) do nothing returning * into s;
  if s.id is null then
    select * into s from inv.scans where ticket_id = t.id and day = d order by scanned_at limit 1;
    return json_build_object('result', 'already', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'at', s.scanned_at, 'branch', g.branch);
  end if;
  return json_build_object('result', 'ok', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'at', s.scanned_at, 'branch', g.branch, 'category', g.category);
end $function$;
