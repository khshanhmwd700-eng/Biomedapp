const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url"),{chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.join(__dirname,".."),file=path.join(root,"prosthetics-joint-lab.html"),html=fs.readFileSync(file,"utf8");
const hashSource=html.match(/<script>([\s\S]*?)<\/script>/)[1];
(async()=>{
 let executablePath=process.env.CHROMIUM_PATH,args=["--no-sandbox","--disable-background-networking"];
 if(!executablePath&&process.env.SPARTICUZ_ENTRY){
  const b=(await import(pathToFileURL(process.env.SPARTICUZ_ENTRY).href)).default;
  executablePath=await b.executablePath();args=[...b.args.filter(x=>!["--single-process","--allow-running-insecure-content","--disable-web-security"].includes(x)),...args];
 }
 const browser=await chromium.launch({executablePath,args,headless:true});
 try{
  for(const width of [390,1200]){
   const c=await browser.newContext({offline:true,viewport:{width,height:920},serviceWorkers:"block"});
   const p=await c.newPage(),issues=[],external=[];
   p.on("pageerror",e=>issues.push(e.message));
   p.on("console",m=>{if(m.type()==="error")issues.push(m.text());});
   p.on("request",r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
   await p.goto(pathToFileURL(file).href);
   const fmt=x=>p.evaluate(v=>new Intl.NumberFormat("ar",{maximumFractionDigits:3}).format(v),x);
   assert.equal(await p.locator("#proxy-value").innerText(),await fmt(.4));
   assert.equal(await p.locator("#moment-value").innerText(),await fmt(.6));
   assert.equal(await p.locator("script").textContent(),hashSource);
   const x=await p.locator("#physical-link").getAttribute("x2");
   await p.locator("#capture-a").click();
   await p.selectOption("#material","C");
   assert.equal(await p.locator("#moment-value").innerText(),await fmt(.6));
   assert.equal(await p.locator("#proxy-value").innerText(),await fmt(.2));
   await p.locator("#capture-b").click();
   assert.equal(await p.locator("#a-proxy").innerText(),await fmt(.4));
   assert.equal(await p.locator("#b-proxy").innerText(),await fmt(.2));
   assert.match(await p.locator("#comparison").innerText(),/فرق المؤشر/);
   await p.locator("#angle").focus();await p.keyboard.press("Home");
   assert.equal(await p.locator("#proxy-value").innerText(),await fmt(0));
   assert.equal(await p.locator("#physical-link").getAttribute("x2"),"132");
   assert.notEqual(x,"132");
   assert.equal(await p.locator("#b-proxy").innerText(),await fmt(.2));
   await p.locator("#angle").focus();await p.keyboard.press("End");
   assert.ok(Number(await p.locator("#physical-link").getAttribute("x2"))>Number(x));
   await p.locator("#length").focus();await p.keyboard.press("End");
   assert.equal(await p.locator("#length-value").innerText(),await fmt(1.8));
   await p.locator("#reset").click();assert.equal(await p.locator("#proxy-value").innerText(),await fmt(.4));
   assert.equal(await p.locator("#b-proxy").innerText(),await fmt(.2));
   await p.locator("#clear").click();assert.equal(await p.locator("#a-proxy").innerText(),"—");
   await p.locator("#capture-a").click();await p.reload();assert.equal(await p.locator("#a-proxy").innerText(),"—");
   const box=await p.evaluate(()=>({wide:document.documentElement.scrollWidth,width:innerWidth}));
   assert.ok(box.wide<=box.width);assert.deepEqual(issues,[]);assert.deepEqual(external,[]);
   await p.screenshot({path:path.join(root,"prosthetics-joint-lab-"+width+".png")});
   console.log("PASS",width,"px offline: length, angle, stiffness, retained A/B and comparison, reset/clear/reload, no network, no overflow.");
   await c.close();
  }
 } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
