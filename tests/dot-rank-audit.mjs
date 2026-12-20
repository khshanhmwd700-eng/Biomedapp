import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here=dirname(fileURLToPath(import.meta.url));
const repo=process.argv[2]||join(here,'..');
const filename='20261220000100_atomic_rank_decision_audit.sql';
const migration=process.argv[3]||join(repo,'supabase/experimental',filename);
const base=[
  '20261218000100_protect_canonical_owner.sql',
  '20261219000100_secure_rank_requests.sql',
  '20261219000200_secure_student_university_link.sql',
  '20261219000300_restore_secure_activity_history.sql',
  '20261219000400_publish_reviewed_projects.sql',
  '20261219000500_lock_down_client_mutations.sql',
  '20261219000600_scope_profile_access.sql',
];
const ids={owner:'00000000-0000-0000-0000-000000000001',student:'00000000-0000-0000-0000-000000000002'};
const emails={owner:'dot-owner@example.invalid',student:'dot-student@university.invalid'};
const db=new PGlite();await db.waitReady;
const rows=(sql,args=[])=>db.query(sql,args).then(r=>r.rows);
const one=async(sql,args=[])=>(await rows(sql,args))[0];
let checks=0;
const check=async(label,fn)=>{await fn();checks++;console.log('PASS',label);};
const root=()=>db.exec('RESET ROLE;');
const login=async(which)=>{
 await db.exec('RESET ROLE; SET ROLE authenticated;');
 await rows("select set_config('dot.uid',$1,false),set_config('dot.email',$2,false),set_config('dot.role','authenticated',false)",[ids[which],emails[which]]);
};
const request=async(wish)=>{
 await login('student');
 return (await one('select public.biomedapp_submit_rank_request($1,$2) as result',[wish,'Fictional rank request'])).result.id;
};
const rpc=async (decision,id)=>{
 await login('owner');
 const fn=decision==='approve'?'biomedapp_approve_rank_request':'biomedapp_reject_rank_request';
 return (await one('select public.'+fn+'($1) as result',[id])).result;
};
const audit=async id=>{
 await root();
 return one('select request_id,decision,actor_id::text,target_id::text,applied_role,decided_at from public.biomedapp_rank_decision_audit where request_id=$1',[id]);
};
const checkRow=async (id,decision,role)=>{
 const row=await audit(id);
 assert.ok(row&&row.decided_at);assert.equal(row.request_id,id);assert.equal(row.actor_id,ids.owner);
 assert.equal(row.target_id,ids.student);assert.equal(row.decision,decision);assert.equal(row.applied_role,role);
 assert.equal((await one('select status from public.rank_requests where id::text=$1',[id])).status,decision);
};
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
 await rows('insert into auth.users values ($1,$2,now()),($3,$4,now())',[ids.owner,emails.owner,ids.student,emails.student]);
 await db.exec(fs.readFileSync(join(repo,'tests/dot-supabase-legacy.sql'),'utf8'));
 for(const f of base)await db.exec(fs.readFileSync(join(repo,'supabase/migrations',f),'utf8'));
 await db.exec(fs.readFileSync(migration,'utf8'));
 console.log('APPLIED 7/7 unchanged numbered migrations and 1 separate experimental migration');
 await check('audit starts empty and stores only request, decision, canonical actor, target, rank, and time',async()=>{
  assert.equal((await one('select count(*)::int as n from public.biomedapp_rank_decision_audit')).n,0);
  assert.deepEqual((await rows("select column_name from information_schema.columns where table_schema='public' and table_name='biomedapp_rank_decision_audit' order by ordinal_position")).map(x=>x.column_name),['request_id','decision','actor_id','target_id','applied_role','decided_at']);
 });
 await check('audit metadata: RLS, append-only trigger, no app-client privileges',async()=>{
  const result=await one(`select c.relrowsecurity as rls,
    exists(select 1 from pg_trigger t where t.tgrelid=c.oid and not t.tgisinternal
      and t.tgname='biomedapp_rank_decision_audit_append_only' and t.tgenabled in ('O','A')) as append_only,
    not exists(select 1 from unnest(array['anon','authenticated','service_role']) role
      where has_table_privilege(role,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')) as no_client_grants
    from pg_class c where c.oid='public.biomedapp_rank_decision_audit'::regclass`);
  assert.deepEqual(result,{rls:true,append_only:true,no_client_grants:true});
 });
 let approved,rejected;
 await check('ordinary approval commits request, exact target rank, canonical audit and minimal public RPC return',async()=>{
  approved=await request('reviewer');
  assert.deepEqual(await rpc('approve',approved),{id:approved,status:'approved',role:'reviewer'});
  await checkRow(approved,'approved','reviewer');
  assert.equal((await one('select role from public.profiles where id=$1',[ids.student])).role,'reviewer');
 });
 await check('ordinary rejection commits canonical audit and leaves target rank unchanged',async()=>{
  rejected=await request('editor');
  assert.deepEqual(await rpc('reject',rejected),{id:rejected,status:'rejected'});
  await checkRow(rejected,'rejected',null);
  assert.equal((await one('select role from public.profiles where id=$1',[ids.student])).role,'reviewer');
 });
 for(const decision of ['approve','reject']){
  await check('rollback of ordinary '+decision+' removes audit and restores prior record/profile state',async()=>{
   const pending=await request('content_manager');
   await root();
   await db.exec('BEGIN');
   try{
    const result=await rpc(decision,pending);
    assert.equal(result.status,decision==='approve'?'approved':'rejected');
    assert.ok(await audit(pending));
   }finally{await db.exec('ROLLBACK');}
   assert.equal(await audit(pending),undefined);
   assert.equal((await one('select role from public.profiles where id=$1',[ids.student])).role,'reviewer');
   assert.equal((await one('select status from public.rank_requests where id::text=$1',[pending])).status,'pending');
  });
 }
 await check('a fictional audit storage failure automatically rolls both normal decisions back',async()=>{
  const subjects={approve:await request('editor'),reject:await request('content_manager')};
  await root();
  await db.exec(`
   CREATE FUNCTION pg_temp.dot_fixture_audit_failure() RETURNS trigger LANGUAGE plpgsql AS $$
   BEGIN RAISE EXCEPTION 'Fictional audit sink unavailable'; END; $$;
   CREATE TRIGGER dot_fixture_audit_failure BEFORE INSERT ON public.biomedapp_rank_decision_audit
   FOR EACH STATEMENT EXECUTE FUNCTION pg_temp.dot_fixture_audit_failure();
  `);
  try{
   for(const [decision,id] of Object.entries(subjects)){
    await assert.rejects(rpc(decision,id),/Fictional audit sink unavailable/);
    assert.equal(await audit(id),undefined);
    assert.equal((await one('select role from public.profiles where id=$1',[ids.student])).role,'reviewer');
    assert.equal((await one('select status from public.rank_requests where id::text=$1',[id])).status,'pending');
   }
  }finally{await root();await db.exec('DROP TRIGGER dot_fixture_audit_failure ON public.biomedapp_rank_decision_audit');}
 });
 await check('two committed records appear in the PII-free summary, independent of general activity log',async()=>{
  const sql=fs.readFileSync(join(here,'dot-rank-audit-summary.sql'),'utf8');
  const r=await one(sql);
  assert.deepEqual(r,{audit_events:2,approved:1,rejected:1,canonical_actor:true,confirmed_fixture_target:true,final_state_matches:true});
  assert.equal((await one('select count(*)::int as n from public.biomedapp_activity_logs')).n,0);
 });
 console.log('RANK AUDIT',checks+'/8 fictional acceptance checks passed');
}finally{await db.close();}
