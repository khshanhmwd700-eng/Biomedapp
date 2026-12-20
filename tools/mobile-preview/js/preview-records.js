(() => {
'use strict';
if (typeof window!=='undefined'&&window.top!==window.self) return;
const ORIGIN='https://rmbdcngpkpytlkegwnpr.supabase.co';
const VERSION='biomedapp-hosted-fixture-v1';
const EMAIL=Object.freeze({student:'dot-student@university.invalid',owner:'dot-owner@example.invalid'});
const END=Object.freeze({
 token:'/auth/v1/token?grant_type=password',user:'/auth/v1/user',logout:'/auth/v1/logout?scope=local',
 capabilities:'/rest/v1/rpc/biomedapp_fixture_integration_capabilities',
 register:'/rest/v1/rpc/biomedapp_fixture_project_register',read:'/rest/v1/rpc/biomedapp_fixture_project_read',
 revise:'/rest/v1/rpc/biomedapp_fixture_project_revise',issue:'/rest/v1/rpc/biomedapp_issue_fixture_acknowledgement',
 verify:'/rest/v1/rpc/biomedapp_verify_fixture_acknowledgement',revoke:'/rest/v1/rpc/biomedapp_revoke_fixture_acknowledgement'
});
const id=s=>document.getElementById(s), txt=s=>id(s).value.trim();
const uuid=s=>typeof s==='string'&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(s);
let localResult=null;
const status=(s,error=false)=>{id('status').textContent=s;if(localResult){localResult.textContent=s;localResult.dataset.error=String(error);localResult.hidden=false;}};
const failure=(text)=>Object.assign(new Error(text),{safe:true});
let session=null, busy=false, history=[], registerPending=null, revisionPending=null;
function clean(){session=null;history=[];registerPending=null;revisionPending=null;
  for (const k of ['key','password','depositID','depositTitle','depositNote','revisionTitle','revisionNote','serial','issueReason','revokeReason'])id(k).value='';
  id('confirmRevoke').checked=false;id('history').replaceChildren();id('revision').hidden=true;
  for(const node of document.querySelectorAll('.form-result')){node.textContent='';node.hidden=true;delete node.dataset.error;}
  for(const kind of ['deposit','serial']){id(kind+'Issued').hidden=true;id(kind+'IssuedValue').value='';id(kind+'CopyStatus').textContent='';}
  id('active').hidden=true;id('signin').hidden=false;
}
async function network(action, context, payload) {
  if (!Object.hasOwn(END,action)) throw failure('الإجراء غير معروف.');
  const url=new URL(END[action],ORIGIN);if(url.origin!==ORIGIN)throw failure('توقّف الاتصال: المضيف غير مطابق.');
  const headers={apikey:context.key,Accept:'application/json'};
  if(context.token)headers.Authorization='Bearer '+context.token;
  if(payload!==undefined)headers['Content-Type']='application/json';
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),10000);
  try{
    const r=await fetch(url,{method:action==='user'?'GET':'POST',headers,body:payload===undefined?undefined:JSON.stringify(payload),credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
    if(!r.ok){
      if(action==='capabilities')throw failure('قاعدة الاختبار لم تؤكد تفعيل سجل الإيداع والإقرارات. لم تُرسل أي عملية كتابة.');
      if(action==='token')throw failure('تعذر دخول الحساب الوهمي. تأكد من اختيار الحساب وأن المفتاح Publishable للمشروع التجريبي.');
      throw failure('الخادم لم يؤكد العملية ('+r.status+'). لا تظهر نتيجة نجاح. يمكن إعادة القراءة أو المحاولة نفسها.');
    }
    return action==='logout'?null:await r.json();
  }finally{clearTimeout(timer);}
}
async function run(work,result=null){
  if(busy)return;
  busy=true;localResult=result;if(result){result.hidden=true;result.textContent='';}
  document.querySelectorAll('button').forEach(b=>{b.disabled=true;});
  try{await work();}catch(e){status(e.safe?e.message:'تعذر تأكيد النتيجة من الخادم. لم يظهر نجاح.',true);}
  finally{localResult=null;busy=false;document.querySelectorAll('button').forEach(b=>{b.disabled=false;});}
}
function mount(name,work){id(name).addEventListener('submit',e=>{e.preventDefault();void run(work,id(name+'Result'));});}
function showIssued(kind,value){if(!uuid(value)||!session)return;id(kind+'IssuedValue').value=value;id(kind+'CopyStatus').textContent='';id(kind+'Issued').hidden=false;}
for(const button of document.querySelectorAll('[data-copy-id]'))button.addEventListener('click',async()=>{
 const ctx=session, kind=button.dataset.copyId,input=id(kind+'IssuedValue'),note=id(kind+'CopyStatus');
 if(!ctx||!uuid(input.value))return;
 try{await navigator.clipboard.writeText(input.value);if(session===ctx)note.textContent='نُسخ الرقم إلى حافظة جهازك.';}
 catch{if(session===ctx){input.focus();input.select();note.textContent='حُدّد الرقم. انسخه من قائمة جهازك.';}}
});
function requestId(which,args) {
  const signature=JSON.stringify(args), old=which==='register'?registerPending:revisionPending;
  if(old?.signature===signature)return old.key;
  const newId=crypto.randomUUID(), obj={signature,key:newId};
  if(which==='register')registerPending=obj;else revisionPending=obj;
  return newId;
}
function assertSession(){if(!session)throw failure('هذه العملية تحتاج جلسة الاختبار.');return session;}
function ownerSession(){const s=assertSession();if(s.role!=='owner')throw failure('هذه العملية مخصصة لمالك الاختبار.');return s;}
function rowOK(row){return row&&uuid(row.deposit_id)&&Number.isInteger(row.revision_no)&&row.revision_no>=1&&Number.isFinite(Date.parse(row.registered_at))&&Number.isFinite(Date.parse(row.recorded_at));}
function formatDate(raw){return new Intl.DateTimeFormat('ar-IQ',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Baghdad'}).format(new Date(raw));}
async function read(deposit){
  if(!uuid(deposit))throw failure('الصق رقم الإيداع الكامل الذي ولّده الخادم، وليس رقماً من اختيارك.');
  const rows=await network('read',assertSession(),{p_deposit:deposit});
  if(!Array.isArray(rows)||!rows.every((r,i)=>rowOK(r)&&r.deposit_id.toLowerCase()===deposit.toLowerCase()&&r.revision_no===i+1&&typeof r.label==='string'&&typeof r.revision_note==='string'))throw failure('لم يرجع الخادم سجل إصدارات مطابقاً.');
  history=rows;const out=id('history');out.replaceChildren();id('revision').hidden=!rows.length;
  for(const row of rows){
    const li=document.createElement('li');
    li.textContent='الإصدار '+row.revision_no+' · '+row.label+' · '+formatDate(row.recorded_at)+(row.revision_note?' · '+row.revision_note:'');
    out.append(li);
  }
  if(rows.length){id('depositID').value=rows[0].deposit_id;id('revisionTitle').value=rows.at(-1).label;showIssued('deposit',rows[0].deposit_id);}else{id('depositIssued').hidden=true;id('depositIssuedValue').value='';id('depositCopyStatus').textContent='';}
  return rows;
}
mount('signin',async()=>{
  const key=txt('key'),password=id('password').value,role=txt('role');
  id('key').value='';id('password').value='';
  if(!/^sb_publishable_[A-Za-z\d_-]{8,200}$/.test(key)||!Object.hasOwn(EMAIL,role)||!password)
    throw failure('هذا الفحص يقبل Publishable وحساب الاختبار فقط.');
  const ctx={key,role,token:null};
  try{
    const auth=await network('token',ctx,{email:EMAIL[role],password});
    if(typeof auth?.access_token!=='string'||!auth.access_token)throw failure('لم يستلم المتصفح جلسة مؤكدة.');
    ctx.token=auth.access_token;
    const user=await network('user',ctx);
    if(user?.email!==EMAIL[role]||!uuid(user?.id))throw failure('الحساب الناتج لا يطابق الحساب الوهمي المحدد.');
    const cap=await network('capabilities',ctx,{});
    if(cap?.fixture_version!==VERSION||cap.project_deposits!==true||cap.manual_acknowledgements!==true)
      throw failure('سجل الاختبار مقفل: لم يؤكد الخادم النسخة المتوقعة. لم تُرسل أي عملية كتابة.');
  }catch(e){if(ctx.token)try{await network('logout',ctx);}catch{}throw e;}
  session=ctx;id('signin').hidden=true;id('active').hidden=false;
  id('issue').hidden=id('revoke').hidden=role!=='owner';
  status('الخادم أكد تفعيل السجل للحساب الوهمي. البيانات تبقى ضمن مشروع الاختبار.');
});
mount('newDeposit',async()=>{
 const s=assertSession(),args={p_label:txt('depositTitle'),p_note:txt('depositNote')};
 if(!args.p_label)throw failure('اكتب عنواناً وهمياً.');
 const r=await network('register',s,{...args,p_request:requestId('register',args)});
 if(!Array.isArray(r)||r.length!==1||!rowOK(r[0]))throw failure('الخادم لم يؤكد رقم الإيداع.');
 id('depositID').value=r[0].deposit_id;
 const rows=await read(r[0].deposit_id);
 if(!rows.length||rows[0].label!==args.p_label||rows[0].revision_note!==args.p_note)throw failure('لم يمكن تأكيد الإيداع بإعادة القراءة.');
 registerPending=null;id('depositTitle').value='';id('depositNote').value='';
 status('حُفظ الإيداع الخاص وتأكدت قراءته من الخادم.');
});
mount('readDeposit',async()=>{const rows=await read(txt('depositID'));revisionPending=null;status(rows.length?'قُرئ السجل الخاص من الخادم.':'لا يوجد سجل متاح لهذا الحساب.');});
mount('revision',async()=>{
 const s=assertSession(),last=history.at(-1),args={p_deposit:last?.deposit_id,p_expected:last?.revision_no,p_label:txt('revisionTitle'),p_note:txt('revisionNote')};
 if(!last||!args.p_label||txt('depositID')!==last.deposit_id)throw failure('اقرأ الإيداع الصحيح قبل إضافة إصدار.');
 const r=await network('revise',s,{...args,p_request:requestId('revision',args)});
 if(!Array.isArray(r)||r.length!==1||!rowOK(r[0])||r[0].revision_no!==last.revision_no+1)throw failure('الخادم لم يؤكد إضافة الإصدار.');
 const rows=await read(last.deposit_id), record=rows.find(x=>x.revision_no===r[0].revision_no);
 if(!record||record.label!==args.p_label||record.revision_note!==args.p_note)throw failure('لم يمكن تأكيد الإصدار بإعادة القراءة.');
 revisionPending=null;id('revisionNote').value='';status('أضيف إصدار جديد وتأكدت قراءته؛ الإصدارات السابقة بقيت.');
});
async function verify(serial){
 if(!uuid(serial))throw failure('الصق رقم الإقرار الكامل الصادر من الخادم، وليس رقم الإيداع أو رقماً من اختيارك.');
 const r=await network('verify',assertSession(),{p_serial:serial});
 if(r?.status==='unknown')return 'unknown';
 if(!['active','revoked'].includes(r?.status)||r.kind!=='fixture_manual_acknowledgement')throw failure('لم يرجع الخادم حالة إقرار صالحة.');
 return r.status;
}
mount('issue',async()=>{
 const s=ownerSession(),reason=txt('issueReason');if(!reason)throw failure('اكتب سبباً تجريبياً.');
 const r=await network('issue',s,{p_reason:reason});
 if(!uuid(r?.serial)||!['active','revoked'].includes(r?.status))throw failure('الخادم لم يؤكد رقم الإقرار.');
 id('serial').value=r.serial;
 const state=await verify(r.serial);
 if(state!==r.status)throw failure('لم تتطابق الحالة مع السجل الخادمي.');
 showIssued('serial',r.serial);
 id('issueReason').value='';
 status(state==='active'?'أكد الخادم إقرار الاختبار النشط.':'الإقرار السابق ملغى؛ لم يُفعّل أو يُكرّر.');
});
mount('verify',async()=>{const result=await verify(txt('serial'));status(({active:'الإقرار التجريبي نشط.',revoked:'الإقرار التجريبي ملغى.',unknown:'لا يوجد إقرار بهذا الرقم.'})[result]);});
mount('revoke',async()=>{
 const s=ownerSession(),serial=txt('serial'),reason=txt('revokeReason');
 if(!uuid(serial)||!reason||!id('confirmRevoke').checked)throw failure('تأكد من الرقم والسبب قبل الإلغاء.');
 const r=await network('revoke',s,{p_serial:serial,p_reason:reason});
 if(r?.status!=='revoked'||r.serial?.toLowerCase()!==serial.toLowerCase()||await verify(serial)!=='revoked')throw failure('الخادم لم يؤكد الإلغاء.');
 id('revokeReason').value=''; id('confirmRevoke').checked=false;
 status('تأكد إلغاء الإقرار من سجل الخادم.');
});
id('closeSession').addEventListener('click',()=>void run(async()=>{
 const s=assertSession();clean();
 try{await network('logout',s);status('أُغلقت جلسة الاختبار.');}
 catch{status('أُزيلت الجلسة من الصفحة لكن الخادم لم يؤكد إنهاءها.');}
}));
window.addEventListener('pagehide',clean);id('connect').disabled=false;
})();
