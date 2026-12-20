(() => {
'use strict';
if (typeof window==='undefined'||window.top!==window.self) return;
const ORIGIN='https://rmbdcngpkpytlkegwnpr.supabase.co', EMAIL='dot-student@university.invalid';
const BUCKET='biomedapp-dot-project-fixture-v1', VERSION='biomedapp-attachment-fixture-v1';
const bytes=new TextEncoder().encode('BIOMEDAPP synthetic attachment fixture v1\n');
const el=id=>document.getElementById(id);
const validID=x=>typeof x==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x);
const message=x=>{el('status').textContent=x;};
const error=x=>Object.assign(new Error(x),{safe:true});
let session=null,busy=false;
async function request(ctx,path,method='GET',payload,raw=false){
 const headers={apikey:ctx.key,Accept:raw?'application/octet-stream':'application/json'};
 if(ctx.token)headers.Authorization='Bearer '+ctx.token;
 if(payload!==undefined)headers['Content-Type']=raw?'text/plain':'application/json';
 if(method==='POST'&&raw)headers['x-upsert']='false';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 let resp;
 try {
  resp=await fetch(new URL(path,ORIGIN),{method,headers,body:payload===undefined?undefined:raw?payload:JSON.stringify(payload),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
  if(!resp.ok){
    let code=null;try{const j=await resp.json();code=j?.code||j?.error;}catch{}
    return {ok:false, status:resp.status,code};
  }
  if(raw&&method==='GET'){
    const reader=resp.body?.getReader();
    if(!reader)throw error('الخادم لم يرجع ملفاً واضحاً.');
    const buffer=new Uint8Array(bytes.length);
    try{
      let size=0;
      while(true){const step=await reader.read();if(step.done)break;
        if(step.value.length+size>buffer.length){await reader.cancel();return {ok:true,data:null};}
        buffer.set(step.value,size);size+=step.value.length;
      }
      return {ok:true,data:size===buffer.length?buffer:null};
    }finally{reader.releaseLock();}
  }
  return {ok:true,data:resp.status===204||path.startsWith('/auth/v1/logout')?null:await resp.json()};
 }finally{clearTimeout(timer);}
}
const expect=r=>{if(!r.ok)throw error('الخادم لم يؤكد العملية. لم يظهر نجاح.');return r.data;};
const missing=r=>!r.ok&&[400,404].includes(r.status)&&['NoSuchKey','Object not found','not_found'].includes(r.code);
async function ready(ctx,deposit=null){
 const cap=expect(await request(ctx,'/rest/v1/rpc/biomedapp_fixture_attachment_capability','POST',{p_deposit:deposit}));
 if(cap?.version!==VERSION||cap.bucket!==BUCKET||cap.ready!==true||(deposit&&cap.own_deposit!==true))
   throw error('اختبار المرفق مقفل: الخادم لم يؤكد التجهيز والإيداع الخاص.');
}
async function run(fn){
 if(busy)return;busy=true;for(const b of document.querySelectorAll('button'))b.disabled=true;
 try{await fn();}catch(e){message(e.safe?e.message:'تعذّر تأكيد نتيجة الاختبار من الخادم.');}
 finally{busy=false;for(const b of document.querySelectorAll('button'))b.disabled=false;}
}
el('signin').addEventListener('submit',e=>{e.preventDefault();void run(async()=>{
 const key=el('key').value.trim(),password=el('password').value;
 el('key').value='';el('password').value='';
 if(!/^sb_publishable_[A-Za-z\d_-]{8,200}$/.test(key)||!password)throw error('استخدم مفتاح Publishable وحساب طالب الاختبار فقط.');
 const ctx={key,token:null};
 try{
  const auth=expect(await request(ctx,'/auth/v1/token?grant_type=password','POST',{email:EMAIL,password}));
  if(typeof auth?.access_token!=='string'||!auth.access_token)throw error('لم تصل جلسة مؤكدة.');
  ctx.token=auth.access_token;
  const user=expect(await request(ctx,'/auth/v1/user'));
  if(user?.email!==EMAIL||!validID(user?.id))throw error('الحساب ليس طالب الاختبار المتوقع.');
  await ready(ctx);
 }catch(e){if(ctx.token)try{await request(ctx,'/auth/v1/logout?scope=local','POST');}catch{}throw e;}
 session=ctx;el('signin').hidden=true;el('test').hidden=false;
 message('الخادم أكد تجهيز التخزين التجريبي. استخدم رقم إيداع طالب الاختبار.');
});});
el('test').addEventListener('submit',e=>{e.preventDefault();void run(async()=>{
 const ctx=session,dep=el('deposit').value.trim().toLowerCase();
 if(!ctx||!validID(dep))throw error('الصق رقم الإيداع الذي أنشأه الخادم.');
 if(!el('consent').checked)throw error('أكد اختبار الملف الوهمي من جديد.');
 el('consent').checked=false;
 await ready(ctx,dep);
 const key=dep+'/fixture.txt', base='/storage/v1/object/', path=BUCKET+'/'+key;
 const read=()=>request(ctx,base+'authenticated/'+path,'GET',undefined,true);
 if(!missing(await read()))throw error('لم يؤكد الخادم أن خانة المرفق فارغة. لم يُرفع أو يُحذف شيء.');
 let uploaded=false;
 try{
  message('جاري اختبار الرفع والقراءة والحذف...');
  expect(await request(ctx,base+path,'POST',bytes,true));uploaded=true;
  const downloaded=expect(await read());
  const match=downloaded?.length===bytes.length&&downloaded.every((n,i)=>n===bytes[i]);
  const deleted=expect(await request(ctx,base+BUCKET,'DELETE',{prefixes:[key]}));
  if(!Array.isArray(deleted)||deleted.length!==1||deleted[0]?.name!==key)
   throw error('الخادم لم يؤكد حذف الملف المحدد. راجع التخزين التجريبي.');
  if(!missing(await read()))throw error('الخادم لم يؤكد خلو الخانة بعد الحذف.');
  if(!match)throw error('لم تتطابق البايتات. حُذف ملف الجولة وتأكد خلو الخانة.');
  message('نجح رفع الملف الوهمي وقراءة البايتات المطابقة وحذفه والتحقق من غيابه.');
 }catch(e){
  if(!uploaded)throw error('الرفع لم يتأكد. لا تُعد المحاولة قبل التحقق من الخانة؛ ما حذفنا أي ملف.');
  throw e.safe?e:error('توقف الاختبار بعد الرفع. قد يبقى الملف الوهمي؛ راجع التخزين التجريبي قبل الإعادة.');
 }
});});
el('close').addEventListener('click',()=>void run(async()=>{
 const ctx=session;session=null;el('test').hidden=true;el('signin').hidden=false;el('deposit').value='';el('consent').checked=false;
 if(ctx)try{await request(ctx,'/auth/v1/logout?scope=local','POST');}catch{}
 message('أُغلقت الجلسة في هذه الصفحة.');
}));
window.addEventListener('pagehide',()=>{session=null;el('test').hidden=true;el('signin').hidden=false;el('deposit').value='';el('key').value='';el('password').value='';el('consent').checked=false;});
el('connect').disabled=false;
})();
