import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const repo=path.resolve(process.argv[2]||path.join(path.dirname(fileURLToPath(import.meta.url)),'..'));
const scripts=['biomed-league-staging.sql','phase3-staging.sql','phase3-recovery.sql','phase3-access.sql'];
const defaultRights={
  owner:[true,true,true,true,true,true,true,true],
  student:[true,true,false,false,false,false,false,false],
  contributor:[true,true,false,false,false,false,false,false],
  reviewer:[true,true,false,false,false,true,true,false],
  editor:[true,true,true,true,true,true,true,false],
  content_manager:[true,true,true,true,true,true,true,true],
  super_admin:[true,true,true,true,true,true,true,true],
  guest:[true,false,false,false,false,false,false,false],
  suspended:[false,false,false,false,false,false,false,false],
};
const rights=['view','add','edit','delete','publish','review','approve','manage'];
const ids={};
const section='7';
const kind='مراجعة أرشيفية';
const db=new PGlite();
let count=0;
await db.waitReady;
const rows=async(sql,args=[]) => (await db.query(sql,args)).rows;
const one=async(sql,args=[]) => (await rows(sql,args))[0];
const test=async(label,fn)=>{await fn();console.log('PASS',label);count++;};
const actor=async (name)=>{
  const role=name==='guest'?'anon':'authenticated';
  await db.exec('reset role; set role '+role+';');
  await db.query("select set_config('test.uid',$1,false)",[ids[name]||'']);
};
const save=async(payload)=>(await one('select public.bio_save($1::jsonb) as id',[JSON.stringify(payload)])).id;
const find=async(id)=>(await one('select to_jsonb(item) as value from public.bio_items item where id=$1',[id]))?.value;
const versions=async(id)=>(await one('select public.bio_versions($1) as value',[id])).value;
const restore=async(id,version,updated)=>(await one('select public.bio_restore($1,$2,$3) as id',[id,version,updated])).id;
async function pending(title,body='Fictional educational draft. Not for clinical use.',submitter='student'){
  await actor(submitter);
  return save({section,kind,title,body,state:'pending',meta:{source:'https://example.invalid/docs',ref:'synthetic-'+title,category:'تمرين اختباري'}});
}
try{
  await db.exec(`
    create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    grant usage on schema auth to anon,authenticated;
    create table public.profiles(id uuid primary key references auth.users on delete cascade,
      role text,full_name text,email text,is_active bool default true,is_suspended bool default false);
    grant select,update,delete on public.profiles to authenticated;
  `);
  for(const role of Object.keys(defaultRights).filter(k=>k!=='guest')){
    const id='00000000-0000-0000-0000-'+String(Object.keys(ids).length+1).padStart(12,'0');
    ids[role]=id;
    await rows('insert into auth.users values($1)',[id]);
    await rows('insert into public.profiles(id,role,full_name,email,is_active,is_suspended) values($1,$2,$3,$4,$5,$6)',
      [id,role==='suspended'?'reviewer':role,'Fictional '+role,role+'@example.invalid',role!=='suspended',role==='suspended']);
  }
  for(const f of scripts){
    await db.exec(fs.readFileSync(path.join(repo,f),'utf8'));
    console.log('APPLIED',f);
  }

  for(const [name,expect] of Object.entries(defaultRights)){
    await actor(name);
    await test(name+' default rights in archive section',async()=>{
      const doc=(await one("select public.bio_rights(array[$1]::text[]) as value",[section])).value[section];
      assert.deepEqual(rights.map(flag=>doc[flag]),expect);
    });
  }
  const id=await pending('Fixture submission');
  await test('student sees own pending submission',async()=>{
    const row=await find(id);
    assert.equal(row.state,'pending');assert.equal(row.author,ids.student);
  });
  for(const name of ['guest','contributor','suspended']){
    await actor(name);
    await test(name+' cannot see someone else’s pending archive',async()=>assert.equal(await find(id),undefined));
  }
  await actor('reviewer');
  await test('independent reviewer sees pending and approves without changing content',async()=>{
    const first=await find(id); assert.equal(first.state,'pending');
    assert.equal(await save({...first,state:'published'}),id);
    const published=await find(id);
    assert.equal(published.state,'published'); assert.equal(published.body,first.body); assert.deepEqual(published.meta,first.meta); assert.equal(published.author,ids.student);
  });
  await actor('guest');
  await test('guest can read only after publication',async()=>assert.equal((await find(id)).state,'published'));

  for(const name of ['editor','content_manager','super_admin','owner']){
    const other=await pending('Fixture review by '+name);
    await actor(name);
    await test(name+' can approve an independently authored archive proposal',async()=>{
      const row=await find(other);assert.equal(row.state,'pending');
      assert.equal(await save({...row,state:'published'}),other);
      assert.equal((await find(other)).state,'published');
    });
  }
  const rejected=await pending('Fixture returned for revision');
  await actor('reviewer');
  await test('independent reviewer rejects pending proposal',async()=>{
    assert.equal(await save({...await find(rejected),state:'rejected'}),rejected);
    assert.equal((await find(rejected)).state,'rejected');
  });
  await actor('guest');
  await test('rejected proposal is not public',async()=>assert.equal(await find(rejected),undefined));
  await actor('student');
  await test('author revises and resubmits a rejected archive',async()=>{
    const row=await find(rejected);
    assert.equal(row.state,'rejected');
    assert.equal(await save({...row,state:'pending',body:'Revised fictional draft'}),rejected);
    assert.equal((await find(rejected)).state,'pending');
  });

  await actor('editor');
  await test('editor can hide a published archive entry',async()=>{
    assert.equal(await save({...await find(id),state:'hidden'}),id);
    assert.equal((await find(id)).state,'hidden');
  });
  await actor('guest');
  await test('hidden archive is no longer visible to a guest',async()=>assert.equal(await find(id),undefined));
  await actor('content_manager');
  await test('versions are owner-only for shared archive entries',async()=>assert.deepEqual(await versions(id),[]));
  await actor('owner');
  let snapshot;
  await test('owner lists prior snapshot for the hidden archive entry',async()=>{
    const list=await versions(id); assert.equal(list.length,1); snapshot=list[0];
    assert.equal(snapshot.title,'Fixture submission');
    assert.equal(snapshot.body,'Fictional educational draft. Not for clinical use.');
  });
  await test('owner restores the actual saved published snapshot and its metadata',async()=>{
    const current=await find(id);assert.equal(await restore(id,snapshot.seq,current.updated),id);
    const restored=await find(id);
    assert.equal(restored.state,'published');assert.equal(restored.title,snapshot.title);
    assert.equal(restored.body,snapshot.body);assert.equal(restored.meta.ref,'synthetic-Fixture submission');
    assert.equal(restored.author,ids.student);
  });
  await actor('guest');
  await test('guest sees the restored, published entry again',async()=>assert.equal((await find(id)).state,'published'));
  await test('UI-compatible author/reviewer/owner roles complete the archive lifecycle',async()=>{
    const sample=await pending('Editor-authored fictional archive',undefined,'editor');
    await actor('reviewer');
    const proposal=await find(sample);assert.equal(proposal.author,ids.editor);
    await save({...proposal,state:'published'});
    await actor('editor');
    await save({...await find(sample),state:'hidden'});
    await actor('owner');
    const [prior]=await versions(sample);
    assert.equal(await restore(sample,prior.seq,(await find(sample)).updated),sample);
    await actor('guest');
    assert.equal((await find(sample)).state,'published');assert.equal((await find(sample)).author,ids.editor);
  });
}finally{
  console.log('SCIENCE ARCHIVE SQL CONTRACT:',count,'checks passed');
  await db.close();
}
