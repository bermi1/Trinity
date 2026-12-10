-- Live attendance screen ("who is in the house") for the venue screens: regional zones, Burundi and DR Congo, and branches only.
-- Public link, but it needs the event's secret screen key, and it returns counts only: no names, phones or tokens.
alter table inv.events add column if not exists live_key text;
update inv.events set live_key = inv.rand(24) where live_key is null;

create or replace function public.inv_live(p_event text, p_key text, p_kind text default 'conference') returns json
language plpgsql stable security definer set search_path = '' as $$
declare ev inv.events%rowtype; d date := (now() at time zone 'Africa/Dar_es_Salaam')::date; k text := coalesce(nullif(p_kind, ''), 'conference');
begin
  select * into ev from inv.events where id = p_event;
  if not found or ev.live_key is null or coalesce(p_key, '') <> ev.live_key then perform pg_sleep(0.3); raise exception 'Not allowed'; end if;
  if k !~ '^[a-z]{1,20}$' then raise exception 'Not allowed'; end if;
  return (
    with g as (
      select x.id, x.rsvp,
        case when x.org ~* 'burundi' or x.branch ~* 'burundi' or x.zone ~* 'burundi' then 'Burundi'
             when x.org ~* '\m(drc|congo)\M' or x.branch ~* '\mdrc\M' or x.zone ~* '\m(drc|congo)\M' then 'DR Congo'
             when x.zone ilike 'dar%' then 'Dar es Salaam'
             when x.zone ~* '^(central|coastal|highland|lake|northern|southern|western) zone$' then initcap(split_part(x.zone, ' ', 1))
             when x.zone in ('', 'Head Office', 'Tanzania Head Office') then 'Head Office'
             else 'Subsidiaries' end as grp,
        (x.category ilike '%branch manager%') as bm,
        lower(trim(coalesce(x.branch, ''))) as br,
        (x.zone ~* '^(dar|central|coastal|highland|lake|northern|southern|western)' or (x.org || ' ' || x.branch || ' ' || x.zone) ~* 'burundi|\m(drc|congo)\M') as zone
      from inv.guests x where x.event_id = p_event and not coalesce(x.demo, false)
    ), s as (
      select guest_id, min(scanned_at) at from inv.scans where event_id = p_event and kind = k and day = d group by guest_id
    ), j as (select g.*, s.at from g left join s on s.guest_id = g.id)
    select json_build_object(
      'title', ev.title, 'client', ev.client, 'venue', ev.venue, 'day', d, 'kind', k, 'at', now(),
      'invited', (select count(*) from j), 'confirmed', (select count(*) from j where rsvp = 'yes'), 'in', (select count(*) from j where at is not null),
      'bm', json_build_object('confirmed', (select count(*) from j where bm and rsvp = 'yes'), 'in', (select count(*) from j where bm and at is not null)),
      'branches', json_build_object('confirmed', (select count(distinct br) from j where zone and br <> '' and rsvp = 'yes'), 'in', (select count(distinct br) from j where zone and br <> '' and at is not null)),
      'groups', (select coalesce(json_agg(r order by r.grp), '[]') from (select grp, count(*) filter (where rsvp = 'yes') confirmed, count(at) "in",
                 count(*) filter (where bm and rsvp = 'yes') bm_confirmed, count(*) filter (where bm and at is not null) bm_in from j where zone group by grp) r),
      'recent', (select coalesce(json_agg(json_build_object('grp', grp, 'at', at) order by at desc), '[]') from (select grp, at from j where zone and at is not null order by at desc limit 12) r),
      'hours', (select coalesce(json_agg(json_build_object('h', h, 'n', n) order by h), '[]') from (select extract(hour from at at time zone 'Africa/Dar_es_Salaam')::int h, count(*) n from j where at is not null group by 1) r)
    ));
end $$;
revoke all on function public.inv_live(text, text, text) from public;
grant execute on function public.inv_live(text, text, text) to anon, authenticated;
