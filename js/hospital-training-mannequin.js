/**
 * Original low-poly covered training mannequin. Three.js is provided by the caller.
 * No picture, scan, imported model, human identity, or external resource is used.
 * Local origin: mattress centre at top; Y up; the head is toward +Z.
 */
export function createCoveredTrainingMannequin(THREE, options={}) {
  const length=options.length??1.75, width=options.width??.67;
  if(!Number.isFinite(length)||length<1.45||length>1.95||!Number.isFinite(width)||width<.5||width>.8)throw RangeError("Mannequin dimensions outside the display bounds");
  const group=new THREE.Group(),resources=new Set();
  group.name="covered-icu-training-mannequin";group.scale.set(width/.67,1,length/1.75);
  group.userData={simulationOnly:true,headDirection:"+Z",origin:"mattress top centre",asset:"original procedural geometry"};
  const own=v=>(resources.add(v),v);
  const matte=(color,r=.84)=>own(new THREE.MeshStandardMaterial({color,roughness:r}));
  const vinyl=matte(0xbda284,.7), earColor=matte(0xaf9278,.79), shadow=matte(0x554638,.96), softLine=matte(0x8c705b,.91);
  const undershirt=matte(0xe8eeed,.98), piping=matte(0x448786,.95), binding=matte(0x9bc9c0,.96);
  const linen=own(new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide,roughness:.98}));
  const trig=(name,g,m,p,parent=group)=>{
    const thing=new THREE.Mesh(own(g),m);thing.name=name;thing.position.set(...p);thing.castShadow=true;thing.receiveShadow=true;parent.add(thing);return thing;
  };
  const oval=(name,p,scale,m,parent=group)=>{
    const mesh=trig(name,new THREE.SphereGeometry(1,18,11),m,p,parent);mesh.scale.set(...scale);return mesh;
  };
  const pipe=(name,points,r,m,parent=group,loops=18)=>{
    const path=new THREE.CatmullRomCurve3(points.map(v=>Array.isArray(v)?new THREE.Vector3(...v):v));
    return trig(name,new THREE.TubeGeometry(path,loops,r,5,false),m,[0,0,0],parent);
  };
  const head=new THREE.Group();head.name="fictional mannequin head";group.add(head);
  const origin=[0,.203,.685], radius=[.088,.087,.123];
  const shape=new THREE.SphereGeometry(1,26,18), pos=shape.attributes.position;
  for(let i=0;i<pos.count;i++){
    const Z=pos.getZ(i),jaw=Z<-.1?1+Math.min(0,Z+.08)*.28:1;
    pos.setXYZ(i,pos.getX(i)*radius[0]*jaw,pos.getY(i)*radius[1],Z*radius[2]);
  }
  shape.computeVertexNormals();trig("solid formed-vinyl head",shape,vinyl,origin,head);
  for(const side of [-1,1]){
    const e=oval("moulded mannequin ear",[side*.086,.185,.687],[.022,.035,.025],earColor,head);
    e.rotation.y=side*.20;
    oval("shallow ear relief",[side*.101,.188,.689],[.009,.017,.012],vinyl,head);
  }
  function surface(x,z){
    const Z=(z-origin[2])/radius[2],jaw=Z<-.1?1+Math.min(0,Z+.08)*.28:1;
    return origin[1]+radius[1]*Math.sqrt(Math.max(0,1-(x/(radius[0]*jaw))**2-Z**2));
  }
  const skinLine=(x,z,n=.0014)=>[x,surface(x,z)+n,z];
  for(const side of [-1,1]){
    const eyelid=[[.022,.720],[.034,.717],[.048,.718],[.061,.723]].map(([x,z])=>skinLine(side*x,z));
    pipe("recess-style closed eyelid",eyelid,.0016,shadow,head,10);
    const brow=[[.023,.742],[.037,.744],[.048,.744],[.059,.739]].map(([x,z])=>skinLine(side*x,z,.0018));
    pipe("subtle moulded brow",brow,.0023,softLine,head,10);
  }
  oval("vinyl nose bridge",[0,.286,.693],[.013,.012,.037],vinyl,head);
  oval("vinyl nose tip",[0,.293,.671],[.018,.016,.020],vinyl,head);
  pipe("neutral mouth seam",[[-.026,.625],[-.014,.621],[0,.621],[.014,.621],[.026,.625]].map(([x,z])=>skinLine(x,z,.0014)),.0015,softLine,head,12);
  oval("neck below blanket", [0,.132,.535],[.071,.069,.112],vinyl);
  oval("fabric shoulder yoke", [0,.101,.461],[.264,.098,.131],undershirt);
  pipe("folded collar hem",[[-.158,.168,.514],[-.113,.178,.536],[-.068,.185,.508],[0,.194,.493],[.068,.185,.508],[.113,.178,.536],[.158,.168,.514]],.0052,binding,group,24);

  const analytic=(u,t)=>{
    const z=-.835+1.305*t;
    const gauss=(q,c,w)=>Math.exp(-(((q-c)/w)**2));
    const half=.259+.068*gauss(t,.73,.32)-.049*gauss(t,.0,.15);
    const cross=Math.pow(Math.max(0,Math.cos(Math.PI*u/2)),.69);
    const profile=.084 + .108*gauss(t,.87,.20)+.066*gauss(t,.54,.24)+.011*gauss(t,.10,.10);
    const legs=.027*Math.exp(-(((t-.25)/.24)**2))*(gauss(u,.43,.23)+gauss(u,-.43,.23));
    const folds=(.0048*Math.sin(21*u+7*t)+.0060*Math.sin(19*t+3.6*u)+.0034*Math.sin(34*t-4.8*u))*Math.pow(cross,.45);
    const y=Math.max(.012,.017+profile*cross+legs+folds+.012*(1-cross)*Math.cos(13*t));
    return [u*half,y,z+.014*Math.sin(8*u+2)*Math.pow(Math.max(0,Math.cos(Math.PI*t)),4)];
  };
  const blanket=new THREE.BufferGeometry(), vertices=[], colors=[], ids=[];
  const nx=28,nz=42;
  const colorA=new THREE.Color(0x80b8af),colorB=new THREE.Color(0xb5d5c7), color=new THREE.Color();
  for(let iz=0;iz<=nz;iz++){
    const t=iz/nz;
    for(let ix=0;ix<=nx;ix++){
      const u=2*ix/nx-1,[x,y,z]=analytic(u,t);
      vertices.push(x,y,z);
      const factor=Math.max(0,Math.min(1,.36+.18*Math.sin(22*u+9*t)+.105*Math.cos(17*t-7*u)+.31*(1-Math.abs(u))));
      color.copy(colorA).lerp(colorB,factor);colors.push(color.r,color.g,color.b);
      if(iz<nz&&ix<nx){const i=iz*(nx+1)+ix,j=i+nx+1;ids.push(i,j,i+1,i+1,j,j+1);}
    }
  }
  blanket.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  blanket.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  blanket.setIndex(ids);blanket.computeVertexNormals();
  trig("draped fabric over shoulders, legs and feet",blanket,linen,[0,0,0]);
  const edges=[...Array.from({length:24},(_,i)=>analytic(-1,i/23)),...Array.from({length:24},(_,i)=>analytic(-1+2*i/23,1)),
    ...Array.from({length:24},(_,i)=>analytic(1,1-i/23)),...Array.from({length:24},(_,i)=>analytic(1-2*i/23,0)),analytic(-1,0)];
  pipe("stitched full textile hem",edges,.0031,piping,group,86);
  pipe("turned fold along upper edge",Array.from({length:21},(_,i)=>{const p=analytic(-1+2*i/20,.972);p[1]+=.0028;return p;}),.0056,binding,group,26);
  pipe("secondary turned fabric line",Array.from({length:21},(_,i)=>{const p=analytic(-1+2*i/20,.925);p[1]+=.002;return p;}),.0028,piping,group,26);

  // A raised neutral training stripe on the fabric, not property or medical labeling.
  const sample=analytic(.54,.84),plate=trig("generic simulation marker",
   new THREE.BoxGeometry(.034,.003,.046),undershirt,[sample[0],sample[1]+.007,sample[2]]);
  plate.rotation.z=-.55;plate.rotation.x=.22;
  for(let i=0;i<3;i++){
    const stripe=trig("green stripe on training marker",new THREE.BoxGeometry(.025,.001,.003),piping,[0,.002,-.010+i*.010],plate);
    stripe.castShadow=false;
  }
  let disposed=false;
  function dispose(){if(disposed)return;disposed=true;group.removeFromParent();group.clear();resources.forEach(r=>r.dispose?.());resources.clear();}
  return {group,dispose};
}
export default createCoveredTrainingMannequin;
