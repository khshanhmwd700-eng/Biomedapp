import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

const html=readFileSync(process.argv[2] ?? new URL('../lab3d.html',import.meta.url),'utf8');
const pinned=readFileSync(process.argv[3] ?? new URL('../vendor/three/three.module.min.js',import.meta.url),'utf8');
const origin='http://biomed-lab-test.invalid';
const url=origin+'/lab3d.html';
const moduleUrl=origin+'/vendor/three/three.module.min.js';
const executablePath=process.env.CHROMIUM_PATH || execFileSync('which',['chromium'],{encoding:'utf8'}).trim();
const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
async function pageFor(handler,viewport={width:1200,height:800}, noWebGL=false) {
  const context=await browser.newContext({viewport,serviceWorkers:'block'});
  if(noWebGL) await context.addInitScript(()=>{
    const orig=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return /^webgl/i.test(type) || type==='experimental-webgl' ? null : orig.call(this,type,...args);
    };
  });
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const request=route.request().url();
    if(request===url) return route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html});
    if(request===moduleUrl) return handler(route);
    return route.abort();
  });
  return {page,context,errors};
}
const allow=route=>route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:'text/javascript',body:pinned});
try {
  let release;
  const gate=new Promise(r=>{release=r;});
  let moduleRequests=0;
  const {page,context,errors}=await pageFor(async route=>{
    moduleRequests++;
    if(moduleRequests===1){await gate;return route.abort();}
    return allow(route);
  },{width:390,height:800});
  await page.goto(url,{waitUntil:'domcontentloaded'});
  assert.match(await page.locator('#labStatusText').innerText(),/تحميل/);
  assert.equal(await page.locator('[data-lab-control]:enabled').count(),0);
  assert.equal(await page.locator('#labRetry').isVisible(),false);
  console.log('PASS loading state and unavailable controls on mobile');
  release();
  await page.locator('#labRetry').waitFor({state:'visible'});
  assert.match(await page.locator('#labStatusText').innerText(),/تعذّر تحميل/);
  assert.equal(await page.locator('#viewport3d canvas').count(),0);
  assert.equal(await page.locator('[data-lab-control]:enabled').count(),0);
  assert.equal(await page.getByText('العودة للموسوعة',{exact:false}).isVisible(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS local module error, retry, return link and disabled controls on mobile');
  await page.locator('#labRetry').click();
  await page.locator('#viewport3d canvas').waitFor({state:'visible'});
  await page.locator('#labStatus').waitFor({state:'hidden'});
  assert.equal(moduleRequests,2);
  assert.equal(await page.locator('[data-lab-control]:disabled').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS retry reload succeeds once pinned Three.js is available');
  await context.close();

  let started, releaseStalled;
  const arrived=new Promise(r=>{started=r;});
  const stalled=new Promise(r=>{releaseStalled=r;});
  const slow=await pageFor(async route=>{started(); await stalled; return allow(route);});
  await slow.page.clock.install();
  await slow.page.goto(url,{waitUntil:'domcontentloaded'});
  await arrived;
  await slow.page.clock.fastForward(10100);
  await slow.page.locator('#labRetry').waitFor({state:'visible'});
  assert.match(await slow.page.locator('#labStatusText').innerText(),/تعذّر تحميل/);
  const responded=slow.page.waitForResponse(moduleUrl);
  releaseStalled();
  await responded;
  assert.equal(await slow.page.locator('#viewport3d canvas').count(),0);
  assert.equal(await slow.page.locator('#labRetry').isVisible(),true);
  assert.deepEqual(slow.errors,[]);
  console.log('PASS ten-second deadline for a stalled module, late response is not activated');
  await slow.context.close();

  const ok=await pageFor(allow);
  await ok.page.goto(url,{waitUntil:'domcontentloaded'});
  await ok.page.locator('#viewport3d canvas').waitFor({state:'visible'});
  await ok.page.locator('#labStatus').waitFor({state:'hidden'});
  assert.match(await ok.page.locator('#activeDeviceTitle').innerText(),/مراقبة العلامات الحيوية/);
  assert.match(await ok.page.locator('#assemblyStatusText').innerText(),/0\s*\//);
  await ok.page.getByText('تركيب الجزء التالي',{exact:false}).click();
  assert.match(await ok.page.locator('#assemblyStatusText').innerText(),/1\s*\//);
  await ok.page.getByText('تجميع الجهاز بالكامل').click();
  assert.equal(await ok.page.locator('#assemblyPctText').innerText(),'100%');
  await ok.page.getByText('إعادة الأجزاء للرف').click();
  assert.equal(await ok.page.locator('#assemblyPctText').innerText(),'0%');
  assert.deepEqual(ok.errors,[]);
  console.log('PASS desktop real canvas and mount/assemble/disassemble controls');
  await ok.context.close();

  const no=await pageFor(allow,{width:390,height:800},true);
  await no.page.goto(url,{waitUntil:'domcontentloaded'});
  await no.page.locator('#labRetry').waitFor({state:'visible'});
  assert.match(await no.page.locator('#labStatusText').innerText(),/WebGL/);
  assert.equal(await no.page.locator('[data-lab-control]:enabled').count(),0);
  assert.equal(await no.page.locator('#viewport3d canvas').count(),0);
  assert.deepEqual(no.errors,[]);
  console.log('PASS unavailable WebGL reports separate recoverable state');
  await no.context.close();
} finally {await browser.close();}
