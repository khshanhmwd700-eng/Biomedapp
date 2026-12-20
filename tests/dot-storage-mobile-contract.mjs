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
const candidate=load(join(repo,'supabase/experimental/hosted-review/BIOMEDAPP_TEST_RECORDS_MOBILE.sql'));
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
  await db.exec(candidate);
  await db.exec(`
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text UNIQUE,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    CREATE TABLE storage.objects(bucket_id text REFERENCES storage.buckets(id),name text,PRIMARY KEY(bucket_id,name));
    ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT USAGE ON SCHEMA storage TO authenticated,anon;
    GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated;
    GRANT SELECT ON storage.objects TO anon;
  `);
  const attachment=load(process.argv[3]||join(repo,'supabase/experimental/hosted-review/BIOMEDAPP_TEST_STORAGE_MOBILE.sql'));
  await q("UPDATE auth.users SET email='wrong@example.invalid' WHERE id=$1",[uid(2)]);
  await assert.rejects(db.exec(attachment),/BIOMEDAPP_TEST_STORAGE_FIXTURE_MISMATCH/);
  await db.exec('ROLLBACK');
  assert.deepEqual((await q('select count(*)::int as n from storage.buckets'))[0],{n:0});
  await q("UPDATE auth.users SET email=$1 WHERE id=$2",[student,uid(2)]);
  await db.exec("CREATE FUNCTION public.biomedapp_fixture_attachment_capability(uuid) RETURNS jsonb LANGUAGE sql AS $$ SELECT '{}'::jsonb $$");
  await assert.rejects(db.exec(attachment),/already exists/);
  await db.exec('ROLLBACK');
  assert.deepEqual((await q(`select
    (select count(*)::int from storage.buckets) as buckets,
    (select count(*)::int from pg_policies where schemaname='storage' and policyname like 'dot_project_fixture%') as policies,
    to_regprocedure('public.biomedapp_fixture_attachment_own_path(text)') IS NULL AS no_helper`))[0],{buckets:0,policies:0,no_helper:true});
  await db.exec("DROP FUNCTION public.biomedapp_fixture_attachment_capability(uuid)");
  const installed=await db.exec(attachment);
  assert.deepEqual(installed.at(-1).rows,[{result:'BIOMEDAPP_TEST_STORAGE_SQL_INSTALLED',private_bucket_present:true,readiness_rpc_present:true}]);
  console.log('PASS wrong identity refusal, late failure atomic rollback, and post-commit marker');
  assert.deepEqual((await q("select public,file_size_limit::int as bytes,allowed_mime_types as mime from storage.buckets"))[0],
    {public:false,bytes:1024,mime:['text/plain']});
  console.log('PASS fixture private bucket configuration');
  await assert.rejects(db.exec(attachment),/fixture bucket already exists/);
  await db.exec("ROLLBACK");
  assert.equal((await q("select count(*)::int as n from storage.buckets"))[0].n,1);
  console.log("PASS repeated installation refuses with existing fixture unchanged");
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
  const cap=async(id)=> (await q('SELECT public.biomedapp_fixture_attachment_capability($1) AS cap',[id]))[0].cap;
  const checked=await cap(deposit.deposit_id);
  assert.deepEqual(checked,{version:'biomedapp-attachment-fixture-v1',bucket:'biomedapp-dot-project-fixture-v1',ready:true,own_deposit:true});
  assert.equal((await cap(null)).own_deposit,false);
  await role(1);
  const ownerCap=await cap(deposit.deposit_id);
  assert.equal(ownerCap.ready,false);
  assert.equal(ownerCap.own_deposit,false);
  await role(2);
  console.log('PASS companion readiness metadata and author scoping');
  const bucket='biomedapp-dot-project-fixture-v1', key=deposit.deposit_id+'/fixture.txt';
  await q('insert into storage.objects values ($1,$2)',[bucket,key]);
  assert.deepEqual(await q('select name from storage.objects'),[{name:key}]);
  console.log('PASS authorized author Storage metadata insert and read');
  assert.deepEqual(await q('delete from storage.objects where name=$1 returning name',[key]),[{name:key}]);
  assert.deepEqual(await q('select name from storage.objects'),[]);
  console.log('PASS authorized author Storage metadata delete and readback');
  await db.exec('RESET ROLE');
  assert.deepEqual((await q("select count(*)::int as n from pg_policies where schemaname='storage' and policyname LIKE 'dot_project_fixture%' and permissive='RESTRICTIVE'"))[0],{n:7});
  console.log('PASS scoped restrictive policies including no overwrite and protected bucket config');
  await role(2);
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
  console.log(n+'/7 preserved project database checks passed');
} finally { await db.close(); }
