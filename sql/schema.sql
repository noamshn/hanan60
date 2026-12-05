-- NOTE: what actually runs in the database differs from this original draft. It was applied as migrations
-- bday_quiz_tables, bday_quiz_fn_players, bday_quiz_fn_admin_host:
--   * bday_questions has an extra column "removed boolean not null default false"; every query filters "not removed".
--   * bday_admin_delete was replaced by bday_admin_remove (hides a question instead of deleting it).
--   * the revoke/grant block at the end was not applied (functions keep the default PUBLIC execute).
-- Birthday quiz (Kahoot-style) for Hanan's 60th. Supabase project "Supermarkets"; every object is prefixed bday_.
-- Browsers may only READ bday_game and bday_players. Every write goes through the SECURITY DEFINER functions below;
-- host/admin functions require the PIN stored in bday_admin (set separately, never in this file).

create table public.bday_admin (
  id int primary key default 1 check (id = 1),
  pin text not null
);

create table public.bday_questions (
  id bigint generated always as identity primary key,
  ord int not null default 0,
  text text not null check (length(text) between 1 and 300),
  a1 text not null check (length(a1) between 1 and 120),
  a2 text not null check (length(a2) between 1 and 120),
  a3 text not null check (length(a3) between 1 and 120),
  a4 text not null check (length(a4) between 1 and 120),
  correct int not null check (correct between 1 and 4),
  time_limit int not null default 20 check (time_limit between 5 and 120),
  created_at timestamptz not null default now()
);

create table public.bday_game (
  id int primary key default 1 check (id = 1),
  game_no int not null default 1,
  phase text not null default 'lobby' check (phase in ('lobby','question','reveal','leaderboard','final')),
  q_index int not null default -1,
  q_count int not null default 0,
  q_id bigint,
  q_text text, a1 text, a2 text, a3 text, a4 text,
  time_limit int,
  correct int,               -- stays null until the host reveals
  started_at timestamptz,
  deadline timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.bday_game default values;

create table public.bday_players (
  id uuid primary key default gen_random_uuid(),
  game_no int not null,
  name text not null check (length(name) between 1 and 24),
  emoji text not null default '🙂' check (length(emoji) <= 16),
  score int not null default 0,
  last_points int not null default 0,
  last_correct boolean,
  joined_at timestamptz not null default now()
);
create index bday_players_game_idx on public.bday_players(game_no);

create table public.bday_answers (
  player_id uuid not null references public.bday_players(id) on delete cascade,
  game_no int not null,
  q_index int not null,
  choice int not null check (choice between 1 and 4),
  answered_at timestamptz not null default clock_timestamp(),
  primary key (player_id, q_index)
);

alter table public.bday_admin     enable row level security;
alter table public.bday_questions enable row level security;
alter table public.bday_game      enable row level security;
alter table public.bday_players   enable row level security;
alter table public.bday_answers   enable row level security;

create policy bday_game_read    on public.bday_game    for select to anon, authenticated using (true);
create policy bday_players_read on public.bday_players for select to anon, authenticated using (true);

alter publication supabase_realtime add table public.bday_game, public.bday_players;

create or replace function public.bday_check(p_pin text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from bday_admin where pin = p_pin) then
    perform pg_sleep(1);
    raise exception 'bad pin' using errcode = '28000';
  end if;
end $$;

create or replace function public.bday_server_now() returns timestamptz
language sql stable as $$ select clock_timestamp() $$;

create or replace function public.bday_host_login(p_pin text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from bday_admin where pin = p_pin) then return true; end if;
  perform pg_sleep(1);
  return false;
end $$;

create or replace function public.bday_join(p_name text, p_emoji text) returns uuid
language plpgsql security definer set search_path = public as $$
declare gm bday_game; pid uuid; n text := btrim(coalesce(p_name, ''));
begin
  select * into gm from bday_game where id = 1;
  if gm.phase = 'final' then raise exception 'game over'; end if;
  if n = '' then raise exception 'name required'; end if;
  if (select count(*) from bday_players where game_no = gm.game_no) >= 150 then raise exception 'game full'; end if;
  insert into bday_players(game_no, name, emoji)
  values (gm.game_no, left(n, 24), left(coalesce(nullif(btrim(p_emoji), ''), '🙂'), 16))
  returning id into pid;
  return pid;
end $$;

create or replace function public.bday_answer(p_player uuid, p_choice int) returns text
language plpgsql security definer set search_path = public as $$
declare gm bday_game; pl bday_players;
begin
  select * into gm from bday_game where id = 1;
  select * into pl from bday_players where id = p_player;
  if pl.id is null or pl.game_no <> gm.game_no then return 'unknown'; end if;
  if gm.phase <> 'question' then return 'closed'; end if;
  if clock_timestamp() > gm.deadline + interval '1 second' then return 'late'; end if;
  if p_choice is null or p_choice not between 1 and 4 then return 'bad'; end if;
  insert into bday_answers(player_id, game_no, q_index, choice)
  values (p_player, gm.game_no, gm.q_index, p_choice)
  on conflict do nothing;
  if not found then return 'already'; end if;
  return 'ok';
end $$;

create or replace function public.bday_admin_list(p_pin text) returns setof public.bday_questions
language plpgsql security definer set search_path = public as $$
begin
  perform bday_check(p_pin);
  return query select * from bday_questions order by ord, id;
end $$;

create or replace function public.bday_admin_save(p_pin text, p_id bigint, p_text text, p_a1 text, p_a2 text, p_a3 text, p_a4 text,
                                                  p_correct int, p_time_limit int, p_ord int) returns bigint
language plpgsql security definer set search_path = public as $$
declare rid bigint;
begin
  perform bday_check(p_pin);
  if p_id is null then
    insert into bday_questions(ord, text, a1, a2, a3, a4, correct, time_limit)
    values (coalesce(p_ord, (select coalesce(max(ord), 0) + 1 from bday_questions)),
            btrim(p_text), btrim(p_a1), btrim(p_a2), btrim(p_a3), btrim(p_a4), p_correct, coalesce(p_time_limit, 20))
    returning id into rid;
  else
    update bday_questions set ord = coalesce(p_ord, ord), text = btrim(p_text), a1 = btrim(p_a1), a2 = btrim(p_a2),
           a3 = btrim(p_a3), a4 = btrim(p_a4), correct = p_correct, time_limit = coalesce(p_time_limit, time_limit)
    where id = p_id returning id into rid;
  end if;
  update bday_game set q_count = (select count(*) from bday_questions) where id = 1 and phase = 'lobby';
  return rid;
end $$;

create or replace function public.bday_admin_delete(p_pin text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform bday_check(p_pin);
  delete from bday_questions where id = p_id;
  update bday_game set q_count = (select count(*) from bday_questions) where id = 1 and phase = 'lobby';
end $$;

create or replace function public.bday_host_reset(p_pin text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform bday_check(p_pin);
  update bday_game set game_no = game_no + 1, phase = 'lobby', q_index = -1,
         q_count = (select count(*) from bday_questions), q_id = null,
         q_text = null, a1 = null, a2 = null, a3 = null, a4 = null, time_limit = null, correct = null,
         started_at = null, deadline = null, updated_at = clock_timestamp()
  where id = 1;
end $$;

create or replace function public.bday_host_question(p_pin text, p_index int) returns void
language plpgsql security definer set search_path = public as $$
declare q bday_questions; total int; t timestamptz := clock_timestamp();
begin
  perform bday_check(p_pin);
  select count(*) into total from bday_questions;
  if p_index < 0 or p_index >= total then raise exception 'no such question'; end if;
  select * into q from bday_questions order by ord, id offset p_index limit 1;
  update bday_game set phase = 'question', q_index = p_index, q_count = total, q_id = q.id,
         q_text = q.text, a1 = q.a1, a2 = q.a2, a3 = q.a3, a4 = q.a4, time_limit = q.time_limit,
         correct = null, started_at = t, deadline = t + make_interval(secs => q.time_limit), updated_at = t
  where id = 1;
end $$;

create or replace function public.bday_host_reveal(p_pin text) returns void
language plpgsql security definer set search_path = public as $$
declare gm bday_game; c int;
begin
  perform bday_check(p_pin);
  select * into gm from bday_game where id = 1 for update;
  if gm.phase <> 'question' then return; end if;   -- already revealed
  select correct into c from bday_questions where id = gm.q_id;
  update bday_players set last_points = 0, last_correct = null where game_no = gm.game_no;
  with pts as (
    select a.player_id, (a.choice = c) as ok,
           case when a.choice = c then
             round(1000 * (1 - least(1, greatest(0, extract(epoch from (a.answered_at - gm.started_at)) / gm.time_limit)) / 2))::int
           else 0 end as p
    from bday_answers a
    where a.game_no = gm.game_no and a.q_index = gm.q_index
  )
  update bday_players pl set score = pl.score + pts.p, last_points = pts.p, last_correct = pts.ok
  from pts where pl.id = pts.player_id;
  update bday_game set phase = 'reveal', correct = c, updated_at = clock_timestamp() where id = 1;
end $$;

create or replace function public.bday_host_phase(p_pin text, p_phase text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform bday_check(p_pin);
  if p_phase not in ('leaderboard', 'final') then raise exception 'bad phase'; end if;
  update bday_game set phase = p_phase, updated_at = clock_timestamp() where id = 1;
end $$;

create or replace function public.bday_host_stats(p_pin text) returns json
language plpgsql security definer set search_path = public as $$
declare gm bday_game; r json;
begin
  perform bday_check(p_pin);
  select * into gm from bday_game where id = 1;
  select json_build_object(
    'answered', count(*),
    'c1', count(*) filter (where choice = 1), 'c2', count(*) filter (where choice = 2),
    'c3', count(*) filter (where choice = 3), 'c4', count(*) filter (where choice = 4),
    'players', (select count(*) from bday_players where game_no = gm.game_no))
  into r from bday_answers where game_no = gm.game_no and q_index = gm.q_index;
  return r;
end $$;

revoke execute on function public.bday_check(text) from public, anon, authenticated;
grant execute on function public.bday_server_now(), public.bday_host_login(text), public.bday_join(text, text),
  public.bday_answer(uuid, int), public.bday_admin_list(text),
  public.bday_admin_save(text, bigint, text, text, text, text, text, int, int, int),
  public.bday_admin_delete(text, bigint), public.bday_host_reset(text), public.bday_host_question(text, int),
  public.bday_host_reveal(text), public.bday_host_phase(text, text), public.bday_host_stats(text)
  to anon, authenticated;
