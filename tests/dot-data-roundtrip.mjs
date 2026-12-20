import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from "node:url";
import vm from 'node:vm';
const repo=process.argv[2] || fileURLToPath(new URL("..", import.meta.url));
const database=process.argv[3] || join(repo,"js","database.js");
const data=JSON.parse(readFileSync(join(repo,'data.json'),'utf8'));
const seed=JSON.parse(readFileSync(join(repo,'seed.json'),'utf8'));
const storage=new Map();
const ctx=vm.createContext({console, window:{}, localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
for(const f of [join(repo,'js/config.js'),database]) vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
const canon=x=>JSON.parse(JSON.stringify(x));
function load(raw){
 storage.set('biomed_encyclopedia_v25',JSON.stringify(raw));
 return ctx.loadStore();
}
const groups=(from,to)=>{
 for (const [k,v] of Object.entries(from.items)) {
   assert.ok(Array.isArray(to.items[k]),'missing category '+k);
   assert.deepEqual(Array.from(to.items[k],x=>x.id),v.map(x=>x.id),'changed source IDs in '+k);
 }
};
let n=0;
function check(label,body){try{body();n++;console.log('PASS',label);}catch(e){console.error('FAIL',label,e.message);process.exitCode=1;}}
check('bundled data.json retains all 9 rows and three legacy sections',()=>{
 const out=load(data);
 groups(data,out);
 assert.equal(Object.values(data.items).flat().length,9);
 for (const k of ['robotics','orthotics','rehab']) assert.ok(out.departments.some(d=>d.key===k));
});
check('bundled seed.json retains 8 original rows and legacy sections',()=>{
 const out=load(seed);
 groups(seed,out);
 for (const k of ['robotics','orthotics','rehab']) assert.ok(out.departments.some(d=>d.key===k));
});
check('custom definitions/order and explicit empty category unchanged, unknown data retained',()=>{
 const raw={departments:[{key:'rehab',title:'اسم قسم التأهيل المخصص',note:'Custom'},{key:'devices',title:'My custom title'}],items:{rehab:[],devices:[],extra:[{id:'e'}],other:[],notABucket:{id:'ignored'}}};
 const out=load(raw);
 assert.deepEqual(canon(out.departments),raw.departments);
 assert.deepEqual(canon(out.items.rehab),[]);
 assert.deepEqual(canon(out.items.devices),[]);
 assert.deepEqual(canon(out.unmappedItems.extra),[{id:'e'}]);
 assert.deepEqual(canon(out.unmappedItems.other),[]);
 assert.equal(Object.hasOwn(out.items,'notABucket'),false);
});
check('own reserved category names remain inert, unpromoted, and round-trip',()=>{
 const raw=JSON.parse('{"items":{"__proto__":[{"id":"p"}],"constructor":[{"id":"c"}],"prototype":[{"id":"t"}],"odd bucket":[{"id":"o"}]}}');
 const out=load(raw);
 assert.equal(Object.getPrototypeOf(out.items),null);
 assert.equal(Object.getPrototypeOf(out.unmappedItems),null);
 for (const key of Object.keys(raw.items)) {
   assert.ok(Object.hasOwn(out.unmappedItems,key));
   assert.deepEqual(canon(out.unmappedItems[key]),raw.items[key]);
   assert.equal(out.departments.some(d=>d.key===key),false);
   assert.equal(Object.hasOwn(out.items,key),false);
 }
 ctx.saveLocalStore(out);
 const reread=ctx.loadStore();
 for (const k of Object.keys(raw.items)) assert.deepEqual(canon(reread.unmappedItems[k]),raw.items[k]);
});
check('mixed known, legacy, and unknown/empty lists remain stable after save and reload',()=>{
 const raw={items:{devices:[],orthotics:[{id:'legacy'}],'archive-2026':[null,{id:'unknown'}],rehab:[]},dictionary:[]};
 const out=load(raw);
 assert.equal(out.items.devices.length,0);
 assert.equal(out.items.orthotics[0].id,'legacy');
 assert.deepEqual(canon(out.unmappedItems['archive-2026']),raw.items['archive-2026']);
 assert.ok(out.departments.some(d=>d.key==='rehab'));
 assert.equal(out.departments.some(d=>d.key==='archive-2026'),false);
 ctx.saveLocalStore(out);
 assert.deepEqual(canon(ctx.loadStore()),canon(out));
});
check('same-key archives preserve both buckets without changing active records or duplicating on reload',()=>{
 const raw={departments:[{key:'devices',title:'Existing'}],items:{devices:[],orphan:[{id:'same',title:'Current'}]},unmappedItems:{devices:[{id:'archive-device'}],orphan:[{id:'same',title:'Earlier'}]}};
 const out=load(raw);
 assert.deepEqual(canon(out.items.devices),[]);
 assert.deepEqual(canon(out.unmappedItems.devices),raw.unmappedItems.devices);
 assert.deepEqual(canon(out.unmappedItems.orphan),[...raw.items.orphan,...raw.unmappedItems.orphan]);
 assert.equal(Object.hasOwn(out.items,'orphan'),false);
 ctx.saveLocalStore(out);
 assert.deepEqual(canon(ctx.loadStore()),canon(out));
});
check('configured custom and fixed legacy archive buckets recover only with no active bucket',()=>{
 const custom=load({departments:[{key:'custom',title:'Custom title'}],unmappedItems:{custom:[{id:'restored'}]}});
 assert.equal(custom.departments[0].title,'Custom title');
 assert.equal(custom.items.custom[0].id,'restored');
 assert.equal(Object.hasOwn(custom.unmappedItems,'custom'),false);
 const legacy=load({unmappedItems:{rehab:[{id:'rehab-archived'}],notConfigured:[{id:'stays-archived'}]}});
 assert.equal(legacy.items.rehab[0].id,'rehab-archived');
 assert.equal(Object.hasOwn(legacy.items,'notConfigured'),false);
 assert.equal(legacy.unmappedItems.notConfigured[0].id,'stays-archived');
});
check('no usable explicit definitions cannot discard the backup',()=>{
 const out=load(JSON.parse('{"departments":[null,{"key":"__proto__","title":"Not a section"}],"items":{"__proto__":[{"id":"still-archived"}],"robotics":[{"id":"known-legacy"}]}}'));
 assert.equal(out.items.robotics[0].id,'known-legacy');
 assert.equal(out.unmappedItems.__proto__[0].id,'still-archived');
 assert.equal(out.departments.some(d=>d.key==='__proto__'),false);
});
console.log('PASS COUNT',n+'/8');
