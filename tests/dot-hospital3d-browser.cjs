const fs=require("node:fs");const path=require("node:path");
const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(__dirname,".."));
const origin="http://biomed-hospital-3d-fixture.invalid";
const assets=new Set(["hospital3d.html","js/hospital3d.js","css/hospital3d.css","vendor/three/three.module.min.js"]);
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8"};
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
  assert.equal(await page.locator("#roomList li").count(),8);
  const labels=(await page.locator("#roomList li").allTextContents()).map(x=>x.split(" — ")[0]);
  assert.deepEqual(labels,["الطوارئ","العمليات","العناية المركزة","التصوير الطبي","المختبرات الطبية","غسيل الكلى","حديثو الولادة","التأهيل"]);
  assert.equal(await page.locator('header a').getAttribute("href"),"./index.html#area=hospital3d");
  assert.match(await page.locator(".notice").innerText(),/خيالية/);
  assert.ok(await page.locator("canvas").evaluate(c=>!!(c.getContext("webgl2")||c.getContext("webgl"))));
  await page.keyboard.down("a");
  await page.waitForFunction(()=>Number(document.querySelector("#viewport").dataset.x)<-1.4);
  await page.waitForTimeout(720);
  await page.keyboard.up("a");
  const [hitWallX]=await position();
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
  async function holdUntil(key,axis,value,below) {
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(({axis,value,below})=>{
        const current=+document.getElementById("viewport").dataset[axis];
        return below?current<value:current>value;
      },{axis,value,below});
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
      await modal.locator("#choices button").nth(side).click();
      assert.equal(await modal.locator("#feedback").getAttribute("data-result"),"correct");
      await modal.locator("#closeExercise").click();
      await holdUntil(side?"a":"d","x",side?.18:-.18,!!side);
    }
  }
  console.log("PASS all 8 rooms are reachable through doors and every nearby exercise gives feedback");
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
  await mobile.locator("canvas").scrollIntoViewIfNeeded();
  const c=await mobile.locator("canvas").boundingBox();
  const start=point(c.x+c.width*.4,c.y+c.height*.52);
  await send("touchStart",[start]);await send("touchMove",[point(start.x+82,start.y+14)]);await send("touchEnd",[]);
  await mobile.waitForFunction(()=>Math.abs(Number(document.querySelector("#viewport").dataset.yaw))>.15);
  assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
  console.log("PASS 390px actual touch-held forward and touch-look, real WebGL, no outside network or page errors");
  await mob.ctx.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
