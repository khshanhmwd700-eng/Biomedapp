import {SMTPServer} from 'smtp-server';
import {dispatch} from './mail.mjs';
import {PGlite} from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import fs from 'node:fs';
let messages=0;
const server=new SMTPServer({disabledCommands:['AUTH','STARTTLS'],onData(stream,session,cb){stream.resume();stream.on('end',()=>{messages++;cb()})}});
await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
const db=new PGlite();
try{
 await db.exec("create schema auth;create schema biomed_internal;create table auth.users(id uuid primary key,email text);create table profiles(id uuid,is_active bool,is_suspended bool);create table bio_items(id uuid primary key default gen_random_uuid(),author uuid,kind text,state text,meta jsonb,updated timestamptz default now());insert into auth.users values(gen_random_uuid(),'local@example.invalid');insert into profiles select id,true,false from auth.users");
 await db.exec(fs.readFileSync(new URL('./mail.sql',import.meta.url),'utf8'));
 for(const [flag,hours] of [[true,3],[false,3],[true,48]])await db.query("insert into bio_items(author,kind,state,meta) select id,'personal','private',$1::jsonb from auth.users",[JSON.stringify({emailReminder:flag,dueUtc:new Date(Date.now()+hours*3600000).toISOString()})]);
 const port=server.server.address().port;
 assert.equal(await dispatch(db,port),1);
 assert.equal(await dispatch(db,port),0);
 assert.equal(messages,1);
 console.log('PASS local SMTP accepted 1, duplicate, disabled and future excluded')
}finally{server.close();await db.close()}
