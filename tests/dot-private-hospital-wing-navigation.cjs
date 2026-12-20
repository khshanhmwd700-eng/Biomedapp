const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(__dirname,"..")),origin="http://biomed-wing-fixture.invalid";
const enabled=process.env.EXPECT_WING==="1";
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".svg":"image/svg+xml",".glb":"model/gltf-binary",".txt":"text/plain"};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-background-networking","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 try {
 for(const width of [390,1200]){
  const context=await browser.newContext({viewport:{width,height:850},hasTouch:width===390,serviceWorkers:"block"});
  const errors=[],outside=[];
  await context.route("**/*",req=>{
   const u=new URL(req.request().url());
   if(u.origin!==origin){outside.push(u.href);return req.abort();}
   const f=path.resolve(root,u.pathname==="/"? "index.html":"."+u.pathname);
   if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return req.fulfill({status:404,body:"fixture file not found"});
   return req.fulfill({path:f,contentType:mime[path.extname(f)]||"application/octet-stream"});
  });
  const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));
  await page.goto(origin+"/index.html",{waitUntil:"domcontentloaded"});
  if(await page.locator("#bioWelcome").isVisible()){
   for(const name of ["التصفح كزائر","تخطي الجولة","قراءة كلمة النظام","الانتقال إلى الرئيسية"]){
    const b=page.getByRole("button",{name,exact:true});if(await b.isVisible())await b.click();
   }
  }
  const skip=page.locator("#guestTeamJoinOverlay").getByRole("button",{name:/تخطي/});if(await skip.isVisible())await skip.click();
  await page.getByRole("button",{name:"القائمة",exact:true}).click();
  await page.locator('#mainRoutes [data-route="1"]').click();await page.locator('#homeSection[data-atlas-page="1"]').waitFor();
  assert.equal(await page.getByRole("button",{name:"دخول مبنى المستشفى ثلاثي الأبعاد",exact:true}).count(),1);
  const wing=page.getByRole("button",{name:"المستشفى المطوّر • طابقان",exact:true});
  assert.equal(await wing.count(),enabled?1:0);
  const workshop=page.getByRole("button",{name:"ورشة المهندس الطبي في المستشفى المطوّر",exact:true});
  assert.equal(await workshop.count(),enabled?1:0);
  assert.equal(await page.getByRole("button",{name:"تمرين استلام الأجهزة ومطابقة السجل",exact:true}).count(),1);
  if(enabled){
   await wing.click();
   await page.waitForURL(origin+"/virtual-hospital/index.html");
   await page.waitForFunction(()=>/25|٢٥/.test(document.querySelector('#status')?.textContent||''),undefined,{timeout:40000});
   await page.getByRole('link',{name:/موسوعة|الجولة السابقة/}).first().click();
   await page.waitForURL(u=>u.pathname==='/index.html'||u.pathname==='/hospital3d.html');
   if(new URL(page.url()).pathname==='/hospital3d.html')await page.goto(origin+'/index.html#area=hospital3d');
   await page.locator('#homeSection[data-atlas-page="1"]').waitFor();
   await workshop.click();
   await page.waitForURL(origin+"/virtual-hospital/index.html?room=engineering");
   await page.locator('#roomBadge').getByText('ورشة الهندسة الطبية',{exact:true}).waitFor({timeout:40000});
   await page.getByRole('link',{name:'تمرين استلام الأجهزة ومطابقة السجل',exact:true}).click();
   await page.waitForURL(origin+"/workshop-equipment-intake.html");
   await page.getByRole('heading',{name:'تمرين استلام الأجهزة ومطابقة السجل',exact:true}).waitFor();
   await page.locator('a[href*="room=engineering"]').click();
   await page.locator('#roomBadge').getByText('ورشة الهندسة الطبية',{exact:true}).waitFor({timeout:40000});
  }
  assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  console.log("PASS",width,"owner-only wing visibility and old route",enabled?"with full room asset loading":"without wing");
  await context.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
