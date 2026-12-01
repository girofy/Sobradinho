create or replace function public.viral_series(p_days int)
returns json
language sql stable security definer set search_path = '' as $fn$
  select coalesce(json_agg(s order by s.day), '[]'::json) from (
    select to_char(g.day, 'YYYY-MM-DD') as day,
      (select count(distinct device) from public.viral_events e where e.kind = 'open' and (e.created_at at time zone 'America/Bahia')::date = g.day) as open,
      (select count(*) from public.viral_events e where e.kind = 'share' and (e.created_at at time zone 'America/Bahia')::date = g.day) as share,
      (select count(*) from public.forro_pass p where (p.created_at at time zone 'America/Bahia')::date = g.day) as pass,
      (select count(distinct device) from public.viral_events e where e.kind = 'join' and (e.created_at at time zone 'America/Bahia')::date = g.day) as join
    from generate_series((now() at time zone 'America/Bahia')::date - (least(p_days, 14) - 1), (now() at time zone 'America/Bahia')::date, interval '1 day') as g(day)
  ) s
$fn$;
revoke execute on function public.viral_series(int) from public;

create or replace function public.viral_stats(p_days int default 7)
returns json
language plpgsql stable security definer set search_path = '' as $fn$
declare
  d int := greatest(1, least(coalesce(p_days, 7), 60));
  since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 7), 60)));
  v_active bigint; v_shares bigint; v_sharers bigint; v_arrivals bigint; v_joins bigint; v_passes bigint; v_cohort bigint; v_back bigint;
  today date := (now() at time zone 'America/Bahia')::date;
begin
  select count(distinct device) into v_active from public.viral_events where kind = 'open' and created_at >= since;
  select count(*), count(distinct device) into v_shares, v_sharers from public.viral_events where kind = 'share' and created_at >= since;
  select count(distinct device) into v_joins from public.viral_events where kind = 'join' and created_at >= since;
  select count(*) into v_passes from public.forro_pass where created_at >= since;
  select count(*) into v_arrivals from (select distinct on (device) device, ref, created_at from public.viral_events where kind = 'open' order by device, created_at) f
    where f.created_at >= since and f.ref is not null and f.ref <> left(replace(f.device, '-', ''), 10);
  with firsts as (select device, min((created_at at time zone 'America/Bahia')::date) as d0 from public.viral_events where kind = 'open' group by device),
  cohort as (select * from firsts where d0 >= today - d and d0 < today)
  select count(*), count(*) filter (where exists (select 1 from public.viral_events e where e.device = c.device and e.kind = 'open' and (e.created_at at time zone 'America/Bahia')::date = c.d0 + 1))
  into v_cohort, v_back from cohort c;
  return json_build_object('days', d, 'active', v_active, 'shares', v_shares, 'sharers', v_sharers, 'arrivals', v_arrivals, 'joins', v_joins, 'passes', v_passes,
    'd1', case when v_cohort > 0 then json_build_object('cohort', v_cohort, 'back', v_back) else null end, 'series', public.viral_series(d));
end $fn$;
revoke execute on function public.viral_stats(int) from public;
grant execute on function public.viral_stats(int) to anon, authenticated;
