const assert=require('node:assert/strict'), fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(process.env.BIOMEDAPP_PREVIEW_ROOT||path.join(__dirname,'../tools/mobile-preview'));
const shell='https://fixture-preview.invalid', api='https://rmbdcngpkpytlkegwnpr.supabase.co';
const act='00000000-0000-4000-8000-000000000001', dep='00000000-0000-4000-8000-000000000009', serial='00000000-0000-4000-8000-000000000010', now='2026-12-20T13:00:00Z';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-background-networking','--disable-dev-shm-usage']});
 try{
  for(const mode of ['blocked','student','owner']){
   const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('Unavailable in fixture')}}}));
   const e=[], calls=[], outside=[];let revisions=[],ack='unknown';
   await ctx.route('**/*',async route=>{
    const req=route.request(), url=new URL(req.url());
    if(url.origin===shell){
     const files={'/preview-records.html':'text/html','/preview-records.css':'text/css','/js/preview-records.js':'text/javascript'};
     const type=files[url.pathname];if(!type)return route.fulfill({status:404,body:''});
     return route.fulfill({status:200,contentType:type,body:await fs.readFile(path.join(root,url.pathname.slice(1)))});
    }
    if(url.origin!==api){outside.push(url.origin);return route.abort();}
    const name=url.pathname.split('/').at(-1);
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':shell,'access-control-allow-headers':'authorization, apikey, content-type','access-control-allow-methods':'GET,POST,OPTIONS'}});
    calls.push(name);
    const payload=req.postDataJSON()||{};
    const send=(obj,http=200)=>route.fulfill({status:http,json:obj,headers:{'access-control-allow-origin':shell}});
    if(name==='token'){assert.equal(req.headers().apikey,'sb_publishable_synthetic_key');return send({access_token:'mock-session-only'});}
    assert.match(req.headers().authorization??'',/^Bearer mock-session-only$/);
    if(name==='user')return send({id:act,email:mode==='owner'?'dot-owner@example.invalid':'dot-student@university.invalid'});
    if(name==='biomedapp_fixture_integration_capabilities')return mode==='blocked'?send({},404):send({fixture_version:'biomedapp-hosted-fixture-v1',project_deposits:true,manual_acknowledgements:true});
    if(name==='logout')return send({});
    const row=(n)=>({deposit_id:dep,registered_at:now,recorded_at:now,revision_no:n,label:payload.p_label,revision_note:payload.p_note});
    if(name==='biomedapp_fixture_project_register'){revisions=[row(1)];return send([{...revisions[0]}]);}
    if(name==='biomedapp_fixture_project_read')return send(revisions);
    if(name==='biomedapp_fixture_project_revise'){assert.equal(payload.p_expected,1);revisions.push(row(2));return send([row(2)]);}
    if(name==='biomedapp_issue_fixture_acknowledgement'){assert.deepEqual(payload,{p_reason:'اختبار وهمي'});ack='active';return send({serial,status:ack});}
    if(name==='biomedapp_verify_fixture_acknowledgement')return send({kind:'fixture_manual_acknowledgement',status:ack});
    if(name==='biomedapp_revoke_fixture_acknowledgement'){ack='revoked';return send({serial,status:ack});}
    throw Error('unexpected mock request '+name);
   });
   const p=await ctx.newPage();p.on('pageerror',x=>e.push(x.message));p.setDefaultTimeout(6000);await p.goto(shell+'/preview-records.html');
   await p.locator('#role').selectOption(mode==='owner'?'owner':'student');
   await p.locator('#key').fill('sb_publishable_synthetic_key');await p.locator('#password').fill('fictional browser-only');
   await p.locator('#connect').click();
   if(mode==='blocked'){
    await p.getByText('قاعدة الاختبار لم تؤكد',{exact:false}).waitFor();
    assert.equal(await p.locator('#active').isVisible(),false);
    assert.deepEqual(calls,['token','user','biomedapp_fixture_integration_capabilities','logout']);
   }else{
    await p.locator('#active').waitFor();
    if(mode==='student'){
     assert.equal(await p.locator('#issue').isVisible(),false);
     await p.locator('#depositTitle').fill('عنوان وهمي');await p.locator('#depositNote').fill('أول نسخة');
     await p.locator('#newDeposit button').click();await p.locator('#newDepositResult').getByText('حُفظ الإيداع الخاص',{exact:false}).waitFor();
     assert.equal(await p.locator('#depositID').inputValue(),dep);
     assert.equal(await p.locator('#depositIssuedValue').inputValue(),dep);
     assert.equal(await p.locator('#depositIssuedValue').getAttribute('readonly'),'');
     await p.locator('[data-copy-id="deposit"]').tap();
     assert.equal(await p.locator('#depositIssuedValue').evaluate(e=>e.selectionEnd-e.selectionStart),36);
     await p.locator('#serial').fill('٥٤٣٢١');
     await p.locator('#verify button').click();
     await p.locator('#verifyResult[data-error="true"]').waitFor();
     assert.equal(calls.filter(x=>x==='biomedapp_verify_fixture_acknowledgement').length,0);
     await p.locator('#revisionTitle').fill('ثاني نسخة');await p.locator('#revision button').click();await p.locator('#revisionResult').getByText('أضيف إصدار جديد',{exact:false}).waitFor();
     assert.equal(await p.locator('#history li').count(),2);
     assert.ok(calls.includes('biomedapp_fixture_project_read'));
    }else{
     await p.locator('#issueReason').fill('اختبار وهمي');await p.locator('#issue button').click();await p.locator('#issueResult').getByText('أكد الخادم إقرار',{exact:false}).waitFor();
     assert.equal(await p.locator('#serial').inputValue(),serial);
     assert.equal(await p.locator('#serialIssuedValue').inputValue(),serial);
     await p.locator('#revokeReason').fill('إلغاء اختباري');await p.locator('#confirmRevoke').check();await p.locator('#revoke button').click();await p.locator('#revokeResult').getByText('تأكد إلغاء الإقرار',{exact:false}).waitFor();
     assert.equal(calls.filter(x=>x==='biomedapp_verify_fixture_acknowledgement').length,2);
    }
    await p.locator('#closeSession').click();await p.getByText('أُغلقت جلسة الاختبار.').waitFor();
    assert.equal(await p.locator('#active').isVisible(),false);
   }
   assert.equal(await p.locator('#depositIssuedValue').inputValue(),'');assert.equal(await p.locator('#serialIssuedValue').inputValue(),'');assert.equal(await p.locator('#key').inputValue(),'');assert.equal(await p.locator('#password').inputValue(),'');
   assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   assert.deepEqual(e,[]);assert.deepEqual(outside,[]);
   await ctx.close();console.log('PASS '+mode+' (browser with synthetic responses; no hosted traffic)');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
