create table if not exists public.viral_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  device text not null check (char_length(device) between 8 and 80),
  kind text not null check (kind in ('open','share','vote_daily','pass','pass_open','quiz_done','join','game_play','game_done')),
  ref text check (ref is null or char_length(ref) <= 12),
  src text check (src is null or char_length(src) <= 30),
  hood text check (hood is null or char_length(hood) <= 30),
  meta jsonb
);
create index if not exists viral_events_kind_time on public.viral_events (kind, created_at);
alter table public.viral_events enable row level security;
grant insert on public.viral_events to anon, authenticated;
drop policy if exists "qualquer um registra" on public.viral_events;
create policy "qualquer um registra" on public.viral_events for insert to anon, authenticated with check (true);

create table if not exists public.forro_pass (
  device text primary key check (char_length(device) between 8 and 80),
  seq bigint generated always as identity,
  created_at timestamptz not null default now(),
  name text check (name is null or char_length(name) <= 30),
  hood text not null check (char_length(hood) between 1 and 30),
  days int not null default 7 check (days between 0 and 7),
  ref text check (ref is null or char_length(ref) <= 12)
);
alter table public.forro_pass enable row level security;

create or replace function public.claim_forro_pass(p_device text, p_name text, p_hood text, p_days int, p_ref text)
returns table(seq bigint, total bigint)
language plpgsql security definer set search_path = '' as $fn$
declare v_seq bigint;
begin
  if p_device is null or char_length(p_device) < 8 or coalesce(char_length(p_hood), 0) = 0 then raise exception 'dados invalidos'; end if;
  insert into public.forro_pass as f (device, name, hood, days, ref)
  values (p_device, left(btrim(coalesce(p_name, '')), 30), left(btrim(p_hood), 30), greatest(0, least(7, coalesce(p_days, 7))), nullif(left(coalesce(p_ref, ''), 12), ''))
  on conflict (device) do update set name = excluded.name, hood = excluded.hood, days = excluded.days
  returning f.seq into v_seq;
  return query select v_seq, (select count(*) from public.forro_pass);
end $fn$;
revoke execute on function public.claim_forro_pass(text, text, text, int, text) from public;
grant execute on function public.claim_forro_pass(text, text, text, int, text) to anon, authenticated;

create or replace function public.hood_board()
returns table(hood text, passes bigint)
language sql stable security definer set search_path = '' as $fn$
  select f.hood, count(*)::bigint from public.forro_pass f group by f.hood order by 2 desc, 1
$fn$;
revoke execute on function public.hood_board() from public;
grant execute on function public.hood_board() to anon, authenticated;
