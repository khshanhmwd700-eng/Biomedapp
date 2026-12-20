const assert=require("node:assert/strict");
const path=require("node:path");
const test=require("node:test");
const {spawn}=require("node:child_process");
const script=path.join(__dirname,"../tools/serve-unified-preview.cjs");
async function withServer(fn){
 const child=spawn(process.execPath,[script],{env:{...process.env,BIOMED_PREVIEW_PORT:"0"}});
 try{
   const url=await new Promise((resolve,reject)=>{
     let out="";
     const timeout=setTimeout(()=>reject(Error("Preview did not start")),5000);
     child.stdout.on("data",chunk=>{out+=chunk;const m=out.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m){clearTimeout(timeout);resolve(m[0]);}});
     child.once("error",err=>{clearTimeout(timeout);reject(err);});
     child.once("exit",code=>{clearTimeout(timeout);reject(Error("Preview exited: "+code));});
   });
   await fn(url);
 }finally{child.kill();}
}
test("offline shell is served on loopback and real configuration is unavailable",async()=>withServer(async url=>{
 const r=await fetch(url);
 assert.equal(r.status,200);assert.match(r.headers.get("content-security-policy"),/worker-src 'none'/);
 assert.match(r.headers.get("content-security-policy"),/connect-src 'self'/);
 const html=await r.text();
 assert.match(html,/offlineUnifiedNotice/);assert.doesNotMatch(html,/cdn\.jsdelivr\.net\/npm\/@supabase/);
 const config=await(await fetch(url+"js/config.js")).text();
 for(const n of ["SUPABASE_URL","SUPABASE_ANON_KEY","OWNER_EMAIL"])assert.match(config,new RegExp('const '+n+' = "";'));
}));
test("approved UI files load and database or source backup routes are outside the preview",async()=>withServer(async url=>{
 for(const f of ["science-preview.html","lab3d.html","vendor/three/three.module.min.js","vendor/three/LICENSE.txt","js/atlas.js","data.json"])assert.equal((await fetch(url+f)).status,200);
 for(const f of ["supabase/migrations/20261218000100_protect_canonical_owner.sql",".git/config","POLICIES-DRAFT.md","vendor/three/package.json"])assert.equal((await fetch(url+f)).status,404);
 assert.equal((await fetch(url,{method:"POST"})).status,405);
}));
