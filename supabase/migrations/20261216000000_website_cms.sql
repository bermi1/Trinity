-- Trinity Mark 360 · website CMS.
-- The public website reads its editable text and projects from public.site_content.
-- Anyone may read it; only admins, the CEO and the GM (can_manage_staff) may change it.
-- Photos for the website go in the public 'site-media' bucket, uploaded by the same people.
-- Safe to run again.

create table if not exists public.site_content (
  key text primary key check (key ~ '^[a-z0-9_-]{1,40}$'),
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.site_content enable row level security;

revoke all on public.site_content from anon, authenticated;
grant select on public.site_content to anon, authenticated;
grant insert, update on public.site_content to authenticated;

drop policy if exists "Anyone reads the website content" on public.site_content;
create policy "Anyone reads the website content" on public.site_content
  for select to anon, authenticated using (true);
drop policy if exists "Managers add website content" on public.site_content;
create policy "Managers add website content" on public.site_content
  for insert to authenticated with check ((select public.can_manage_staff()));
drop policy if exists "Managers edit website content" on public.site_content;
create policy "Managers edit website content" on public.site_content
  for update to authenticated using ((select public.can_manage_staff())) with check ((select public.can_manage_staff()));

create or replace function private.site_content_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists site_content_stamp on public.site_content;
create trigger site_content_stamp before insert or update on public.site_content
  for each row execute function private.site_content_stamp();

insert into public.site_content (key, content) values ('site', '{}'::jsonb) on conflict (key) do nothing;

-- Website photos: public to read, managers upload and replace.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

drop policy if exists "Anyone reads website photos" on storage.objects;
create policy "Anyone reads website photos" on storage.objects
  for select to anon, authenticated using (bucket_id = 'site-media');
drop policy if exists "Managers upload website photos" on storage.objects;
create policy "Managers upload website photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'site-media' and (select public.can_manage_staff()));
drop policy if exists "Managers replace website photos" on storage.objects;
create policy "Managers replace website photos" on storage.objects
  for update to authenticated using (bucket_id = 'site-media' and (select public.can_manage_staff()));
drop policy if exists "Managers remove website photos" on storage.objects;
create policy "Managers remove website photos" on storage.objects
  for delete to authenticated using (bucket_id = 'site-media' and (select public.can_manage_staff()));
