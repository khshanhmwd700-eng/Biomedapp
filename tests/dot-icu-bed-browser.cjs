const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(__dirname,"..")), origin="http://biomed-icu-bed.invalid";
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css"};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-background-networking","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 try {
  for(const width of [1200,390]){
   const mobile=width===390, ctx=await browser.newContext({viewport:{width,height:844},hasTouch:mobile,serviceWorkers:"block"});
   const blocked=[], errors=[];
   await ctx.route("**/*",route=>{
    const url=new URL(route.request().url()), file=path.resolve(root,"."+url.pathname);
    if(url.origin!==origin){blocked.push(url.href);return route.abort()}
    if(!file.startsWith(root+path.sep)||!mime[path.extname(file)]||!fs.existsSync(file))return route.abort();
    return route.fulfill({contentType:mime[path.extname(file)],path:file});
   });
   const page=await ctx.newPage();
   page.on("pageerror",e=>errors.push(e.message));
   await page.goto(origin+"/hospital3d.html");
   await page.locator('#viewport[data-ready="true"] canvas').waitFor();
   await page.locator("#viewQuality").selectOption("lite");
   assert.equal(await page.locator('.notice').isVisible(),true);
   assert.equal(await page.locator('.phoneMotion').isVisible(),mobile);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   const view=await page.locator('#viewport').boundingBox();
   if(mobile)assert.ok(view.height>=460,'mobile canvas gains usable vertical space');
   assert.ok((await page.locator('#viewQuality').boundingBox()).height>=44);
   const client=await ctx.newCDPSession(page);
   const touch=(type,touchPoints)=>client.send("Input.dispatchTouchEvent",{type,touchPoints});
   const walk=async (key,dx,dy,axis,target)=>{
    if(mobile){
     const j=page.locator("#joystick"); await j.scrollIntoViewIfNeeded();const b=await j.boundingBox();
     const x=b.x+b.width/2,y=b.y+b.height/2;
     await touch("touchStart",[{x,y}]);await touch("touchMove",[{x:x+dx*b.width,y:y+dy*b.height}]);
    }else await page.keyboard.down(key);
    try{
     await page.waitForFunction(({axis,target})=>Number(document.getElementById("viewport").dataset[axis])<target,{axis,target},{timeout:30000});
    }finally{if(mobile)await touch("touchEnd",[]);else await page.keyboard.up(key);}
   };
   await walk("w",0,-.43,"z",22.60);
   await walk("a",-.43,0,"x",-4.48);
   await page.locator("#currentZone").getByText("العناية المركزة",{exact:true}).waitFor();
   const canvas=page.locator("#viewport canvas");
   assert.ok(await canvas.evaluate(c=>!!(c.getContext("webgl2")||c.getContext("webgl"))));
   await canvas.scrollIntoViewIfNeeded();
   const b=await canvas.boundingBox(), x=b.x+b.width*.72,y=b.y+b.height*.44;
   if(mobile){
    await touch("touchStart",[{x,y}]);await touch("touchMove",[{x:x-142,y:y+50}]);await touch("touchEnd",[]);
   }else{
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-142,y+50,{steps:5});await page.mouse.up();
   }
   await page.waitForFunction(()=>Number(document.querySelector("#viewport").dataset.yaw)>.54);
   if(process.env.BED_CAPTURE_DIR)await canvas.screenshot({path:path.join(process.env.BED_CAPTURE_DIR,"icu-bed-"+width+".png")});
   // Fade-free fixture introspection of the original model; no production runtime hook.
   const parts=await page.evaluate(async()=>{
    const THREE=await import("/vendor/three/three.module.min.js"), {createWardBed}=await import("/js/hospital-ward-bed.js");
    const scene=new THREE.Scene();
    const model=createWardBed(THREE,scene,0,0),group=scene.getObjectByName("icu-ward-bed");
    return {bounds:model.bounds, parts:group.children.map(o=>[o.name,o.isInstancedMesh?o.count:null]),folds:model.quilt.geometry.attributes.position.count};
   });
   assert.deepEqual(parts.bounds,[-.57,.57,-1.12,1.12]);
   assert.ok(parts.parts.some(([name,n])=>name==="four rubber casters"&&n===4));
   for(const name of ["headboard","footboard","mattress","pillow","rounded rail horizontal tubes","draped quilt with folds"])assert.ok(parts.parts.some(([s])=>s===name),name);
   assert.ok(parts.folds>300);
   await page.goto(origin+"/hospital3d.html#icu");
   await page.reload();
   await page.locator('#viewport[data-ready="true"] canvas').waitFor();
   const start=await page.locator("#viewport").evaluate(e=>[+e.dataset.x,+e.dataset.z,+e.dataset.yaw]);
   assert.deepEqual(start,[-1.58,22.5,1.571]);
   await page.locator("#reset").click();
   const reception=await page.locator("#viewport").evaluate(e=>[+e.dataset.x,+e.dataset.z]);
   assert.deepEqual(reception,[0,34.8]);
   assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);
   console.log("PASS",width,"walked into actual ICU with",mobile?"touch":"WASD",", aimed at bed in WebGL; all modeled parts, four casters and quilt subdivisions present");
   await ctx.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
