import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const js=fs.readFileSync(new URL('../tools/mobile-preview/js/preview-account.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../tools/mobile-preview/preview-account.html',import.meta.url),'utf8');
const api='https://rmbdcngpkpytlkegwnpr.supabase.co';
const args={key:'sb_publishable_TEST_FIXTURE_ONLY',password:' fictional pass with spaces '};
const expectedIds={student:'00000000-0000-0000-0000-000000000002',owner:'00000000-0000-0000-0000-000000000001'};
const expectedEmail=mode=>mode==='student'?'dot-student@university.invalid':'dot-owner@example.invalid';
const body=(data,status=200)=>({ok:status>=200&&status<300,status,json:async()=>data});

function make(mode,overrides={}){
  const elements=new Map();
  const records=[];
  const requests=[];
  function byId(id){
    if(!elements.has(id))elements.set(id,{
      value:'',textContent:'',disabled:false,
      children:[],appendChild(x){this.children.push(x);},
      replaceChildren(){this.children=[];},
      addEventListener(name,fn){this[name]=fn;}
    });
    return elements.get(id);
  }
  const { key=args.key,password=args.password }=overrides;
  byId('preview-account-choice').value=mode;
  byId('preview-account-key').value=key;
  byId('preview-account-password').value=password;
  const calls={
    login:()=>body({access_token:'MOCK_ACCESS_TOKEN',refresh_token:'MOCK_REFRESH_TOKEN',user:{id:expectedIds[mode],email:expectedEmail(mode)}}),
    user:()=>body({id:expectedIds[mode],email:expectedEmail(mode)}),
    profiles:()=>body([{id:expectedIds[mode],role:mode,is_active:true,is_suspended:false}]),
    owner:()=>body(mode==='owner'),
    logout:()=>body(null,204)
  };
  const guardedFetch=async(url,init)=>{
    assert.equal(url.origin,api);
    assert.equal(init.redirect,'error');
    assert.equal(init.credentials,'omit');
    assert.equal(init.cache,'no-store');
    assert.equal(init.referrerPolicy,'no-referrer');
    assert.equal(byId('preview-account-key').value,'');
    assert.equal(byId('preview-account-password').value,'');
    assert.equal(init.headers.apikey,key);
    const step=url.pathname.split('/').at(-1);
    requests.push(step);
    if(step==='token'){
      assert.equal(init.method,'POST');
      assert.equal(url.searchParams.get('grant_type'),'password');
      assert.equal(JSON.parse(init.body).password,password,'Password kept byte-for-byte');
      assert.equal(JSON.parse(init.body).email,expectedEmail(mode));
      assert.equal(init.headers.Authorization,undefined);
    }else{
      assert.equal(init.headers.Authorization,'Bearer MOCK_ACCESS_TOKEN');
    }
    if(step==='profiles'){
      assert.equal(init.method,'GET');
      assert.equal(url.searchParams.get('id'),'eq.'+expectedIds[mode]);
      assert.equal(url.searchParams.get('select'),'id,role,is_active,is_suspended');
    }
    if(step==='logout'){
      assert.equal(url.searchParams.get('scope'),'local');
      assert.equal(init.method,'POST');
    }
    const slot=({token:'login',biomedapp_is_current_user_owner:'owner'})[step]||step;
    return (overrides[slot]||calls[slot])();
  };
  const sandbox={document:{getElementById:byId,createElement:()=>({textContent:''})},
    fetch:guardedFetch,URL,AbortController,setTimeout,clearTimeout,
    get localStorage(){throw Error('Storage is forbidden')},get sessionStorage(){throw Error('Storage is forbidden')},
    console:{log(){throw Error('Logging is forbidden');},error(){throw Error('Logging is forbidden');}}};
  vm.createContext(sandbox);
  vm.runInContext(js,sandbox);
  return {
    requests,
    run:async()=>byId('preview-account-form').submit({preventDefault(){}}),
    status:()=>byId('preview-account-status').textContent,
    lines:()=>byId('preview-account-results').children.map(x=>x.textContent)
  };
}
let count=0;
async function test(name,fn){await fn();console.log('PASS',name);count++;}
await test('verifier uses only an external same-origin script and exact connect CSP, with no programmatic storage',async()=>{
 assert.match(html,/connect-src https:\x2F\x2Frmbdcngpkpytlkegwnpr\.supabase\.co;/);
 assert.match(html,/<script defer src="\.\/js\/preview-account\.js"><\/script>/);
 assert.doesNotMatch(html,/<script(?! defer src=)|\son\w+=|<style/);
 assert.doesNotMatch(js,/localStorage|sessionStorage|indexedDB|\.cookie|console\./);
});
for(const mode of ['student','owner']){
 await test(mode+' verifies own profile and canonical-owner boolean then revokes just this session',async()=>{
   const it=make(mode);await it.run();
   assert.deepEqual(it.requests,['token','user','profiles','biomedapp_is_current_user_owner','logout']);
   assert.match(it.status(),/نجح الفحص للقراءة فقط/);
   assert.equal(it.lines().length,5);
   assert.doesNotMatch(it.lines().join(' '),/MOCK_|sb_publishable_|@/);
 });
}
await test('non-publishable key does not send any request',async()=>{
 const it=make('student',{key:'sb_secret_not_a_real_key'});await it.run();
 assert.deepEqual(it.requests,[]);assert.match(it.status(),/Publishable/);
});
await test('HTTP 400 known Auth code labels login and does not display raw server text',async()=>{
 const it=make('student',{login:()=>body({code:'invalid_credentials',msg:'RAW_FORBIDDEN_TEXT'},400)});await it.run();
 assert.deepEqual(it.requests,['token']);assert.match(it.lines()[0],/تسجيل الدخول.*invalid_credentials/);
 assert.doesNotMatch(it.lines().join(' '),/RAW_FORBIDDEN_TEXT/);
});
await test('live identity mismatch skips profile and owner gates and still revokes local session',async()=>{
 const it=make('student',{user:()=>body({id:expectedIds.owner,email:expectedEmail('owner')})});await it.run();
 assert.deepEqual(it.requests,['token','user','logout']);
 assert.match(it.lines().join(' '),/الجلسة المؤكدة لا تطابق/);
 assert.doesNotMatch(it.status(),/نجح الفحص/);
});
await test('non-boolean or mismatched owner reply does not confer successful verification',async()=>{
 for(const value of ['false',true]){
   const it=make('student',{owner:()=>body(value)});await it.run();
   assert.deepEqual(it.requests,['token','user','profiles','biomedapp_is_current_user_owner','logout']);
   assert.match(it.lines().join(' '),/صلاحية المالك من الخادم لا تطابق/);
   assert.doesNotMatch(it.status(),/نجح الفحص/);
 }
});
await test('transport error is localized, not raw, and never tries another origin',async()=>{
 const it=make('student',{login:()=>{throw new Error('RAW_BLOCKED_ORIGIN');}});await it.run();
 assert.deepEqual(it.requests,['token']);assert.match(it.lines().join(' '),/حُظر تحويل/);
 assert.doesNotMatch(it.lines().join(' '),/RAW_BLOCKED_ORIGIN/);
});
await test('logout failure never reports full success and exposes no secret',async()=>{
 const it=make('owner',{logout:()=>body({code:'unexpected',message:'MOCK_ACCESS_TOKEN'},500)});await it.run();
 assert.equal(it.requests.at(-1),'logout');assert.match(it.lines().join(' '),/ما تأكّد إنهاء الجلسة/);
 assert.doesNotMatch(it.lines().join(' '),/MOCK_ACCESS_TOKEN/);
 assert.doesNotMatch(it.status(),/نجح الفحص/);
});
console.log('PREVIEW ACCOUNT MOCKS:',count+'/9; no network was performed');
