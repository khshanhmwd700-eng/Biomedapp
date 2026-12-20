const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

const root = path.resolve(process.env.BIOMEDAPP_ROOT || path.join(__dirname, ".."));
const server = spawn(process.execPath, [path.join(root, "tools/serve-unified-preview.cjs")], {
  env: { ...process.env, BIOMED_PREVIEW_PORT: "0" }
});
const studentId = "00000000-0000-0000-0000-000000000123";
const localURL = () => new Promise((resolve, reject) => {
  let output = "";
  const timer = setTimeout(() => reject(Error("Preview did not start")), 5000);
  server.stdout.on("data", data => {
    output += data;
    const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//);
    if (match) { clearTimeout(timer); resolve(match[0]); }
  });
  server.once("error", e => { clearTimeout(timer); reject(e); });
  server.once("exit", code => { clearTimeout(timer); reject(Error("Preview exited: " + code)); });
});
(async () => {
  let browser;
  try {
    const base = await localURL(), origin = new URL(base).origin;
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ["--no-sandbox", "--single-process", "--disable-background-networking", "--disable-dev-shm-usage"]
    });
    const context = await browser.newContext({ serviceWorkers:"block", acceptDownloads:true, viewport:{width:390,height:860} });
    await context.addInitScript(id => {
      // Entirely fictional in-page data adapter, no credentials or Auth backend.
      const user={id,email:"student@example.invalid",user_metadata:{full_name:"Fictional Student"}};
      const profile={...user,full_name:"Fictional Student",role:"student",is_active:true,is_suspended:false};
      const record={
        id:"bag-sample",author:id,section:"5",kind:"personal",state:"private",title:"Fictional Bag Note",
        body:"Fixture only",updated:"2026-12-20T10:00:00Z",
        meta:{category:"مادة",file:"data:application/pdf;base64,JVBERg==",filename:"fixture.pdf"}
      };
      const classroom={id:"room-fixture",author:id,section:"11",kind:"room",state:"private",title:"Fictional Classroom",body:"Not in Bag",meta:{}};
      window.__bagWrites=[];
      window.__bagCalls=[];
      const ready=data=>({data,error:null});
      window.__bagFixture={
        auth:{getUser:async()=>ready({user}),getSession:async()=>ready({session:{user}}),onAuthStateChange(){}},
        from(table){
          const finish=()=>ready(table==="bio_items"?[record,classroom]:[]);
          const q={then(ok,no){return Promise.resolve(finish()).then(ok,no);},maybeSingle:async()=>ready(table==="profiles"?profile:null)};
          for(const name of ["select","eq","is","in","order","limit","update","upsert"])q[name]=()=>q;
          return q;
        },
        async rpc(name,input){
          window.__bagCalls.push(name);
          if(name==="bio_rank")return ready("student");
          if(name==="bio_save"){window.__bagWrites.push(input.payload);return ready("saved-fixture");}
          if(name==="bio_rights")return ready({"5":{view:true,add:true}});
          return ready([]);
        }
      };
      localStorage.setItem("biomed.v3.intro."+id,"1");
    },studentId);
    const outside=[];
    await context.route("**/*", async route => {
      const url=new URL(route.request().url());
      if(url.origin!==origin){outside.push(url.href);return route.abort();}
      if(url.pathname!=="/js/config.js")return route.continue();
      const response=await route.fetch();
      const sanitized=await response.text();
      const source=sanitized.replace(/const sbClient = \(window\.supabase[\s\S]*?\n {2}: null;/, "const sbClient = window.__bagFixture;");
      assert.notEqual(source,sanitized,"expected fixture injection point");
      return route.fulfill({response,body:source});
    });
    const page=await context.newPage();
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto(base+"index.html");
    const skip=page.locator("#guestTeamJoinOverlay").getByRole("button",{name:/تخطي/});
    if(await skip.isVisible())await skip.click();
    const settings=page.locator("#bioAtlas").getByRole("button",{name:"الإعدادات",exact:true});
    await settings.click();
    const dialog=page.locator("#bioWelcome");
    await dialog.getByRole("button",{name:"نسخة حقيبتي",exact:true}).click();
    const intro=await dialog.innerText();
    assert.match(intro,/سجلات حقيبتك الخاصة المحمّلة حالياً فقط/);
    assert.match(intro,/قد تشمل مرفقات مضمنة في هذه السجلات/);
    assert.match(intro,/لا تشمل القاعات الدراسية أو الحسابات أو الملفات المخزّنة خارج سجلات الحقيبة/);
    assert.match(intro,/غير مشفّرة/);

    const downloaded=page.waitForEvent("download");
    await dialog.getByRole("button",{name:/تنزيل نسخة الحقيبة/}).click();
    const download=await downloaded;
    const packet=JSON.parse(fs.readFileSync(await download.path(),"utf8"));
    assert.equal(packet.owner,studentId);
    assert.deepEqual(packet.items.map(row=>row.title),["Fictional Bag Note"]);
    assert.equal(packet.items[0].meta.filename,"fixture.pdf");
    assert.match(packet.items[0].meta.file,/^data:application\/pdf/);
    const input=dialog.getByLabel("استعادة سجلات الحقيبة من ملف JSON");
    await input.setInputFiles({name:"bag-fixture.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({
      version:1,owner:studentId,items:[{title:"Synthetic restore",body:"No real data",meta:{category:"مادة"}}]
    }))});
    await dialog.getByRole("button",{name:"تأكيد استعادة سجلات الحقيبة",exact:true}).click();
    await dialog.getByText("استُعيد 1 من 1 من سجلات الحقيبة.",{exact:true}).waitFor();
    const saved=await page.evaluate(()=>window.__bagWrites);
    assert.deepEqual(saved.map(x=>[x.section,x.kind,x.state,x.title]),[["5","personal","private","Synthetic restore"]]);
    assert.equal(await page.evaluate(()=>window.__bagCalls.includes("bio_learning")),false);
    assert.deepEqual(outside,[]);
    assert.deepEqual(errors,[]);
    console.log("PASS actual Settings → My Bag scope wording, download excludes Classroom and retains embedded Bag attachments, local mocked restore notices, zero external requests");
  } finally {
    if(browser)await browser.close();
    server.kill();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
