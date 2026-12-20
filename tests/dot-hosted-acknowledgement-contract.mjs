import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=process.argv[2]||path.join(here,'..');
const candidate=process.argv[3]||path.join(repo,'supabase/experimental','hosted-review/biomedapp_test_records.sql');
const db=new PGlite();
await db.waitReady;
const ids={owner:'00000000-0000-0000-0000-000000000001',student:'00000000-0000-0000-0000-000000000002'};
const email={owner:'dot-owner@example.invalid',student:'dot-student@university.invalid'};
const migrations=[
 '20261218000100_protect_canonical_owner.sql','20261219000100_secure_rank_requests.sql',
 '20261219000200_secure_student_university_link.sql','20261219000300_restore_secure_activity_history.sql',
 '20261219000400_publish_reviewed_projects.sql','20261219000500_lock_down_client_mutations.sql',
 '20261219000600_scope_profile_access.sql'
];
const q=(sql,args=[])=>db.query(sql,args).then(r=>r.rows);
const one=async(sql,args)=>(await q(sql,args))[0];
const root=()=>db.exec('RESET ROLE');
async function actor(role){
 await db.exec('RESET ROLE; SET ROLE '+(role==='guest'?'anon':'authenticated'));
 await q("select set_config('dot.uid',$1,false),set_config('dot.email',$2,false),set_config('dot.role',$3,false)",
  [ids[role]||'',email[role]||'',role==='guest'?'anon':'authenticated']);
}
const issue=async reason=>{
 await actor('owner');
 return (await one('select public.biomedapp_issue_fixture_acknowledgement($1) as result',[reason])).result;
};
const verify=async serial=>{
 await actor('guest');
 return (await one('select public.biomedapp_verify_fixture_acknowledgement($1) as result',[serial])).result;
};
const revoke=async(serial,reason)=>{
 await actor('owner');
 return (await one('select public.biomedapp_revoke_fixture_acknowledgement($1,$2) as result',[serial,reason])).result;
};
const admin=async serial=>{
 await actor('owner');
 return (await one('select public.biomedapp_admin_fixture_acknowledgement($1) as result',[serial])).result;
};
let passed=0;
const test=async(label,fn)=>{await fn();console.log('PASS',label);passed++;};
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
 await q('INSERT INTO auth.users VALUES ($1,$2,now()),($3,$4,now())',[ids.owner,email.owner,ids.student,email.student]);
 await db.exec(fs.readFileSync(path.join(repo,'tests/dot-supabase-legacy.sql'),'utf8'));
 for(const f of migrations)await db.exec(fs.readFileSync(path.join(repo,'supabase/migrations',f),'utf8'));
 const candidateSql=fs.readFileSync(candidate,'utf8');
 await test('unready fixture refuses setup before any registry objects exist',async()=>{
   await assert.rejects(db.exec(candidateSql),/not-null constraint/);
   await db.exec('ROLLBACK');
   assert.equal((await one("select to_regclass('public.biomedapp_fixture_acknowledgements') as name")).name,null);
 });
 await q('UPDATE public.dot_supabase_fixture_guard SET ready=TRUE');
 await db.exec(candidateSql.replace('NULL::uuid,NULL::uuid',["'"+ids.owner+"'::uuid","'"+ids.student+"'::uuid"].join(',')));
 await test('registry RLS and grants expose verification but no direct row or anonymous administration',async()=>{
   const meta=await one(`select c.relrowsecurity as protects_rows,
     not exists(select 1 from unnest(array['anon','authenticated','service_role']) who
       where has_table_privilege(who,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')) as no_client_table_grants,
     has_function_privilege('anon','public.biomedapp_verify_fixture_acknowledgement(uuid)','EXECUTE') as verification_enabled,
     not has_function_privilege('anon','public.biomedapp_admin_fixture_acknowledgement(uuid)','EXECUTE') as admin_not_anonymous
     from pg_class c where c.oid='public.biomedapp_fixture_acknowledgements'::regclass`);
   assert.deepEqual(meta,{protects_rows:true,no_client_table_grants:true,verification_enabled:true,admin_not_anonymous:true});
 });
 await test('rolled-back issuance cannot be found via ordinary public verification',async()=>{
   await root();await db.exec('BEGIN');
   let draft;
   try{draft=await issue('Fictional rollback acknowledgement');}
   finally{await db.exec('ROLLBACK');}
   assert.deepEqual(await verify(draft.serial),{status:'unknown'});
 });
 let active;
 await test('canonical owner explicitly issues one fixture acknowledgement with a DB UUID',async()=>{
   active=await issue('Synthetic staff decision for the fictional recipient');
   assert.match(active.serial,/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
   assert.equal(active.status,'active');
   const details=await admin(active.serial);
   assert.equal(details.recipient_id,ids.student);assert.equal(details.issued_by,ids.owner);
   assert.equal(details.issue_reason,'Synthetic staff decision for the fictional recipient');
 });
 await test('ordinary duplicate issuance returns the same serial and keeps the first private reason',async()=>{
   assert.deepEqual(await issue('Fictional retry does not overwrite original evidence'),active);
   const details=await admin(active.serial);
   assert.equal(details.issue_reason,'Synthetic staff decision for the fictional recipient');
   await root();
   assert.equal((await one('select count(*)::int as n from public.biomedapp_fixture_acknowledgements')).n,1);
 });
 await test('exact anonymous verification shows kind and active state only; unknown is minimal',async()=>{
   assert.deepEqual(await verify(active.serial),{kind:'fixture_manual_acknowledgement',status:'active'});
   assert.deepEqual(await verify('00000000-0000-0000-0000-000000000003'),{status:'unknown'});
 });
 await test('canonical owner revokes once; verification changes immediately with no private detail',async()=>{
   assert.deepEqual(await revoke(active.serial,'Fictional correction'),{serial:active.serial,status:'revoked'});
   assert.deepEqual(await verify(active.serial),{kind:'fixture_manual_acknowledgement',status:'revoked'});
   const details=await admin(active.serial);
   assert.equal(details.revoke_reason,'Fictional correction');assert.equal(details.revoked_by,ids.owner);
   assert.ok(details.revoked_at);
 });
 await test('retry does not un-revoke or replace original administrative revocation reason',async()=>{
   const prior=await admin(active.serial);
   assert.deepEqual(await revoke(active.serial,'Fictional duplicate revoke'),{serial:active.serial,status:'revoked'});
   assert.deepEqual(await issue('Ordinary issue retry after revocation'),{serial:active.serial,status:'revoked'});
   const after=await admin(active.serial);
   assert.equal(after.revoke_reason,prior.revoke_reason);assert.equal(after.revoked_at,prior.revoked_at);
   assert.deepEqual(await verify(active.serial),{kind:'fixture_manual_acknowledgement',status:'revoked'});
 });
 console.log('OPTIONAL FIXTURE ACKNOWLEDGEMENT:',passed+'/8 ordinary contract checks; no hosted test or certificate publication');
}finally{await db.close();}
