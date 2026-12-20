const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path"),fs=require("node:fs"),crypto=require("node:crypto");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.join(__dirname,"..");
const file=path.join(root,"signal-transients-lab.html");
const html=fs.readFileSync(file,"utf8"),payload=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const hash="sha256-"+crypto.createHash("sha256").update(Buffer.from(payload,"utf8")).digest("base64");
assert.ok(html.includes("script-src '"+hash+"'"));
assert.equal(payload.endsWith("\n"),false);
const src=pathToFileURL(file).href;
(async()=>{
 let executablePath=process.env.CHROMIUM_PATH,args=["--no-sandbox","--disable-background-networking"];
 if(!executablePath&&process.env.SPARTICUZ_ENTRY){
  const bin=(await import(pathToFileURL(process.env.SPARTICUZ_ENTRY).href)).default;
  executablePath=await bin.executablePath();args=[...bin.args.filter(x=>!["--single-process","--disable-web-security","--allow-running-insecure-content"].includes(x)),...args];
 }
 const browser=await chromium.launch({executablePath,args,headless:true});
 try{
  for (const width of [390,1200]){
   const cx=await browser.newContext({offline:true,viewport:{width,height:900},serviceWorkers:"block"});
   const page=await cx.newPage(), errors=[],outside=[];
   page.on("pageerror",e=>errors.push(e.message));
   page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
   page.on("request",r=>{if(/^https?:/.test(r.url()))outside.push(r.url());});
   await page.goto(src);
   const fmt=x=>page.evaluate(x=>new Intl.NumberFormat("ar",{maximumFractionDigits:3}).format(x),x);
   assert.equal(await page.locator("#samples tr").count(),24);
   assert.equal(await page.locator("#plot polyline").count(),3);
   assert.match(await page.locator("#result").innerText(),new RegExp("المتوسط "+await fmt(4.4)));
   await page.getByText("جدول قيم جميع العينات",{exact:true}).click();
   assert.deepEqual(await page.locator("[data-sample='0'] td").allTextContents(),[await fmt(2),"—","—"]);
   assert.deepEqual(await page.locator("[data-sample='10'] td").allTextContents(),[await fmt(14),await fmt(4.4),await fmt(2)]);
   await page.locator("#signal").selectOption("step");
   for (const [w,meanIndex,medianIndex] of [[3,10,9],[5,12,10],[7,14,11]]){
    await page.locator("#window-size").selectOption(String(w));
    const note=await page.locator("#result").innerText();
    assert.match(note,new RegExp("المتوسط "+await fmt(meanIndex)));
    assert.match(note,new RegExp("الوسيط "+await fmt(medianIndex)));
    assert.equal(await page.locator("[data-sample='"+(w-2)+"'] td:nth-child(3)").textContent(),"—");
   }
   const explain=page.getByText("عرض التفسير بعد المحاولة",{exact:true});
   assert.equal(await page.locator("#explain").evaluate(n=>n.open),false);
   await explain.focus();await page.keyboard.press("Enter");
   assert.equal(await page.locator("#explain").evaluate(n=>n.open),true);
   assert.equal(await page.locator("#step-answer").isVisible(),true);
   const h=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));
   assert.ok(h.scroll<=h.viewport,JSON.stringify(h));
   const domPayload=await page.locator("script").textContent();
   assert.equal(domPayload,payload,"browser script text differs from hashed bytes");
   assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
   console.log("PASS "+width+" px, offline file; UI/math/layout/CSP bytes/no network");
   await cx.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
