const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const dir=__dirname, repo=process.env.BIOMED_REPO||path.join(__dirname,".."), base="https://lab-qa.invalid";
const raw=fs.readFileSync(path.join(repo,"lab3d.html"),"utf8"),anchor="    animate();";
assert.equal(raw.split(anchor).length,2);
const html=raw.replace(anchor,`    window.__workshopQa=()=>({
 corners:relativeCorners.map(v=>v.clone().add(focus).project(camera).toArray()),
 members:rootGroup.children.map(x=>({name:x.name,min:new THREE.Box3().setFromObject(x).min.toArray()})),
 zoom:zoomScale,aspect:camera.aspect,
 rails:(meshByPartId["hosp-cart-base"]?.getObjectsByProperty("name","cart-grounded-wheel-rail")||[]).map(m=>Math.abs(new THREE.Vector3(0,1,0).applyEuler(m.rotation).dot(new THREE.Vector3(m.position.x,0,m.position.z).normalize()))),
 point(id){const node=meshByPartId[id]?.children[0];if(!node)return null;const q=node.getWorldPosition(new THREE.Vector3()).project(camera);return [q.x,q.y];}
 });
 `+anchor);
(async()=>{
 let args=["--no-sandbox","--disable-background-networking"],executablePath=process.env.CHROMIUM_PATH;
 if(!executablePath){
  const bin=(await import(pathToFileURL(process.env.SPARTICUZ_ENTRY||path.join(dir,"browser-pkg/node_modules/@sparticuz/chromium/build/esm/index.js")).href)).default;
  executablePath=await bin.executablePath();args=[...bin.args.filter(x=>!["--single-process","--allow-running-insecure-content","--disable-web-security"].includes(x)),...args];
 }
 const b=await chromium.launch({executablePath,args,headless:true});
 try{
  for(const width of [390,1200]){
   const c=await b.newContext({viewport:{width,height:920},serviceWorkers:"block",isMobile:width===390,hasTouch:width===390});
   const p=await c.newPage(),errors=[],outside=[];
   p.on("pageerror",e=>errors.push(e.message));
   p.on("request",r=>{if(!r.url().startsWith(base+"/")&&!r.url().startsWith("data:"))outside.push(r.url());});
   await c.route("**/*",r=>{
    const u=new URL(r.request().url());if(u.origin!==base)return r.abort();
    if(u.pathname==="/lab3d.html")return r.fulfill({contentType:"text/html; charset=utf-8",body:html});
    if(u.pathname==="/vendor/three/three.module.min.js")return r.fulfill({contentType:"text/javascript",body:fs.readFileSync(path.join(repo,"vendor/three/three.module.min.js"))});
    if(/^\/icon-\d+.png$/.test(u.pathname))return r.fulfill({contentType:"image/png",body:fs.readFileSync(path.join(repo,u.pathname.slice(1)))});
    return r.fulfill({status:404,body:"isolated fixture"});
   });
   await p.goto(base+"/lab3d.html");
   await p.waitForFunction(()=>typeof window.__workshopQa==="function"&&document.getElementById("labStatus").hidden);
   const obj=p=>p.evaluate(()=>window.__workshopQa());
   const canvas=p.locator("#viewport3d canvas");
   const pct=p.locator("#assemblyPctText");
   const frame=async(label,screenshot=false)=>{
    const data=await obj(p);assert.equal(data.members.length,4,label);
    assert(data.aspect>0);
    for(const [x,y,z] of data.corners){assert.ok(Math.abs(x)<=.851&&Math.abs(y)<=.831&&z>0&&z<1,JSON.stringify({label,x,y,z}));}
    if(screenshot&&process.env.LAB_CAPTURE_DIR)await canvas.screenshot({path:path.join(process.env.LAB_CAPTURE_DIR,"workshop-"+width+"-"+label+".png")});
    return data;
   };
   assert.equal(await pct.innerText(),"0%");
   const off=await frame("grounded",true);
   assert(off.members.every(v=>Math.abs(v.min[1]+.327)<.006),JSON.stringify(off.members));
   assert.equal(off.rails.length,4);assert(off.rails.every(v=>v>.999));
   await p.getByRole("button",{name:/تركيب الجزء التالي/}).click();assert.equal(await pct.innerText(),"25%");await frame("mixed");
   // Validate real viewport hit testing, not just the adjacent list.
   const point=await p.evaluate(()=>window.__workshopQa().point("hosp-monitor-unit"));
   const box=await canvas.boundingBox();
   const x=(point[0]+1)*box.width*.5,y=(1-point[1])*box.height*.5;
   await canvas.click({position:{x,y}});
   assert.equal(await pct.innerText(),"50%");assert.match(await p.locator("#floatingPartName").innerText(),/وحدة المراقبة/);
   await p.getByRole("button",{name:"تجميع الجهاز بالكامل"}).click();assert.equal(await pct.innerText(),"100%");await frame("assembled",true);
   await p.getByRole("button",{name:"تقريب (+)"}).click();assert((await obj(p)).zoom<1);
   await p.getByRole("button",{name:"إعادة ضبط الزاوية"}).click();assert.equal((await obj(p)).zoom,1);await frame("reset",true);
   await p.getByRole("button",{name:"إعادة الأجزاء للرف"}).click();assert.equal(await pct.innerText(),"0%");await frame("returned");
   const tray=p.locator("#partsTray button").first();
   if(await tray.count()){await tray.click();assert.equal(await pct.innerText(),"25%");await tray.click();assert.equal(await pct.innerText(),"0%");}
   await p.locator("#deviceShelf button").nth(1).click();
   assert.match(await p.locator("#activeDeviceTitle").innerText(),/مقياس تأكسج الإصبع/);
   await frame("oximeter-grounded");await p.getByRole("button",{name:"تجميع الجهاز بالكامل"}).click();
   assert.equal(await pct.innerText(),"100%");await frame("oximeter-assembled");
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
   await c.close();console.log("PASS",width,"clickable and anchored parts, both assemblies, projected fit and zoom reset, no errors/external fetch");
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

