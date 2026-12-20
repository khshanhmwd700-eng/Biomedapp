const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { equal, ok } = require('node:assert/strict');
const { existsSync, statSync } = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.env.BIOMEDAPP_ROOT || path.join(__dirname,'..'));
const origin = 'http://illustrated-catalogue.invalid';
const mime = {'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--single-process','--disable-dev-shm-usage']});
 try{
  const ctx=await browser.newContext({serviceWorkers:'block'}),page=await ctx.newPage();
  page.setDefaultTimeout(4500);
  const external=[],errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin){external.push(u.origin);return route.abort()}
   const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
   if(!file.startsWith(root+path.sep)||!existsSync(file)||!statSync(file).isFile())return route.fulfill({status:404,body:'No fixture'});
   return route.fulfill({path:file,contentType:mime[path.extname(file)]||'application/octet-stream'});
  });
  for(const width of [390,820,1200]){
   await page.setViewportSize({width,height:850});
   await page.goto(origin+'/#area=medical-devices',{waitUntil:'domcontentloaded'});
   const visitor=page.getByRole('button',{name:'التصفح كزائر',exact:true});
   if(width===390){
    await visitor.click();
    await page.getByRole('button',{name:'تخطي الجولة',exact:true}).click();
    await page.getByRole('button',{name:'قراءة كلمة النظام',exact:true}).click();
    await page.getByRole('button',{name:'الانتقال إلى الرئيسية',exact:true}).click();
   }
   await page.locator('#bioAtlas .bioDeviceCard').first().waitFor();
   const cards=page.locator('#bioAtlas .bioDeviceCard');
   equal(await cards.count(),29);
   const data=await cards.evaluateAll(list=>Promise.all(list.map(async b=>{
    const image=b.querySelector('img'),summary=b.querySelector('p');
    image.loading='eager';await image.decode();
    return {image:image.getAttribute('src'),type:b.querySelector('.bioType')?.textContent,text:summary.textContent,order:image.compareDocumentPosition(summary)===Node.DOCUMENT_POSITION_FOLLOWING,wide:b.scrollWidth<=b.clientWidth+1,linked:b.getAttribute('aria-describedby')===summary.id};
   })));
   equal(new Set(data.map(x=>x.image)).size,29);
   const published=await page.evaluate(()=>window.BIOMEDAPP_PHOTOS);
   ok(Object.keys(published.devices).length>0);
   ok(data.every((x,i)=>{
    const expected=published.devices[String(i+1)];
    return (expected
     ?x.image===expected.url&&x.type==='صورة فوتوغرافية'
     :x.image.endsWith('/device-'+String(i+1).padStart(2,'0')+'.svg')&&x.type==='رسم مؤقت')&&x.text.length>=18&&x.order&&x.wide&&x.linked;
   }));
   const finder=page.getByRole('searchbox',{name:'ابحث في أدوات هذا القسم'});
   await finder.fill('المفراس');
   equal(await page.locator('#bioAtlas .bioDeviceCard:not([hidden])').count(),1);
   await page.locator('#bioAtlas .bioDeviceCard:not([hidden])').click();
   const fig=page.locator('#bioAtlas .bioDeviceFigure');
   await fig.locator('img').evaluate(img=>img.decode());
   const ct=published.devices['21'];
   equal(await fig.locator('img').getAttribute('src'),ct?.url||'./assets/devices/device-21.svg');
   ok((await page.locator('#bioAtlas .lesson').textContent()).includes('إسقاطات من زوايا مختلفة'));
   if(ct){
    equal(await fig.locator('a[rel="license"]').getAttribute('href'),'./photo-credits.html#'+ct.creditId);
    ok((await fig.textContent()).includes(ct.author));
   }else ok((await fig.textContent()).includes('رسم تعليمي مؤقت'));
   const settings=page.locator('#bioAtlas').getByRole('button',{name:'الإعدادات',exact:true});
   await settings.click();
   const dark=page.getByRole('button',{name:'الوضع الليلي',exact:true});
   if(await dark.isVisible())await dark.click();
   else await page.getByRole('button',{name:'إغلاق',exact:true}).click();
   ok(await page.locator('body').evaluate(b=>b.classList.contains('dark-mode')));
   await fig.locator('img').evaluate(img=>img.decode());
   equal(await fig.locator('img').getAttribute('src'),ct?.url||'./assets/devices/device-21.svg');
   await settings.click();
   await page.getByRole('button',{name:'الوضع النهاري',exact:true}).click();
   await page.evaluate(()=>location.hash='area=biomedical-sections');
   await page.locator('#bioArchive:not([hidden])').waitFor();
   await page.locator('#bioAtlas .bioSectionArt img').evaluate(img=>img.decode());
   ok((await page.locator('#bioAtlas .bioSectionArt').textContent()).includes('فروع الطب الحياتي'));
   const topics=page.locator('#bioArchive .dept-card');
   ok(await topics.count()>=11);
   await topics.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(async img=>{img.loading='eager';await img.decode()})));
   equal(await topics.locator('img').count(),await topics.count());
   equal(await page.locator('#bioArchive .bioArchivePhotoCredit').count(),Object.keys(published.archive).length);
   if(width===390){
    await topics.filter({has:page.getByRole('heading',{name:'الأجهزة الطبية',exact:true})}).click();
    const legacy=page.locator('#branchItemsContainer .bioLegacyItem').first();
    await legacy.locator('img').evaluate(img=>img.decode());
    await legacy.press('Enter');
    await page.locator('.bioLegacyFigure img').evaluate(img=>img.decode());
   }
   equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   console.log(width+': 29 local assets decode, photo license and honest fallback, dark/day, archive art, no overflow');
  }
  equal(errors.length,0,JSON.stringify(errors));
  equal(external.length,0,JSON.stringify(external));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
