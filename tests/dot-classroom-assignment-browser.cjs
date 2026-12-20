const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(__dirname,'..'));
const src=fs.readFileSync(path.join(root,'js/atlas.js'),'utf8');
const begin=src.indexOf(' async function classroom(){'),end=src.indexOf('\n async function page(i)',begin);
assert.ok(begin>=0&&end>begin);
const real=src.slice(begin,end);
const fixture=`<meta charset="utf-8"><main id="area"></main><input id="finder"><script>
const area=document.querySelector('#area'),finder=document.querySelector('#finder'),uid='student-fictional',rank='student',view='11';
const calls=[];let scenario='different',mode='known',dataText='';const has=()=>false;
function node(p,k,v){const t=document.createElement(k);if(v!==undefined)t.textContent=v;p.append(t);return t;}
function button(p,l,f){const b=node(p,'button');node(b,'span',l);b.setAttribute('aria-label',l);b.type='button';b.addEventListener('click',f);return b;}
function field(p,l,v='',t){const e=node(node(p,'label',l),t==='textarea'?'textarea':'input');e.value=v;return e;}
const room={id:'test-room',subject:'قاعة تدريب',university:'جامعة خيالية',department:'طب حياتي',stage:'الأولى',teacher:false};
const t={id:'exercise-one',body:'واجب تجريبي',due:new Date(Date.now()+3600000).toISOString(),resource:'11',answers:[]};
function answer(){return {id:'answer-1',task:t.id,student:scenario==='different'?'another-fictional':uid,body:dataText,submitted:new Date().toISOString(),grade:0,feedback:''};}
const sbClient={async rpc(name,{cmd}){
 calls.push(cmd);if(name!=='bio_learning')throw Error('incorrect API');
 if(cmd.op==='submit'){dataText=cmd.body;return mode==='lost'?{data:null,error:{code:'fixture-timeout'}}:{data:{ok:true,id:'answer-1'},error:null};}
 return {error:null,data:cmd.op==='list'?[room]:[{...t,answers:dataText?[answer()]:[]}]};
}};
void (async()=>{ ${real}\nawait classroom();})();
</script>`;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-background-networking']});try{
 for(const width of [390,1200]){
  const p=await b.newPage({viewport:{width,height:820},hasTouch:width===390,offline:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.setContent(fixture);
  const select=()=>p.getByRole('button',{name:/قاعة تدريب/}).click(),answer=p.locator('textarea'),note=p.getByRole('status');
  await select();await p.getByRole('button',{name:'تسليم الحل'}).click();await note.getByText(/اكتب حلاً نصياً/).waitFor();
  await answer.fill('  جواب اصطناعي أول  ');await p.getByRole('button',{name:'تسليم الحل'}).click();
  await note.getByText(/لم يظهر الإصدار المطابق/).waitFor();
  assert.equal(await answer.inputValue(),'  جواب اصطناعي أول  ');
  await answer.fill('مسودة جديدة لم تُرسل');await p.evaluate(()=>{scenario='exact'});
  await p.getByRole('button',{name:'تحقّق من التسليم'}).click();
  await note.getByText(/تأكد تسليم الإصدار/).waitFor();assert.equal(await answer.inputValue(),'مسودة جديدة لم تُرسل');
  assert.ok((await p.locator('summary').allTextContents()).some(x=>x.includes('0 / 100')));
  assert.deepEqual(await p.evaluate(()=>calls.filter(x=>x.op==='submit').map(x=>x.body)),['جواب اصطناعي أول']);
  await p.getByRole('button',{name:'العودة إلى قاعاتي'}).click();
  await select();assert.equal(await answer.inputValue(),'مسودة جديدة لم تُرسل');
  await p.evaluate(()=>{mode='lost'});await p.getByRole('button',{name:'تسليم الحل'}).click();
  await note.getByText(/لم يَصِل رقم تسليم/).waitFor();assert.equal(await answer.inputValue(),'مسودة جديدة لم تُرسل');
  await p.getByRole('button',{name:'تحقّق من التسليم'}).click();
  await note.getByText(/لم يَصِل رقم تسليم/).waitFor();
  assert.deepEqual(await p.evaluate(()=>calls.filter(x=>x.op==='submit').map(x=>x.body)),['جواب اصطناعي أول','مسودة جديدة لم تُرسل']);
  assert.deepEqual(errors,[]);await p.close();console.log('PASS',width,'real classroom controls, one submit, wrong-owner readback, exact confirmation and zero, lost acknowledgement remains read-only');
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
