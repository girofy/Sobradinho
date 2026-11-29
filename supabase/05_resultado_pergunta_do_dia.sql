-- Rode UMA vez no painel do Supabase: SQL Editor > New query > cole tudo > Run.
-- Resultado da Pergunta do dia, por opção e por bairro. Só devolve contagens (nada de quem votou).
-- Liberado também para quem ainda não tem conta (anon): a pessoa vota na tela de entrada e já vê a cidade.
create or replace function public.get_daily_results(p_day text)
returns table(option_text text, hood text, votes bigint)
language sql stable security definer set search_path = '' as $$
  select v.option_text, coalesce(nullif(p.hood, ''), 'Sem bairro') as hood, count(*)::bigint as votes
  from public.daily_votes v
  left join public.profiles p on p.id = v.user_id
  where v.day::text = p_day
  group by 1, 2
$$;
revoke execute on function public.get_daily_results(text) from public;
grant execute on function public.get_daily_results(text) to anon, authenticated;
