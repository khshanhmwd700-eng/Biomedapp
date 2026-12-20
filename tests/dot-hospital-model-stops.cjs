const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(__dirname,'..'));
const origin='http://biomed-stops.test';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary'};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-background-networking','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 for(const width of [390,1200]){
  const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===390,serviceWorkers:'block'}),outside=[],bad=[],errors=[],loads=[];
  await ctx.route('**/*',route=>{
   const u=new URL(route.request().url()),p=path.resolve(root,'.'+u.pathname),ex=path.extname(p);
   if(u.origin!==origin){outside.push(u.href);return route.abort();}
   if(!p.startsWith(root+path.sep)||!mime[ex]||!fs.existsSync(p)){bad.push(u.href);return route.abort();}
   if(ex==='.glb')loads.push(path.basename(p));return route.fulfill({path:p,contentType:mime[ex]});
  });
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/hospital3d.html?v=17#dialysis');
  const hud=page.locator('#viewport[data-ready=true]');
  await hud.locator('canvas').waitFor();
  await page.locator('#viewport[data-kit-models~="dialysis-machine"]').waitFor();
  assert.equal(await hud.getAttribute('data-x'),'5.120');assert.equal(await hud.getAttribute('data-yaw'),'-1.571');assert.deepEqual(loads,['dialysis-machine.glb']);
  const look=page.getByRole('button',{name:'استكشف أجزاء الجهاز'});
  assert.ok(await look.isEnabled());
  if(process.env.CAPTURE_DIR)await hud.screenshot({path:path.join(process.env.CAPTURE_DIR,'dialysis-'+width+'.png')});
  if(width===390)await look.tap();else await look.click();
  await page.getByRole('button',{name:'مجسّم المرشّح',exact:true}).click();
  assert.equal(await hud.getAttribute('data-kit-part'),'dialysis-machine:Dialyzer_cartridge');
  await page.locator('#closeExercise').click();
  for(const [key,model,zone,button] of [
   ['microscope','microscope','المختبرات الطبية','منصّة الشريحة'],
   ['operating-lamp','operating-lamp','العمليات','جسم المصباح']
  ]){
   const link=page.locator('a[data-stop='+key+']');
   if(width===390)await link.tap();else await link.click();
   await page.locator('#viewport[data-kit-models~="'+model+'"]').waitFor();
   assert.match(page.url(),new RegExp('#'+key+'$'));assert.equal(await link.getAttribute('aria-current'),'true');
   assert.equal(await page.locator('#currentZone').innerText(),zone);
   await look.click();await page.getByRole('button',{name:button,exact:true}).click();
   assert.ok((await hud.getAttribute('data-kit-part')).startsWith(model+':'));await page.locator('#closeExercise').click();
  }
  await page.locator('#reset').click();assert.equal(await hud.getAttribute('data-x'),'0.000');
  assert.equal(await hud.getAttribute('data-z'),'34.800');assert.equal(new URL(page.url()).hash,'');
  assert.deepEqual(loads,['dialysis-machine.glb','microscope.glb','operating-lamp.glb']);
  assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
  console.log('PASS',width,'direct dialysis and visual room, 3 room shortcuts, actual model controls, reset and same-origin loading');
  await ctx.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
