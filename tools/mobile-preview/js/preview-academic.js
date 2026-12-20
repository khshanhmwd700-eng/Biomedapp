(() => {
'use strict';
if(window.top!==window.self)return;
const host='https://rmbdcngpkpytlkegwnpr.supabase.co';
const emails={student:'dot-student@university.invalid',owner:'dot-owner@example.invalid'};
const nil='00000000-0000-0000-0000-000000000000';
const rpc='/rest/v1/rpc/biomedapp_fixture_';
const routes={token:'/auth/v1/token?grant_type=password',user:'/auth/v1/user',logout:'/auth/v1/logout?scope=local',
 participation:rpc+'participation',capabilities:rpc+'integration_capabilities',deposits:rpc+'project_read',review:rpc+'project_review_read',
 request:rpc+'project_review_request',decision:rpc+'project_review_decide',classroom:rpc+'classroom',training:'/rest/v1/rpc/biomedapp_narrow_training_receipt',
 verify:'/rest/v1/rpc/biomedapp_narrow_training_verify',designate:'/rest/v1/rpc/biomedapp_narrow_training_designate',revoke:'/rest/v1/rpc/biomedapp_narrow_training_revoke'};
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
function wipeIssue(){el('eligibilityResult').hidden=true;el('eligibilityResult').textContent='';checkedTask=null;el('issue').hidden=true;el('issueConsent').checked=false}
function wipeReceipt(){shownSerial=null;el('receiptRecord').textContent='';el('receiptRecord').hidden=el('revoke').hidden=true;el('revokeConsent').checked=false}
function clear(){
 generation++;session=null;wipeReview();wipeSource();wipeIssue();wipeReceipt();
 for(const k of ['key','password','deposit','review','task','ownerTask','grade','serial'])el(k).value='';
 for(const k of ['reviewTools','trainingTools','student','designate','receipt','active'])el(k).hidden=true;
 el('ruleConsent').checked=false;el('signin').hidden=false;
 el('reviewState').textContent='لم يؤكد الخادم تفعيل المراجعة.';
 el('trainingState').textContent='لم يؤكد الخادم تفعيل الإقرارات المرتبطة بالواجب.';
 resetClassroom();resetParticipation();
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
  const gate=await Promise.allSettled([classCall(ctx,{op:'read',id:nil}),classList(ctx)]);current(ctx);
  ctx.classroom=gate[0].status==='fulfilled'&&gate[0].value===null&&gate[1].status==='fulfilled';
  // A receipt test must use the same scoped classroom, not another Phase 3 adapter.
  ctx.training=ctx.training&&ctx.classroom;
  try{ctx.participation=(await pCall(ctx,{op:'ping'}))?.ready===true}catch{ctx.participation=false}current(ctx);
  if(!ctx.review&&!ctx.training&&!ctx.classroom&&!ctx.participation)fail('أدوات الاختبار مقفلة: لم يؤكد الخادم تفعيلها. لم نرسل أي كتابة للسجل.');
 }catch(e){if(ctx.token)try{await call(ctx,'logout')}catch{}throw e;}
 session=ctx;el('signin').hidden=true;el('active').hidden=false;el('reviewTools').hidden=!ctx.review;el('trainingTools').hidden=!ctx.training;
 el('reviewState').textContent=ctx.review?'الخادم أكد إمكانية قراءة مراجعات الاختبار.':'المراجعة مقفلة: الخادم لم يؤكد تفعيلها.';
 el('trainingState').textContent=ctx.training?'الخادم أكد إمكانية التحقق من إقرارات التدريب.':'إقرار التدريب مقفل: الخادم لم يؤكد تفعيله.';
 el('student').hidden=!(ctx.review&&role==='student');el('designate').hidden=!(ctx.training&&role==='owner');el('receipt').hidden=!(ctx.training&&role==='student');
 el('participationTools').hidden=!ctx.participation;
 el('participationIssue').hidden=!ctx.participation||role!=='owner';
 if(ctx.participation)el('participationState').textContent='أكّد خادم الاختبار جاهزية شهادات المشاركة.';
 el('classroomTools').hidden=!ctx.classroom;
 if(ctx.classroom){el('classroomState').textContent='أكّد خادم الاختبار إمكانية قراءة القاعة.';classHome(ctx);
  try{await renderClass(ctx)}catch{say('classroomResult','تعذّر تحديث القائمة؛ استخدم زر تحديث سجل الخادم.')}
 }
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
 if(x?.status==='eligible'){checkedTask=t;el('issue').hidden=false;say('eligibilityResult',states.eligible);tell(states.eligible);return}
 if(x?.status==='not_eligible'){say('eligibilityResult','غير مؤهّل بعد. يجب أن يعيّن المالك شرطاً لهذا الواجب وأن تبلغ درجة آخر إجابة الحد المطلوب.');tell(states.not_eligible);return}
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
const classCall=(s,cmd)=>call(s,'classroom',{cmd});
const runClass=job=>run(async()=>{try{await job()}catch(e){say('classroomResult',e.safe?e.message:'تعذر تأكيد العملية من الخادم.')}});
let classPending=null;
function resetClassroom(){
 classPending=null;el('classroomTools').hidden=true;el('classroomRows').replaceChildren();el('classroomFields').replaceChildren();
 el('classroomState').textContent='القاعة مقفلة إلى أن يؤكد خادم الاختبار تفعيلها.';el('classroomResult').textContent='';
}
const cn=(tag,text,parent)=>{const n=document.createElement(tag);if(text)n.textContent=text;parent.append(n);return n};
function btn(p,label,fn){const b=cn('button',label,p);b.type='button';b.addEventListener('click',()=>void runClass(fn));return b;}
const cv=(f,name)=>f.elements.namedItem(name).value.trim();
function formClass(p,title,fields,job){
 const f=cn('form','',p), g=cn('fieldset','',f);cn('legend',title,g);
 for(const [label,name,type,max] of fields){
  const i=cn(type==='textarea'?'textarea':'input','',cn('label',label,g));if(type!=='textarea')i.type=type;
  i.name=name;i.required=true;i.autocomplete='off';
  if(max)i.maxLength=max;
  if(type==='number'){i.min=0;i.max=100;i.step=1}
 }
 cn('button',title,g).type='submit';f.addEventListener('submit',e=>{e.preventDefault();void runClass(()=>job(f))});
}
async function classList(s){
 const r=await classCall(s,{op:'list'});
 if(!Array.isArray(r)||!r.every(x=>uuid(x?.id)&&typeof x.title==='string'&&(s.role==='owner'?uuid(x.invitation):x.invitation===null))
 ||new Set(r.map(x=>x.id)).size!==r.length)fail('قائمة القاعات لا تطابق الحساب.');
 return r;
}
async function classRead(s,id){
 const r=await classCall(s,{op:'read',id});
 if(r?.id!==id||typeof r.title!=='string'||!Array.isArray(r.tasks)||!r.tasks.every(t=>uuid(t?.id)&&typeof t.label==='string'&&
 Number.isFinite(Date.parse(t.due))&&Array.isArray(t.answers)&&t.answers.every(a=>uuid(a?.id)&&typeof a.text==='string'&&
 Number.isFinite(Date.parse(a.submitted_at))&&(a.grade===null||Number.isInteger(a.grade)&&a.grade>=0&&a.grade<=100)&&
 (a.feedback===null||typeof a.feedback==='string'))))fail('لم يرجع سجل القاعة المطابق.');
 return r;
}
function classHome(s){
 const p=el('classroomFields');p.replaceChildren();
 if(s.role==='owner')formClass(p,'إنشاء قاعة وهمية',[['العنوان','text','text',140]],f=>mutateClass(s,{op:'create',text:cv(f,'text')},f));
 else formClass(p,'الانضمام بدعوة الاختبار',[['رقم الدعوة الصادر من الخادم','invite','text',36]],f=>mutateClass(s,{op:'join',id:checkUuid(cv(f,'invite').toLowerCase())},f));
}
async function renderClass(s){
 const rows=await classList(s),p=el('classroomRows');p.replaceChildren();
 if(!rows.length)cn('p','لا توجد قاعات لهذا الحساب في الاختبار.',p);
 for(const r of rows){
  const c=cn('section','',p);cn('h3',r.title,c);
  if(r.invitation){const i=cn('input','',cn('label','دعوة الاختبار الصادرة من الخادم',c));i.readOnly=true;i.dir='ltr';i.value=r.invitation;i.addEventListener('focus',()=>i.select())}
  const contents=cn('div','',c);
  const b=btn(c,'اقرأ الواجبات من الخادم',async()=>{await renderRoom(s,r.id,contents);say('classroomResult','قُرئت القاعة من الخادم.')});
  c.insertBefore(b,contents);
 }
}
async function renderRoom(s,room,p){
 const r=await classRead(s,room);p.replaceChildren();
 if(s.role==='owner')formClass(p,'إضافة واجب وهمي',[['عنوان الواجب','text','text',600],['الموعد المحلي','due','datetime-local']],f=>{
  const due=new Date(cv(f,'due'));if(!Number.isFinite(due.getTime()))fail('أدخل موعداً صالحاً.');
  return mutateClass(s,{op:'task',id:room,text:cv(f,'text'),due:due.toISOString()},f,room,p);
 });
 if(!r.tasks.length)cn('p','لا توجد واجبات مؤكدة.',p);
 for(const t of r.tasks){
  const c=cn('section','',p);cn('h4',t.label,c);cn('p','الموعد: '+new Date(t.due).toLocaleString('ar-IQ'),c);
  if(s.training)btn(c,'استخدم رقم الواجب للإقرار',()=>{
   const field=el(s.role==='owner'?'ownerTask':'task');field.value=t.id;
   field.dispatchEvent(new Event('input'));field.focus();say('classroomResult','نُقل رقم الواجب إلى قسم الإقرار.');
  });
  if(s.role==='student'&&Date.parse(t.due)>Date.now())formClass(c,t.answers.length?'إضافة إصدار إجابة وهمية':'تسليم إجابة وهمية',[['الإجابة','text','textarea',2000]],f=>mutateClass(s,{op:'submit',id:t.id,text:cv(f,'text')},f,room,p));
  for(const [i,a] of t.answers.entries()){
   if(s.training&&i===t.answers.length-1)cn('p','آخر إجابة: هذه التي تُحتسب لأهلية الإقرار.',c);
   cn('p','الإجابة: '+a.text,c);cn('p',a.grade===null?'لم تُقيَّم الإجابة بعد.':'الدرجة: '+a.grade+' / 100'+(a.feedback?' • '+a.feedback:''),c);
   if(s.role==='owner')formClass(c,'حفظ درجة الاختبار',[['الدرجة من 100','grade','number'],['ملاحظات وهمية','text','textarea',500]],f=>{
    const raw=cv(f,'grade'),grade=Number(raw);if(raw===''||!Number.isInteger(grade)||grade<0||grade>100)fail('أدخل درجة صحيحة من صفر إلى 100.');
    return mutateClass(s,{op:'grade',id:a.id,grade,text:cv(f,'text')},f,room,p);
   });
  }
 }
}
async function mutateClass(s,orig,f,room,p){
 if(use('classroom')!==s)fail('الجلسة لا تطابق حساب العرض.');
 if(Object.hasOwn(orig,'text')&&orig.text.length<2)fail('أدخل نصاً وهمياً لا يقل عن حرفين.');
 const key=JSON.stringify(orig);
 if(classPending&&classPending.key!==key)fail('أعد الإجراء غير المؤكد بالقيم نفسها للتحقق منه أو أنهِ جلسة الاختبار.');
 const cmd=classPending?.cmd||{...orig};
 if(!cmd.request_id&&['create','task','submit'].includes(cmd.op))cmd.request_id=crypto.randomUUID();
 classPending={key,cmd,result:classPending?.result};
 const got=classPending.result||await classCall(s,cmd);
 if(!uuid(got?.id)||cmd.op==='create'&&!uuid(got.invitation)){
  if(got===null){classPending=null;fail('لا توجد دعوة أو سجّل مطابق بهذا الرقم.')}
  fail('الخادم لم يُرجع رقماً مؤكداً؛ اقرأ السجل قبل المحاولة.');
 }
 classPending.result=got;let exact=false;
 if(cmd.op==='create'||cmd.op==='join'){
  const item=(await classList(s)).find(x=>x.id===got.id);
  if(item){const row=await classRead(s,item.id);exact=row.title===item.title&&(cmd.op==='join'?item.invitation===null:item.title===cmd.text&&item.invitation===got.invitation)}
 }else{
  const r=await classRead(s,room);
  if(cmd.op==='task')exact=r.tasks.some(t=>t.id===got.id&&t.label===cmd.text&&Date.parse(t.due)===Date.parse(cmd.due));
  if(cmd.op==='submit')exact=r.tasks.find(t=>t.id===cmd.id)?.answers.some(a=>a.id===got.id&&a.text===cmd.text)===true;
  if(cmd.op==='grade')exact=got.id===cmd.id&&r.tasks.some(t=>t.answers.some(a=>a.id===cmd.id&&a.grade===cmd.grade&&a.feedback===cmd.text));
 }
 if(!exact)fail('الرد لا يطابق السجل. أعد المحاولة بالقيم نفسها لإعادة التحقق فقط.');
 classPending=null;f.reset();say('classroomResult','تأكد الإجراء بعد قراءة السجل المطابق من الخادم.');
 try{if(p)await renderRoom(s,room,p);else await renderClass(s)}
 catch{say('classroomResult','تأكد الإجراء، لكن تعذر تحديث العرض. اقرأ سجل الخادم مجدداً.')}
}
el('classroomReload').addEventListener('click',()=>void runClass(async()=>{
 await renderClass(use('classroom'));say('classroomResult',classPending?'عُرض السجل. ما زال إجراء سابق غير مؤكد.':'حُدّثت قائمة القاعات من الخادم.');
}));
const pCall=(s,cmd)=>call(s,'participation',{cmd});
const pDateOk=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const pText=(s,max)=>typeof s==='string'&&s.trim()===s&&[...s].length>=2&&[...s].length<=max&&!/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(s);
const pValid=r=>uuid(r?.serial)&&r.participant==='طالب الاختبار'&&pText(r.event,140)&&pText(r.organizer,100)&&
 pDateOk(r.event_date)&&typeof r.issued_at==='string'&&Number.isFinite(Date.parse(r.issued_at))&&['active','revoked'].includes(r.status);
const pSerial=()=>checkUuid(id('pSerial'));
const pMessage=s=>say('pResult',s);
const pRun=job=>run(async()=>{const g=generation;try{await job()}catch(e){if(g===generation)pMessage(e.safe?e.message:'تعذّر تأكيد النتيجة من الخادم أو تجهيز الملف.')}});
const pOn=(name,fn)=>el(name).addEventListener('submit',e=>{e.preventDefault();void pRun(fn)});
let pShown=null,pPending=null;
function pClear(){pShown=null;el('pDetail').textContent='';el('pDetail').hidden=el('pDownload').hidden=el('participationRevoke').hidden=true;el('pConfirm').checked=false;}
function resetParticipation(){pClear();pPending=null;el('participationTools').hidden=el('participationIssue').hidden=true;el('participationState').textContent='الشهادات مقفلة حتى يؤكد خادم الاختبار جاهزيتها.';el('pRows').replaceChildren();el('pResult').hidden=true;el('pResult').textContent='';for(const k of ['pEvent','pOrganizer','pDate','pSerial'])el(k).value='';}
function pPaint(s,r){pClear();pShown=r;say('pDetail',r.participant+' | '+r.event+' | '+r.organizer+' | '+r.event_date+' | '+(r.status==='active'?'نشطة':'ملغاة'));el('pDownload').hidden=r.status!=='active'||typeof window.BIOMEDAPP_PARTICIPATION_PDF?.download!=='function';el('participationRevoke').hidden=s.role!=='owner'||r.status!=='active';}
async function pRead(s,serial){const r=await pCall(s,{op:'read',serial});if(!pValid(r)||r.serial!==serial)fail('لم يرجع الخادم شهادة مطابقة ومتاحة لهذا الحساب.');return r;}
el('pSerial').addEventListener('input',()=>{pClear();el('pResult').hidden=true;});
pOn('participationRead',async()=>{const s=use('participation'),serial=pSerial();pClear();const r=await pRead(s,serial);if(id('pSerial')!==serial)return;pPaint(s,r);pMessage('تحقّق الخادم من حالة الشهادة.');});
el('participationList').addEventListener('click',()=>void pRun(async()=>{const s=use('participation'),p=el('pRows');p.replaceChildren();const rows=await pCall(s,{op:'list'});if(!Array.isArray(rows)||!rows.every(pValid)||new Set(rows.map(r=>r.serial)).size!==rows.length)fail('لم ترجع قائمة شهادات مطابقة.');for(const r of rows){const li=document.createElement('li'),button=document.createElement('button');button.type='button';button.textContent=r.event+' • '+r.event_date+' • '+(r.status==='active'?'نشطة':'ملغاة');button.addEventListener('click',()=>void pRun(async()=>{el('pSerial').value=r.serial;pClear();const x=await pRead(s,r.serial);if(id('pSerial')===r.serial)pPaint(s,x)}));li.append(button);p.append(li)}pMessage(rows.length?'قُرئت الشهادات من الخادم.':'لا توجد شهادات اختبار لهذا الحساب.');}));
pOn('participationIssue',async()=>{
 const s=use('participation','owner'),participant='طالب الاختبار',event=value('pEvent').replace(/ +/g,' '),organizer=value('pOrganizer').replace(/ +/g,' '),event_date=value('pDate');
 if(!pText(event,140)||!pText(organizer,100)||!pDateOk(event_date)||event_date<'2000-01-01'||event_date>new Date().toISOString().slice(0,10))fail('أدخل عنواناً وجهة وهميين وتاريخاً صالحاً لا يتجاوز اليوم.');
 const args={participant,event,organizer,event_date},key=JSON.stringify(args);
 if(pPending&&pPending.key!==key)fail('إصدار سابق لم يتأكد. أعد القيم نفسها للتحقق دون تكرار الشهادة.');
 pPending??={key,cmd:{op:'issue',request_id:crypto.randomUUID(),...args},serial:null};
 if(!pPending.serial){const w=await pCall(s,pPending.cmd);if(!pValid(w)||w.event!==event||w.organizer!==organizer||w.event_date!==event_date)fail('لم يُرجع الخادم نتيجة إصدار مطابقة.');pPending.serial=w.serial;}
 const serial=pPending.serial;el('pSerial').value=serial;pClear();const r=await pRead(s,serial);
 if(r.event!==event||r.organizer!==organizer||r.event_date!==event_date)fail('الشهادة لا تطابق بيانات الإصدار.');
 pPending=null;el('participationIssue').reset();if(id('pSerial')===serial)pPaint(s,r);
 pMessage(r.status==='active'?'تأكد إصدار شهادة المشاركة من سجل الخادم.':'وجد الخادم أن الإصدار السابق ملغى؛ لا يتاح تنزيله.');
});
pOn('participationRevoke',async()=>{const s=use('participation','owner'),serial=pSerial();if(pShown?.serial!==serial||pShown.status!=='active'||!el('pConfirm').checked)fail('تحقّق من الشهادة وأكّد الإلغاء.');pClear();await pCall(s,{op:'revoke',serial});const r=await pRead(s,serial);if(r.status!=='revoked')fail('لم يؤكد السجل الإلغاء.');if(id('pSerial')===serial)pPaint(s,r);pMessage('تأكد إلغاء الشهادة من سجل الخادم.');});
el('pDownload').addEventListener('click',()=>void pRun(async()=>{const s=use('participation'),serial=pSerial();if(pShown?.serial!==serial||pShown.status!=='active')fail('تحقّق من شهادة نشطة أولاً.');pClear();const fresh=await pRead(s,serial);if(id('pSerial')!==serial)return;pPaint(s,fresh);if(fresh.status!=='active')fail('الشهادة ملغاة. لا يتاح تنزيلها.');const pdf=window.BIOMEDAPP_PARTICIPATION_PDF;if(typeof pdf?.download!=='function')fail('تنزيل PDF غير متاح في هذه النسخة.');await pdf.download(fresh);current(s);pMessage('جُهّز ملف شهادة الاختبار، وليس اعتماداً رسمياً.');}));
el('close').addEventListener('click',()=>void run(async()=>{
 const old=session;clear();try{if(old)await call({...old,generation},'logout');tell('أُغلقت جلسة الاختبار.')}
 catch{tell('مسحت الجلسة من هذه الصفحة؛ الخادم لم يؤكد تسجيل الخروج.')}
}));
window.addEventListener('pagehide',clear);
el('connect').disabled=false;
})();
