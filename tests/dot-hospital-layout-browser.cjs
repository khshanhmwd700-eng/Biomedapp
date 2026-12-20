const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(__dirname,"..")), origin="http://biomed-engineering-wing.invalid";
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
  await page.goto(origin+"/hospital3d.html#workshop");await ready();
  assert.equal(await page.locator("#workshopLayoutHost").count(),0);
  await page.goto(origin+"/hospital3d.html?layout=1#workshop");await ready();
  await page.locator("#workshopLayoutHost select").first().waitFor({state:"attached"});
  await page.locator("#viewQuality").selectOption("lite");
  const pos=()=>page.locator("#viewport").evaluate(e=>[+e.dataset.x,+e.dataset.z,+e.dataset.yaw]);
  assert.deepEqual(await pos(),[0,1.2,0]);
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
  const host=page.locator("#workshopLayoutHost");
  const disclosure=host.locator("summary");
  if(await disclosure.count())await disclosure.click();
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("biomed.hospital-workshop-layout.v1")||'{"items":[]}').items);
  const button=regex=>host.getByRole("button",{name:regex}).first();
  const invoke=async regex=>{
   const target=button(regex);
   if(mobile)await target.tap();else await target.click();
  };
  await invoke(/^ضع|^وضع|^إضافة/);
  assert.equal((await state()).length,0,"corridor placement rejected");
  await move("w",0,-.43,"z",-3.91,-1);
  await move("d",.43,0,"x",4.71,1);
  await page.waitForFunction(()=>document.querySelector("#viewport").dataset.layoutPreview==="valid",null,{timeout:4000}).catch(async e=>{throw Error(JSON.stringify([await pos(),await page.locator("#viewport").getAttribute("data-layout-preview")]),{cause:e});});
  await invoke(/^ضع|^وضع|^إضافة/);
  const [added]=await state();
  assert.ok(added&&added.rotation===0);
  assert.equal(await page.locator("#viewport").getAttribute("data-layout-count"),"1");
  if(process.env.LAYOUT_CAPTURE_DIR)await page.locator("#viewport").screenshot({path:path.join(process.env.LAYOUT_CAPTURE_DIR,"layout-"+width+".png")});
  const itemSelect=host.locator("select").nth(1);
  await itemSelect.selectOption(added.id);
  await invoke(/تدوير|دوّر/);
  const [rotated]=await state();
  assert.ok(rotated.rotation===90||rotated.rotation===270);
  await move("d",.43,0,"x",5.90,1);
  await invoke(/^انقل|^نقل|^حرّك/);
  const [moved]=await state();
  assert.equal(moved.id,added.id);assert.ok(moved.x>added.x+.7);
  assert.equal(moved.rotation,rotated.rotation);
  await move("w",0,-.43,"z",-4.57,-1,800);
  assert.ok((await pos())[1]>moved.z+.32,"placed prop blocks the player's walking radius");
  assert.equal(await page.locator("#miniPlayer").getAttribute("data-x"),await page.locator("#viewport").getAttribute("data-x"));
  await page.reload();await ready();
  await page.waitForFunction(()=>document.querySelector("#viewport").dataset.layoutCount==="1");
  assert.deepEqual(await state(),[moved]);
  if(await disclosure.count())await disclosure.click();
  await itemSelect.selectOption(added.id);
  await invoke(/إزالة|احذف|حذف/);
  assert.equal((await state()).length,0);
  await page.goto(origin+"/hospital3d.html#icu");await ready();
  assert.deepEqual(await pos(),[-1.58,22.5,1.571]);
  assert.equal(await page.locator("#workshopLayoutHost").count(),0);
  assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);
  console.log("PASS",width,"restricted preview, place/select/rotate/move/collision, local reload/remove, normal #icu unchanged");
  await ctx.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
