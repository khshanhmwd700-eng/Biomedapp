import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const repo=path.resolve(process.argv[2]||path.join(path.dirname(fileURLToPath(import.meta.url)),'..'));
const rules=['biomed-league-staging.sql','phase3-staging.sql','phase3-recovery.sql','phase3-access.sql'];
const expected=[
  '20261218000100_protect_canonical_owner.sql',
  '20261219000100_secure_rank_requests.sql',
  '20261219000200_secure_student_university_link.sql',
  '20261219000300_restore_secure_activity_history.sql',
  '20261219000400_publish_reviewed_projects.sql',
  '20261219000500_lock_down_client_mutations.sql',
  '20261219000600_scope_profile_access.sql',
];
const migrations=fs.readdirSync(path.join(repo,'supabase/migrations')).filter(x=>x.endsWith('.sql')).sort();
assert.deepEqual(migrations,expected,'Review any changed migration inventory before reusing this fixture.');
const legacy=migrations.map(f=>'supabase/migrations/'+f);
const owner='00000000-0000-0000-0000-000000000001',student='00000000-0000-0000-0000-000000000002';
const ownerEmail='dot-owner@example.invalid',studentEmail='dot-student@university.invalid';
const section='7',kind='مراجعة أرشيفية';

async function scenario(label,files){
  const db=new PGlite(); await db.waitReady;
  let applied=0,checks=0;
  const test=async(name,fn)=>{await fn();checks++;console.log('PASS',label,name);};
  const rows=async(sql,args=[]) => (await db.query(sql,args)).rows;
  const one=async(sql,args=[]) => (await rows(sql,args))[0];
  const setActor=async(who)=>{
    await db.exec(who==='guest'?'RESET ROLE; SET ROLE anon;':'RESET ROLE; SET ROLE authenticated;');
    const values=who==='guest'?['','','anon']:who==='owner'?[owner,ownerEmail,'authenticated']:[student,studentEmail,'authenticated'];
    await rows("select set_config('dot.uid',$1,false),set_config('dot.email',$2,false),set_config('dot.role',$3,false)",values);
  };
  const rpc=async(name,args=[])=>{
    const bind=args.map((_,i)=>'$'+(i+1)).join(',');
    return (await one('select public.'+name+'('+bind+') as value',args)).value;
  };
  const save=async(payload)=>rpc('bio_save',[JSON.stringify(payload)]);
  const archive=async(id)=>(await one('select to_jsonb(t) as value from public.bio_items t where id=$1',[id]))?.value;
  try{
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('dot.uid',true),'')::uuid $$;
      CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('dot.role',true),'') $$;
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT jsonb_build_object('email',current_setting('dot.email',true)) $$;
      GRANT USAGE ON SCHEMA auth TO anon,authenticated;
      CREATE TABLE auth.users(id uuid PRIMARY KEY,email text NOT NULL,email_confirmed_at timestamptz);
    `);
    await rows('INSERT INTO auth.users VALUES ($1,$2,now()),($3,$4,now())',[owner,ownerEmail,student,studentEmail]);
    await db.exec(fs.readFileSync(path.join(repo,'tests/dot-supabase-legacy.sql'),'utf8'));
    for(const f of files){
      try{await db.exec(fs.readFileSync(path.join(repo,f),'utf8'));}
      catch(error){throw new Error('install stopped at '+f+' ['+(error.code||'error')+']: '+error.message);}
      applied++;console.log('APPLIED',label,f);
    }
    const other='00000000-0000-0000-0000-000000000003';
    const reviewer='00000000-0000-0000-0000-000000000004';
    await rows("insert into auth.users values($1,'dot-second@university.invalid',now()),($2,'dot-reviewer@university.invalid',now())",[other,reviewer]);
    await rows("insert into public.profiles(id,role,full_name) values($1,'student','Fictional B'),($2,'student','Fictional reviewer')",[other,reviewer]);
    const actor=async (id)=>{
      await setActor('student');await rows("select set_config('dot.uid',$1,false)",[id]);
    };
    const association=(action,d)=>rpc('bio_association',[action,JSON.stringify(d)]);
    const view=(id)=>rpc('bio_league_standings',[id]);
    await setActor('owner'); await rpc('bio_control',[JSON.stringify({op:'account',target:reviewer,role:'reviewer',active:true})]);
    await setActor('student');await association('apply',{university:'Fixture University A',squad:'Fixture A'});
    const clubA=(await one("select id from public.bio_clubs where captain=auth.uid()")).id;
    await actor(other);await association('apply',{university:'Fixture University B',squad:'Fixture B'});
    const clubB=(await one("select id from public.bio_clubs where captain=auth.uid()")).id;
    await setActor('owner');
    await association('approve',{club:clubA,code:'FIXTURE-A'});await association('approve',{club:clubB,code:'FIXTURE-B'});
    const season=(await one(`insert into public.bio_seasons(title,brief,starts,deadline,closing)
         values('Fixture standings','Ordinary fictional contest',now()-interval '1 day',now()+interval '1 day',now()+interval '3 months') returning id`)).id;
    await association('judge',{season,target:owner});await association('judge',{season,target:reviewer});
    const register=async (club,n)=>one('insert into public.bio_teams(season,club,university,squad) values($1,$2,$3,$4) returning id',
      [season,club,'Fixture University '+n,'Fixture '+n]);
    await setActor('student');const teamA=(await register(clubA,'A')).id;
    await assert.rejects(register(clubA,'A'),/duplicate key/);
    await rows("insert into public.bio_entries(team,season,answer) values($1,$2,'Fictional challenge answer A')",[teamA,season]);
    await actor(other);const teamB=(await register(clubB,'B')).id;
    await rows("insert into public.bio_entries(team,season,answer) values($1,$2,'Fictional challenge answer B')",[teamB,season]);
    assert.deepEqual(await view(season),{closed:false,standings:[]});
    console.log('PASS two approved fictional teams register and submit; duplicate registration refused and pre-deadline ranks empty');
    await db.exec('RESET ROLE');
    await rows("update public.bio_seasons set deadline=now()-interval '1 hour' where id=$1",[season]);
    await setActor('owner');
    const grade=(id,d,e,c)=>rows("insert into public.bio_scores(team,season,design,evidence,clarity,note) values($1,$2,$3,$4,$5,'Fictional judge note')",[id,season,d,e,c]);
    await grade(teamA,38,32,20);await grade(teamB,35,25,10);
    await assert.rejects(grade(teamA,38,32,20),/duplicate key/);
    await actor(reviewer);await grade(teamA,34,30,16);await grade(teamB,35,25,20);
    assert.equal((await rows("select team from public.bio_scores where season=$1",[season])).length,2);
    assert.deepEqual(await view(season),{closed:false,standings:[]});
    await setActor('student');assert.deepEqual(await view(season),{closed:false,standings:[]});
    console.log('PASS two real rubric judges, duplicate score refused, ranks still withheld while judging');
    await db.exec('RESET ROLE');
    await rows("update public.bio_seasons set starts=now()-interval '4 months',deadline=now()-interval '2 months',closing=now()-interval '1 month' where id=$1",[season]);
    await setActor('student');
    const official=await view(season);
    assert.equal(official.closed,true);
    assert.deepEqual(official.standings.map(r=>[r.squad,r.average,r.rank,r.reviews]),[['Fixture A',85,1,2],['Fixture B',75,2,2]]);
    for(const row of official.standings) assert.deepEqual(Object.keys(row).sort(),['average','rank','reviews','squad','team','university']);
    assert.deepEqual(await rows("select team from public.bio_scores where season=$1",[season]),[]);
    console.log('PASS exact server averages and ranks after closing; no raw notes or judge IDs exposed');
    await setActor('owner');await assert.rejects(grade(teamB,35,25,10),/row-level security/);
    console.log('PASS score changes remain unavailable after authoritative closing');
  }finally{await db.close();}
}
await scenario('league',[...legacy,...rules,'phase3-limits.sql','supabase/experimental/hosted-review/league-standings-staged.sql']);
