const { chromium }=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
const ROOT=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(__dirname,'../tools/mobile-preview'));
const fixture='https://academic-fixture.invalid', target='https://rmbdcngpkpytlkegwnpr.supabase.co';
const ids={student:'00000000-0000-4000-8000-000000000002',owner:'00000000-0000-4000-8000-000000000001',deposit:'00000000-0000-4000-8000-000000000011',review:'00000000-0000-4000-8000-000000000012',task:'00000000-0000-4000-8000-000000000013',receipt:'00000000-0000-4000-8000-000000000014'};
const timestamp='2026-12-20T18:00:00Z', nil='00000000-0000-0000-0000-000000000000', mockKey='sb_publishable_fixtureKey';
const email={student:'dot-student@university.invalid',owner:'dot-owner@example.invalid'};
const byPrefix=/^biomedapp_(?:fixture_|narrow_)/;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [390,1200]){
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
   const page=await context.newPage();page.setDefaultTimeout(4500);
   const bad=[],errors=[],writes=[];let installed=false,title='عنوان مثال وهمي',currentReview=null,receipt=null,eligible=false,room=null,task=null,answer=null,member=false;
   page.on('pageerror',e=>errors.push(e.message));
   await context.route('**/*',async route=>{
    const u=new URL(route.request().url()), req=route.request();
    if(u.origin===fixture){
     const types={'/preview-academic.html':'text/html; charset=utf-8','/js/preview-academic.js':'application/javascript;charset=utf-8','/js/participation-pdf.js':'application/javascript;charset=utf-8','/preview-records.css':'text/css'};
     if(types[u.pathname])return route.fulfill({path:path.join(ROOT,u.pathname),contentType:types[u.pathname]});
     return route.fulfill({status:404,body:'not fixture'});
    }
    if(u.origin!==target){bad.push(u.href);return route.abort();}
    const headers={'access-control-allow-origin':fixture,'access-control-allow-methods':'POST, GET, OPTIONS','access-control-allow-headers':'apikey, authorization, content-type'};
    const reply=(json,status=200)=>route.fulfill({json,status,headers});
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers,body:''});
    assert.equal(req.headers().apikey,mockKey);
    const d=req.postDataJSON()||{};
    if(u.pathname==='/auth/v1/token')return reply({access_token:d.email===email.owner?'owner':'student'});
    const role=req.headers().authorization?.split(' ')[1];
    assert.ok(['owner','student'].includes(role));
    if(u.pathname==='/auth/v1/logout')return route.fulfill({status:204,headers,body:''});
    if(u.pathname==='/auth/v1/user')return reply({id:ids[role],email:email[role]});
    const op=u.pathname.split('/').at(-1).replace(byPrefix,'');
    if(op==='integration_capabilities')return reply({fixture_version:'biomedapp-hosted-fixture-v1',project_deposits:true});
    if(op==='participation'||op==='research_quarantine'){assert.deepEqual(d,{cmd:{op:'ping'}});return reply({code:'PGRST202'},404);}
    if(!installed)return reply({code:'PGRST202'},404);
    if(op==='project_read'){assert.equal(role,'student');return reply([{deposit_id:ids.deposit,revision_no:1,label:title,revision_note:'PRIVATE FIXTURE NOTE'}]);}
    if(op==='project_review_read')return reply(d.p_review===nil?null:currentReview);
    if(op==='project_review_request'){
     assert.equal(role,'student');assert.deepEqual(d,{p_deposit:ids.deposit,p_revision:1});
     writes.push(op);currentReview={review_id:ids.review,revision_no:1,shared_label:title,revision_recorded_at:timestamp,shared_at:timestamp,status:'pending',feedback:null,decided_at:null};
     return reply(ids.review);
    }
    if(op==='project_review_decide'){
     assert.equal(role,'owner');writes.push(op);
     currentReview={...currentReview,status:d.p_decision,feedback:d.p_feedback,decided_at:timestamp};return reply(currentReview);
    }
    if(op==='classroom'){
     const c=d.cmd;
     if(c.op==='create'){assert.equal(role,'owner');assert.ok(c.request_id);writes.push('class_create');room={id:ids.deposit,title:c.text,invitation:ids.review};return reply({id:room.id,invitation:room.invitation});}
     if(c.op==='list')return reply(room&&(role==='owner'||member)?[{...room,invitation:role==='owner'?room.invitation:null}]:[]);
     if(c.op==='read'){
      if(!room||c.id!==room.id||(role!=='owner'&&!member))return reply(null);
      return reply({id:room.id,title:room.title,tasks:task?[{...task,answers:answer?[answer]:[]}]:[]});
     }
     if(c.op==='task'){assert.equal(role,'owner');assert.equal(c.id,room.id);assert.ok(c.request_id);writes.push('class_task');task={id:ids.task,label:c.text,due:c.due};return reply({id:task.id});}
     if(c.op==='join'){assert.equal(role,'student');if(c.id!==room.invitation)return reply(null);writes.push('class_join');member=true;return reply({id:room.id});}
     if(c.op==='submit'){assert.equal(role,'student');assert.equal(c.id,task.id);assert.ok(c.request_id);writes.push('class_submit');answer={id:ids.student,text:c.text,submitted_at:timestamp,grade:null,feedback:null};return reply({id:answer.id});}
     if(c.op==='grade'){assert.equal(role,'owner');assert.equal(c.id,answer.id);writes.push('class_grade');answer={...answer,grade:c.grade,feedback:c.text};return reply({id:answer.id});}
    }
    if(op==='training_verify')return reply(d.p_serial===nil?{status:'not_found'}:receipt??{status:'not_found'});
    if(op==='training_designate'){assert.equal(role,'owner');writes.push(op);eligible=d.p_min_grade===80&&d.p_active===true;return reply(true);}
    if(op==='training_receipt'){
     assert.equal(role,'student');assert.equal(d.p_task,ids.task);
     if(d.p_issue){assert.ok(eligible);writes.push(op);receipt={serial:ids.receipt,issued_at:timestamp,status:'active'};}
     return reply(receipt||{status:eligible?'eligible':'not_eligible'});
    }
    if(op==='training_revoke'){
     assert.equal(role,'owner');assert.equal(d.p_reason,'record_error');writes.push(op);
     receipt={...receipt,status:'revoked'};return reply({serial:ids.receipt,status:'revoked',revoked_at:timestamp});
    }
    bad.push(u.href);return reply({},404)
   });
   await page.goto(fixture+'/preview-academic.html');
   const fill=(i,v)=>page.locator('#'+i).fill(v),click=(i)=>page.locator('#'+i).click(),submit=(i)=>page.locator('#'+i+' button').click();
   const msg=(regex)=>page.locator('#status').getByText(regex).waitFor();
   const auth=async(role)=>{await page.selectOption('#role',role);await fill('key',mockKey);await fill('password','synthetic');await click('connect');};
   const close=async()=>{await click('close');await msg(/أُغلقت/);assert.equal(await page.inputValue('#key'),'');assert.equal(await page.inputValue('#password'),'');assert.equal(await page.inputValue('#serial'),'');};
   await auth('student');await msg(/لم يؤكد الخادم تفعيلها. لم نرسل أي كتابة للسجل/);
   assert.equal(await page.locator('#active').isVisible(),false);assert.equal(writes.length,0);
   installed=true;await auth('student');await msg(/جلسة وهمية مؤكدة/);
   await fill('deposit',ids.deposit);await submit('load');await msg(/اختر|اختَر/);
   assert.equal((await page.locator('main').innerText()).includes('PRIVATE FIXTURE NOTE'),false);
   await page.check('#shareConsent');await submit('send');await msg(/أكد الخادم طلب مراجعة/);
   assert.equal(await page.inputValue('#review'),ids.review);
   await fill('task',ids.task);await submit('receipt');await msg(/غير مؤهّل/);
   assert.match(await page.locator('#eligibilityResult').innerText(),/درجة آخر إجابة/);
   assert.equal(await page.locator('#issue').isVisible(),false);await close();
   await auth('owner');await msg(/جلسة وهمية مؤكدة/);
   await fill('review',ids.review);await submit('read');await msg(/قُرئت حالة/);
   await fill('feedback','طلب وهمي للمراجعة');await page.check('#decisionConsent');await submit('decision');await msg(/تأكد القرار/);
   const form=title=>page.locator('#classroomTools form').filter({hasText:title});
   const submitClass=async(title,fields)=>{const e=form(title);for(const [k,v] of Object.entries(fields))await e.locator('[name='+k+']').fill(v);await e.locator('button').click();await page.locator('#classroomResult').getByText(/تأكد الإجراء/).waitFor()};
   const readRoom=()=>page.getByRole('button',{name:'اقرأ الواجبات من الخادم'}).click();
   await submitClass('إنشاء قاعة وهمية',{text:'قاعة وهمية'});
   await readRoom();
   await submitClass('إضافة واجب وهمي',{text:'واجب وهمي',due:'2099-01-01T09:00'});
   await page.getByRole('button',{name:'استخدم رقم الواجب للإقرار'}).click();
   assert.equal(await page.inputValue('#ownerTask'),ids.task);
   await fill('grade','80');await page.check('#ruleConsent');await submit('designate');await msg(/أقر الخادم/);await close();
   await auth('student');await msg(/جلسة وهمية مؤكدة/);
   await submitClass('الانضمام بدعوة الاختبار',{invite:ids.review});
   await readRoom();
   await submitClass('تسليم إجابة وهمية',{text:'إجابة وهمية للتحقق'});
   await close();
   await auth('owner');await msg(/جلسة وهمية مؤكدة/);await readRoom();
   await submitClass('حفظ درجة الاختبار',{grade:'0',text:'صفر عند الفحص'});
   await page.locator('#classroomRows').getByText(/الدرجة: 0/).waitFor();
   await submitClass('حفظ درجة الاختبار',{grade:'80',text:'درجة اختبار ناجحة'});await close();
   await auth('student');await msg(/جلسة وهمية مؤكدة/);
   await fill('task',ids.task);await submit('receipt');await msg(/مؤهّل لطلب/);assert.match(await page.locator('#eligibilityResult').innerText(),/مؤهّل لطلب/);await page.check('#issueConsent');await submit('issue');await msg(/الإقرار نشط/);
   assert.equal(await page.inputValue('#serial'),ids.receipt);
   assert.equal(await page.locator('#revoke').isVisible(),false);await close();
   await auth('owner');await msg(/جلسة وهمية مؤكدة/);
   await fill('serial',ids.receipt);await submit('verify');await msg(/تحقّقت/);
   await page.check('#revokeConsent');await submit('revoke');await msg(/تأكد إلغاء/);
   assert.match(await page.locator('#receiptRecord').innerText(),/ملغى نهائياً/);await close();
   assert.deepEqual(writes,['project_review_request','project_review_decide','class_create','class_task','training_designate','class_join','class_submit','class_grade','class_grade','training_receipt','training_revoke']);
   assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
   assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
   console.log('PASS '+width+': locked without SQL, review metadata/readback, classroom create/join/task/submit/grade including zero, eligibility, issue, verify, revoke, logout; synthetic fixture HTTP only.');
   await context.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
