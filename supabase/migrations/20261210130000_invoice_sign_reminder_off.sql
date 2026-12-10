-- No SMS for invoice signature reminders (the user's decision, 10 Dec): the daily SMS job is stopped.
-- Reminders are sent from the invoice by WhatsApp (and an in-app notice) instead.
select cron.unschedule('invoice-sign-reminder') where exists (select 1 from cron.job where jobname = 'invoice-sign-reminder');
