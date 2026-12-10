-- Every scan at the door is logged with its result (ok, already, not_confirmed, wrong_pass, wrong_day, unknown),
-- so red scans can be counted and followed up. Logging never blocks the door.
create table if not exists inv.scan_log (
  id bigserial primary key, at timestamptz not null default now(), code text, guest_id uuid, event_id text, kind text,
  door text, result text, full_name text, device text, by_user uuid default auth.uid());
alter table inv.scan_log enable row level security;
create index if not exists scan_log_event_at on inv.scan_log (event_id, at);

alter function public.inv_scan(text, text, timestamptz, text) rename to inv_scan_core;
revoke all on function public.inv_scan_core(text, text, timestamptz, text) from public, anon, authenticated;

create function public.inv_scan(p_code text, p_kind text default null, p_at timestamptz default null, p_device text default '')
returns json language plpgsql security definer set search_path = public, inv, extensions as $$
declare r json; t inv.tickets%rowtype; v_code text;
begin
  r := public.inv_scan_core(p_code, p_kind, p_at, p_device);
  begin
    v_code := regexp_replace(coalesce(p_code, ''), '^TMS1:', '');
    select * into t from inv.tickets where code = v_code;
    insert into inv.scan_log (code, guest_id, event_id, kind, door, result, full_name, device, at)
    values (left(v_code, 80), t.guest_id, t.event_id, t.kind, p_kind, r->>'result', r->>'full_name', left(coalesce(p_device, ''), 80), coalesce(p_at, now()));
  exception when others then null; -- logging never blocks the door
  end;
  return r;
end $$;
revoke all on function public.inv_scan(text, text, timestamptz, text) from public, anon;
grant execute on function public.inv_scan(text, text, timestamptz, text) to authenticated;
