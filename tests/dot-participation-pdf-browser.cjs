const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(__dirname,'../tools/mobile-preview'));
const file=process.env.PARTICIPATION_MODULE||path.join(root,'js/participation-pdf.js');
const origin='https://participation-fixture.invalid';
const row={serial:'00000000-0000-4000-8000-000000000019',participant:'طالب الاختبار',event:'ورشة الأجهزة الطبية التجريبية',organizer:'فريق اختبار الموسوعة',event_date:'2026-12-20',issued_at:'2026-12-20T18:00:00Z',status:'active'};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [390,1200]){
   const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===390,acceptDownloads:true});
   const requests=[];
   await ctx.route('**/*',r=>{const url=r.request().url();requests.push(url);return url===origin+'/'?r.fulfill({contentType:'text/html;charset=utf-8',body:'<!doctype html><button id=save>تنزيل</button><script src="/participation-pdf.js"></script>'}):url===origin+'/participation-pdf.js'?r.fulfill({path:file,contentType:'application/javascript'}):r.abort()});
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin+'/');
   const ok=await page.evaluate(async row=>{
    const pdf=window.BIOMEDAPP_PARTICIPATION_PDF;
    for(const x of [{...row,status:'revoked'},{...row,event_date:'2026-02-30'},{...row,participant:'a\u202eb'}]){
     try{await pdf.make(x);return false}catch{}
    }
    if(!pdf)return false;
    document.querySelector('#save').addEventListener('click',()=>void pdf.download(row));
    return true;
   },row); assert.equal(ok,true);
   const event=page.waitForEvent('download');
   await page.locator('#save').click();
   const download=await event;assert.equal(download.suggestedFilename(),'BIOMEDAPP-Participation-TEST-'+row.serial+'.pdf');
   const b=fs.readFileSync(await download.path());
   assert.equal(b.subarray(0,8).toString(),'%PDF-1.4');assert.match(b.subarray(-260).toString(),/startxref\n\d+\n%%EOF/);
   assert.ok(b.length>50_000&&b.length<1_500_000);
   if(process.env.TEST_OUTPUT&&width===390)fs.writeFileSync(process.env.TEST_OUTPUT,b);
   assert.deepEqual(errors,[]);
   assert.deepEqual(requests,[origin+'/',origin+'/participation-pdf.js']);
   console.log('PASS '+width+': actual PDF download, revoked/invalid rows blocked, no external requests.');
   await ctx.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
