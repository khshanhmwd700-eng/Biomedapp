/**
 * Original BIOMEDAPP training asset. Runtime has no fetches, images, models,
 * manufacturer likeness, patient data, or medical settings. Three.js is provided
 * by the caller and retains its own license. Front +Z, floor Y=0; units metres.
 */
export function createTrainingMonitor(THREE, options = {}) {
  const group = new THREE.Group();
  group.name = "fictional-wheeled-training-monitor";
  group.userData.isSimulationOnly = true;
  group.userData.authoring = "Original procedural educational model; no imported assets";
  const owned = new Set();
  const keep = v => (owned.add(v), v);
  const mat = (color, x = {}) => keep(new THREE.MeshStandardMaterial({color, roughness: .61, ...x}));
  const plastic = mat(0xdbe4ea), dark = mat(0x233846), trim = mat(0x0b202d);
  const teal = mat(0x21887e), steel = mat(0x94aab5, {metalness:.35,roughness:.37});
  const rubber = mat(0x21262c), button = mat(0x3b525c), socket = mat(0x101820), gold = mat(0xc39654);
  const lens = keep(new THREE.MeshBasicMaterial({color:0x06232a}));
  const gridMat = keep(new THREE.LineBasicMaterial({color:0x1e4c52,transparent:true,opacity:.7}));
  const ledMat = keep(new THREE.MeshBasicMaterial({color:0x43565b}));
  const traceMats = [0x64e6b0,0x53b5ff,0xffc76a].map(color=>keep(new THREE.LineBasicMaterial({color})));
  const rounded = (w,h,d,r)=>{
    r=Math.min(r,w*.48,h*.48);
    const l=-w/2,b=-h/2,rt=w/2,t=h/2,s=new THREE.Shape();
    s.moveTo(l+r,b);s.lineTo(rt-r,b);s.quadraticCurveTo(rt,b,rt,b+r);
    s.lineTo(rt,t-r);s.quadraticCurveTo(rt,t,rt-r,t);s.lineTo(l+r,t);s.quadraticCurveTo(l,t,l,t-r);
    s.lineTo(l,b+r);s.quadraticCurveTo(l,b,l+r,b);
    const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:5,steps:1});
    g.translate(0,0,-d/2); return g;
  };
  const mesh = (name,g,m,x,y,z,parent=group)=>{
    const object=new THREE.Mesh(keep(g),m);
    object.position.set(x,y,z);object.name=name;object.castShadow=object.receiveShadow=true;
    parent.add(object);return object;
  };
  const box=(name,w,h,d,m,x,y,z,r=0,parent=group)=>mesh(name,r?rounded(w,h,d,r):new THREE.BoxGeometry(w,h,d),m,x,y,z,parent);
  const cyl=(name,r,h,m,x,y,z,parent=group)=>mesh(name,new THREE.CylinderGeometry(r,r,h,14),m,x,y,z,parent);
  const ring=(name,r,t,m,x,y,z,parent=group)=>mesh(name,new THREE.TorusGeometry(r,t,6,18),m,x,y,z,parent);
  const cable=(name,points,r,m)=>mesh(name,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(v=>new THREE.Vector3(...v))),24,r,6,false),m,0,0,0);
  const sub=name=>{const g=new THREE.Group();g.name=name;group.add(g);return g};
  const base=sub("four-caster-cart");
  box("base hub",.25,.071,.21,dark,0,.15,0,.027,base);
  for(const [x,z] of [[-.29,.26],[.29,.26],[-.29,-.26],[.29,-.26]]){
    const span=Math.hypot(x,z);
    const arm=box("swept base leg",.083,.051,span+.035,plastic,x/2,.137,z/2,.022,base);
    arm.rotation.y=Math.atan2(x,z);
    cyl("pedal caster stem",.022,.061,steel,x,.106,z,base);
    const tyre=ring("caster tyre",.046,.013,rubber,x,.061,z,base);tyre.rotation.y=Math.PI/2;
    const hub=cyl("caster hub",.036,.035,dark,x,.061,z,base);hub.rotation.z=Math.PI/2;
    const axle=cyl("caster axle cap",.017,.043,steel,x,.061,z,base);axle.rotation.z=Math.PI/2;
  }
  const pole=sub("pole-and-utility-tray");
  cyl("outer column",.049,.73,steel,0,.52,0,pole);
  cyl("upper column",.032,.42,steel,0,1.04,0,pole);
  cyl("adjustment collar",.059,.044,dark,0,.86,0,pole);
  box("utility tray with lip",.44,.035,.33,plastic,0,.83,.09,.016,pole);
  box("tray nonslip insert",.394,.007,.284,dark,0,.85,.09,.012,pole);
  for(const x of [-.204,.204])box("tray side lip",.024,.039,.30,plastic,x,.862,.09,.008,pole);
  box("pivot mounting bracket",.174,.085,.15,dark,0,1.201,.009,.014,pole);

  const casing=sub("monitor-head");
  box("sculpted monitor shell",.61,.391,.204,plastic,0,1.418,0,.043,casing);
  box("rear shoulder",.49,.321,.024,steel,0,1.417,-.109,.043,casing);
  box("front bezel",.570,.351,.030,dark,0,1.426,.110,.031,casing);
  box("inset display edge",.503,.270,.009,trim,-.018,1.453,.130,.017,casing);
  box("screen lens",.475,.245,.004,lens,-.018,1.453,.136,.009,casing);
  box("carry handle crossbar",.193,.032,.060,teal,0,1.641,-.023,.013,casing);
  for(const x of [-.083,.083])box("carry handle support",.029,.041,.055,teal,x,1.619,-.023,.008,casing);

  function frontCylinder(name,r,h,m,x,y,z){
    const c=cyl(name,r,h,m,x,y,z,casing);c.rotation.x=Math.PI/2;return c;
  }
  frontCylinder("blue power button",.011,.008,teal,-.231,1.283,.132);
  ring("power icon rim",.0075,.0014,plastic,-.231,1.283,.137,casing);
  frontCylinder("simulated power indicator",.004,.004,ledMat,-.211,1.283,.135);
  for(const x of [-.104,-.069,-.034,.001])box("membrane function key",.022,.013,.007,button,x,1.281,.133,.004,casing);
  for(const x of [-.104,-.069,-.034,.001])box("key marker",.010,.002,.001,plastic,x,1.282,.137,.001,casing);
  const wheel=frontCylinder("settings dial",.020,.012,teal,.224,1.283,.136);
  const dialMark=box("rotating settings index mark",.003,.009,.003,plastic,.224,1.291,.140,0,casing);
  for(const [x,c] of [[.145,teal],[.172,steel],[.199,gold]]){
    const edge=ring("coloured demonstration socket",.007,.003,c,x,1.304,.131,casing);
    frontCylinder("socket center",.0055,.003,socket,x,1.304,.133);
    edge.castShadow=false;
  }
  for(let i=0;i<5;i++)box("side cooling grille",.003,.006,.076,button,.304,1.45+i*.018,-.031,.001,casing);
  box("right edge connector cover",.015,.079,.067,teal,.302,1.329,-.020,.007,casing);
  const plug=cyl("illustrative cable overmould",.015,.045,socket,.319,1.331,-.018,casing);plug.rotation.z=Math.PI/2;
  cable("looped dummy accessory lead",[[.337,1.331,-.018],[.386,1.286,-.020],[.375,1.078,-.015],[.292,.959,.094],[.190,1.026,.148],[.151,1.169,.105],[.140,1.226,.028]],.008,rubber);
  box("cable hook",.076,.064,.024,teal,.132,1.181,.106,.010);
  cable("tucked dummy rear power lead",[[.143,1.337,-.112],[.170,1.223,-.163],[.127,1.068,-.118],[.053,.831,-.057],[.050,.553,-.048],[.052,.315,-.019]],.006,rubber);

  const screen=sub("synthetic-screen-contents");
  screen.position.set(-.018,1.453,.140);
  const points=[];
  for(let i=0;i<=11;i++){const x=-.222+i*.032;points.push(x,-.103,0,x,.103,0);}
  for(let i=0;i<=8;i++){const y=-.103+i*.026;points.push(-.222,y,0,.137,y,0);}
  const grid=keep(new THREE.BufferGeometry());
  grid.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
  screen.add(new THREE.LineSegments(grid,gridMat));
  const curves=traceMats.map((m,j)=>{
    const xyz=new Float32Array(162*3), geo=keep(new THREE.BufferGeometry());
    const item=new THREE.BufferAttribute(xyz,3);
    if(THREE.DynamicDrawUsage!==undefined)item.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position",item);
    const line=new THREE.LineSegments(geo,m);line.frustumCulled=false;line.position.z=.001;
    line.name="dimensionless-training-channel-"+(j+1);screen.add(line);return {item,geo};
  });
  const makeCanvas = options.canvasFactory ??
   (typeof document!=="undefined" ? ((w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c;}) : null);
  let canvas=null,ctx=null,texture=null;
  if(makeCanvas && typeof THREE.CanvasTexture==="function"){
    canvas=makeCanvas(512,288);
    ctx=canvas?.getContext?.("2d")??null;
    if(ctx){
      canvas.width=512;canvas.height=288;
      texture=keep(new THREE.CanvasTexture(canvas));if(THREE.SRGBColorSpace)texture.colorSpace=THREE.SRGBColorSpace;
      const overlay=keep(new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
      const face=mesh("SYNTHETIC training legends",new THREE.PlaneGeometry(.475,.245),overlay,0,0,.002,screen);
      face.castShadow=face.receiveShadow=false;face.renderOrder=3;
    }
  }

  const state={power:true,level:.55,time:0,scenario:"reference"};
  let lastText="",disposed=false;
  function update(next={}){
    if(disposed)return {...state};
    if(typeof next.power==="boolean")state.power=next.power;
    if(Number.isFinite(next.level))state.level=Math.max(0,Math.min(1,next.level));
    if(Number.isFinite(next.time))state.time=next.time;
    if(["reference","loss","motion"].includes(next.scenario))state.scenario=next.scenario;
    screen.visible=state.power;
    lens.color.setHex(state.power?0x06232a:0x121d21);
    ledMat.color.setHex(state.power?0x68e0a9:0x43565b);
    const angle=state.level*Math.PI*1.5-Math.PI*.75;
    wheel.rotation.y=angle;dialMark.position.set(.224+Math.sin(angle)*.013,1.283+Math.cos(angle)*.013,.143);
    dialMark.rotation.z=-angle;
    if(!state.power)return {...state};
    const time=state.time % 64, level=state.level;
    curves.forEach(({item:data,geo},j)=>{
      const array=data.array;
      let cursor=0;
      const sample=i=>{
        const factor=i/81,p=factor*(j===0?3.5:j===1?4.1:2.5)-time*(j===0?.46:j===1?.48:.35);
        const phase=((p%1)+1)%1;
        const bump=(centre,spread)=>Math.exp(-Math.pow((phase-centre)/spread,2));
        const signal=j===0?(1.6*bump(.38,.04)-.53*bump(.49,.06)+.31*bump(.67,.16)):
          j===1?(.9*bump(.31,.15)-.39*bump(.69,.22)):(.77*Math.sin(2*Math.PI*phase));
        const artifact=state.scenario==="motion"?.018*Math.exp(-Math.pow((factor-.54)/.20,2))*Math.sin(factor*82+time*3.2):0;
        array[cursor++]=-.222+factor*.354;array[cursor++]=.071-j*.072+signal*(.016+.010*level)+artifact;array[cursor++]=0;
      };
      for(let i=0;i<81;i++){
        if(state.scenario==="loss"&&i>=29&&i<53)continue;
        sample(i);sample(i+1);
      }
      // Draw only explicitly sampled segments, leaving the missing interval open.
      geo.setDrawRange(0,cursor/3);
      data.needsUpdate=true;
    });
    const percent=Math.round(level*100), display=String(percent).padStart(2,"0");
    const legend=state.scenario==="loss"?"DEMO GAP":state.scenario==="motion"?"DEMO MOTION":"DEMO";
    const textKey=display+legend;
    if(ctx&&lastText!==textKey){
      lastText=textKey;ctx.clearRect(0,0,512,288);
      ctx.fillStyle="#102b33";ctx.fillRect(412,0,100,288);ctx.fillRect(0,0,412,19);
      ctx.fillStyle="#aee5db";ctx.font="bold 12px sans-serif";ctx.fillText("TRAINING / SYNTHETIC",13,14);
      ctx.font="bold 13px sans-serif";ctx.fillText(legend,418,33);ctx.fillText("VIEW",435,91);
      ctx.fillStyle="#6de9b5";ctx.font="bold 36px sans-serif";ctx.fillText(display,427,130);
      ctx.fillStyle="#b3ced5";ctx.font="12px sans-serif";ctx.fillText("LEVEL",429,152);
      ctx.fillText("NO PATIENT",420,258);ctx.fillText("SIGNAL",429,274);
      texture.needsUpdate=true;
    }
    return {...state};
  }
  function dispose(){
    if(disposed)return;
    disposed=true;group.removeFromParent();group.clear();
    owned.forEach(x=>x.dispose?.());owned.clear();
  }
  update(options.initial ?? {});
  return {group,update,dispose};
}
export default createTrainingMonitor;
