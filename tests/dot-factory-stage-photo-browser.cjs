const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

const root = path.resolve(process.env.BIOMEDAPP_ROOT || path.join(__dirname, ".."));
const html = fs.readFileSync(path.join(root, "prosthetics-factory.html"), "utf8");
const origin = "http://biomed-factory-photo-fixture.invalid";
const url = origin + "/prosthetics-factory.html";

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--no-sandbox", "--single-process", "--disable-background-networking", "--disable-dev-shm-usage"]
  });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 850 }, serviceWorkers: "block" });
    await context.addInitScript(() => {
      // Hold only the timing step; the real FileReader, Image and canvas still process every local image.
      const pending = [];
      const read = FileReader.prototype.readAsDataURL;
      FileReader.prototype.readAsDataURL = function (file) {
        pending.push({ name: file.name, run: () => read.call(this, file) });
      };
      window.fixtureRelease = (name) => {
        const index = pending.findIndex((job) => job.name === name);
        if (index < 0) throw Error("Missing fictional upload " + name);
        pending.splice(index, 1)[0].run();
      };
    });
    let outside = 0;
    await context.route("**/*", route => {
      if (route.request().url() === url) return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: html });
      if (new URL(route.request().url()).origin !== origin) outside++;
      return route.abort();
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(url);
    const state = () => page.evaluate(() => JSON.parse(localStorage.getItem("biomed_prosthetics_factory_v1")));
    const btn = (index) => page.locator("#stagesList .station-card").nth(index).locator("strong");
    const upload = (name, color) => page.locator("#stagePhotoInput").setInputFiles({
      name, mimeType: "image/svg+xml",
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="' + color + '"/></svg>')
    });
    const release = (name) => page.evaluate(n => window.fixtureRelease(n), name);
    await upload("first-stage.svg", "#dd0000");
    await btn(1).click();
    await release("first-stage.svg");
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("biomed_prosthetics_factory_v1")).stages.some(x => x.photo));
    let saved = await state();
    assert.ok(saved.stages[0].photo.startsWith("data:image/jpeg;base64,"), "photo must stay with selected stage at file choice");
    assert.equal(saved.stages[1].photo, "");
    assert.equal(await page.locator("#activeStageImg").isVisible(), false);
    await btn(0).click();
    assert.equal(await page.locator("#activeStageImg").isVisible(), true);
    console.log("PASS switching during decode retains the selected station");

    const original = saved.stages[0].photo;
    await upload("older.svg", "#00dd00");
    await upload("newer.svg", "#0000dd");
    await release("newer.svg");
    await page.waitForFunction(last => JSON.parse(localStorage.getItem("biomed_prosthetics_factory_v1")).stages[0].photo !== last, original);
    const newest = (await state()).stages[0].photo;
    await page.evaluate(() => {
      window.fixtureImageLoads = 0;
      const setter = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src").set;
      Object.defineProperty(HTMLImageElement.prototype, "src", { ...Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src"),
        set(url) {
          if (String(url).startsWith("data:image/svg+xml")) this.addEventListener("load", () => window.fixtureImageLoads++, { once: true });
          setter.call(this, url);
        }
      });
    });
    await release("older.svg");
    await page.waitForFunction(() => window.fixtureImageLoads > 0);
    assert.equal((await state()).stages[0].photo, newest, "late older selection cannot replace the newest chosen file");
    await page.reload();
    assert.equal((await state()).stages[0].photo, newest);
    assert.equal(await page.locator("#activeStageImg").isVisible(), true);
    assert.equal(await page.locator("#stagePctLabel").innerText(), "0%");
    assert.equal(outside, 0);
    assert.deepEqual(errors, []);
    console.log("PASS last selection wins; active station photo survives reload without external requests");
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
