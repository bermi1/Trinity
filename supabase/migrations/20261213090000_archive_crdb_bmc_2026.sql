-- CRDB Bank Branch Managers Conference 2026 is over (10–11 Dec 2026). Its data is moved out of the live
-- invitations module (schema inv) into its own closed schema, so the module is empty and ready for the next
-- event while everything from this event is kept.
--   * arc_crdb_bmc_2026 holds copies of every inv row for the event (and its rehearsal event), plus the
--     SMS / voice working tables used during the campaign.
--   * The schema is closed: no access for anon or signed-in users; only the database owner / service role.
--   * To bring it back: insert the rows back into inv in this order: events, guests, tickets, scans,
--     scan_log, portal_users, portal_sessions, email_batches (same columns).
create schema if not exists arc_crdb_bmc_2026;
comment on schema arc_crdb_bmc_2026 is 'Archive: CRDB Bank Branch Managers Conference 2026 (Mt Meru Hotel, Arusha, 10-11 Dec 2026). Closed; moved out of inv on 13 Dec 2026.';
revoke all on schema arc_crdb_bmc_2026 from public, anon, authenticated;

do $$
declare ev text[] := array['crdb-bmc-2026', 'crdb-bmc-2026-test']; n_live bigint; n_arc bigint; t text;
begin
  create table arc_crdb_bmc_2026.events as select * from inv.events where id = any(ev);
  create table arc_crdb_bmc_2026.guests as select * from inv.guests where event_id = any(ev);
  create table arc_crdb_bmc_2026.tickets as select * from inv.tickets where event_id = any(ev);
  create table arc_crdb_bmc_2026.scans as select * from inv.scans where event_id = any(ev);
  create table arc_crdb_bmc_2026.scan_log as select * from inv.scan_log where event_id = any(ev);
  create table arc_crdb_bmc_2026.portal_users as select * from inv.portal_users where event_id = any(ev);
  create table arc_crdb_bmc_2026.portal_sessions as select * from inv.portal_sessions where user_id in (select id from inv.portal_users where event_id = any(ev));
  create table arc_crdb_bmc_2026.email_batches as select * from inv.email_batches where event_id = any(ev);

  -- Every row must be in the archive before anything leaves inv.
  foreach t in array array['guests', 'tickets', 'scans', 'scan_log', 'portal_users', 'email_batches'] loop
    execute format('select count(*) from inv.%I where event_id = any($1)', t) into n_live using ev;
    execute format('select count(*) from arc_crdb_bmc_2026.%I', t) into n_arc;
    if n_live <> n_arc then raise exception 'Archive of % is incomplete (% live, % archived)', t, n_live, n_arc; end if;
  end loop;

  -- Campaign working tables (SMS delivery report, SMS resend, voice call batches).
  alter table if exists public._sms_report_20261209 set schema arc_crdb_bmc_2026;
  alter table if exists public._sms_resend_20261210 set schema arc_crdb_bmc_2026;
  alter table if exists public._voice_batch_20261209 set schema arc_crdb_bmc_2026;
  alter table if exists public._voice_7am_20261210 set schema arc_crdb_bmc_2026;

  -- Out of the live module (guests, tickets, scans, portal users and sessions, email batches go with the event).
  delete from inv.scan_log where event_id = any(ev);
  delete from inv.events where id = any(ev);
end $$;

revoke all on all tables in schema arc_crdb_bmc_2026 from public, anon, authenticated;
