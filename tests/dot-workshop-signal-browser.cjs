const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.join(__dirname,".."), origin="http://biomed-engineering-signal-wing.invalid";
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css"};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-background-networking","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 try{
 for(const width of [1200,390]){
  const mobile=width===390,ctx=await browser.newContext({viewport:{width,height:844},hasTouch:mobile,serviceWorkers:"block"});
  const blocked=[],errors=[];
  await ctx.route("**/*",route=>{
   const url=new URL(route.request().url()), file=path.resolve(root,"."+url.pathname);
   if(url.origin!==origin){blocked.push(url.href);return route.abort()}
   if(!file.startsWith(root+path.sep)||!mime[path.extname(file)]||!fs.existsSync(file))return route.abort();
   return route.fulfill({contentType:mime[path.extname(file)],path:file});
  });
  const page=await ctx.newPage();page.on("pageerror",e=>errors.push(e.message));
  const ready=()=>page.locator('#viewport[data-ready="true"] canvas').waitFor();
  await page.goto(origin+"/hospital3d.html#workshop"); await ready();
  await page.locator("#viewQuality").selectOption("lite");
  const pos=()=>page.locator("#viewport").evaluate(e=>[+e.dataset.x,+e.dataset.z,+e.dataset.yaw]);
  assert.deepEqual(await pos(),[0,1.2,0]);
  if(!mobile){await page.locator("#reset").click();assert.deepEqual(await pos(),[0,34.8,0]);}
  const client=await ctx.newCDPSession(page);
  const touch=(type,touchPoints)=>client.send("Input.dispatchTouchEvent",{type,touchPoints});
  function verifyMovement(axis,target,dir){return page.waitForFunction(({axis,target,dir})=>dir*(Number(document.querySelector("#viewport").dataset[axis])-target)>0,{axis,target,dir},{timeout:65000});}
  async function move(key,dx,dy,axis,target,dir,overrun=0){
   if(mobile){
    const j=page.locator("#joystick");await j.scrollIntoViewIfNeeded();const b=await j.boundingBox();
    const x=b.x+b.width/2,y=b.y+b.height/2;
    await touch("touchStart",[{x,y}]);await touch("touchMove",[{x:x+dx*b.width,y:y+dy*b.height}]);
   }else await page.keyboard.down(key);
   try {await verifyMovement(axis,target,dir);if(overrun)await page.waitForTimeout(overrun);}
   finally{if(mobile)await touch("touchEnd",[]);else await page.keyboard.up(key);}
  }
  await move("w",0,-.43,"z",-4.80,-1);
  await page.locator("#currentZone").getByText("الممر الهندسي",{exact:true}).waitFor();
  // The closed western wall blocks lateral input in the extension.
  await move("a",-.43,0,"x",-1.55,-1,600);
  assert.ok((await pos())[0]>-2,"engineering side wall must block the player");
  await move("d",.43,0,"x",4.75,1);
  await page.locator("#currentZone").getByText("ورشة الهندسة الطبية",{exact:true}).waitFor();
  const map=page.locator("#miniPlayer");
  assert.equal(await map.getAttribute("data-x"),await page.locator("#viewport").getAttribute("data-x"));
  assert.ok(Number(await map.getAttribute("data-z"))<-4.5);
  assert.equal(await page.locator("#miniEngineeringWing").count(),1);
  const first=+(await page.locator("#viewport").getAttribute("data-wing-worker-x"));
  await page.waitForFunction(x=>Math.abs(Number(document.querySelector("#viewport").dataset.wingWorkerX)-x)>.12,first);
  await page.getByRole("button",{name:"افتح جرد المعدات"}).click();
  await page.getByRole("heading",{name:/جرد المعدات التدريبية/}).waitFor();
  await page.getByRole("button",{name:/أسجّل الرمز الفريد/}).click();
  assert.equal(await page.locator("#feedback").getAttribute("data-result"),"correct");
  await page.getByRole("button",{name:/توجيه مهندس الورشة/}).click();
  const panel=page.locator("#workshopSignalPanel");
  await panel.waitFor();
  await panel.getByRole("button",{name:"فقد اصطناعي"}).click();
  assert.equal(await panel.getAttribute("data-scenario"),"loss");
  await page.waitForFunction(()=>document.querySelector("#viewport").dataset.workshopSignal==="loss");
  const loss=await panel.locator("path").getAttribute("d");
  assert.equal((loss.match(/M/g)||[]).length,2);
  await panel.getByRole("button",{name:"أثر الحركة",exact:true}).click();
  assert.equal(await panel.getAttribute("data-scenario"),"motion");
  assert.equal(((await panel.locator("path").getAttribute("d")).match(/M/g)||[]).length,1);
  await page.getByRole("button",{name:/الخط موجود ومتذبذب/}).click();
  assert.equal(await page.locator("#feedback").getAttribute("data-result"),"correct");
  await panel.getByRole("button",{name:"طاقة شاشة المحاكاة"}).click();
  await page.waitForFunction(()=>document.querySelector("#viewport").dataset.workshopSignal==="off");
  assert.ok(await panel.getByRole("button",{name:"أثر الحركة",exact:true}).isDisabled());
  await panel.getByRole("button",{name:"إعادة مثال الإشارة"}).click();
  await page.waitForFunction(()=>document.querySelector("#viewport").dataset.workshopSignal==="reference");
  const traces=await page.evaluate(async()=>{
   const THREE=await import("/vendor/three/three.module.min.js");
   const {createTrainingMonitor}=await import("/js/hospital-training-device.js");
   const model=createTrainingMonitor(THREE);
   const trace=model.group.getObjectByName("dimensionless-training-channel-1").geometry;
   model.update({time:0,scenario:"reference"});
   const normal=trace.drawRange.count, base=[...trace.attributes.position.array];
   model.update({time:0,scenario:"loss"});
   const missing=trace.drawRange.count;
   model.update({time:0,scenario:"motion"});
   const disturbed=trace.drawRange.count, deltas=base.filter((v,i)=>i%3===1&&Math.abs(v-trace.attributes.position.array[i])>.004).length;
   model.dispose();return {normal,missing,disturbed,deltas};
  });
  assert.equal(traces.normal,162);assert.equal(traces.missing,114);assert.equal(traces.disturbed,162);assert.ok(traces.deltas>12);
  await page.locator("#closeExercise").click();
  await move("d",.43,0,"x",6.96,1);
  await move("w",0,-.43,"z",-5.22,-1);
  await page.getByRole("button",{name:"تحدّث إلى مهندس الورشة"}).click();
  await panel.waitFor();
  await page.locator("#closeExercise").click();
  const c=page.locator("#viewport canvas");
  assert.ok(await c.evaluate(e=>!!(e.getContext("webgl2")||e.getContext("webgl"))));
  if(process.env.WING_CAPTURE_DIR){
    await page.keyboard.down("ArrowRight");
    try {await verifyMovement("yaw",mobile?-2.66:-1.70,-1);}
    finally {await page.keyboard.up("ArrowRight");}
    await c.screenshot({path:path.join(process.env.WING_CAPTURE_DIR,"workshop-"+width+".png")});
  }
  await page.goto(origin+"/hospital3d.html#icu");await page.reload();await ready();
  assert.deepEqual(await pos(),[-1.58,22.5,1.571]);
  assert.equal(await page.locator("#roomList li").count(),8);
  assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);
  console.log("PASS",width,"workshop signal shortcuts, engineer proximity, loss versus motion geometry, power/reset and unchanged ICU route");
  await ctx.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
