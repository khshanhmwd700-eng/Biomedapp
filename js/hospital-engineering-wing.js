export const wingLesson=[
  "ورشة الهندسة الطبية","جرد المعدات التدريبية",0xf2bf79,
  "يوجد صندوقان تعليميان متشابهان ويحمل كل منهما رمزاً مختلفاً. ما الطريقة الصحيحة لتمييزهما في السجل التدريبي؟",
  "أسجّل الرمز الفريد المكتوب على كل صندوق.","أعتمد على لون الصندوق فقط.",
  "الرمز الفريد يميّز القطعتين رغم تشابه الشكل. التمرين عن الجرد فقط، وليس صيانة جهاز حقيقي."
];

// Fictional original educational wing. Geometry is shared with the existing box factory.
export function buildEngineeringWing(THREE,scene,box,wallPart){
  const floor=0xc9c7b5, wall=0xe7e4d5, wood=0x9d8668, navy=0x35515e, teal=0x5d9d91;
  const q=(w,d,x,z)=>box(w,.10,d,x,-.066,z,floor);
  const lid=(w,d,x,z)=>box(w,.08,d,x,3.12,z,0xe9e9db);
  q(4.3,7,0,-3.5);lid(4.3,7,0,-3.5);
  q(7,5,5.65,-4.5);lid(7,5,5.65,-4.5);
  wallPart(.18,3.04,7.1,-2.15,-3.5,wall);
  wallPart(11.30,3.04,.18,3.50,-7,wall);
  wallPart(.18,3.04,2.03,2.15,-1.0,wall);
  wallPart(7,3.04,.18,5.65,-2,wall);
  wallPart(.18,3.04,5.11,9.15,-4.5,wall);
  for(const z of [-5.7,-2.05]){
    box(.95,.09,.98,0,3.03,z,0xc2d4cf);
    box(.82,.026,.84,0,2.974,z,0xffe9bd,false,true);
  }
  for(const x of [3.9,7.4]){
    box(1.85,.09,.77,x,3.035,-4.7,0xb4c6c0);
    box(1.69,.026,.66,x,2.979,-4.7,0xffedc9,false,true);
  }
  box(.065,.008,6.5,0,.006,-3.4,teal);
  box(7.55,.008,.065,3.5,.007,-5.05,teal);
  function plaque(label,x,y,z,angle,w=2.15){
    const art=document.createElement('canvas');art.width=640;art.height=128;
    const pen=art.getContext('2d');pen.fillStyle='#243f4f';pen.fillRect(0,0,640,128);
    pen.fillStyle='#f6cb88';pen.fillRect(0,0,640,11);
    pen.fillStyle='white';pen.font='bold 45px Arial';pen.direction='rtl';pen.textAlign='center';pen.fillText(label,320,81,600);
    const map=new THREE.CanvasTexture(art);map.colorSpace=THREE.SRGBColorSpace;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,.41),new THREE.MeshBasicMaterial({map}));
    m.position.set(x,y,z);m.rotation.y=angle;scene.add(m);
  }
  plaque("ورشة الهندسة الطبية",0,2.61,.112,0);
  plaque("جرد تدريبي • لا صيانة سريرية",8.99,2.46,-4.7,-Math.PI/2,2.55);
  plaque("منضدة الجرد",5.1,2.17,-2.105,Math.PI,1.45);
  const benchZ=-2.55;
  box(2.50,.90,.69,5.15,.46,benchZ,navy,true);
  box(2.62,.09,.77,5.15,.94,benchZ,wood);
  for(const x of [4.35,5.07,5.79]){
    box(.62,.24,.037,x,.68,-2.913,0x607986);
    box(.16,.026,.035,x,.70,-2.944,0xdad7bb);
  }
  for(const [i,px] of [4.55,5.32].entries()){
    box(.49,.29,.40,px,1.13,-2.61,teal);
    box(.50,.04,.41,px,1.285,-2.61,0x87b5a6);
    plaque("B-"+(i+12),px,1.14,-2.823,Math.PI,.31);
  }
  box(.48,.03,.41,5.95,1.005,-2.70,0xf6efda);
  for(const z of [-2.80,-2.71,-2.64])box(.18,.005,.015,5.97,1.025,z,0x586d74);
  box(.52,1.95,1.45,8.72,1.01,-5.80,navy,true);
  for(const h of [.30,.83,1.36,1.90]){
    box(.60,.069,1.48,8.70,h,-5.79,wood);
    for(const [i,z] of [-6.15,-5.54].entries())box(.39,.27,.39,8.67,h+.17,z,i%2?teal:0xc0a475);
  }

  // One fictional biomedical worker, following a fixed animated path behind the walking lane.
  const worker=new THREE.Group();scene.add(worker);
  function shape(parent,g,color,x,y,z){
    const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,roughness:.83}));
    m.position.set(x,y,z);parent.add(m);return m;
  }
  const pivots=[];
  for(const side of [-1,1]){
    const hip=new THREE.Group();hip.position.set(.095*side,.80,0);worker.add(hip);
    shape(hip,new THREE.CapsuleGeometry(.066,.49,4,8),navy,0,-.32,0);
    shape(hip,new THREE.BoxGeometry(.145,.089,.22),0x243345,0,-.69,.04);
    const shoulder=new THREE.Group();shoulder.position.set(.235*side,1.36,0);worker.add(shoulder);
    shape(shoulder,new THREE.CapsuleGeometry(.064,.29,4,8),0x216e66,0,-.20,0);
    shape(shoulder,new THREE.SphereGeometry(.067,10,8),0xc08b69,0,-.415,0);
    pivots.push({hip,shoulder,side});
  }
  shape(worker,new THREE.CylinderGeometry(.23,.19,.53,12),0x277f75,0,1.12,0);
  shape(worker,new THREE.BoxGeometry(.06,.075,.021),0xe9e7ce,-.10,1.28,.21);
  const head=shape(worker,new THREE.SphereGeometry(.15,14,10),0xc08b69,0,1.56,0);head.scale.y=1.15;
  shape(worker,new THREE.SphereGeometry(.143,12,8,0,Math.PI*2,0,Math.PI*.55),0x433431,0,1.612,-.01);
  for(const x of [-.043,.043])shape(worker,new THREE.SphereGeometry(.011,8,6),0x433431,x,1.57,.145);
  return {update(now){
    const t=now/1000,phase=t%9;
    const outbound=phase<4.5;
    worker.position.set(6.36+(outbound?phase:9-phase)*.32,.021*Math.abs(Math.sin(t*6.6)),-6.19);
    worker.rotation.y=outbound?Math.PI/2:-Math.PI/2;
    for(const {hip,shoulder,side} of pivots){
      hip.rotation.x=side*.41*Math.sin(t*6.6);
      shoulder.rotation.x=-side*.32*Math.sin(t*6.6);
    }
    return worker.position.x;
  }};
}
