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
  try {
    for (const width of [390, 820, 1200]) {
      const priorErrors = errors.length;
      await start(width);
      const shortcuts = await page.evaluate(ids => Object.fromEntries(ids.map(id => [id, !!document.getElementById(id)])), hints);
      console.log("INFO", width, "home shortcut presence (diagnostic):", JSON.stringify(shortcuts));
      await run(width + " guest sees exactly the public main routes", async () => {
        await drawer();
        const ids = await page.locator("#mainRoutes [data-route]").evaluateAll(bs => bs.map(b => Number(b.dataset.route)));
        assert.deepEqual(ids, routes);
        assert.deepEqual(await page.locator('#mainRoutes .bioNavLabel').allTextContents(),["المعرفة والمراجع","المحاكاة والتطبيق","الدراسة والمشاركة"]);
        assert.equal(await page.locator('#bioAtlas > nav').isVisible(),width>720);
        await page.keyboard.press("Escape");
        assert.equal(await page.locator("#drawerBackdrop.open").count(), 0);
        assert.equal(await page.getByRole("button",{name:"القائمة",exact:true}).evaluate(el => el === document.activeElement), true);
      });
      await run(width + " proposal and legacy actions in both themes", async () => {
        for(let i=0;i<2;i++){
          await drawer();
          const group=page.locator("#drawerBackdrop .drawer-contribute");
          await group.getByText("المساهمات العلمية").waitFor();
          const details=page.locator("#drawerBackdrop details").filter({has:page.locator(".drawer-items")});
          if(await details.getAttribute("open")===null)await details.locator("summary").click();
          const proposal=group.getByRole("button",{name:"إرسال مقترح / مسودة"});
          const legacy=page.locator('#drawerBackdrop button[onclick="toggleThemeMode()"]');
          const modern=page.locator('#mainRoutes [data-route="12"]');
          const row=e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).borderRadius,e.getBoundingClientRect().height];
          await page.mouse.move(0,0);
          const a=await legacy.evaluate(row),b=await modern.evaluate(row);
          assert.deepEqual(a.slice(0,2),b.slice(0,2),JSON.stringify({a,b}));
          assert.ok(a[2]>=44&&b[2]>=44);
          await proposal.click();
          assert.equal(await page.locator("#drawerBackdrop.open").count(),0);
          const modal=page.getByRole("dialog",{name:"إرسال مقترح أو مسودة للمراجعة العلمية"});
          await modal.waitFor();
          const title=modal.getByLabel(/اسم الجهاز أو المقترح/);
          await title.fill("اقتراح تعليمي تجريبي");
          assert.equal(await title.inputValue(),"اقتراح تعليمي تجريبي");
          await title.clear();
          await modal.getByRole("button",{name:"إرسال للمراجعة"}).click();
          assert.match(await page.locator("#toastBanner").innerText(),/اسم الجهاز أو المقترح مطلوب/);
          await modal.getByRole("button",{name:"إلغاء"}).click();
          await modal.waitFor({state:"hidden"});
          await drawer();
          await page.locator('#drawerBackdrop button[onclick="toggleThemeMode()"]').click();
        }
      });
      for (const id of routes) await run(width + " opens route " + id + " " + expectedHeadings[id], async () => {
        await go(id);
        if (id === 11) assert.match(await page.locator("#bioAtlas article").innerText(), /سجّل الدخول للانضمام/);
      });
      await run(width + " search opens a matching device lesson and Escape clears results", async () => {
        await go(0);
        const query = page.locator("#atlasSearch input");
        await query.fill("مضخة التسريب");
        await page.locator("#atlasSearch button").filter({hasText:"مضخة التسريب"}).first().waitFor();
        await query.press("Enter");
        await page.locator('#homeSection[data-atlas-page="12"]').waitFor();
        assert.match(await page.locator("#bioAtlas article").innerText(), /تضغط بكرات/);
        await go(0);
        await query.fill("مضخة التسريب");
        await query.press("Escape");
        assert.equal(await query.inputValue(), "");
        assert.equal(await page.locator("#atlasSearch button").count(), 0);
      });
      await run(width + " library opens dictionary and filters a local term", async () => {
        await go(3);
        await page.locator('#bioAtlas [data-legacy="DictionarySection"]').click();
        await page.locator('#dictionarySection').waitFor();
        const list = page.locator("#dictionaryListBox");
        assert.match(await list.innerText(), /ECG/i);
        await page.locator("#dictSearchInput").fill("ECG");
        assert.match(await list.innerText(), /ECG/i);
        await page.locator("#dictSearchInput").fill("nonexistent-navigation-fixture-term");
        assert.doesNotMatch(await list.innerText(), /ECG/i);
        await page.locator('#dictionarySection button[aria-label="للخلف"]').click();
        await page.locator("#homeSection").waitFor();
      });
      await run(width + " account controls and blank validation in both themes", async () => {
        for(let i=0;i<2;i++){
          await page.getByRole("button",{name:"الحساب والملف الشخصي",exact:true}).click();
          const modal=page.getByRole("dialog",{name:"الحساب وإعدادات الملف الشخصي"});
          await modal.waitFor();
          const layout=await modal.evaluate(e=>[e.getBoundingClientRect().width,innerWidth,getComputedStyle(e.querySelector(".account-nav")).gridTemplateColumns.split(" ").length]);
          assert.ok(layout[0]<=layout[1]);assert.equal(layout[2],width<=560?2:4);
          const validate=async (selector,match)=>{
            const alert=page.waitForEvent("dialog").then(async d=>{try{assert.match(d.message(),match);}finally{await d.dismiss();}});
            await Promise.all([alert,modal.locator(selector).click()]);
          };
          await modal.locator("#tabBtnLogin").click();
          await validate('#accTabLogin button[onclick="loginWithAccount()"]',/بريد إلكتروني صحيح/);
          await modal.locator("#tabBtnRegister").click();
          await validate('#accTabRegister button[onclick="registerNewAccount()"]',/تعبئة الاسم الكامل/);
          await modal.locator("#tabBtnRecover").click();
          await validate('#recoverEmailRequestBox button[onclick="recoverAccountPassword()"]',/بريد إلكتروني صحيح مسجل/);
          assert.equal(await modal.locator("#resetPasswordBox").isVisible(),false);
          await modal.locator("#tabBtnProfile").click();
          await modal.locator("#accTabProfile").waitFor();
          assert.equal(await modal.locator("#profEmailInput").getAttribute("readonly"),"");
          await modal.getByRole("button",{name:"إغلاق نافذة الحساب",exact:true}).click();
          await modal.waitFor({state:"hidden"});
          await drawer();
          const details=page.locator("#drawerBackdrop details").filter({has:page.locator(".drawer-items")});
          if(await details.getAttribute("open")===null)await details.locator("summary").click();
          const before=await page.locator("html").getAttribute("data-theme");
          await page.locator('#drawerBackdrop button[onclick="toggleThemeMode()"]').click();
          assert.notEqual(await page.locator("html").getAttribute("data-theme"),before);
          await page.keyboard.press("Escape");
        }
      });
      await run(width + " university route opens the public team section and returns", async () => {
        await go(6);
        const community = page.getByRole("button",{name:"المجتمع الأكاديمي",exact:true});
        await community.click();
        await page.locator('#homeSection[data-atlas-page="9"]').waitFor();
        await page.locator('#bioAtlas [data-legacy="TeamHub"]').click();
        await page.locator("#teamHubSection").waitFor();
        await drawer();
        await page.keyboard.press("Escape");
        assert.equal(await page.locator("#drawerBackdrop.open").count(), 0);
      });
      await run(width + " theme is changed through settings and restored after reload", async () => {
        await go(0);
        const settings = page.locator("#bioAtlas").getByRole("button",{name:"الإعدادات",exact:true});
        await settings.click();
        const dialog = page.locator("#bioWelcome");
        const before = await page.locator("html").getAttribute("data-theme");
        await dialog.getByRole("button",{name:before==="dark"?"الوضع النهاري":"الوضع الليلي",exact:true}).click();
        const after = before === "dark" ? "light" : "dark";
        assert.equal(await page.locator("html").getAttribute("data-theme"), after);
        await start(width);
        assert.equal(await page.locator("html").getAttribute("data-theme"), after);
      });
      await run(width + " sampling twins opens from the lab and returns", async () => {
        await go(2);
        await page.getByRole("button",{name:"مختبر توأم العينات",exact:true}).click();
        await page.waitForURL(origin+"/sampling-twins-lab.html");
        await page.locator("#prediction").selectOption("a");
        await page.locator("#check").click();
        assert.match(await page.locator("#feedback").innerText(),/توقّع مطابق/);
        await page.getByRole("link",{name:"العودة إلى المختبرات الهندسية"}).click();
        await page.locator('#homeSection[data-atlas-page="2"]').waitFor();
      });
      await run(width + " quantizer opens from the lab and returns", async () => {
        await go(2);
        await page.getByRole("button",{name:"مختبر التكميم والقصّ",exact:true}).click();
        await page.waitForURL(origin+"/quantizer-range-lab.html");
        await page.locator("#outside").click();
        await page.locator("#predict").selectOption("b");
        await page.locator("#check").click();
        assert.match(await page.locator("#verdict").innerText(),/توقّع مطابق/);
        await page.getByRole("link",{name:"العودة إلى المختبرات الهندسية"}).click();
        await page.locator('#homeSection[data-atlas-page="2"]').waitFor();
      });
      await run(width+" academy drawer, keyboard progress, and refusal on failed storage",async()=>{
        await drawer();const entry=page.locator("#openLearningHubBtn");
        const details=page.locator("#drawerBackdrop details").filter({has:entry});
        if(!(await entry.isVisible()))await details.locator("summary").first().click();
        await entry.click();
        const modal=page.getByRole("dialog",{name:/المسارات التعليمية/});await modal.waitFor();
        assert.match(await modal.locator("#academyLocalContext").innerText(),/لا يُزامن للخادم/);
        const first=modal.locator('[data-track-lesson="track_devices_0"]');
        await modal.locator('[data-next-lesson="track_devices_0"]').click();
        assert.equal(await first.evaluate(e=>e===document.activeElement),true);
        await first.press("Space");assert.equal(await first.isChecked(),true);
        assert.equal(await first.evaluate(e=>e===document.activeElement),true);
        assert.equal(await modal.locator("progress").first().evaluate(e=>e.value),1);
        await modal.locator('[data-next-lesson="track_devices_1"]').click();
        const next=modal.locator('[data-track-lesson="track_devices_1"]');
        assert.equal(await next.evaluate(e=>e===document.activeElement),true);
        await page.evaluate(()=>{window.__academyTestSetter=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith("biomedapp_tracks_progress_v2:"))throw Error("fixture quota");return window.__academyTestSetter.call(this,k,v);};});
        try{
          await next.press("Space");assert.equal(await next.isChecked(),false);
          assert.match(await modal.locator("#academyLocalContext").innerText(),/تعذّر.*حفظ/);
        }finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__academyTestSetter;delete window.__academyTestSetter;});}
        await modal.getByRole("button",{name:"✕",exact:true}).click();
        await page.reload();await drawer();if(!await entry.isVisible())await details.locator("summary").first().click();await entry.click();
        assert.ok(await first.isChecked());
        await page.evaluate(()=>localStorage.removeItem("biomedapp_tracks_progress_v2:guest"));
        await modal.getByRole("button",{name:"✕",exact:true}).click();
        await go(13);assert.ok(await page.getByRole("button",{name:"فتح مصنع الأطراف التفاعلي",exact:true}).isVisible());
        await go(0);
      });
      await run(width + " load-balance lab opens from the factory directory and factory page", async () => {
        await go(13);
        const launch=page.getByRole("button",{name:"مختبر توزيع الحمل",exact:true});
        await launch.click();
        await page.waitForURL(origin+"/prosthetics-load-balance-lab.html");
        await page.getByRole("heading",{level:1}).waitFor({state:"visible"});
        await page.goBack();
        await go(13);
        await page.getByRole("button",{name:"فتح مصنع الأطراف التفاعلي",exact:true}).click();
        await page.waitForURL(origin+"/prosthetics-factory.html");
        await page.getByRole("link",{name:"تجربة توزيع الحمل",exact:true}).click();
        await page.waitForURL(origin+"/prosthetics-load-balance-lab.html");
        await page.getByRole("heading",{level:1}).waitFor({state:"visible"});
        await start(width);
      });
      await run(width+" project evidence lab opens from projects and university network",async()=>{
        for(const i of [7,6]){
          await go(i);
          await page.getByRole("button",{name:"مختبر تدقيق أدلة المشروع",exact:true}).click();
          await page.waitForURL(origin+"/project-evidence-lab.html");
          await page.getByRole("heading",{level:1}).waitFor();
          await start(width);
        }
      });
      await run(width+" common noise exercise opens from engineering labs",async()=>{
        await go(2);
        await page.getByRole("button",{name:"مختبر الضوضاء المشتركة",exact:true}).click();
        await page.waitForURL(origin+"/common-mode-noise-lab.html");
        await page.getByRole("heading",{level:1}).waitFor({state:"visible"});
        await start(width);
      });
      await run(width + " standalone sections, dashboard art, and preserved device catalog", async () => {
        await go(0);
        const hero=page.locator('.bioHero'), tiles=page.locator('article>.bioDashboard');
        await hero.waitFor();
        await hero.locator('img').evaluate(e=>e.decode());
        assert.equal(await page.locator("#bioArchive").isVisible(),false);
        assert.equal(await tiles.evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),width===390?2:3);
        const ids=await tiles.locator('button[data-home-route]').evaluateAll(bs=>bs.map(b=>b.dataset.homeRoute));
        assert.ok(ids.length>=9);assert.equal(new Set(ids).size,ids.length);assert.ok(ids.includes('11'));
        assert.deepEqual(await tiles.locator('.bioShelfLabel').allTextContents(),["المعرفة والمراجع","المحاكاة والتطبيق","الدراسة والمشاركة"]);
        assert.equal(await page.locator('#globalSearchInput').isVisible(),false);
        assert.equal(await page.locator('#bioAtlas .toolFind').isVisible(),false);
        const explore=hero.getByRole('button',{name:'استكشف الأقسام'});
        await explore.click();assert.equal(await tiles.locator('.bioShelfLabel').first().evaluate(h=>h===document.activeElement),true);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
        await tiles.locator('button[data-home-route="14"]').click();
        await page.locator('#homeSection[data-atlas-page="14"]').waitFor();
        await page.locator("#bioAtlas article>#bioArchive").waitFor();
        assert.equal(await hero.isVisible(),false);
        assert.equal(await page.locator("#departmentsGrid").count(),1);
        const category=page.locator("#departmentsGrid .dept-card").first();
        const title=await category.locator("h3").innerText();
        await category.focus();await page.keyboard.press("Enter");
        assert.equal(await page.locator('#bioBranchPractice details').count(),5);
        await page.locator("#branchSection").waitFor();
        assert.equal(await page.locator("#branchPageTitle").innerText(),title);
        await page.locator("#bioArchiveReturn").click();
        await page.locator("#bioArchive").waitFor();
        await go(12);
        assert.equal(await page.locator("#bioArchive").isVisible(),false);
        assert.ok(await page.locator("#bioAtlas button[data-search]").count()>=29);
        await page.goto(origin+"/index.html#area=medical-devices&topic=archive");
        await page.locator("#bioArchive").waitFor();
        assert.equal(new URL(page.url()).hash,"#area=biomedical-sections");
        await go(1);
        assert.equal(await page.locator("#bioArchive").isVisible(),false);
      });
      await run(width + " navigation raised no uncaught browser errors", () => assert.deepEqual(errors.slice(priorErrors), []));
    }
    console.log("TOTAL", passed + failed, "; PASSED", passed, "; FAILED", failed, "; BLOCKED NON-FIXTURE REQUESTS", blocked);
  } finally { await browser.close(); }
  if (failed) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
