-- Isolated staging only. No files, no public sharing, no production deposits.
begin;
create table biomed_internal.rooms (
 id uuid primary key default gen_random_uuid(), teacher uuid not null references public.profiles,
 subject text not null, university text not null, department text not null, stage text not null,
 invitation uuid unique not null default gen_random_uuid(), created timestamptz not null default now());
create table biomed_internal.enrolled(room uuid references biomed_internal.rooms, student uuid references public.profiles, primary key(room,student));
create table biomed_internal.tasks(id uuid primary key default gen_random_uuid(),room uuid not null references biomed_internal.rooms,
 body text not null, resource text not null check(resource in ('1','2','7','12','13','11')), due timestamptz not null);
create table biomed_internal.answers(id uuid primary key default gen_random_uuid(),task uuid not null references biomed_internal.tasks,
 student uuid not null references public.profiles, body text not null, submitted timestamptz not null default clock_timestamp(), grade numeric check(grade between 0 and 100), feedback text);
create table biomed_internal.deposits(id uuid primary key default gen_random_uuid(),holder uuid not null references public.profiles,created timestamptz not null default now());
create table biomed_internal.revisions(deposit uuid references biomed_internal.deposits,version integer not null,body text not null,
 fingerprint text not null, created timestamptz not null default clock_timestamp(),primary key(deposit,version));
create table biomed_internal.private_events(actor uuid not null,operation text not null,object_id uuid,at_time timestamptz not null default clock_timestamp());
do $$declare t text;begin
 foreach t in array array['rooms','enrolled','tasks','answers','deposits','revisions','private_events'] loop
 execute format('alter table biomed_internal.%I enable row level security',t);
 execute format('revoke all on biomed_internal.%I from public,anon,authenticated',t);
 end loop;
end$$;
create function public.bio_learning(cmd jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); op text:=cmd->>'op'; ref uuid:=(cmd->>'id')::uuid; result jsonb; v integer;
 b text:=btrim(cmd->>'body'); r uuid; teach boolean; mark numeric; sec text:=case when op in ('deposit','revision','mine') then '7' else '11' end;
begin
 if u is null or public.bio_rank() is null or not public.bio_can(sec,'view') or not public.bio_available(sec) then raise exception 'not available';end if;
 if octet_length(cmd::text)>32000 or (op in ('create','task','submit','deposit','revision') and coalesce(length(b),0) not between 2 and 6000) then raise exception 'invalid input';end if;
 if op in ('create','task','submit','join','deposit','revision') and not public.bio_can(sec,'add') then raise exception 'addition denied';end if;
 if op='create' then
  if not public.bio_can('11','manage') or length(b)>140 or exists(select from unnest(array[cmd->>'university',cmd->>'department',cmd->>'stage']) f where coalesce(length(trim(f)),0) not between 1 and 140) then raise exception 'invalid classroom';end if;
  insert into biomed_internal.rooms(teacher,subject,university,department,stage) values(u,b,cmd->>'university',cmd->>'department',cmd->>'stage') returning id into ref;
 elsif op='join' then
  select id into r from biomed_internal.rooms where invitation=ref and teacher<>u for share;
  if not found then raise exception 'unknown invitation';end if;
  insert into biomed_internal.enrolled(room,student) values(r,u) on conflict(room,student) do nothing;
  ref:=r;
 elsif op='list' then
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'subject',subject,'university',university,'department',department,'stage',stage,'teacher',teacher=u,'invite',case when teacher=u then invitation end) order by created),'[]') into result
  from biomed_internal.rooms x where teacher=u or exists(select from biomed_internal.enrolled e where e.student=u and e.room=x.id);
 elsif op in ('task','tasks','rotate') then
  select teacher=u and public.bio_can('11','manage') into teach from biomed_internal.rooms where id=ref;
  if teach is not true and (op<>'tasks' or not exists(select from biomed_internal.enrolled where student=u and room=ref)) then raise exception 'membership required';end if;
  if op='rotate' then update biomed_internal.rooms set invitation=gen_random_uuid() where id=ref;
  elsif op='task' then
   if (cmd->>'due')::timestamptz<=now() then raise exception 'invalid date';end if;
   insert into biomed_internal.tasks(room,body,resource,due) values(ref,b,cmd->>'resource',(cmd->>'due')::timestamptz) returning id into ref;
  else
   select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'body',t.body,'resource',resource,'due',due,'answers',
   (select coalesce(jsonb_agg(to_jsonb(a) order by a.submitted desc),'[]') from biomed_internal.answers a where a.task=t.id and (teach or a.student=u))) order by due),'[]') into result from biomed_internal.tasks t where t.room=ref;
  end if;
 elsif op='submit' then
  insert into biomed_internal.answers(task,student,body) select t.id,u,b from biomed_internal.tasks t join biomed_internal.enrolled e on e.room=t.room and e.student=u where t.id=ref and t.due>clock_timestamp() returning id into ref;
  if not found then raise exception 'submission unavailable';end if;
 elsif op='grade' then
  mark:=(cmd->>'grade')::numeric;
  if mark is null or not public.bio_can('11','manage') then raise exception 'grade denied';end if;
  update biomed_internal.answers a set grade=mark,feedback=left(b,1200) from biomed_internal.tasks t join biomed_internal.rooms x on t.room=x.id where a.id=ref and a.task=t.id and x.teacher=u and a.student<>u;
  if not found then raise exception 'teacher required';end if;
 elsif op in ('deposit','revision') then
  if op='deposit' then insert into biomed_internal.deposits(holder) values(u) returning id into ref;end if;
  perform 1 from biomed_internal.deposits where id=ref and holder=u for update;
  if not found then raise exception 'holder required';end if;
  select coalesce(max(version),0)+1 into v from biomed_internal.revisions where deposit=ref;
  insert into biomed_internal.revisions(deposit,version,body,fingerprint) values(ref,v,b,encode(sha256(convert_to(b,'UTF8')),'hex'));
 elsif op='mine' then
  select coalesce(jsonb_agg(to_jsonb(z) order by z.created desc),'[]') into result from biomed_internal.revisions z join biomed_internal.deposits d on d.id=z.deposit where d.holder=u;
 else raise exception 'unsupported';end if;
 insert into biomed_internal.private_events values(u,op,ref,clock_timestamp());
 return coalesce(result,jsonb_build_object('id',ref,'ok',true));
end$$;
revoke all on function public.bio_learning(jsonb) from public,anon;
grant execute on function public.bio_learning(jsonb) to authenticated;
commit;
