const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=spawn(process.execPath,[path.join(__dirname,'../tools/serve-unified-preview.cjs')],{env:{...process.env,BIOMED_PREVIEW_PORT:'0'}});
const url=new Promise((resolve,reject)=>{let buffer='';const timer=setTimeout(()=>reject(Error('Preview did not start')),5000);server.stdout.on('data',d=>{buffer+=d;const m=buffer.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m){clearTimeout(timer);resolve(m[0]);}});server.once('error',reject)});
(async()=>{
 let browser;
 try{
  const base=await url,baseOrigin=new URL(base).origin;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-background-networking','--disable-dev-shm-usage']});
  for(const w of [320,390,820,1200]){
   const ctx=await browser.newContext({viewport:{width:w,height:850},colorScheme:'dark',hasTouch:w<500,serviceWorkers:'block'});
   const outside=[],errors=[];
   await ctx.route('**/*',route=>{const origin=new URL(route.request().url()).origin;if(origin!==baseOrigin){outside.push(origin);return route.abort()}return route.continue()});
   const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);await p.goto(base);
   const splash=p.locator('#bioWelcome'),logo='img[src$="/icon-192.png"]';
   const inFrame=(loc)=>loc.evaluateAll(els=>els.filter(el=>{const r=el.getBoundingClientRect();return el.checkVisibility()&&r.width>0&&r.height>0&&r.left<innerWidth&&r.right>0&&r.top<innerHeight&&r.bottom>0}).length);
   await splash.getByRole('button',{name:'التصفح كزائر'}).waitFor();
   assert.equal(await splash.locator(logo).count(),1);
   assert.ok((await splash.locator(logo).boundingBox()).width>=100);
   assert.equal(await p.locator('html').getAttribute('data-theme'),'light');
   await splash.getByRole('button',{name:'التصفح كزائر',exact:true}).click();
   await splash.getByRole('button',{name:'تخطي الجولة',exact:true}).waitFor();
   assert.equal(await splash.locator(logo).count(),0,'tour not branded');
   await splash.getByRole('button',{name:'تخطي الجولة',exact:true}).click();
   await splash.getByRole('button',{name:'قراءة كلمة النظام',exact:true}).click();
   await splash.getByRole('button',{name:'الانتقال إلى الرئيسية',exact:true}).click();
   const menu=p.getByRole('button',{name:'القائمة',exact:true}),account=p.getByRole('button',{name:'الحساب والملف الشخصي',exact:true});
   assert.equal(await inFrame(p.locator(logo)),0,'no repeated marks after onboarding');
   assert.equal(await p.locator('.top-header img,#bioAtlas img').count(),0);
   if(w<=390){
    const [m,a]=await Promise.all([menu.boundingBox(),account.boundingBox()]);
    assert.ok(Math.abs((m.y+m.height/2)-(a.y+a.height/2))<12,'mobile controls stay on one line');
   }
   await menu.click();
   const drawer=p.locator('#drawerBackdrop'),drawerLogo=drawer.locator('.drawer-brand img');
   await drawerLogo.waitFor();
   assert.equal(await inFrame(p.locator(logo)),1);
   await drawer.locator('details summary').click();
   await drawer.locator('[onclick="toggleThemeMode()"]').click();
   assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
   await p.reload();
   await p.locator('#bioAtlas').waitFor();
   assert.equal(await p.locator('html').getAttribute('data-theme'),'dark','preference survives reload');
   await menu.click();
   await drawer.locator('#mainRoutes [data-route="1"]').click();
   await p.locator('#homeSection[data-atlas-page="1"]').waitFor();
   assert.equal(await inFrame(p.locator(logo)),0);
   assert.equal(await p.locator('body').evaluate(b=>b.scrollWidth<=innerWidth+1),true,'no viewport overflow');
   assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
   await ctx.close();
   console.log('PASS '+w+' px: splash/drawer single marks, compact navigation, day default and persistent night, Hospital route');
  }
 }finally{await browser?.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
