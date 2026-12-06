-- Invitation events (RSVP): an invited guest list, a secret personal link per guest, passes (one QR each) for each
-- part of the event, scans at the doors, and a read-only client portal with its own login.
-- Separate from the open-registration tables (events, event_registrations): those keep working as before.
--
-- Who can do what:
--   guest (no account)  : only through inv_open / inv_answer with their own secret link token
--   TMS staff (office)  : signed in with an office account (has a profile): read and manage everything here, scan
--   client portal       : its own username/password (inv_portal_users), never a Supabase account, so it can never
--                         reach office data; it only calls inv_portal_* functions, read-only, for its own event

create table if not exists public.inv_events (
  id text primary key,
  client text not null default '',
  title text not null,
  subtitle text not null default '',
  tagline text not null default '',
  venue text not null default '',
  dates text not null default '',
  -- The passes of the event: [{kind, label, sub, venue, days: ['2026-12-11', ...], time}]
  passes jsonb not null default '[]',
  sms_text text not null default '',
  open boolean not null default true,
  -- Rehearsal: a dry run before the event accepts scans on any day; turn it off before the doors open.
  rehearsal boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.inv_guests (
  id uuid primary key default gen_random_uuid(),
  event_id text not null references public.inv_events(id) on delete cascade,
  token text not null unique,
  full_name text not null check (char_length(full_name) between 2 and 160),
  title text not null default '',
  phone text not null default '',
  email text not null default '',
  org text not null default '',
  branch text not null default '',
  zone text not null default '',
  category text not null default '',
  passes text[] not null default '{}',
  rsvp text not null default 'pending' check (rsvp in ('pending', 'yes', 'no')),
  rsvp_at timestamptz,
  rsvp_note text not null default '',
  opened_at timestamptz,
  sms_status text not null default 'none' check (sms_status in ('none', 'queued', 'sent', 'delivered', 'failed')),
  sms_at timestamptz,
  sms_ref text not null default '',
  sms_error text not null default '',
  email_status text not null default 'none' check (email_status in ('none', 'sent', 'bounced')),
  email_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists inv_guests_event on public.inv_guests (event_id);

-- One pass (QR) per guest per part of the event; made when the guest confirms.
create table if not exists public.inv_tickets (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references public.inv_guests(id) on delete cascade,
  event_id text not null references public.inv_events(id) on delete cascade,
  kind text not null,
  code text not null unique,
  created_at timestamptz not null default now(),
  unique (guest_id, kind)
);

-- A pass is let in once per day (a two-day conference is scanned each day).
create table if not exists public.inv_scans (
  id bigserial primary key,
  ticket_id uuid not null references public.inv_tickets(id) on delete cascade,
  guest_id uuid not null references public.inv_guests(id) on delete cascade,
  event_id text not null,
  kind text not null,
  day date not null,
  scanned_at timestamptz not null default now(),
  scanned_by uuid,
  device text not null default '',
  unique (ticket_id, day)
);
create index if not exists inv_scans_event on public.inv_scans (event_id, kind, day);

-- Client portal accounts (not Supabase accounts) and their sessions.
create table if not exists public.inv_portal_users (
  id uuid primary key default gen_random_uuid(),
  event_id text not null references public.inv_events(id) on delete cascade,
  username text not null unique,
  pass_hash text not null,
  name text not null default '',
  failed integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.inv_portal_sessions (
  token_hash text primary key,
  user_id uuid not null references public.inv_portal_users(id) on delete cascade,
  expires_at timestamptz not null
);

-- Emails sent by mail merge are counted by hand (no email service connected): batches, plus per-guest marks.
create table if not exists public.inv_email_batches (
  id bigserial primary key,
  event_id text not null references public.inv_events(id) on delete cascade,
  sent integer not null default 0,
  note text not null default '',
  at timestamptz not null default now(),
  by uuid
);

alter table public.inv_events enable row level security;
alter table public.inv_guests enable row level security;
alter table public.inv_tickets enable row level security;
alter table public.inv_scans enable row level security;
alter table public.inv_portal_users enable row level security;
alter table public.inv_portal_sessions enable row level security;
alter table public.inv_email_batches enable row level security;

-- TMS staff: a signed-in office account (every office account has a profile).
create or replace function public.inv_is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where user_id = auth.uid());
$$;
revoke all on function public.inv_is_staff() from public;
grant execute on function public.inv_is_staff() to authenticated;

do $$ declare t text; begin
  foreach t in array array['inv_events', 'inv_guests', 'inv_tickets', 'inv_scans', 'inv_email_batches'] loop
    execute format('drop policy if exists %I on public.%I', t || '_staff', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select public.inv_is_staff())) with check ((select public.inv_is_staff()))', t || '_staff', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
grant usage on sequence public.inv_scans_id_seq, public.inv_email_batches_id_seq to authenticated;
-- Portal accounts and sessions: no direct access for anyone; only the functions below.
revoke all on public.inv_portal_users, public.inv_portal_sessions from anon, authenticated;

create or replace function private.inv_rand(n integer) returns text
language sql volatile set search_path = '' as $$
  -- Letters and digits without look-alikes (0/O, 1/l/I).
  select string_agg(substr('23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ', 1 + (get_byte(b, i) % 56), 1), '')
  from (select extensions.gen_random_bytes(n) b) x, generate_series(0, n - 1) i;
$$;

-- New guests get their secret link token automatically.
create or replace function private.inv_guest_defaults() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.token is null or new.token = '' then
    loop
      new.token := private.inv_rand(10);
      exit when not exists (select 1 from public.inv_guests where token = new.token);
    end loop;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists inv_guests_defaults on public.inv_guests;
create trigger inv_guests_defaults before insert or update on public.inv_guests for each row execute function private.inv_guest_defaults();
alter table public.inv_guests alter column token set default '';

-- The local day at the venue (East Africa Time).
create or replace function private.inv_day(t timestamptz) returns date
language sql immutable set search_path = '' as $$ select (t at time zone 'Africa/Dar_es_Salaam')::date; $$;

-- What a guest sees on their personal page (public, by secret token). Marks the link as opened.
create or replace function public.inv_open(p_token text) returns json
language plpgsql security definer set search_path = '' as $$
declare g public.inv_guests%rowtype; ev public.inv_events%rowtype;
begin
  select * into g from public.inv_guests where token = p_token;
  if not found then raise exception 'Invitation not found'; end if;
  select * into ev from public.inv_events where id = g.event_id;
  if g.opened_at is null then update public.inv_guests set opened_at = now() where id = g.id; end if;
  return json_build_object(
    'guest', json_build_object('full_name', g.full_name, 'title', g.title, 'org', g.org, 'branch', g.branch, 'category', g.category,
                               'rsvp', g.rsvp, 'rsvp_at', g.rsvp_at, 'passes', g.passes),
    'event', json_build_object('id', ev.id, 'client', ev.client, 'title', ev.title, 'subtitle', ev.subtitle, 'tagline', ev.tagline,
                               'venue', ev.venue, 'dates', ev.dates, 'passes', ev.passes, 'open', ev.open),
    'tickets', case when g.rsvp = 'yes' then coalesce((select json_agg(json_build_object('kind', t.kind, 'code', t.code) order by t.created_at, t.kind) from public.inv_tickets t where t.guest_id = g.id), '[]'::json) else '[]'::json end
  );
end $$;

-- The guest answers: yes makes their passes (one QR per part they are invited to); no keeps any passes but they
-- stop working at the door (the scan checks the answer). They can change their answer while the event is open.
create or replace function public.inv_answer(p_token text, p_yes boolean, p_note text default '') returns json
language plpgsql security definer set search_path = '' as $$
declare g public.inv_guests%rowtype; ev public.inv_events%rowtype; k text; c text;
begin
  select * into g from public.inv_guests where token = p_token for update;
  if not found then raise exception 'Invitation not found'; end if;
  select * into ev from public.inv_events where id = g.event_id;
  if not ev.open then raise exception 'Reservations are closed'; end if;
  update public.inv_guests set rsvp = case when p_yes then 'yes' else 'no' end, rsvp_at = now(),
    rsvp_note = left(coalesce(p_note, ''), 500), opened_at = coalesce(opened_at, now()) where id = g.id;
  if p_yes then
    foreach k in array g.passes loop
      if not exists (select 1 from public.inv_tickets where guest_id = g.id and kind = k) then
        loop
          c := private.inv_rand(12);
          exit when not exists (select 1 from public.inv_tickets where code = c);
        end loop;
        insert into public.inv_tickets (guest_id, event_id, kind, code) values (g.id, g.event_id, k, c);
      end if;
    end loop;
  end if;
  return public.inv_open(p_token);
end $$;

revoke all on function public.inv_open(text), public.inv_answer(text, boolean, text) from public;
grant execute on function public.inv_open(text), public.inv_answer(text, boolean, text) to anon, authenticated;

-- A scan at the door (TMS staff). p_kind: the pass this door takes (null = any). p_at: when an offline scanner saw
-- it (synced later); within two days of now. Results: ok, already, wrong_pass, wrong_day, not_confirmed, unknown.
create or replace function public.inv_scan(p_code text, p_kind text default null, p_at timestamptz default null, p_device text default '') returns json
language plpgsql security definer set search_path = '' as $$
declare t public.inv_tickets%rowtype; g public.inv_guests%rowtype; ev public.inv_events%rowtype; at timestamptz; d date; s public.inv_scans%rowtype; days jsonb; v_code text;
begin
  if not public.inv_is_staff() then raise exception 'Only TMS staff can scan'; end if;
  v_code := regexp_replace(coalesce(p_code, ''), '^TMS1:', '');
  at := coalesce(p_at, now());
  if at > now() + interval '10 minutes' or at < now() - interval '2 days' then at := now(); end if;
  d := private.inv_day(at);
  select * into t from public.inv_tickets where code = v_code;
  if not found then return json_build_object('result', 'unknown'); end if;
  select * into g from public.inv_guests where id = t.guest_id;
  select * into ev from public.inv_events where id = t.event_id;
  if g.rsvp <> 'yes' then return json_build_object('result', 'not_confirmed', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind); end if;
  if p_kind is not null and p_kind <> '' and t.kind <> p_kind then
    return json_build_object('result', 'wrong_pass', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind);
  end if;
  -- Rehearsal (dry run before the event): any day is accepted.
  if not ev.rehearsal then
    select p->'days' into days from jsonb_array_elements(ev.passes) p where p->>'kind' = t.kind;
    if days is not null and jsonb_array_length(days) > 0 and not (days ? d::text) then
      return json_build_object('result', 'wrong_day', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'day', d);
    end if;
  end if;
  insert into public.inv_scans (ticket_id, guest_id, event_id, kind, day, scanned_at, scanned_by, device)
  values (t.id, g.id, t.event_id, t.kind, d, at, auth.uid(), left(coalesce(p_device, ''), 80))
  on conflict (ticket_id, day) do nothing returning * into s;
  if s.id is null then
    select * into s from public.inv_scans where ticket_id = t.id and day = d;
    return json_build_object('result', 'already', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'at', s.scanned_at, 'branch', g.branch);
  end if;
  return json_build_object('result', 'ok', 'full_name', g.full_name, 'title', g.title, 'kind', t.kind, 'at', s.scanned_at, 'branch', g.branch, 'category', g.category);
end $$;
revoke all on function public.inv_scan(text, text, timestamptz, text) from public;
grant execute on function public.inv_scan(text, text, timestamptz, text) to authenticated;

-- The numbers of an event (staff and portal use the same figures).
create or replace function private.inv_stats(p_event text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'invited', (select count(*) from public.inv_guests where event_id = p_event),
    'yes', (select count(*) from public.inv_guests where event_id = p_event and rsvp = 'yes'),
    'no', (select count(*) from public.inv_guests where event_id = p_event and rsvp = 'no'),
    'pending', (select count(*) from public.inv_guests where event_id = p_event and rsvp = 'pending'),
    'opened', (select count(*) from public.inv_guests where event_id = p_event and opened_at is not null),
    'sms', (select json_object_agg(sms_status, n) from (select sms_status, count(*) n from public.inv_guests where event_id = p_event group by 1) x),
    'email_marked', (select count(*) from public.inv_guests where event_id = p_event and email_status = 'sent'),
    'email_bounced', (select count(*) from public.inv_guests where event_id = p_event and email_status = 'bounced'),
    'email_batches', (select coalesce(sum(sent), 0) from public.inv_email_batches where event_id = p_event),
    'has_email', (select count(*) from public.inv_guests where event_id = p_event and email <> ''),
    'has_phone', (select count(*) from public.inv_guests where event_id = p_event and phone <> ''),
    'scans', (select coalesce(json_agg(json_build_object('kind', kind, 'day', day, 'n', n) order by day, kind), '[]'::json) from (select kind, day, count(*) n from public.inv_scans where event_id = p_event group by 1, 2) x),
    'tickets', (select coalesce(json_object_agg(kind, n), '{}'::json) from (select kind, count(*) n from public.inv_tickets t join public.inv_guests g on g.id = t.guest_id where t.event_id = p_event and g.rsvp = 'yes' group by 1) x),
    'at', now()
  );
$$;
create or replace function public.inv_stats(p_event text) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.inv_is_staff() then raise exception 'Not allowed'; end if;
  return private.inv_stats(p_event);
end $$;
revoke all on function public.inv_stats(text) from public;
grant execute on function public.inv_stats(text) to authenticated;

-- Client portal: sign in (username + password) gives a session token for 12 hours. Ten wrong passwords lock the
-- account for 15 minutes.
create or replace function public.inv_portal_login(p_username text, p_password text) returns json
language plpgsql security definer set search_path = '' as $$
declare u public.inv_portal_users%rowtype; tok text; ev public.inv_events%rowtype;
begin
  select * into u from public.inv_portal_users where username = lower(trim(coalesce(p_username, '')));
  if not found then perform pg_sleep(0.4); raise exception 'Wrong username or password'; end if;
  if u.locked_until is not null and u.locked_until > now() then raise exception 'Too many tries · wait 15 minutes'; end if;
  if u.pass_hash <> extensions.crypt(coalesce(p_password, ''), u.pass_hash) then
    update public.inv_portal_users set failed = failed + 1, locked_until = case when failed + 1 >= 10 then now() + interval '15 minutes' end where id = u.id;
    raise exception 'Wrong username or password';
  end if;
  update public.inv_portal_users set failed = 0, locked_until = null where id = u.id;
  delete from public.inv_portal_sessions where expires_at < now();
  tok := private.inv_rand(40);
  insert into public.inv_portal_sessions (token_hash, user_id, expires_at) values (encode(extensions.digest(tok, 'sha256'), 'hex'), u.id, now() + interval '12 hours');
  select * into ev from public.inv_events where id = u.event_id;
  return json_build_object('session', tok, 'name', u.name, 'event', json_build_object('id', ev.id, 'client', ev.client, 'title', ev.title, 'subtitle', ev.subtitle, 'venue', ev.venue, 'dates', ev.dates, 'passes', ev.passes));
end $$;

create or replace function private.inv_portal_event(p_session text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare e text;
begin
  select u.event_id into e from public.inv_portal_sessions s join public.inv_portal_users u on u.id = s.user_id
  where s.token_hash = encode(extensions.digest(coalesce(p_session, ''), 'sha256'), 'hex') and s.expires_at > now();
  if e is null then raise exception 'Signed out · sign in again'; end if;
  return e;
end $$;

create or replace function public.inv_portal_stats(p_session text) returns json
language plpgsql stable security definer set search_path = '' as $$
begin return private.inv_stats(private.inv_portal_event(p_session)); end $$;

-- The guest list for the portal, with each guest's answer, messages and check-ins.
create or replace function public.inv_portal_guests(p_session text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare e text := private.inv_portal_event(p_session);
begin
  return coalesce((select json_agg(json_build_object(
    'id', g.id, 'full_name', g.full_name, 'title', g.title, 'phone', g.phone, 'email', g.email, 'org', g.org, 'branch', g.branch, 'zone', g.zone,
    'category', g.category, 'passes', g.passes, 'rsvp', g.rsvp, 'rsvp_at', g.rsvp_at, 'opened', g.opened_at is not null,
    'sms', g.sms_status, 'sms_at', g.sms_at, 'email_status', g.email_status, 'email_at', g.email_at,
    'scans', (select coalesce(json_agg(json_build_object('kind', s.kind, 'day', s.day, 'at', s.scanned_at) order by s.scanned_at), '[]'::json) from public.inv_scans s where s.guest_id = g.id)
  ) order by g.full_name) from public.inv_guests g where g.event_id = e), '[]'::json);
end $$;

create or replace function public.inv_portal_logout(p_session text) returns void
language sql security definer set search_path = '' as $$
  delete from public.inv_portal_sessions where token_hash = encode(extensions.digest(coalesce(p_session, ''), 'sha256'), 'hex');
$$;

revoke all on function public.inv_portal_login(text, text), public.inv_portal_stats(text), public.inv_portal_guests(text), public.inv_portal_logout(text) from public;
grant execute on function public.inv_portal_login(text, text), public.inv_portal_stats(text), public.inv_portal_guests(text), public.inv_portal_logout(text) to anon, authenticated;

-- TMS staff create or reset a portal account.
create or replace function public.inv_portal_set_user(p_event text, p_username text, p_password text, p_name text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.inv_is_staff() then raise exception 'Not allowed'; end if;
  if char_length(coalesce(p_password, '')) < 8 then raise exception 'Password: at least 8 characters'; end if;
  insert into public.inv_portal_users (event_id, username, pass_hash, name)
  values (p_event, lower(trim(p_username)), extensions.crypt(p_password, extensions.gen_salt('bf')), coalesce(p_name, ''))
  on conflict (username) do update set pass_hash = excluded.pass_hash, name = excluded.name, event_id = excluded.event_id, failed = 0, locked_until = null;
  delete from public.inv_portal_sessions where user_id = (select id from public.inv_portal_users where username = lower(trim(p_username)));
end $$;
revoke all on function public.inv_portal_set_user(text, text, text, text) from public;
grant execute on function public.inv_portal_set_user(text, text, text, text) to authenticated;

insert into public.inv_events (id, client, title, subtitle, tagline, venue, dates, passes, sms_text)
values ('crdb-bmc-2026', 'CRDB Bank', 'Branch Managers Conference 2026', 'CRDB NI MIMI', 'One Team · One Ambition · One Future',
  'Arusha, Tanzania', '11 – 12 December 2026',
  '[{"kind":"conference","label":"Branch Managers Conference","sub":"Main Hall · Mt. Meru Conference Centre","venue":"Mt. Meru Hotel, Arusha","days":["2026-12-11","2026-12-12"],"time":""},
    {"kind":"cocktail","label":"Cocktail Party","sub":"The Hub","venue":"The Hub, Arusha","days":["2026-12-12"],"time":""}]',
  'Dear {name}, CRDB Bank invites you to the Branch Managers Conference 2026, 11-12 Dec, Arusha. Please confirm your attendance: {link}')
on conflict (id) do nothing;

create or replace function public.inv_clear_scans(p_event text) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not public.inv_is_staff() then raise exception 'Not allowed'; end if;
  delete from public.inv_scans where event_id = p_event; get diagnostics n = row_count; return n;
end $$;
revoke all on function public.inv_clear_scans(text) from public;
grant execute on function public.inv_clear_scans(text) to authenticated;
