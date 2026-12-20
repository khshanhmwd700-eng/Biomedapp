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
    const classroom=async(op,extra={})=>rpc('bio_learning',[JSON.stringify({op,...extra})]);
    const receipt=(task,issue=false)=>rpc('biomedapp_fixture_training_receipt',[task,issue]);
    const verify=(serial)=>rpc('biomedapp_fixture_training_verify',[serial]);
    const revoke=(serial,reason)=>rpc('biomedapp_fixture_training_revoke',[serial,reason]);
    await setActor('owner');
    const room=(await classroom('create',{body:'Fictional instruction',university:'Fixture University',department:'Biomedical',stage:'Stage 1'})).id;
    const invite=(await classroom('list'))[0].invite;
    const task=(await classroom('task',{id:room,body:'Explain fictional fixture',resource:'11',due:'2099-01-01T00:00:00Z'})).id;
    await setActor('student');
    assert.deepEqual(await receipt(task,true),{status:'not_eligible'});
    await classroom('join',{id:invite});
    await classroom('submit',{id:task,body:'Fictional answer'});
    await setActor('owner');
    const answer=(await classroom('tasks',{id:room}))[0].answers[0].id;
    await classroom('grade',{id:answer,grade:85,body:'Fictional feedback'});
    await setActor('student');
    assert.deepEqual(await receipt(task,true),{status:'not_eligible'});
    console.log('PASS graded but undesignated classroom task cannot issue a receipt');
    await setActor('owner');
    assert.equal(await rpc('biomedapp_fixture_training_designate',[task,90,true]),true);
    await setActor('student');
    assert.deepEqual(await receipt(task,true),{status:'not_eligible'});
    await setActor('owner');
    await classroom('grade',{id:answer,grade:90,body:'Fictional grade revised'});
    await setActor('student');
    assert.deepEqual(await receipt(task),{status:'eligible'});
    console.log('PASS server evidence drives threshold, with equality accepted and no automatic issuance');
    await db.exec('BEGIN');
    assert.equal((await receipt(task,true)).status,'active');
    await db.exec('ROLLBACK');
    assert.deepEqual(await receipt(task),{status:'eligible'});
    const issued=await receipt(task,true);
    assert.equal(issued.status,'active');assert.match(issued.serial,/^[0-9a-f-]{36}$/);
    assert.deepEqual(await receipt(task,true),issued);assert.deepEqual(await receipt(task),issued);
    await db.exec('RESET ROLE');
    assert.equal((await one('select count(*)::int as n from biomed_internal.fixture_training_receipts')).n,1);
    assert.equal((await one("select has_function_privilege('anon','public.biomedapp_fixture_training_receipt(uuid,boolean)','EXECUTE') as y")).y,false);
    console.log('PASS rollback, one serial across retries and private readback only');
    await setActor('owner');
    await classroom('grade',{id:answer,grade:50,body:'Fictional score correction'});
    await setActor('student');
    assert.deepEqual(await receipt(task),{...issued,status:'evidence_changed'});
    assert.deepEqual(await receipt(task,true),{...issued,status:'evidence_changed'});
    await setActor('owner');
    await classroom('grade',{id:answer,grade:95,body:'Fictional final correction'});
    assert.equal(await rpc('biomedapp_fixture_training_designate',[task,90,false]),true);
    await setActor('student');
    assert.equal((await receipt(task)).status,'evidence_changed');
    console.log('PASS grade correction and disabled designation never create a replacement receipt');
    await setActor('owner');
    await rpc('biomedapp_fixture_training_designate',[task,90,true]);
    await setActor('student');
    assert.deepEqual(await receipt(task),issued);
    await classroom('submit',{id:task,body:'New fictitious answer waiting for grade'});
    assert.equal((await receipt(task,true)).status,'evidence_changed');
    console.log('PASS newest pending evidence does not inherit prior active completion');
    assert.equal((await verify(issued.serial)).status,'evidence_changed');
    await assert.rejects(revoke(issued.serial,'record_error'),e=>e.code==='42501');
    assert.deepEqual(await verify('00000000-0000-4000-8000-000000000999'),{status:'not_found'});
    await setActor('owner');
    assert.deepEqual(Object.keys(await verify(issued.serial)).sort(),['issued_at','serial','status']);
    await assert.rejects(revoke(issued.serial,'unstructured free text'),e=>e.code==='22023');
    await db.exec('BEGIN');
    assert.equal((await revoke(issued.serial,'record_error')).status,'revoked');
    await db.exec('ROLLBACK');
    assert.equal((await verify(issued.serial)).status,'evidence_changed');
    const revocation=await revoke(issued.serial,'record_error');
    assert.deepEqual(await revoke(issued.serial,'record_error'),revocation);
    await assert.rejects(revoke(issued.serial,'duplicate'),e=>e.code==='22023');
    console.log('PASS canonical owner logs one revocation; retries and rollback remain deterministic');
    const latest=(await classroom('tasks',{id:room}))[0].answers.find(a=>a.body.startsWith('New fictitious'));
    await classroom('grade',{id:latest.id,grade:100,body:'Approved in fixture'});
    await setActor('student');
    assert.deepEqual(await receipt(task,true),{...issued,status:'revoked'});
    assert.equal((await verify(issued.serial)).status,'revoked');
    await setActor('guest');
    await assert.rejects(verify(issued.serial),e=>e.code==='42501');
    console.log('PASS serial lookup is scoped and improved grade cannot reinstate or replace revoked receipt');
    await db.exec('RESET ROLE');
    assert.equal((await one('select count(*)::int as n from biomed_internal.fixture_training_revocations')).n,1);
    assert.equal((await one('select count(*)::int as n from biomed_internal.fixture_training_receipts')).n,1);
    assert.equal((await one("SELECT has_table_privilege('authenticated','biomed_internal.fixture_training_revocations','DELETE') AS allowed")).allowed,false);
    const deposit=(await rows('SELECT deposit_id FROM public.dot_private_project_deposits')).length;
    assert.equal(deposit,0);
    await setActor('student');
    const [project]=await rows("SELECT * FROM public.biomedapp_fixture_project_register('00000000-0000-4000-8000-000000000101','Fictional backup project','Synthetic first version')");
    await db.exec('RESET ROLE');
    // Two independent copies: bytes are intentionally NOT stored inside PostgreSQL.
    const temp=fs.mkdtempSync(path.join(await import('node:os').then(os=>os.tmpdir()),'biomed-local-restore-'));
    let restored;
    try{
      const snapshot=await db.dumpDataDir('gzip');
      const sqlDump=path.join(temp,'db.tar.gz'), fixtureObject=path.join(temp,'backup-fixture.txt'), restoredObject=path.join(temp,'restored-fixture.txt');
      const bytes=Buffer.from('BIOMEDAPP synthetic attachment fixture v1\n');
      await fs.promises.writeFile(sqlDump,Buffer.from(await snapshot.arrayBuffer()),{mode:0o600});
      await fs.promises.writeFile(fixtureObject,bytes,{mode:0o600});
      restored=new PGlite({loadDataDir:new Blob([await fs.promises.readFile(sqlDump)])});
      await restored.waitReady;
      async function restoredRole(who){
        await restored.exec('RESET ROLE; SET ROLE authenticated');
        await restored.query("select set_config('dot.uid',$1,false),set_config('dot.email',$2,false),set_config('dot.role','authenticated',false)",who==='owner'?[owner,ownerEmail]:[student,studentEmail]);
      }
      await restoredRole('student');
      const check=(await restored.query('select public.biomedapp_fixture_training_verify($1) as value',[issued.serial])).rows[0].value;
      assert.equal(check.status,'revoked');
      assert.equal(check.serial,issued.serial);
      assert.equal((await restored.query('select revision_note from public.biomedapp_fixture_project_read($1)',[project.deposit_id])).rows[0].revision_note,'Synthetic first version');
      await restoredRole('owner');
      assert.deepEqual((await restored.query('select * from public.biomedapp_fixture_project_read($1)',[project.deposit_id])).rows,[]);
      assert.equal(fs.existsSync(restoredObject),false,'Restoring PostgreSQL must not stand in for a file restore');
      await fs.promises.copyFile(fixtureObject,restoredObject);
      assert.deepEqual(await fs.promises.readFile(restoredObject),bytes);
      console.log('PASS independent PostgreSQL restore retains revocation and private scope; separate fixture file restored byte-for-byte');
    }finally{
      if(restored)await restored.close();
      fs.rmSync(temp,{recursive:true,force:true});
    }

  } finally {await db.close();}
}
await scenario('training',[...legacy,...rules,'phase3-limits.sql','phase3-learning.sql',
 'supabase/experimental/hosted-review/BIOMEDAPP_TEST_RECORDS_MOBILE.sql','supabase/experimental/hosted-review/fixture-training-receipt-staged.sql']);
