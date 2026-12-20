import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
const here=path.dirname(fileURLToPath(import.meta.url));
const source=fs.readFileSync(process.argv[2]||path.join(here,'..','js','auth.js'),'utf8');
const A={id:'fixture-a',email:'a@example.invalid'}, B={id:'fixture-b',email:'b@example.invalid'};
const verified=(user,cue='fresh')=>({id:user.id,full_name:user.id+':'+cue,role:'student',is_active:true,is_suspended:false});
function defer(){let resolve;const promise=new Promise(ok=>resolve=ok);return {promise,resolve};}
const micro=async()=>{for(let i=0;i<16;i++)await Promise.resolve();};

function harness({getSession,signIn,ensure,activity,realProfile}={}){
 const h={user:null,profile:null,listener:null,locked:false,timers:[],requests:[],sdkCalls:[],shown:[],history:[],recovery:0,methodCalls:[]};
 const elements=new Map();
 const elem=(id)=>{if(!elements.has(id))elements.set(id,{value:'',style:{},classList:{add(){},remove(){}}});return elements.get(id);};
 const liveAuth={
   getUser:async()=>{
     assert.equal(h.locked,false,'getUser cannot run on Auth callback stack');
     h.sdkCalls.push('auth.getUser');return { data:{user:h.user},error:null };
   },
   getSession:()=>getSession?getSession():Promise.resolve({data:{session:null},error:null}),
   onAuthStateChange:cb=>{h.listener=cb;return {data:{subscription:{unsubscribe(){}}}};},
   signInWithPassword:async x=>{h.methodCalls.push(x); if(signIn)return signIn(h,x); h.emit('SIGNED_IN',A);return {data:{user:A},error:null};},
   signOut:async()=>{h.emit('SIGNED_OUT',null);return {error:null};}
 };
 const context=vm.createContext({window:{},document:{getElementById:elem},localStorage:{getItem:()=>null},
  setTimeout:fn=>{h.timers.push(fn);return h.timers.length;}, clearTimeout(){},
  console:{warn(){},error(){}},alert(){},
  sbClient:{auth:liveAuth,from(table){
    assert.equal(h.locked,false);
    assert.equal(table,'profiles');
    h.sdkCalls.push('from:profiles');
    return {select(columns){
      assert.equal(columns,'*');
      return {eq(column,value){
        assert.equal(column,'id');assert.equal(value,h.user.id);
        return {maybeSingle:async()=>({data:realProfile,error:null})};
      }};
    }};
  }},showToast:str=>{h.shown.push(str);},closeBox(){},
  recordCloudActivity:async name=>{h.history.push(name);if(activity)await activity();}
 });
 vm.runInContext(source,context);
 context.__realEnsure=context.ensureUserProfile;
 Object.assign(context,{
  getSessionUserSafe:()=>h.user,setSessionUserSafe:user=>{h.user=user;},
  getProfileSafe:()=>h.profile,setProfileSafe:profile=>{h.profile=profile;},
  restoreTeamMembersIfMissing(){},readPersistedProfileOverride:()=>null,
  hasRecoveryParamsInUrl:()=>false,applyRolePermissions(){},renderProfileTab(){},renderTeamHub(){},
  openResetPasswordScreen:()=>{h.recovery++;},showRedAlertBanner(){},isValidEmail:()=>true,
  ensureUserProfile:user=>{
    h.requests.push({id:user.id,inCallback:h.locked});
    assert.equal(h.locked,false,'Same-client Auth/profile work ran in event callback');
    return ensure?ensure(user):Promise.resolve(verified(user));
  }
 });
 if(realProfile) vm.runInContext('ensureUserProfile = globalThis.__realEnsure',context);
 h.init=()=>context.initAuthSession();
 h.login=(password='  fictional password  ')=>{
   elem('loginUsernameInput').value='  a@example.invalid  ';
   elem('loginPasswordInput').value=password;
   return context.loginWithAccount();
 };
 h.emit=(event,user)=>{
   h.locked=true;
   try{return h.listener(event,user?{user}:null);}
   finally{h.locked=false;}
 };
 h.takeTimer=()=>h.timers.shift()?.();
 h.flush=async()=>{while(h.timers.length)await h.takeTimer();};
 return h;
}

let total=0;
async function check(label,fn){await fn();console.log('PASS',label);total++;}
await check('Auth event returns synchronously and hydrates only after callback stack',async()=>{
 const h=harness();await h.init();
 assert.equal(h.emit('SIGNED_IN',A),undefined);
 assert.deepEqual(h.requests,[]);
 await h.flush();
 assert.equal(h.profile.full_name,verified(A).full_name);
 assert.deepEqual(h.requests,[{id:A.id,inCallback:false}]);
});
await check('late old-account profile cannot overwrite newer account',async()=>{
 const slow=defer();const h=harness({ensure:user=>user.id===A.id?slow.promise:Promise.resolve(verified(user))});await h.init();
 h.emit('SIGNED_IN',A);const first=h.takeTimer();await micro();
 h.emit('SIGNED_IN',B);await h.flush();
 assert.equal(h.profile.id,B.id);
 slow.resolve(verified(A));await first;
 assert.equal(h.user.id,B.id);assert.equal(h.profile.id,B.id);
});
await check('signout invalidates in-flight hydration',async()=>{
 const slow=defer();const h=harness({ensure:()=>slow.promise});await h.init();
 h.emit('SIGNED_IN',A);const first=h.takeTimer();await micro();
 h.emit('SIGNED_OUT',null);await h.flush();
 slow.resolve(verified(A));await first;
 assert.equal(h.user,null);assert.equal(h.profile,null);
});
await check('same-account signout and immediate sign-in invalidate old generation',async()=>{
 const stale=defer();let called=0;const h=harness({ensure:()=>++called===1?stale.promise:Promise.resolve(verified(A,'new generation'))});await h.init();
 h.emit('SIGNED_IN',A);const first=h.takeTimer();await micro();
 h.emit('SIGNED_OUT',null);h.emit('SIGNED_IN',A);await h.flush();
 assert.equal(h.profile.full_name,verified(A,'new generation').full_name);
 stale.resolve(verified(A,'stale'));await first;
 assert.equal(h.profile.full_name,verified(A,'new generation').full_name);
});
await check('a newer auth event supersedes an old startup session snapshot',async()=>{
 const initial=defer();const h=harness({getSession:()=>initial.promise});const opening=h.init();
 h.emit('SIGNED_IN',B);
 initial.resolve({data:{session:{user:A}},error:null});await opening;await h.flush();
 assert.equal(h.user.id,B.id);assert.equal(h.profile.id,B.id);
 assert.ok(h.requests.length);assert.ok(h.requests.every(r=>r.id===B.id));
});
await check('normal login keeps whitespace and shares the pending Auth-event profile read',async()=>{
 const slow=defer();const h=harness({ensure:()=>slow.promise});await h.init();
 const logging=h.login();await micro();const event=h.takeTimer();await micro();
 assert.deepEqual(h.requests,[{id:A.id,inCallback:false}]);
 assert.equal(h.methodCalls[0].email,'a@example.invalid');
 assert.equal(h.methodCalls[0].password,'  fictional password  ');
 slow.resolve(verified(A));await Promise.all([logging,event]);
 assert.equal(h.profile.id,A.id);assert.equal(h.shown.length,1);assert.equal(h.history.length,1);
});
await check('late manual sign-in response does not supersede another session',async()=>{
 const first=defer();const h=harness({signIn:()=>first.promise});await h.init();
 const logging=h.login();h.emit('SIGNED_IN',B);await h.flush();
 first.resolve({data:{user:A},error:null});await logging;
 assert.equal(h.user.id,B.id);assert.equal(h.profile.id,B.id);assert.equal(h.shown.length,0);
});
await check('password recovery still opens after deferred profile hydration',async()=>{
 const h=harness();await h.init();h.emit('PASSWORD_RECOVERY',A);await h.flush();
 assert.equal(h.profile.id,A.id);assert.equal(h.recovery,1);
});
await check('a late activity acknowledgement cannot display success for a signed-out session',async()=>{
 const activity=defer();const h=harness({activity:()=>activity.promise});await h.init();
 const logging=h.login();await micro();await h.flush();
 assert.equal(h.history.length,1);
 h.emit('SIGNED_OUT',null);await h.flush();
 activity.resolve();await logging;
 assert.equal(h.user,null);assert.equal(h.profile,null);assert.equal(h.shown.length,0);
});
await check('failed initial profile hydration never invents an owner or an active profile',async()=>{
 const h=harness({getSession:async()=>({data:{session:{user:A}},error:null}),ensure:async()=>{throw Error('fictional unavailable profile');}});
 await h.init();
 assert.equal(h.user.id,A.id);
 assert.equal(h.profile,null);
 assert.equal(h.shown.length,0);
});
await check('retained session and token refresh use only the real self-profile read on the minimal fixture',async()=>{
 const profile={id:A.id,role:'student',full_name:'Test Student',email:A.email,username:A.email,
   university:'',university_name:'',university_id:null,academic_email:null,country_ar:null,governorate_ar:null,
   stage:null,bio:null,avatar_url:null,is_active:true,is_suspended:false,created_at:'2026-12-20T10:00:00Z'};
 const h=harness({getSession:async()=>({data:{session:{user:A}},error:null}),realProfile:profile});
 await h.init();
 assert.equal(h.user.id,A.id);assert.equal(h.profile,profile);
 assert.deepEqual(h.sdkCalls,['auth.getUser','from:profiles']);
 h.emit('TOKEN_REFRESHED',A);
 assert.deepEqual(h.sdkCalls,['auth.getUser','from:profiles']);
 await h.flush();
 assert.equal(h.user.id,A.id);assert.equal(h.profile,profile);
 assert.deepEqual(h.sdkCalls,['auth.getUser','from:profiles','auth.getUser','from:profiles']);
 assert.equal(h.methodCalls.length,0);
});
console.log('AUTH ORDER MOCKS:',total+'/11; no hosted requests');
