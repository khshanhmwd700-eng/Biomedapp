import { buildKitStations } from './hospital-kit-stations.js?v=17';
import { createEmergencyDoctor, emergencyDoctorLesson } from './hospital-emergency-doctor.js';
import { createWorkshopSignalStation, signalLesson } from './hospital-workshop-signal.js';
import { createRadiologyBay } from './hospital-radiology-bay.js';
import { buildEngineeringWing, wingLesson } from './hospital-engineering-wing.js';
import { furnishICURoom } from './hospital-icu-room.js';
import { createCoveredTrainingMannequin } from './hospital-training-mannequin.js';
import { createWardBed } from './hospital-ward-bed.js';
import { createWorkshop } from './hospital3d-workshop.js';
import { createReception, receptionLesson } from './hospital3d-reception.js';
import {createMonitorStation} from './hospital-monitor-station.js';
import { attachHospitalControls } from "./hospital3d-controls.js";

const byId = id => document.getElementById(id);
const units = [
  ["الطوارئ", "شاشة موجات افتراضية", 0x28a9a0, "تعرض الشاشة نبضات اصطناعية، بينما يظهر مسار مرجعي بجانبها. كيف تقارن العرضين؟", "أقارن تزامن الموجتين على المحور الزمني.", "أفترض أن اختلاف اللون يعني وجود عطل.", "اللون اختيار واجهة؛ التزامن هو ما يدعمه هذا التمرين."],
  ["العمليات", "مصباح محاكاة", 0x93a6f2, "تظهر بقعتان افتراضيتان على شبكة الضوء، في موضعين مختلفين. ما الذي يصلح للمقارنة؟", "أقارن شكل البقعتين على نفس الشبكة.", "أغيّر إعدادات جهاز حقيقي.", "يمكن مقارنة البقعتين من الرسم دون تشغيل أي جهاز."],
  ["العناية المركزة", "مولّد إشارات افتراضي", 0x50c8ec, "يتغيّر مقياس المحور بين رسمين للإشارة نفسها. ما نقطة البداية الصحيحة للمقارنة؟", "أوحّد مقياس الرسم وأراجع وحدته.", "أعتبر الرسم الأطول تغيراً حقيقياً دائماً.", "تغيير المحور وحده يكفي لتغيير المظهر دون تغيير الإشارة."],
  ["التصوير الطبي", "مقطع هندسي اصطناعي", 0xc493e8, "تبدو حدود المجسّم أوضح في نسخة من صورة تدريبية. ما التجربة العادلة؟", "أقارن النسختين من المصدر نفسه وبنفس التكبير.", "أستنتج تشخيصاً من الصورة التدريبية.", "هذه أشكال خيالية؛ التمرين يقارن ظهور الحدود فقط."],
  ["المختبرات الطبية", "محطة عدّ تدريبية", 0xefb86f, "يعرض تمثيلان افتراضيان مجموعتين من النقاط. كيف تتحقق من الفرق في العدد؟", "أعدّ النقاط في نفس مساحة المقارنة.", "أقارن اللوحتين رغم اختلاف مساحتيهما.", "توحيد مساحة المقارنة يجعل العد قابلاً للمقارنة."],
  ["غسيل الكلى", "لوحة مقارنة رقمية", 0x52b9d5, "يحمل سجلان اصطناعيان القيم نفسها لكن بصيغتين مختلفتين. ماذا تفعل أولاً؟", "أراجع الوحدات قبل مقارنتها.", "أعتبر الرقم الأكبر خطأً دون مراجعة وحدته.", "لا معنى للمقارنة العددية قبل التحقق من الوحدات."],
  ["حديثو الولادة", "شاشة بيئة تدريبية", 0xe29b6c, "تعرض المحطة رسمين اصطناعيين للبيئة نفسها، لكن بنوافذ زمنية مختلفة. كيف تقارن تغير الرسمين؟", "أوحّد النافذة الزمنية ثم أقارن اتجاه التغيّر.", "أعامل الرسمين كقراءات حقيقية.", "توحيد النافذة يسهّل مقارنة الرسوم الخيالية؛ لا تستنتج حالة مرضية منها."],
  ["التأهيل", "منصة حركة مجسّم", 0x77d5af, "يظهر مسار علامة افتراضية بشكل مختلف بعد تحريك الكاميرا. ماذا تثبّت للمقارنة؟", "أثبّت زاوية العرض ثم أقارن المسارين.", "أعدّ الاختلاف الظاهري تغيّراً مؤكداً في الحركة.", "تغيير زاوية العرض قد يغيّر شكل المسار دون تغيير الحركة."]
];
const viewport = byId("viewport"), status = byId("journeyStatus");
const dialog = byId("exercise"), launch = byId("interact"), reset = byId("reset");
const moves = [...document.querySelectorAll("[data-move]")];
const directory = byId("roomList");
units.forEach((u,i) => {
  const li = document.createElement("li");
  li.textContent = u[0] + " — باب " + (Math.floor(i / 2) + 1) + " " + (i % 2 ? "يمين الممر" : "يسار الممر");
  directory.append(li);
});
function unavailable(message) {
  status.textContent = "تعذّر تشغيل العرض المحلي.";
  byId("fallbackDetail").textContent = message;
  byId("fallback").hidden = false;
}
async function run() {
  let THREE;
  try { THREE = await import("../vendor/three/three.module.min.js"); }
  catch { unavailable("لم تُحمّل مكتبة المجسّم المرفقة. افتح المعاينة من الموقع أو الخادم المحلي بدلاً من فتح ملف منفرد."); return; }
  try { build(THREE); }
  catch (error) {
    console.warn("Hospital 3D unavailable:", error?.message);
    viewport.querySelector("canvas")?.remove();
    unavailable("قد لا يدعم هذا المتصفح WebGL. جرّب متصفحاً يدعمه أو ارجع إلى المستشفى ثنائي الأبعاد في الموسوعة.");
  }
}
function build(THREE) {
  const renderer = new THREE.WebGLRenderer({antialias:true,powerPreference:"default"});
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1,1.45));
  const canvas=renderer.domElement;
  canvas.setAttribute("aria-label","الممر والأقسام ثلاثية الأبعاد. يمكن سحب المشهد لتغيير زاوية النظر.");
  viewport.prepend(canvas);
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(66,1,.06,58);
  scene.background=new THREE.Color(0xcbdfe6);
  scene.fog=new THREE.Fog(0xcbdfe6,29,61);
  scene.add(new THREE.HemisphereLight(0xf4fcff,0x6a8fa1,2.35));
  const sun=new THREE.DirectionalLight(0xf0fbff,2);
  sun.position.set(3,8,7);scene.add(sun);
  const solids=[];
  const mats=new Map(), geo=new Map();
  function material(color,emissive=false) {
    const key=color+":"+emissive;
    if(!mats.has(key))mats.set(key,new THREE.MeshStandardMaterial({color,roughness:.74,metalness:.04,emissive:emissive?color:0,emissiveIntensity:emissive ? .27 : 0}));
    return mats.get(key);
  }
  function box(w,h,d,x,y,z,color,solid=false,emissive=false) {
    const key=[w,h,d].join("/");
    if(!geo.has(key))geo.set(key,new THREE.BoxGeometry(w,h,d));
    const m=new THREE.Mesh(geo.get(key),material(color,emissive));
    m.position.set(x,y,z);scene.add(m);
    if(solid)solids.push([x-w/2,x+w/2,z-d/2,z+d/2]);return m;
  }
  const corridor=2.15, sideWidth=6.05, outer=8.20, length=36, wall=.18, wallH=3.04;
  const trim=0x1b5f6e;
  function wallPart(w,h,d,x,z,tone=0xebf3f4) {
    box(w,h,d,x,h/2,z,tone,true);
    box(w+.012,.17,d+.012,x,.10,z,trim);
  }
  box(corridor*2, .11,length,0,-.07,length/2,0xdce9ed);
  box(corridor*2, .08,length,0,3.12,length/2,0xe4f0f1);
  for(const x of [-1.65,1.65])box(.055,.008,length,x,.001,18,0x30a39c);
  for(let k=0;k<=9;k++)box(4.14,.008,.015,0,.002,Math.min(35.94,k*4),0xaecbd0);
  for(let k=1;k<=6;k++)box(.98,.04,1.1,0,3.04,k*5.35,0xd5ffff,false,true);
  for(const side of [-1,1])wallPart(outer-1.10,wallH,wall,side*(outer+1.10)/2,0);
  box(2.2,.65,.19,0,2.715,0,0xd1e3df);
  const engineeringWing=buildEngineeringWing(THREE,scene,box,wallPart);
  const wingPoint={u:wingLesson};
  const signalStation=createWorkshopSignalStation(THREE,scene);
  const signalPoint={u:signalLesson};
  let workerX=6.36;
  solids.push(signalStation.bounds);
  wallPart(outer*2,wallH,wall,0,length);
  for(const side of [-1,1])wallPart(wall,wallH,length,side*outer,18);

  function sign(name,color,x,z,side) {
    const image=document.createElement("canvas");image.width=640;image.height=176;
    const ctx=image.getContext("2d");
    ctx.fillStyle="#13334a";ctx.fillRect(0,0,640,176);
    ctx.fillStyle="#"+color.toString(16).padStart(6,"0");ctx.fillRect(0,0,640,13);
    ctx.fillStyle="#fff";ctx.font="bold 49px Arial";ctx.textAlign="center";ctx.direction="rtl";
    ctx.fillText(name,320,100,588);
    const map=new THREE.CanvasTexture(image);map.colorSpace=THREE.SRGBColorSpace;
    const plate=new THREE.Mesh(new THREE.PlaneGeometry(1.9,.53),new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));
    plate.position.set(x,2.52,z);plate.rotation.y=-side*Math.PI/2;scene.add(plate);
  }
  function deviceLabel(x,z,tone,variant) {
    // Stylized original geometric props, not equipment models or clinical controls.
    box(1.38,.78,.67,x,.43,z,0x617d8c,true);
    box(1.53,.13,.78,x,.9,z,tone);
    box(.83,.54,.20,x,1.25,z,0x1b3446);
    box(.66,.37,.025,x,1.28,z+.112,0x122838,false,true);
    const colors=[0x62dfce,0xa1def2,0xf4df9e];
    for(let k=0;k<3;k++)box(.12+(variant+k)%4*.099,.031,.022,x-.12+k*.055,1.39-k*.084,z+.134,colors[k],false,true);
    box(.32,.26,.28,x+.67,1.10,z,tone);
    box(.22,.035,.43,x-.47,1.0,z+.1,0xabd3d4);
  }
  const points=[];
  let trainingMonitor=null,workshop=null,radiology=null;
  units.forEach((u,i)=>{
    const side=i%2?1:-1, row=Math.floor(i/2);
    const high=length-row*9, low=high-9, mid=(low+high)/2;
    const center=side*(corridor+sideWidth/2), door=1.07;
    box(sideWidth,.10,8.94,center,-.066,mid,i%2?0xe8f1f1:0xf0f1ef);
    box(sideWidth,.08,8.94,center,3.12,mid,0xe5eef1);
    box(2,.055,1.15,center,3.05,mid,0xe9ffff,false,true);
    if(row>0)wallPart(sideWidth,wallH,wall,center,high);
    for(const [lo,hi] of [[low,mid-door],[mid+door,high]])wallPart(wall,wallH,hi-lo,side*corridor,(lo+hi)/2);
    box(wall+.04,.80,2*door,side*corridor,2.67,mid,0xd0e2e8);
    for(const signZ of [mid-.95,mid+.95])box(.22,2.25,.085,side*corridor,1.15,signZ,u[2]);
    box(.64,.018,1.85,side*corridor,.007,mid,u[2],false,true);
    sign(u[0],u[2],side*(corridor-.112),mid,side);
    sign(u[0],u[2],side*(outer-.105),mid,side);
    const dx=side*6.00,dz=mid;
    if(i===2){
      trainingMonitor=createMonitorStation(THREE,scene,dx,dz,-side*Math.PI/2);
      solids.push([dx-.5,dx+.5,dz-.5,dz+.5]);
    }else if(i===3){
      radiology=createRadiologyBay(THREE,scene,box);
      solids.push(...radiology.bounds);
    }else if(i===7){
      workshop=createWorkshop(THREE,scene,box,dx,dz);
    }else if(i!==5)deviceLabel(dx,dz,u[2],i);
    const bedX=side*6.68,bedZ=mid-2.60;
    if(i===2){
      furnishICURoom(THREE,scene,box);
      const bed=createWardBed(THREE,scene,bedX,bedZ);
      solids.push(bed.bounds);
      bed.quilt.visible=false;
      const mannequin=createCoveredTrainingMannequin(THREE);
      mannequin.group.position.set(bedX,.846,bedZ);
      mannequin.group.rotation.y=Math.PI;
      scene.add(mannequin.group);
    }
    else if(i===5){
      // Replace the placeholder blocks by a furnished treatment bay. No real fluid, data, or clinical controls.
      const bed=createWardBed(THREE,scene,bedX,bedZ);
      solids.push(bed.bounds);
      box(.11,.62,2.75,8.04,1.61,12.0,0xe0eff2);
      box(.12,.12,2.75,8.015,1.72,12.0,0x2e8290);
      for(let k=0;k<5;k++)box(.12,.093,.18,7.98,1.52,11.0+k*.48,k%2?0xbacecf:0x8db8b8);
      box(.085,.89,2.7,8.062,1.08,15.8,0xbfe0e3);
      box(.093,.115,2.7,8.012,1.61,15.8,0x536e7f);
      box(2.05,.047,2.23,6.65,.011,15.73,0xcbdcdc);
      box(1.04,.04,1.8,6.12,3.05,15.5,0xeaffff,false,true);
      // A ceiling track with folded privacy curtain along the edge, not across the visit path.
      box(.05,.045,2.6,7.96,2.90,10.92,0x829caa);
      for(let k=0;k<10;k++){box(.06+(k%2)*.035,2.36,.077,7.94,1.694,9.67+k*.073,k%2?0x8cbbbf:0xadd1ce);}
    }
    else if(i!==3){
      box(1.06,.59,1.95,bedX,.39,bedZ,i%3===2?0x657f8a:0x889fac,true);
      box(1.13,.15,2.05,bedX,.74,bedZ,0xf1f5f5);
      box(.74,.14,.46,bedX,.873,bedZ-.60,u[2]);
      box(1.14,.39,.12,bedX,.85,bedZ-.98,0xafc7c9);
    }
    points.push({u,side,low,high,x:dx,z:dz});
  });

  const emergencyDoctor=createEmergencyDoctor(THREE,scene);
  const emergencyDoctorPoint={u:emergencyDoctorLesson};
  const kit=buildKitStations(THREE,scene,box,solids,viewport);
  const reception=createReception(THREE,scene,box);
  const receptionPoint={u:receptionLesson};
  // Exact optional inspection link begins in the public corridor, not inside the ward.
  const inspectICU=location.hash==="#icu";
  const inspectWing=location.hash==="#workshop";
  const inspectRadiology=location.hash==="#imaging";
  const stops=new Map([
    ['#dialysis',{x:5.12,z:15.8,yaw:-Math.PI/2,pitch:-.22,file:'dialysis-machine'}],
    ['#microscope',{x:-5.40,z:15.95,yaw:Math.PI/2,pitch:-.17,file:'microscope'}],
    ['#operating-lamp',{x:5.40,z:34,yaw:-Math.PI/2,pitch:.32,file:'operating-lamp'}]
  ]);
  const initialStop=stops.get(location.hash);
  let x=initialStop?.x??(inspectICU?-1.58:inspectRadiology?1.58:0),
      z=initialStop?.z??(inspectICU||inspectRadiology?22.50:inspectWing?1.2:34.8),
      yaw=initialStop?.yaw??(inspectICU?Math.PI/2:inspectRadiology?-Math.PI/2:0),
      pitch=initialStop?.pitch??0,last=performance.now(),nextDraw=0;
  let selectedStop=initialStop;
  let closest=null,openUnit=null,cameraGrab=null,previousZone="",layoutEditor=null;
  if(new URLSearchParams(location.search).get("layout")==="1"){
    import("./hospital-layout-scene.js").then(({attachWorkshopLayout})=>{
      layoutEditor=attachWorkshopLayout({THREE,scene,viewport,solids});
    }).catch(error=>console.warn("Hospital layout unavailable:",error?.message));
  }
  const keys=new Set(),pressed=new Map();
  let inputs=null, minFrameGap=0, nextFrame=0;
  function blocked(px,pz) {
    const r=.22;
    return emergencyDoctor.blocks(px,pz)||layoutEditor?.blocks(px,pz)||solids.some(([left,right,low,high])=>px>left-r&&px<right+r&&pz>low-r&&pz<high+r);
  }
  function turn(dx,dy){
    yaw=(yaw-dx*.0048)%(Math.PI*2);
    pitch=Math.min(.87,Math.max(-.87,pitch-dy*.0045));
  }
  function openLesson(){
    if(!closest||dialog.open)return;
    showLesson(closest.u);
  }
  function showLesson(unit){
    clear();openUnit=unit;
    const u=openUnit;
    if(u===receptionLesson) reception.greet(performance.now());
    if(u===emergencyDoctorLesson) emergencyDoctor.greet(performance.now());
    byId("exerciseTitle").textContent=u[0]+" • "+u[1];
    byId("scenario").textContent=u[3];
    const choices=byId("choices"),feedback=byId("feedback");
    choices.replaceChildren();feedback.textContent="";
    const monitorControls=byId("monitorControls");monitorControls.replaceChildren();
    if(units.indexOf(u)===2)trainingMonitor?.controls(monitorControls);
    if(u===signalLesson)signalStation.controls(monitorControls);
    if(u===wingLesson){
      const suggestion=document.createElement("button");
      suggestion.type="button";suggestion.textContent="توجيه مهندس الورشة: جرّب شاشة الإشارة";
      suggestion.addEventListener("click",()=>showLesson(signalLesson));
      monitorControls.append(suggestion);
    }
    if(units.indexOf(u)===3)radiology?.controls(monitorControls);
    if(units.indexOf(u)===7)workshop?.controls(monitorControls);
    kit.controls(units.indexOf(u),monitorControls);
    // Vary answer order deterministically by room; no results are sent or stored.
    const values=units.indexOf(u)%2?[[u[5],false],[u[4],true]]:[[u[4],true],[u[5],false]];
    values.forEach(([label,correct])=>{
      const button=document.createElement("button");button.type="button";button.textContent=label;
      button.addEventListener("click",()=>{
        feedback.textContent=correct?"استنتاج مدعوم: "+u[6]:"لا يدعم الرسم هذا الاستنتاج. راجع وصف المثال وأعد المحاولة.";
        feedback.dataset.result=correct?"correct":"retry";
      });choices.append(button);
    });
    delete feedback.dataset.result;
    if(!dialog.open)dialog.showModal();
  }
  const controls=new Map([["KeyW","forward"],["KeyS","back"],["KeyA","left"],["KeyD","right"],["ArrowUp","forward"],["ArrowDown","back"],["ArrowLeft","lookLeft"],["ArrowRight","lookRight"]]);
  window.addEventListener("keydown",e=>{
    if(dialog.open||e.altKey||e.ctrlKey||e.metaKey||e.target?.closest?.('select,input,textarea,[contenteditable]'))return;
    if(e.code==="KeyE"){e.preventDefault();if(!e.repeat)openLesson();return}
    if(!controls.has(e.code))return;
    e.preventDefault();
    keys.add(e.code);
  });
  window.addEventListener("keyup",e=>keys.delete(e.code));
  const clear=()=>{keys.clear();pressed.clear();cameraGrab=null;inputs?.release()};
  window.addEventListener("blur",clear);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)clear()});
  moves.forEach(b=>{
    b.disabled=false;
    b.addEventListener("pointerdown",e=>{
      if(dialog.open||e.button>0)return;
      e.preventDefault();pressed.set(e.pointerId,b.dataset.move);b.setPointerCapture?.(e.pointerId);
    });
    for(const event of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(event,e=>pressed.delete(e.pointerId));
  });
  canvas.addEventListener("pointerdown",e=>{
    if(e.button>0||cameraGrab||dialog.open)return;
    cameraGrab={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener("pointermove",e=>{
    if(cameraGrab?.id!==e.pointerId)return;
    turn(e.clientX-cameraGrab.x,e.clientY-cameraGrab.y);cameraGrab.x=e.clientX;cameraGrab.y=e.clientY;
  });
  for(const event of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(event,e=>{if(cameraGrab?.id===e.pointerId)cameraGrab=null});
  inputs=attachHospitalControls({canvas,points,onQuality:mode=>{
    const dpr=window.devicePixelRatio||1;
    const [ratio,gap]=mode==='lite'?[Math.min(.80,dpr*.8),33]:mode==='high'?[Math.min(1.6,dpr*1.22),0]:[Math.min(1.25,dpr),0];
    renderer.setPixelRatio(ratio);minFrameGap=gap;nextFrame=0;resize();
  }});
  reset.disabled=false;
  function syncStops(){
    for(const link of document.querySelectorAll('.modelStops a')){
      if(selectedStop===stops.get(link.hash))link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    }
  }
  function visitStop(next){
    if(!next||blocked(next.x,next.z))return false;
    if(dialog.open)dialog.close();
    clear();cameraGrab=null;selectedStop=next;
    ({x,z,yaw,pitch}=next);syncStops();updateHUD();return true;
  }
  reset.addEventListener("click",()=>{
    clear();x=0;z=34.8;yaw=0;pitch=0;
    if(selectedStop){selectedStop=null;history.replaceState(null,'',location.pathname+location.search);syncStops();}
    updateHUD();
  });
  syncStops();
  for(const link of document.querySelectorAll('.modelStops a'))link.addEventListener('click',event=>{
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||!visitStop(stops.get(link.hash)))return;
    event.preventDefault();if(location.hash!==link.hash)history.pushState(null,'',link.hash);
  });
  window.addEventListener('hashchange',()=>visitStop(stops.get(location.hash)));
  launch.addEventListener("click",openLesson);
  byId("closeExercise").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{openUnit=null});
  const resize=()=>{
    const w=viewport.clientWidth,h=viewport.clientHeight;
    if(!w||!h)return;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  };
  new ResizeObserver(resize).observe(viewport);inputs.start();resize();
  function updateHUD(){
    kit.approach(x,z);
    const inside=points.find(room=>Math.sign(x)===room.side&&Math.abs(x)>2.4&&z>room.low+.15&&z<room.high-.15);
    const nearbyKit=inside&&kit.near(units.indexOf(inside.u),x,z);
    const nearDoctor=inside?.u===units[0]&&emergencyDoctor.near(x,z);
    const nearReception=!inside&& z>33.56 && Math.hypot(x+1.46,z-34.0)<1.25;
    const inWing=z<0&&x>2.32;
    const nearSignal=inWing&&Math.hypot(x-signalStation.x,z-signalStation.z)<1.65;
    const nearEngineer=inWing&&Math.hypot(x-workerX,z+6.19)<1.38;
    const atWing=inWing&&Math.hypot(x-5.15,z+3.75)<2.06;
    const zone=(inWing?wingLesson[0]:z<0?"الممر الهندسي":inside?.u[0])||(z>33.56?"الاستقبال والانتظار":"ممر الأقسام");
    if(zone!==previousZone){byId("currentZone").textContent=zone;previousZone=zone}
    closest=nearSignal||nearEngineer?signalPoint:atWing?wingPoint:nearDoctor?emergencyDoctorPoint:inside&&(nearbyKit||Math.hypot(x-inside.x,z-inside.z)<2.28)?inside:nearReception?receptionPoint:null;
    launch.disabled=!closest;
    launch.textContent=nearDoctor?"تحدّث إلى طبيب الجولة":nearEngineer?"تحدّث إلى مهندس الورشة":nearSignal?"افتح مثال الإشارة":atWing?"افتح جرد المعدات":nearReception?"تحدّث إلى الاستقبال":nearbyKit?"استكشف أجزاء الجهاز":"افتح التمرين";
    const message=nearDoctor?"اطرح سؤالاً تعليمياً على طبيب الجولة الخيالي.":inWing?(nearEngineer?"اسأل مهندس الورشة عن مثال الإشارة الاصطناعية.":nearSignal?"جرّب مقارنة الإشارة الاصطناعية.":atWing?"جرّب جرد الصندوقين الخياليين.":"اقترب من منضدة الجرد."):z<0?"انعطف يميناً عند نهاية الممر إلى ورشة الهندسة الطبية.":nearReception?"اضغط للتحدث إلى مسؤول الاستقبال، أو استخدم E.":nearbyKit?nearbyKit.label+" • استكشف أجزاء المجسّم.":closest?"أنت قرب "+closest.u[1]+" — افتح التمرين.":inside?"اقترب من المنضدة لفتح التمرين.":"اتبع العلامات المضيئة نحو أبواب الأقسام.";
    if(status.textContent!==message)status.textContent=message;
    // Visible UI is human-readable; these read-only data points aid deterministic browser acceptance checks.
    viewport.dataset.x=x.toFixed(3);viewport.dataset.z=z.toFixed(3);viewport.dataset.yaw=yaw.toFixed(3);viewport.dataset.ready="true";
    inputs.updateMiniMap(x,z,yaw);
  }
  const direction=new THREE.Vector3();
  function frame(now){
    if(z>29){viewport.dataset.staffArm=reception.tick(now).toFixed(3);}
    trainingMonitor?.tick(now,z>17&&z<29);
    if(z<10){workerX=engineeringWing.update(now);viewport.dataset.wingWorkerX=workerX.toFixed(3);}
    if(z<0&&x>2.2){
      const scenario=signalStation.tick(now,true);
      if(viewport.dataset.workshopSignal!==scenario)viewport.dataset.workshopSignal=scenario;
    }
    const dt=Math.min(.04,Math.max(0,(now-last)/1000));last=now;
    if(z>27){
      emergencyDoctor.update(dt,now,x,z,dialog.open&&openUnit===emergencyDoctorLesson);
      const next=emergencyDoctor.x.toFixed(3)+","+emergencyDoctor.z.toFixed(3);
      if(viewport.dataset.emergencyDoctor!==next)viewport.dataset.emergencyDoctor=next;
    }
    if(radiology&&x>2.2&&z>18&&z<27){
      const offset=radiology.tick(dt).toFixed(3);
      if(viewport.dataset.imagingTable!==offset)viewport.dataset.imagingTable=offset;
    }
    if(!dialog.open){
      const held=new Set([...Array.from(keys,k=>controls.get(k)),...pressed.values()]);
      if(held.has("lookLeft"))yaw+=1.45*dt;
      if(held.has("lookRight"))yaw-=1.45*dt;
      const analog=inputs.axes();
      let f=Number(held.has("forward"))-Number(held.has("back"))+analog.forward;
      let strafe=Number(held.has("right"))-Number(held.has("left"))+analog.strafe;
      const magnitude=Math.hypot(f,strafe);
      if(magnitude>0){
        if(magnitude>1){f/=magnitude;strafe/=magnitude}
        const speed=3.1*dt, nextX=x+(-Math.sin(yaw)*f+Math.cos(yaw)*strafe)*speed;
        if(!blocked(nextX,z))x=nextX;
        const nextZ=z+(-Math.cos(yaw)*f-Math.sin(yaw)*strafe)*speed;
        if(!blocked(x,nextZ))z=nextZ;
      }
    }
    camera.position.set(x,1.60,z);
    direction.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(camera.position.clone().add(direction));
    layoutEditor?.update({x,z,yaw,pitch});
    if(now>=nextFrame){renderer.render(scene,camera);nextFrame=now+minFrameGap-1}
    if(now>=nextDraw){updateHUD();nextDraw=now+75}
    requestAnimationFrame(frame);
  }
  updateHUD();requestAnimationFrame(frame);
}
void run();
