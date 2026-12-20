const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

const wards = [
  ["الطوارئ", "جهاز الشفط", /وجود القناة/],
  ["العمليات", "مصباح العمليات", /الحدث مثبت/],
  ["العناية المركزة", "مضخة التسريب", /الإزاحة موجودة/],
  ["التصوير الطبي", "كاشف الأشعة الرقمي", /القيم الخام متطابقة/],
  ["المختبرات الطبية", "المطياف الضوئي", /المشكلة تظهر عند التصدير/],
  ["غسيل الكلى", "ميزان السوائل", /قد يختلف الرقم/],
  ["ورشة الهندسة الطبية", "مسجل الحرارة", /معرّف العنصر واحد/],
  ["التأهيل", "طرف علوي صناعي", /موضع الإسقاط/],
];

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, "../tools/serve-unified-preview.cjs")],
    { env: { ...process.env, BIOMED_PREVIEW_PORT: "0" } });
  let browser;
  try {
    const addr = await new Promise((resolve, reject) => {
      let out = "";
      const timer = setTimeout(() => reject(Error("Loopback preview did not start")), 6000);
      server.on("exit", () => { clearTimeout(timer); reject(Error("Loopback preview exited")); });
      server.on("error", reject);
      server.stdout.on("data", (chunk) => {
        out += chunk;
        const match = out.match(/http:\/\/127\.0\.0\.1:\d+\//);
        if (match) { clearTimeout(timer); resolve(match[0]); }
      });
    });
    const origin = new URL(addr).origin;
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ["--no-sandbox", "--disable-background-networking", "--proxy-server=http://127.0.0.1:9", "--proxy-bypass-list=localhost;127.0.0.1"],
    });
    for (const width of [390, 820, 1200]) {
      const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: "block" });
      const errors = [], writes = [];
      let external = 0;
      await context.route("**/*", (route) => {
        const request = route.request();
        if (request.method() !== "GET") writes.push(request.method());
        if (new URL(request.url()).origin !== origin) { external++; return route.abort(); }
        return route.continue();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(4500);
      page.on("pageerror", e => errors.push(e.message));
      await page.goto(addr);
      const button = name => page.getByRole("button", { name, exact: true });
      await button("التصفح كزائر").click();
      await button("تخطي الجولة").click();
      await button("قراءة كلمة النظام").click();
      await button("الانتقال إلى الرئيسية").click();
      await button("القائمة").click();
      await page.locator('#mainRoutes [data-route="1"]').click();
      assert.equal(await page.locator('#bioAtlas article button[aria-label*="، عدد الأجهزة "]').count(), wards.length);
      const externalBefore = external;
      for (const [i, [ward, existingDevice, explanation]] of wards.entries()) {
        const wardButton = page.getByRole("button", { name: new RegExp("^" + ward + "، عدد الأجهزة ") });
        await wardButton.click();
        const exercise = page.locator("[data-ward-exercise]");
        assert.equal(await exercise.getAttribute("data-ward-exercise"), ward);
        assert.match(await exercise.innerText(), /ببيانات خيالية/);
        const choices = exercise.locator(".tiles button");
        const result = exercise.locator("output");
        assert.equal(await result.innerText(), "");
        const right = i % 2 === 0 ? 1 : 0;
        await choices.nth(1 - right).press("Enter");
        assert.equal(await result.getAttribute("data-outcome"), "retry");
        await choices.nth(right).click();
        assert.equal(await result.getAttribute("data-outcome"), "supported");
        assert.match(await result.innerText(), explanation);
        await exercise.getByRole("button", { name: "إعادة التمرين", exact: true }).click();
        assert.equal(await result.innerText(), "");
        assert.equal(await result.getAttribute("data-outcome"), null);
        assert.equal(await choices.first().evaluate(el => el === document.activeElement), true);
        await button(existingDevice).click();
        assert.match(await page.locator("#bioAtlas .lesson").innerText(), /محاكاة عطل تعليمية/);
        assert.equal(await exercise.count(), 0);
        console.log("PASS", width, ward, "evidence, retry, feedback, reset, existing device");
      }
      assert.equal(external, externalBefore);
      assert.deepEqual(writes, []);
      assert.deepEqual(errors, []);
      await context.close();
    }
    console.log("24/24 ward workflows across phone, tablet, desktop");
  } finally { if (browser) await browser.close(); server.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
