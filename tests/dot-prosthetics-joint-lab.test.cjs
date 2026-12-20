const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),crypto=require("node:crypto"),test=require("node:test");
const html=fs.readFileSync(path.join(__dirname,"../prosthetics-joint-lab.html"),"utf8"),script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const box={module:{exports:{}}};vm.runInNewContext(script,box);const {calculate,defaults}=box.module.exports;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10);
test("self-contained CSP hash and no external resources",()=>{
 assert.ok(html.includes("script-src 'sha256-"+crypto.createHash("sha256").update(script).digest("base64")+"'"));
 assert.ok(html.includes("connect-src 'none'"));assert.doesNotMatch(html,/(src|href)="https?:/);
});
test("default synthetic arm/moment/proxy",()=>{const r=calculate(defaults);close(r.arm,.6);close(r.moment,.6);close(r.proxy,.4);});
test("zero angle implies zero moment independent of stiffness",()=>{for(const material of ["A","B","C"]){const r=calculate({length:1.8,angle:0,material});assert.equal(r.proxy,0);assert.equal(r.moment,0);}});
test("length changes moment linearly, stiffness changes the proxy only",()=>{
 const a=calculate({length:.8,angle:30,material:"B"}),b=calculate({length:1.6,angle:30,material:"B"}),c=calculate({length:1.6,angle:30,material:"C"});
 close(b.moment,2*a.moment);close(c.moment,b.moment);close(c.proxy,b.proxy/2);
});
test("finite bounds, no alias of inherited material key and no malformed inputs",()=>{
 const r=calculate({length:1.8,angle:75,material:"A"}); assert.ok(Number.isFinite(r.proxy)&&r.proxy>2);
 for(const [key,value] of [["length",-1],["length",Infinity],["angle",76],["angle",NaN],["material","constructor"],["material","X"]])assert.throws(()=>calculate({...defaults,[key]:value}));
});
