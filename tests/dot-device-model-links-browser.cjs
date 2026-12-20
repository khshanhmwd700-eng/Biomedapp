const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

const root = path.resolve(process.env.BIOMEDAPP_ROOT || path.join(__dirname, ".."));
const server = spawn(process.execPath, [path.join(root, "tools/serve-unified-preview.cjs")], {
  env: { ...process.env, BIOMED_PREVIEW_PORT: "0" }
});
function localURL() {
  return new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(Error("Loopback preview did not start")), 5000);
    server.stdout.on("data", data => {
      output += data;
      const m = output.match(/http:\/\/127\.0\.0\.1:\d+\//);
      if (m) { clearTimeout(timer); resolve(m[0]); }
    });
    server.once("error", e => { clearTimeout(timer); reject(e); });
    server.once("exit", code => { clearTimeout(timer); reject(Error("Preview exited: " + code)); });
  });
}
(async () => {
  let browser;
  try {
    const base = await localURL(), origin = new URL(base).origin;
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ["--no-sandbox", "--single-process", "--disable-background-networking", "--disable-dev-shm-usage",
        "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
    });
    const context = await browser.newContext({ serviceWorkers: "block" });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const outside = [], errors = [];
    await context.route("**/*", route => {
      if (new URL(route.request().url()).origin !== origin) {
        outside.push(route.request().url());
        return route.abort();
      }
      return route.continue();
    });
    page.on("pageerror", e => errors.push(e.message));

    async function readyHome(){
      await page.locator("#bioAtlas").waitFor();
      const welcome=page.locator("#bioWelcome");
      if(await welcome.isVisible()){
        for(const title of ["التصفح كزائر","تخطي الجولة","قراءة كلمة النظام","الانتقال إلى الرئيسية"]){
          const next=welcome.getByRole("button",{name:title,exact:true});
          if(await next.isVisible())await next.click();
        }
      }
      const skip=page.locator("#guestTeamJoinOverlay").getByRole("button",{name:/تخطي/});
      if(await skip.isVisible())await skip.click();
    }
    async function openAtlas(section) {
      await page.getByRole("button",{name:"القائمة",exact:true}).click();
      await page.locator('#mainRoutes [data-route="'+section+'"]').click();
      await page.locator('#homeSection[data-atlas-page="'+section+'"]').waitFor();
    }
    async function expectLab(title) {
      await page.locator("#viewport3d canvas").waitFor();
      await page.locator("#labStatus").waitFor({state:"hidden"});
      assert.match(await page.locator("#activeDeviceTitle").innerText(),title);
    }
    const atlas=page.locator("#bioAtlas"), link=atlas.getByRole("link",{name:"افتح نموذج هذا الجهاز ثلاثي الأبعاد"});
    for(const [width,section,source,card,id,title] of [
      [390,1,"hospital","مقياس التأكسج النبضي","demo-fingertip-oximeter",/مقياس تأكسج الإصبع/],
      [1200,12,"catalog","مراقب العلامات الحيوية","demo-hospital-monitor",/مراقبة العلامات الحيوية/]
    ]){
      await page.setViewportSize({width,height:860});
      await page.goto(base+"index.html");
      await readyHome();
      await openAtlas(section);
      if(section===1)await atlas.getByRole("button",{name:/^الطوارئ، عدد الأجهزة/}).click();
      await atlas.getByRole("button",{name:card,exact:true}).click();
      assert.equal(await link.getAttribute("href"),"./lab3d.html#model="+id+"&from="+source);
      await link.click();
      await page.waitForURL(base+"lab3d.html#model="+id+"&from="+source);
      await expectLab(title);
      assert.equal(await page.locator("#assemblyPctText").innerText(),"0%");
      await page.getByRole("button",{name:/تركيب الجزء التالي/}).click();
      assert.equal(await page.locator("#assemblyPctText").innerText(),"25%");
      await page.getByRole("button",{name:"تجميع الجهاز بالكامل",exact:true}).click();
      assert.equal(await page.locator("#assemblyPctText").innerText(),"100%");
      await page.getByRole("button",{name:"إعادة الأجزاء للرف",exact:true}).click();
      assert.equal(await page.locator("#assemblyPctText").innerText(),"0%");
      await page.getByRole("link",{name:/العودة إلى بطاقة الجهاز/}).click();
      await page.waitForURL(base+"index.html#device3d="+id+"&origin3d="+source);
      await page.locator('#homeSection[data-atlas-page="'+section+'"]').waitFor();
      await link.waitFor();
      assert.match(await atlas.locator("h3").filter({hasText:card}).first().innerText(),new RegExp(card));
      assert.equal(await link.getAttribute("href"),"./lab3d.html#model="+id+"&from="+source);
      console.log("PASS",width,source,"card deep link, exact model WebGL and assembly, return to originating card");
    }
    await page.goto(base+"lab3d.html#model=unknown&from=hospital");
    await expectLab(/مراقبة العلامات الحيوية/);
    assert.equal(await page.locator("#backToAtlas").getAttribute("href"),"./index.html");
    await page.goto(base+"lab3d.html");
    await expectLab(/مراقبة العلامات الحيوية/);
    assert.equal(await page.locator("#backToAtlas").getAttribute("href"),"./index.html");
    await page.goto(base+"index.html#device3d=unknown&origin3d=hospital");
    await page.locator('#homeSection[data-atlas-page="0"]').waitFor();
    assert.equal(await link.count(),0);
    assert.deepEqual(outside,[]);
    assert.deepEqual(errors,[]);
    console.log("PASS old and unknown lab links keep normal defaults; unknown return selects home; no outside requests or page errors");
  } finally {
    if(browser)await browser.close();
    server.kill();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
