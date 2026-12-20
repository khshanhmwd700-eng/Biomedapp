const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(__dirname,'..'));
const src=fs.readFileSync(path.join(root,'js/atlas.js'),'utf8');
const begin=src.indexOf(' async function classroom(){'),end=src.indexOf('\n async function page(i)',begin);
assert.ok(begin>=0&&end>begin);
const real=src.slice(begin,end);
const fixture=`<meta charset="utf-8"><main id="area"></main><input id="finder"><script>
const area=document.querySelector('#area'),finder=document.querySelector('#finder'),uid='student-fictional',rank='student',view='11';
const calls=[];let shape='unrelated',successId='room-confirmed';const has=()=>false;
function node(p,k,v){const t=document.createElement(k);if(v!==undefined)t.textContent=v;p.append(t);return t;}
function button(p,l,f){const b=node(p,'button',l);b.type='button';b.addEventListener('click',f);return b;}
function field(p,l){return node(node(p,'label',l),'input');}
const room={id:'room-confirmed',subject:'قاعة المحاكاة',university:'جامعة خيالية',department:'طب حياتي',stage:'الأولى',teacher:false};
const other={...room,id:'room-other',subject:'قاعة غير مطابقة'};
const replies={unrelated:[other],duplicates:[room,room],exact:[room]};
const sbClient={async rpc(name,{cmd}){calls.push(cmd);if(name!=='bio_learning')throw Error('incorrect API');return {error:null,data:cmd.op==='join'?{ok:true,id:successId}:cmd.op==='tasks'?[]:replies[shape]};}};
${real}
void classroom();
</script>`;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-background-networking']}); try{
 for(const width of [390,1200]) {
  const p=await b.newPage({viewport:{width,height:820},hasTouch:width===390,offline:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.setContent(fixture);
  const invite=p.getByLabel('رمز الدعوة'),alert=p.getByRole('status');
  await invite.waitFor();await invite.press('Enter');await alert.getByText(/أدخل رمز الدعوة/).waitFor();
  assert.deepEqual(await p.evaluate(()=>calls.map(x=>x.op)),['list']);
  await invite.fill(' ABC-FAKE ');
  await invite.press('Enter');await alert.getByText(/لم تُؤكَّد/).waitFor();
  assert.equal(await invite.inputValue(),' ABC-FAKE ');
  await p.evaluate(()=>{shape='duplicates'});await invite.press('Enter');
  await p.waitForFunction(()=>calls.length===4);await alert.getByText(/لم تُؤكَّد/).waitFor();
  assert.equal(await invite.inputValue(),' ABC-FAKE ');
  await p.evaluate(()=>{shape='exact'});await invite.press('Enter');
  await alert.getByText(/تأكّد الانضمام/).waitFor();assert.equal(await invite.inputValue(),'');
  assert.deepEqual(await p.evaluate(()=>calls.map(x=>x.op)),['list','join','list','list','list']);
  assert.equal(await p.evaluate(()=>calls[1].id),'ABC-FAKE');
  await p.getByRole('button',{name:/قاعة المحاكاة/}).click();
  await p.getByText('لا توجد واجبات بعد.').waitFor();
  await p.getByRole('button',{name:'العودة إلى قاعاتي'}).click();await invite.waitFor();
  await invite.fill('SECOND');await p.evaluate(()=>{successId=''});await invite.press('Enter');
  await alert.getByText(/تعذّر تأكيد العملية/).waitFor();assert.equal(await invite.inputValue(),'SECOND');
  assert.deepEqual(errors,[]);await p.close();console.log('PASS',width,'actual classroom DOM, single write across retries, malformed response and return');
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
