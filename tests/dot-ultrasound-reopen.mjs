import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { resolve, dirname, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');

const here=dirname(fileURLToPath(import.meta.url));
const root=resolve(process.argv[2]||resolve(here,'..'));
const override=process.argv[3];
const origin='http://biomed-ultrasound-fixture.invalid';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,
  args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});
const ctx=await browser.newContext({serviceWorkers:'block'});
let blocked=0,checks=0;
await ctx.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!==origin){blocked++;return route.abort();}
  const file=resolve(root,url.pathname==='/'?'index.html':'.'+url.pathname);
  if(!file.startsWith(root+sep))return route.fulfill({status:404,body:'fixture not found'});
  try{
    if(!(await stat(file)).isFile())throw Error();
    const source=override&&url.pathname==='/js/ultrasound-lab.js'?override:file;
    return route.fulfill({status:200,body:await readFile(source),contentType:(types[extname(file)]||'application/octet-stream')});
  }catch{return route.fulfill({status:404,body:'fixture not found'});}
});

const ranges=[
  { id:'usMHzSlider',label:'usMHzVal',display:'MHz' },
  { id:'usDepthSlider',label:'usDepthVal',display:'cm' },
  { id:'usGainSlider',label:'usGainVal',display:'%' },
];
async function showHome(page){
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  if(await page.locator('#bioWelcome').isVisible()){
    for(const name of ['التصفح كزائر','تخطي الجولة','قراءة كلمة النظام','الانتقال إلى الرئيسية']){
      const btn=page.getByRole('button',{name,exact:true});
      if(await btn.isVisible())await btn.click();
    }
  }
  const overlay=page.locator('#guestTeamJoinOverlay').getByRole('button',{name:/تخطي/});
  if(await overlay.isVisible())await overlay.click();
  await page.locator('#bioAtlas').waitFor({state:'visible'});
}
async function openLab(page){
  if(!(await page.locator('#drawerBackdrop.open').isVisible())){
    await page.getByRole('button',{name:'القائمة',exact:true}).click();
  }
  await page.locator('#mainRoutes [data-route="2"]').click();
  await page.locator('#homeSection[data-atlas-page="2"]').waitFor({state:'visible'});
  await page.locator('#bioAtlas [data-legacy="VirtualLabsSection"]').click();
  await page.locator('#virtualLabsSection #ultrasoundSimCard').waitFor({state:'visible'});
  assert.equal(await page.locator('#ultrasoundSimCard').count(),1);
}
async function vary(page,range,value,label){
  const before=await page.locator('#usSimCanvas').evaluate(c=>c.toDataURL());
  await page.locator('#'+range.id).fill(String(value));
  assert.equal(await page.locator('#'+range.id).inputValue(),String(value),label+' range '+range.id+' should accept the new input');
  await page.waitForFunction(({id,value})=>document.getElementById(id).textContent.trim()===String(value),
    {id:range.label,value},{timeout:1400});
  const summary=await page.locator('#usSimSummary').innerText();
  assert.ok(summary.includes(String(value)+ (range.display==='%'?'':' ')+range.display),label+' live output '+range.id);
  const after=await page.locator('#usSimCanvas').evaluate(c=>c.toDataURL());
  assert.notEqual(after,before,label+' canvas '+range.id);
  checks++; console.log('PASS',label,range.id,value);
}
try{
  for(const width of [390,1200]){
    const page=await ctx.newPage({viewport:{width,height:850}});
    await page.setViewportSize({width,height:850});
    page.setDefaultTimeout(6500);
    const uncaught=[];
    page.on('pageerror',e=>uncaught.push(e.message));
    await showHome(page);
    for(const [index,values] of [[9,18,80],[3,7,35],[10,20,90]].entries()){
      const label=width+'px / visit '+(index+1);
      await openLab(page);
      for(const [i,r] of ranges.entries()){
        try{await vary(page,r,values[i],label);}
        catch(e){
          const rendered=await page.locator('#'+r.label).innerText();
          throw Error(label+' '+r.id+': range set to '+values[i]+' but label remains '+rendered+' ('+String(e.message).split('\n')[0]+')');
        }
      }
      await page.locator('#virtualLabsSection').getByRole('button',{name:'للخلف',exact:true}).click();
      await page.locator('#virtualLabsSection').waitFor({state:'hidden'});
      await page.locator('#homeSection[data-atlas-page="0"]').waitFor({state:'visible'});
    }
    assert.deepEqual(uncaught,[]);
    await page.close();
  }
  console.log('ULTRASOUND NAVIGATION:',checks+'/18 slider, output and canvas updates;',blocked,'non-fixture requests blocked');
}finally{await browser.close();}
