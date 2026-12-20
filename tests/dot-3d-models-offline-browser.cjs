const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

const root = path.resolve(process.env.BIOMEDAPP_ROOT || path.join(__dirname, ".."));
const expectedHash = "3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6";
const server = spawn(process.execPath, [path.join(root, "tools/serve-unified-preview.cjs")], {
  env: { ...process.env, BIOMED_PREVIEW_PORT: "0" }
});
async function localURL() {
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
    const base = await localURL();
    const moduleURL = base + "vendor/three/three.module.min.js";
    const expectedOrigin = new URL(base).origin;
    const r = await fetch(moduleURL);
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-type"), /javascript/);
    assert.equal(createHash("sha256").update(Buffer.from(await r.arrayBuffer())).digest("hex"), expectedHash);
    assert.match(await (await fetch(base + "vendor/three/LICENSE.txt")).text(), /MIT License/);
    const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
    assert.match(sw, /"\.\/vendor\/three\/three\.module\.min\.js"/);

    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ["--no-sandbox", "--single-process", "--disable-background-networking", "--disable-dev-shm-usage",
        "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
    });
    const context = await browser.newContext({ serviceWorkers: "block" });
    const page = await context.newPage();
    const outside = [], pageErrors = [];
    await context.route("**/*", route => {
      if (new URL(route.request().url()).origin !== expectedOrigin) {
        outside.push(route.request().url());
        return route.abort();
      }
      return route.continue();
    });
    page.on("pageerror", e => pageErrors.push(e.message));
    for (const width of [390, 1200]) {
      await page.setViewportSize({ width, height: 860 });
      const moduleSeen = page.waitForResponse(response => response.url() === moduleURL && response.ok());
      await page.goto(base + "lab3d.html");
      await moduleSeen;
      const canvas = page.locator("#viewport3d canvas");
      await canvas.waitFor({ state: "visible" });
      await page.locator("#labStatus").waitFor({ state: "hidden" });
      const shelf = page.locator("#deviceShelf");
      assert.equal(await shelf.getByRole("button").count(), 2);
      assert.match(await page.locator("#activeDeviceTitle").innerText(), /مراقبة العلامات الحيوية/);
      await page.getByRole("button", {name: /تركيب الجزء التالي/}).click();
      assert.equal(await page.locator("#assemblyPctText").innerText(), "25%");
      await shelf.getByRole("button", {name: /مقياس تأكسج الإصبع/}).click();
      assert.match(await page.locator("#schematicNotice").innerText(), /تعليمية أصلية مبسّطة/);
      assert.match(await page.locator("#activeDeviceTitle").innerText(), /مجسّم تعليمي أصلي/);
      assert.equal(await page.locator("#partsTray button").count(), 4);
      assert.equal(await page.locator("#deleteDeviceBtn").isVisible(), false);
      assert.equal(await page.locator("#assemblyPctText").innerText(), "0%");
      await page.locator("#partsTray").getByRole("button", {name: /وحدة الحساس الضوئي/}).click();
      assert.equal(await page.locator("#assemblyPctText").innerText(), "25%");
      assert.match(await page.locator("#detailPartRole").innerText(), /لا يقيس التأكسج/);
      await page.getByRole("button", {name: "تجميع الجهاز بالكامل",exact:true}).click();
      assert.equal(await page.locator("#assemblyPctText").innerText(), "100%");
      await canvas.scrollIntoViewIfNeeded();
      const before = await canvas.screenshot();
      const box = await canvas.boundingBox();
      await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.45);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.54, { steps: 6 });
      await page.mouse.up();
      const rotated = await canvas.screenshot();
      assert.notDeepEqual(before, rotated, "drag changes actual rendered pixels");
      await page.getByRole("button", {name: "إعادة الأجزاء للرف",exact:true}).click();
      assert.equal(await page.locator("#assemblyPctText").innerText(), "0%");
      await shelf.getByRole("button", {name: /مراقبة العلامات الحيوية/}).click();
      assert.equal(await page.locator("#assemblyPctText").innerText(), "25%", "model progress stays independent");
      assert.deepEqual(outside, []);
      assert.deepEqual(pageErrors, []);
      console.log("PASS",width,"real loopback WebGL, two models, rotate, independent mount/undo, no external requests");
    }
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
