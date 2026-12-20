const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const origin="http://owner-directory-fixture.invalid";
const source=fs.readFileSync(path.join(__dirname,"../js/app.js"),"utf8");
const pageHtml=`<!doctype html><html lang="ar" dir="rtl"><body>
<button id="openDirectory" onclick="renderTeamHub()">أعضاء الفريق</button><div id="teamMembersBox"></div>
<script>
const OWNER_EMAIL="owner-directory@example.invalid";
const ROLE_META={owner:{label:"المالك"},super_admin:{label:"المدير"},student:{label:"طالب"},contributor:{label:"مساهم"}};
let role="owner";
function getActiveRoleKey(){return role}
function hasPermission(flag){return flag==="canOwner" ? role==="owner" : flag==="canSuperAdmin" ? ["owner","super_admin"].includes(role) : false}
function loadStore(){return {users:[
 {id:"fixture-owner",role:"owner",email:OWNER_EMAIL,full_name:"الاسم المحمي"},
 {id:"fixture-student",role:"student",email:"student-directory@example.invalid",full_name:"الاسم التجريبي"}
]}}
</script>
<script src="/js/app.js"></script><script>isAppInitialized=true;</script>
</body></html>`;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-background-networking"]});
 try{
  const context=await b.newContext({serviceWorkers:"block"});
  let unexpected=0;
  await context.route("**/*",r=>{
    const u=new URL(r.request().url());
    if(u.origin!==origin){unexpected++;return r.abort()}
    if(u.pathname==="/")return r.fulfill({contentType:"text/html; charset=utf-8",body:pageHtml});
    if(u.pathname==="/js/app.js")return r.fulfill({contentType:"application/javascript; charset=utf-8",body:source});
    return r.abort();
  });
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(origin+"/");
  const open=()=>page.getByRole("button",{name:"أعضاء الفريق",exact:true}).click();
  const find=name=>page.locator("#teamMembersBox .spec-item").filter({hasText:name});
  const owner=find("الاسم المحمي"),student=find("الاسم التجريبي");
  await open();
  assert.match(await owner.innerText(),/حساب المالك الأصلي محمي/);
  assert.equal(await owner.locator("button, select").count(),0);
  assert.equal(await student.getByRole("button",{name:"إيقاف الحساب",exact:true}).count(),1);
  assert.equal(await student.locator("option[value=owner]").count(),0);
  assert.equal(await student.getByRole("button",{name:"حفظ",exact:true}).count(),1);
  console.log("PASS owner sees management controls for ordinary members, never for canonical owner");
  await page.evaluate(()=>{role="super_admin"});await open();
  assert.equal(await student.count(),1);
  assert.equal(await owner.locator("button, select").count(),0);
  assert.equal(await student.locator("button, select").count(),0);
  console.log("PASS directory is available to super admin, but owner-only management controls are absent");
  await page.evaluate(()=>{role="student"});await open();
  assert.equal(await owner.count(),0);assert.equal(await student.count(),0);
  assert.equal(unexpected,0);assert.deepEqual(errors,[]);
  console.log("PASS student cannot open the member directory in this UI fixture");
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
