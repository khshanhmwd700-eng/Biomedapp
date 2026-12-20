const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const html=fs.readFileSync(path.join(__dirname,'../signal-transients-lab.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const context={module:{exports:{}}};
vm.runInNewContext(script,context);
const {data,filters,result}=context.module.exports;
const copy=v=>JSON.parse(JSON.stringify(v));
test('portable HTML locks external resources and only includes hashed local script',()=>{
 const hash='sha256-'+crypto.createHash('sha256').update(script).digest('base64');
 assert.ok(html.includes("script-src '"+hash+"'"));
 assert.ok(html.includes("connect-src 'none'"));
 assert.equal(/(?:src|href)="https?:/.test(html),false);
});
test('mean and median numerical results align to the current sample',()=>{
 const r=filters([2,2,14,2,2,2],3);
 assert.deepEqual(copy(r.mean),[null,null,6,6,6,2]);
 assert.deepEqual(copy(r.median),[null,null,2,2,2,2]);
});
for(const [w,meanPeak,meanStep,medianStep] of [[3,6,10,9],[5,4.4,12,10],[7,26/7,14,11]]){
 test('spike and step outcomes for '+w+' samples',()=>{
  const s=result('spike',w), t=result('step',w);
  assert.ok(Math.abs(s.metrics.peakMean-meanPeak)<1e-12);
  assert.equal(s.metrics.peakRaw,14);assert.equal(s.metrics.peakMedian,2);
  assert.deepEqual(copy(t.metrics),{rawReaches:8,meanReaches:meanStep,medianReaches:medianStep});
  assert.equal(t.mean.slice(0,w-1).every(v=>v===null),true);
 });
}
test('window uses past and current only, never future data; input is untouched',()=>{
 const a=data('step'), b=a.slice();b[8]=1000;
 assert.deepEqual(copy(filters(a,5).mean.slice(0,8)),copy(filters(b,5).mean.slice(0,8)));
 assert.equal(a[8],8);
});
test('invalid and non-finite inputs are refused',()=>{
 for(const args of [[[1,2,3],2],[[1,2,NaN],3],[[1,2],3],[[1,2,Infinity],3],[[1,2,1001],3]])assert.throws(()=>filters(...args));
 assert.throws(()=>data('unrecognized'));
});
