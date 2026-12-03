-- An app copy from before safe saves (no `op`) can't tell the database what it changed, so its changes would
-- overwrite newer data. Its changes to existing records are refused with a clear message: the person reopens the
-- app (getting the current version) and saves again. Server jobs (no signed-in user) are not affected.
create or replace function private.app_records_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare kept boolean := false;
begin
  if tg_op = 'INSERT' then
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
    elsif new.op is null and auth.uid() is not null and old.data is distinct from new.data then
      raise exception 'The app was updated · close it, open it again and redo your last change'
        using errcode = 'P0001';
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
