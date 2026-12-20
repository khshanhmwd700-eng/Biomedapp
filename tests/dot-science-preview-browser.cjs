const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || "playwright");
const root=path.resolve(__dirname,"..");
const origin="http://biomed-science-fixture.invalid";
const pathPage="/science-preview.html";
const code=fs.readFileSync(path.join(root,"js/science-preview.js"),"utf8");
const fixture={
 schema:"biomedapp-science-preview-v1",baselineIds:["old"],
 catalog:{items:{devices:[{id:"old",title:"Fictional monitor",description:"Reading < 5",quizQ:"Compare the reading",quizA:"Use the model reference"}]},
 dictionary:[{id:"term",en:"Ratio",ar:"نسبة",def:"مثال تدريبي"}],library:[],projects:[]},
 training:{hospital:[],labs:[{id:"lab1",title:"Ratio test",inputs:[80,4],unit:"V/V"}],
 quiz:[],tracks:[],workshops:[]},review:[]
};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-background-networking"]});
 try{
  for(const width of [390,1200]){
   const ctx=await b.newContext({viewport:{width,height:850},serviceWorkers:"block"});
   let outside=0;const errs=[];
   const page=await ctx.newPage();page.on("pageerror",e=>errs.push(e.message));
   await ctx.route("**/*",r=>{
    const url=new URL(r.request().url());
    if(url.origin!==origin){outside++;return r.abort();}
    if(url.pathname===pathPage)return r.fulfill({contentType:"text/html; charset=utf-8",body:fs.readFileSync(path.join(root,"science-preview.html"),"utf8")});
    if(url.pathname==="/js/science-preview.js")return r.fulfill({contentType:"text/javascript; charset=utf-8",body:code});
    if(url.pathname==="/private.html"&&process.env.DOT_SCIENCE_PRIVATE_HTML)return r.fulfill({contentType:"text/html; charset=utf-8",body:fs.readFileSync(process.env.DOT_SCIENCE_PRIVATE_HTML,"utf8")});
    return r.abort();
   });
   await page.goto(origin+pathPage);
   assert.equal(await page.locator("#packControls").isVisible(),false);
   const initial=await page.evaluate(()=>localStorage.length);
   const send=async body=>page.locator("#packFile").setInputFiles({name:"fixture.json",mimeType:"application/json",buffer:Buffer.from(body)});
   await send(JSON.stringify(fixture));
   await page.locator("#packRows article").first().waitFor({state:"visible"});
   assert.match(await page.locator("#packStatus").innerText(),/السابقة.*1/);
   assert.equal(await page.getByText("Reading < 5",{exact:true}).isVisible(),true);
   const reveal=page.getByRole("button",{name:"عرض نص الإجابة بعد المحاولة"});
   assert.equal(await reveal.isDisabled(),true);
   assert.equal(await page.getByText("Use the model reference",{exact:true}).isVisible(),false);
   await page.getByRole("textbox",{name:"محاولتك"}).fill("A fictional attempt");
   await reveal.click();assert.equal(await page.getByText("Use the model reference",{exact:true}).isVisible(),true);
   await page.locator("#packSection").selectOption("labs");
   await page.getByRole("button",{name:"احسب المثال الاصطناعي"}).click();
   assert.equal(await page.getByText("20 V/V",{exact:true}).isVisible(),true);
   await page.locator(".inputs input").nth(1).fill("0");
   await page.getByRole("button",{name:"احسب المثال الاصطناعي"}).click();
   assert.equal(await page.getByText("أدخل قيماً صالحة وفق حدود المثال.",{exact:true}).isVisible(),true);
   await page.locator("#packSection").selectOption("dictionary");
   await page.locator("#packSearch").fill("ratio");
   assert.equal(await page.getByText("نسبة",{exact:true}).isVisible(),true);
   await page.locator("#packSearch").fill("absent");
   assert.equal(await page.locator("#packRows article").count(),0);
   await send("{invalid JSON");
   await page.waitForFunction(()=>document.querySelector("#packStatus").textContent.includes("تعذّر"));
   assert.equal(await page.locator("#packControls").isVisible(),false);
   assert.equal(await page.evaluate(()=>localStorage.length),initial);
   if(process.env.DOT_SCIENCE_PRIVATE_HTML){
    await page.goto(origin+"/private.html");
    await page.locator("#packRows article").first().waitFor({state:"visible"});
    assert.equal(await page.locator("#packRows article").count(),112);
    assert.equal(await page.locator("#packRows figure").count(),11);
    await page.locator("#packSection").selectOption("hospital");
    assert.equal(await page.locator("#packRows article").count(),23);
    await page.locator("#packSection").selectOption("review");
    assert.equal(await page.locator("#packRows article").count(),19);
    assert.equal(await page.evaluate(()=>localStorage.length),initial);
   }
   assert.equal(outside,0);assert.deepEqual(errs,[]);
   console.log("PASS width "+width+"; preview, filtering, answers, calculator, invalid file, no network/storage");
   await ctx.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
