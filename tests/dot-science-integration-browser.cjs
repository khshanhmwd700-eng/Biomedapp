const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = path.resolve(process.env.BIOMEDAPP_ROOT || path.join(__dirname,".."));
const origin = "http://biomed-science-integration.invalid";
const mime={".html":"text/html",".js":"application/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".svg":"image/svg+xml"};
const fixture = {
 schema:"biomedapp-science-preview-v1",baselineIds:["same-old"],
 catalog:{
  items:{devices:[
    {id:"same-old",title:"Fictional pulse monitor",description:"Measured output < 5",source:"Fictional Handbook",quizQ:"State the trend",quizA:"Compare with the fictional reference"},
    {id:"second",title:"Fictional analyser",description:"Controls"},
    {id:"second",title:"Duplicate record must be excluded"}
  ]},
  dictionary:[{id:"term",ar:"المقاومة",en:"Resistance",def:"An educational definition"}],
  library:[{id:"src",title:"Fictional textbook",cat:"Reference",desc:"A draft reference",url:"https://example.invalid/book"}],
  projects:[{id:"proj",title:"Fictional calibration write-up",problem:"Synthetic records only",labId:"lab1",deliverable:"Comparison table"}]
 },
 training:{
  hospital:[
   {name:"Fictional ward A",scenarios:[{deviceId:"same-old",incident:"A fictional reading is static",operation:"Synthetic trace",exercise:"Compare channels",debrief:"Check the fictional comparison only"}]},
   {name:"Fictional ward B",scenarios:[{deviceId:"same-old",incident:"A fictional reading is static",operation:"Synthetic trace",exercise:"Compare channels",debrief:"Check the fictional comparison only"},{deviceId:"not-found",incident:"Skip unresolved"}]}
  ],
  labs:[{id:"lab1",title:"Ratio example",method:"Synthetic arithmetic",formula:"Vout/Vin",inputs:[12,3],unit:"V/V"}],
  quiz:[{id:"q1",q:"What changes in the fictional diagram?",a:"Only the fictional input"}],
  tracks:[{title:"Fictional learning track",labs:["lab1"],assessment:"Compare two artificial results"}],
  workshops:[["Fictional workshop","Compare synthetic measurements","Write the draft conclusion"]],
 },
 review:[{section:"1",kind:"جهاز",state:"pending",title:"Fictional draft comparison",body:"No replacement",meta:{base:0,deviceId:"same-old"}}]
};

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--single-process","--disable-background-networking","--disable-dev-shm-usage"]});
 const context=await browser.newContext({serviceWorkers:"block"});
 const page=await context.newPage();
 page.setDefaultTimeout(5000);
 const errors=[];const scienceUnexpected=[];const unsupported=[];
 page.on("pageerror",e=>errors.push(e.message));
 // Use an intercepted fake origin, with no server and no fallback to actual network.
 await context.route("**/*",async route=>{
  const req=route.request(),url=new URL(req.url());
  let requester="";
  try { requester=req.frame().url(); } catch {}
  if(requester.startsWith(origin+"/science-preview.html") && (url.origin!==origin || !["/science-preview.html","/js/science-preview.js","/index.html"].includes(url.pathname) || req.method()!=="GET"))
   scienceUnexpected.push(url.href);
  if(url.origin!==origin || req.method()!=="GET"){unsupported.push([req.method(),url.href]);return route.abort();}
  const p=path.resolve(root,url.pathname==="/"?"index.html":"."+url.pathname);
  if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return route.fulfill({status:404,body:"Only local fixtures are served"});
  return route.fulfill({status:200,path:p,contentType:(mime[path.extname(p)]||"application/octet-stream")});
 });
 await context.addInitScript(()=>{
  if(location.pathname!=="/science-preview.html")return;
  window.fixtureStorageWrites=[];
  for(const key of ["setItem","removeItem","clear"]){
    const original=Storage.prototype[key];
    Storage.prototype[key]=function(...args){window.fixtureStorageWrites.push(key);return original.apply(this,args);};
  }
 });
 async function enterLibrary() {
  const overlay=page.locator("#bioWelcome");
  if(await overlay.isVisible()){
   for(const label of ["التصفح كزائر","تخطي الجولة","قراءة كلمة النظام","الانتقال إلى الرئيسية"]){
    const b=overlay.getByRole("button",{name:label,exact:true});
    if(await b.isVisible())await b.click();
   }
  }
  const skip=page.locator("#guestTeamJoinOverlay").getByRole("button",{name:/تخطي/});
  if(await skip.isVisible())await skip.click();
  await page.getByRole("button",{name:"القائمة",exact:true}).click();
  await page.locator('#mainRoutes [data-route="3"]').click();
  await page.locator('#homeSection[data-atlas-page="3"]').waitFor();
 }
 const storage=()=>page.evaluate(()=>[localStorage,sessionStorage].map(s=>Object.keys(s).sort().map(k=>[k,s.getItem(k)])));
 const verifyText=async text=>assert.match(await page.locator("#packRows").innerText(),new RegExp(text));
 async function section(name,count,expected){
  await page.locator("#packSection").selectOption(name);
  assert.equal(await page.locator("#packRows article").count(),count,name);
  await verifyText(expected);
 }
 try{
  for(const width of [390,820,1200]){
   await page.setViewportSize({width,height:850});
   errors.length=0;scienceUnexpected.length=0;
   await page.goto(origin+"/index.html",{waitUntil:"domcontentloaded"});
   await enterLibrary();
   const atlas=page.locator("#bioAtlas");
   assert.equal(await atlas.locator('[data-legacy="LibrarySection"]').isVisible(),true);
   assert.equal(await atlas.locator('[data-legacy="DictionarySection"]').isVisible(),true);
   await atlas.locator('[data-legacy="LibrarySection"]').click();
   await page.locator("#libraryListBox").waitFor({state:"visible"});
   assert.match(await page.locator("#libraryListBox").innerText(),/Medical Instrumentation/);
   await enterLibrary();
   await page.evaluate(()=>{localStorage.setItem("fixture-legacy-sentinel","do not alter");sessionStorage.setItem("fixture-session-sentinel","do not alter");});
   const before=await storage();
   await atlas.getByRole("button",{name:"معاينة الحزمة العلمية المحلية",exact:true}).click();
   await page.waitForURL(origin+"/science-preview.html#section=library");
   await page.locator("#packFile").waitFor({state:"visible"});
   console.log("PASS",width,"live Atlas Library opens preview; legacy library remains available");
   assert.equal(await page.locator("#packControls").isVisible(),false);
   const input=page.locator("#packFile");
   const upload=body=>input.setInputFiles({name:"fixture.json",mimeType:"application/json",buffer:Buffer.from(body)});
   await upload(JSON.stringify(fixture));
   await page.locator("#packRows article").first().waitFor();
   assert.match(await page.locator("#packStatus").innerText(),/تكرارات مستبعدة: 2.*روابط غير محلولة: 1.*السابقة.*1/);
   assert.equal(await page.locator("#packSection").inputValue(),"library");
   await section("catalog",2,"Measured output < 5");
   const pendingDownload=page.waitForEvent("download");
   await page.getByRole("button",{name:"حفظ قائمة مراجعة خاصة"}).click();
   const file=await pendingDownload;
   const exported=JSON.parse(fs.readFileSync(await file.path(),"utf8"));
   assert.equal(exported.state,"pending_review");
   assert.equal(exported.automaticPublish,false);
   assert.equal(exported.catalog[0].proposed,"compare_existing");
   assert.equal(exported.atlas[0].deviceId,"same-old");
   assert.equal(await page.locator("#packRows figure").count(),0);
   await page.locator("#packSearch").fill("Fictional analyser");
   assert.equal(await page.locator("#packRows article").count(),1);
   await page.locator("#packSearch").fill("Not a match anywhere");
   assert.equal(await page.locator("#packRows article").count(),0);
   await page.locator("#packSearch").fill("");
   await section("dictionary",1,"المقاومة");
   await section("library",1,"Fictional textbook");
   await page.locator("#packRows summary").click();
   await verifyText("example.invalid/book");
   assert.equal(await page.locator("#packRows a").count(),0);
   await section("projects",1,"Ratio example");
   await section("hospital",1,"Fictional ward A");
   await verifyText("Fictional ward B");
   await verifyText("Fictional pulse monitor");
   await section("labs",1,"Vout/Vin");
   await page.getByRole("button",{name:"احسب المثال الاصطناعي"}).click();
   await verifyText("4 V/V");
   await section("quiz",1,"fictional diagram");
   const reveal=page.getByRole("button",{name:"عرض نص الإجابة بعد المحاولة"});
   assert.equal(await reveal.isDisabled(),true);
   assert.equal(await page.getByText("Only the fictional input",{exact:true}).isVisible(),false);
   await page.getByRole("textbox",{name:"محاولتك"}).fill("Synthetic answer");
   await reveal.click();
   assert.equal(await page.getByText("Only the fictional input",{exact:true}).isVisible(),true);
   await section("tracks",1,"Ratio example");
   await section("workshops",1,"Fictional workshop");
   await section("review",1,"Fictional pulse monitor");
   console.log("PASS",width,"all ten tabs, combined dedup/link counts, text/reference/filter, calculator, quiz gate");
   await upload("{invalid json");
   await page.waitForFunction(()=>document.querySelector("#packStatus").textContent.includes("تعذّر"));
   assert.equal(await page.locator("#packRows article").count(),0);
   assert.deepEqual(await storage(),before);
   assert.deepEqual(await page.evaluate(()=>window.fixtureStorageWrites),[]);
   assert.deepEqual(scienceUnexpected,[]);
   assert.deepEqual(errors,[]);
   await page.getByRole("link",{name:"العودة إلى موسوعة الطب الحياتي"}).click();
   await page.waitForURL(origin+"/index.html");
   await enterLibrary();
   assert.equal(await atlas.locator('[data-legacy="LibrarySection"]').isVisible(),true);
   assert.equal(await atlas.locator('[data-legacy="DictionarySection"]').isVisible(),true);
   assert.equal(await page.evaluate(()=>localStorage.getItem("fixture-legacy-sentinel")),"do not alter");
   console.log("PASS",width,"invalid file clears; no preview network/storage effects; return preserves Atlas Library");
   if(width===390){
    for(const [route,hash] of [[1,"hospital"],[2,"labs"],[5,"quiz"],[7,"projects"],[12,"catalog"],[13,"catalog&area=prosthetics"]]){
     await page.getByRole("button",{name:"القائمة",exact:true}).click();
     await page.locator('#mainRoutes [data-route="'+route+'"]').click();
     await atlas.getByRole("button",{name:"معاينة الحزمة العلمية المحلية",exact:true}).click();
     await page.waitForURL(origin+"/science-preview.html#section="+hash);
     await page.getByRole("link",{name:"العودة إلى موسوعة الطب الحياتي"}).click();
     await page.waitForURL(origin+"/index.html"); await enterLibrary();
    }
    await page.getByRole("button",{name:"القائمة",exact:true}).click();
    await page.locator('#mainRoutes [data-route="5"]').click();
    await atlas.getByRole("button",{name:"أكاديمية الطب الحياتي",exact:true}).click();
    await atlas.getByRole("button",{name:"معاينة الحزمة العلمية المحلية",exact:true}).click();
    await page.waitForURL(origin+"/science-preview.html#section=tracks");
    console.log("PASS targeted Atlas links in all eight eligible routes (including Library)");
   }
  }
  console.log("TOTAL",10,"groups passed; blocked outside requests",unsupported.length);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
