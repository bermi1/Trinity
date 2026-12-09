-- Demo passes: a guest marked demo (e.g. the event lead showing the registration process) is let in
-- on every scan, any day, and nothing is recorded (no check-in, not in the figures).
alter table inv.guests add column if not exists demo boolean not null default false;

create or replace function public.inv_tickets_list(p_event text, p_offset integer default 0, p_limit integer default 1000)
 returns json language plpgsql stable security definer set search_path to ''
as $function$
begin
  perform inv.need_staff();
  return coalesce((select json_agg(x order by x.id) from (
    select t.id, t.code, t.kind, t.guest_id, g.full_name, g.title, g.branch, g.category, g.rsvp, g.phone, g.demo
    from inv.tickets t join inv.guests g on g.id = t.guest_id where t.event_id = p_event
    order by t.id offset greatest(p_offset, 0) limit least(greatest(p_limit, 1), 1000)) x), '[]'::json);
end $function$;

create or replace function public.inv_scan(p_code text, p_kind text default null, p_at timestamptz default null, p_device text default '')
 returns json language plpgsql security definer set search_path to 'public', 'inv', 'extensions'
as $function$
declare t inv.tickets%rowtype; g inv.guests%rowtype; ev inv.events%rowtype; at timestamptz; d date; s inv.scans%rowtype; days jsonb; v_code text;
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
  -- Demo pass: welcomed every time (at its own door), any day, nothing recorded.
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
  -- Serialise scans of the same pass, then refuse it if it was ever checked in before (any day).
  perform pg_advisory_xact_lock(hashtext('inv_scan:' || t.id::text));
  select * into s from inv.scans where ticket_id = t.id order by scanned_at limit 1;
  if found then
    return json_build_object('result', 'already', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'at', s.scanned_at, 'branch', g.branch);
  end if;
  insert into inv.scans (ticket_id, guest_id, event_id, kind, day, scanned_at, scanned_by, device)
  values (t.id, g.id, t.event_id, t.kind, d, at, auth.uid(), left(coalesce(p_device, ''), 80))
  on conflict (ticket_id, day) do nothing returning * into s;
  if s.id is null then
    select * into s from inv.scans where ticket_id = t.id order by scanned_at limit 1;
    return json_build_object('result', 'already', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'at', s.scanned_at, 'branch', g.branch);
  end if;
  return json_build_object('result', 'ok', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'at', s.scanned_at, 'branch', g.branch, 'category', g.category);
end $function$;
