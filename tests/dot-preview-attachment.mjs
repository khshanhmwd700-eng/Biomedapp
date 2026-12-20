import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../tools/mobile-preview/js/preview-attachment.js',import.meta.url),'utf8');
const bucket='biomedapp-dot-project-fixture-v1', version='biomedapp-attachment-fixture-v1';
const id='12345678-1234-4234-8234-123456789123', key=id+'/fixture.txt';
const fixed='BIOMEDAPP synthetic attachment fixture v1\n';
const json=(data,status=200)=>Response.json(data,{status});
async function execute(mode){
 const e={},calls=[];let present=mode==='occupied';
 const el=(name)=>e[name]??={value:'',handlers:{},addEventListener(k,f){this.handlers[k]=f;}};
 const fire=(name,event='submit')=>el(name).handlers[event]({preventDefault(){}});
 const window={addEventListener(){}};window.top=window.self=window;
 const fetch=async (u,o)=>{
  assert.equal(u.origin,'https://rmbdcngpkpytlkegwnpr.supabase.co');assert.equal(o.redirect,'error');assert.equal(o.credentials,'omit');assert.equal(o.cache,'no-store');
  const p=u.pathname,m=o.method;
  calls.push([m,p]);
  if(p.endsWith('/token')){assert.equal(JSON.parse(o.body).email,'dot-student@university.invalid');return json({access_token:'mocked'});}
  assert.equal(o.headers.Authorization,'Bearer mocked');
  if(p.endsWith('/user'))return json({id,email:mode==='account'?'other@example.invalid':'dot-student@university.invalid'});
  if(p.endsWith('/logout'))return new Response(null,{status:204});
  if(p.endsWith('_capability'))return json({version,bucket,ready:mode!=='not-ready',own_deposit:mode!=='not-owned'});
  if(m==='POST'){assert.equal(p,'/storage/v1/object/'+bucket+'/'+key);assert.equal(o.headers['x-upsert'],'false');assert.equal(new TextDecoder().decode(o.body),fixed);
    if(mode==='unknown-upload')throw Error('mock network ambiguity');present=true;return json({Key:bucket+'/'+key});}
  if(m==='DELETE'){assert.equal(p,'/storage/v1/object/'+bucket);assert.deepEqual(JSON.parse(o.body),{prefixes:[key]});if(mode!=='not-deleted')present=false;return json([{name:key}]);}
  assert.equal(p,'/storage/v1/object/authenticated/'+bucket+'/'+key);
  if(mode==='forbidden')return json({code:'AccessDenied'},403);
  return present?new Response(mode==='bad-bytes'?'mismatch':fixed):json({code:'NoSuchKey'},404);
 };
 vm.runInNewContext(src,{window,document:{getElementById:el,querySelectorAll:()=>[]},fetch,URL,AbortController,setTimeout,clearTimeout,TextEncoder,Uint8Array});
 el('key').value='sb_publishable_mockTestKey';el('password').value='fake only';
 fire('signin');await new Promise(setImmediate);
 assert.equal(el('key').value,'');assert.equal(el('password').value,'');
 if(el('signin').hidden){el('deposit').value=id;el('consent').checked=mode!=='not-consented';fire('test');await new Promise(setImmediate);assert.equal(el('consent').checked,false);}
 return {status:el('status').textContent,calls,present};
}
for(const [mode,storageCount,expected,present] of [
 ['normal',5,/نجح رفع/,false],['not-consented',0,/أكد اختبار الملف/,false],['not-ready',0,/مقفل/,false],['account',0,/ليس طالب/,false],
 ['not-owned',0,/مقفل/,false],['occupied',1,/لم يُرفع/,true],['forbidden',1,/لم يُرفع/,false],
 ['unknown-upload',2,/لم يتأكد/,false],['bad-bytes',5,/لم تتطابق/,false],['not-deleted',5,/لم يؤكد خلو/,true]
]){
 test(mode,async()=>{const r=await execute(mode);assert.match(r.status,expected);assert.equal(r.present,present);assert.equal(r.calls.filter(c=>c[1].startsWith('/storage/')).length,storageCount);});
}
