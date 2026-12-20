const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),crypto=require("node:crypto"),assert=require("node:assert/strict"),test=require("node:test");
const page=fs.readFileSync(path.join(__dirname,"../quantizer-range-lab.html"),"utf8"),script=page.match(/<script>([\s\S]+)<\/script>/)[1],c={module:{exports:{}}};vm.runInNewContext(script,c);const{quantize,better}=c.module.exports;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10);
test("representative comparison changes at the narrow range boundary",()=>{
 const insideA=quantize(.4,3,1),insideB=quantize(.4,3,2),outA=quantize(1.4,3,1),outB=quantize(1.4,3,2);
 assert.equal(better(insideA,insideB),"a"); assert.equal(better(outA,outB),"b");
 close(insideA.output,3/7);close(outA.output,1);close(outA.clipError,-.4);close(outA.roundError,0);close(outB.output,10/7);
});
test("negative clip and exact endpoints",()=>{
 assert.equal(quantize(-2.5,3,2).output,-2); assert.equal(quantize(-2.5,3,2).clipped,true);
 for(const r of [1,2])for(const s of [-1,1]){const q=quantize(r*s,5,r);assert.equal(q.clipped,false);assert.equal(q.output,r*s);}
});
test("all integer slider combinations have bounded indices and additive error",()=>{
 for(let n=-25;n<=25;n++)for(const bits of [2,3,4,5])for(const range of [1,2]){
  const q=quantize(n/10,bits,range);
  assert.equal(q.levels,2**bits);assert(q.index>=0&&q.index<q.levels);
  assert(q.output>=-range&&q.output<=range);
  close(q.total,q.clipError+q.roundError);
  assert(Math.abs(q.roundError)<=q.step/2+1e-10);
 }
});
test("invalid values and equal error check",()=>{
 for(const a of [[NaN,3,1],[2.6,3,1],[1,1,1],[1,3,0]])assert.throws(()=>quantize(...a));
 assert.equal(better(quantize(0,3,1),quantize(0,4,1)),"b");
 const a=quantize(1,3,1);assert.equal(better(a,a),"same");
});
test("exact hashed local script and no external resource source",()=>{
 const h=crypto.createHash("sha256").update(script).digest("base64");
 assert(page.includes("script-src 'sha256-"+h+"'"));assert(page.includes("connect-src 'none'"));
 assert.doesNotMatch(page,/(src|href)="https?:/);
});
