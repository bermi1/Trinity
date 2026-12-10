-- At the door: a guest who never confirmed is found by name, confirmed by TMS staff, and checked in.
create or replace function public.inv_door_confirm(p_code text, p_kind text default null, p_device text default '')
returns json language plpgsql security definer set search_path = public, inv, extensions as $$
declare t inv.tickets%rowtype; v_code text;
begin
  if not inv.is_staff() then raise exception 'Only TMS staff can scan'; end if;
  v_code := regexp_replace(coalesce(p_code, ''), '^TMS1:', '');
  select * into t from inv.tickets where code = v_code;
  if not found then return json_build_object('result', 'unknown'); end if;
  update inv.guests set rsvp = 'yes', rsvp_at = now(),
    rsvp_note = left(trim(coalesce(rsvp_note, '') || ' Confirmed at the door.'), 500)
  where id = t.guest_id and rsvp <> 'yes';
  return public.inv_scan(v_code, p_kind, now(), p_device);
end $$;
revoke all on function public.inv_door_confirm(text, text, text) from public, anon;
grant execute on function public.inv_door_confirm(text, text, text) to authenticated;
