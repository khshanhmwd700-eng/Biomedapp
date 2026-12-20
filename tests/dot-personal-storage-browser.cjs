const assert=require("node:assert/strict");
const path=require("node:path");
const fs=require("node:fs");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const repo=path.resolve(__dirname,"..");
const origin="http://biomed-personal-test.invalid";
const markup=`<!doctype html><html lang="ar"><body>
<button onclick="openStudentNotesModal()">ملاحظاتي</button>
<button onclick="openFavoritesModal()">مفضلتي</button>
<button onclick="toggleFavorite({id:'fixture-item',title:'Fictional topic'})">أضف مادة</button>
<section id="studentNotesModal"><textarea id="studentNoteInput"></textarea><button onclick="saveStudentNote()">حفظ الملاحظة</button><div id="studentNotesList"></div></section>
<section id="favoritesModal"><div id="favoritesListBox"></div></section>
<output id="fixture-toast"></output><script>function closeBox(id){document.getElementById(id)?.classList.remove('open');}function showToast(value){document.getElementById('fixture-toast').textContent=value;}</script>
<script src="/js/auth.js"></script><script src="/js/app.js"></script>
<script>isAppInitialized=true;setSessionUserSafe({id:'fictional-fixture-user'});</script>
</body></html>`;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-background-networking"]});
 try{
  const cx=await b.newContext({viewport:{width:390,height:850},serviceWorkers:"block"});
  await cx.route("**/*",r=>{
   const u=new URL(r.request().url());
   if(u.origin!==origin)return r.abort();
   if(u.pathname==="/")return r.fulfill({contentType:"text/html; charset=utf-8",body:markup});
   if(["/js/app.js","/js/auth.js"].includes(u.pathname))return r.fulfill({contentType:"text/javascript; charset=utf-8",body:fs.readFileSync(path.join(repo,u.pathname.slice(1)),"utf8")});
   return r.abort();
  });
  const p=await cx.newPage(),errors=[];
  p.setDefaultTimeout(5000);
  p.on("pageerror",e=>errors.push(e.message));
  const named=(name)=>p.getByRole("button",{name,exact:true});
  await p.goto(origin+"/");
  await named("ملاحظاتي").click();
  await p.locator("#studentNoteInput").fill("Fictional saved draft");
  await named("حفظ الملاحظة").click();
  assert.match(await p.locator("#studentNotesList").innerText(),/Fictional saved draft/);
  assert.match(await p.locator("#fixture-toast").innerText(),/تم حفظ/);
  await p.reload();
  await named("ملاحظاتي").click();
  assert.match(await p.locator("#studentNotesList").innerText(),/Fictional saved draft/);
  await p.locator("#studentNotesList").getByRole("button",{name:"حذف",exact:true}).click();
  assert.doesNotMatch(await p.locator("#studentNotesList").innerText(),/Fictional saved draft/);
  await named("أضف مادة").click();
  await named("مفضلتي").click();
  await p.locator("#favoritesListBox input").fill("Fictional comment");
  await p.locator("#favoritesListBox").getByRole("button",{name:"حفظ التعديل",exact:true}).click();
  assert.equal(await p.locator("#favoritesListBox input").inputValue(),"Fictional comment");
  await p.locator("#favoritesListBox").getByRole("button",{name:"حذف",exact:true}).click();
  assert.match(await p.locator("#favoritesListBox").innerText(),/فارغة/);
  assert.deepEqual(errors,[]);
  console.log("PASS real-browser local note save/reload/delete and favourite add/edit/remove with a fictional session");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
