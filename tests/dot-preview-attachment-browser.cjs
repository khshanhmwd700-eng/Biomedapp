const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=process.env.BIOMEDAPP_PREVIEW_ROOT||path.join(__dirname,'../tools/mobile-preview');
const shell='https://biomed-storage-preview.invalid',api='https://rmbdcngpkpytlkegwnpr.supabase.co',bucket='biomedapp-dot-project-fixture-v1';
const dep='00000000-0000-4000-8000-000000000009',uid='00000000-0000-4000-8000-000000000001',key=dep+'/fixture.txt',bytes=Buffer.from('BIOMEDAPP synthetic attachment fixture v1\n');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-background-networking','--disable-dev-shm-usage']});try{
for(const [width,mode] of [[390,'success'],[820,'success'],[1200,'success'],[390,'gate'],[390,'ownership'],[390,'nonempty'],[390,'bad-delete'],[390,'wrong-bytes'],[390,'not-absent']]){
 const ctx=await b.newContext({viewport:{width,height:844},hasTouch:width<500,serviceWorkers:'block'});const calls=[],unexpected=[],errors=[];let exists=mode==='nonempty';
 await ctx.route('**/*',async r=>{const q=r.request(),u=new URL(q.url()),m=q.method(),p=u.pathname;
  if(u.origin===shell){const types={'/preview-attachment.html':'text/html','/preview-records.css':'text/css','/js/preview-attachment.js':'text/javascript'};if(!types[p])return r.fulfill({status:404,body:''});return r.fulfill({status:200,contentType:types[p]+'; charset=utf-8',body:await fs.readFile(path.join(root,p.slice(1)))});}
  if(u.origin!==api){unexpected.push(q.url());return r.abort();}
  const headers={'access-control-allow-origin':shell,'access-control-allow-methods':'GET,POST,DELETE,OPTIONS','access-control-allow-headers':'accept,authorization,apikey,content-type,x-upsert'};
  const json=(body,status=200)=>r.fulfill({json:body,status,headers});
  if(m==='OPTIONS')return r.fulfill({status:204,headers});
  assert.equal(q.headers().apikey,'sb_publishable_synthetic_key');
  if(p==='/auth/v1/token'){assert.equal(q.postDataJSON().email,'dot-student@university.invalid');return json({access_token:'synthetic-token'});}
  assert.equal(q.headers().authorization,'Bearer synthetic-token');
  if(p==='/auth/v1/user')return json({id:uid,email:'dot-student@university.invalid'});
  if(p==='/auth/v1/logout')return r.fulfill({status:204,headers});
  if(p.endsWith('/biomedapp_fixture_attachment_capability')){const d=q.postDataJSON().p_deposit;return json({version:'biomedapp-attachment-fixture-v1',bucket,ready:mode!=='gate',own_deposit:d===dep&&mode!=='ownership'});}
  calls.push(m+':'+p); const raw='/storage/v1/object/'+bucket,read='/storage/v1/object/authenticated/'+bucket+'/'+key;
  if(m==='GET'&&p===read){if(!exists)return json({code:'NoSuchKey'},404);return r.fulfill({status:200,headers,contentType:'application/octet-stream',body:mode==='wrong-bytes'?Buffer.alloc(bytes.length,97):bytes});}
  if(m==='POST'&&p===raw+'/'+key){assert.equal(q.headers()['x-upsert'],'false');assert.deepEqual(q.postDataBuffer(),bytes);exists=true;return json({Key:bucket+'/'+key});}
  if(m==='DELETE'&&p===raw){assert.deepEqual(q.postDataJSON(),{prefixes:[key]});if(mode!=='not-absent')exists=false;return json([{name:mode==='bad-delete'?'wrong.txt':key}]);}
  unexpected.push(m+' '+q.url());return r.abort();
 });
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(shell+'/preview-attachment.html');
 await page.locator('#key').fill('sb_publishable_synthetic_key');await page.locator('#password').fill('dummy browser only');await page.locator('#connect').click();
 if(mode==='gate'){await page.locator('#status').filter({hasText:'مقفل'}).waitFor();assert.equal(await page.locator('#test').isVisible(),false);assert.equal(calls.length,0);}else{
  const f=page.locator('#test');await f.waitFor();const field=f.locator('#deposit'),consent=f.getByRole('checkbox'),run=f.getByRole('button',{name:'اختبر الرفع والقراءة والحذف'});
  await field.fill(dep);await run.click();assert.equal(calls.length,0);assert.equal(await consent.isChecked(),false);
  await consent.check();await run.click();
  const expected={success:'نجح رفع الملف الوهمي',ownership:'مقفل',nonempty:'لم يُرفع أو يُحذف شيء', 'wrong-bytes':'لم تتطابق البايتات','bad-delete':'لم يؤكد حذف الملف المحدد','not-absent':'لم يؤكد خلو الخانة بعد الحذف'}[mode];
  await page.locator('#status').filter({hasText:expected}).waitFor();
  const methods=calls.map(x=>x.split(':')[0]);assert.deepEqual(methods,mode==='ownership'?[]:mode==='nonempty'?['GET']:mode==='bad-delete'?['GET','POST','GET','DELETE']:['GET','POST','GET','DELETE','GET']);
  if(mode==='success'||mode==='wrong-bytes')assert.equal(exists,false);
  assert.equal(await consent.isChecked(),false);
  await f.locator('#close').click();await page.locator('#signin').waitFor();assert.equal(await field.inputValue(),'');
 }
 assert.equal(await page.locator('#key').inputValue(),'');assert.equal(await page.locator('#password').inputValue(),'');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
 console.log('PASS '+width+'px '+mode);await ctx.close();
}
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
