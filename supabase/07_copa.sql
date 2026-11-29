-- Rode UMA vez no painel do Supabase: SQL Editor > New query > cole tudo > Run.
-- Copa Vaquejada dos Bairros: placar de jogadores e de bairros. O público só enxerga nome (primeiro), bairro e pontos.

create table if not exists public.copa_scores (
  device     text primary key check (char_length(device) between 8 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name       text check (name is null or char_length(name) <= 24),
  hood       text not null check (char_length(hood) between 1 and 30),
  best       int  not null default 0 check (best between 0 and 1500),
  plays      int  not null default 0,
  hidden     boolean not null default false  -- para esconder um nome ofensivo: update public.copa_scores set hidden = true where name = '...';
);
create index if not exists copa_scores_hood on public.copa_scores (hood) where not hidden;
create index if not exists copa_scores_best on public.copa_scores (best desc) where not hidden;
alter table public.copa_scores enable row level security;
-- sem policies: só as funções abaixo mexem na tabela

create or replace function public.submit_copa_score(p_device text, p_name text, p_hood text, p_score int)
returns table(best int, rank bigint, players bigint)
language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_best int;
begin
  if p_device is null or char_length(p_device) < 8 or coalesce(char_length(btrim(p_hood)), 0) = 0 then
    raise exception 'dados inválidos';
  end if;
  v_name := left(btrim(coalesce(p_name, '')), 24);
  -- filtro básico de palavrão; o que passar, você esconde com "hidden"
  if v_name ~* '(porra|caralh|puta|viad[oa]|buceta|merda|fdp|cuz[aã]o|arrombad|piroca|pau no|vsf|vtnc)' then v_name := 'Vaqueiro'; end if;

  insert into public.copa_scores as c (device, name, hood, best, plays)
  values (p_device, v_name, left(btrim(p_hood), 30), greatest(0, least(1500, coalesce(p_score, 0))), 1)
  on conflict (device) do update set
    name = excluded.name, hood = excluded.hood, plays = c.plays + 1, updated_at = now(),
    -- no máximo um recorde novo a cada 12 s por aparelho (segura robô)
    best = case when c.updated_at < now() - interval '12 seconds' then greatest(c.best, excluded.best) else c.best end
  returning c.best into v_best;

  return query select v_best,
    1 + (select count(*) from public.copa_scores x where x.best > v_best and not x.hidden),
    (select count(*) from public.copa_scores x where x.best > 0 and not x.hidden);
end $$;
revoke execute on function public.submit_copa_score(text, text, text, int) from public;
grant execute on function public.submit_copa_score(text, text, text, int) to anon, authenticated;

create or replace function public.copa_hood_board()
returns table(hood text, players bigint, points bigint)
language sql stable security definer set search_path = '' as $$
  select c.hood, count(*)::bigint, sum(c.best)::bigint
  from public.copa_scores c where c.best > 0 and not c.hidden
  group by c.hood order by 3 desc, 1
$$;
revoke execute on function public.copa_hood_board() from public;
grant execute on function public.copa_hood_board() to anon, authenticated;

create or replace function public.copa_top(p_limit int default 10)
returns table(name text, hood text, best int)
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(c.name, ''), 'Vaqueiro'), c.hood, c.best
  from public.copa_scores c where c.best > 0 and not c.hidden
  order by c.best desc, c.updated_at limit greatest(1, least(coalesce(p_limit, 10), 50))
$$;
revoke execute on function public.copa_top(int) from public;
grant execute on function public.copa_top(int) to anon, authenticated;
