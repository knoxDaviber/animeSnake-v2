-- animeSnake v2 leaderboard: one-time Supabase setup. Adds its own table next to v1's, which it never touches.
--
-- How to run it: in your Supabase project open "SQL Editor", click "New query", paste this whole file, press Run.
-- It is safe to run once. (To start over, run:  drop table public.scores_v2 cascade;  and then this file again.)
--
-- What it does:
--   * creates the table `scores_v2` (name = 1-3 letters or digits, score, wave, revives)
--   * lets anyone (the game running in a browser, using the publishable key) READ the scores and ADD a score,
--     but never change or delete one: there is no update or delete rule, so those are refused
--   * checks every new score against sensible limits, so garbage is rejected by the database itself
--   * after every insert, deletes everything outside the best 50, so the table never holds more than 50 rows.
--     The game only shows the top 10. The extra 40 are a safety net: if you delete a fake score, real scores that
--     it pushed down rise back into the top 10 instead of being lost.
--
-- Limits you may want to change: the maximum score (500000 below) and, in trim_scores_v2(), the 50.
-- Anyone can still post a fake score inside those limits from the browser console. That is normal for a game with
-- no server of its own; the limits just keep it from being absurd.

create table public.scores_v2 (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name       text    not null check (name ~ '^[A-Z0-9]{1,3}$'),
  score      integer not null check (score >= 1 and score <= 500000),
  wave       integer not null default 1 check (wave >= 0 and wave <= 1000),
  revives    integer not null default 0 check (revives >= 0 and revives <= 1000)
);

alter table public.scores_v2 enable row level security;

grant select, insert on public.scores_v2 to anon, authenticated;

create policy "anyone can read the leaderboard"
  on public.scores_v2 for select
  to anon, authenticated
  using (true);

create policy "anyone can add a score"
  on public.scores_v2 for insert
  to anon, authenticated
  with check (score >= 1 and score <= 500000);

-- Keep only the best 50 (earlier scores win ties). Runs with its own rights, because the browser may not delete.
create or replace function public.trim_scores_v2()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.scores_v2
  where id not in (
    select id from public.scores_v2
    order by score desc, created_at asc, id asc
    limit 50
  );
  return null;
end;
$$;

revoke execute on function public.trim_scores_v2() from public, anon, authenticated;

create trigger trim_scores_v2_after_insert
  after insert on public.scores_v2
  for each statement
  execute function public.trim_scores_v2();
