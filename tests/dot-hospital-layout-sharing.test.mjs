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
      try{await db.exec(fs.readFileSync((f==='shared-layout.sql' ? (process.argv[3]||path.join(repo,'supabase/experimental/hosted-review/hospital-layout-sharing-staged.sql')) : path.join(repo,f)),'utf8'));}
      catch(error){throw new Error('install stopped at '+f+' ['+(error.code||'error')+']: '+error.message);}
      applied++;console.log('APPLIED',label,f);
    }
    const call=(name,args=[])=>rpc(name,args);
    const view=(draft=false)=>call('bio_hospital_layout_read',['fixture-scene',draft]);
    const write=(revision,op,items=null)=>call('bio_hospital_layout_write',['fixture-scene',revision,op,items===null?null:JSON.stringify(items)]);
    const a={id:'f1',prototype:'chair',x:500,z:500,rotation:0};
    const b={id:'f2',prototype:'chair',x:1500,z:500,rotation:0};
    await setActor('owner');
    await assert.rejects(write(0,'save',[a]),/manifest not installed/);
    await db.exec('RESET ROLE');
    await rows("INSERT INTO biomed_internal.hospital_layout_scenes(scene) VALUES('fixture-scene')");
    await rows("INSERT INTO biomed_internal.hospital_layout_poses VALUES ('fixture-scene','chair',500,500,0,500,500),('fixture-scene','chair',1500,500,0,500,500)");
    console.log('PASS unseeded manifest refuses writes; fictional reviewed anchors only');
    await setActor('student');
    assert.equal(await view(),null);assert.equal(await view(true),null);
    await assert.rejects(write(0,'save',[a]),/management required/);
    await setActor('owner');
    await call('bio_control',[JSON.stringify({op:'rule',scope:'member',target:student,section:'1',rights:{manage:true,publish:false}})]);
    await setActor('student');
    assert.equal((await write(0,'save',[a])).revision,1);
    assert.deepEqual((await view(true)).items,[a]);
    await assert.rejects(write(1,'publish'),/publishing required/);
    await setActor('guest');
    assert.equal(await view(),null);assert.equal(await view(true),null);
    console.log('PASS real section manage grant enables private draft only, not publication');
    await setActor('owner');
    assert.equal((await write(1,'publish')).published_revision,1);
    await setActor('guest');
    assert.deepEqual(await view(),{scene:'fixture-scene',revision:1,items:[a]});
    console.log('PASS explicit canonical owner publication gives guest additive objects only');
    await setActor('student');
    await assert.rejects(write(1,'save',[b]),/reread/);
    assert.equal((await write(2,'save',[a,b])).revision,3);
    await assert.rejects(write(3,'save',[a,{...b,x:500}]),/Invalid hospital layout/);
    await assert.rejects(write(3,'save',[{...a,prototype:'unknown'}]),/Invalid hospital layout/);
    await setActor('guest');
    assert.deepEqual((await view()).items,[a]);
    console.log('PASS draft does not overwrite publication; stale/unknown/overlap rejected');
    await setActor('owner');
    await call('bio_control',[JSON.stringify({op:'rule',scope:'member',target:student,section:'1',rights:{manage:false,publish:false}})]);
    await setActor('student');
    assert.equal(await view(true),null);
    await assert.rejects(write(3,'save',[a]),/management required/);
    assert.deepEqual((await view()).items,[a]);
    console.log('PASS current section grant revocation immediately hides draft and blocks save without suppressing ordinary public snapshot');
    await setActor('owner');
    const sectionSettings=await call('bio_save',[JSON.stringify({section:'1',kind:'settings',title:'Fictional hospital settings',body:'',meta:{availability:'قيد الصيانة'},state:'published'})]);
    await setActor('guest');assert.equal(await view(),null);
    await setActor('student');assert.equal(await view(),null);
    await setActor('owner');assert.deepEqual((await view()).items,[a]);
    const clock = await one('select updated::text as stamp from public.bio_items where id=$1',[sectionSettings]);
    await call('bio_save',[JSON.stringify({id:sectionSettings,updated:clock.stamp,section:'1',kind:'settings',title:'Fictional hospital settings',body:'',meta:{availability:'متاح'},state:'published'})]);
    await setActor('guest');assert.deepEqual((await view()).items,[a]);
    console.log('PASS maintenance mode suppresses published placement for ordinary readers until reopened; canonical owner semantics preserved');
    await setActor('owner');
    await db.exec('BEGIN');
    assert.equal((await write(3,'unpublish')).published_revision,null);
    await db.exec('ROLLBACK');
    await setActor('guest');
    assert.deepEqual((await view()).items,[a]);
    await setActor('owner');
    await write(3,'unpublish');
    await setActor('guest');
    assert.equal(await view(),null);
    console.log('PASS rollback preserves public state and explicit unpublish removes it');
  } finally { await db.close(); }
}
await scenario('hospital-shared',[...legacy,...rules,'phase3-limits.sql','shared-layout.sql']);
