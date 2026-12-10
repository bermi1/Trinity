-- Re-entry check for ushers without signing in: the link carries a secret key (inv.events.recheck_key).
-- Answers one guest at a time: inside (with time) or not checked in. Records no check-in; no phones, no lists.
alter table inv.events add column if not exists recheck_key text;

create or replace function public.inv_recheck(p_event text, p_key text, p_code text default '', p_q text default '')
returns json language plpgsql security definer set search_path = '' as $$
declare ev inv.events%rowtype; v_code text; t inv.tickets%rowtype; g inv.guests%rowtype; s inv.scans%rowtype; q text; r json;
begin
  select * into ev from inv.events where id = p_event;
  if not found or ev.recheck_key is null or coalesce(p_key, '') <> ev.recheck_key then perform pg_sleep(0.6); raise exception 'Not allowed'; end if;
  -- By name: letters only (no wildcards), 3 or more, up to 8 matches, each with inside / not checked in.
  q := regexp_replace(lower(trim(coalesce(p_q, ''))), '[^a-z'' -]', '', 'g');
  if q <> '' then
    if length(q) < 3 then return json_build_object('result', 'list', 'items', '[]'::json); end if;
    return json_build_object('result', 'list', 'items', coalesce((
      select json_agg(x order by x->>'full_name') from (
        select json_build_object('full_name', gg.full_name, 'title', gg.title, 'branch', gg.branch,
          'result', case when sc.at is not null then 'inside' else 'not_in' end, 'at', sc.at, 'rsvp', gg.rsvp) x
        from inv.guests gg
        left join lateral (select min(scanned_at) at from inv.scans where guest_id = gg.id) sc on true
        where gg.event_id = p_event and not coalesce(gg.demo, false) and strpos(lower(gg.full_name), q) > 0
        order by gg.full_name limit 8) y), '[]'::json));
  end if;
  v_code := regexp_replace(coalesce(p_code, ''), '^TMS1:', '');
  select * into t from inv.tickets where code = v_code and event_id = p_event;
  if not found then return json_build_object('result', 'unknown'); end if;
  select * into g from inv.guests where id = t.guest_id;
  select * into s from inv.scans where guest_id = g.id order by scanned_at limit 1;
  if found then r := json_build_object('result', 'inside', 'full_name', g.full_name, 'title', g.title, 'branch', g.branch, 'kind', t.kind, 'at', s.scanned_at);
  else r := json_build_object('result', 'not_in', 'full_name', g.full_name, 'title', g.title, 'branch', g.branch, 'kind', t.kind, 'rsvp', g.rsvp); end if;
  begin
    insert into inv.scan_log (code, guest_id, event_id, kind, door, result, full_name, device)
    values (left(v_code, 80), g.id, t.event_id, t.kind, 'recheck-link', r->>'result', g.full_name, 'recheck link');
  exception when others then null; end;
  return r;
end $$;
revoke all on function public.inv_recheck(text, text, text, text) from public;
grant execute on function public.inv_recheck(text, text, text, text) to anon, authenticated;
-- The key itself is set on the live database, not in this file.
