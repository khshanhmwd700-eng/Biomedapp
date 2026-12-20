const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
const server=spawn(process.execPath,[path.join(root,'tools/serve-unified-preview.cjs')],{env:{...process.env,BIOMED_PREVIEW_PORT:'0'}});
const url=new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('Loopback preview startup')),5000);
 let out='';
 server.stdout.on('data',d=>{out+=d;const match=out.match(/http:\/\/127\.0\.0\.1:\d+\//);
  if(match){clearTimeout(timer);resolve(match[0]);}});
 server.once('error',e=>{clearTimeout(timer);reject(e)});
 server.once('exit',code=>{clearTimeout(timer);reject(Error('Preview exited '+code));});
});
(async()=>{
 let browser;
 try{
  const base=await url, origin=new URL(base).origin;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--single-process','--disable-background-networking','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const failures=[],outside=[];
  await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==origin){outside.push(u.origin);return route.abort();}return route.continue();});
  const page=await ctx.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror',e=>failures.push(e.message));
  await page.goto(base+'index.html');
  await page.locator('#bioAtlas').waitFor();
  const welcome=page.locator('#bioWelcome');
  for(const name of ['التصفح كزائر','تخطي الجولة','قراءة كلمة النظام','الانتقال إلى الرئيسية']){
    const b=welcome.getByRole('button',{name,exact:true});if(await b.isVisible())await b.click();
  }
  const skip=page.locator('#guestTeamJoinOverlay').getByRole('button',{name:/تخطي/});
  if(await skip.isVisible())await skip.click();
  const menu=page.getByRole('button',{name:'القائمة',exact:true});
  await menu.click();
  await page.locator('#mainRoutes [data-route="1"]').click();
  await page.locator('#homeSection[data-atlas-page="1"]').waitFor();
  assert.equal(await page.getByRole('button',{name:'مكتب مهندس الطب الحياتي',exact:true}).isVisible(),true);
  await page.getByRole('button',{name:'دخول مبنى المستشفى ثلاثي الأبعاد',exact:true}).click();
  await page.waitForURL(base+'hospital3d.html');
  await page.locator('canvas').first().waitFor();
  await page.locator('header a[href$="#area=hospital3d"]').click();
  await page.locator('#homeSection[data-atlas-page="1"]').waitFor();
  console.log('PASS phone: hospital menu opens walkable 3D scene and return preserves Hospital section; old cards remain');
  await menu.click();
  await page.locator('#mainRoutes [data-route="2"]').click();
  await page.locator('#homeSection[data-atlas-page="2"]').waitFor();
  await page.getByRole('button',{name:'مختبر الإشارات: المتوسط والوسيط',exact:true}).click();
  await page.waitForURL(base+'signal-transients-lab.html');
  await page.getByRole('main').waitFor();
  assert.deepEqual(failures,[]);assert.deepEqual(outside,[]);
  console.log('PASS phone: standard lab navigation opens signal transients without external requests');
  await page.goto(base+'prosthetics-factory.html');
  await page.getByRole('link',{name:'تجربة حركة المفصل',exact:true}).click();
  await page.waitForURL(base+'prosthetics-joint-lab.html');
  await page.getByRole('main').waitFor();
  assert.deepEqual(failures,[]);assert.deepEqual(outside,[]);
  console.log('PASS phone: original factory links to the educational joint bench');

 }finally{await browser?.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
