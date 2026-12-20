const assert=require("node:assert/strict");
const test=require("node:test");
const fs=require("node:fs");
const {preparePack,labValue,schema,targetForHash,reviewPlan}=require("../js/science-preview.js");
const fixture=()=>({
 schema,baselineIds:["existing"],
 catalog:{
  items:{devices:[{id:"existing",title:"Fictional monitor",description:"Reading < 5",quizQ:"Compare",quizA:"Reference"},
   {id:"existing",title:"Duplicate revision"},{id:"second",title:"Fictional local item"}]},
  dictionary:[{id:"d1",en:"Sample",ar:"عينة",def:"مثال"}],
  library:[{id:"ref1",title:"First reference",url:"https://example.invalid/ref"},{id:"ref2",title:"Same reference",link:"https://example.invalid/ref"}],
  projects:[{id:"p1",title:"Fictional project",labId:"lab1"}]
 },
 training:{
  labs:[{id:"lab1",title:"Ratio",inputs:[80,4],formula:"a / b"}],
  hospital:[{name:"Fictional ward",scenarios:[{deviceId:"existing",incident:"Fictional scenario",debrief:"Review"}, {deviceId:"missing",incident:"Unresolved"}]}],
  quiz:[{id:"q1",q:"  Question? ",a:"Model"},{id:"q2",q:"question",a:"Duplicate"}],
  tracks:[{title:"Track",labs:["lab1"]}],workshops:[["Workshop","Demonstration","Review"]]
 },
 review:[{title:"Pending review",meta:{base:0,deviceId:"existing"}},{title:"Same card",meta:{base:0,deviceId:"second"}}]
});
test("read-only preview leaves duplicates and unresolved records outside the displayed collection",()=>{
 const raw=fixture(),copy=JSON.stringify(raw);
 const a=preparePack(raw);
 assert.equal(JSON.stringify(raw),copy);
 assert.equal(a.duplicates,4);assert.equal(a.unresolved,1);assert.equal(a.overlaps,1);
 assert.equal(a.groups.catalog[0].legacyMatch,true);
 assert.deepEqual(a.groups.catalog.map(x=>x.title),["Fictional monitor","Fictional local item"]);
 assert.equal(a.groups.hospital[0].term,"Fictional monitor");
 assert.deepEqual(a.groups.projects[0].diagram,["Ratio"]);
 assert.equal(a.groups.review.length,1);assert.equal(a.groups.quiz.length,1);assert.equal(a.groups.library.length,1);
});
test("unexpected sections and structures are rejected",()=>{
 assert.throws(()=>preparePack({}));
 const raw=fixture();raw.catalog.items.unknown=[];
 assert.throws(()=>preparePack(raw));
});
test("fixed simulated operations and invalid domains; no data formula is executed",()=>{
 const cases=[[80,4],[0.8],[36,12],[40,.15],[120,6],[102,100],[70,100],[80,.5,.25]];
 assert.deepEqual(cases.map((x,i)=>labValue("lab"+(i+1),x)),[20,75,3,6,20,2,30,10]);
 assert.equal(labValue("lab1",[80,0]),null);assert.equal(labValue("lab2",[0]),null);
 assert.equal(labValue("lab5",[120,-6]),null);assert.equal(labValue("lab8",[2.5,1,1]),null);
 assert.equal(labValue("unknown",[1]),null);
});
if(process.env.DOT_SCIENCE_PRIVATE_PACK) test("recovered local fixture matches the recovered draft inventory",()=>{
 const raw=JSON.parse(fs.readFileSync(process.env.DOT_SCIENCE_PRIVATE_PACK,"utf8"));
 const a=preparePack(raw);
 assert.deepEqual(Object.fromEntries(Object.entries(a.groups).map(([k,v])=>[k,v.length])),
  {catalog:112,dictionary:112,library:25,projects:8,hospital:23,labs:8,quiz:120,tracks:4,workshops:4,review:19});
 assert.equal(a.unresolved,0);assert.equal(a.overlaps,5);assert.equal(a.duplicates,2);
 assert.equal(a.groups.hospital.reduce((n,r)=>n+r.wards.length,0),25);
 for(const row of raw.training.labs)assert.ok(Math.abs(labValue(row.id,row.inputs)-row.expected)<1e-8);
});

test("section links use a fixed allowlist and only the catalogue accepts a category",()=>{
 assert.deepEqual(targetForHash("#section=catalog&area=prosthetics"),{section:"catalog",area:"prosthetics"});
 assert.deepEqual(targetForHash("#section=labs&area=prosthetics"),{section:"labs",area:null});
 assert.deepEqual(targetForHash("#section=not-a-section&area=not-a-category"),{section:"catalog",area:null});
});
test("review export proposes work, not approval, and contains no scientific body",()=>{
 const raw=fixture();raw.catalog.items.devices[0].workflowStatus="published";
 const data=preparePack(raw);const plan=reviewPlan(data);
 assert.equal(plan.state,"pending_review");
 assert.equal(plan.automaticPublish,false);
 assert.deepEqual(plan.catalog.map(x=>x.proposed),["compare_existing","review_new_candidate"]);
 assert.deepEqual(plan.atlas,[{base:0,deviceId:"existing",proposed:"compare_existing_atlas_card"}]);
 assert.doesNotMatch(JSON.stringify(plan),/Fictional monitor|Reading < 5|example\.invalid/);
});
