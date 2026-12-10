-- Invoice signature reminder: a small scheduled job (no AI). Every morning (Mon–Sat, 09:07 EAT) it looks for
-- invoices that are not cancelled, have items, are not signed and were created before today, and sends each
-- signer one SMS listing them (the Executive Director for signer 'ED', the GM for 'GM'). Nothing in the app
-- data is changed. The Textify key stays in public.server_secrets.
create or replace function public.inv_sign_reminder()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  sent int := 0;
  key text := (select value from public.server_secrets where name = 'TEXTIFY_API_KEY');
  sender text := coalesce((select value from public.server_secrets where name = 'TEXTIFY_SENDER'), 'TMS');
  today text := to_char(now() at time zone 'Africa/Dar_es_Salaam', 'YYYY-MM-DD');
  ph text;
begin
  if key is null then return 0; end if;
  for r in
    select case coalesce(data->>'signer', 'ED') when 'GM' then 'gm' else 'ceo' end as role,
           count(*) as n,
           string_agg(coalesce(nullif(data->>'no', ''), data->>'id') || ' ' || left(coalesce(data->>'c', ''), 24), ', ' order by data->>'at') as list
      from public.app_records
     where collection = 'invoices'
       and data->'lines' is not null and jsonb_typeof(data->'lines') = 'array' and jsonb_array_length(data->'lines') > 0
       and (data->'signed' is null or jsonb_typeof(data->'signed') = 'null')
       and data->'cancelled' is null and coalesce(data->>'st', '') <> 'cancelled'
       and coalesce(data->>'at', today) < today
     group by 1
  loop
    ph := null;
    select regexp_replace(p.phone, '\D', '', 'g') into ph
      from public.profiles p
     where p.role = r.role and coalesce(p.phone, '') <> '' and not coalesce(p.is_demo, false) and p.person_key <> 'AD'
     order by p.created_at limit 1;
    if ph is null then continue; end if;
    if length(ph) = 10 and left(ph, 1) = '0' then ph := '255' || substr(ph, 2); end if;
    if length(ph) = 9 then ph := '255' || ph; end if;
    perform net.http_post(
      url := 'https://portal.textify.africa/api/v1/messages',
      headers := jsonb_build_object('Authorization', 'Bearer ' || key, 'Content-Type', 'application/json', 'Accept', 'application/json'),
      body := jsonb_build_object('sender_name', sender, 'is_scheduled', false, 'messages', jsonb_build_array(jsonb_build_object(
        'receiver', ph,
        'content', left('Trinity Mark 360: ' || r.n || ' invoice' || case when r.n > 1 then 's are' else ' is' end || ' waiting for your signature: ' || r.list || '. Open the system to sign.', 320)))));
    sent := sent + 1;
  end loop;
  return sent;
end $$;

revoke all on function public.inv_sign_reminder() from public, anon, authenticated;

select cron.schedule('invoice-sign-reminder', '7 6 * * 1-6', 'select public.inv_sign_reminder()');
