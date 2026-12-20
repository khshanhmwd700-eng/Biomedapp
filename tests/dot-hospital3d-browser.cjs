const fs=require("node:fs");const path=require("node:path");
const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(__dirname,".."));
const origin="http://biomed-hospital-3d-fixture.invalid";
const assets=new Set(["hospital3d.html","js/hospital3d.js","js/hospital-emergency-doctor.js","js/hospital-workshop-signal.js","js/hospital-radiology-bay.js","js/hospital-engineering-wing.js","js/hospital-ward-bed.js","js/hospital-icu-room.js","js/hospital-training-mannequin.js","js/hospital3d-workshop.js","js/hospital3d-reception.js","js/hospital3d-controls.js","js/hospital-monitor-station.js","js/hospital-training-device.js","css/hospital3d.css","vendor/three/three.module.min.js","js/hospital-kit-stations.js","vendor/three/loaders/GLTFLoader.js","vendor/three/utils/BufferGeometryUtils.js","assets/hospital-kit/operating-lamp.glb","assets/hospital-kit/microscope.glb","assets/hospital-kit/dialysis-machine.glb"]);
const mime={".glb":"model/gltf-binary",".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8"};
(async()=>{
 const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined,
  args:["--no-sandbox","--disable-background-networking","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]
 });
 const outside=[],errors=[];
 try{
  async function setup(viewport,hasTouch=false){
   const ctx=await browser.newContext({viewport,hasTouch,serviceWorkers:"block"});
   await ctx.route("**/*",async route=>{
    const url=new URL(route.request().url()), name=url.pathname.slice(1);
    if(url.origin!==origin){outside.push(url.href);return route.abort();}
    if(!assets.has(name))return route.abort();
    return route.fulfill({status:200,contentType:mime[path.extname(name)],body:fs.readFileSync(path.join(root,name))});
   });
   const page=await ctx.newPage();page.setDefaultTimeout(8000);page.on("pageerror",e=>errors.push(e.message));
   await page.goto(origin+"/hospital3d.html");
   await page.locator('#viewport[data-ready="true"] canvas').waitFor();
   return {page,ctx};
  }
  const {page,ctx}=await setup({width:1200,height:900});
  const view=page.locator("#viewport");
  const position=() => view.evaluate(x=>[+x.dataset.x,+x.dataset.z,+x.dataset.yaw]);
  const initialMap=await page.locator("#miniPlayer").getAttribute("transform");
  assert.equal(await page.locator("#roomList li").count(),8);
  const labels=(await page.locator("#roomList li").allTextContents()).map(x=>x.split(" — ")[0]);
  assert.deepEqual(labels,["الطوارئ","العمليات","العناية المركزة","التصوير الطبي","المختبرات الطبية","غسيل الكلى","حديثو الولادة","التأهيل"]);
  assert.equal(await page.locator('header a').getAttribute("href"),"./index.html#area=hospital3d");
  assert.match(await page.locator(".notice").innerText(),/خيالية/);
  assert.ok(await page.locator("canvas").evaluate(c=>!!(c.getContext("webgl2")||c.getContext("webgl"))));
  // Walk into reception reach; verify the fictional conversation and animated mesh joint.
  await page.keyboard.down("a");
  await page.waitForFunction(()=>Number(document.querySelector("#viewport").dataset.x)<-.85);
  await page.keyboard.up("a");
  await page.getByRole("button",{name:"تحدّث إلى الاستقبال"}).waitFor();
  const armBefore=Number(await view.getAttribute("data-staff-arm"));
  assert.ok(armBefore<.3);
  await page.keyboard.press("e");
  await page.locator("#exercise[open]").waitFor();
  await page.getByRole("heading",{name:/مسؤول الاستقبال الافتراضي/}).waitFor();
  await page.waitForFunction(()=>Number(document.querySelector("#viewport").dataset.staffArm)>1.25);
  await page.getByRole("button",{name:/أراجع الخريطة/}).click();
  assert.equal(await page.locator("#feedback").getAttribute("data-result"),"correct");
  await page.locator("#closeExercise").click();
  await page.locator("#reset").click();
  console.log("PASS reception conversation and procedural staff greeting in live WebGL scene");
  await page.keyboard.down("a");
  await page.waitForFunction(()=>Number(document.querySelector("#viewport").dataset.x)<-1.4);
  await page.waitForTimeout(720);
  await page.keyboard.up("a");
  const [hitWallX]=await position();
  assert.notEqual(await page.locator("#miniPlayer").getAttribute("transform"),initialMap);
  assert.equal(await page.locator("#miniPlayer").getAttribute("data-x"),await view.getAttribute("data-x"));
  assert.ok(hitWallX>-2&&hitWallX<-1.60,"closed wall stops attempted lateral movement");
  await page.locator("#reset").click();
  await page.keyboard.down("w");
  await page.waitForFunction(()=>Number(document.querySelector("#viewport").dataset.z)<31.72);
  await page.keyboard.up("w");
  await page.keyboard.down("a");
  await page.waitForFunction(()=>Number(document.querySelector("#viewport").dataset.x)<-4.3);
  await page.keyboard.up("a");
  await page.getByRole("heading",{name:"الطوارئ",exact:true}).waitFor();
  assert.equal(await page.locator("#interact").isEnabled(),true);
  await page.keyboard.press("e");
  await page.locator("#exercise[open]").waitFor();
  await page.getByRole("button",{name:"أفترض أن اختلاف اللون يعني وجود عطل.",exact:true}).click();
  assert.equal(await page.locator("#feedback").getAttribute("data-result"),"retry");
  await page.getByRole("button",{name:"أقارن تزامن الموجتين على المحور الزمني.",exact:true}).click();
  assert.equal(await page.locator("#feedback").getAttribute("data-result"),"correct");
  await page.locator("#closeExercise").click();
  await page.locator("#reset").click();
  const [x,z,before]=await position();
  assert.deepEqual([x,z],[0,34.8]);
  const bounds=await page.locator("canvas").boundingBox();
  await page.mouse.move(bounds.x+bounds.width*.45,bounds.y+bounds.height*.42);
  await page.mouse.down();await page.mouse.move(bounds.x+bounds.width*.64,bounds.y+bounds.height*.48,{steps:5});await page.mouse.up();
  await page.waitForFunction(original=>Math.abs(Number(document.querySelector("#viewport").dataset.yaw)-original)>.15,before);
  console.log("PASS desktop WebGL, all 8 labels, WASD, wall collision, doorway, E/feedback and mouse look");
  await page.locator("#reset").click();
  await page.locator("#viewQuality").selectOption("lite");
  async function holdUntil(key,axis,value,below) {
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(({axis,value,below})=>{
        const current=+document.getElementById("viewport").dataset[axis];
        return below?current<value:current>value;
      },{axis,value,below},{timeout:20000});
    } catch(error){
      throw Error("Walking "+key+" "+axis+" target "+value+" from current "+JSON.stringify(await position()),{cause:error});
    } finally { await page.keyboard.up(key); }
  }
  for(let row=0;row<4;row++){
    await holdUntil("w","z",31.66-row*9,true);
    for(let side=0;side<2;side++){
      const unit=row*2+side;
      await holdUntil(side?"d":"a","x",side?4.45:-4.45,!side);
      await page.locator("#currentZone").getByText(labels[unit],{exact:true}).waitFor();
      await page.keyboard.press("e");
      const modal=page.locator("#exercise[open]");
      await modal.waitFor();
      assert.ok((await modal.locator("h2").innerText()).startsWith(labels[unit]+" • "));
      if(unit===2){
        const panel=modal.getByRole("region",{name:"شاشة التدريب الخيالية"});
        await panel.getByRole("button",{name:"إيقاف شاشة التدريب"}).click();
        assert.equal(await panel.getAttribute("data-power"),"false");
        await panel.getByRole("button",{name:"تشغيل شاشة التدريب"}).click();
        const level=panel.getByRole("slider");
        await level.focus(); await page.keyboard.press("End");
        assert.equal(await panel.getAttribute("data-level"),"100");
        assert.match(await panel.locator("output").innerText(),/100/);
      }
      if(unit===7){
        const slider=modal.getByRole("slider",{name:"زاوية الذراع (درجة)"});
        await slider.focus(); await page.keyboard.press("Home");
        await modal.getByRole("button",{name:"ثبّت القراءة للمقارنة"}).click();
        await slider.focus(); await page.keyboard.press("End");
        assert.match(await modal.getByRole("status").filter({hasText:"الفرق"}).innerText(),/90°/);
        assert.ok(Math.abs(Number(await modal.locator("#workshopControls output").getAttribute("data-arm-rotation"))+Math.PI/4)<1e-6);
        console.log("PASS walked to rehabilitation workshop, recorded two readings and verified actual arm angle");
      }
      await modal.locator("#choices button").nth(side).click();
      assert.equal(await modal.locator("#feedback").getAttribute("data-result"),"correct");
      await modal.locator("#closeExercise").click();
      await holdUntil(side?"a":"d","x",side?.18:-.18,!!side);
    }
  }
  console.log("PASS all 8 rooms are reachable through doors and every nearby exercise gives feedback");
  const canvasWidth=()=>page.locator("canvas").evaluate(c=>c.width);
  const select=page.locator("#viewQuality");
  await select.selectOption("balanced");const balanced=await canvasWidth();
  await select.selectOption("lite");const low=await canvasWidth();
  await select.selectOption("high");const high=await canvasWidth();
  assert.ok(low<balanced&&balanced<high,"quality choices change actual drawing buffer resolution");
  for(const selector of ["canvas","#joystick","#interact"]) {
    for(const type of ["contextmenu","selectstart"])assert.equal(await page.locator(selector).evaluate((e,t)=>e.dispatchEvent(new Event(t,{bubbles:true,cancelable:true})),type),false);
  }
  for(const type of ["contextmenu","selectstart"])assert.equal(await page.locator(".notice").evaluate((e,t)=>e.dispatchEvent(new Event(t,{bubbles:true,cancelable:true})),type),true);
  await page.locator("#expandView").click();
  await page.waitForFunction(()=>document.getElementById("expandView").getAttribute("aria-pressed")==="true");
  assert.ok(await page.evaluate(()=>document.fullscreenElement?.id==="hospitalFrame"||document.getElementById("hospitalFrame").classList.contains("is-expanded")));
  await page.locator("#expandView").click();
  await page.waitForFunction(()=>document.getElementById("expandView").getAttribute("aria-pressed")==="false");
  console.log("PASS live minimap, drawing buffer quality, scoped gesture suppression and fullscreen controls");
  await ctx.close();

  const mob=await setup({width:390,height:844},true);
  const mobile=mob.page;
  const session=await mob.ctx.newCDPSession(mobile);
  const forward=mobile.getByRole("button",{name:"التحرك إلى الأمام"});
  await forward.scrollIntoViewIfNeeded();
  const b=await forward.boundingBox();
  const point=(x,y)=>({x,y});
  const send=(type,touchPoints)=>session.send("Input.dispatchTouchEvent",{type,touchPoints});
  const press=point(b.x+b.width/2,b.y+b.height/2);
  await send("touchStart",[press]);
  await mobile.waitForFunction(()=>Number(document.querySelector("#viewport").dataset.z)<33.4);
  await send("touchEnd",[]);
  await mobile.locator("#reset").click();
  const joystick=mobile.locator("#joystick");
  await joystick.scrollIntoViewIfNeeded();
  const js=await joystick.boundingBox(), center=point(js.x+js.width/2,js.y+js.height/2);
  await send("touchStart",[center]);
  await send("touchMove",[point(center.x,center.y-js.height*.36)]);
  await mobile.waitForFunction(()=>Number(document.querySelector("#viewport").dataset.z)<33.4);
  await send("touchEnd",[]);
  await mobile.waitForTimeout(120);
  const stopZ=Number(await mobile.locator("#viewport").getAttribute("data-z"));
  await mobile.waitForTimeout(210);
  assert.ok(Math.abs(stopZ-Number(await mobile.locator("#viewport").getAttribute("data-z")))<.06,"joystick release stops movement");
  await mobile.locator("#reset").click();
  await joystick.scrollIntoViewIfNeeded();
  const jb=await joystick.boundingBox();
  const originPoint=point(jb.x+jb.width/2,jb.y+jb.height/2);
  await send("touchStart",[originPoint]);
  await send("touchMove",[point(originPoint.x-jb.width*.36,originPoint.y)]);
  await mobile.waitForFunction(()=>Number(document.querySelector("#viewport").dataset.x)<-.85);
  await send("touchEnd",[]);
  await mobile.getByRole("button",{name:"تحدّث إلى الاستقبال"}).tap();
  await mobile.getByRole("heading",{name:/مسؤول الاستقبال الافتراضي/}).waitFor();
  await mobile.locator("#closeExercise").tap();
  await mobile.evaluate(()=>{document.getElementById("hospitalFrame").requestFullscreen=()=>Promise.reject(Error("Fixture simulates unsupported fullscreen"));});
  await mobile.locator("#expandView").click();
  assert.equal(await mobile.locator("#hospitalFrame").evaluate(e=>e.classList.contains("is-expanded")),true);
  await mobile.locator("#expandView").click();
  assert.equal(await mobile.locator("#hospitalFrame").evaluate(e=>e.classList.contains("is-expanded")),false);
  console.log("PASS 390px actual joystick movement, release, and unsupported native fullscreen fallback");
  await mobile.locator("canvas").scrollIntoViewIfNeeded();
  const c=await mobile.locator("canvas").boundingBox();
  const start=point(c.x+c.width*.4,c.y+c.height*.52);
  await send("touchStart",[start]);await send("touchMove",[point(start.x+82,start.y+14)]);await send("touchEnd",[]);
  await mobile.waitForFunction(()=>Math.abs(Number(document.querySelector("#viewport").dataset.yaw))>.15);
  await mobile.locator("#reset").tap();
  await mobile.locator("#viewQuality").selectOption("lite");
  async function touchWalk(dx,dy,axis,target,dir) {
    await joystick.scrollIntoViewIfNeeded();
    const b=await joystick.boundingBox(), x=b.x+b.width/2, y=b.y+b.height/2;
    await send("touchStart",[point(x,y)]);
    await send("touchMove",[point(x+dx*b.width,y+dy*b.height)]);
    try {
      await mobile.waitForFunction(({axis,target,dir})=>dir*(Number(document.querySelector("#viewport").dataset[axis])-target)>0,{axis,target,dir},{timeout:60000});
    } finally { await send("touchEnd",[]); }
  }
  await touchWalk(0,-.43,"z",4.76,-1);
  await touchWalk(.43,0,"x",4.42,1);
  await mobile.locator("#interact").tap();
  const mobilePanel=mobile.locator("#workshopControls");
  const mobileSlider=mobilePanel.getByRole("slider");
  await mobileSlider.tap({position:{x:8,y:8}});
  await mobilePanel.getByRole("button",{name:"ثبّت القراءة للمقارنة"}).tap();
  await mobileSlider.tap({position:{x:90,y:8}});
  assert.match(await mobilePanel.getByRole("status").filter({hasText:"الفرق"}).innerText(),/الفرق: [1-9][0-9]*°/);
  console.log("PASS 390px walked to workshop by touch joystick and compared two readings by touch");
  assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
  console.log("PASS 390px actual touch-held forward and touch-look, real WebGL, no outside network or page errors");
  await mob.ctx.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
