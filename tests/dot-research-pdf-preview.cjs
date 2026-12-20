const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(__dirname,'../tools/mobile-preview'));
const origin='https://pdf-quarantine-fixture.invalid',host='https://rmbdcngpkpytlkegwnpr.supabase.co';
const bucket='biomedapp-dot-research-quarantine-v1';
const uid=x=>'00000000-0000-4000-8000-'+String(x).padStart(12,'0');
const mail={owner:'dot-owner@example.invalid',student:'dot-student@university.invalid'};
const paths={'/preview-academic.html':'text/html','/preview-records.css':'text/css','/js/participation-pdf.js':'application/javascript','/js/preview-academic.js':'application/javascript'};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const width of [390,1200]){
  const ctx=await b.newContext({viewport:{width,height:850},hasTouch:width===390}),page=await ctx.newPage();page.setDefaultTimeout(6000);
  const errors=[],external=[],ops=[];let ready=false,row=null;
  page.on('pageerror',e=>errors.push(e.message));
  await ctx.route('**/*',async r=>{
   const q=r.request(),u=new URL(q.url());
   if(u.origin===origin)return paths[u.pathname]?r.fulfill({path:path.join(root,u.pathname),contentType:paths[u.pathname]+'; charset=utf-8'}):r.abort();
   if(u.origin!==host){external.push(u.href);return r.abort();}
   const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,authorization,content-type,x-upsert'};
   const reply=(json,status=200)=>r.fulfill({headers,json,status});
   if(q.method()==='OPTIONS')return r.fulfill({headers,status:204,body:''});
   const role=q.headers().authorization?.split(' ')[1];
   if(u.pathname.startsWith('/storage/')){
    assert.equal(role,'student');assert.equal(q.method(),'POST');assert.equal(u.pathname,'/storage/v1/object/'+bucket+'/'+row.upload_path);
    assert.equal(q.headers()['x-upsert'],'false');assert.equal(q.headers()['content-type'],'application/pdf');
    const bytes=q.postDataBuffer();assert.equal(bytes.length,611);assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
    assert.match(bytes.subarray(-6).toString(),/%%EOF/);ops.push(['storage','upload']);row.uploaded=true;return reply({key:bucket+'/'+row.upload_path});
   }
   const d=q.postDataJSON()||{};
   if(u.pathname==='/auth/v1/token')return reply({access_token:d.email===mail.owner?'owner':'student'});
   if(u.pathname==='/auth/v1/user')return reply({id:uid(role==='owner'?1:2),email:mail[role]});
   if(u.pathname==='/auth/v1/logout')return r.fulfill({status:204,headers,body:''});
   if(u.pathname.endsWith('/biomedapp_fixture_integration_capabilities'))return reply({fixture_version:'biomedapp-hosted-fixture-v1',project_deposits:true});
   if(u.pathname.endsWith('/biomedapp_fixture_project_review_read'))return reply(null);
   if(!u.pathname.endsWith('/biomedapp_fixture_research_quarantine')||!ready)return reply({code:'PGRST202'},404);
   const cmd=d.cmd;ops.push([role,cmd.op]);
   if(cmd.op==='ping')return reply({ready:true,stage:'quarantine_only',bucket,download_enabled:false,publication_enabled:false});
   if(cmd.op==='review'){assert.equal(role,'owner');return reply(row?.metadata_shared?[{kind:row.kind,title:row.title,review_ref:uid(88),version:1,shared_at:'2026-12-20T00:00:00Z',stage:'quarantine_only'}]:[])}
   assert.equal(role,'student');
   if(cmd.op==='reserve'){assert.equal(cmd.kind,'book');row={item_id:uid(21),version_id:uid(22),version:1,kind:cmd.kind,title:cmd.title,upload_path:uid(22)+'/original.pdf',uploaded:false,metadata_shared:false,stage:'quarantine_only'};}
   else {assert.equal(cmd.version_id,uid(22));if(cmd.op==='share')row.metadata_shared=true;if(cmd.op==='withdraw')row.metadata_shared=false;}
   return reply(row);
  });
  await page.goto(origin+'/preview-academic.html#research-quarantine');
  const get=i=>page.locator('#'+i),msg=s=>get('qResult').getByText(s,{exact:false}).waitFor(),click=i=>get(i).click(),submit=i=>get(i).locator('button').click();
  async function sign(r){await get('role').selectOption(r);await get('key').fill('sb_publishable_fixtureKey');await get('password').fill('fixture-password');await click('connect');await get('active').waitFor();}
  async function close(){await click('close');await get('signin').waitFor();}
  await sign('student');assert.equal(await get('qTools').isVisible(),false);await close();ready=true;
  await sign('student');await get('qKind').selectOption('book');await submit('qReserve');await msg('حُجزت النسخة');
  await click('qUpload');await msg('حفظ الخادم');assert.equal(await get('qTools').locator('input[type=file], a[download]').count(),0);
  await close();await sign('owner');await click('qReview');await msg('لا توجد عناوين');assert.equal(await get('qStudent').isVisible(),false);
  await close();await sign('student');await get('qVersion').fill(uid(22));await submit('qInspect');await msg('حفظ الخادم');await get('qConsent').check();await submit('qShare');await msg('العنوان مشارَك');
  await close();await sign('owner');await click('qReview');await msg('عناوين شاركها');assert.match(await get('qRows').innerText(),/مرجع تجريبي وهمي/);
  assert.equal(await get('qTools').locator('a[download], a[href*="storage"]').count(),0);
  await close();await sign('student');await get('qVersion').fill(uid(22));await submit('qInspect');await msg('العنوان مشارَك');await click('qWithdraw');await msg('العنوان غير مشارَك');
  assert.equal(ops.filter(([,op])=>op==='upload').length,1);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS '+width+' fixed PDF POST, server readback, author-only upload, consented metadata and withdrawal with simulated Storage');
  await ctx.close();
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
