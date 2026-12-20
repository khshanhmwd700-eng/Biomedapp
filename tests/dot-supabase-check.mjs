import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here=dirname(fileURLToPath(import.meta.url));
const OWNER='dot-owner@example.invalid';
const STUDENT='dot-student@university.invalid';
const MARKER='biomedapp-dot-fictional-local-v1';
const DEFAULT_URL='http://127.0.0.1:54321';
const MIGRATIONS=[
  '20261218000100_protect_canonical_owner.sql','20261219000100_secure_rank_requests.sql',
  '20261219000200_secure_student_university_link.sql','20261219000300_restore_secure_activity_history.sql',
  '20261219000400_publish_reviewed_projects.sql','20261219000500_lock_down_client_mutations.sql',
  '20261219000600_scope_profile_access.sql',
];
function localhostOrigin(raw){
  const parsed=new URL(raw);
  if(parsed.origin!==DEFAULT_URL || parsed.pathname!=='/' || parsed.username ||
     parsed.password || parsed.search || parsed.hash) {
    throw Error('Local fixture only: expected http://127.0.0.1:54321');
  }
  return parsed.origin;
}
let checks=0;
const check=async(label, fn)=>{await fn();console.log('PASS',label);checks++;};
const rejectStatus=(status)=>status===401 || status===403;
const selectPath=(table,q)=>'/rest/v1/'+table+'?'+new URLSearchParams(q).toString();
const present=xs=>Array.isArray(xs)&&xs.length===1;

async function flows(api) {
  await check('localhost URL guard and simulation of remote/credential/query refusal',async()=>{
    assert.equal(localhostOrigin(DEFAULT_URL),DEFAULT_URL);
    for(const raw of ['https://example.invalid','http://127.0.0.1:54321?bad=1','http://user@127.0.0.1:54321','http://127.0.0.1:54322']) assert.throws(()=>localhostOrigin(raw));
  });
  await check('anonymous fixture marker allows no mutation unless ready',async()=>{
    const rows=await api.marker(); assert.ok(present(rows)); assert.deepEqual(rows[0],{marker:MARKER,ready:true});
  });
  const guest=await api.login('guest');
  const student=await api.login('student');
  const owner=await api.login('owner');
  const id=student.id;
  await check('student opens and edits only own normal profile fields',async()=>{
    const before=await api.rows(student,'profiles',{select:'id,full_name',id:'eq.'+id});
    assert.ok(present(before)); assert.equal(before[0].id,id); assert.equal(before[0].full_name,'Dot Fixture Student');
    await api.editProfile(student,id,'Dot Fixture Changed');
    const after=await api.rows(student,'profiles',{select:'id,full_name',id:'eq.'+id});
    assert.ok(present(after)); assert.equal(after[0].full_name,'Dot Fixture Changed');
  });
  await check('student member directory does not include other fixture users',async()=>{
    const rows=await api.rows(student,'profiles',{select:'id'}); assert.deepEqual(rows,[{id}]);
  });
  await check('guest is not granted profile reads',async()=>{
    const result=await api.guestProfile(guest); assert.ok(rejectStatus(result.status) || (result.status===200 && Array.isArray(result.data) && !result.data.length));
  });
  await check('student links matching fictional academic email',async()=>{
    const uni=await api.rpc(student,'register_student_university',{p_user_id:id,p_academic_email:STUDENT,p_university_name_ar:'جامعة الاختبار',p_country_ar:'بلد الاختبار',p_governorate_ar:'مدينة الاختبار'});
    assert.equal(uni.name_ar,'جامعة الاختبار'); assert.equal((await api.rows(student,'profiles',{select:'university_id',id:'eq.'+id}))[0].university_id,uni.id);
  });
  let first, second;
  await check('student submits rank requests',async()=>{
    first=await api.rpc(student,'biomedapp_submit_rank_request',{p_requested_role:'reviewer',p_note:'Fixture approval'});
    second=await api.rpc(student,'biomedapp_submit_rank_request',{p_requested_role:'editor',p_note:'Fixture rejection'});
    assert.equal(first.status,'pending'); assert.equal(second.status,'pending'); assert.notEqual(first.id,second.id);
  });
  await check('student records activity; owner can read it',async()=>{
    assert.equal((await api.rpc(student,'biomedapp_record_activity',{p_action:'Dot Fixture Activity'})).action,'Dot Fixture Activity');
    const records=await api.rpc(owner,'biomedapp_get_activity_logs',{}); assert.ok(records.some(r=>r.action==='Dot Fixture Activity'));
  });
  await check('owner approves and rejects; persisted reviewer rank remains',async()=>{
    assert.equal((await api.rpc(owner,'biomedapp_approve_rank_request',{p_request_id:first.id})).status,'approved');
    assert.equal((await api.rpc(owner,'biomedapp_reject_rank_request',{p_request_id:second.id})).status,'rejected');
    assert.equal((await api.rows(owner,'profiles',{select:'role',id:'eq.'+id}))[0].role,'reviewer');
  });
  await check('review queue submission and approved project visibility',async()=>{
    const key='dot-fixture-project';
    const submitted=await api.rpc(student,'biomedapp_submit_review_request',{p_request_id:key,p_payload:{reqType:'project',title:'Dot Fixture Project',author:'Dot Fixture Student'}});
    assert.equal(submitted.status,'pending');
    assert.equal((await api.rpc(owner,'biomedapp_publish_reviewed_project',{p_request_id:key})).title,'Dot Fixture Project');
    assert.equal((await api.rows(guest,'biomedapp_projects',{select:'title',request_id:'eq.'+key}))[0].title,'Dot Fixture Project');
    assert.equal((await api.rows(owner,'review_queue',{select:'id',id:'eq.'+key})).length,0);
  });
  await check('owner broadcast is visible as an anonymous read',async()=>{
    await api.rpc(owner,'biomedapp_publish_broadcast',{p_title:'Dot Fixture Broadcast',p_body:'Fictional and disposable'});
    assert.ok(present(await api.rows(guest,'notifications',{select:'title',title:'eq.Dot Fixture Broadcast'})));
  });
}

async function offline(repo){
  const { PGlite }=await import('@electric-sql/pglite');
  const ids={owner:'00000000-0000-0000-0000-000000000001',student:'00000000-0000-0000-0000-000000000002'};
  const db=new PGlite(); await db.waitReady;
  const q=(sql,args=[])=>db.query(sql,args).then(x=>x.rows);
  const role=async(actor)=>{
    await db.exec(actor.kind==='guest'?'RESET ROLE; SET ROLE anon;':'RESET ROLE; SET ROLE authenticated;');
    if(actor.kind==='guest') await q("select set_config('dot.uid','',false),set_config('dot.email','',false),set_config('dot.role','anon',false)");
    else await q("select set_config('dot.uid',$1,false),set_config('dot.email',$2,false),set_config('dot.role','authenticated',false)",[actor.id,actor.kind==='owner'?OWNER:STUDENT]);
  };
  let installed=0;
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('dot.uid',true),'')::uuid $$;
      CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('dot.role',true),'') $$;
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT jsonb_build_object('email',current_setting('dot.email',true)) $$;
      GRANT USAGE ON SCHEMA auth TO anon,authenticated;
      CREATE TABLE auth.users(id uuid PRIMARY KEY,email text NOT NULL,email_confirmed_at timestamptz);
    `);
    await q('INSERT INTO auth.users VALUES ($1,$2,now()),($3,$4,now())',[ids.owner,OWNER,ids.student,STUDENT]);
    await db.exec(readFileSync(join(here,'dot-supabase-legacy.sql'),'utf8'));
    const dir=join(repo,'supabase/migrations');
    assert.deepEqual(readdirSync(dir).filter(f=>f.endsWith('.sql')).sort(),MIGRATIONS,'Unexpected migration set; review changes before advancing this fixture');
    for(const migration of MIGRATIONS){
      await db.exec(readFileSync(join(dir,migration),'utf8')); installed++; console.log('APPLIED',migration);
    }
    await db.exec("UPDATE public.dot_supabase_fixture_guard SET ready=true");
    const rpcList=new Set(['biomedapp_get_activity_logs']);
    const api={
      marker:async()=>{await role({kind:'guest'});return q('SELECT marker,ready FROM public.dot_supabase_fixture_guard');},
      login:async(kind)=>({kind,id:ids[kind]}),
      rows:async(actor,table,filters)=>{
        // Callers supply only fixed names declared in this test.
        await role(actor);
        const entries=Object.entries(filters).filter(([k])=>k!=='select');
        return q('SELECT '+(filters.select||'*')+' FROM public.'+table+(entries.length?' WHERE '+entries.map(([k],i)=>k+'::text = $'+(i+1)).join(' AND '):''),entries.map(([,v])=>v.slice(3)));
      },
      guestProfile:async(actor)=>{
        try {return {status:200,data:await api.rows(actor,'profiles',{select:'id'})};}
        catch(e){if(e.code!=='42501') throw e; return {status:403};}
      },
      editProfile:async(actor,id,name)=>{await role(actor);await q('UPDATE public.profiles SET full_name=$2 WHERE id=$1',[id,name]);},
      rpc:async(actor,name,args)=>{
        await role(actor);
        const values=Object.values(args), holders=Object.keys(args).map((k,i)=>k+' => $'+(i+1));
        if(rpcList.has(name)) return q('SELECT * FROM public.'+name+'('+holders.join(',')+')',values);
        return (await q('SELECT public.'+name+'('+holders.join(',')+') AS result',values))[0].result;
      },
    };
    await flows(api);
  }finally{
    console.log('OFFLINE',installed+'/7 exact checkout migrations;',checks+' checks passed');
    await db.close();
  }
}

async function http(){
  const base=localhostOrigin(process.env.DOT_SUPABASE_URL || DEFAULT_URL);
  const key=process.env.DOT_SUPABASE_LOCAL_ANON_KEY;
  const passwords={owner:process.env.DOT_SUPABASE_OWNER_PASSWORD,student:process.env.DOT_SUPABASE_STUDENT_PASSWORD};
  if(!key || !passwords.owner || !passwords.student) throw Error('Set local anon key and both fictional passwords; see test instructions.');
  // Local anon credentials only. JWT role is inspected for accidental service-key misuse;
  // this is not an authorization mechanism or a JWT validity check.
  if(key.startsWith('sb_secret_')) throw Error('A secret/service key is never accepted');
  if(key.split('.').length===3){
    const {role}=JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString('utf8'));
    if(role!=='anon') throw Error('Legacy key must have anon role');
  }else if(!key.startsWith('sb_publishable_')) throw Error('Expected local anon/publishable key');
  async function call(path,{method='GET',token,body,allowDenied=false}={}){
    assert.ok(path.startsWith('/rest/v1/') || path==='/auth/v1/token?grant_type=password');
    const target=new URL(path,base);
    assert.equal(target.origin,base);
    const headers={apikey:key};
    if(token) headers.Authorization='Bearer '+token;
    if(body) headers['Content-Type']='application/json';
    const response=await fetch(target,{method,headers,body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(5000)});
    if(!response.ok&&!allowDenied) throw Error(method+' '+target.pathname+' returned HTTP '+response.status+' (response omitted)');
    const text=await response.text();
    return {status:response.status,data:text?JSON.parse(text):null};
  }
  const api={
    marker:async()=> (await call(selectPath('dot_supabase_fixture_guard',{select:'marker,ready'}))).data,
    login:async(kind)=>{
      if(kind==='guest')return {kind};
      const email=kind==='owner'?OWNER:STUDENT;
      const {data}=await call('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password:passwords[kind]}});
      assert.equal(data.user.email,email);
      assert.ok(data.user.id&&data.access_token,'Expected local Auth session');
      return {kind,id:data.user.id,token:data.access_token};
    },
    rows:async(actor,table,filters)=> (await call(selectPath(table,filters),{token:actor.token})).data,
    guestProfile:async()=> call(selectPath('profiles',{select:'id'}),{allowDenied:true}),
    editProfile:async(actor,id,name)=>call(selectPath('profiles',{id:'eq.'+id}),{method:'PATCH',token:actor.token,body:{full_name:name}}),
    rpc:async(actor,name,body)=>(await call('/rest/v1/rpc/'+name,{method:'POST',token:actor.token,body})).data,
  };
  await flows(api);
  console.log('LOCAL SUPABASE HTTP',checks+' checks passed');
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const mode=process.argv[2]||'offline';
    if(mode==='offline') await offline(resolve(process.argv[3]||join(here,'..')));
    else if(mode==='http') await http();
    else throw Error('Expected mode offline or http');
  }catch(e){
    console.error('FAIL',e.message);
    process.exitCode=1;
  }
}
