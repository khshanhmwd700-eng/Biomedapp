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
      try{await db.exec(fs.readFileSync(f==='phase3-learning.sql' ? (process.argv[3]||path.join(repo,f)) : path.join(repo,f),'utf8'));}
      catch(error){throw new Error('install stopped at '+f+' ['+(error.code||'error')+']: '+error.message);}
      applied++;console.log('APPLIED',label,f);
    }
    const studentB='00000000-0000-0000-0000-000000000003';
    await rows("insert into auth.users values ($1,'dot-second@university.invalid',now())",[studentB]);
    await rows("insert into public.profiles(id,role,full_name,email) values($1,'student','Second fictional student','dot-second@university.invalid')",[studentB]);
    const setB=async()=>{
      await setActor('student');
      await rows("select set_config('dot.uid',$1,false),set_config('dot.email','dot-second@university.invalid',false)",[studentB]);
    };
    const classroom=async(op,extra={})=>rpc('bio_learning',[JSON.stringify({op,...extra})]);
    await setActor('owner');
    const roomId=(await classroom('create',{body:'Fictional classroom',university:'Fixture University',department:'Biomedical Education',stage:'Stage 1'})).id;
    const teacherRoom=(await classroom('list'))[0];
    assert.equal(teacherRoom.id,roomId);assert.equal(teacherRoom.teacher,true);assert.equal(typeof teacherRoom.invite,'string');
    console.log('PASS teacher room and invitation persist on server readback');
    await setActor('student');assert.deepEqual(await classroom('list'),[]);
    const joined=await classroom('join',{id:teacherRoom.invite});
    assert.deepEqual(await classroom('join',{id:teacherRoom.invite}),joined);
    assert.deepEqual((await classroom('list')).map(x=>[x.id,x.teacher,x.invite]),[[roomId,false,null]]);
    console.log('PASS ordinary duplicate join returns original room and does not duplicate membership');
    await setActor('owner');
    const taskId=(await classroom('task',{id:roomId,body:'Explain the fictional sensor',resource:'11',due:'2099-01-01T00:00:00Z'})).id;
    await setActor('student');
    assert.deepEqual((await classroom('tasks',{id:roomId})).map(x=>x.id),[taskId]);
    await classroom('submit',{id:taskId,body:'Student A response'});
    await classroom('submit',{id:taskId,body:'Student A revised response'});
    await setB();assert.deepEqual(await classroom('list'),[]);
    await classroom('join',{id:teacherRoom.invite});
    assert.deepEqual((await classroom('tasks',{id:roomId}))[0].answers,[]);
    await classroom('submit',{id:taskId,body:'Student B response'});
    assert.deepEqual((await classroom('tasks',{id:roomId}))[0].answers.map(x=>x.body),['Student B response']);
    console.log('PASS published task persists and each student sees only own response');
    await setActor('owner');
    const answers=(await classroom('tasks',{id:roomId}))[0].answers;
    assert.equal(answers.length,3);
    const selected=answers.find(x=>x.body==='Student A revised response');
    await classroom('grade',{id:selected.id,grade:0,body:'Fictional feedback'});
    await setActor('student');
    const aResults=(await classroom('tasks',{id:roomId}))[0].answers;
    assert.equal(aResults.length,2);
    assert.deepEqual(aResults.map(x=>x.body).sort(),['Student A response','Student A revised response']);
    assert.equal(aResults.find(x=>x.id===selected.id).grade,0);
    assert.equal(aResults.find(x=>x.id===selected.id).feedback,'Fictional feedback');
    await setB();
    const bResults=(await classroom('tasks',{id:roomId}))[0].answers;
    assert.equal(bResults.length,1);assert.equal(bResults[0].grade,null);
    console.log('PASS teacher grade zero and feedback persist to correct student without altering the other');
    await setActor('owner');
    await db.exec('BEGIN');
    await classroom('create',{body:'Rolled back room',university:'Fixture University',department:'Biomedical Education',stage:'Stage 1'});
    await db.exec('ROLLBACK');
    assert.deepEqual((await classroom('list')).map(x=>x.id),[roomId]);
    console.log('PASS ordinary rollback preserves existing classroom and discards unfinished save');
    return true;
  } finally { await db.close(); }
}
await scenario('classroom',[...legacy,...rules,'phase3-limits.sql','phase3-learning.sql']);
