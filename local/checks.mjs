const log={textContent:''};let pass=0
try{
const {PGlite}=await import('@electric-sql/pglite');const db=new PGlite();await db.waitReady;
const run=sql=>db.exec(sql),id=n=>'00000000-0000-0000-0000-00000000000'+n;
const user=n=>run("reset role; set role authenticated;set test.uid='"+id(n)+"'");
const test=async(label,sql,deny=false)=>{
 let e;try{await run(sql)}catch(err){e=err}
 if(!!e!==deny)throw Error(label+' '+(e?.message||'unexpected success'));
 pass++;log.textContent+='\nPASS '+label+(e?' '+e.message:'')
}
await run(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select current_setting('test.uid',true)::uuid$$;
grant usage on schema auth to authenticated,anon;
create table public.profiles(id uuid primary key references auth.users on delete cascade,role text,full_name text,email text,is_active bool default true,is_suspended bool default false);
grant select,update,delete on public.profiles to authenticated;
insert into auth.users select ('00000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1,5) i;
insert into public.profiles(id,role,full_name) select id,case right(id::text,1) when '1' then 'owner' when '3' then 'reviewer' else 'student' end,'Test' from auth.users;`);
await run("reset role; alter table auth.users add column email text; update auth.users set email='owner@example.invalid' where id='"+id(1)+"';update public.profiles set email='owner@example.invalid' where role='owner'");
for(const f of ['biomed-league-staging.sql','phase3-staging.sql'])await test(f,(await import("node:fs")).readFileSync("../"+f,"utf8"));
await user(2);
await test('owner delete',"delete from profiles where role='owner'",true);
await test('owner suspend',"update profiles set is_active=false where role='owner'",true);
await test('promotion',"update profiles set role='owner' where id=auth.uid()",true);
const save=o=>"select bio_save('"+JSON.stringify({section:'7',kind:'project',title:'test',body:'body',meta:{},state:'pending',...o})+"')";
await test('student publish',save({state:'published'}),true);await test('pending',save({}));
const row=(await db.query("select to_jsonb(t) as v from bio_items t")).rows[0].v;
await test('self review',save({...row,state:'published'}),true);
await test('private',save({kind:'personal',state:'private'}));
await user(3);
if((await db.query("select count(*) n from bio_items where state='private'")).rows[0].n!=0)throw Error('privacy');
pass++;
await test('independent approval',save({...row,state:'published'}));
await user(1);
for(const state of ['hidden','published','trash','published']){
 const item=(await db.query("select to_jsonb(t) v from bio_items t where kind='project'")).rows[0].v;
 await test(state,save({...item,state}))
}
await test('restore previous',"select bio_revert(max(id)) from bio_history where previous->>'state'='published'");await test('season',"insert into bio_seasons(title,brief,deadline) values('winter','demo',now()+interval '20 days')");
const sid=(await db.query('select id from bio_seasons')).rows[0].id;
const rpc=(action,obj)=>"select bio_association('"+action+"','"+JSON.stringify(obj)+"')";
await test('committee',rpc('judge',{target:id(3),season:sid}));
for(const n of [2,4]){
 await user(n);await test('apply '+n,rpc('apply',{university:n===2?'Demo':'Demo Alias',squad:'Team'+n}));
 const club=(await db.query("select id from bio_clubs where captain=auth.uid()")).rows[0].id;
 await user(1);await test('approval '+n,rpc('approve',{club,code:'U1'}),n===4)
}
await user(2);
const club=(await db.query("select id from bio_clubs where approved")).rows[0].id;
await user(5);await test('join',rpc('join',{club}));await user(2);await test('accept',rpc('accept',{club,target:id(5)}));
await test('register',"insert into bio_teams(season,club,squad,university) values('"+sid+"','"+club+"','Team2','Demo')");
await test('entry',"insert into bio_entries select id,season,'demo project' from bio_teams");
const score="insert into bio_scores(team,season,design,evidence,clarity,note) select id,season,35,40,20,'demo' from bio_teams";
await user(3);await test('early score',score,true);
await run("reset role;update bio_seasons set starts=now()-interval '1 month',deadline=now()-interval '1 hour',closing=(now()-interval '1 month')+interval '3 months'");
await user(3);await test('score',score);await test('duplicate',score,true);
await user(2);await test('participant score',score,true);
const fs=await import('node:fs');
await run('reset role');const repair=(await import('node:child_process')).execFileSync('git',['show','3091a1b0e800b17578cb55de85cf4e3aaa5e914a:supabase/migrations/20261218000100_protect_canonical_owner.sql'],{encoding:'utf8',cwd:process.argv[2]||process.cwd()}).replace(/'canonical_owner_email','[^']+'/, "'canonical_owner_email','owner@example.invalid'");
await test('repair guard in disposable database',repair);
await test('recovery migration',fs.readFileSync('../phase3-recovery.sql','utf8'));
await run("reset role;insert into auth.users(id) select ('00000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(6,9) i;insert into profiles(id,role,full_name) select id,'student','local test' from auth.users where right(id::text,1) in ('6','7','8','9')");
const ranks={1:'owner',2:'student',3:'reviewer',6:'contributor',7:'editor',8:'content_manager',9:'super_admin'};
await user(1);
for(const n of [6,7,8,9])await run("update profiles set role='"+ranks[n]+"' where id='"+id(n)+"'");
const assert=(yes,label)=>{if(!yes)throw Error(label);pass++;log.textContent+='\nPASS '+label};
const one=async q=>(await db.query(q)).rows[0]?.val;
for(const [number,role] of Object.entries(ranks)){
 await user(number);
 assert(await one('select bio_rank() val')===role,role+' rank');
 await test(role+' publication',save({state:'published'}),![1,7,8,9].includes(+number));
 await test(role+' manage sections',save({kind:'section',state:'published'}),![1,8,9].includes(+number));
 await test(role+' edit owner',"update profiles set is_suspended=true where role='owner'",true);
 await test(role+' private',save({kind:'personal',state:'private'}));
 await test(role+' direct write',"update bio_items set title='x'",true);
 await user(4);const submitted=await one(save({title:'review '+role})+' as val');
 const pending=await one("select to_jsonb(t) val from bio_items t where id='"+submitted+"'");
 await user(number);await test(role+' review',save({...pending,state:'published'}),![1,3,7,8,9].includes(+number));
}
await user(2);
const get=()=>one("select to_jsonb(t) val from bio_items t where kind='personal' and author=auth.uid() order by updated desc limit 1");
const before=await get();await run(save({...before,title:'updated'}));
const now=await get(),versions="select bio_versions('"+now.id+"') val",v=(await one(versions))[0];
assert(v.title===before.title,'automatic previous version');
const restore=stamp=>"select bio_restore('"+now.id+"',"+v.seq+",'"+stamp+"')";
await test('stale restore',restore(before.updated),true);
await user(1);assert(!(await one(versions)).length,'owner cannot read private history');await test('foreign restore',restore(now.updated),true);
await user(2);await test('private restore',restore(now.updated));assert((await get()).title===before.title,'restored contents');
await user(1);await run("update profiles set is_suspended=true where id='"+id(6)+"'");
await user(6);await test('suspended cannot submit',save({}),true);assert(await one('select bio_rank() val')===null,'suspended role inactive');

await run('reset role');
await test('dynamic access migration',fs.readFileSync('../phase3-access.sql','utf8'));
const ctl=x=>"select bio_control('"+JSON.stringify(x)+"') val";
const can=(sec,right)=>one("select bio_can('"+sec+"','"+right+"') val");
await user(2);
await test('owner console denied',ctl({op:'list'}),true);
await test('cannot delegate',ctl({op:'rule',scope:'member',target:id(2),section:'7',rights:{publish:true}}),true);
await user(1);
const roleId=(await one(ctl({op:'create',label:'special'}))).id;
await test('reserved role',ctl({op:'create',label:'owner'}),true);
await test('rename',ctl({op:'rename',role_id:roleId,label:'new label'}));
await test('assignment',ctl({op:'assign',role_id:roleId,target:id(2)}));
await test('section grant',ctl({op:'rule',scope:'role',target:roleId,section:'7',rights:{publish:true},expires:new Date(Date.now()+60000).toISOString()}));
await user(2);await test('scoped publish',save({state:'published'}));
await test('other section',save({section:'4',state:'published'}),true);
await user(1);
const rule={op:'rule',scope:'member',target:id(2),section:'7',rights:{publish:false}};
await test('individual deny',ctl(rule));
await user(2);await test('denial wins',save({state:'published'}),true);
await user(1);await test('clear override',ctl({...rule,op:'clear'}));
await test('expired invalid',ctl({...rule,expires:'2000-01-01'}),true);
await test('unknown ability',ctl({...rule,rights:{owner:true}}),true);
await test('owner unaffected',ctl({...rule,target:id(1)}),true);
await test('account promotion forbidden',ctl({op:'account',target:id(2),role:'owner',active:true}),true);
await test('suspend',ctl({op:'account',target:id(2),role:'student',active:false}));
await user(2);await test('suspended grant invalid',save({state:'published'}),true);
await user(1);await test('enable',ctl({op:'account',target:id(2),role:'student',active:true}));
await test('remove role',ctl({op:'drop',role_id:roleId}));
await user(2);assert(!(await can('7','publish')),'cascade removes grant');
await user(1);await test('team grant',ctl({...rule,scope:'team',target:club,rights:{review:true}}));
await test('university grant',ctl({...rule,scope:'university',target:'U1',rights:{approve:true}}));
await user(5);assert(await can('7','review')&&await can('7','approve'),'confirmed member inherits');
await user(4);assert(!await can('7','review'),'outsider denied');
await user(1);await test('deny view',ctl({...rule,rights:{view:false}}));
await user(2);assert((await one("select count(*) val from bio_items where section='7' and state='published'"))==0,'view enforced by RLS');
await test('direct role edit',"update profiles set role='editor' where id=auth.uid()",true);
await test('history write denied','delete from bio_history',true);
await user(1);assert((await one("select count(*) val from bio_history where operation like 'access:%'"))>=9,'protected audit');

await run('reset role');await test('availability migration',fs.readFileSync('../phase3-limits.sql','utf8'));
await user(1);
const closed=await one(save({kind:'settings',section:'3',state:'published',meta:{availability:'قيد الصيانة'}})+' val');
const cfg=await one("select to_jsonb(b) val from bio_items b where id='"+closed+"'");
await test('home unavailable denied',save({kind:'settings',section:'0',state:'hidden'}),true);
await user(3);await test('closed submission denied',save({section:'3'}),true);
await user(1);await run(save({...cfg,meta:{availability:'متاح'}}));
await user(3);await test('reopened accepts',save({section:'3'}));
await user(1);await test('archive direct publication denied',save({kind:'مراجعة أرشيفية',state:'published'}),true);
await test('invalid state denied',save({kind:'settings',section:'2',state:'published',meta:{availability:'invalid'}}),true);
await test('temporary right',ctl({op:'rule',scope:'member',section:'4',target:id(4),rights:{edit:true},expires:new Date(Date.now()+1500).toISOString()}));
await user(4);assert(await can('4','edit'),'valid temporary edit');
await new Promise(resolve=>setTimeout(resolve,1600));
assert(!await can('4','edit'),'expired edit removed');

log.textContent+='\nDONE '+pass;
}catch(e){log.textContent+='\nFAILED '+pass+' '+e.message+' '+(e.detail||'')+' '+(e.where||'')}

console.log(log.textContent);if(log.textContent.includes('FAILED'))process.exitCode=1;


