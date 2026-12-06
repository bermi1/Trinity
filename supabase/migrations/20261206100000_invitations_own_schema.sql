-- Invitation events move into their own schema, `inv`, away from the office system's tables in `public`.
-- Why: the office app is in daily use; the invitation work must not share its space, its permissions or its API
-- surface. After this migration:
--   * every invitation table and helper lives in schema `inv`, which the web API does not expose and which no
--     web role (anon, authenticated) can use: the tables cannot be read or written directly by anyone;
--   * `public` keeps only thin, named entry points (functions starting inv_), each checking who calls;
--   * nothing here reads or writes an office table, except a read-only look at public.profiles to recognise
--     a signed-in office user (TMS staff).
-- Safe to run while the office is working: it touches only the invitation objects (no guests yet: only the
-- event setup row, which moves with its table), in one transaction.

create schema if not exists inv;
revoke all on schema inv from public, anon, authenticated;
comment on schema inv is 'Invitation events (RSVP, passes, door scans, client portal). Not exposed to the web API; reached only through public.inv_* functions.';

-- 1. Old direct-access rules go: no policies, no table grants for web roles.
do $$ declare t text; begin
  foreach t in array array['inv_events', 'inv_guests', 'inv_tickets', 'inv_scans', 'inv_email_batches'] loop
    execute format('drop policy if exists %I on public.%I', t || '_staff', t);
  end loop;
end $$;
revoke all on public.inv_events, public.inv_guests, public.inv_tickets, public.inv_scans, public.inv_email_batches,
  public.inv_portal_users, public.inv_portal_sessions from anon, authenticated;
revoke all on sequence public.inv_scans_id_seq, public.inv_email_batches_id_seq from anon, authenticated;

-- 2. The tables move (with their rows, indexes, constraints and sequences) and drop the inv_ prefix.
drop trigger if exists inv_guests_defaults on public.inv_guests;
alter table public.inv_events set schema inv;          alter table inv.inv_events rename to events;
alter table public.inv_guests set schema inv;          alter table inv.inv_guests rename to guests;
alter table public.inv_tickets set schema inv;         alter table inv.inv_tickets rename to tickets;
alter table public.inv_scans set schema inv;           alter table inv.inv_scans rename to scans;
alter table public.inv_portal_users set schema inv;    alter table inv.inv_portal_users rename to portal_users;
alter table public.inv_portal_sessions set schema inv; alter table inv.inv_portal_sessions rename to portal_sessions;
alter table public.inv_email_batches set schema inv;   alter table inv.inv_email_batches rename to email_batches;

-- 3. Old helpers go (they named the old tables); new ones live in `inv`.
drop function if exists private.inv_guest_defaults();
drop function if exists private.inv_stats(text);
drop function if exists private.inv_portal_event(text);
drop function if exists private.inv_day(timestamptz);
drop function if exists private.inv_rand(integer);
drop function if exists public.inv_is_staff();

-- TMS staff: a signed-in office account (every office account has a profile). Read-only look at profiles.
create or replace function inv.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where user_id = auth.uid());
$$;

create or replace function inv.rand(n integer) returns text
language sql volatile set search_path = '' as $$
  -- Letters and digits without look-alikes (0/O, 1/l/I).
  select string_agg(substr('23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ', 1 + (get_byte(b, i) % 56), 1), '')
  from (select extensions.gen_random_bytes(n) b) x, generate_series(0, n - 1) i;
$$;

-- The local day at the venue (East Africa Time).
create or replace function inv.day(t timestamptz) returns date
language sql immutable set search_path = '' as $$ select (t at time zone 'Africa/Dar_es_Salaam')::date; $$;

-- New guests get their secret link token automatically; every change stamps updated_at.
create or replace function inv.guest_defaults() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.token is null or new.token = '' then
    loop
      new.token := inv.rand(10);
      exit when not exists (select 1 from inv.guests where token = new.token);
    end loop;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger guests_defaults before insert or update on inv.guests for each row execute function inv.guest_defaults();

-- A confirmed guest's passes: one per part of the event they are invited to (kept if they already exist).
create or replace function inv.make_tickets(p_guest uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare g inv.guests%rowtype; k text; c text;
begin
  select * into g from inv.guests where id = p_guest;
  if not found then return; end if;
  foreach k in array g.passes loop
    if not exists (select 1 from inv.tickets where guest_id = g.id and kind = k) then
      loop
        c := inv.rand(12);
        exit when not exists (select 1 from inv.tickets where code = c);
      end loop;
      insert into inv.tickets (guest_id, event_id, kind, code) values (g.id, g.event_id, k, c);
    end if;
  end loop;
end $$;

-- The numbers of an event (staff and portal use the same figures).
create or replace function inv.stats(p_event text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'invited', (select count(*) from inv.guests where event_id = p_event),
    'yes', (select count(*) from inv.guests where event_id = p_event and rsvp = 'yes'),
    'no', (select count(*) from inv.guests where event_id = p_event and rsvp = 'no'),
    'pending', (select count(*) from inv.guests where event_id = p_event and rsvp = 'pending'),
    'opened', (select count(*) from inv.guests where event_id = p_event and opened_at is not null),
    'sms', (select json_object_agg(sms_status, n) from (select sms_status, count(*) n from inv.guests where event_id = p_event group by 1) x),
    'email_marked', (select count(*) from inv.guests where event_id = p_event and email_status = 'sent'),
    'email_bounced', (select count(*) from inv.guests where event_id = p_event and email_status = 'bounced'),
    'email_batches', (select coalesce(sum(sent), 0) from inv.email_batches where event_id = p_event),
    'has_email', (select count(*) from inv.guests where event_id = p_event and email <> ''),
    'has_phone', (select count(*) from inv.guests where event_id = p_event and phone <> ''),
    'scans', (select coalesce(json_agg(json_build_object('kind', kind, 'day', day, 'n', n) order by day, kind), '[]'::json) from (select kind, day, count(*) n from inv.scans where event_id = p_event group by 1, 2) x),
    'tickets', (select coalesce(json_object_agg(kind, n), '{}'::json) from (select kind, count(*) n from inv.tickets t join inv.guests g on g.id = t.guest_id where t.event_id = p_event and g.rsvp = 'yes' group by 1) x),
    'at', now()
  );
$$;

create or replace function inv.portal_event(p_session text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare e text;
begin
  select u.event_id into e from inv.portal_sessions s join inv.portal_users u on u.id = s.user_id
  where s.token_hash = encode(extensions.digest(coalesce(p_session, ''), 'sha256'), 'hex') and s.expires_at > now();
  if e is null then raise exception 'Signed out · sign in again'; end if;
  return e;
end $$;

create or replace function inv.need_staff() returns void
language plpgsql stable security definer set search_path = '' as $$
begin if not inv.is_staff() then raise exception 'Not allowed'; end if; end $$;

revoke all on all functions in schema inv from public, anon, authenticated;

-- 4. Entry points in public (same names and arguments as before, now reading `inv`).

-- Guest (no account), by secret token: what they see; marks the link as opened.
create or replace function public.inv_open(p_token text) returns json
language plpgsql security definer set search_path = '' as $$
declare g inv.guests%rowtype; ev inv.events%rowtype;
begin
  select * into g from inv.guests where token = p_token;
  if not found then raise exception 'Invitation not found'; end if;
  select * into ev from inv.events where id = g.event_id;
  if g.opened_at is null then update inv.guests set opened_at = now() where id = g.id; end if;
  return json_build_object(
    'guest', json_build_object('full_name', g.full_name, 'title', g.title, 'org', g.org, 'branch', g.branch, 'category', g.category,
                               'rsvp', g.rsvp, 'rsvp_at', g.rsvp_at, 'passes', g.passes),
    'event', json_build_object('id', ev.id, 'client', ev.client, 'title', ev.title, 'subtitle', ev.subtitle, 'tagline', ev.tagline,
                               'venue', ev.venue, 'dates', ev.dates, 'passes', ev.passes, 'open', ev.open),
    'tickets', case when g.rsvp = 'yes' then coalesce((select json_agg(json_build_object('kind', t.kind, 'code', t.code) order by t.created_at, t.kind) from inv.tickets t where t.guest_id = g.id), '[]'::json) else '[]'::json end
  );
end $$;

-- The guest answers: yes makes their passes; no keeps any passes but they stop working at the door.
create or replace function public.inv_answer(p_token text, p_yes boolean, p_note text default '') returns json
language plpgsql security definer set search_path = '' as $$
declare g inv.guests%rowtype; ev inv.events%rowtype;
begin
  select * into g from inv.guests where token = p_token for update;
  if not found then raise exception 'Invitation not found'; end if;
  select * into ev from inv.events where id = g.event_id;
  if not ev.open then raise exception 'Reservations are closed'; end if;
  update inv.guests set rsvp = case when p_yes then 'yes' else 'no' end, rsvp_at = now(),
    rsvp_note = left(coalesce(p_note, ''), 500), opened_at = coalesce(opened_at, now()) where id = g.id;
  if p_yes then perform inv.make_tickets(g.id); end if;
  return public.inv_open(p_token);
end $$;

-- A scan at the door (TMS staff). Results: ok, already, wrong_pass, wrong_day, not_confirmed, unknown.
create or replace function public.inv_scan(p_code text, p_kind text default null, p_at timestamptz default null, p_device text default '') returns json
language plpgsql security definer set search_path = '' as $$
declare t inv.tickets%rowtype; g inv.guests%rowtype; ev inv.events%rowtype; at timestamptz; d date; s inv.scans%rowtype; days jsonb; v_code text;
begin
  if not inv.is_staff() then raise exception 'Only TMS staff can scan'; end if;
  v_code := regexp_replace(coalesce(p_code, ''), '^TMS1:', '');
  at := coalesce(p_at, now());
  if at > now() + interval '10 minutes' or at < now() - interval '2 days' then at := now(); end if;
  d := inv.day(at);
  select * into t from inv.tickets where code = v_code;
  if not found then return json_build_object('result', 'unknown'); end if;
  select * into g from inv.guests where id = t.guest_id;
  select * into ev from inv.events where id = t.event_id;
  if g.rsvp <> 'yes' then return json_build_object('result', 'not_confirmed', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind); end if;
  if p_kind is not null and p_kind <> '' and t.kind <> p_kind then
    return json_build_object('result', 'wrong_pass', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind);
  end if;
  if not ev.rehearsal then
    select p->'days' into days from jsonb_array_elements(ev.passes) p where p->>'kind' = t.kind;
    if days is not null and jsonb_array_length(days) > 0 and not (days ? d::text) then
      return json_build_object('result', 'wrong_day', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'day', d);
    end if;
  end if;
  insert into inv.scans (ticket_id, guest_id, event_id, kind, day, scanned_at, scanned_by, device)
  values (t.id, g.id, t.event_id, t.kind, d, at, auth.uid(), left(coalesce(p_device, ''), 80))
  on conflict (ticket_id, day) do nothing returning * into s;
  if s.id is null then
    select * into s from inv.scans where ticket_id = t.id and day = d;
    return json_build_object('result', 'already', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'at', s.scanned_at, 'branch', g.branch);
  end if;
  return json_build_object('result', 'ok', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'at', s.scanned_at, 'branch', g.branch, 'category', g.category);
end $$;

create or replace function public.inv_stats(p_event text) returns json
language plpgsql stable security definer set search_path = '' as $$
begin perform inv.need_staff(); return inv.stats(p_event); end $$;

-- Client portal: own username/password, a 12-hour session; ten wrong passwords lock it for 15 minutes.
create or replace function public.inv_portal_login(p_username text, p_password text) returns json
language plpgsql security definer set search_path = '' as $$
declare u inv.portal_users%rowtype; tok text; ev inv.events%rowtype;
begin
  select * into u from inv.portal_users where username = lower(trim(coalesce(p_username, '')));
  if not found then perform pg_sleep(0.4); raise exception 'Wrong username or password'; end if;
  if u.locked_until is not null and u.locked_until > now() then raise exception 'Too many tries · wait 15 minutes'; end if;
  if u.pass_hash <> extensions.crypt(coalesce(p_password, ''), u.pass_hash) then
    update inv.portal_users set failed = failed + 1, locked_until = case when failed + 1 >= 10 then now() + interval '15 minutes' end where id = u.id;
    raise exception 'Wrong username or password';
  end if;
  update inv.portal_users set failed = 0, locked_until = null where id = u.id;
  delete from inv.portal_sessions where expires_at < now();
  tok := inv.rand(40);
  insert into inv.portal_sessions (token_hash, user_id, expires_at) values (encode(extensions.digest(tok, 'sha256'), 'hex'), u.id, now() + interval '12 hours');
  select * into ev from inv.events where id = u.event_id;
  return json_build_object('session', tok, 'name', u.name, 'event', json_build_object('id', ev.id, 'client', ev.client, 'title', ev.title, 'subtitle', ev.subtitle, 'venue', ev.venue, 'dates', ev.dates, 'passes', ev.passes));
end $$;

create or replace function public.inv_portal_stats(p_session text) returns json
language plpgsql stable security definer set search_path = '' as $$
begin return inv.stats(inv.portal_event(p_session)); end $$;

create or replace function public.inv_portal_guests(p_session text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare e text := inv.portal_event(p_session);
begin
  return coalesce((select json_agg(json_build_object(
    'id', g.id, 'full_name', g.full_name, 'title', g.title, 'phone', g.phone, 'email', g.email, 'org', g.org, 'branch', g.branch, 'zone', g.zone,
    'category', g.category, 'passes', g.passes, 'rsvp', g.rsvp, 'rsvp_at', g.rsvp_at, 'opened', g.opened_at is not null,
    'sms', g.sms_status, 'sms_at', g.sms_at, 'email_status', g.email_status, 'email_at', g.email_at,
    'scans', (select coalesce(json_agg(json_build_object('kind', s.kind, 'day', s.day, 'at', s.scanned_at) order by s.scanned_at), '[]'::json) from inv.scans s where s.guest_id = g.id)
  ) order by g.full_name) from inv.guests g where g.event_id = e), '[]'::json);
end $$;

create or replace function public.inv_portal_logout(p_session text) returns void
language sql security definer set search_path = '' as $$
  delete from inv.portal_sessions where token_hash = encode(extensions.digest(coalesce(p_session, ''), 'sha256'), 'hex');
$$;

create or replace function public.inv_portal_set_user(p_event text, p_username text, p_password text, p_name text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform inv.need_staff();
  if char_length(coalesce(p_password, '')) < 8 then raise exception 'Password: at least 8 characters'; end if;
  insert into inv.portal_users (event_id, username, pass_hash, name)
  values (p_event, lower(trim(p_username)), extensions.crypt(p_password, extensions.gen_salt('bf')), coalesce(p_name, ''))
  on conflict (username) do update set pass_hash = excluded.pass_hash, name = excluded.name, event_id = excluded.event_id, failed = 0, locked_until = null;
  delete from inv.portal_sessions where user_id = (select id from inv.portal_users where username = lower(trim(p_username)));
end $$;

create or replace function public.inv_clear_scans(p_event text) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform inv.need_staff();
  delete from inv.scans where event_id = p_event; get diagnostics n = row_count; return n;
end $$;

-- 5. Staff management (replaces the old direct table access). Lists are read in pages of at most 1000.
create or replace function public.inv_event_get(p_event text) returns json
language plpgsql stable security definer set search_path = '' as $$
begin perform inv.need_staff(); return (select row_to_json(e) from inv.events e where e.id = p_event); end $$;

-- Only these settings can change: client, title, subtitle, tagline, venue, dates, passes, sms_text, open, rehearsal.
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
    rehearsal = case when jsonb_typeof(p_patch->'rehearsal') = 'boolean' then (p_patch->>'rehearsal')::boolean else rehearsal end
  where id = p_event;
end $$;

create or replace function public.inv_guests_list(p_event text, p_offset integer default 0, p_limit integer default 1000) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  perform inv.need_staff();
  return coalesce((select json_agg(row_to_json(g) order by g.full_name, g.id) from (
    select * from inv.guests where event_id = p_event order by full_name, id offset greatest(p_offset, 0) limit least(greatest(p_limit, 1), 1000)) g), '[]'::json);
end $$;

-- Adds guests: p_rows = [{full_name, title, phone, email, org, branch, zone, category, passes: [...]}]. Returns how many.
create or replace function public.inv_guests_add(p_event text, p_rows jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform inv.need_staff();
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 1000 then raise exception 'Send at most 1000 guests at a time'; end if;
  insert into inv.guests (event_id, full_name, title, phone, email, org, branch, zone, category, passes)
  select p_event, trim(r->>'full_name'), coalesce(r->>'title', ''), coalesce(r->>'phone', ''), lower(coalesce(r->>'email', '')),
    coalesce(r->>'org', ''), coalesce(r->>'branch', ''), coalesce(r->>'zone', ''), coalesce(r->>'category', ''),
    coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(r->'passes') = 'array' then r->'passes' else '[]'::jsonb end)), '{}')
  from jsonb_array_elements(p_rows) r;
  get diagnostics n = row_count; return n;
end $$;

-- Changes guests of the event (one or many: edits, email marks, answers by phone). Only the listed fields change.
-- A staff-entered "yes", or a pass added to a confirmed guest, makes the passes at once.
create or replace function public.inv_guests_update(p_event text, p_ids uuid[], p_patch jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer; gid uuid;
begin
  perform inv.need_staff();
  update inv.guests set
    full_name = case when p_patch ? 'full_name' and char_length(trim(coalesce(p_patch->>'full_name', ''))) >= 2 then trim(p_patch->>'full_name') else full_name end,
    title = case when p_patch ? 'title' then coalesce(p_patch->>'title', '') else title end,
    phone = case when p_patch ? 'phone' then coalesce(p_patch->>'phone', '') else phone end,
    email = case when p_patch ? 'email' then lower(coalesce(p_patch->>'email', '')) else email end,
    org = case when p_patch ? 'org' then coalesce(p_patch->>'org', '') else org end,
    branch = case when p_patch ? 'branch' then coalesce(p_patch->>'branch', '') else branch end,
    zone = case when p_patch ? 'zone' then coalesce(p_patch->>'zone', '') else zone end,
    category = case when p_patch ? 'category' then coalesce(p_patch->>'category', '') else category end,
    passes = case when jsonb_typeof(p_patch->'passes') = 'array' then array(select jsonb_array_elements_text(p_patch->'passes')) else passes end,
    rsvp = case when p_patch->>'rsvp' in ('pending', 'yes', 'no') then p_patch->>'rsvp' else rsvp end,
    rsvp_at = case when p_patch->>'rsvp' in ('pending', 'yes', 'no') then (case when p_patch->>'rsvp' = 'pending' then null else now() end) else rsvp_at end,
    rsvp_note = case when p_patch ? 'rsvp_note' then left(coalesce(p_patch->>'rsvp_note', ''), 500) else rsvp_note end,
    email_status = case when p_patch->>'email_status' in ('none', 'sent', 'bounced') then p_patch->>'email_status' else email_status end,
    email_at = case when p_patch->>'email_status' in ('none', 'sent', 'bounced') then (case when p_patch->>'email_status' = 'none' then null else now() end) else email_at end,
    sms_status = case when p_patch->>'sms_status' in ('none', 'queued', 'sent', 'delivered', 'failed') then p_patch->>'sms_status' else sms_status end,
    sms_error = case when p_patch ? 'sms_error' then coalesce(p_patch->>'sms_error', '') else sms_error end
  where event_id = p_event and id = any(p_ids);
  get diagnostics n = row_count;
  -- Confirmed guests get their passes at once (also when staff add a pass to someone already confirmed).
  if p_patch->>'rsvp' = 'yes' or jsonb_typeof(p_patch->'passes') = 'array' then
    for gid in select id from inv.guests where event_id = p_event and id = any(p_ids) and rsvp = 'yes' loop perform inv.make_tickets(gid); end loop;
  end if;
  return n;
end $$;

create or replace function public.inv_guest_remove(p_event text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin perform inv.need_staff(); delete from inv.guests where event_id = p_event and id = p_id; end $$;

create or replace function public.inv_email_batch_add(p_event text, p_sent integer, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform inv.need_staff();
  insert into inv.email_batches (event_id, sent, note, by) values (p_event, greatest(coalesce(p_sent, 0), 0), left(coalesce(p_note, ''), 300), auth.uid());
end $$;

-- Every pass with its guest, for the scanner to work offline.
create or replace function public.inv_tickets_list(p_event text, p_offset integer default 0, p_limit integer default 1000) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  perform inv.need_staff();
  return coalesce((select json_agg(x order by x.id) from (
    select t.id, t.code, t.kind, t.guest_id, g.full_name, g.title, g.branch, g.category, g.rsvp, g.phone
    from inv.tickets t join inv.guests g on g.id = t.guest_id where t.event_id = p_event
    order by t.id offset greatest(p_offset, 0) limit least(greatest(p_limit, 1), 1000)) x), '[]'::json);
end $$;

create or replace function public.inv_scans_list(p_event text, p_offset integer default 0, p_limit integer default 1000) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  perform inv.need_staff();
  return coalesce((select json_agg(row_to_json(s) order by s.scanned_at, s.id) from (
    select * from inv.scans where event_id = p_event order by scanned_at, id offset greatest(p_offset, 0) limit least(greatest(p_limit, 1), 1000)) s), '[]'::json);
end $$;

-- 6. For the inv-sms server function only (service role): who to text, and recording the result.
create or replace function public.inv_sms_targets(p_event text, p_ids uuid[]) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'sms_text', (select sms_text from inv.events where id = p_event),
    'found', exists (select 1 from inv.events where id = p_event),
    'guests', coalesce((select json_agg(json_build_object('id', id, 'token', token, 'full_name', full_name, 'title', title, 'phone', phone))
                        from inv.guests where event_id = p_event and id = any(p_ids)), '[]'::json));
$$;
create or replace function public.inv_sms_mark(p_ids uuid[], p_status text, p_error text default '', p_ref text default '') returns void
language sql security definer set search_path = '' as $$
  update inv.guests set sms_status = p_status, sms_at = now(), sms_error = left(coalesce(p_error, ''), 300), sms_ref = left(coalesce(p_ref, ''), 120)
  where id = any(p_ids) and p_status in ('queued', 'sent', 'delivered', 'failed');
$$;

-- 7. Who may call what. Supabase gives new public functions to every web role by default, so each is set here.
revoke all on function
  public.inv_open(text), public.inv_answer(text, boolean, text), public.inv_scan(text, text, timestamptz, text), public.inv_stats(text),
  public.inv_portal_login(text, text), public.inv_portal_stats(text), public.inv_portal_guests(text), public.inv_portal_logout(text),
  public.inv_portal_set_user(text, text, text, text), public.inv_clear_scans(text),
  public.inv_event_get(text), public.inv_event_save(text, jsonb), public.inv_guests_list(text, integer, integer),
  public.inv_guests_add(text, jsonb), public.inv_guests_update(text, uuid[], jsonb), public.inv_guest_remove(text, uuid),
  public.inv_email_batch_add(text, integer, text), public.inv_tickets_list(text, integer, integer), public.inv_scans_list(text, integer, integer),
  public.inv_sms_targets(text, uuid[]), public.inv_sms_mark(uuid[], text, text, text)
from public, anon, authenticated;
-- Guests (no account) and the client portal (its own login).
grant execute on function public.inv_open(text), public.inv_answer(text, boolean, text),
  public.inv_portal_login(text, text), public.inv_portal_stats(text), public.inv_portal_guests(text), public.inv_portal_logout(text)
to anon, authenticated;
-- TMS staff (each function also checks for an office profile).
grant execute on function public.inv_scan(text, text, timestamptz, text), public.inv_stats(text), public.inv_portal_set_user(text, text, text, text),
  public.inv_clear_scans(text), public.inv_event_get(text), public.inv_event_save(text, jsonb), public.inv_guests_list(text, integer, integer),
  public.inv_guests_add(text, jsonb), public.inv_guests_update(text, uuid[], jsonb), public.inv_guest_remove(text, uuid),
  public.inv_email_batch_add(text, integer, text), public.inv_tickets_list(text, integer, integer), public.inv_scans_list(text, integer, integer)
to authenticated;
-- The SMS server function only.
grant execute on function public.inv_sms_targets(text, uuid[]), public.inv_sms_mark(uuid[], text, text, text) to service_role;

notify pgrst, 'reload schema';
