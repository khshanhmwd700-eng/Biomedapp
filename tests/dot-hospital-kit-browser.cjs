const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(__dirname,'..'));
const origin='http://biomed-kit-fixture.invalid';
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.glb':'model/gltf-binary'};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-background-networking','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
 for(const width of [1200,390]){
  const touch=width===390,ctx=await browser.newContext({viewport:{width,height:850},hasTouch:touch,serviceWorkers:'block'});
  const loads=[],outside=[],errors=[],warnings=[],failures=[];
  await ctx.route('**/*',route=>{
   const url=new URL(route.request().url()),file=path.resolve(root,'.'+url.pathname),ext=path.extname(file);
   if(url.origin!==origin){outside.push(url.href);return route.abort();}
   if(!file.startsWith(root+path.sep)||!mime[ext]||!fs.existsSync(file))return route.abort();
   if(ext==='.glb')loads.push(path.basename(file));
   return route.fulfill({path:file,contentType:mime[ext]});
  });
  const page=await ctx.newPage();page.on('requestfailed',r=>failures.push([r.url(),r.failure()]));page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='warning'&&m.text().includes('Educational GLB unavailable'))warnings.push(m.text());});
  await page.goto(origin+'/hospital3d.html');await page.locator('#viewport[data-ready=true] canvas').waitFor();
  await page.locator('#viewQuality').selectOption('lite');assert.deepEqual(loads,[]);
  const client=await ctx.newCDPSession(page),hud=page.locator('#viewport');
  async function walk(key,axis,dest,less){
   if(touch){
    const j=page.locator('#joystick');await j.scrollIntoViewIfNeeded();const o=await j.boundingBox(),x=o.x+o.width/2,y=o.y+o.height/2;
    const delta={w:[0,-1],a:[-1,0],d:[1,0]}[key];
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+delta[0]*o.width*.42,y:y+delta[1]*o.height*.42}]});
   }else await page.keyboard.down(key);
   try{await page.waitForFunction(({axis,dest,less})=>{const v=+document.querySelector('#viewport').dataset[axis];return less?v<dest:v>dest;},{axis,dest,less},{timeout:40000});}
   finally{if(touch)await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up(key);}
  }
  async function inspect({file,part,name,room}){
   await page.locator('#currentZone').getByText(room,{exact:true}).waitFor();
   await page.locator('#interact').click();
   const b=page.locator('[data-kit-station="'+file+'"]').getByRole('button',{name,exact:true});
   await b.waitFor({timeout:10000}).catch(async e=>{console.log({loads,warnings,errors,failures,modal:await page.locator('#exercise').innerText()});throw e;}); if(touch)await b.tap();else await b.click();
   assert.equal(await b.getAttribute('aria-pressed'),'true');
   assert.equal(await hud.getAttribute('data-kit-part'),file+':'+part);
   assert.ok((await hud.getAttribute('data-kit-models')).split(' ').includes(file));
   await page.locator('#closeExercise').click();
  }
  await walk('w','z',31.65,true);await walk('d','x',4.52,false);
  await inspect({file:'operating-lamp',part:'Lamp_shell',name:'جسم المصباح',room:'العمليات'});
  assert.deepEqual(loads,['operating-lamp.glb']);
  await walk('a','x',.15,true);await walk('w','z',13.65,true);await walk('a','x',-4.52,true);
  await inspect({file:'microscope',part:'Stage',name:'منصّة الشريحة',room:'المختبرات الطبية'});
  assert.deepEqual(loads,['operating-lamp.glb','microscope.glb']);
  await walk('d','x',4.52,false);
  await inspect({file:'dialysis-machine',part:'Dialyzer_cartridge',name:'مجسّم المرشّح',room:'غسيل الكلى'});
  assert.deepEqual(loads,['operating-lamp.glb','microscope.glb','dialysis-machine.glb']);
  assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);
  console.log('PASS',width,'all 3 models lazy load in-room, selectable model part, return path and no remote requests');
  await ctx.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
