// Original fictional low-poly guide. Not a real doctor, patient or clinical workflow.
export const emergencyDoctorLesson=[
 "الطوارئ","حديث مع طبيب الجولة التعليمي",0xc7e9e3,
 "أهلاً! أنت في جناح تدريبي. تريد مشاركة ملاحظة هندسية عن الشاشة الخيالية مع زميلك. أي ملاحظة يمكنه التحقق منها هنا؟",
 "أذكر اسم المثال الاصطناعي وما شاهدته وأوضح أنه لا يخص مريضاً.",
 "أكتب اسماً لمريض وأتعامل مع رسم التدريب بوصفه ملفاً حقيقياً.",
 "فرّق بين الملاحظة وما تستنتجه منها، واذكر أن جميع أمثلة الشاشة هنا مصطنعة."
];

export function createEmergencyDoctor(THREE,scene){
 const guide=new THREE.Group();guide.name="fictional-emergency-tour-doctor";scene.add(guide);
 const palette={
   coat:0xf0f2e8, navy:0x234153, scrubs:0x368373, hair:0x352f36,
   skin:0xc58e6d, accent:0xacd4ce, sole:0x253641
 };
 const materials=new Map(), geometries=new Map();
 function part(parent,key,make,color,x,y,z){
  if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.81}));
  if(!geometries.has(key))geometries.set(key,make());
  const piece=new THREE.Mesh(geometries.get(key),materials.get(color));
  piece.position.set(x,y,z);parent.add(piece);return piece;
 }
 const block=(p,c,x,y,z,w,h,d)=>part(p,[w,h,d].join("/"),()=>new THREE.BoxGeometry(w,h,d),c,x,y,z);
 const sphere=(p,c,x,y,z,w,h,d)=>{
  const m=part(p,"sphere",()=>new THREE.SphereGeometry(1,14,9),c,x,y,z);m.scale.set(w,h,d);return m;
 };
 const tube=(p,c,x,y,z,top,bottom,h)=>part(p,[top,bottom,h,"cyl"].join("/"),()=>new THREE.CylinderGeometry(top,bottom,h,10),c,x,y,z);
 const capsule=(p,c,x,y,z,r,h)=>part(p,[r,h,"capsule"].join("/"),()=>new THREE.CapsuleGeometry(r,h,4,10),c,x,y,z);
 const torso=new THREE.Group();torso.position.y=1.12;guide.add(torso);
 tube(torso,palette.coat,0,-.103,0,.216,.178,.68);
 block(torso,palette.scrubs,0,.033,.190,.105,.46,.04);
 for(const side of [-1,1]){
  const collar=block(torso,palette.accent,side*.071,.154,.208,.048,.151,.029);
  collar.rotation.z=side*.30;
  block(torso,palette.accent,side*.106,-.166,.178,.085,.086,.022);
 }
 block(torso,palette.navy,-.112,.041,.204,.064,.040,.023);
 block(torso,palette.accent,-.112,.041,.220,.046,.012,.005);
 tube(torso,palette.skin,0,.275,0,.059,.060,.104);
 const head=new THREE.Group();head.position.y=1.56;guide.add(head);
 sphere(head,palette.skin,0,0,0,.130,.163,.127);
 sphere(head,palette.hair,0,.101,-.041,.132,.087,.124);
 sphere(head,palette.hair,0,.030,-.081,.115,.107,.055);
 for(const side of [-1,1]){
  sphere(head,palette.skin,side*.125,-.003,-.007,.020,.032,.025);
  sphere(head,palette.hair,side*.041,.013,.117,.010,.011,.008);
 }
 sphere(head,palette.skin,0,-.018,.127,.022,.028,.025);
 block(head,0x824742,0,-.061,.113,.047,.012,.014);
 const joints=[];
 for(const side of [-1,1]){
  const hip=new THREE.Group();hip.position.set(side*.091,.785,0);guide.add(hip);
  capsule(hip,palette.navy,0,-.312,0,.067,.546);
  sphere(hip,palette.sole,0,-.70,.045,.074,.054,.137);
  const shoulder=new THREE.Group();shoulder.position.set(side*.211,1.313,0);guide.add(shoulder);
  capsule(shoulder,palette.coat,0,-.158,0,.066,.26);
  capsule(shoulder,palette.coat,0,-.330,0,.051,.135);
  sphere(shoulder,palette.skin,0,-.442,.012,.043,.056,.043);
  joints.push({side,hip,shoulder});
 }
 const x0=-5.84,z0=34.13,rx=.95,rz=.61;
 let phase=0,step=0,alert=0;
 function nearest(px,pz){return Math.hypot(guide.position.x-px,guide.position.z-pz);}
 function update(dt,now,px,pz,discussing=false){
  const candidate=phase+dt*.69;
  const nx=x0+rx*Math.cos(candidate),nz=z0+rz*Math.sin(candidate);
  const walking=!discussing&&Math.hypot(nx-px,nz-pz)>.56;
  if(walking){phase=candidate;step+=dt*6.6;}
  guide.position.set(x0+rx*Math.cos(phase),walking?.018*Math.abs(Math.sin(step)):0,z0+rz*Math.sin(phase));
  guide.rotation.y=walking?Math.atan2(-rx*Math.sin(phase),rz*Math.cos(phase)):Math.atan2(px-guide.position.x,pz-guide.position.z);
  const swing=walking?Math.sin(step):0;
  head.rotation.x=now<alert?.10*Math.sin(now/82):0;
  torso.rotation.z=.025*swing;
  for(const {side,hip,shoulder} of joints){
   hip.rotation.x=side*.36*swing;
   shoulder.rotation.x=-side*.27*swing;
   shoulder.rotation.z=side*.115+(side===1&&now<alert?1.25:0);
  }
 }
 update(0,0,0,0);
 return {update,near:(px,pz)=>nearest(px,pz)<1.42,blocks:(px,pz)=>nearest(px,pz)<.50,
  greet(now){alert=now+1200;},get x(){return guide.position.x;},get z(){return guide.position.z;}};
}
