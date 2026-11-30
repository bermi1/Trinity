-- Evening SMS summary to the General Manager and the Boss (edge function daily-summary).
-- A random token in server_secrets guards the function; pg_cron calls it at 23:00 East Africa Time (20:00 UTC) every day.
create extension if not exists pg_cron;

insert into public.server_secrets(name, value)
select 'DAILY_SUMMARY_TOKEN', encode(extensions.gen_random_bytes(24), 'hex')
where not exists (select 1 from public.server_secrets where name = 'DAILY_SUMMARY_TOKEN');

create or replace function private.send_daily_summary(body jsonb default '{}'::jsonb)
returns bigint language sql security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://mvjodqspewbjyroygsre.supabase.co/functions/v1/daily-summary',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-key', (select value from public.server_secrets where name = 'DAILY_SUMMARY_TOKEN')),
    body := body,
    timeout_milliseconds := 20000);
$$;
revoke all on function private.send_daily_summary(jsonb) from public, anon, authenticated;

select cron.unschedule('daily-summary-sms') where exists (select 1 from cron.job where jobname = 'daily-summary-sms');
select cron.schedule('daily-summary-sms', '0 20 * * *', $$select private.send_daily_summary()$$);
