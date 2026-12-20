import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
const root=dirname(dirname(fileURLToPath(import.meta.url)));
const repo=process.argv[2] || root;
const load=(p)=>readFileSync(p,'utf8');
const db=new PGlite();
await db.waitReady;
const q=(s,p=[])=>db.query(s,p).then(x=>x.rows);
const uid=(i)=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
const owner='dot-owner@example.invalid', student='dot-student@university.invalid';
const role=async(who)=>{
  await db.exec('RESET ROLE; SET ROLE '+(who?'authenticated':'anon'));
  await q("select set_config('dot.uid',$1,false),set_config('dot.email',$2,false),set_config('dot.role',$3,false)",
    [who?uid(who):'',who===1?owner:who===2?student:'',who?'authenticated':'anon']);
};
let n=0; const pass=(s)=>console.log('PASS',++n,s);
const candidate=load(join(repo,'supabase/experimental/hosted-review/biomedapp_test_records.sql'));
try {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('dot.uid',true),''),nullif(current_setting('request.jwt.claim.sub',true),''))::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('dot.role',true),''),nullif(current_setting('request.jwt.claim.role',true),'')) $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,jsonb_build_object('email',current_setting('dot.email',true))) $$;
    GRANT USAGE ON SCHEMA auth TO anon,authenticated;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,email text NOT NULL,email_confirmed_at timestamptz);
  `);
  await q('INSERT INTO auth.users VALUES ($1,$2,now()),($3,$4,now())',[uid(1),owner,uid(2),student]);
  await db.exec(load(join(repo,'tests/dot-supabase-legacy.sql')));
  const migrations=join(repo,'supabase/migrations');
  const names=readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort();
  assert.equal(names.length,7,'Review migration changes before expanding this pinned fixture');
  for(const f of names) await db.exec(load(join(migrations,f)));
  console.log('Applied',names.length,'existing migrations');
  const dir=join(repo,'supabase/experimental/hosted-review');
  const classroom=load(join(dir,'fixture-classroom-narrow-staged.sql')), training=load(join(dir,'fixture-training-narrow-staged.sql'));
  await assert.rejects(db.exec(training),/classroom must be installed/);await db.exec('ROLLBACK');
  await db.exec(load(join(repo,'supabase/experimental/hosted-review/BIOMEDAPP_TEST_RECORDS_MOBILE.sql')));
  // Execute the literal end-user pasteable script, including its rollback smoke and success marker.
  assert.ok(classroom.includes('public.biomedapp_fixture_classroom'));
  const installed=await db.exec(load(join(dir,'BIOMEDAPP_TEST_CLASSROOM_TRAINING_INSTALL.sql')));
  assert.deepEqual(installed.at(-1).rows[0],{result:'CLASSROOM_TRAINING_INSTALLED_TESTED',ready:true});
  assert.deepEqual((await q(`select
    (select count(*)::int from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='biomed_fixture_classroom'
     and c.relname in ('training_rules','training_receipts','training_revocations') and c.relrowsecurity) as rls,
     not has_function_privilege('anon','public.biomedapp_narrow_training_receipt(uuid,boolean)','EXECUTE') AS private_only,
     to_regprocedure('public.biomedapp_fixture_training_receipt(uuid,boolean)') is null as broad_unchanged`))[0],
    {rls:3,private_only:true,broad_unchanged:true});
  pass('Prerequisite fails closed; isolated adapter adds distinct RLS tables and private RPCs only');
  const rpc=(name,args)=>q('SELECT public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS v',args).then(r=>r[0].v);
  const use=(op,x={})=>rpc('biomedapp_fixture_classroom',[JSON.stringify({op,...x})]);
  const receipt=(task,issue=false)=>rpc('biomedapp_narrow_training_receipt',[task,issue]);
  const designate=(task,grade,active)=>rpc('biomedapp_narrow_training_designate',[task,grade,active]);
  const revoke=(serial,reason)=>rpc('biomedapp_narrow_training_revoke',[serial,reason]);
  await role(1);
  const room=await use('create',{request_id:uid(20),text:'Fictional classroom'});
  assert.deepEqual(await use('create',{request_id:uid(20),text:'Fictional classroom'}),room);
  const due='2099-01-01T00:00:00Z';
  const task=(await use('task',{id:room.id,request_id:uid(21),text:'Fictional training task',due})).id;
  await role(2);
  assert.equal(await use('read',{id:room.id}),null);
  assert.deepEqual(await receipt(task,true),{status:'not_eligible'});
  assert.deepEqual(await use('join',{id:room.invitation}),{id:room.id});
  assert.deepEqual(await use('join',{id:room.invitation}),{id:room.id});
  const answer=await use('submit',{id:task,request_id:uid(22),text:'Fictional response'});
  assert.deepEqual(await use('submit',{id:task,request_id:uid(22),text:'Fictional response'}),answer);
  await role(1);await use('grade',{id:answer.id,grade:70,text:'Fictional correction'});
  await role(2);assert.deepEqual(await receipt(task,true),{status:'not_eligible'});
  pass('Real narrow classroom save, invitation and submission feed server eligibility; grading alone cannot issue');
  await role(1);assert.equal(await designate(task,75,true),true);
  await role(2);assert.deepEqual(await receipt(task,true),{status:'not_eligible'});
  await role(1);await use('grade',{id:answer.id,grade:75,text:'Fictional passing mark'});
  await role(2);assert.deepEqual(await receipt(task),{status:'eligible'});
  const issued=await receipt(task,true);
  assert.equal(issued.status,'active');
  assert.deepEqual(await receipt(task,true),issued);
  const verify=(serial)=>rpc('biomedapp_narrow_training_verify',[serial]);
  assert.deepEqual(await verify(issued.serial),{serial:issued.serial,issued_at:issued.issued_at,status:'active'});
  assert.deepEqual((await use('read',{id:room.id})).tasks[0].answers.map(a=>[a.id,a.grade]),[[answer.id,75]]);
  pass('At-threshold receipt uses authoritative grade, explicit issue, stable serial and existing classroom readback');
  await role(1);await use('grade',{id:answer.id,grade:74,text:'Fictional mark recheck'});
  await role(2);assert.equal((await receipt(task,true)).status,'evidence_changed');
  await role(1);await use('grade',{id:answer.id,grade:75,text:'Fictional correction'});
  await db.exec('BEGIN');assert.equal((await revoke(issued.serial,'record_error')).status,'revoked');await db.exec('ROLLBACK');
  await role(2);assert.deepEqual(await receipt(task),issued);
  pass('Evidence correction suspends ordinary status; an uncommitted withdrawal rolls back cleanly');
  await role(1);
  const revoked=await revoke(issued.serial,'test_cleanup');
  assert.deepEqual(await revoke(issued.serial,'test_cleanup'),revoked);
  await assert.rejects(revoke(issued.serial,'duplicate'),/already revoked/);
  await designate(task,1,true);await use('grade',{id:answer.id,grade:100,text:'Fictional later passing grade'});
  await role(2);
  assert.deepEqual(await receipt(task,true),{serial:issued.serial,issued_at:issued.issued_at,status:'revoked',revoked_at:revoked.revoked_at});
  assert.equal((await verify(issued.serial)).status,'revoked');
  await role(null);await assert.rejects(verify(issued.serial),e=>e.code==='42501');
  await db.exec('RESET ROLE');
  assert.deepEqual((await q(`select (select count(*)::int from biomed_fixture_classroom.training_receipts) receipts,
    (select count(*)::int from biomed_fixture_classroom.training_revocations) revocations`))[0],{receipts:1,revocations:1});
  pass('Committed revocation is irreversible through the API, reason private, no duplicate or replacement after restored evidence');
  await role(1);
  const nextTask=(await use('task',{id:room.id,request_id:uid(30),text:'Two fictional versions',due})).id;
  assert.equal(await designate(nextTask,49,true),true);
  await role(2);const first=await use('submit',{id:nextTask,request_id:uid(31),text:'First version'});
  await role(1);await use('grade',{id:first.id,grade:80,text:'Passing'});
  await role(2);assert.equal((await receipt(nextTask)).status,'eligible');
  const second=await use('submit',{id:nextTask,request_id:uid(32),text:'Second version'});
  assert.equal((await receipt(nextTask)).status,'not_eligible');
  await role(1);await use('grade',{id:second.id,grade:80,text:'Passing'});
  await role(2);assert.equal((await receipt(nextTask)).status,'eligible');
  pass('49 threshold uses latest version only: ungraded latest denies; latest 80 allows');
  } finally {await db.close();}
