const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(process.env.BIOMEDAPP_ROOT || path.join(__dirname, ".."));
const origin = "http://biomed-navigation-fixture.invalid";
const routes = [0, 14, 12, 3, 1, 2, 13, 11, 5, 7, 6];
const hints = ["biomedThemeToggleBtn", "openLearningHubBtn", "openQuizBankBtn", "smartHelperQuickBtn", "openAnalyticsUnivBtn"];
const mime = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
const expectedHeadings = {
  0: "الرئيسية", 14: "أقسام الطب الحياتي", 12: "موسوعة الأجهزة الطبية", 1: "المستشفى الافتراضي", 2: "المختبرات الهندسية",
  13: "مصنع الأطراف الصناعية", 7: "المشاريع والابتكارات", 11: "القاعات الدراسية",
  6: "شبكة الجامعات العربية", 3: "المكتبة العلمية", 5: "حقيبة الطالب"
};

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--no-sandbox", "--single-process", "--disable-background-networking", "--disable-dev-shm-usage"] });
  const context = await browser.newContext({serviceWorkers: "block"});
  const page = await context.newPage();
  page.setDefaultTimeout(3500);
  const errors = [];
  let blocked = 0;
  let failed = 0;
  let passed = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  // Serve local bytes through an intercepted fake origin; do not start a server or let any request reach the network.
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) { blocked++; return route.abort(); }
    const file = path.resolve(root, url.pathname === "/" ? "index.html" : "." + url.pathname);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile())
      return route.fulfill({status: 404, body: "Not a local fixture asset"});
    const type = mime[path.extname(file)] || "application/octet-stream";
    return route.fulfill({status: 200, path: file, contentType: type + (/^(text|application)/.test(type) ? "; charset=utf-8" : "")});
  });
  async function run(label, fn) {
    try { await fn(); passed++; console.log("PASS", label); }
    catch (e) { failed++; console.error("FAIL", label, String(e?.message || e).split("\n")[0]); }
  }
  async function start(width) {
    await page.setViewportSize({width, height: 850});
    await page.goto(origin + "/", {waitUntil: "domcontentloaded"});
    if (await page.locator("#bioWelcome").isVisible()) {
      const guest = page.getByRole("button", {name: "التصفح كزائر", exact: true});
      if (await guest.isVisible()) await guest.click();
      const skip = page.getByRole("button", {name: "تخطي الجولة", exact: true});
      if (await skip.isVisible()) await skip.click();
      const mission = page.getByRole("button", {name: "قراءة كلمة النظام", exact: true});
      if (await mission.isVisible()) await mission.click();
      const home = page.getByRole("button", {name: "الانتقال إلى الرئيسية", exact: true});
      if (await home.isVisible()) await home.click();
    }
    const skipOverlay = page.locator("#guestTeamJoinOverlay").getByRole("button", {name: /تخطي/});
    if (await skipOverlay.isVisible()) await skipOverlay.click();
    await page.locator("#bioAtlas").waitFor({state: "visible"});
  }
  async function drawer() {
    const open = page.locator("#drawerBackdrop.open");
    if (!await open.isVisible()) await page.getByRole("button", {name:"القائمة", exact:true}).click();
    await open.waitFor({state:"visible"});
  }
  async function go(id) {
    await drawer();
    await page.locator("#mainRoutes [data-route=" + JSON.stringify(String(id)) + "]").click();
    await page.locator("#homeSection[data-atlas-page=" + JSON.stringify(String(id)) + "]").waitFor({state:"visible"});
    const heading = page.locator("#bioAtlas article h2").first();
    assert.ok((await heading.innerText()).includes(expectedHeadings[id]), "Expected section heading for " + id);
    assert.equal(await page.locator("#drawerBackdrop.open").count(), 0);
  }

  try{
   for(const width of [360,390,820,1280]){
    await start(width);
    for(const mode of ['day','night']){
     await page.evaluate(mode=>{document.body.classList.toggle('dark-mode',mode==='night');document.documentElement.dataset.theme=mode==='night'?'dark':'light';},mode);
     await drawer();
     const mark=page.locator('#drawerBackdrop .drawer-brand img');await mark.evaluate(el=>el.decode());
     const x=await mark.evaluate(el=>{const a=el.getBoundingClientRect(),b=el.parentElement.getBoundingClientRect();return [el.naturalWidth,el.naturalHeight,a.width,a.height,b.width,b.height]});
     assert.deepEqual(x.slice(0,2),[1080,390]);
     assert.ok(Math.abs(x[2]/x[3]-1080/390)<.07);
     assert.ok(Math.abs(x[2]-x[4])<=3&&Math.abs(x[3]-x[5])<=3);
     assert.ok(await page.getByRole('button',{name:'إغلاق القائمة',exact:true}).isVisible());
     assert.ok((await page.locator('#mainRoutes button').count())>=10);
     if(width===390&&mode==='day')await page.locator('#drawerBackdrop .drawer-head').screenshot({path:'/tmp/biomed-banner-mobile-fit.png',animations:'disabled'});
     await page.keyboard.press('Escape');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS '+width+' banner fills drawer without crop, navigation/close preserved in both themes');
   }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
