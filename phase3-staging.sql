-- BIOMEDAPP staging only. Requires biomed-league-staging.sql and one verified owner.
begin;
do $$begin
 if (select count(*) from public.profiles where role='owner')<>1 or not exists(select from public.profiles where role='owner' and is_active and not is_suspended) then raise exception 'Verify original owner first'; end if;
 if exists(select from public.bio_teams) or exists(select from public.bio_seasons) then raise exception 'Map existing seasons and teams manually before upgrading'; end if;
end$$;
create unique index bio_owner_single on public.profiles(role) where role='owner';
create function public.bio_rank() returns text language sql stable security definer set search_path='' as $$
 select role::text from public.profiles where id=auth.uid() and is_active and not is_suspended
 and role in ('student','contributor','reviewer','editor','content_manager','super_admin','owner')
$$;
create function public.bio_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op<>'INSERT' and old.role='owner' and (tg_op='DELETE' or new.id<>old.id or new.role is distinct from old.role or new.is_active is not true or new.is_suspended is not false or new.email is distinct from old.email) then raise exception 'protected owner'; end if;
 if tg_op='DELETE' then return old; end if;
 if new.role is null or new.role not in ('student','contributor','reviewer','editor','content_manager','super_admin','owner') then raise exception 'invalid role'; end if;
 if tg_op='INSERT' and new.role<>'student' then raise exception 'student registration only'; end if;
 if tg_op='UPDATE' and (new.role is distinct from old.role or new.is_active is distinct from old.is_active or new.is_suspended is distinct from old.is_suspended) and (public.bio_rank() is distinct from 'owner' or new.role='owner') then raise exception 'owner required'; end if;
 if tg_op='UPDATE' and new.id<>old.id then raise exception 'immutable id'; end if;
 return new;
end$$;
create trigger bio_protect before insert or update or delete on public.profiles for each row execute function public.bio_guard();
create table public.bio_items(
 id uuid primary key default gen_random_uuid(),author uuid not null default auth.uid() references auth.users,
 section text not null check(length(section) between 1 and 50),kind text not null check(length(kind) between 1 and 50),
 title text not null check(length(trim(title)) between 1 and 180),body text not null default '' check(length(body)<=12000),
 meta jsonb not null default '{}' check(jsonb_typeof(meta)='object' and octet_length(meta::text)<1500000),
 state text not null check(state in ('pending','published','hidden','trash','private','rejected')),
 updated timestamptz not null default clock_timestamp());
create unique index bio_settings_once on public.bio_items(section) where kind='settings' and state<>'trash';
create table public.bio_history(id bigint generated always as identity primary key,actor uuid,admin_name text,operation text,at_time timestamptz default now(),item uuid,previous jsonb);
alter table public.bio_history enable row level security;
alter table public.bio_items enable row level security;
revoke all on public.bio_items,public.bio_history from public,anon,authenticated;
grant select on public.bio_items to anon,authenticated;
grant select on public.bio_history to authenticated;
create policy read_history on public.bio_history for select to authenticated using(public.bio_rank()='owner');
create policy read_material on public.bio_items for select using(state='published' or (public.bio_rank() is not null and (author=auth.uid() or (state<>'private' and public.bio_rank() in ('reviewer','editor','content_manager','super_admin','owner')))));
create function public.bio_save(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare r text:=public.bio_rank(); who uuid:=auth.uid(); prior public.bio_items; v uuid:=(payload->>'id')::uuid;
 manager boolean:=r in ('owner','super_admin','content_manager');
 editor boolean:=manager or r='editor'; reviewer boolean:=editor or r='reviewer';
 st text:=payload->>'state'; k text:=payload->>'kind'; sec text:=payload->>'section';
begin
 if r is null then raise exception 'inactive'; end if;
 if v is not null then
  select * into strict prior from public.bio_items where id=v for update;
  if prior.updated is distinct from (payload->>'updated')::timestamptz or k<>prior.kind or sec<>prior.section then raise exception 'conflict'; end if;
 end if;
 if k='personal' then
  if st<>'private' or (v is not null and prior.author<>who) then raise exception 'private'; end if;
 elsif k in ('settings','section') then
  if not manager or st not in ('published','hidden','trash') then raise exception 'management'; end if;
 elsif k='report' then
  if not ((st='pending' and v is null) or (reviewer and v is not null and st='rejected')) then raise exception 'report'; end if;
 elsif st='pending' then
  if v is not null and (prior.author<>who or prior.state not in ('pending','rejected')) then raise exception 'submission'; end if;
 elsif st in ('published','rejected') and prior.state='pending' then
  if not reviewer or prior.author=who or prior.title is distinct from payload->>'title' or prior.body is distinct from payload->>'body' or prior.meta is distinct from payload->'meta' then raise exception 'independent review'; end if;
 elsif not editor or st not in ('published','hidden','trash') or (v is not null and prior.state in ('pending','rejected')) then raise exception 'editor'; end if;
 if v is null then
  insert into public.bio_items(section,kind,title,body,meta,state) values(sec,k,payload->>'title',payload->>'body',payload->'meta',st) returning id into v;
 else
  update public.bio_items set title=payload->>'title',body=payload->>'body',meta=payload->'meta',state=st,updated=clock_timestamp() where id=v;
 end if;
 insert into public.bio_history(actor,admin_name,operation,item,previous) values(who,(select full_name from public.profiles where id=who),case when prior.id is null then 'create:' else 'update:' end||st,v,case when k<>'personal' then to_jsonb(prior) end);
 return v;
end$$;
revoke all on function public.bio_save(jsonb) from public;
grant execute on function public.bio_save(jsonb) to authenticated;

create table public.bio_clubs(
 id uuid primary key default gen_random_uuid(),university text not null check(length(trim(university)) between 2 and 100),
 squad text not null check(length(trim(squad)) between 2 and 100),captain uuid not null unique references auth.users,
 approved boolean not null default false);
create unique index one_official_club on public.bio_clubs(lower(regexp_replace(trim(university),'[[:space:]]+',' ','g'))) where approved;
create table public.bio_universities(code text primary key check(code=upper(trim(code)) and length(code) between 2 and 64), name text not null unique);
alter table public.bio_universities enable row level security;
revoke all on public.bio_universities from public,anon,authenticated;
grant select on public.bio_universities to authenticated;
create policy approved_universities on public.bio_universities for select to authenticated using(true);
alter table public.bio_clubs add column institution text unique references public.bio_universities(code), add constraint approved_institution check(not approved or institution is not null);
create table public.bio_members(person uuid primary key references auth.users,club uuid not null references public.bio_clubs,accepted boolean not null default false);
alter table public.bio_clubs enable row level security;
alter table public.bio_members enable row level security;
revoke all on public.bio_clubs,public.bio_members from public,anon,authenticated;
grant select on public.bio_clubs,public.bio_members to authenticated;
create policy clubs on public.bio_clubs for select to authenticated using(approved or captain=auth.uid() or public.bio_rank() in ('owner','super_admin'));
create policy members on public.bio_members for select to authenticated using(person=auth.uid() or exists(select from public.bio_clubs c where c.id=club and c.captain=auth.uid()));
alter table public.bio_seasons add column starts timestamptz not null default now(),add column category text not null default 'علمي' check(category in ('علمي','هندسي','ابتكاري')),add constraint season_window check(deadline>starts and deadline<closing and closing=starts+interval '3 months');
alter table public.bio_teams add column club uuid not null references public.bio_clubs,add unique(season,club);
create function public.bio_association(action text,details jsonb) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); r text:=public.bio_rank(); target uuid:=(details->>'target')::uuid; cid uuid:=(details->>'club')::uuid;
begin
 if r is null then raise exception 'inactive'; end if;
 lock table public.bio_clubs,public.bio_members,public.bio_judges,public.bio_teams in share row exclusive mode;
 if action='apply' and not exists(select from public.bio_members where person=u) then
  insert into public.bio_clubs(university,squad,captain) values(trim(details->>'university'),trim(details->>'squad'),u);
 elsif action='approve' and r in ('owner','super_admin') then
  insert into public.bio_universities(code,name) select upper(trim(details->>'code')),university from public.bio_clubs where id=cid and not approved on conflict(code) do nothing;
  update public.bio_clubs set approved=true,institution=upper(trim(details->>'code')) where id=cid and not approved;
 elsif action='join' and not exists(select from public.bio_clubs where captain=u) and exists(select from public.bio_clubs where id=cid and approved) then
  insert into public.bio_members(person,club) values(u,cid);
 elsif action='accept' and exists(select from public.bio_clubs where captain=u and id=cid and approved) and not exists(select from public.bio_judges where judge=target) then
  update public.bio_members set accepted=true where person=target and club=cid and not accepted;
 elsif action='judge' and r in ('owner','super_admin') and exists(select from public.profiles where id=target and role in ('reviewer','editor','content_manager','super_admin','owner') and is_active and not is_suspended)
 and not exists(select from public.bio_clubs where captain=target) and not exists(select from public.bio_members where person=target and accepted) then
  insert into public.bio_judges(season,judge) select id,target from public.bio_seasons where id=(details->>'season')::uuid and now()<deadline;
 else raise exception 'not permitted'; end if;
 if not found then raise exception 'no change'; end if;
 insert into public.bio_history(actor,admin_name,operation,item) values(u,(select full_name from public.profiles where id=u),action,coalesce(cid,target,u));
end$$;
revoke all on function public.bio_association(text,jsonb) from public;
grant execute on function public.bio_association(text,jsonb) to authenticated;
create policy approved_team on public.bio_teams as restrictive for insert to authenticated with check(public.bio_rank() is not null and exists(select from public.bio_clubs c where c.id=club and c.approved and c.captain=auth.uid() and c.squad=bio_teams.squad and c.university=bio_teams.university) and exists(select from public.bio_seasons s where s.id=season and now()>=s.starts));
create policy valid_submission on public.bio_entries as restrictive for insert to authenticated with check(public.bio_rank() is not null);
create policy valid_judge on public.bio_scores as restrictive for insert to authenticated with check(public.bio_rank() in ('reviewer','editor','content_manager','super_admin','owner'));
create function public.bio_calendar() returns trigger language plpgsql set search_path='' as $$
begin
 new.closing:=new.starts+interval '3 months';
 return new;
end$$;
create trigger set_season_end before insert on public.bio_seasons for each row execute function public.bio_calendar();
create function public.bio_hidden() returns text[] language sql stable security definer set search_path='' as $$
 select coalesce(array_agg(section),array[]::text[]) from public.bio_items where kind='settings' and state='hidden'
$$;
grant execute on function public.bio_hidden() to authenticated,anon;
create function public.bio_revert(event_id bigint) returns uuid language plpgsql security definer set search_path='' as $$
declare snap jsonb; live public.bio_items;
begin
 if public.bio_rank() is distinct from 'owner' then raise exception 'owner required'; end if;
 select previous into strict snap from public.bio_history where id=event_id;
 if snap is null or snap->>'state' not in ('published','hidden') then raise exception 'not restorable'; end if;
 select * into strict live from public.bio_items where id=(snap->>'id')::uuid for update;
 return public.bio_save(snap||jsonb_build_object('updated',live.updated));
end$$;
revoke all on function public.bio_revert(bigint) from public;
grant execute on function public.bio_revert(bigint) to authenticated;
commit;
