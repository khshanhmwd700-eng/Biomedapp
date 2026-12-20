const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url"),crypto=require("node:crypto"),{chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.join(__dirname,".."), file=path.join(root,"sampling-twins-lab.html"),html=fs.readFileSync(file,"utf8"),expected=html.match(/<script>([\s\S]+)<\/script>/)[1];
const digest=crypto.createHash("sha256").update(expected).digest("base64");assert.ok(html.includes("script-src 'sha256-"+digest+"'"));
(async()=>{
 let executablePath=process.env.CHROMIUM_PATH,args=["--no-sandbox","--disable-background-networking"];
 if(!executablePath&&process.env.SPARTICUZ_ENTRY){
  const bin=(await import(pathToFileURL(process.env.SPARTICUZ_ENTRY).href)).default;
  executablePath=await bin.executablePath();args=[...bin.args.filter(x=>!["--single-process","--allow-running-insecure-content","--disable-web-security"].includes(x)),...args];
 }
 const browser=await chromium.launch({executablePath,args,headless:true});
 try{
  for (const width of [390,1200]){
   const c=await browser.newContext({offline:true,viewport:{width,height:930},serviceWorkers:"block"});
   const p=await c.newPage(),errors=[],network=[];
   p.on("pageerror",e=>errors.push(e.message));
   p.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
   p.on("request",r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
   await p.goto(pathToFileURL(file).href);
   assert.equal(await p.locator("script").textContent(),expected);
   assert.equal(await p.locator("#reveal").evaluate(x=>x.open),false);
   await p.locator("#check").click();assert.match(await p.locator("#feedback").innerText(),/اختَر/);
   await p.locator("#prediction").selectOption("a"); await p.locator("#check").click();
   assert.equal(await p.locator("#reveal").evaluate(x=>x.open),true);
   assert.match(await p.locator("#feedback").innerText(),/توقّع مطابق/);
   assert.match(await p.locator("#labelA").innerText(),/متطابقة/);
   assert.match(await p.locator("#labelB").innerText(),/تختلف/);
   assert.equal(await p.locator("#plotA circle").count(),9);
   assert.equal(await p.locator("#plotB rect").count(),17);
   assert.equal(await p.locator("#tableA tr").count(),9);
   assert.equal(await p.locator("#tableB tr").count(),17);
   await p.locator("#rA").selectOption("16");assert.equal(await p.locator("#reveal").evaluate(x=>x.open),false);
   await p.locator("#prediction").selectOption("neither");await p.locator("#check").click();
   assert.match(await p.locator("#feedback").innerText(),/توقّع مطابق/);
   await p.locator("#f1").focus();await p.keyboard.press("End");
   await p.locator("#f2").focus();await p.keyboard.press("End");
   assert.match(await p.locator("#same-input").innerText(),/متساويان/);
   await p.locator("#prediction").selectOption("both"); await p.locator("#check").click();
   assert.match(await p.locator("#feedback").innerText(),/غيّر أحد المصدرين/);
   await p.locator("#reset").click();assert.equal(await p.locator("#f1").inputValue(),"3");
   assert.equal(await p.locator("#f2").inputValue(),"5");assert.equal(await p.locator("#rA").inputValue(),"8");
   const d=await p.locator("#reveal summary").first().evaluate(x=>x.parentElement.open);assert.equal(d,false);
   await p.locator("#reveal summary").first().focus();await p.keyboard.press("Enter");assert.equal(await p.locator("#reveal").evaluate(x=>x.open),true);
   await p.screenshot({path:path.join(root,"sampling-twins-"+width+".png")});
   const tight=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
   assert.equal(tight,true);assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
   console.log("PASS offline",width,"CSP, responsive layout, real plotted A/B sample counts, prediction/check, keyboard, reset, no outside requests");
   await c.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

