// Original low-poly bed furniture. Static scene prop, not a model of any real device.
export function createWardBed(THREE, scene, x, z) {
  const bed=new THREE.Group();
  bed.name='icu-ward-bed'; bed.position.set(x,0,z); scene.add(bed);
  const material=(color,roughness=.75,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const metal=material(0xaabfc9,.46,.35),dark=material(0x344e61),rubber=material(0x293340);
  const shell=material(0xdbe8e8),accent=material(0x41858d),linen=material(0xf7faf5,1),cover=material(0x58afa6,1);
  function solid(name,geometry,mat,px,py,pz){
    const mesh=new THREE.Mesh(geometry,mat); mesh.name=name; mesh.position.set(px,py,pz);bed.add(mesh);return mesh;
  }
  function block(name,w,h,d,mat,px,py,pz){
    return solid(name,new THREE.BoxGeometry(w,h,d),mat,px,py,pz);
  }
  function contour(w,d,r){
    const a=-w/2,b=w/2,c=-d/2,e=d/2;
    const s=new THREE.Shape();
    s.moveTo(a+r,c);s.lineTo(b-r,c);s.quadraticCurveTo(b,c,b,c+r);s.lineTo(b,e-r);
    s.quadraticCurveTo(b,e,b-r,e);s.lineTo(a+r,e);s.quadraticCurveTo(a,e,a,e-r);
    s.lineTo(a,c+r);s.quadraticCurveTo(a,c,a+r,c);return s;
  }
  function padded(name,w,d,h,r,mat,py,pz){
    const g=new THREE.ExtrudeGeometry(contour(w,d,r),{depth:h-.036,steps:1,curveSegments:4,bevelEnabled:true,bevelSize:.016,bevelThickness:.018,bevelSegments:2});
    const mesh=solid(name,g,mat,0,py,pz);mesh.rotation.x=-Math.PI/2;return mesh;
  }
  padded('mattress',.95,1.91,.16,.11,linen,.704,0);
  padded('pillow',.66,.39,.12,.10,linen,.861,-.69);
  block('support platform',.99,.085,1.94,dark,0,.626,0);
  block('underframe cross-member',.88,.08,.79,metal,0,.32,0);
  for(const side of [-1,1])block('longitudinal chassis rail',.11,.09,1.58,metal,.40*side,.343,0);
  block('protected lift housing',.46,.36,.60,dark,0,.46,0);

  function batch(name,geometry,mat,transforms){
    const mesh=new THREE.InstancedMesh(geometry,mat,transforms.length);
    mesh.name=name;
    const object=new THREE.Object3D();
    transforms.forEach(([px,py,pz,rx=0,ry=0,rz=0],i)=>{
      object.position.set(px,py,pz);object.rotation.set(rx,ry,rz);object.updateMatrix();
      mesh.setMatrixAt(i,object.matrix);
    });
    mesh.instanceMatrix.needsUpdate=true; mesh.computeBoundingSphere();bed.add(mesh);
  }
  const corners=[-.4,.4].flatMap(px=>[-.73,.73].map(pz=>[px,pz]));
  batch('caster brackets',new THREE.BoxGeometry(.095,.23,.11),metal,corners.map(([px,pz])=>[px,.212,pz]));
  batch('four rubber casters',new THREE.CylinderGeometry(.096,.096,.07,12),rubber,corners.map(([px,pz])=>[px,.101,pz,0,0,Math.PI/2]));
  batch('caster hubs',new THREE.CylinderGeometry(.043,.043,.076,10),metal,corners.map(([px,pz])=>[px,.101,pz,0,0,Math.PI/2]));
  const railX=[-.52,.52];
  batch('rounded rail horizontal tubes',new THREE.CylinderGeometry(.024,.024,.94,10),metal,
    railX.flatMap(px=>[.92,1.095].map(py=>[px,py,-.2,Math.PI/2])));
  batch('rail uprights',new THREE.CylinderGeometry(.024,.024,.28,10),metal,
    railX.flatMap(px=>[-.65,-.36,-.06,.25].map(pz=>[px,1.004,pz])));
  batch('rail bases',new THREE.BoxGeometry(.07,.21,.11),dark,railX.flatMap(px=>[-.61,.19].map(pz=>[px,.788,pz])));

  for(const pz of [-1.035,1.035]){
    const board=solid(pz<0?'headboard':'footboard',new THREE.ExtrudeGeometry(contour(.92,pz<0?.44:.34,.095),{depth:.072,curveSegments:5,bevelEnabled:true,bevelThickness:.02,bevelSize:.02,bevelSegments:2}),shell,0,.906,pz-.036);
    const panel=solid('board teal inlay',new THREE.ExtrudeGeometry(contour(.60,.11,.045),{depth:.012,curveSegments:4,bevelEnabled:false}),accent,0,.938,pz+(pz<0?.038:-.049));
    board.receiveShadow=false; panel.receiveShadow=false;
  }

  const folds=new THREE.PlaneGeometry(1.09,1.22,18,20);
  folds.rotateX(-Math.PI/2);
  const vertices=folds.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const px=vertices.getX(i),pz=vertices.getZ(i);
    const wave=.019*Math.sin(24*px+2.2*pz)+.012*Math.cos(34*pz-4*px);
    const hem=Math.pow(Math.max(0,Math.abs(px)-.476)/.069,1.65), lower=Math.pow(Math.max(0,pz)/.61,10);
    vertices.setY(i,wave-.14*hem-.012*lower);
  }
  folds.computeVertexNormals();cover.side=THREE.DoubleSide;
  const quilt=solid('draped quilt with folds',folds,cover,0,.882,.315);
  // Single conservative footprint includes boards and guards without adding invisible pieces in the aisle.
  const bounds=[x-.57,x+.57,z-1.12,z+1.12];
  return {bounds, quilt};
}
