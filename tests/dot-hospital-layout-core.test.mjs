import assert from 'node:assert/strict';
import test from 'node:test';
import {createHospitalLayout} from '../js/hospital-layout-core.js';
const core=(more={})=>createHospitalLayout({prototypes:{chair:{width:1,depth:1},desk:{width:2,depth:1}},
 bounds:{minX:0,maxX:30,minZ:0,maxZ:30},...more});
const item=(x,z,rotation=0,prototype='chair')=>({prototype,x,z,rotation});
test('snap and normalize requested pose; state untouched',()=>{
 const c=core(), old=c.empty(), r=c.upsert(old,item(2.11,3.19,-91));
 assert.deepEqual(r.item,{id:'f1',prototype:'chair',x:2,z:3.25,rotation:270});assert.equal(old.items.length,0);
});
test('rotated full footprint bounds and edge contact',()=>{
 const c=core(), first=c.upsert(c.empty(),item(1,.5,0,'desk'));
 assert(first.ok);assert.equal(c.upsert(c.empty(),item(1,.5,90,'desk')).error,'out-of-bounds');
 assert(c.upsert(first.layout,item(2.5,.5)).ok);
 assert.equal(c.upsert(first.layout,item(2.25,.5)).error,'overlap');
});
test('injected region gets entire frozen rectangle and rejects outside',()=>{
 const c=core({canPlace:r=>Object.isFrozen(r)&&r.maxX<=5});
 assert(c.upsert(c.empty(),item(4.5,3)).ok);assert.equal(c.upsert(c.empty(),item(4.75,3)).error,'outside-region');
 const invalid=core({canPlace:()=>Promise.resolve(true)});
 assert.equal(invalid.upsert(invalid.empty(),item(2,2)).error,'outside-region');
});
test('moves and rotations ignore self, never mutate an old state',()=>{
 const c=core(), first=c.upsert(c.empty(),item(4,4));
 const moved=c.upsert(first.layout,{...first.item,x:4.25,rotation:89});
 assert(moved.ok);assert.equal(moved.item.id,'f1');assert.equal(moved.item.rotation,90);assert.equal(first.item.x,4);
 assert.equal(c.upsert(moved.layout,{...moved.item,id:'f99'}).error,'not-found');
});
test('deterministic ids are not recycled after remove/reload',()=>{
 const c=core(), first=c.upsert(c.empty(),item(1,1));
 const removed=c.remove(first.layout,first.item.id);
 const restored=c.parse(c.serialize(removed.layout).json);
 assert(restored.ok);assert.equal(c.upsert(restored.layout,item(1,1)).item.id,'f2');
});
test('20-item ceiling and exact entry schema',()=>{
 const c=core();let s=c.empty();
 for(let i=1;i<=20;i++){const r=c.upsert(s,item(i,5));assert(r.ok);s=r.layout;}
 assert.equal(c.upsert(s,item(21,5)).error,'limit');
 assert.equal(c.upsert(c.empty(),{...item(1,1),note:'not accepted'}).error,'invalid-item');
});
test('stored version/schema/prototype/coordinates and collision checked before restore',()=>{
 const c=core(), first=c.upsert(c.empty(),item(2,2)).layout;
 const round=c.parse(c.serialize(first).json);
 assert.deepEqual(round.layout,first);
 for(const bad of [
 {...first,version:2},{...first,notes:'discard'},{...first,next:1},
 {...first,items:[{...first.items[0],prototype:'unknown'}]},
 {...first,items:[{...first.items[0],rotation:15}]},
 {...first,items:[{...first.items[0],x:2.01}]},
 {...first,next:3,items:[first.items[0],{...first.items[0],id:'f2'}]}
 ]) assert.equal(c.parse(JSON.stringify(bad)).ok,false);
 assert.equal(c.parse(' '.repeat(8193)).ok,false);
 assert.equal(c.parse('').ok,false);
});
test('separate layouts do not share state or allocate from one another',()=>{
 const c=core(), a=c.empty(), b=c.empty();
 const p=c.upsert(a,item(2,2)), q=c.upsert(b,item(8,8));
 assert.equal(p.item.id,q.item.id);assert.notEqual(p.layout.items[0].x,q.layout.items[0].x);
});
