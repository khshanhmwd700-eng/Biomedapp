import pg from 'pg';
import {dispatch} from './mail.mjs';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const box='supabase_db_biomedapp-phase3';
const folder=path.join(os.homedir(),'BIOMEDAPP-local-backups');
function docker(args,opts={}){
 const r=spawnSync('docker',['exec','-i',box,...args],opts);
 if(r.status!==0)throw Error('Local database container not ready or operation failed');
 return r.stdout
}
function backup(){
 fs.mkdirSync(folder,{recursive:true,mode:0o700});
 const dest=path.join(folder,new Date().toISOString().slice(0,10)+'.dump');
 if(fs.existsSync(dest))return;
 const part=dest+'.'+process.pid+'.tmp';
 const fd=fs.openSync(part,'wx',0o600);
 try{docker(['pg_dump','-U','postgres','-Fc','-n','public','-n','biomed_internal','postgres'],{stdio:['ignore',fd,'pipe']})}finally{fs.closeSync(fd)}
 const input=fs.openSync(part,'r');
 try{docker(['pg_restore','-l'],{stdio:[input,'ignore','pipe']})}finally{fs.closeSync(input)}
 fs.renameSync(part,dest);
}
async function tick(){
 const db=new pg.Client({host:'127.0.0.1',port:54322,database:'postgres',user:'postgres',password:process.env.PGPASSWORD||'postgres',connectionTimeoutMillis:5000});
 try{
  await db.connect();
  await db.query('select 1 from biomed_internal.local_stage_only');
  try{backup()}catch{console.error('Daily archive failed. Check Docker and backup directory.')}
  console.log('Accepted by local SMTP',await dispatch(db))
 }catch{console.error('Local stage unavailable or not initialized')}finally{await db.end()}
}
do{await tick();if(process.argv.includes('--once'))break;await new Promise(r=>setTimeout(r,60000))}while(true)
