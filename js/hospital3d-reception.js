// Original geometric scene art. No external assets or clinical workflows.
export const receptionLesson = [
  'الاستقبال', 'مسؤول الاستقبال الافتراضي', 0x2ca49e,
  'أهلاً بك في مستشفى BIOMEDAPP التدريبي! إذا أردت زيارة قسم محدد، كيف تتأكد من الوصول إلى المحطة المطلوبة؟',
  'أراجع الخريطة وأطابق اسم القسم مع اللوحة بجانب بابه.',
  'أفترض أن جميع الأبواب تؤدي إلى المحطة نفسها.',
  'الخريطة تبين موقعك، واللوحة بجانب الباب تؤكد القسم. اختر أي قسم من الثمانية لتبدأ تمرينه.'
];

export function createReception(THREE, scene, box) {
  box(1.12,.9,.48,-1.46,.45,33.78,0x1f646e,true);
  box(1.23,.08,.58,-1.46,.94,33.78,0xa9d5d6);
  box(.74,.27,.018,-1.46,.62,34.028,0x46b0a6);
  box(.26,.19,.045,-1.49,1.06,33.66,0x283f51);
  box(.13,.035,.13,-1.49,.995,33.66,0x283f51);
  for (const z of [33.62,34.09,35.56]) {
    box(.43,.39,.4,1.66,.25,z,0x5d7681,true);
    box(.45,.10,.43,1.66,.46,z,0x557d93);
    box(.075,.42,.43,1.88,.65,z,0x426b81);
  }
  box(.48,.44,.38,-1.69,.25,35.65,0xb68466,true);
  box(.14,.43,.15,-1.69,.64,35.65,0x469666);
  box(.38,.27,.34,-1.69,.86,35.65,0x5aa67a);
  const sign=document.createElement('canvas');
  sign.width=512; sign.height=128;
  const pen=sign.getContext('2d');
  pen.fillStyle='#13334a'; pen.fillRect(0,0,512,128);
  pen.fillStyle='#fff'; pen.font='bold 51px Arial'; pen.direction='rtl'; pen.textAlign='center';
  pen.fillText('الاستقبال',256,81);
  const texture=new THREE.CanvasTexture(sign);
  texture.colorSpace=THREE.SRGBColorSpace;
  const plaque=new THREE.Mesh(new THREE.PlaneGeometry(1.24,.31),new THREE.MeshBasicMaterial({map:texture}));
  plaque.position.set(-1.46,2.34,33.37); scene.add(plaque);

  const staff=new THREE.Group(); staff.position.set(-1.46,0,33.2); scene.add(staff);
  const cloth=0x218783, cuff=0x145c60, skin=0xbd886a, hair=0x34333b, trouser=0x384b60;
  function piece(parent, geom, color, x,y,z) {
    const part=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({color,roughness:.84}));
    part.position.set(x,y,z); parent.add(part); return part;
  }
  const sphere=(p,c,x,y,z,w,h,d)=>{
    const m=piece(p,new THREE.SphereGeometry(1,12,9),c,x,y,z);m.scale.set(w,h,d);return m;
  };
  piece(staff,new THREE.CylinderGeometry(.23,.17,.55,12),cloth,0,1.17,0);
  piece(staff,new THREE.BoxGeometry(.075,.05,.024),0xe6eef3,-.095,1.32,.206);
  for (const x of [-.095,.095]) {
    piece(staff,new THREE.CapsuleGeometry(.07,.55,4,8),trouser,x,.51,0);
    sphere(staff,trouser,x,.142,.045,.073,.064,.126);
  }
  const head=new THREE.Group();head.position.y=1.61;staff.add(head);
  sphere(head,skin,0,0,0,.145,.177,.132);
  sphere(head,hair,0,.111,-.024,.149,.084,.137);
  for (const x of [-.048,.048]) sphere(head,hair,x,.007,.123,.012,.014,.009);
  const arms=[];
  for (const side of [-1,1]) {
    const arm=new THREE.Group();arm.position.set(side*.216,1.38,0); staff.add(arm);
    piece(arm,new THREE.CapsuleGeometry(.066,.17,4,8),cloth,0,-.105,0);
    piece(arm,new THREE.CapsuleGeometry(.053,.12,4,8),cuff,0,-.295,0);
    sphere(arm,skin,0,-.421,0,.052,.063,.05);
    arms.push(arm);
  }
  // Staff stands behind the desk; collision footprint stays out of the center lane or door.
  box(.45,.13,.32,-1.46,.07,33.2,0x30938d,true);
  let wave=0;
  return { greet(now) { wave=now+1900; }, tick(now) {
    head.rotation.y=.12*Math.sin(now/630);
    staff.rotation.y=.065*Math.sin(now/950);
    arms[0].rotation.z=-.14+.04*Math.sin(now/830);
    arms[1].rotation.z=now<wave?1.82+.35*Math.sin(now/100):.14+.07*Math.sin(now/490);
    return arms[1].rotation.z;
  }};
}
