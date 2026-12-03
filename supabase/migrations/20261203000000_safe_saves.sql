-- Safe saves: nothing is silently overwritten any more.
-- 1. Every change and delete keeps the previous version in private.app_records_history (data can always be restored).
-- 2. The app sends what it saw before the change (`base`) and what kind of save it is (`op`):
--      'pos'  only the order changed  -> the stored data is kept as it is (a phone with an old copy can't roll it back)
--      'edit' a real change           -> merged with what others saved meanwhile (only the fields this person changed win)
--      'new'  a new record            -> if the number is already taken by someone else's record, that record is kept
-- 3. A request saved with the same number by a different person never replaces the existing one (older app versions).

create schema if not exists private;

create table if not exists private.app_records_history (
  hid bigint generated always as identity primary key,
  collection text not null,
  id text not null,
  data jsonb,
  position integer,
  changed_at timestamptz not null default now(),
  changed_by uuid,
  saved_by uuid,
  reason text not null           -- 'update' | 'delete' | 'collision' (a record that was kept out)
);
create index if not exists app_records_history_key on private.app_records_history (collection, id, changed_at desc);
revoke all on private.app_records_history from anon, authenticated;

alter table public.app_records add column if not exists base jsonb;
alter table public.app_records add column if not exists op text;

-- Three-way merge: what I changed (base -> mine) applied on top of what is stored now (theirs).
-- Objects merge key by key; lists of records with an `id` merge record by record; anything else: my change wins.
create or replace function private.jmerge(b jsonb, m jsonb, t jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare k text; r jsonb; v jsonb; mi jsonb; bi jsonb; ti jsonb; ids text[]; added jsonb;
begin
  if m is not distinct from b then return t; end if;          -- I changed nothing here
  if t is not distinct from b then return m; end if;          -- nobody else changed it
  if m is not distinct from t then return m; end if;
  if m is null then return t; end if;                         -- I removed it, someone changed it: keep theirs
  if t is null then return m; end if;                         -- someone removed it, I changed it: keep mine
  if jsonb_typeof(m) = 'object' and jsonb_typeof(t) = 'object' and coalesce(jsonb_typeof(b), 'object') = 'object' then
    r := '{}'::jsonb;
    for k in select x from jsonb_object_keys(m) x union select x from jsonb_object_keys(t) x union select x from jsonb_object_keys(coalesce(b, '{}'::jsonb)) x loop
      v := private.jmerge(b -> k, m -> k, t -> k);
      if v is not null then r := r || jsonb_build_object(k, v); end if;
    end loop;
    return r;
  end if;
  if jsonb_typeof(m) = 'array' and jsonb_typeof(t) = 'array' and coalesce(jsonb_typeof(b), 'array') = 'array'
     and not exists (select 1 from jsonb_array_elements(m || t || coalesce(b, '[]'::jsonb)) e
                     where jsonb_typeof(e) <> 'object' or (e ->> 'id') is null) then
    -- Records others added that I never saw go first (lists are newest first).
    select coalesce(jsonb_agg(e order by o), '[]'::jsonb) into added from jsonb_array_elements(t) with ordinality x(e, o)
      where not exists (select 1 from jsonb_array_elements(m) y where y ->> 'id' = e ->> 'id')
        and not exists (select 1 from jsonb_array_elements(coalesce(b, '[]'::jsonb)) y where y ->> 'id' = e ->> 'id');
    r := added;
    for mi in select e from jsonb_array_elements(m) e loop
      select e into bi from jsonb_array_elements(coalesce(b, '[]'::jsonb)) e where e ->> 'id' = mi ->> 'id' limit 1;
      select e into ti from jsonb_array_elements(t) e where e ->> 'id' = mi ->> 'id' limit 1;
      if bi is not null and ti is null then
        v := case when mi is not distinct from bi then null else mi end;   -- someone deleted it; keep only if I changed it
      else
        v := private.jmerge(bi, mi, ti);
      end if;
      if v is not null then r := r || jsonb_build_array(v); end if;
      bi := null; ti := null;
    end loop;
    -- Records I deleted that someone else changed meanwhile are kept.
    for ti in select e from jsonb_array_elements(t) e
              where exists (select 1 from jsonb_array_elements(coalesce(b, '[]'::jsonb)) y where y ->> 'id' = e ->> 'id' and y is distinct from e)
                and not exists (select 1 from jsonb_array_elements(m) y where y ->> 'id' = e ->> 'id') loop
      r := r || jsonb_build_array(ti);
    end loop;
    return r;
  end if;
  return m;
end $$;

create or replace function private.app_records_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare kept boolean := false;
begin
  if tg_op = 'INSERT' then
    -- An order-only save for a record that no longer exists must not bring it back.
    -- (When it still exists, the insert turns into the update below.)
    -- `base` and `op` must reach the update untouched: the upsert's update takes the values left here.
    if exists (select 1 from public.app_records r where r.collection = new.collection and r.id = new.id) then return new; end if;
    if new.op = 'pos' then return null; end if;
  else
    if new.op = 'pos' then
      new.data := old.data;
    elsif new.op = 'new' then
      kept := old.data is distinct from new.data;
    elsif new.op = 'edit' then
      if new.base is not null and old.data is distinct from new.base then
        new.data := private.jmerge(new.base, new.data, old.data);
      end if;
    elsif new.op is null and old.collection = 'reqs' and old.id <> '*'
          and (old.data ->> 'who' is distinct from new.data ->> 'who' or old.data ->> 'at' is distinct from new.data ->> 'at') then
      kept := true;   -- an older app version reused a request number: keep the existing request
    end if;
    if kept then
      insert into private.app_records_history (collection, id, data, position, changed_at, changed_by, saved_by, reason)
      values (new.collection, new.id, new.data, new.position, now(), auth.uid(), auth.uid(), 'collision');
      new.data := old.data;
      new.position := old.position;
    end if;
  end if;
  new.base := null;
  new.op := null;
  return new;
end $$;

create or replace function private.app_records_keep() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    insert into private.app_records_history (collection, id, data, position, changed_at, changed_by, saved_by, reason)
    values (old.collection, old.id, old.data, old.position, old.updated_at, old.updated_by, auth.uid(), 'delete');
    return old;
  end if;
  if old.data is distinct from new.data then
    insert into private.app_records_history (collection, id, data, position, changed_at, changed_by, saved_by, reason)
    values (old.collection, old.id, old.data, old.position, old.updated_at, old.updated_by, auth.uid(), 'update');
  end if;
  return new;
end $$;

-- Runs before app_records_touch (triggers fire in name order).
drop trigger if exists app_records_a_guard on public.app_records;
create trigger app_records_a_guard before insert or update on public.app_records
  for each row execute function private.app_records_guard();
drop trigger if exists app_records_keep on public.app_records;
create trigger app_records_keep after update or delete on public.app_records
  for each row execute function private.app_records_keep();

-- Restore helper for an administrator (SQL editor): the versions of one record, newest first.
create or replace function private.record_versions(c text, i text)
returns table (changed_at timestamptz, reason text, data jsonb)
language sql stable set search_path = '' as $$
  select changed_at, reason, data from private.app_records_history where collection = c and id = i order by changed_at desc
$$;
