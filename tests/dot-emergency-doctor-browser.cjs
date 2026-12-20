const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.join(__dirname,".."),origin="http://biomed-er-doctor.invalid";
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
  const view=page.locator("#viewport"),canvas=view.locator("canvas");
  await page.goto(origin+"/hospital3d.html");
  await page.locator('#viewport[data-ready="true"] canvas').waitFor();
  await page.locator("#viewQuality").selectOption("lite");
  const client=await ctx.newCDPSession(page);
  const touch=(type,touchPoints)=>client.send("Input.dispatchTouchEvent",{type,touchPoints});
  async function move(key,dx,dy,axis,target,dir){
   if(mobile){
    const j=page.locator("#joystick");await j.scrollIntoViewIfNeeded();const a=await j.boundingBox();
    const x=a.x+a.width/2,y=a.y+a.height/2;
    await touch("touchStart",[{x,y}]);await touch("touchMove",[{x:x+dx*a.width,y:y+dy*a.height}]);
   }else await page.keyboard.down(key);
   try {await page.waitForFunction(({axis,target,dir})=>dir*(Number(document.querySelector("#viewport").dataset[axis])-target)>0,{axis,target,dir},{timeout:30000});}
   finally {if(mobile)await touch("touchEnd",[]);else await page.keyboard.up(key);}
  }
  await move("w",0,-.43,"z",31.68,-1);
  await move("a",-.43,0,"x",-4.29,-1);
  await page.locator("#currentZone").getByText("الطوارئ",{exact:true}).waitFor();
  // Verify the existing emergency lesson at its original location.
  await page.locator("#interact").click();
  await page.getByRole("heading",{name:/الطوارئ.*شاشة موجات/}).waitFor();
  await page.getByRole("button",{name:/أقارن تزامن/}).click();
  assert.equal(await page.locator("#feedback").getAttribute("data-result"),"correct");
  await page.locator("#closeExercise").click();
  await move("s",0,.43,"z",34.04,1);
  await move("a",-.43,0,"x",-4.34,-1);
  const exposed=await view.getAttribute("data-emergency-doctor");
  await page.waitForFunction(p=>document.querySelector("#viewport").dataset.emergencyDoctor!==p,exposed);
  const talk=page.getByRole("button",{name:"تحدّث إلى طبيب الجولة"});
  await talk.waitFor();
  if(mobile)await talk.tap();else await talk.click();
  await page.getByRole("heading",{name:/حديث مع طبيب الجولة/}).waitFor();
  await page.getByRole("button",{name:/أكتب اسماً لمريض/}).click();
  assert.equal(await page.locator("#feedback").getAttribute("data-result"),"retry");
  await page.getByRole("button",{name:/أذكر اسم المثال الاصطناعي/}).click();
  assert.equal(await page.locator("#feedback").getAttribute("data-result"),"correct");
  assert.ok(await canvas.evaluate(c=>!!(c.getContext("webgl2")||c.getContext("webgl"))));
  // Pure geometry/placement checks in browser against actual procedural module.
  const patrol=await page.evaluate(async()=>{
   const THREE=await import("/vendor/three/three.module.min.js");
   const {createEmergencyDoctor}=await import("/js/hospital-emergency-doctor.js");
   const doctor=createEmergencyDoctor(THREE,new THREE.Scene()),seen=new Set();
   let colliding=false,minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
   for(let i=0;i<530;i++){
    doctor.update(.02,i*20,0,0);seen.add(doctor.x.toFixed(2)+","+doctor.z.toFixed(2));
    minX=Math.min(minX,doctor.x);maxX=Math.max(maxX,doctor.x);minZ=Math.min(minZ,doctor.z);maxZ=Math.max(maxZ,doctor.z);
    if(!doctor.blocks(doctor.x,doctor.z)||doctor.blocks(doctor.x+1.05,doctor.z))colliding=true;
   }
   return {size:seen.size,minX,maxX,minZ,maxZ,colliding};
  });
  assert.ok(patrol.size>200&&!patrol.colliding&&patrol.minX>-7&&patrol.maxX<-4.7&&patrol.minZ>33.4&&patrol.maxZ<34.9);
  assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
  console.log("PASS",width,"real WebGL Emergency route, existing exercise, animated doctor, bounded patrol and educational dialogue");
  await ctx.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
