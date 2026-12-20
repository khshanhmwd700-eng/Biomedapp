import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

const here=dirname(fileURLToPath(import.meta.url));
const root=process.argv[2]||join(here,'..');
const baselinePath=process.argv[3];
const candidatePath=process.argv[4]||join(root,'sw.js');
const previewPath=process.argv[5]||join(root,'science-preview.html');
const scriptPath=process.argv[6]||join(root,'js/science-preview.js');
const BASELINE_SHA='4582c1fc882569a4498668ab89175fddc14d213f';
const baseline=baselinePath?await readFile(baselinePath,'utf8'):execFileSync('git',['-C',root,'show',BASELINE_SHA+':sw.js'],{encoding:'utf8'});
const candidate=await readFile(candidatePath,'utf8');
const preview=await readFile(previewPath,'utf8');
const script=await readFile(scriptPath,'utf8');
const cacheName=sw=>sw.match(/const CACHE_NAME = "([^"]+)"/)?.[1];
assert.ok(cacheName(baseline)&&cacheName(candidate)&&cacheName(baseline)!==cacheName(candidate));
function allowlist(sw){
  return new Set(sw.match(/const CORE_ASSETS = \[([\s\S]*?)\];/)[1].match(/"[^"]+"/g).map(x=>x.slice(3,-1)));
}
const past=allowlist(baseline),present=allowlist(candidate);
const prefix='/Biomedapp/';
const userPath='api/fixture-member';
const filePath='storage/fixture-private-document';
const excludedPack='private/fixture-science.json';
const publishedViewer='science-preview.html';
const viewerScript='js/science-preview.js';
assert.equal(past.has(publishedViewer),false);
assert.ok(present.has(publishedViewer)&&present.has(viewerScript));
assert.ok(!present.has(excludedPack));
let version=34, requests=[];
const responseText=(v,asset)=>'PUBLIC-FIXTURE '+v+' '+asset;
const homepage=v=>'<!doctype html><title>Loopback lab fixture</title><h1>'+responseText(v,'shell')+'</h1><a href="science-preview.html">Science preview</a>';
const server=createServer((req,res)=>{
  const parsed=new URL(req.url,'http://127.0.0.1');
  if(!req.url.startsWith(prefix)||!parsed.pathname.startsWith(prefix)){res.writeHead(404);res.end();return;}
  const relative=parsed.pathname.slice(prefix.length);
  requests.push({relative,version});
  const send=(mime,body,cc='public, max-age=0')=>{
    res.writeHead(200,{'content-type':mime,'cache-control':cc});res.end(body);
  };
  if(relative==='sw.js')return send('text/javascript',version===34?baseline:candidate,'no-store');
  if(relative===userPath)return send('application/json',JSON.stringify({displayName:'Fictional Member Test'}),'private, no-store');
  if(relative===filePath)return send('application/json',JSON.stringify({document:'Fictional private-file test'}),'private, no-store');
  if(relative===publishedViewer)return send('text/html; charset=utf-8',preview);
  if(relative===viewerScript)return send('text/javascript; charset=utf-8',script);
  if(relative===''||relative==='index.html')return send('text/html; charset=utf-8',homepage(version));
  if(past.has(relative)||present.has(relative))return send('text/plain',responseText(version,relative));
  res.writeHead(404);res.end();
});
await new Promise((ok,no)=>server.once('error',no).listen(0,'127.0.0.1',ok));
const origin='http://127.0.0.1:'+server.address().port;
const scope=origin+prefix;
const profile=await mkdtemp(join(tmpdir(),'biomed-sw-profile-'));
let context;
const exe=process.env.CHROMIUM_PATH||execFileSync('which',['chromium'],{encoding:'utf8'}).trim();
const browser=()=>chromium.launchPersistentContext(profile,{
  executablePath:exe,headless:true,serviceWorkers:'allow',
  args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
});
const cacheKeys=page=>page.evaluate(()=>caches.keys());
const cachePaths=(page,name)=>page.evaluate(async n=>(await (await caches.open(n)).keys()).map(x=>new URL(x.url).pathname),name);
const json=(page,asset)=>page.evaluate(async path=>await (await fetch(path,{credentials:'same-origin'})).json(),asset);
let count=0;
function pass(label){count++;console.log('PASS',label);}
async function controlled(page){
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:10000});
  assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL),scope+'sw.js');
}

try{
  context=await browser();
  let page=context.pages()[0]||await context.newPage();
  await page.goto(scope,{waitUntil:'domcontentloaded'});
  await page.evaluate(async()=>{
    await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
    await navigator.serviceWorker.ready;
  });
  await controlled(page);
  const old=cacheName(baseline),next=cacheName(candidate);
  const oldList=await cachePaths(page,old);
  for(const asset of past) assert.ok(oldList.includes(prefix+asset),asset+' not precached');
  pass('v34 installs, activates, controls scoped page, and caches authorized shell only');
  assert.ok(!oldList.includes(prefix+publishedViewer));
  assert.ok(!oldList.includes(prefix+viewerScript));
  await page.goto(scope+publishedViewer,{waitUntil:'domcontentloaded'});
  assert.match(await page.locator('h1').innerText(),/معاينة الحزمة العلمية المحلية/);
  assert.ok(!(await cachePaths(page,old)).includes(prefix+publishedViewer));
  pass('baseline science viewer works online but neither viewer shell file is available from its durable CacheStorage');
  await page.goto(scope,{waitUntil:'domcontentloaded'});
  assert.deepEqual(await json(page,userPath),{displayName:'Fictional Member Test'});
  assert.deepEqual(await json(page,filePath),{document:'Fictional private-file test'});
  assert.ok(!(await cachePaths(page,old)).some(s=>[prefix+userPath,prefix+filePath].includes(s)));
  pass('normal v34 fictional member and private file reads are never added to the worker cache');

  await page.evaluate(()=>caches.open('unrelated-loopback-fixture'));
  version=35;
  await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();});
  await page.waitForFunction(async({old,next})=>{const keys=await caches.keys();return keys.includes(next)&&!keys.includes(old);},{old,next},{timeout:12000});
  await controlled(page);
  const k=await cacheKeys(page);
  assert.ok(k.includes('unrelated-loopback-fixture'));
  await page.waitForFunction(async({name,wanted})=>{
    const c=await caches.open(name);
    const all=(await c.keys()).map(r=>new URL(r.url).pathname);
    return wanted.every(p=>all.includes(p));
  },{name:next,wanted:[...present].map(x=>prefix+x)},{timeout:4000}).catch(async e=>{
    const list=await cachePaths(page,next);
    console.log('post-activation count',list.length,'/',present.size,'missing',[...present].filter(p=>!list.includes(prefix+p)));
    throw e;
  });
  const newList=await cachePaths(page,next);
  for(const asset of present) assert.ok(newList.includes(prefix+asset),asset+' not precached after update; requests='+JSON.stringify(requests.filter(x=>x.relative===asset)));
  assert.ok(!newList.includes(prefix+excludedPack));
  const styles=await page.evaluate(async n=>(await (await caches.open(n)).match('style.css')).text(),next);
  assert.equal(styles,responseText(35,'style.css'));
  pass('v35 rollover replaces old worker cache, keeps unrelated cache, and warms the two public viewer assets');

  await page.reload({waitUntil:'domcontentloaded'});
  assert.match(await page.locator('h1').innerText(),/35 shell/);
  assert.deepEqual(await json(page,userPath),{displayName:'Fictional Member Test'});
  assert.deepEqual(await json(page,filePath),{document:'Fictional private-file test'});
  const all=await Promise.all((await cacheKeys(page)).map(name=>cachePaths(page,name)));
  assert.ok(!all.flat().some(s=>[prefix+userPath,prefix+filePath,prefix+excludedPack].includes(s)));
  pass('ordinary v35 navigation leaves mock private responses and any science data out of all CacheStorage caches');

  await context.close();context=undefined;
  server.closeAllConnections();
  await new Promise((ok,no)=>server.close(e=>e?no(e):ok()));
  const before=requests.length;
  context=await browser();
  await context.setOffline(true);
  page=context.pages()[0]||await context.newPage();
  await page.goto(scope,{waitUntil:'domcontentloaded'});
  await controlled(page);
  assert.match(await page.locator('h1').innerText(),/35 shell/);
  assert.equal(await page.evaluate(async()=>(await (await fetch('./style.css')).text())),responseText(35,'style.css'));
  assert.equal(requests.length,before);
  pass('full browser close/reopen with listener stopped restores latest shell and style offline');

  await page.getByText('Science preview',{exact:true}).click();
  await page.waitForURL(scope+publishedViewer);
  assert.match(await page.locator('h1').innerText(),/معاينة الحزمة العلمية المحلية/);
  await page.locator('#packFile').setInputFiles({name:'fictional-invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await page.waitForFunction(()=>document.getElementById('packStatus').textContent!=='لم يُختَر ملف بعد.');
  assert.match(await page.locator('#packStatus').innerText(),/ليس ملف معاينة/);
  assert.equal(requests.length,before);
  pass('actual public viewer HTML and JS start offline and handle a locally selected fictional file');

  await page.goto(scope,{waitUntil:'domcontentloaded'});
  for(const target of [userPath,filePath]){
    const result=await page.evaluate(async endpoint=>{try{await fetch(endpoint);return 'network response';}catch{return 'not available';}},target);
    assert.equal(result,'not available');
  }
  assert.equal(requests.length,before);
  pass('offline restart cannot retrieve either fictional private API or file response');
  console.log('SW LIFECYCLE:',count+'/8 Chromium checks');
}finally{
  if(context) await context.close();
  if(server.listening){server.closeAllConnections();await new Promise(ok=>server.close(()=>ok()));}
  await rm(profile,{recursive:true,force:true});
}
