const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.join(__dirname,".."),origin="http://biomed-radiology.invalid";
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css"};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-background-networking","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 try{
 for(const width of [1200,390]){
  const mobile=width===390,ctx=await browser.newContext({viewport:{width,height:844},hasTouch:mobile,serviceWorkers:"block"});
  const outside=[],errors=[];
  await ctx.route("**/*",route=>{
   const url=new URL(route.request().url()),file=path.resolve(root,"."+url.pathname);
   if(url.origin!==origin){outside.push(url.href);return route.abort();}
   if(!file.startsWith(root+path.sep)||!mime[path.extname(file)]||!fs.existsSync(file))return route.abort();
   return route.fulfill({contentType:mime[path.extname(file)],path:file});
  });
  const page=await ctx.newPage();page.on("pageerror",e=>errors.push(e.message));
  const ready=()=>page.locator('#viewport[data-ready="true"] canvas').waitFor();
  const pos=()=>page.locator("#viewport").evaluate(e=>[+e.dataset.x,+e.dataset.z,+e.dataset.yaw]);
  await page.goto(origin+"/hospital3d.html#imaging");await ready();
  assert.deepEqual(await pos(),[1.58,22.5,-1.571]);
  await page.locator("#viewQuality").selectOption("lite");
  const client=await ctx.newCDPSession(page);
  const touch=(type,touchPoints)=>client.send("Input.dispatchTouchEvent",{type,touchPoints});
  if(mobile){
   const j=page.locator("#joystick");await j.scrollIntoViewIfNeeded();const a=await j.boundingBox();
   const x=a.x+a.width/2,y=a.y+a.height/2;
   await touch("touchStart",[{x,y}]);await touch("touchMove",[{x,y:y-a.height*.43}]);
  }else await page.keyboard.down("w");
  try{await page.waitForFunction(()=>Number(document.querySelector("#viewport").dataset.x)>4.50);}
  finally{if(mobile)await touch("touchEnd",[]);else await page.keyboard.up("w");}
  await page.locator("#currentZone").getByText("التصوير الطبي",{exact:true}).waitFor();
  const canvas=page.locator("#viewport canvas");
  await canvas.scrollIntoViewIfNeeded();const a=await canvas.boundingBox();
  const x=a.x+a.width*.66,y=a.y+a.height*.45;
  if(mobile){await touch("touchStart",[{x,y}]);await touch("touchMove",[{x:x-162,y:y+27}]);await touch("touchEnd",[]);}
  else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-162,y+27,{steps:6});await page.mouse.up();}
  await page.waitForFunction(()=>Number(document.querySelector("#viewport").dataset.yaw)>-.93);
  assert.ok(await canvas.evaluate(c=>!!(c.getContext("webgl2")||c.getContext("webgl"))));
  if(process.env.RADIOLOGY_CAPTURE_DIR)await canvas.screenshot({path:path.join(process.env.RADIOLOGY_CAPTURE_DIR,"radiology-"+width+".png")});
  await page.locator("#interact").click();
  await page.locator("#radiologyDemoBox").waitFor();
  await page.getByRole("button",{name:"حرّك منصة المجسّم"}).click();
  await page.locator("#radiologyDemoBox output").getByText(/تحرّكت المنصة/).waitFor();
  await page.waitForFunction(()=>Number(document.querySelector("#viewport").dataset.imagingTable)<-.5);
  await page.getByRole("button",{name:/أقارن النسختين من المصدر نفسه/}).click();
  assert.equal(await page.locator("#feedback").getAttribute("data-result"),"correct");
  await page.locator("#closeExercise").click();
  await page.goto(origin+"/hospital3d.html#icu");await page.reload();await ready();
  assert.deepEqual(await pos(),[-1.58,22.5,1.571]);
  assert.equal(await page.locator("#roomList li").count(),8);
  assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
  console.log("PASS",width,"real WebGL radiology entry, geometric toy table moved, original room exercise stays functional, #icu intact");
  await ctx.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
