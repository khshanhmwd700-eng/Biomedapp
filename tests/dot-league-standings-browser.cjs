const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(__dirname,'..'));
const src=fs.readFileSync(path.join(root,'js/atlas.js'),'utf8'),begin=src.indexOf(' async function league(){'),end=src.indexOf('\n // Phase 3.',begin);
assert.ok(begin>=0&&end>begin);
const real=src.slice(begin,end);
function fixture(mode){return `<meta charset="utf-8"><main id="area"></main><script>
const lesson=document.querySelector('#area'),rank='student',calls=[];let revision=0;
function show(html){lesson.innerHTML=html;}
function button(parent,label,action){const b=document.createElement('button');b.textContent=label;b.addEventListener('click',action);parent.append(b);return b;}
const grading=${JSON.stringify(mode)}==='judge';
const date=offset=>new Date(Date.now()+offset*60e3).toISOString();
const roster=[{id:'one',university:'جامعة أ',squad:'فريق أ',captain:'cap-a'},{id:'two',university:'جامعة ب',squad:'فريق ب',captain:'cap-b'}];
const state={seasons:[{id:'demo-season',title:'موسم وهمي',category:'تدريب',brief:'مشروع وهمي',starts:date(-40),deadline:date(-20),closing:date(grading?20:-10)}],clubs:[],members:[],teams:roster,entries:grading?[{team:'one',answer:'تسليم خيالي'}]:[],judges:grading?[{judge:'fixture'}]:[],scores:grading?[{team:'one'}]:[]};
const agg=[{team:'one',university:'جامعة أ',squad:'فريق أ',reviews:2,average:87.5,rank:1},{team:'two',university:'جامعة ب',squad:'فريق ب',reviews:2,average:87.5,rank:1}];
const complete=v=>Promise.resolve({data:v,error:null});
const sbClient={auth:{getUser:()=>complete({user:{id:'fixture'}})},from(n){return{select(columns){
 const table=n.slice(4);const params={};
 const q={order(){return q},eq(k,v){params[k]=v;return q},then(resolve,reject){calls.push({table,columns,params});return complete(state[table]).then(resolve,reject)}};return q;
 }}},rpc(n,params){calls.push({n,params});return ${JSON.stringify(mode)}==='missing'?Promise.resolve({error:{code:'42883'},data:null}):complete({closed:!grading,standings:grading?[]:agg});}};
${real}
void league();
</script>`;}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-background-networking']});try{
 for(const width of [390,1200]){
  const p=await b.newPage({viewport:{width,height:850},offline:true});const faults=[];p.on('pageerror',e=>faults.push(e.message));
  await p.setContent(fixture('published'));
  await p.getByText('صدرت نتائج الموسم',{exact:true}).waitFor();
  const details=p.locator('ol details');
  assert.equal(await details.count(),2);const rows=await details.allTextContents();
  assert.ok(rows.every(x=>x.includes('المركز ١')||x.includes('المركز 1')));
  await details.first().locator('summary').click();
  await details.first().getByRole('button',{name:'سجل الجامعة عبر المواسم'}).click();
  await details.first().getByText(/موسم وهمي · فريق أ · 87\.50/).waitFor();
  assert.equal(await p.evaluate(()=>calls.some(x=>x.table==='scores')),false);
  assert.equal(await p.evaluate(()=>calls.filter(x=>x.n==='bio_league_standings').length),2);
  await p.goto('about:blank');await p.setContent(fixture('missing'));
  await p.getByText('النتائج الرسمية غير متاحة من الخادم حالياً',{exact:true}).waitFor();
  assert.equal(await p.getByText('صدرت نتائج الموسم',{exact:true}).count(),0);
  assert.equal(await p.evaluate(()=>calls.some(x=>x.table==='scores')),false);
  await p.goto('about:blank');await p.setContent(fixture('judge'));await p.getByText('تم التحكيم',{exact:true}).waitFor();
  assert.deepEqual(await p.evaluate(()=>calls.filter(x=>x.table==='scores')),[{table:'scores',columns:'team',params:{season:'demo-season',judge:'fixture'}}]);
  assert.equal(await p.getByText('صدرت نتائج الموسم',{exact:true}).count(),0);
  assert.deepEqual(faults,[]);await p.close();console.log('PASS',width,'server aggregates only, shared rank, archive, missing-RPC fallback, only own team marks in judging');
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
