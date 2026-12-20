const assert=require("node:assert/strict"),path=require("node:path"),fs=require("node:fs"),{pathToFileURL}=require("node:url"),{chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.join(__dirname,".."),file=path.join(root,"quantizer-range-lab.html"),script=fs.readFileSync(file,"utf8").match(/<script>([\s\S]+)<\/script>/)[1];
(async()=>{
 let executablePath=process.env.CHROMIUM_PATH,args=["--no-sandbox","--disable-background-networking"];
 if(!executablePath&&process.env.SPARTICUZ_ENTRY){
  const bin=(await import(pathToFileURL(process.env.SPARTICUZ_ENTRY).href)).default;
  executablePath=await bin.executablePath();args=[...bin.args.filter(x=>!["--single-process","--allow-running-insecure-content","--disable-web-security"].includes(x)),...args];
 }
 const b=await chromium.launch({executablePath,args,headless:true});
 try{
  for(const width of [390,1200]){
   const cx=await b.newContext({offline:true,viewport:{width,height:940},serviceWorkers:"block"});
   const p=await cx.newPage(),errors=[],network=[];
   p.on("pageerror",e=>errors.push(e.message));
   p.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
   p.on("request",r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
   await p.goto(pathToFileURL(file).href);
   const F=x=>p.evaluate(n=>new Intl.NumberFormat("ar",{maximumFractionDigits:3}).format(n),x);
   const field=s=>p.locator("#"+s),value=s=>field(s).innerText();
   assert.equal(await p.locator("script").textContent(),script);
   assert.equal(await value("levels"),await F(8));assert.equal(await value("a-clip"),"لا قصّ");
   assert.equal(await value("a-output"),await F(3/7));assert.equal(await p.locator("#plot polyline").count(),2);
   await field("check").click();assert.match(await value("verdict"),/اختَر/);
   await field("predict").selectOption("b");await field("check").click();assert.match(await value("verdict"),/توقّع مختلف/);
   await field("predict").selectOption("a");await field("check").click();assert.match(await value("verdict"),/توقّع مطابق/);
   await field("outside").click();assert.equal(await value("verdict"),"");
   assert.equal(await value("a-clip"),"حصل قصّ");assert.equal(await value("b-clip"),"لا قصّ");
   assert.equal(await value("a-round"),await F(0));assert.equal(await value("a-clip-error"),await F(-.4));
   assert.equal(await value("b-output"),await F(10/7));
   await field("predict").selectOption("b");await field("check").click();assert.match(await value("verdict"),/توقّع مطابق/);
   await field("bits").selectOption("5");assert.equal(await value("levels"),await F(32));assert.equal(await value("verdict"),"");
   await field("input").focus();await p.keyboard.press("Home");assert.equal(await value("input-value"),await F(-2.5));assert.equal(await value("b-clip"),"حصل قصّ");
   await field("inside").click();assert.equal(await value("levels"),await F(8));assert.equal(await value("input-value"),await F(.4));
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
   await p.screenshot({path:path.join(root,"quantizer-"+width+".png")});await cx.close();
   console.log("PASS "+width+" px file offline; true output steps, keyboard, two ranges/presets, prediction and CSP script bytes");
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
