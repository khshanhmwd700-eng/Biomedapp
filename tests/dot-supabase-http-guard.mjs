import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const driver=fileURLToPath(new URL('./dot-supabase-check.mjs',import.meta.url));
const mockEnv={
  ...process.env,
  DOT_SUPABASE_URL:'http://127.0.0.1:54321',
  DOT_SUPABASE_LOCAL_ANON_KEY:'sb_publishable_fictional_fake',
  DOT_SUPABASE_OWNER_PASSWORD:'fixture-owner-fake',
  DOT_SUPABASE_STUDENT_PASSWORD:'fixture-student-fake',
};
const run=(env={})=>new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[driver,'http'],{env:{...mockEnv,...env},stdio:['ignore','pipe','pipe']});
  let out='';
  child.stdout.on('data',buf=>{out+=buf;});
  child.stderr.on('data',buf=>{out+=buf;});
  child.on('error',reject);
  child.on('close',code=>resolve({code,out}));
});
async function failure(env,expected){
  const result=await run(env);
  assert.equal(result.code,1);
  assert.match(result.out,expected);
}
let requests=[], mode='unready';
const server=createServer((req,res)=>{
  requests.push([req.method,req.url]);
  if(mode==='redirect'){
    res.writeHead(302,{Location:'http://127.0.0.1:54321/unexpected-follow'});
    res.end();
    return;
  }
  res.writeHead(200,{'Content-Type':'application/json'});
  res.end(JSON.stringify([{marker:'biomedapp-dot-fictional-local-v1',ready:false}]));
});
try{
  await new Promise((resolve,reject)=>server.once('error',reject).listen(54321,'127.0.0.1',resolve));
  await failure({DOT_SUPABASE_URL:'https://remote.example.invalid'},/Local fixture only/);
  assert.deepEqual(requests,[]);
  console.log('PASS remote origin refuses before any localhost request (no remote network used)');
  await failure({DOT_SUPABASE_LOCAL_ANON_KEY:'sb_secret_fictional_fake'},/never accepted/);
  assert.deepEqual(requests,[]);
  console.log('PASS secret key refuses before a request');
  await failure({},/ready/);
  assert.equal(requests.length,1);
  assert.match(requests[0][1],/^\/rest\/v1\/dot_supabase_fixture_guard\?/);
  assert.equal(requests[0][0],'GET');
  console.log('PASS unready fixture attempts only the marker GET, no Auth or writes');
  requests=[]; mode='redirect';
  await failure({},/fetch failed/);
  assert.equal(requests.length,1);
  assert.match(requests[0][1],/^\/rest\/v1\/dot_supabase_fixture_guard\?/);
  console.log('PASS redirect not followed');
}finally{await new Promise(resolve=>server.close(resolve));}
