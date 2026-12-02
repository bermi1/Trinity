-- Sign-in loads every record at once. Check-in photos from earlier days (about 20 KB per person per day) made that
-- download grow every day, so the app loads through this view: earlier days' attendance comes without the photos
-- (today's keep them). Row security still applies (security_invoker). Writes still go to app_records.
create or replace view public.app_records_light with (security_invoker = on) as
select collection, id, position,
  case when collection = 'attendance' and coalesce(data->>'date', '') < to_char(now() at time zone 'Africa/Dar_es_Salaam', 'YYYY-MM-DD')
       then data - 'inPhoto' - 'outPhoto' else data end as data
from public.app_records;
grant select on public.app_records_light to authenticated;
