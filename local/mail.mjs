import nodemailer from 'nodemailer';
export async function dispatch(db,port=54325){
 const smtp=nodemailer.createTransport({host:'127.0.0.1',port,secure:false,ignoreTLS:true,connectionTimeout:5000,socketTimeout:8000});
 const {rows}=await db.query(`select i.id,i.updated,u.email from public.bio_items i
 join auth.users u on i.author=u.id join public.profiles p on p.id=u.id
 where i.kind='personal' and i.state='private' and p.is_active and not p.is_suspended
 and i.meta->>'emailReminder'='true' and coalesce(i.meta->>'progress','0')<>'100'
 and case when (i.meta->>'dueUtc') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z$'
 then i.meta->>'dueUtc' between to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
 and to_char((now()+interval '24 hours') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') else false end
 and not exists(select from biomed_internal.sent s where s.item=i.id and s.revision=i.updated)
 order by i.updated limit 100`);
 let sent=0;
 for(const row of rows){
  if(!/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(row.email||''))continue;
  const params=[row.id];
  const claim=await db.query(`insert into biomed_internal.sent(item,revision)
    select id,updated from public.bio_items where id=$1 and meta->>'emailReminder'='true'
    on conflict do nothing returning item`,params);
  if(!claim.rows.length)continue;
  try{
   const info=await smtp.sendMail({from:'BIOMEDAPP <reminder@biomedapp.invalid>',to:{address:row.email,name:''},subject:'BIOMEDAPP • تذكير بموعد',text:'لديك موعد خلال الأربع والعشرين ساعة المقبلة. افتح حقيبة الطالب لمراجعة التفاصيل.'});
   if(!info.accepted.length)throw Error('SMTP refused');
   sent++
  }catch(e){await db.query('delete from biomed_internal.sent where item=$1 and revision=(select updated from public.bio_items where id=$1)',params);throw e}
 }
 return sent
}
