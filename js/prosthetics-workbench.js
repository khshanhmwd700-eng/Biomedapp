/* Original schematic meshes for an educational, non-clinical linkage. */
import * as T from '../vendor/three/three.module.min.js';

const byId = id => document.getElementById('pw-' + id);
const stage = byId('stage'), status = byId('state');
try {
  if (stage && status) init();
} catch (error) {
  if (status) status.textContent = 'تعذّر فتح العرض الثلاثي الأبعاد على هذا الجهاز. يمكنك متابعة المحطات أدناه.';
  console.warn('Prosthetics workbench unavailable:', error);
}

function init() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x273742);
  scene.fog = new T.Fog(0x273742, 11, 24);
  const camera = new T.PerspectiveCamera(38, 1, .1, 35);
  const renderer = new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-label', 'منضدة تجميع ومفصل توضيحي ثلاثي الأبعاد');
  renderer.domElement.setAttribute('role', 'img');
  stage.append(renderer.domElement);

  const mat = (color, metalness=0, roughness=.62) => new T.MeshStandardMaterial({color, metalness, roughness});
  const steel=mat(0x84939a,.63,.38), dark=mat(0x303940,.38,.5), black=mat(0x15232b,.15);
  const oak=mat(0x9b7352), oakDark=mat(0x654d3e), tray=mat(0x505d5d), rubber=mat(0x103b3a);
  const teal=mat(0x217579,.25,.42), cream=mat(0xddd2b7), orange=mat(0xc77343,.22), wall=mat(0x374853);
  const grey=mat(0x36464b), white=mat(0xdce5df), tread=mat(0x222629);
  function place(mesh, parent, x, y, z, shadow=true) {
    mesh.position.set(x,y,z); mesh.castShadow=shadow; mesh.receiveShadow=true; parent.add(mesh); return mesh;
  }
  function box(p,x,y,z,w,h,d,m,shadow=true) {
    return place(new T.Mesh(new T.BoxGeometry(w,h,d),m),p,x,y,z,shadow);
  }
  function soft(p,x,y,z,w,h,d,r,m) {
    const a=w/2,b=h/2,s=new T.Shape();
    s.moveTo(-a+r,-b); s.lineTo(a-r,-b); s.quadraticCurveTo(a,-b,a,-b+r);
    s.lineTo(a,b-r); s.quadraticCurveTo(a,b,a-r,b); s.lineTo(-a+r,b);
    s.quadraticCurveTo(-a,b,-a,b-r); s.lineTo(-a,-b+r); s.quadraticCurveTo(-a,-b,-a+r,-b);
    const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:8}); g.translate(0,0,-d/2);
    return place(new T.Mesh(g,m),p,x,y,z);
  }
  function cyl(p,x,y,z,r,h,m,axis='y',segments=24,rTop=r) {
    const obj=place(new T.Mesh(new T.CylinderGeometry(rTop,r,h,segments),m),p,x,y,z);
    if(axis==='z') obj.rotation.x=Math.PI/2;
    if(axis==='x') obj.rotation.z=Math.PI/2;
    return obj;
  }
  function bar(p,a,b,r,m) {
    const start=new T.Vector3(...a), end=new T.Vector3(...b), mid=start.clone().lerp(end,.5);
    const o=cyl(p,mid.x,mid.y,mid.z,r,start.distanceTo(end),m);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize()); return o;
  }
  scene.add(new T.HemisphereLight(0xe9f5ff,0x9b7456,2.0));
  const light=new T.DirectionalLight(0xffeee0,3.2); light.position.set(-3,7,4); light.castShadow=true;
  light.shadow.mapSize.set(1024,1024); Object.assign(light.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.2,far:14});
  light.shadow.normalBias=.025; scene.add(light);
  const fill=new T.DirectionalLight(0xbcdafe,1.45); fill.position.set(2,3,-4); scene.add(fill);
  box(scene,0,-.055,0,35,.1,35,grey,false);
  box(scene,0,3,-2.4,13,6,.18,wall,false);
  for(let x=-6;x<=6;x+=.65) box(scene,x,2,-2.304,.012,4,.009,dark,false);

  const bench = new T.Group(); scene.add(bench);
  box(bench,0,.93,0,4.35,.17,2.0,oak);
  box(bench,0,.985,.998,4.28,.053,.036,oakDark);
  for(let x=-2.06;x<=2.07;x+=.09) {
    const y=1.016+(Math.sin(x*12)*.003);
    box(bench,x,y,0,.008,.002,1.92,oakDark,false);
  }
  for (const x of [-1.96,1.96]) for (const z of [-.79,.79]) {
    box(bench,x,.48,z,.13,.88,.13,dark); box(bench,x,.05,z,.19,.09,.19,tread);
  }
  for(const z of [-.79,.79]) box(bench,0,.24,z,3.88,.08,.085,dark);
  box(bench,-1.22,.51,-.13,1.04,.65,.91,dark);
  for(const y of [.3,.51,.72]){
    soft(bench,-1.22,y,.337,.99,.176,.052,.03,teal);
    bar(bench,[-1.47,y,.398],[-.97,y,.398],.022,steel);
  }
  box(bench,.67,1.03,-.02,2.16,.026,1.62,rubber);
  for(let x=-.36;x<=1.73;x+=.16) box(bench,x,1.044,-.02,.004,.001,1.5,teal,false);
  for(let z=-.77;z<=.73;z+=.16) box(bench,.67,1.044,z,2.05,.001,.004,teal,false);
  box(bench,0,1.82,-.94,4.05,1.20,.085,oakDark);
  const holes = new T.InstancedMesh(new T.CircleGeometry(.014,8),black,175);
  const dummy=new T.Object3D(); let h=0;
  for(let row=0;row<7;row++) for(let col=0;col<25;col++){
    dummy.position.set(-1.92+col*.16,1.31+row*.16,-.894);dummy.updateMatrix();holes.setMatrixAt(h++,dummy.matrix);
  }
  bench.add(holes);
  box(bench,0,2.44,-.88,4.15,.09,.26,dark);
  box(bench,0,2.389,-.777,3.50,.025,.042,white,false);

  function spanner(p,x,y,z,size,angle) {
    const g=new T.Group(); g.position.set(x,y,z); g.rotation.z=angle; p.add(g);
    soft(g,0,0,0,.065*size,.48*size,.04*size,.025*size,steel);
    const ring=new T.Mesh(new T.TorusGeometry(.061*size,.021*size,8,20),steel);
    place(ring,g,0,.24*size,0);
    const claw=new T.Mesh(new T.TorusGeometry(.066*size,.022*size,10,24,Math.PI*1.52),steel);
    claw.rotation.z=-.22; place(claw,g,0,-.24*size,0);
  }
  spanner(bench,-1.56,1.79,-.82,1.04,-.18);
  spanner(bench,-1.30,1.82,-.82,.81,.08);
  spanner(bench,-1.04,1.82,-.82,.68,.15);
  for(const x of [1.28,1.57,1.81]) {
    cyl(bench,x,1.92,-.82,.047,.24,x===1.57?teal:orange);
    cyl(bench,x,1.71,-.82,.018,.22,steel);
  }

  // Fixed bench vise, backed by a standing turntable on the mat.
  cyl(bench,-1.59,1.045,.62,.24,.061,dark);
  soft(bench,-1.59,1.17,.62,.39,.20,.36,.045,teal);
  for (const x of [-1.75,-1.42]) {
    soft(bench,x,1.30,.62,.10,.16,.38,.019,steel);
    for(let z=.45;z<.81;z+=.05) box(bench,x,1.386,z,.103,.01,.008,dark,false);
  }
  cyl(bench,-1.59,1.14,.84,.043,.19,steel,'z');
  cyl(bench,-1.59,1.14,.93,.018,.31,steel,'x');
  for(const x of [-1.75,-1.43]) cyl(bench,x,1.14,.93,.029,.034,orange,'x');
  const rigX=.53, rigZ=.08;
  cyl(bench,rigX,1.08,rigZ,.28,.082,dark);
  cyl(bench,rigX,1.145,rigZ,.205,.065,steel);
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3; cyl(bench,rigX+.233*Math.cos(a),1.129,rigZ+.233*Math.sin(a),.018,.021,steel,'y',6);
  }
  for (const [x,z,w,d] of [[-.97,-.38,.81,.69],[1.48,.52,.92,.65],[1.54,-.48,.82,.56]]) {
    box(bench,x,1.05,z,w,.061,d,tray);
    for (const k of [-1,1]) {
      box(bench,x+k*(w/2-.022),1.104,z,.044,.052,d,steel);
      box(bench,x,1.104,z+k*(d/2-.022),w,.052,.044,steel);
    }
  }

  const socket = new T.Group(), hinge = new T.Group(), shin = new T.Group(), shoe = new T.Group();
  scene.add(socket,hinge,shin,shoe);
  const profile=[[.136,0],[.205,.06],[.233,.22],[.218,.44],[.195,.52],[.169,.52],[.174,.43],[.181,.22],[.118,.045],[.095,.018]];
  const socketMesh = new T.Mesh(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),48),teal);
  place(socketMesh,socket,0,0,0);
  cyl(socket,0,.03,0,.133,.06,steel);
  // Hollow top rim remains an actual open torus, not a blank cap.
  const rim=place(new T.Mesh(new T.TorusGeometry(.178,.02,10,36),black),socket,0,.517,0);rim.rotation.x=Math.PI/2;
  for(const x of [-.119,.119]) soft(socket,x,.27,.169,.056,.20,.043,.017,cream);

  soft(hinge,0,.047,0,.35,.22,.217,.07,steel);
  soft(hinge,0,.008,.122,.26,.16,.04,.043,dark);
  cyl(hinge,0,-.012,0,.086,.33,orange,'z');
  cyl(hinge,0,-.012,.182,.032,.022,steel,'z',6);
  for(const x of [-.103,.103]) cyl(hinge,x,.083,.14,.018,.015,steel,'z',6);

  cyl(shin,0,-.29,0,.060,.48,steel);
  cyl(shin,0,-.084,0,.096,.12,dark);
  cyl(shin,0,-.49,0,.078,.088,dark);
  soft(shin,0,-.299,.047,.133,.31,.072,.052,teal);
  soft(shin,0,-.305,.088,.045,.155,.02,.02,black);
  const shoeBody=soft(shoe,.071,-.054,.015,.46,.122,.23,.052,cream);shoeBody.rotation.y=.04;
  soft(shoe,.071,-.114,.015,.47,.036,.24,.013,tread);
  for(let x=-.066;x<.27;x+=.045) box(shoe,x,-.125,.015,.014,.016,.22,dark);
  cyl(shoe,0,.002,0,.087,.060,steel);

  const parts=[socket,hinge,shin,shoe];
  const assembled=[
    [rigX,1.953,rigZ,0],
    [rigX,1.879,rigZ,0],
    [rigX,1.856,rigZ,0],
    [rigX,1.310,rigZ,0]
  ];
  const laid=[
    [-.97,1.086,-.37,0],
    [1.48,1.086,.55,0],
    [1.54,1.086,-.47,Math.PI/2],
    [.38,1.045,.62,0]
  ];
  // Put each separated mesh against its assigned physical surface.
  for(let i=0;i<parts.length;i++){
    const p=parts[i]; p.position.set(0,0,0);p.rotation.z=laid[i][3];p.updateMatrixWorld(true);
    laid[i][1]-=new T.Box3().setFromObject(p,true).min.y;
  }
  const controls=Object.fromEntries(['build','explode','motion','rotate','reset'].map(id=>[id,byId(id)]));
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startYaw=.35, startPitch=.54, focus=new T.Vector3(0,1.27,-.03);
  let yaw=startYaw,pitch=startPitch, distance=5, detached=false,moving=false, blend=0, bend=0;
  let pointer=null, cursorVisible=true, localMotion=0, previous;
  function fit(){
    camera.position.set(focus.x+Math.sin(yaw)*Math.cos(pitch),focus.y+Math.sin(pitch),focus.z+Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(focus); camera.updateMatrixWorld();
    const r=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),u=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1),
      w=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,2),t=Math.tan(camera.fov*Math.PI/360);
    distance=2.7;
    for(const x of [-2.21,2.21]) for(const y of [.14,2.5]) for(const z of [-1.02,1.04]){
      const d=new T.Vector3(x,y,z).sub(focus);
      distance=Math.max(distance,d.dot(w)+Math.abs(d.dot(r))/(t*camera.aspect*.91),d.dot(w)+Math.abs(d.dot(u))/(t*.89));
    }
    camera.position.copy(focus).addScaledVector(w,distance); camera.lookAt(focus);
  }
  function resize(){
    const width=stage.clientWidth,height=stage.clientHeight;
    if(!width || !height) return;
    renderer.setSize(width,height,false);
    camera.aspect=width/height; camera.updateProjectionMatrix(); fit();
  }
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry])=>{cursorVisible=entry.isIntersecting;}).observe(stage);
  resize();

  function updateStatus(){
    controls.build.setAttribute('aria-pressed',String(!detached));
    controls.explode.setAttribute('aria-pressed',String(detached));
    controls.motion.setAttribute('aria-pressed',String(moving));
    controls.motion.disabled=detached;
    status.textContent=detached?'القطع مفصولة: الغلاف، المفصل، الوصلة والقاعدة ظاهرة على حوامل المنضدة.':
      moving?(reduced?'وضعية انثناء توضيحية ثابتة. اضغط للتبديل إلى الوضعية المستقيمة.':'تجربة الحركة: يدور الجزء السفلي حول محور المفصل؛ اضغط مرة ثانية للإيقاف.'):
      'النموذج مركّب في الحامل. جرّب دوران الجزء السفلي حول محور المفصل.';
  }
  for(const button of Object.values(controls)) button.disabled=false;
  controls.build.addEventListener('click',()=>{detached=false;moving=false;updateStatus();});
  controls.explode.addEventListener('click',()=>{detached=true;moving=false;updateStatus();});
  controls.motion.addEventListener('click',()=>{if(!detached){moving=!moving;localMotion=0;updateStatus();}});
  controls.rotate.addEventListener('click',()=>{yaw=yaw>.9?-.55:yaw+.32;fit();});
  controls.reset.addEventListener('click',()=>{yaw=startYaw;pitch=startPitch;fit();});
  const canvas=renderer.domElement;
  canvas.addEventListener('pointerdown',e=>{if(pointer) return;pointer=[e.pointerId,e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{
    if(pointer?.[0]!==e.pointerId) return;
    yaw=T.MathUtils.clamp(yaw-(e.clientX-pointer[1])*.012,-1.18,1.18);
    pitch=T.MathUtils.clamp(pitch+(e.clientY-pointer[2])*.007,.21,1.21);
    pointer=[e.pointerId,e.clientX,e.clientY];fit();
  });
  for(const key of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(key,e=>{if(pointer?.[0]===e.pointerId) pointer=null;});
  function frame(ms){
    const delta=Math.min(.05,((ms-(previous ?? ms))/1000)); previous=ms;
    if(cursorVisible){
      blend=reduced?Number(detached):T.MathUtils.clamp(blend+(detached?1:-1)*delta*3,0,1);
      if(moving) localMotion+=delta;
      const target=moving?(reduced?.68:.8*(.5-.5*Math.cos(localMotion*2.8))):0;
      bend=reduced?target:T.MathUtils.lerp(bend,target,Math.min(1,12*delta));
      const eased=blend*blend*(3-2*blend);
      const arc=Math.sin(Math.PI*blend)*.56;
      for(let i=0;i<parts.length;i++){
        const [ax,ay,az,ar]=assembled[i], [bx,by,bz,br]=laid[i];
        const p=parts[i], motion=i>=2?bend*(1-eased):0;
        const pivotY=assembled[2][1], offset=ay-pivotY;
        p.position.set(T.MathUtils.lerp(ax-offset*Math.sin(motion),bx,eased),T.MathUtils.lerp(pivotY+offset*Math.cos(motion),by,eased)+arc*(1+i*.18),T.MathUtils.lerp(az,bz,eased));
        p.rotation.z=T.MathUtils.lerp(ar,br,eased)+motion;
      }
      renderer.render(scene,camera);
    }
    requestAnimationFrame(frame);
  }
  updateStatus();requestAnimationFrame(frame);
}
