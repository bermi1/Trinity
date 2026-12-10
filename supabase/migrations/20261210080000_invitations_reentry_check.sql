-- Re-entry check: scan a pass to see if the guest is already in. Records no check-in.
create or replace function public.inv_scan_check(p_code text, p_device text default '')
returns json language plpgsql security definer set search_path = public, inv, extensions as $$
declare t inv.tickets%rowtype; g inv.guests%rowtype; s inv.scans%rowtype; v_code text; r json;
begin
  if not inv.is_staff() then raise exception 'Only TMS staff can scan'; end if;
  v_code := regexp_replace(coalesce(p_code, ''), '^TMS1:', '');
  select * into t from inv.tickets where code = v_code;
  if not found then return json_build_object('result', 'unknown'); end if;
  select * into g from inv.guests where id = t.guest_id;
  select * into s from inv.scans where guest_id = g.id order by scanned_at limit 1;
  if found then
    r := json_build_object('result', 'inside', 'full_name', g.full_name, 'title', g.title, 'branch', g.branch, 'kind', t.kind, 'at', s.scanned_at);
  else
    r := json_build_object('result', 'not_in', 'full_name', g.full_name, 'title', g.title, 'branch', g.branch, 'kind', t.kind, 'rsvp', g.rsvp);
  end if;
  begin
    insert into inv.scan_log (code, guest_id, event_id, kind, door, result, full_name, device)
    values (left(v_code, 80), g.id, t.event_id, t.kind, 'check', r->>'result', g.full_name, left(coalesce(p_device, ''), 80));
  exception when others then null;
  end;
  return r;
end $$;
revoke all on function public.inv_scan_check(text, text) from public, anon;
grant execute on function public.inv_scan_check(text, text) to authenticated;
