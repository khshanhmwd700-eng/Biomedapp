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
const reviewSQL=load(join(repo,'supabase/experimental/hosted-review/fixture-project-review-staged.sql'));
try {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('dot.uid',true),'')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('dot.role',true),'') $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT jsonb_build_object('email',current_setting('dot.email',true)) $$;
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
  await assert.rejects(db.exec(reviewSQL),/Scoped fictional private project fixture required/);
  await db.exec('ROLLBACK');
  assert.equal((await q("select to_regclass('public.dot_private_project_deposits') as found"))[0].found,null);
  pass('Refuses unready fixture before installing objects');
  await db.exec("UPDATE public.dot_supabase_fixture_guard SET ready=true");
  await db.exec(candidate.replace('NULL::uuid,NULL::uuid',["'"+uid(1)+"'::uuid","'"+uid(2)+"'::uuid"].join(',')));
  await role(2);
  assert.deepEqual((await q('select public.biomedapp_fixture_integration_capabilities() as cap'))[0].cap,
    {fixture_version:'biomedapp-hosted-fixture-v1',project_deposits:true,manual_acknowledgements:true});
  console.log('PASS marker authenticated safe shape');
  assert.deepEqual((await q(`SELECT
    (SELECT bool_and(relrowsecurity) FROM pg_class WHERE relname IN ('dot_private_project_deposits','dot_private_project_revisions')) AS rls,
    has_table_privilege('authenticated','public.dot_private_project_deposits','SELECT') AS direct_read,
    has_table_privilege('authenticated','public.dot_private_project_revisions','UPDATE') AS direct_revision_edit,
    has_function_privilege('anon','public.biomedapp_fixture_project_read(uuid)','EXECUTE') as anon_read`))[0],
    {rls:true,direct_read:false,direct_revision_edit:false,anon_read:false});
  pass('RLS enabled; no direct author reads, edits, or anonymous lookup grant');
  const register=(key,label='Fictional apparatus',note='First draft')=>q('SELECT * FROM public.biomedapp_fixture_project_register($1,$2,$3)',[key,label,note]);
  const read=(id)=>q('SELECT * FROM public.biomedapp_fixture_project_read($1)',[id]);
  const revise=(id,key,version=1,note='Second draft')=>q('SELECT * FROM public.biomedapp_fixture_project_revise($1,$2,$3,$4,$5)',[id,key,version,'Fictional apparatus revised',note]);
  await role(2);
  const [deposit]=await register(uid(10));
  assert.match(deposit.deposit_id,/^[\da-f-]{36}$/i);
  assert.notEqual(deposit.deposit_id,uid(10));
  assert.equal(deposit.revision_no,1);
  assert(deposit.registered_at instanceof Date && deposit.recorded_at>=deposit.registered_at);
  assert.deepEqual((await read(deposit.deposit_id)).map(x=>[x.revision_no,x.revision_note]),[[1,'First draft']]);
  pass('Fictional author registers and privately reads a server-ID/server-time record');
  assert.deepEqual(await register(uid(10)),[deposit]);
  await assert.rejects(register(uid(10),'Changed label'),/different metadata/);
  pass('Registration retry stable; changed metadata is not accepted as the original request');
  await role(1);
  assert.deepEqual(await read(deposit.deposit_id),[]);
  const [ownerDeposit]=await register(uid(10));
  assert.notEqual(ownerDeposit.deposit_id,deposit.deposit_id);
  assert.equal((await read(ownerDeposit.deposit_id)).length,1);
  await role(2);
  assert.deepEqual(await read(ownerDeposit.deposit_id),[]);
  pass('Both fixture authors get private ledgers; canonical owner sees only own deposits');
  const [second]=await revise(deposit.deposit_id,uid(20));
  assert.equal(second.revision_no,2);
  assert.equal(+second.registered_at,+deposit.registered_at);
  assert(second.recorded_at>=deposit.recorded_at);
  assert.deepEqual((await read(deposit.deposit_id)).map(x=>[x.revision_no,x.revision_note]),[[1,'First draft'],[2,'Second draft']]);
  pass('Revision appends metadata; original entry and timestamps remain');
  assert.deepEqual(await revise(deposit.deposit_id,uid(20)),[second]);
  await assert.rejects(revise(deposit.deposit_id,uid(20),1,'Changed retry'),/different metadata/);
  await assert.rejects(revise(deposit.deposit_id,uid(21),1),/Revision changed/);
  assert.equal((await read(deposit.deposit_id)).length,2);
  pass('Revision retry stable; stale base or changed retry does not create a revision');
  await db.exec('BEGIN');
  const [third]=await revise(deposit.deposit_id,uid(30),2);
  assert.equal(third.revision_no,3);
  await db.exec('ROLLBACK');
  assert.equal((await read(deposit.deposit_id)).length,2);
  pass('Rollback leaves previously committed history intact');
  await db.exec('RESET ROLE');
  await db.exec(reviewSQL);
  const request=(id,rev)=>q('select public.biomedapp_fixture_project_review_request($1,$2) as v',[id,rev]).then(r=>r[0].v);
  const shared=(id)=>q('select public.biomedapp_fixture_project_review_read($1) as v',[id]).then(r=>r[0].v);
  const decide=(id,status,feedback)=>q('select public.biomedapp_fixture_project_review_decide($1,$2,$3) as v',[id,status,feedback]).then(r=>r[0].v);
  await role(2);
  const [r1]=await register(uid(61),'Original shareable label','Private note never shared');
  const requestId=await request(r1.deposit_id,1);
  assert.match(requestId,/^[0-9a-f-]{36}$/);
  assert.equal(await request(r1.deposit_id,1),requestId);
  assert.equal(await request(r1.deposit_id,2),null);
  assert.equal(await request(ownerDeposit.deposit_id,1),null);
  assert.equal((await shared(requestId)).status,'pending');
  pass('One explicit review request per author-owned revision, duplicate retry stable');
  await revise(r1.deposit_id,uid(62),1,'Second private note');
  await role(1);
  assert.deepEqual(await read(r1.deposit_id),[]);
  const receipt=await shared(requestId);
  assert.equal(receipt.shared_label,'Original shareable label');assert.equal(receipt.revision_no,1);
  assert.deepEqual(Object.keys(receipt).sort(),['decided_at','feedback','review_id','revision_no','revision_recorded_at','shared_at','shared_label','status']);
  assert.equal(+new Date(receipt.revision_recorded_at),+r1.recorded_at);
  pass('Owner receives only opted-in immutable label snapshot, never private notes, identities or later revisions');
  await db.exec('BEGIN');
  assert.equal((await decide(requestId,'changes_requested','Fictional rollback')).status,'changes_requested');
  await db.exec('ROLLBACK');
  assert.equal((await shared(requestId)).status,'pending');
  const final=await decide(requestId,'accepted','Fictional review passed');
  assert.equal(final.status,'accepted');
  assert.deepEqual(await decide(requestId,'accepted','Fictional review passed'),final);
  await assert.rejects(decide(requestId,'changes_requested','Different fixture feedback'),/different immutable decision/);
  await role(2);assert.deepEqual(await shared(requestId),final);
  pass('Decision rolls back cleanly, and committed review is durable, idempotent and not overwritten');
  const secondRequest=await request(r1.deposit_id,2);
  assert.notEqual(secondRequest,requestId);
  assert.equal((await shared(secondRequest)).status,'pending');
  await db.exec('RESET ROLE');
  assert.deepEqual((await q(`select (select count(*)::int from public.dot_fixture_project_review_decisions) as decisions,
   not has_function_privilege('anon','public.biomedapp_fixture_project_review_read(uuid)','EXECUTE') as no_guest,
   not has_table_privilege('authenticated','public.dot_fixture_project_review_decisions','UPDATE') as no_update`))[0],
   {decisions:1,no_guest:true,no_update:true});
  pass('Later revision gets a new pending review; no public reader or direct decision editing');
  console.log(n+'/12 project and scoped review fixture checks passed');
} finally { await db.close(); }
