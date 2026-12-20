const assert=require("node:assert/strict");
const path=require("node:path");
const {spawn}=require("node:child_process");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
(async()=>{
 const child=spawn(process.execPath,[path.join(__dirname,"../tools/serve-unified-preview.cjs")],{
   env:{...process.env,BIOMED_PREVIEW_PORT:"0"}
 });
 let b;
 try{
  const addr=await new Promise((resolve,reject)=>{
   let text="";
   const timer=setTimeout(()=>reject(Error("Could not start preview")),6000);
   child.once("error",reject);
   child.stdout.on("data",c=>{text+=c;const m=text.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m){clearTimeout(timer);resolve(m[0]);}});
  });
  const origin=new URL(addr).origin;
  b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-background-networking","--proxy-server=http://127.0.0.1:9","--proxy-bypass-list=localhost;127.0.0.1"]});
  for(const width of [390,820,1200]){
   const cx=await b.newContext({viewport:{width,height:880},serviceWorkers:"block"});
   let external=0;
   await cx.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():(external++,r.abort()));
   const page=await cx.newPage(), errors=[];
   page.on("pageerror",e=>errors.push(e.message));
   await page.goto(addr);
   await page.locator("#offlineUnifiedNotice").waitFor();
   const btn=name=>page.getByRole("button",{name,exact:true});
   await btn("التصفح كزائر").click();
   const tour=page.locator("#bioWelcome");
   const before=(await tour.innerText());
   await btn("التالي").click();
   assert.notEqual(await tour.innerText(),before);
   await btn("تخطي الجولة").click();
   await btn("قراءة كلمة النظام").click();
   await btn("الانتقال إلى الرئيسية").click();
   await btn("الحساب والملف الشخصي").click();
   assert.equal(await page.locator("#accountModal.open").isVisible(),true);
   await page.locator("#accountModal").getByRole("button",{name:"✕",exact:true}).click();
   const menu=btn("القائمة");await menu.click();
   await page.locator('#mainRoutes [data-route="3"]').click();
   await page.locator('#homeSection[data-atlas-page="3"]').waitFor({state:"visible"});
   await btn("مصادر الأجهزة والتجارب").click();
   const sourcePanel=page.locator("#bioAtlas article .lesson");
   assert.match(await sourcePanel.innerText(),/WHO|OpenStax/);
   assert.equal(await sourcePanel.locator("a[href^='http']").count(),0);
   await menu.click();await page.locator('#mainRoutes [data-route="0"]').click();
   await btn("الإعدادات").click();
   const initial=await page.locator("html").getAttribute("data-theme");
   await btn(initial==="dark"?"الوضع النهاري":"الوضع الليلي").click();
   const changed=await page.locator("html").getAttribute("data-theme");
   assert.notEqual(changed,initial);
   await page.reload();
   assert.equal(await page.locator("html").getAttribute("data-theme"),changed);
   assert.deepEqual(errors,[]);
   console.log("PASS",width,"loopback launch, tour next/skip, guest account, library citations, and theme persistence; denied external",external);
   await cx.close();
  }
 } finally {if(b)await b.close();child.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
