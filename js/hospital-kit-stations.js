// Original educational assets provided in the BIOMEDAPP starter kit. No patient data or third-party fetch.
const prototype = Object.freeze({
  1:{file:'operating-lamp',label:'مصباح العمليات',at:[7.05,.26,34.0],yaw:0,parts:[['Lamp_shell','جسم المصباح','يحمل مكوّنات الإنارة في النموذج.'],['Swing_arm','ذراع التعليق','يبيّن كيف يثبت المجسّم فوق مساحة العمل.'],['Ceiling_mount','القاعدة السقفية','توضح نقطة ربط المجموعة بالسقف.']]},
  4:{file:'microscope',label:'المجهر',at:[-7.05,1.02,15.95],yaw:Math.PI/2,parts:[['Eyepiece_tube','الأنبوب العيني','في النموذج يبيّن مسار النظر أعلى الرأس.'],['Objective_turret','حامل العدسات الشيئية','تظهر عليه مجموعة العدسات في الرسم المجسّم.'],['Stage','منصّة الشريحة','سطح يحمل الشريحة التعليمية.']]},
  5:{file:'dialysis-machine',label:'جهاز غسيل الكلى',at:[7.03,0,15.8],yaw:-Math.PI/2,parts:[['Display_bezel','إطار الشاشة','الشاشة أمامك رسم ثابت، وليست قراءات مريض أو إعدادات فعلية.'],['Dialyzer_cartridge','مجسّم المرشّح','يمثل موضع المرشح فقط، ولا يحاكي مسار العلاج.'],['Peristaltic_pump_housing','غلاف المضخة','يمثل جزءاً من الجهاز، ولا يُشغّل مضخة حقيقية.']]}
});
const here = new URL('../assets/hospital-kit/', import.meta.url);
export function buildKitStations(THREE,scene,box,solids,viewport){
 const stations=new Map();
 box(.28,.11,.28,7.05,3.07,34,0xd5e3e9);
 box(1.50,.12,.85,-7.05,.96,15.95,0xc9d9e2);
 for(const a of [-.60,.60])for(const b of [-.31,.31])box(.075,.90,.075,-7.05+a,.45,15.95+b,0x597789);
 // Fixed scene clearance is reserved before lazy assets appear, even on a slow connection.
 solids.push([-7.80,-6.30,15.525,16.375],[6.56,7.50,15.30,16.30]);
 let loader=null,active=-1;
 for(const [idx,def] of Object.entries(prototype))stations.set(Number(idx),{def,stage:'none',group:null,parts:new Map(),selected:null,nodes:new Map(),touched:new Set()});
 function publishStates(){
   const value=[...stations.values()].filter(s=>s.stage==='ready').map(s=>s.def.file).join(' ');
   if(viewport.dataset.kitModels!==value)viewport.dataset.kitModels=value;
 }
 function setActive(idx){
   if(idx===active)return; active=idx;
   for(const [n,s] of stations)if(s.group)s.group.visible=n===idx;
   const s=stations.get(idx); if(!s||s.stage!=='none')return;
   s.stage='loading';
   loader??=import('../vendor/three/loaders/GLTFLoader.js').then(({GLTFLoader})=>new GLTFLoader());
   const file=new URL(s.def.file+'.glb',here);
   Promise.all([loader,fetch(file,{mode:'same-origin',credentials:'omit'}).then(response=>{
     if(!response.ok)throw Error('GLB response '+response.status);
     return response.arrayBuffer();
   })]).then(([l,bytes])=>l.parseAsync(bytes,here.href)).then(({scene:obj})=>{
     obj.position.set(...s.def.at);obj.rotation.y=s.def.yaw;obj.updateMatrixWorld(true);
     const ext=new THREE.Box3().setFromObject(obj), size=ext.getSize(new THREE.Vector3());
     if(![size.x,size.y,size.z,ext.min.y].every(Number.isFinite)||Math.max(size.x,size.y,size.z)>4||Math.min(size.x,size.y,size.z)<.05)throw Error('unexpected asset bounds');
     const [x,y,z]=s.def.at;
     if(idx===1 && (ext.min.y<1.86||ext.max.y>3.24))throw Error('lamp outside overhead clearance');
     if(idx===4 && (ext.min.x<x-.72||ext.max.x>x+.72||ext.min.z<z-.40||ext.max.z>z+.40||Math.abs(ext.min.y-y)>.07))throw Error('microscope outside worktop');
     if(idx===5 && (ext.min.x<6.56||ext.max.x>7.50||ext.min.z<15.30||ext.max.z>16.30||Math.abs(ext.min.y)>.07))throw Error('cabinet outside fixed clearance');
     for(const [name] of s.def.parts){
       const node=obj.getObjectByName(name);
       if(!node?.isMesh)throw Error('expected asset part missing: '+name);
       s.nodes.set(name,node);
     }
     obj.visible=idx===active;scene.add(obj);s.group=obj;s.stage='ready';publishStates();notify(s);
   }).catch(e=>{s.stage='failed'; notify(s);console.warn('Educational GLB unavailable:',s.def.file,e?.message);});
 }
 function approach(x,z){
   const near=z>28&&x>1.22?1:z>8.9&&z<18.1&&x<-1.22?4:z>8.9&&z<18.1&&x>1.22?5:-1;
   setActive(near);
 }
 function select(s,id){
   if(s.selected){const prev=s.parts.get(s.selected);s.nodes.get(s.selected).material=prev.source;}
   s.selected=id;
   if(!s.parts.has(id)){
     const node=s.nodes.get(id),source=node.material,glow=source.clone();
     glow.emissive.setHex(0x078f7a);glow.emissiveIntensity=.8;s.parts.set(id,{source,glow});
   }
   s.nodes.get(id).material=s.parts.get(id).glow;
   viewport.dataset.kitPart=s.def.file+':'+id;
 }
 function notify(s){for(const cb of s.touched)cb();}
 function controls(idx,parent){
   const s=stations.get(idx); if(!s)return;
   setActive(idx);
   const card=document.createElement('section');card.className='monitor-panel';card.dataset.kitStation=s.def.file;
   const title=document.createElement('h3');title.textContent='أجزاء '+s.def.label;
   const live=document.createElement('p');live.setAttribute('role','status');
   const row=document.createElement('div');row.className='monitor-controls';
   card.append(title,live,row);parent.append(card);
   function refresh(){
     if(!card.isConnected){s.touched.delete(refresh);return;}
     live.textContent=s.stage==='ready'?'اختَر جزءاً لإضاءته على المجسّم. هذا عرض تعليمي فقط.':s.stage==='failed'?'تعذّر تحميل المجسّم. تمرين القسم الأصلي ما زال متاحاً.':'جاري تحميل المجسّم لهذا القسم.';
     row.replaceChildren();
     if(s.stage!=='ready')return;
     for(const [key,label,info] of s.def.parts){
       const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-pressed',String(s.selected===key));
       b.addEventListener('click',()=>{select(s,key);for(const el of row.children)el.setAttribute('aria-pressed',String(el===b));live.textContent=label+': '+info;});row.append(b);
     }
   }
   s.touched.clear();s.touched.add(refresh);refresh();
 }
 function near(idx,x,z){
   const s=stations.get(idx); if(!s)return null;
   const [a,,b]=s.def.at;
   return Math.hypot(x-a,z-b)<2.23?s.def:null;
 }
 return {approach,controls,near};
}
