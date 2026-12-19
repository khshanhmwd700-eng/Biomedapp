import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const owner=process.argv[2];
if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(owner||''))throw Error('Provide the verified UUID of the dedicated local test owner');
const pre=`
begin;
do $$begin
 if to_regclass('public.profiles') is not null or not exists(select from auth.users where id='${owner}' and email_confirmed_at is not null) then raise exception 'Requires fresh local project with verified owner';end if;
end$$;
create table public.profiles(id uuid primary key references auth.users on delete cascade,role text not null default 'student',full_name text,email text,username text,academic_email text,university text,university_name text,university_id uuid,country_ar text,governorate_ar text,stage text,bio text,avatar_url text,is_active bool not null default true,is_suspended bool not null default false);
alter table public.profiles enable row level security;
revoke all on public.profiles from public,anon,authenticated;
grant select on public.profiles to authenticated;
insert into public.profiles(id,email,full_name,role) select id,email,coalesce(raw_user_meta_data->>'full_name','Local'),case when id='${owner}' then 'owner' else 'student' end from auth.users;
create function public.bio_local_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,email,full_name) values(new.id,new.email,new.raw_user_meta_data->>'full_name');return new;
end$$;
revoke all on function public.bio_local_profile() from public,anon,authenticated;
create trigger bio_local_signup after insert on auth.users for each row execute function public.bio_local_profile();
commit;`;
const files=['../biomed-league-staging.sql','../phase3-staging.sql','../phase3-recovery.sql','../phase3-access.sql','../phase3-limits.sql','../phase3-learning.sql','mail.sql'];
const input='begin;\n'+[pre,...files.map(f=>fs.readFileSync(f,'utf8'))].map(s=>s.replace(/^begin;\s*$/gim,'').replace(/^commit;\s*$/gim,'')).join('\n')+'\ncommit;\n';
const r=spawnSync('docker',['exec','-i','supabase_db_biomedapp-phase3','psql','-X','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'],{input,stdio:['pipe','inherit','inherit']});
if(r.status!==0)throw Error('Check local Docker container and the SQL log');
