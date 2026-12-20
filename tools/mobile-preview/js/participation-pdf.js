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
const assetsBase=new URL('../',document.currentScript.src);
const logoSrc=new URL('icon-512.png',assetsBase).href;
const FONT_KUFI='"BIOMED Kufi",sans-serif';
const FONT_NASKH='"BIOMED Naskh","BIOMED Kufi",serif';
const ARABIC_RANGE='U+0600-06FF,U+0750-077F,U+08A0-08FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFF';
const LATIN_RANGE='U+0000-00FF,U+2000-206F,U+20A0-20CF,U+2212';
let fontPromise;
function fonts(){
 if(!fontPromise)fontPromise=Promise.all([
  ['BIOMED Naskh','noto-naskh-arabic-arabic.woff2',ARABIC_RANGE],
  ['BIOMED Kufi','noto-kufi-arabic-arabic.woff2',ARABIC_RANGE],
  ['BIOMED Kufi','noto-kufi-arabic-latin.woff2',LATIN_RANGE],
 ].map(([name,file,unicodeRange])=>new FontFace(name,'url("'+new URL('assets/fonts/participation/'+file,assetsBase).href+'")',{weight:'400 700',unicodeRange}).load())).then(fs=>fs.forEach(f=>document.fonts.add(f))).catch(e=>{fontPromise=null;throw e});
 return fontPromise;
}
function getImage(src){
 const i=new Image();return new Promise((resolve,reject)=>{
  i.onload=()=>resolve(i);i.onerror=()=>reject(Error('تعذر تجهيز الرسم.'));
  i.src=src;
 });
}
function text(g,value,x,y,opts={}){
 const {size=20,color='#102643',max=880,dir='rtl',family=FONT_KUFI,weight=400}=opts;
 let n=size;do{g.font=weight+' '+n+'px '+family;if(g.measureText(value).width<=max||n<=12)break;n--;}while(n>0);
 g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.direction=dir;
 g.fillText(value,x,y,max);
}
function rule(g,x1,x2,y){
 g.strokeStyle='#b68b45';g.lineWidth=1;g.beginPath();g.moveTo(x1,y);g.lineTo(x2,y);g.stroke();
}
async function make(x){
 const doc=rowData(x);
 const [art,logo]=await Promise.all([getImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(artwork)),getImage(logoSrc),fonts()]);
 const canvas=document.createElement('canvas');canvas.width=2244;canvas.height=1588;
 const g=canvas.getContext('2d',{alpha:false});if(!g)throw Error('تعذر تجهيز PDF.');
 g.scale(2,2);g.drawImage(art,0,0,LAYOUT.width,LAYOUT.height);
 const c=LAYOUT.width/2;
 g.fillStyle='#fffbf1';g.strokeStyle='#a77a31';g.lineWidth=1.6;
 g.beginPath();g.arc(c,128,55,0,Math.PI*2);g.fill();g.stroke();
 g.save();g.beginPath();g.arc(c,128,51,0,Math.PI*2);g.clip();g.drawImage(logo,c-52,76,104,104);g.restore();
 rule(g,339,483,127);rule(g,639,783,127);
 const ribbon=g.createLinearGradient(358,0,764,0);ribbon.addColorStop(0,'#0a2444');ribbon.addColorStop(.52,'#132f54');ribbon.addColorStop(1,'#0a2444');
 g.fillStyle=ribbon;g.strokeStyle='#b99043';g.lineWidth=1.7;
 g.beginPath();g.moveTo(322,200);g.lineTo(800,200);g.lineTo(787,240);g.lineTo(800,280);g.lineTo(322,280);g.lineTo(335,240);g.closePath();g.fill();g.stroke();
 text(g,'شهادة مشاركة',c,242,{size:57,family:FONT_NASKH,weight:700,color:'#f9e2a8'});
 text(g,'تُمنح هذه الشهادة تقديراً لمشاركة',c,327,{size:19,weight:500,color:'#213450'});
 text(g,doc.participant,c,383,{size:51,family:FONT_NASKH,weight:700,color:'#102747',max:870});
 rule(g,250,872,415);
 text(g,'في نشاط',c,450,{size:16,weight:650,color:'#80591e'});
 text(g,doc.event,c,486,{size:26,weight:700,color:'#102747',max:858});
 rule(g,250,872,522);
 text(g,'الجهة المنظّمة',745,548,{size:15,weight:700,color:'#80591e'});
 text(g,doc.organizer,745,578,{size:20,weight:600,max:345});
 text(g,'تاريخ المشاركة',376,548,{size:15,weight:700,color:'#80591e'});
 text(g,doc.event_date,376,578,{size:19,dir:'ltr',weight:600});
 text(g,'رقم التحقّق',c,614,{size:14,weight:700,color:'#80591e'});
 text(g,doc.serial,c,638,{size:14,dir:'ltr',weight:650});
 text(g,'قناة الموسوعة على تليگرام',c,680,{size:14,weight:650});
 text(g,'@Biomedapp',c,701,{size:16,color:'#80591e',dir:'ltr',weight:700});
 text(g,'شهادة اختبار للمشاركة فقط • لا تمثّل اعتماداً أكاديمياً',c,728,{size:12,weight:550,color:'#253652'});
 const jpeg=await new Promise((res,rej)=>canvas.toBlob(v=>v?res(v):rej(Error('تعذر تصدير الصورة.')),'image/jpeg',.95));
 return jpegPDF(new Uint8Array(await jpeg.arrayBuffer()),canvas.width,canvas.height);
}
function jpegPDF(jpeg,w,h){
 const e=new TextEncoder(),parts=[],offsets=[0];let count=0;
 function add(v){const a=typeof v==='string'?e.encode(v):v;parts.push(a);count+=a.byteLength;}
 function obj(i,a,data){offsets[i]=count;add(i+' 0 obj\n'+a);if(data){add('\nstream\n');add(data);add('\nendstream');}add('\nendobj\n');}
 add('%PDF-1.4\n');add(new Uint8Array([37,226,227,207,211,10]));
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
 obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /Scene 4 0 R >> >> /Contents 5 0 R /Annots [6 0 R] >>');
 obj(4,'<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.byteLength+' >>',jpeg);
 const code=e.encode('q\n841.89 0 0 595.28 0 0 cm\n/Scene Do\nQ\n');
 obj(5,'<< /Length '+code.length+' >>',code);
 obj(6,'<< /Type /Annot /Subtype /Link /Rect [325 59 517 99] /Border [0 0 0] /A << /S /URI /URI (https://t.me/Biomedapp) >> >>');
 const start=count;
 add('xref\n0 7\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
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
