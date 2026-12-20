const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const html=fs.readFileSync(path.join(__dirname,"../sampling-twins-lab.html"),"utf8"), script=html.match(/<script>([\s\S]+)<\/script>/)[1],ctx={module:{exports:{}}};vm.runInNewContext(script,ctx);
const {alias,model,answer}=ctx.module.exports;
test("defaults distinguish two distinct continuous cosines with identical 8Hz points only",()=>{
 assert.notEqual(Math.cos(2*Math.PI*3*.0625),Math.cos(2*Math.PI*5*.0625));
 const a=model(3,5,8),b=model(3,5,16);
 assert.equal(a.same,true); assert.equal(b.same,false); assert.equal(answer(a,b),"a");
 assert.equal(a.points.length,9);assert.equal(b.points.length,17);assert.equal(a.points[8].t,1);
});
test("mirror frequency, fold-down at the boundary, DC, and non-alias",()=>{
 assert.equal(alias(5,8),3); assert.equal(alias(24,16),8); assert.equal(alias(8,8),0); assert.equal(alias(3,16),3);
 assert.equal(model(4,12,8).same,true); assert.equal(model(8,16,8).same,true);
});
test("all integer source pairs within controls satisfy folded equivalence",()=>{
 for(const r of [8,12,16,24])for(let x=1;x<=24;x++)for(let y=1;y<=24;y++){
  const m=model(x,y,r);assert.equal(m.same,alias(x,r)===alias(y,r));
  assert(m.points.every(z=>Number.isFinite(z.a)&&Number.isFinite(z.b)));
 }
});
test("all answer combinations and invalid input",()=>{
 assert.equal(answer(model(3,5,16),model(3,5,8)),"b");
 assert.equal(answer(model(3,3,8),model(3,3,16)),"both");
 assert.equal(answer(model(3,5,16),model(3,5,24)),"neither");
 for(const a of [[0,8],[3.3,8],[Infinity,8],[3,9],[25,8]])assert.throws(()=>alias(...a));
});
test("inline CSP verifies script bytes and has no outbound requests",()=>{
 assert(html.includes("script-src 'sha256-"+crypto.createHash("sha256").update(script).digest("base64")+"'"));
 assert(html.includes("connect-src 'none'"));assert.doesNotMatch(html,/(src|href)="https?:/);
});
