/* BIOMEDAPP private test participation certificate PDF. */
(() => {
'use strict';
const artwork="<svg width=\"1122\" height=\"794\" viewBox=\"0 0 1122 794\" preserveAspectRatio=\"none\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\">\n<defs>\n<linearGradient id=\"navy\" x2=\"0.9\" y2=\"1\"><stop stop-color=\"#0a274a\"/><stop offset=\".55\" stop-color=\"#07152a\"/><stop offset=\"1\" stop-color=\"#0b253f\"/></linearGradient>\n<linearGradient id=\"paper\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop stop-color=\"#f5ecd8\"/><stop offset=\".48\" stop-color=\"#fffdf7\"/><stop offset=\"1\" stop-color=\"#f6edd8\"/></linearGradient>\n<linearGradient id=\"gold\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop stop-color=\"#876134\"/><stop offset=\".23\" stop-color=\"#e8cc86\"/><stop offset=\".50\" stop-color=\"#b2884a\"/><stop offset=\".76\" stop-color=\"#f3db9f\"/><stop offset=\"1\" stop-color=\"#8a643a\"/></linearGradient>\n<pattern id=\"lattice\" width=\"32\" height=\"32\" patternUnits=\"userSpaceOnUse\"><path d=\"M0 16 16 0 32 16 16 32Z M8 16 16 8 24 16 16 24Z\" fill=\"none\" stroke=\"#e4c78b\" stroke-width=\".65\" opacity=\".28\"/></pattern>\n<g id=\"corner\" fill=\"none\" stroke=\"url(#gold)\"><path stroke-width=\"1.2\" d=\"M0 80V28Q0 0 28 0H80M6 68V30Q6 6 30 6H68M14 52V30Q14 14 30 14H52M0 46C37 46 46 37 46 0M0 58C46 58 58 46 58 0\"/><path d=\"m26 26 7-7 7 7-7 7Z\" fill=\"#d4b16c\"/></g>\n<g id=\"rule\" fill=\"none\" stroke=\"#aa8247\"><path d=\"M-105 0H-11M11 0h94\"/><path d=\"m0-5 6 5-6 5-6-5Z\" fill=\"#b28b4b\"/></g>\n</defs>\n<path fill=\"url(#navy)\" d=\"M0 0h1122v794H0z\"/><path fill=\"url(#lattice)\" d=\"M0 0h1122v794H0z\"/>\n<rect x=\"14\" y=\"14\" width=\"1094\" height=\"766\" rx=\"4\" fill=\"none\" stroke=\"url(#gold)\" stroke-width=\"1.1\"/>\n<rect x=\"23\" y=\"23\" width=\"1076\" height=\"748\" fill=\"none\" stroke=\"url(#gold)\" stroke-opacity=\".65\" stroke-width=\".6\"/>\n<path d=\"M72 42h978q0 30 28 30v650q-28 0-28 30H72q0-30-28-30V72q28 0 28-30Z\" fill=\"#fffbf1\" stroke=\"url(#gold)\" stroke-width=\"3.6\"/>\n<path d=\"M82 55h958q6 21 25 26v632q-19 5-25 26H82q-6-21-25-26V81q19-5 25-26Z\" fill=\"none\" stroke=\"#a78249\" stroke-width=\".85\" opacity=\".75\"/>\n<use href=\"#corner\" x=\"63\" y=\"63\"/><use href=\"#corner\" transform=\"translate(1059 63) scale(-1 1)\"/>\n<use href=\"#corner\" transform=\"translate(1059 731) scale(-1 -1)\"/><use href=\"#corner\" transform=\"translate(63 731) scale(1 -1)\"/>\n<use href=\"#rule\" x=\"561\" y=\"662\"/>\n<g opacity=\".07\" stroke=\"#85622d\" stroke-width=\"1\" fill=\"none\" transform=\"translate(561 439)\">\n<circle r=\"164\"/><circle r=\"155\"/><path d=\"M0-155 110-110 155 0 110 110 0 155-110 110-155 0-110-110Z\"/><path d=\"M-152 0h54l23-29 30 70 46-103 35 62h115\" stroke-width=\"4\"/>\n</g>\n</svg>";
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const ISO=/^\d{4}-\d{2}-\d{2}$/;
const LAYOUT={width:1122,height:794};
function canonicalDate(s){
 if(!ISO.test(s)||!Number.isFinite(Date.parse(s)))return false;
 return new Date(s).toISOString().slice(0,10)===s;
}
function bounded(s,max){return typeof s==='string'&&s.trim()===s&&s.length>0&&[...s].length<=max&&!/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(s)}
function rowData(x){
 if(!x||x.status!=='active'||typeof x.serial!=='string'||!UUID.test(x.serial)||x.serial==='00000000-0000-0000-0000-000000000000'||
 !bounded(x.participant,100)||!bounded(x.event,140)||!bounded(x.organizer,100)||!canonicalDate(x.event_date)||
 typeof x.issued_at!=='string'||!Number.isFinite(Date.parse(x.issued_at)))throw Error('لم يرجع الخادم شهادة اختبار نشطة وصالحة للتنزيل.');
 return Object.freeze({participant:x.participant,event:x.event,organizer:x.organizer,event_date:x.event_date,serial:x.serial});
}
function imageData(){
 const i=new Image(); return new Promise((resolve,reject)=>{
  i.onload=()=>resolve(i); i.onerror=()=>reject(Error('تعذر رسم الإطار.'));
  i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(artwork);
 });
}
function text(g,value,x,y,opts={}){
 const {size=20,color='#102643',max=890,dir='rtl',family='"Noto Sans Arabic", "Arial", sans-serif',weight=400}=opts;
 g.font=weight+' '+size+'px '+family;g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.direction=dir;
 g.fillText(value,x,y,max);
}
async function make(x){
 const doc=rowData(x), art=await imageData();
 const canvas=document.createElement('canvas');canvas.width=2244;canvas.height=1588;
 const g=canvas.getContext('2d',{alpha:false});if(!g)throw Error('تعذر تجهيز PDF.');
 g.scale(2,2);g.drawImage(art,0,0,LAYOUT.width,LAYOUT.height);
 const center=LAYOUT.width/2;
 g.fillStyle='#102643';g.strokeStyle='#c29a53';g.lineWidth=2;
 g.beginPath();g.arc(center,105,27,0,Math.PI*2);g.fill();g.stroke();
 g.strokeStyle='#ead293';g.lineWidth=2;g.lineJoin='round';g.lineCap='round';g.beginPath();
 [[-17,2],[-8,2],[-3,-5],[2,10],[8,-11],[13,2],[18,2]].forEach(([dx,dy],i)=>i?g.lineTo(center+dx,105+dy):g.moveTo(center+dx,105+dy));g.stroke();
 text(g,'BIOMEDAPP',center,158,{size:20,dir:'ltr',weight:700});
 text(g,'موسوعة الطب الحياتي',center,183,{size:15,color:'#41536a'});
 text(g,'CERTIFICATE OF PARTICIPATION',center,216,{size:12,dir:'ltr',color:'#785824'});
 text(g,'شهادة مشاركة',center,265,{size:56,family:'"Noto Naskh Arabic", serif',weight:700});
 text(g,'تُمنح هذه الشهادة تقديراً لمشاركة',center,326,{size:20,color:'#425478'});
 text(g,doc.participant,center,376,{size:40,weight:700,color:'#0e5557',max:850});
 g.strokeStyle='#ba9659';g.lineWidth=1;g.beginPath();g.moveTo(221,412);g.lineTo(901,412);g.stroke();
 text(g,'في نشاط «'+doc.event+'»، مع الشكر على المشاركة',center,452,{size:21,max:865});
 text(g,'الجهة المنظمة',750,523,{size:16,weight:700});
 text(g,doc.organizer,750,556,{size:17,max:370});
 text(g,'تاريخ المشاركة',363,523,{size:16,weight:700});
 text(g,doc.event_date,363,556,{size:17,dir:'ltr'});
 text(g,'رقم شهادة الاختبار',center,601,{size:15,weight:700});
 text(g,doc.serial,center,626,{size:15,dir:'ltr',family:'monospace'});
 text(g,'شهادة اختبار غير معتمدة — للمشاركة دون درجة',center,700,{size:15,color:'#745628',weight:700});
 const jpeg=await new Promise((res,rej)=>canvas.toBlob(v=>v?res(v):rej(Error('تعذر تصدير الصورة.')),'image/jpeg',.94));
 return jpegPDF(new Uint8Array(await jpeg.arrayBuffer()),canvas.width,canvas.height);
}
function jpegPDF(jpeg,w,h){
 const e=new TextEncoder(),parts=[],offsets=[0];let count=0;
 function add(v){const a=typeof v==='string'?e.encode(v):v;parts.push(a);count+=a.byteLength;}
 function obj(i,a,data){offsets[i]=count;add(i+' 0 obj\n'+a);if(data){add('\nstream\n');add(data);add('\nendstream');}add('\nendobj\n');}
 add('%PDF-1.4\n');add(new Uint8Array([37,226,227,207,211,10]));
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
 obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /Scene 4 0 R >> >> /Contents 5 0 R >>');
 obj(4,'<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.byteLength+' >>',jpeg);
 const code=e.encode('q\n841.89 0 0 595.28 0 0 cm\n/Scene Do\nQ\n');
 obj(5,'<< /Length '+code.length+' >>',code);
 const start=count;
 add('xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(parts,{type:'application/pdf'});
}
async function download(row){
 const safe=rowData(row),blob=await make(row),url=URL.createObjectURL(blob);
 try{const a=document.createElement('a');a.href=url;a.download='BIOMEDAPP-Participation-TEST-'+safe.serial+'.pdf';document.body.append(a);a.click();a.remove();}
 finally{setTimeout(()=>URL.revokeObjectURL(url),30000);}
 return true;
}
Object.defineProperty(window,'BIOMEDAPP_PARTICIPATION_PDF',{value:Object.freeze({download,make})});
})();
