import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
const root=process.argv[2]||fileURLToPath(new URL('..',import.meta.url));
const statusSql=readFileSync(process.argv[3]||join(root,'supabase/experimental/hosted-review/BIOMEDAPP_TEST_SCHEMA_STATUS.sql'),'utf8');
const db=new PGlite();
const execFile=(f)=>db.exec(readFileSync(join(root,f),'utf8'));
const folder='supabase/experimental/hosted-review/';
async function report(){
 await db.exec('BEGIN READ ONLY');
 try {return Object.fromEntries((await db.query(statusSql)).rows.map(x=>[x.module,x.catalog_status]));}
 finally{await db.exec('ROLLBACK');}
}
async function has(k,value){assert.equal((await report())[k],value,k);}
try{
 await db.exec(`
 CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
 CREATE SCHEMA auth;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT null::uuid $$;
 CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT null::text $$;
 CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT '{}'::jsonb $$;
 GRANT USAGE ON SCHEMA auth TO anon,authenticated;
 CREATE TABLE auth.users(id uuid PRIMARY KEY,email text NOT NULL,email_confirmed_at timestamptz);
 INSERT INTO auth.users VALUES('00000000-0000-4000-8000-000000000001','dot-owner@example.invalid',now()),('00000000-0000-4000-8000-000000000002','dot-student@university.invalid',now());
 CREATE SCHEMA storage;
 CREATE TABLE storage.buckets(id text PRIMARY KEY,name text UNIQUE,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 CREATE TABLE storage.objects(bucket_id text REFERENCES storage.buckets(id),name text,PRIMARY KEY(bucket_id,name));
 ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;
 ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
 `);
 const initial=await report();
 assert.equal(Object.values(initial).filter(x=>x==='not_installed').length,7);
 assert.equal(initial['02_storage'],'partial_or_shape_mismatch');
 console.log('PASS read-only inventory works before installation and distinguishes native Storage alone');
 await execFile('tests/dot-supabase-legacy.sql');
 const dir='supabase/migrations';
 for(const f of readdirSync(join(root,dir)).filter(f=>f.endsWith('.sql')).sort()) await execFile(join(dir,f));
 await execFile(folder+'BIOMEDAPP_TEST_RECORDS_MOBILE.sql');
 await execFile(folder+'BIOMEDAPP_TEST_STORAGE_MOBILE.sql');
 await has('01_records','catalog_present');await has('02_storage','catalog_present');
 await has('03_phase3_permissions','not_installed');
 await execFile(folder+'fixture-project-review-staged.sql');
 await has('07_project_review','catalog_present');
 await has('08_training_receipts','not_installed');
 console.log('PASS records, attachment and review shape detected independently of Phase 3 classrooms');
 for(const f of ['biomed-league-staging.sql','phase3-staging.sql','phase3-recovery.sql','phase3-access.sql','phase3-limits.sql','phase3-learning.sql']) await execFile(f);
 await has('03_phase3_permissions','catalog_present');await has('04_classrooms','catalog_present');await has('05_league_base','catalog_present');
 await has('06_league_standings','not_installed');
 await execFile(folder+'league-standings-staged.sql');
 await execFile(folder+'fixture-training-receipt-staged.sql');
 assert(Object.values(await report()).every(x=>x==='catalog_present'));
 console.log('PASS complete staged inventory reports catalog present with fixture-only training/league SQL');
 await db.exec("GRANT EXECUTE ON FUNCTION public.bio_league_standings(uuid) TO anon");
 await has('06_league_standings','partial_or_shape_mismatch');
 await db.exec("ALTER TABLE biomed_internal.rooms DISABLE ROW LEVEL SECURITY");
 await has('04_classrooms','partial_or_shape_mismatch');
 console.log('PASS detects deliberate fictional role-grant and RLS metadata drift, without calling affected RPCs');
} finally {await db.close();}
