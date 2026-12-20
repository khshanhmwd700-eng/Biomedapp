import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFileSync,readdirSync } from 'node:fs';
import path from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const repo=path.resolve(process.env.BIOMEDAPP_REPO||path.join(import.meta.dirname,'..'));
const dir=path.resolve(process.env.BIOMEDAPP_ROOT||path.join(repo,'tools/mobile-preview'));
const install=process.env.PARTICIPATION_SQL||path.join(repo,'supabase/experimental/hosted-review/fixture-participation-staged.sql');
const host='https://participation-flow.invalid', target='https://rmbdcngpkpytlkegwnpr.supabase.co';
const uid=x=>'00000000-0000-4000-8000-'+x.toString().padStart(12,'0');
const emails={owner:'dot-owner@example.invalid',student:'dot-student@university.invalid'};
async function scope(db,name){
 await db.exec("RESET ROLE; SET ROLE authenticated");
 await db.query("select set_config('dot.uid',$1,false),set_config('dot.email',$2,false)",[uid(name==='owner'?1:2),emails[name]]);
}
const get=(db,cmd)=>db.query('select public.biomedapp_fixture_participation($1::jsonb) as out',[JSON.stringify(cmd)]).then(r=>r.rows[0].out);
const sql=f=>readFileSync(path.join(repo,f),'utf8');
async function init(db){
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('dot.uid',true),'')::uuid $$;
  CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT 'authenticated'::text $$;
  CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT jsonb_build_object('email',current_setting('dot.email',true)) $$;
  GRANT USAGE ON SCHEMA auth TO anon,authenticated;
  CREATE TABLE auth.users(id uuid PRIMARY KEY,email text NOT NULL,email_confirmed_at timestamptz);`);
 await db.query('INSERT INTO auth.users VALUES ($1,$2,now()),($3,$4,now())',[uid(1),emails.owner,uid(2),emails.student]);
 await db.exec(sql('tests/dot-supabase-legacy.sql'));
 for(const f of readdirSync(path.join(repo,'supabase/migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(sql('supabase/migrations/'+f));
 await db.exec(sql('supabase/experimental/hosted-review/BIOMEDAPP_TEST_RECORDS_MOBILE.sql'));
}
const types={'/icon-512.png':'image/png','/preview-academic.html':'text/html;charset=utf-8','/js/preview-academic.js':'application/javascript','/js/participation-pdf.js':'application/javascript','/preview-records.css':'text/css'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const width of [390,1200]){
  const db=new PGlite();await init(db);
  const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===390,acceptDownloads:true});
  const external=[],errors=[],ops=[];let installed=false, pending=Promise.resolve();
  await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url()),q=r.request();
   if(u.origin===host){if(/^\/assets\/fonts\/participation\/(noto-kufi-arabic-(arabic|latin)|noto-naskh-arabic-arabic)\.woff2$/.test(u.pathname))return r.fulfill({path:path.join(dir,u.pathname),contentType:'font/woff2'});return types[u.pathname]?r.fulfill({path:path.join(dir,u.pathname),contentType:types[u.pathname]}):r.abort();}
   if(u.origin!==target){external.push(u.href);return r.abort();}
   const headers={'access-control-allow-origin':host,'access-control-allow-methods':'POST,GET,OPTIONS','access-control-allow-headers':'apikey,authorization,content-type'};
   const respond=(json,status=200)=>r.fulfill({status,json,headers});
   if(q.method()==='OPTIONS')return r.fulfill({status:204,headers,body:''});
   assert.equal(q.headers().apikey,'sb_publishable_fixtureKey');
   const d=q.postDataJSON()||{}, role=q.headers().authorization?.split(' ')[1];
   if(u.pathname==='/auth/v1/token')return respond({access_token:d.email===emails.owner?'owner':'student'});
   assert.ok(role in emails);
   if(u.pathname==='/auth/v1/user')return respond({id:uid(role==='owner'?1:2),email:emails[role]});
   if(u.pathname==='/auth/v1/logout')return r.fulfill({status:204,headers,body:''});
   if(u.pathname.endsWith('/biomedapp_fixture_integration_capabilities'))return respond({fixture_version:'biomedapp-hosted-fixture-v1',project_deposits:true});
   if(u.pathname.endsWith('/biomedapp_fixture_project_review_read'))return respond(null);
   if(!u.pathname.endsWith('/biomedapp_fixture_participation')||!installed)return respond({code:'PGRST202'},404);
   ops.push([role,d.cmd.op]);
   const current=pending.then(async()=>{await scope(db,role);return get(db,d.cmd);});
   pending=current.catch(()=>{});
   try{return respond(await current)}catch(e){return respond({code:e.code||'fixture_failure'},400)}
  });
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(7000);
  await page.goto(host+'/preview-academic.html');
  const selector=id=>page.locator('#'+id), submit=id=>selector(id).locator('button[type="submit"],button:not([type])').click();
  const msg=s=>selector('pResult').getByText(s,{exact:false}).waitFor();
  const sign=async r=>{await selector('role').selectOption(r);await selector('key').fill('sb_publishable_fixtureKey');await selector('password').fill('test-only');await selector('connect').click();await selector('active').waitFor();};
  const close=async()=>{await selector('close').click();await selector('signin').waitFor()};
  await sign('owner');assert.equal(await selector('participationTools').isVisible(),false);await close();
  await db.exec(readFileSync(install,'utf8'));installed=true;
  await sign('owner');await selector('participationIssue').waitFor();
  const event='ورشة أجهزة طبية تجريبية',organizer='فريق الموسوعة التجريبي';
  await selector('pEvent').fill(event);await selector('pOrganizer').fill(organizer);await selector('pDate').fill('2026-12-20');
  await submit('participationIssue');await msg('تأكد إصدار');const serial=await selector('pSerial').inputValue();
  assert.match(serial,/^[a-f0-9-]{36}$/);await close();
  await sign('student');assert.equal(await selector('participationIssue').isVisible(),false);
  await selector('participationList').click();await msg('قُرئت الشهادات');
  await selector('pRows').getByRole('button',{name:new RegExp(event)}).click();await selector('pDownload').waitFor();
  assert.equal(await selector('participationRevoke').isVisible(),false);
  const downloaded=page.waitForEvent('download');await selector('pDownload').click();
  const cert=await downloaded;assert.equal(cert.suggestedFilename(),'BIOMEDAPP-Participation-TEST-'+serial+'.pdf');
  const proof=readFileSync(await cert.path());assert.equal(proof.subarray(0,8).toString(),'%PDF-1.4');
  assert.ok(proof.includes(Buffer.from('/URI (https://t.me/Biomedapp)')));
  const final=process.env.ROYAL_PROOF;if(final&&width===390)await cert.saveAs(final);
  await close();await sign('owner');await selector('pSerial').fill(serial);await submit('participationRead');await msg('تحقّق الخادم');
  await selector('pConfirm').check();await submit('participationRevoke');await msg('تأكد إلغاء');
  assert.equal(await selector('pDownload').isVisible(),false);await close();await sign('student');
  await selector('pSerial').fill(serial);await submit('participationRead');await msg('تحقّق الخادم');
  assert.match(await selector('pDetail').textContent(),/ملغاة/);assert.equal(await selector('pDownload').isVisible(),false);
  assert.deepEqual(ops.filter(([,op])=>op==='issue'||op==='revoke'),[['owner','issue'],['owner','revoke']]);
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  console.log('PASS '+width+': disabled without SQL; real isolated PostgreSQL owner issue, student read and download, owner revoke, student sees revoked; no external network.');
  await ctx.close();await db.close();
 }
}finally{await browser.close()}
