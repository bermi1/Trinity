-- Invitation broadcasts beyond SMS: WhatsApp (a Textify template approved in the Textify portal) and voice
-- call-outs (Textify reads the message aloud, with each guest's name). Only the `inv` schema changes.
alter table inv.events add column if not exists wa_template_id text not null default '';
alter table inv.events add column if not exists voice_text text not null default '';
alter table inv.events add column if not exists voice_lang text not null default 'sw' check (voice_lang in ('sw', 'en'));
alter table inv.events add column if not exists voice_caller text not null default '';
alter table inv.guests add column if not exists wa_status text not null default 'none' check (wa_status in ('none', 'sent', 'failed'));
alter table inv.guests add column if not exists wa_at timestamptz;
alter table inv.guests add column if not exists voice_status text not null default 'none' check (voice_status in ('none', 'prepared', 'calling', 'failed'));
alter table inv.guests add column if not exists voice_at timestamptz;

update inv.events set
  voice_text = 'Habari {name}. Mimi ni {caller} kutoka CRDB Bank. Tunakukumbusha kuwa umealikwa kwenye Mkutano wa Mameneja wa Matawi wa CRDB 2026, tarehe kumi na moja na kumi na mbili Desemba, katika ukumbi wa Mount Meru, Arusha, na hafla ya cocktail tarehe kumi na mbili, The Hub. Kama bado hujathibitisha, tafadhali tumia kiungo tulichokutumia kwa SMS. Asante, tukutane Arusha. CRDB ni mimi!',
  voice_lang = 'sw'
where id = 'crdb-bmc-2026' and voice_text = '';

-- Settings staff may change now include the broadcast ones.
create or replace function public.inv_event_save(p_event text, p_patch jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform inv.need_staff();
  update inv.events set
    client = case when p_patch ? 'client' then coalesce(p_patch->>'client', '') else client end,
    title = case when p_patch ? 'title' and coalesce(p_patch->>'title', '') <> '' then p_patch->>'title' else title end,
    subtitle = case when p_patch ? 'subtitle' then coalesce(p_patch->>'subtitle', '') else subtitle end,
    tagline = case when p_patch ? 'tagline' then coalesce(p_patch->>'tagline', '') else tagline end,
    venue = case when p_patch ? 'venue' then coalesce(p_patch->>'venue', '') else venue end,
    dates = case when p_patch ? 'dates' then coalesce(p_patch->>'dates', '') else dates end,
    passes = case when jsonb_typeof(p_patch->'passes') = 'array' then p_patch->'passes' else passes end,
    sms_text = case when p_patch ? 'sms_text' then left(coalesce(p_patch->>'sms_text', ''), 640) else sms_text end,
    open = case when jsonb_typeof(p_patch->'open') = 'boolean' then (p_patch->>'open')::boolean else open end,
    rehearsal = case when jsonb_typeof(p_patch->'rehearsal') = 'boolean' then (p_patch->>'rehearsal')::boolean else rehearsal end,
    wa_template_id = case when p_patch ? 'wa_template_id' then left(trim(coalesce(p_patch->>'wa_template_id', '')), 64) else wa_template_id end,
    voice_text = case when p_patch ? 'voice_text' then left(coalesce(p_patch->>'voice_text', ''), 500) else voice_text end,
    voice_lang = case when p_patch->>'voice_lang' in ('sw', 'en') then p_patch->>'voice_lang' else voice_lang end,
    voice_caller = case when p_patch ? 'voice_caller' then left(trim(coalesce(p_patch->>'voice_caller', '')), 60) else voice_caller end
  where id = p_event;
end $$;

-- For the server function: who to reach, with the event's broadcast settings.
create or replace function public.inv_sms_targets(p_event text, p_ids uuid[]) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'found', exists (select 1 from inv.events where id = p_event),
    'sms_text', e.sms_text, 'wa_template_id', e.wa_template_id, 'voice_text', e.voice_text, 'voice_lang', e.voice_lang, 'voice_caller', e.voice_caller,
    'guests', coalesce((select json_agg(json_build_object('id', id, 'token', token, 'full_name', full_name, 'title', title, 'phone', phone))
                        from inv.guests where event_id = p_event and id = any(p_ids)), '[]'::json))
  from (select 1) one left join inv.events e on e.id = p_event;
$$;

create or replace function public.inv_bc_mark(p_ids uuid[], p_channel text, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_channel = 'whatsapp' and p_status in ('sent', 'failed') then
    update inv.guests set wa_status = p_status, wa_at = now() where id = any(p_ids);
  elsif p_channel = 'voice' and p_status in ('prepared', 'calling', 'failed') then
    update inv.guests set voice_status = p_status, voice_at = now() where id = any(p_ids);
  end if;
end $$;

revoke all on function public.inv_sms_targets(text, uuid[]), public.inv_bc_mark(uuid[], text, text) from public, anon, authenticated;
grant execute on function public.inv_sms_targets(text, uuid[]), public.inv_bc_mark(uuid[], text, text) to service_role;

notify pgrst, 'reload schema';
