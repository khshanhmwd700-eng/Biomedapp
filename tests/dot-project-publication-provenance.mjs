import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=process.argv[2]||path.join(here,'..');
const db=new PGlite();
await db.waitReady;
const ids={owner:'00000000-0000-0000-0000-000000000001',student:'00000000-0000-0000-0000-000000000002'};
const emails={owner:'dot-owner@example.invalid',student:'dot-student@university.invalid'};
const migrations=[
 '20261218000100_protect_canonical_owner.sql','20261219000100_secure_rank_requests.sql',
 '20261219000200_secure_student_university_link.sql','20261219000300_restore_secure_activity_history.sql',
 '20261219000400_publish_reviewed_projects.sql','20261219000500_lock_down_client_mutations.sql',
 '20261219000600_scope_profile_access.sql'
];
const q=(sql,params=[])=>db.query(sql,params).then(r=>r.rows);
const one=async(sql,params)=>(await q(sql,params))[0];
const asAdmin=()=>db.exec('RESET ROLE');
async function actor(kind){
 await db.exec('RESET ROLE; SET ROLE '+(kind==='guest'?'anon':'authenticated'));
 await q("select set_config('dot.uid',$1,false),set_config('dot.email',$2,false),set_config('dot.role',$3,false)",
  [ids[kind]||'',emails[kind]||'',kind==='guest'?'anon':'authenticated']);
}
const req='project-fixture-reviewed';
const payload=JSON.stringify({reqType:'project',title:'Fictional publication test',author:'Fictional display credit',problem:'Synthetic test submission',tools:'No real academic or user material'});
async function submit(id){await actor('student');return (await one('select public.biomedapp_submit_review_request($1,$2::jsonb) as result',[id,payload])).result;}
async function publish(id){await actor('owner');return (await one('select public.biomedapp_publish_reviewed_project($1) as result',[id])).result;}
const publicRows=async id=>{await actor('guest');return q('select id,request_id,title,author from public.biomedapp_projects where request_id=$1',[id]);};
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
 await q('INSERT INTO auth.users VALUES ($1,$2,now()),($3,$4,now())',[ids.owner,emails.owner,ids.student,emails.student]);
 await db.exec(fs.readFileSync(path.join(repo,'tests/dot-supabase-legacy.sql'),'utf8'));
 for(const f of migrations)await db.exec(fs.readFileSync(path.join(repo,'supabase/migrations',f),'utf8'));
 await test('fictional project submission stores authenticated submitter on pending row only',async()=>{
   const ack=await submit(req);assert.equal(ack.id,req);assert.equal(ack.status,'pending');
   await asAdmin();
   const pending=await one('select submitted_by::text as subject,title from public.review_queue where id=$1',[req]);
   assert.equal(pending.subject,ids.student);assert.equal(pending.title,'Fictional publication test');
 });
 await test('public project list does not contain the pending project',async()=>{assert.deepEqual(await publicRows(req),[]);});
 let created;
 await test('canonical owner publishes the reviewed project and consumes its review row',async()=>{
   created=await publish(req);
   assert.equal(created.request_id,req);assert.equal(created.id,'project-'+req);
   await asAdmin();
   assert.equal((await one('select count(*)::int as n from public.review_queue where id=$1',[req])).n,0);
   assert.equal((await one('select reviewed_by::text as owner from public.biomedapp_projects where request_id=$1',[req])).owner,ids.owner);
 });
 await test('public list exposes the one approved project and uses declared display credit',async()=>{
   const data=await publicRows(req);
   assert.deepEqual(data,[{id:created.id,request_id:req,title:'Fictional publication test',author:'Fictional display credit'}]);
 });
 await test('sequential owner retry returns the same project without duplication',async()=>{
   const retry=await publish(req);
   assert.equal(retry.id,created.id);
   assert.equal((await publicRows(req)).length,1);
 });
 await test('ordinary transaction rollback restores the review queue and removes its publication',async()=>{
   const second='project-fixture-rollback';
   await submit(second);await asAdmin();await db.exec('BEGIN');
   try{
     const entry=await publish(second);assert.equal(entry.request_id,second);
   }finally{await db.exec('ROLLBACK');}
   await asAdmin();
   const row=await one('select submitted_by::text as subject from public.review_queue where id=$1',[second]);
   assert.equal(row.subject,ids.student);
   assert.deepEqual(await publicRows(second),[]);
 });
 await asAdmin();
 const shape=await q("select column_name from information_schema.columns where table_schema='public' and table_name='biomedapp_projects' order by ordinal_position");
 console.log('EVIDENCE only, not a certificate assertion: published row has '+(shape.some(c=>c.column_name==='submitted_by')?'a':'no')+' submitted_by column');
 console.log('PROJECT PUBLICATION:',passed+'/6 fictional SQL workflow checks; not certificate issuance or a live test.');
}finally{await db.close();}
