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
const install=load(process.argv[3]||join(repo,'supabase/experimental/hosted-review/fixture-participation-staged.sql'));
const one=(s,p=[])=>q(s,p).then(r=>r[0]);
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
 await assert.rejects(db.exec(install),/Scoped fictional records fixture is required/);await db.exec('ROLLBACK');
 assert.equal((await one("select to_regnamespace('biomed_fixture_participation') as v")).v,null);
 await db.exec(load(join(repo,'supabase/experimental/hosted-review/BIOMEDAPP_TEST_RECORDS_MOBILE.sql')));
 await db.exec(install);
 assert.deepEqual((await one(`SELECT NOT has_function_privilege('anon','public.biomedapp_fixture_participation(jsonb)','EXECUTE') AS no_guest,
  NOT has_schema_privilege('authenticated','biomed_fixture_participation','USAGE') AS no_tables,
  (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='biomed_fixture_participation' AND c.relkind='r' AND c.relrowsecurity) AS rls`)),
  {no_guest:true,no_tables:true,rls:2});
 pass('Cold install refused; private RPC and two isolated RLS tables');
 const call=(op,extra={})=>one('SELECT public.biomedapp_fixture_participation($1) AS v',[JSON.stringify({op,...extra})]).then(r=>r.v);
 const valid={request_id:uid(66),participant:'طالب الاختبار',event:'Fictional event',organizer:'Fixture society',event_date:'2025-01-05'};
 await role(2);
 assert.deepEqual(await call('ping'),{ready:true});assert.deepEqual(await call('list'),[]);
 await assert.rejects(call('issue',valid),/unavailable/);
 await role(1);assert.deepEqual(await call('ping'),{ready:true});
 await assert.rejects(call('issue',{...valid,event:'Fictional‮ event'}),/fields/);
 await assert.rejects(call('issue',{...valid,organizer:'A'.repeat(101)}),/fields/);
 await assert.rejects(call('issue',{...valid,participant:'Different name'}),/fields/);
 await assert.rejects(call('issue',{...valid,event_date:'2090-01-05'}),/fields/);
 await assert.rejects(call('issue',{...valid,grade:100}),/Unsupported participation input/);
 pass('Only scoped owner can issue; identity, incompatible control text and date/grade inputs checked');
 await db.exec('BEGIN');
 const draft=await call('issue',valid);
 await db.exec('ROLLBACK');
 assert.equal(await call('read',{serial:draft.serial}),null);
 const issued=await call('issue',valid);
 assert.deepEqual(Object.keys(issued).sort(),['event','event_date','issued_at','organizer','participant','serial','status']);
 assert.equal(issued.status,'active');assert.equal(issued.event_date,valid.event_date);
 assert.deepEqual(await call('issue',valid),issued);
 await assert.rejects(call('issue',{...valid,event:'Different fixture event'}),/different fields/);
 await assert.rejects(call('issue',{...valid,request_id:uid(67),event:'  fictional   event  '}),/already recorded/);
 pass('Server receipt readback, rollback and duplicate/retry behavior are consistent');
 await role(2);
 assert.deepEqual(await call('read',{serial:issued.serial}),issued);assert.deepEqual(await call('list'),[issued]);
 await assert.rejects(call('revoke',{serial:issued.serial}),/unavailable/);
 await role(1);assert.deepEqual(await call('list'),[issued]);
 const withdrawn=await call('revoke',{serial:issued.serial});
 assert.deepEqual(withdrawn,{...issued,status:'revoked'});
 assert.deepEqual(await call('revoke',{serial:issued.serial}),withdrawn);
 assert.deepEqual(await call('issue',valid),withdrawn);
 await assert.rejects(call('issue',{...valid,request_id:uid(67)}),/already recorded/);
 await role(2);assert.deepEqual(await call('read',{serial:issued.serial}),withdrawn);
 assert.equal(await call('read',{serial:uid(99)}),null);
 await db.exec('RESET ROLE');
 assert.deepEqual((await one(`select
  (select count(*)::int from biomed_fixture_participation.receipts) receipts,
  (select count(*)::int from biomed_fixture_participation.withdrawals) withdrawals`)),{receipts:1,withdrawals:1});
 pass('Owner/recipient only, terminal withdrawal and no duplicate replacement or data disclosure');
 }finally{await db.close();}
