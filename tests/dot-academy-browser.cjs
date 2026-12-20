const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,headless:true,args:['--no-sandbox','--disable-background-networking','--proxy-server=http://127.0.0.1:9','--proxy-bypass-list=localhost;127.0.0.1']});
const checks=[];
try{
const cx=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});
const code=fs.readFileSync(path.join(__dirname,'../js/learning-hub.js'),'utf8');
await cx.route('**/*',r=>{
switch(r.request().url()){
case 'http://127.0.0.1:9782/':return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><body><button onclick="openLearningHub()">Academy</button><script>let account = null, authListener; const getSessionUserSafe=()=>account ? {id:account} : null; const sbClient={auth:{onAuthStateChange(f){authListener=f;}}}; function choose(id,notify=true){account=id;if(notify)authListener?.(id?"SIGNED_IN":"SIGNED_OUT",id?{user:{id}}:null);} function closeBox(id){document.getElementById(id)?.classList.remove("open");}</script><script src="/learning-hub.js"></script></body>'});
case 'http://127.0.0.1:9782/learning-hub.js':return r.fulfill({contentType:'application/javascript; charset=utf-8',body:code});
default:return r.abort();}});
const p=await cx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
const boxes=p.locator('#learningTabTracks input');const state=async()=>await boxes.evaluateAll(xs=>xs.slice(0,3).map(x=>x.checked));
const want=async (label, v)=>{await p.waitForFunction(v=>Array.from(document.querySelectorAll('#learningTabTracks input')).slice(0,3).every((e,i)=>e.checked===v[i])&&document.querySelectorAll('#learningTabTracks input').length===15,v,{timeout:3500});assert.deepEqual(await state(),v);checks.push(label);};
await p.goto('http://127.0.0.1:9782/');
await p.evaluate(()=>localStorage.setItem('biomedapp_tracks_progress_v1','{"track_devices_0":true}'));
await p.getByRole('button',{name:'Academy'}).click();await want('legacy shared not assigned to guest',[false,false,false]);
await boxes.nth(0).check();await want('guest progress saved',[true,false,false]);
await p.evaluate(()=>choose('fixture-A',false));
await boxes.nth(1).click();await want('stale guest checkbox did not write A',[false,false,false]);
await boxes.nth(1).check();await want('A progress saved independently',[false,true,false]);
await p.evaluate(()=>choose('fixture-B'));await want('open modal refreshed on account switch',[false,false,false]);
await boxes.nth(2).check();await want('B progress saved independently',[false,false,true]);
await p.reload();await p.evaluate(()=>choose('fixture-B'));await p.getByRole('button',{name:'Academy'}).click();await want('B survives reload',[false,false,true]);
await p.evaluate(()=>choose('fixture-A'));await want('A unchanged after B',[false,true,false]);
await p.evaluate(()=>choose(null));await want('logout restores guest only',[true,false,false]);
assert.equal(await p.evaluate(()=>localStorage.getItem('biomedapp_tracks_progress_v1')),'{"track_devices_0":true}');checks.push('legacy shared value preserved');
await p.evaluate(()=>{window.__toggleTrackLesson('nonexistent',true);});assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('biomedapp_tracks_progress_v2:guest')).nonexistent),undefined);checks.push('unknown lesson rejected');
assert.deepEqual(errors,[]);checks.push('no browser page errors');
for(const w of checks)console.log('PASS',w);console.log('TOTAL',checks.length);
await cx.close();
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
