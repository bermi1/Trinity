-- Each phone reports what it holds that is not on the server yet (its outbox): how many changes, a copy of
-- them, its app version and when it was last seen. Lets the office see every phone's state, and recover a
-- change from the copy if a phone never comes back online. A person can write only their own rows; nobody
-- reads them through the app (read with the service role / SQL).
create table if not exists public.device_status (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  device text not null,
  person_key text,
  waiting integer not null default 0,
  held jsonb not null default '[]'::jsonb,
  version text,
  seen_at timestamptz not null default now(),
  primary key (user_id, device)
);
alter table public.device_status enable row level security;
drop policy if exists device_status_insert_own on public.device_status;
create policy device_status_insert_own on public.device_status for insert to authenticated with check (user_id = auth.uid());
drop policy if exists device_status_update_own on public.device_status;
create policy device_status_update_own on public.device_status for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists device_status_select_own on public.device_status;
create policy device_status_select_own on public.device_status for select to authenticated using (user_id = auth.uid());
grant select, insert, update on public.device_status to authenticated;
