-- BIOMEDAPP: run only in a separate Supabase staging project after review.
begin;
create table public.bio_seasons(
 id uuid primary key default gen_random_uuid(), title text not null unique check(length(trim(title)) between 2 and 100),
 brief text not null check(length(trim(brief)) between 3 and 800),
 deadline timestamptz not null, closing timestamptz not null check(closing>deadline));
create table public.bio_teams(
 id uuid primary key default gen_random_uuid(), season uuid not null references public.bio_seasons,
 captain uuid not null default auth.uid() references auth.users,
 university text not null check(length(trim(university)) between 2 and 100),
 squad text not null check(length(trim(squad)) between 2 and 100),
 unique(season,captain),unique(season,university,squad),unique(id,season));
create table public.bio_entries(
 team uuid primary key,season uuid not null, foreign key(team,season) references public.bio_teams(id,season),
 answer text not null check(length(trim(answer)) between 10 and 3000), unique(team,season));
create table public.bio_scores(
 team uuid not null,season uuid not null,foreign key(team,season) references public.bio_entries(team,season),
 judge uuid default auth.uid() not null references auth.users,primary key(team,judge),
 design int not null check(design between 0 and 40), evidence int not null check(evidence between 0 and 40),
 clarity int not null check(clarity between 0 and 20),note text not null check(length(trim(note)) between 3 and 500));
create table public.bio_judges(season uuid references public.bio_seasons,judge uuid references auth.users,primary key(season,judge));
-- Assign judges only through trusted database administration before registration starts.
alter table public.bio_seasons enable row level security;
alter table public.bio_teams enable row level security;
alter table public.bio_entries enable row level security;
alter table public.bio_scores enable row level security;
alter table public.bio_judges enable row level security;
revoke all on public.bio_seasons,public.bio_teams,public.bio_entries,public.bio_scores,public.bio_judges from public,anon,authenticated;
grant select,insert on public.bio_seasons,public.bio_teams,public.bio_entries,public.bio_scores to authenticated;
grant select on public.bio_judges to authenticated;
create policy roster on public.bio_judges for select to authenticated using(judge=auth.uid());
create policy seasons on public.bio_seasons for select to authenticated using(true);
create policy create_season on public.bio_seasons for insert to authenticated with check(deadline>now() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='owner' and p.is_active and not p.is_suspended));
create policy teams on public.bio_teams for select to authenticated using(true);
create policy register on public.bio_teams for insert to authenticated with check(captain=auth.uid() and exists(select 1 from public.bio_seasons s where s.id=season and now()<s.deadline) and not exists(select 1 from public.bio_judges j where j.season=bio_teams.season));
create policy submit_entry on public.bio_entries for insert to authenticated with check(exists(select 1 from public.bio_teams t join public.bio_seasons s on s.id=t.season where t.id=team and t.captain=auth.uid() and now()<s.deadline));
create policy read_entry on public.bio_entries for select to authenticated using(exists(select 1 from public.bio_teams t where t.id=team and t.captain=auth.uid()) or exists(select 1 from public.bio_judges j join public.bio_seasons s on s.id=j.season where j.season=bio_entries.season and now()>=s.deadline));
create policy grade on public.bio_scores for insert to authenticated with check(judge=auth.uid() and exists(select 1 from public.bio_judges j join public.bio_seasons s on s.id=j.season where j.season=bio_scores.season and now()>=s.deadline and now()<s.closing) and not exists(select 1 from public.bio_teams t where t.season=bio_scores.season and t.captain=auth.uid()));
create policy publish on public.bio_scores for select to authenticated using(judge=auth.uid() or exists(select 1 from public.bio_seasons s where s.id=season and now()>=s.closing));
commit;
