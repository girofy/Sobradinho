-- Rode UMA vez no painel do Supabase: SQL Editor > New query > cole tudo > Run.
-- Cria: (1) medição dos 3 números, (2) Ingresso do Forró (passaporte) e (3) Placar dos bairros.
-- Nada aqui expõe quem fez o quê: o público só enxerga contagens.
-- Se não rodar, o app funciona igual; só some o placar e o painel fica vazio.

-- ---------- 1) Eventos de medição ----------
create table if not exists public.viral_events (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  device     text not null check (char_length(device) between 8 and 80),
  kind       text not null check (kind in ('open','share','vote_daily','pass','pass_open','quiz_done','join','game_play','game_done')),
  ref        text check (ref is null or char_length(ref) <= 12),
  src        text check (src is null or char_length(src) <= 30),
  hood       text check (hood is null or char_length(hood) <= 30),
  meta       jsonb
);
create index if not exists viral_events_kind_time on public.viral_events (kind, created_at);
create index if not exists viral_events_device on public.viral_events (device, created_at);
alter table public.viral_events enable row level security;
grant insert on public.viral_events to anon, authenticated;
drop policy if exists "qualquer um registra" on public.viral_events;
create policy "qualquer um registra" on public.viral_events for insert to anon, authenticated with check (true);
-- sem policy de select: ninguém lê as linhas pelo app, só as contagens da função viral_stats

-- ---------- 2) Ingresso do Forró ----------
create table if not exists public.forro_pass (
  device     text primary key check (char_length(device) between 8 and 80),
  seq        bigint generated always as identity,
  created_at timestamptz not null default now(),
  name       text check (name is null or char_length(name) <= 30),
  hood       text not null check (char_length(hood) between 1 and 30),
  days       int  not null default 7 check (days between 0 and 7),
  ref        text check (ref is null or char_length(ref) <= 12)
);
create index if not exists forro_pass_hood on public.forro_pass (hood);
alter table public.forro_pass enable row level security;
-- sem policies: só as funções abaixo mexem na tabela

create or replace function public.claim_forro_pass(p_device text, p_name text, p_hood text, p_days int, p_ref text)
returns table(seq bigint, total bigint)
language plpgsql security definer set search_path = '' as $$
declare
  v_seq bigint;
begin
  if p_device is null or char_length(p_device) < 8 or coalesce(char_length(p_hood), 0) = 0 then
    raise exception 'dados inválidos';
  end if;
  insert into public.forro_pass as f (device, name, hood, days, ref)
  values (p_device, left(btrim(coalesce(p_name, '')), 30), left(btrim(p_hood), 30), greatest(0, least(7, coalesce(p_days, 7))), nullif(left(coalesce(p_ref, ''), 12), ''))
  on conflict (device) do update
    set name = excluded.name, hood = excluded.hood, days = excluded.days
  returning f.seq into v_seq;
  return query select v_seq, (select count(*) from public.forro_pass);
end $$;
revoke execute on function public.claim_forro_pass(text, text, text, int, text) from public;
grant execute on function public.claim_forro_pass(text, text, text, int, text) to anon, authenticated;

-- ---------- 3) Placar dos bairros ----------
create or replace function public.hood_board()
returns table(hood text, passes bigint)
language sql stable security definer set search_path = '' as $$
  select f.hood, count(*)::bigint from public.forro_pass f group by f.hood order by 2 desc, 1
$$;
revoke execute on function public.hood_board() from public;
grant execute on function public.hood_board() to anon, authenticated;

-- ---------- 4) Painel: os 3 números ----------
-- Chame no navegador: seu-site/?painel=1
create or replace function public.viral_stats(p_days int default 7)
returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  d int := greatest(1, least(coalesce(p_days, 7), 60));
  since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 7), 60)));
  v_active bigint; v_shares bigint; v_sharers bigint; v_arrivals bigint; v_joins bigint; v_passes bigint;
  v_cohort bigint; v_back bigint; v_series json;
begin
  select count(distinct device) into v_active from public.viral_events where kind = 'open' and created_at >= since;
  select count(*), count(distinct device) into v_shares, v_sharers from public.viral_events where kind = 'share' and created_at >= since;
  select count(distinct device) into v_joins from public.viral_events where kind = 'join' and created_at >= since;
  select count(*) into v_passes from public.forro_pass where created_at >= since;

  -- chegou por link de outra pessoa (primeira visita do aparelho, com "quem mandou" diferente dele mesmo)
  select count(*) into v_arrivals from (
    select distinct on (device) device, ref, created_at
    from public.viral_events where kind = 'open' order by device, created_at
  ) f where f.created_at >= since and f.ref is not null and f.ref <> left(replace(f.device, '-', ''), 10);

  -- voltou no dia seguinte: quem abriu pela 1ª vez entre ontem-d e anteontem e abriu de novo no dia seguinte
  with firsts as (
    select device, min((created_at at time zone 'America/Bahia')::date) as d0
    from public.viral_events where kind = 'open' group by device
  ), cohort as (
    select * from firsts
    where d0 >= ((now() at time zone 'America/Bahia')::date - d) and d0 < (now() at time zone 'America/Bahia')::date
  )
  select count(*),
         count(*) filter (where exists (
           select 1 from public.viral_events e
           where e.device = c.device and e.kind = 'open' and (e.created_at at time zone 'America/Bahia')::date = c.d0 + 1))
  into v_cohort, v_back from cohort c;

  select coalesce(json_agg(s order by s.day), '[]'::json) into v_series from (
    select to_char(g.day, 'YYYY-MM-DD') as day,
      (select count(distinct device) from public.viral_events e where e.kind = 'open'  and (e.created_at at time zone 'America/Bahia')::date = g.day) as open,
      (select count(*)               from public.viral_events e where e.kind = 'share' and (e.created_at at time zone 'America/Bahia')::date = g.day) as share,
      (select count(*)               from public.forro_pass  p where (p.created_at at time zone 'America/Bahia')::date = g.day) as pass,
      (select count(distinct device) from public.viral_events e where e.kind = 'join'  and (e.created_at at time zone 'America/Bahia')::date = g.day) as join
    from generate_series((now() at time zone 'America/Bahia')::date - (least(d, 14) - 1), (now() at time zone 'America/Bahia')::date, interval '1 day') as g(day)
  ) s;

  return json_build_object(
    'days', d, 'active', v_active, 'shares', v_shares, 'sharers', v_sharers,
    'arrivals', v_arrivals, 'joins', v_joins, 'passes', v_passes,
    'd1', case when v_cohort > 0 then json_build_object('cohort', v_cohort, 'back', v_back) else null end,
    'series', v_series
  );
end $$;
revoke execute on function public.viral_stats(int) from public;
grant execute on function public.viral_stats(int) to anon, authenticated;
