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
    await test('owner UID is pinned and Atlas agrees with numbered-migration owner check',async()=>{
      assert.equal((await one("select setting_value from public.biomedapp_security_settings where setting_key='canonical_owner_id'")).setting_value,owner);
      await setActor('owner'); assert.equal(await rpc('bio_rank'),'owner');assert.equal(await rpc('biomedapp_is_current_user_owner'),true);
    });
    let rankRequest;
    await setActor('student');
    await test('student edits own ordinary profile field and submits rank request',async()=>{
      await rows('update public.profiles set full_name=$2 where id=$1',[student,'Fictional student revised']);
      assert.equal((await one('select full_name from public.profiles where id=$1',[student])).full_name,'Fictional student revised');
      rankRequest=await rpc('biomedapp_submit_rank_request',['reviewer','Fictional role workflow']);
      assert.equal(rankRequest.status,'pending'); assert.equal(await rpc('bio_rank'),'student');
    });
    await test('student links a matching fictional academic address',async()=>{
      const uni=await rpc('register_student_university',[student,studentEmail,'Fictional University','Fictional Country','Fictional City']);
      assert.equal((await one('select university_id from public.profiles where id=$1',[student])).university_id,uni.id);
    });
    await setActor('owner');
    await test('legacy rank approval persists and becomes Atlas reviewer permissions',async()=>{
      assert.equal((await rpc('biomedapp_approve_rank_request',[rankRequest.id])).status,'approved');
      await setActor('student');
      assert.equal(await rpc('bio_rank'),'reviewer');
      assert.equal(await rpc('bio_can',[section,'review']),true);
      assert.equal(await rpc('bio_can',[section,'approve']),true);
    });
    let item;
    await setActor('owner');
    await test('owner can submit a fictional Atlas archive entry',async()=>{
      item=await save({section,kind,title:'Fictional archived science entry',body:'Original synthetic educational text.',state:'pending',meta:{ref:'fixture-ref'}});
      assert.equal((await archive(item)).state,'pending');
    });
    await test('guest cannot see pending entry; promoted independent reviewer approves',async()=>{
      await setActor('guest');assert.equal(await archive(item),undefined);
      await setActor('student');const pending=await archive(item);assert.equal(pending.author,owner);
      assert.equal(await save({...pending,state:'published'}),item);
      assert.equal((await archive(item)).state,'published');
    });
    await setActor('owner');
    await test('owner hides and restores the saved published archive version',async()=>{
      await save({...await archive(item),state:'hidden'});
      const hidden=await archive(item);assert.equal(hidden.state,'hidden');
      const [prior]=await rpc('bio_versions',[item]);assert.equal(prior.body,'Original synthetic educational text.');
      assert.equal(await rpc('bio_restore',[item,prior.seq,hidden.updated]),item);
      await setActor('guest');const restored=await archive(item);
      assert.equal(restored.state,'published');assert.equal(restored.meta.ref,'fixture-ref');
    });
    await test('legacy reviewed-project publication coexists with Atlas archive',async()=>{
      await setActor('student');
      const r=await rpc('biomedapp_submit_review_request',['dot-combined-project',JSON.stringify({reqType:'project',title:'Fictional reviewed project',author:'Fictional student'})]);
      assert.equal(r.status,'pending');
      await setActor('owner');assert.equal((await rpc('biomedapp_publish_reviewed_project',['dot-combined-project'])).title,'Fictional reviewed project');
      await setActor('guest');
      assert.equal((await one("select title from public.biomedapp_projects where request_id='dot-combined-project'")).title,'Fictional reviewed project');
      assert.equal((await archive(item)).state,'published');
    });
    await test('owner can update active status through Atlas and restore reviewer visibility',async()=>{
      await setActor('owner');assert.equal((await rpc('bio_control',[JSON.stringify({op:'account',target:student,role:'reviewer',active:false})])).ok,true);
      await setActor('student');assert.equal(await rpc('bio_rank'),null);
      await setActor('owner');assert.equal((await rpc('bio_control',[JSON.stringify({op:'account',target:student,role:'reviewer',active:true})])).ok,true);
      await setActor('student');assert.equal(await rpc('bio_rank'),'reviewer');
    });
    const expectedRoles={
      student:[true,true,false,false,false,false,false,false],
      contributor:[true,true,false,false,false,false,false,false],
      reviewer:[true,true,false,false,false,true,true,false],
      editor:[true,true,true,true,true,true,true,false],
      content_manager:[true,true,true,true,true,true,true,true],
      super_admin:[true,true,true,true,true,true,true,true],
      owner:[true,true,true,true,true,true,true,true],
      guest:[true,false,false,false,false,false,false,false],
    };
    const ops=['view','add','edit','delete','publish','review','approve','manage'];
    for(const [role,expected] of Object.entries(expectedRoles)){
      await test('combined default rights for '+role,async()=>{
        if(role==='owner'||role==='guest'){
          await setActor(role);
        }else{
          await setActor('owner');
          assert.equal((await rpc('bio_control',[JSON.stringify({op:'account',target:student,role,active:true})])).ok,true);
          await setActor('student');assert.equal(await rpc('bio_rank'),role);
        }
        const rights=(await rpc('bio_rights',[[section]]))[section];
        assert.deepEqual(ops.map(op=>rights[op]),expected);
      });
    }
    return true;
  }catch(error){
    console.error('FAIL',label,error.message);
    return false;
  }finally{
    console.log('COMBINED',label,applied+'/'+files.length+' SQL files;',checks+'/17 acceptance checks');
    await db.close();
  }
}
const first=await scenario('numbered-first',[...legacy,...rules]);
const second=await scenario('staging-first',[...rules,...legacy]);
if(!first||!second) process.exitCode=1;
