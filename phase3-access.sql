-- Staging only. Requires phase3-staging and phase3-recovery.
begin;
create table biomed_internal.roles(id uuid primary key default gen_random_uuid(),label text unique not null check(length(trim(label)) between 2 and 64 and lower(trim(label)) not in ('owner','المالك','super_admin')));
create table biomed_internal.rules(
 scope text not null check(scope in ('member','role','team','university')),
 subject text not null, section text not null check(length(section) between 1 and 50),
 rights jsonb not null check(jsonb_typeof(rights)='object'),expires timestamptz,
 primary key(scope,subject,section));
create table biomed_internal.assignments(member uuid references public.profiles on delete cascade,role_id uuid references biomed_internal.roles on delete cascade,primary key(member,role_id));
alter table biomed_internal.roles enable row level security;
alter table biomed_internal.rules enable row level security;
alter table biomed_internal.assignments enable row level security;
revoke all on all tables in schema biomed_internal from public,anon,authenticated;

create function public.bio_can(sec text,op text) returns boolean language plpgsql stable security definer set search_path='' as $$
declare r text:=public.bio_rank(); u uuid:=auth.uid(); override boolean; base boolean;
begin
 if op is null or op not in ('view','add','edit','delete','publish','review','approve','manage') or sec is null then return false; end if;
 if r='owner' then return true; end if;
 if r is null then return op='view' and u is null; end if;
 base:=case when op in ('view','add') then true when op='manage' then r in ('super_admin','content_manager')
 when op in ('review','approve') then r in ('super_admin','content_manager','editor','reviewer')
 else r in ('super_admin','content_manager','editor') end;
 select bool_and((g.rights->>op)::boolean) into override from biomed_internal.rules g
 where g.section=sec and g.rights ? op and (expires is null or expires>now()) and
 ((g.scope='member' and g.subject=u::text)
 or (g.scope='role' and exists(select from biomed_internal.assignments a where a.member=u and a.role_id::text=g.subject))
 or (g.scope in ('team','university') and exists(select from public.bio_clubs c where c.approved and
 (c.captain=u or exists(select from public.bio_members m where m.club=c.id and m.person=u and m.accepted))
 and g.subject=case when g.scope='team' then c.id::text else c.institution end)));
 return coalesce(override,base);
end$$;
create function public.bio_control(cmd jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare op text:=cmd->>'op'; u uuid:=auth.uid(); target text:=cmd->>'target'; sc text:=cmd->>'scope'; sec text:=cmd->>'section'; rule jsonb:=cmd->'rights'; until_time timestamptz:=(cmd->>'expires')::timestamptz; chosen uuid:=(cmd->>'role_id')::uuid; changed integer;
begin
 if public.bio_rank() is distinct from 'owner' then raise exception 'owner only'; end if;
 if op='list' then return jsonb_build_object(
 'members',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',full_name,'role',role,'active',is_active and not is_suspended) order by full_name),'[]') from public.profiles where id<>u and role<>'owner'),
 'roles',(select coalesce(jsonb_agg(t),'[]') from biomed_internal.roles t),
 'rules',(select coalesce(jsonb_agg(t),'[]') from biomed_internal.rules t),
 'assignments',(select coalesce(jsonb_agg(t),'[]') from biomed_internal.assignments t),
 'teams',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',squad)),'[]') from public.bio_clubs where approved),
 'universities',(select coalesce(jsonb_agg(jsonb_build_object('id',code,'name',name)),'[]') from public.bio_universities));
 end if;
 if target=u::text then raise exception 'protected owner'; end if;
 if op in ('assign','unassign','account') or (op in ('rule','clear') and sc='member') then
  perform from public.profiles where id=target::uuid and role<>'owner' for update;
  if not found then raise exception 'unknown member'; end if;
 end if;
 if op='create' then insert into biomed_internal.roles(label) values(trim(cmd->>'label')) returning id into chosen;
 elsif op='rename' then update biomed_internal.roles set label=trim(cmd->>'label') where id=chosen;
 elsif op='drop' then
  delete from biomed_internal.rules where scope='role' and subject=chosen::text;
  delete from biomed_internal.roles where id=chosen;
 elsif op='assign' then insert into biomed_internal.assignments values(target::uuid,chosen);
 elsif op='unassign' then delete from biomed_internal.assignments where member=target::uuid and role_id=chosen;
 elsif op='account' then
  if cmd->>'role' is null or cmd->>'role' not in ('student','contributor','editor','reviewer','content_manager','super_admin') or jsonb_typeof(cmd->'active') is distinct from 'boolean' then raise exception 'invalid account'; end if;
  update public.profiles set role=cmd->>'role',is_active=(cmd->>'active')::boolean,is_suspended=not (cmd->>'active')::boolean where id=target::uuid and id<>u;
 elsif op='clear' then delete from biomed_internal.rules where scope=sc and subject=target and section=sec;
 elsif op='rule' then
  if (sc='role' and not exists(select from biomed_internal.roles where id::text=target))
   or (sc='team' and not exists(select from public.bio_clubs where approved and id::text=target))
   or (sc='university' and not exists(select from public.bio_universities where code=target))
   or until_time<=now() or rule='{}'::jsonb or exists(select from jsonb_each(rule) where key not in ('view','add','edit','delete','publish','review','approve','manage') or jsonb_typeof(value)<>'boolean') then raise exception 'invalid grant'; end if;
  insert into biomed_internal.rules values(sc,target,sec,rule,until_time) on conflict(scope,subject,section) do update set rights=excluded.rights,expires=excluded.expires;
 else raise exception 'unknown operation'; end if;
 get diagnostics changed=row_count;
 if changed<>1 then raise exception 'nothing changed'; end if;
 insert into public.bio_history(actor,admin_name,operation,item,previous) values(u,(select full_name from public.profiles where id=u),'access:'||op,chosen,cmd);
 return jsonb_build_object('ok',true,'id',chosen);
end$$;
revoke all on function public.bio_control(jsonb),public.bio_can(text,text) from public;
grant execute on function public.bio_control(jsonb) to authenticated;
grant execute on function public.bio_can(text,text) to authenticated,anon;
create function public.bio_rights(sections text[]) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(s,(select jsonb_object_agg(op,public.bio_can(s,op)) from unnest(array['view','add','edit','delete','publish','review','approve','manage']) op)),'{}')
 from (select distinct s from unnest(sections) s where s is not null limit 200) requested
$$;
revoke all on function public.bio_rights(text[]) from public;
grant execute on function public.bio_rights(text[]) to authenticated,anon;
drop policy read_material on public.bio_items;
create policy read_material on public.bio_items for select using(
 (state='private' and author=auth.uid() and public.bio_rank() is not null)
 or (state<>'private' and public.bio_can(section,'view') and (state='published' or
 (public.bio_rank() is not null and (author=auth.uid() or public.bio_can(section,'review') or public.bio_can(section,'manage') or (state in ('hidden','trash') and public.bio_can(section,'edit')))))));
-- Profile privilege changes must be mediated and logged.
revoke update,delete on public.profiles from authenticated,anon,public;
grant update(full_name) on public.profiles to authenticated;
alter table public.profiles enable row level security;
create policy bio_self_profile on public.profiles for select to authenticated using(id=auth.uid() or public.bio_rank()='owner');
create policy bio_own_name on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
do $$
declare col text;
begin
 for col in select column_name from information_schema.columns where table_schema='public' and table_name='profiles' and column_name in ('stage','bio','avatar_url','university_id','updated_at') loop
  execute format('grant update(%I) on public.profiles to authenticated',col);
 end loop;
end$$;
-- Enforce self scope even if a legacy permissive update policy exists.
create policy bio_self_update_limit on public.profiles as restrictive for update to authenticated using(id=auth.uid()) with check(id=auth.uid());

create or replace function public.bio_save(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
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
 if k is null or sec is null or st is null then raise exception 'missing fields'; end if;
 manager:=public.bio_can(sec,'manage');reviewer:=public.bio_can(sec,'review');editor:=public.bio_can(sec,'publish');
 if k<>'personal' then
  if not public.bio_can(sec,'view') then raise exception 'section unavailable'; end if;
  if v is null and not public.bio_can(sec,'add') then raise exception 'add denied'; end if;
  if st='trash' and not public.bio_can(sec,'delete') then raise exception 'delete denied'; end if;
  if prior.state='pending' and st='published' and not public.bio_can(sec,'approve') then raise exception 'approval denied'; end if;
  if v is not null and st<>'trash' and not (prior.state='pending' and st in ('published','rejected'))
    and not (prior.author=who and st='pending' and prior.state in ('pending','rejected') and public.bio_can(sec,'add'))
    and not public.bio_can(sec,'edit') then raise exception 'edit denied'; end if;
  if k='مراجعة أرشيفية' and v is null and st<>'pending' then raise exception 'archive review required'; end if;
  if k in ('settings','section') and sec in ('0','10','root') and r<>'owner' then raise exception 'owner configuration'; end if;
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


commit;
