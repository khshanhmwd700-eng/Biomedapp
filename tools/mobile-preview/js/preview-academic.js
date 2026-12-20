(() => {
'use strict';
if(window.top!==window.self)return;
const host='https://rmbdcngpkpytlkegwnpr.supabase.co';
const emails={student:'dot-student@university.invalid',owner:'dot-owner@example.invalid'};
const nil='00000000-0000-0000-0000-000000000000';
const rpc='/rest/v1/rpc/biomedapp_fixture_';
const routes={token:'/auth/v1/token?grant_type=password',user:'/auth/v1/user',logout:'/auth/v1/logout?scope=local',
 capabilities:rpc+'integration_capabilities',deposits:rpc+'project_read',review:rpc+'project_review_read',
 request:rpc+'project_review_request',decision:rpc+'project_review_decide',training:rpc+'training_receipt',
 verify:rpc+'training_verify',designate:rpc+'training_designate',revoke:rpc+'training_revoke'};
const el=s=>document.getElementById(s), value=s=>el(s).value.trim(), id=s=>value(s).toLowerCase();
const uuid=s=>typeof s==='string'&&s!==nil&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/.test(s);
const tell=s=>el('status').textContent=s, say=(i,s)=>{el(i).textContent=s;el(i).hidden=false};
const fail=s=>{throw Object.assign(Error(s),{safe:true})};
let generation=0,busy=false,session=null,source=null,reviewShown=null,checkedTask=null,shownSerial=null;
function current(ctx){if(!ctx||ctx.generation!==generation)fail('أُنهيت جلسة الاختبار.')}
async function call(ctx,action,data){
 current(ctx);if(!Object.hasOwn(routes,action))throw Error();
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
 const headers={apikey:ctx.key,Accept:'application/json'};
 if(ctx.token)headers.Authorization='Bearer '+ctx.token;
 if(data!==undefined)headers['Content-Type']='application/json';
 try{
  const r=await fetch(new URL(routes[action],host),{method:action==='user'?'GET':'POST',headers,
   body:data===undefined?undefined:JSON.stringify(data),credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
  current(ctx);
  if(!r.ok)fail('لم يؤكد خادم الاختبار الإجراء. اقرأ الحالة قبل أي محاولة جديدة.');
  if(action==='logout')return;
  const result=await r.json();current(ctx);return result;
 }finally{clearTimeout(timeout);}
}
function wipeReview(){reviewShown=null;el('record').textContent='';el('record').hidden=el('decision').hidden=true;el('feedback').value='';el('decisionConsent').checked=false}
function wipeSource(){source=null;el('revision').replaceChildren();el('send').hidden=true;el('shareConsent').checked=false}
function wipeIssue(){checkedTask=null;el('issue').hidden=true;el('issueConsent').checked=false}
function wipeReceipt(){shownSerial=null;el('receiptRecord').textContent='';el('receiptRecord').hidden=el('revoke').hidden=true;el('revokeConsent').checked=false}
function clear(){
 generation++;session=null;wipeReview();wipeSource();wipeIssue();wipeReceipt();
 for(const k of ['key','password','deposit','review','task','ownerTask','grade','serial'])el(k).value='';
 for(const k of ['reviewTools','trainingTools','student','designate','receipt','active'])el(k).hidden=true;
 el('ruleConsent').checked=false;el('signin').hidden=false;
 el('reviewState').textContent='لم يؤكد الخادم تفعيل المراجعة.';
 el('trainingState').textContent='لم يؤكد الخادم تفعيل الإقرارات المرتبطة بالواجب.';
}
async function run(job){
 if(busy)return;busy=true;const g=generation;for(const btn of document.querySelectorAll('button'))btn.disabled=true;
 try{await job()}catch(e){if(g===generation)tell(e.safe?e.message:'تعذر تأكيد النتيجة من الخادم. لا يظهر نجاح.')}
 finally{busy=false;for(const btn of document.querySelectorAll('button'))btn.disabled=false;}
}
const on=(i,fn)=>el(i).addEventListener('submit',event=>{event.preventDefault();void run(fn)});
const use=(section,role)=>{current(session);if(!session[section]||role&&session.role!==role)fail('هذا الإجراء غير متاح لهذا الحساب في قاعدة الاختبار.');return session};
const checkUuid=s=>{if(!uuid(s))fail('الصق الرقم الكامل الذي أنشأه الخادم.');return s};
on('signin',async()=>{
 const key=value('key'),password=el('password').value,role=value('role');el('key').value=el('password').value='';
 if(!/^sb_publishable_[A-Za-z\d_-]{8,200}$/.test(key)||!Object.hasOwn(emails,role)||!password)fail('أدخل مفتاح Publishable وحساب الاختبار فقط.');
 const ctx={key,generation,role,token:null};
 try{
  const a=await call(ctx,'token',{email:emails[role],password});
  if(typeof a?.access_token!=='string'||!a.access_token)throw Error();
  ctx.token=a.access_token;
  const u=await call(ctx,'user');
  if(!uuid(u?.id)||u.email!==emails[role])fail('الحساب ليس حساب الاختبار المحدد.');
  const c=await call(ctx,'capabilities',{});
  if(c?.fixture_version!=='biomedapp-hosted-fixture-v1'||c.project_deposits!==true)fail('لم يؤكد الخادم بيئة السجل الوهمية.');
  // All-zero identifiers are reserved for read-only capability checks.
  const res=await Promise.allSettled([call(ctx,'review',{p_review:nil}),call(ctx,'verify',{p_serial:nil})]);current(ctx);
  ctx.review=res[0].status==='fulfilled'&&res[0].value===null;
  ctx.training=res[1].status==='fulfilled'&&res[1].value?.status==='not_found';
  if(!ctx.review&&!ctx.training)fail('المراجعة والإقرار المرتبط بالواجب مقفلان: الإضافتان غير مثبتتين أو لم يؤكد الخادم جاهزيتهما. لم نرسل أي كتابة للسجل.');
 }catch(e){if(ctx.token)try{await call(ctx,'logout')}catch{}throw e;}
 session=ctx;el('signin').hidden=true;el('active').hidden=false;el('reviewTools').hidden=!ctx.review;el('trainingTools').hidden=!ctx.training;
 el('reviewState').textContent=ctx.review?'الخادم أكد إمكانية قراءة مراجعات الاختبار.':'المراجعة مقفلة: الخادم لم يؤكد تفعيلها.';
 el('trainingState').textContent=ctx.training?'الخادم أكد إمكانية التحقق من إقرارات التدريب.':'إقرار التدريب مقفل: الخادم لم يؤكد تفعيله.';
 el('student').hidden=!(ctx.review&&role==='student');el('designate').hidden=!(ctx.training&&role==='owner');el('receipt').hidden=!(ctx.training&&role==='student');
 tell('جلسة وهمية مؤكدة. لا تستخدم بيانات حقيقية.');
});
const reviews={pending:'بانتظار القرار',accepted:'مقبول في الاختبار',changes_requested:'مطلوب تعديل'};
const reviewOK=(x,r)=>x?.review_id===r&&Object.hasOwn(reviews,x.status)&&Number.isSafeInteger(x.revision_no)&&x.revision_no>0
 &&typeof x.shared_label==='string'&&x.shared_label.length&&Number.isFinite(Date.parse(x.shared_at))&&Number.isFinite(Date.parse(x.revision_recorded_at))
 &&(x.status==='pending'?x.feedback===null&&x.decided_at===null:typeof x.feedback==='string'&&x.feedback.length&&Number.isFinite(Date.parse(x.decided_at)));
function paintReview(x){wipeReview();reviewShown=x;say('record','الإصدار '+x.revision_no+' • '+x.shared_label+' • '+reviews[x.status]+(x.feedback?' | '+x.feedback:''));el('decision').hidden=session.role!=='owner'||x.status!=='pending'}
el('deposit').addEventListener('input',wipeSource);el('review').addEventListener('input',wipeReview);el('revision').addEventListener('change',()=>el('shareConsent').checked=false);
on('load',async()=>{
 const s=use('review','student'),d=checkUuid(id('deposit'));wipeSource();
 const rows=await call(s,'deposits',{p_deposit:d});if(id('deposit')!==d)return;
 if(!Array.isArray(rows)||!rows.length||!rows.every((x,i)=>x?.deposit_id===d&&x.revision_no===i+1&&typeof x.label==='string'&&x.label.length))fail('لا يوجد إيداع مؤكّد لهذا الحساب.');
 source={d,rows:rows.map(x=>({revision_no:x.revision_no,label:x.label}))};
 for(const x of source.rows){const option=document.createElement('option');option.value=String(x.revision_no);option.textContent='الإصدار '+x.revision_no+' • '+x.label;el('revision').append(option)}
 el('send').hidden=false;tell('اختَر إصداراً واحداً للمراجعة.');
});
on('send',async()=>{
 const s=use('review','student'),data=source,n=Number(value('revision')),row=data?.rows.find(x=>x.revision_no===n);
 if(!row||id('deposit')!==data.d||!el('shareConsent').checked)fail('اقرأ الإيداع وأكّد مشاركة الإصدار المختار.');
 el('shareConsent').checked=false;
 const r=checkUuid(await call(s,'request',{p_deposit:data.d,p_revision:n}));el('review').value=r;wipeReview();
 const x=await call(s,'review',{p_review:r});
 if(!reviewOK(x,r)||x.revision_no!==n||x.shared_label!==row.label)fail('لم يتأكد الطلب. اقرأ الرقم الظاهر قبل إعادة المحاولة.');
 if(id('review')===r)paintReview(x);tell('أكد الخادم طلب مراجعة الإصدار.');
});
on('read',async()=>{
 const s=use('review'),r=checkUuid(id('review'));wipeReview();
 const x=await call(s,'review',{p_review:r});if(id('review')!==r)return;
 if(x===null)fail('لا توجد مراجعة متاحة لهذا الحساب.');
 if(!reviewOK(x,r))fail('سجل المراجعة غير مطابق.');
 paintReview(x);tell('قُرئت حالة المراجعة من الخادم.');
});
on('decision',async()=>{
 const s=use('review','owner'),r=checkUuid(id('review')),d=value('choice'),f=value('feedback'),old=reviewShown;
 if(old?.review_id!==r||old.status!=='pending'||!['accepted','changes_requested'].includes(d)||!f||[...f].length>500||!el('decisionConsent').checked)fail('اقرأ السجل وأكّد قرار الاختبار.');
 el('decisionConsent').checked=false;el('decision').hidden=true;
 const w=await call(s,'decision',{p_review:r,p_decision:d,p_feedback:f});
 const x=await call(s,'review',{p_review:r});if(id('review')!==r)return;
 if(!reviewOK(w,r)||!reviewOK(x,r)||w.status!==d||x.status!==d||x.feedback!==f||x.shared_label!==old.shared_label||x.revision_no!==old.revision_no)fail('لم يتأكد حفظ القرار من الخادم. اقرأ الحالة أولاً.');
 paintReview(x);tell('تأكد القرار بعد قراءة سجل الخادم.');
});
const states={not_eligible:'غير مؤهّل بعد',eligible:'مؤهّل لطلب الإقرار',active:'الإقرار نشط',revoked:'الإقرار ملغى نهائياً',evidence_changed:'تغيّر دليل إكمال الواجب',not_found:'لا يوجد إقرار متاح'};
const issuedOk=(x,s)=>x?.serial===s&&uuid(s)&&Number.isFinite(Date.parse(x.issued_at))&&['active','revoked','evidence_changed'].includes(x.status);
function paintReceipt(x){wipeReceipt();shownSerial=x.serial;say('receiptRecord',states[x.status]+' • '+x.serial);el('revoke').hidden=session.role!=='owner'||x.status==='revoked'}
el('task').addEventListener('input',wipeIssue);el('serial').addEventListener('input',wipeReceipt);
on('designate',async()=>{
 const s=use('training','owner'),t=checkUuid(id('ownerTask')),g=Number(value('grade'));
 if(!Number.isInteger(g)||g<1||g>100||!el('ruleConsent').checked)fail('أدخل درجة صحيحة وأكّد تعيين الواجب.');
 el('ruleConsent').checked=false;
 if(await call(s,'designate',{p_task:t,p_min_grade:g,p_active:true})!==true)fail('لم يؤكد الخادم تعيين الشرط.');
 tell('أقر الخادم تعيين شرط الواجب. لم يصدر أي إقرار بعد.');
});
on('receipt',async()=>{
 const s=use('training','student'),t=checkUuid(id('task'));wipeIssue();wipeReceipt();
 const x=await call(s,'training',{p_task:t,p_issue:false});if(id('task')!==t)return;
 if(x?.status==='eligible'){checkedTask=t;el('issue').hidden=false;tell(states.eligible);return}
 if(x?.status==='not_eligible'){tell(states.not_eligible);return}
 if(!issuedOk(x,x?.serial))fail('لم يؤكد الخادم أهلية أو إقراراً صالحاً.');
 el('serial').value=x.serial;paintReceipt(x);tell('قُرئ الإقرار المرتبط بالواجب.');
});
on('issue',async()=>{
 const s=use('training','student'),t=checkUuid(id('task'));
 if(t!==checkedTask||!el('issueConsent').checked)fail('افحص الأهلية أولاً وأكّد طلب الاختبار.');wipeIssue();
 const x=await call(s,'training',{p_task:t,p_issue:true});
 if(!issuedOk(x,x?.serial))fail('لم يصدر إقرار مؤكد. افحص الأهلية مرة ثانية.');
 el('serial').value=x.serial;const y=await call(s,'verify',{p_serial:x.serial});
 if(!issuedOk(y,x.serial)||y.status!==x.status)fail('الرقم الظاهر يحتاج تحققاً من السجل؛ لا تعاود الإصدار.');
 if(id('serial')===x.serial)paintReceipt(y);tell('تم التحقق من سجل الإقرار. '+states[y.status]+'.');
});
on('verify',async()=>{
 const s=use('training'),r=checkUuid(id('serial'));wipeReceipt();
 const x=await call(s,'verify',{p_serial:r});if(id('serial')!==r)return;
 if(x?.status==='not_found')fail(states.not_found);
 if(!issuedOk(x,r))fail('لم يرجع إقرار مطابق.');
 paintReceipt(x);tell('تحقّقت من حالة الإقرار في الخادم.');
});
on('revoke',async()=>{
 const s=use('training','owner'),r=checkUuid(id('serial')),why=value('reason');
 if(shownSerial!==r||!['record_error','duplicate','test_cleanup'].includes(why)||!el('revokeConsent').checked)fail('اقرأ الإقرار وأكّد الإلغاء النهائي للاختبار.');
 el('revokeConsent').checked=false;el('revoke').hidden=true;
 const w=await call(s,'revoke',{p_serial:r,p_reason:why});
 const x=await call(s,'verify',{p_serial:r});if(id('serial')!==r)return;
 if(w?.serial!==r||w.status!=='revoked'||!Number.isFinite(Date.parse(w.revoked_at))||!issuedOk(x,r)||x.status!=='revoked')fail('لم يتأكد الإلغاء من السجل.');
 paintReceipt(x);tell('تأكد إلغاء إقرار الاختبار من الخادم.');
});
el('close').addEventListener('click',()=>void run(async()=>{
 const old=session;clear();try{if(old)await call({...old,generation},'logout');tell('أُغلقت جلسة الاختبار.')}
 catch{tell('مسحت الجلسة من هذه الصفحة؛ الخادم لم يؤكد تسجيل الخروج.')}
}));
window.addEventListener('pagehide',clear);
el('connect').disabled=false;
})();
