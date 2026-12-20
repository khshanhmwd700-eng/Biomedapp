// Original fictional ICU scenery; no working medical ports, devices, or patient data.
export function furnishICURoom(THREE, scene, box) {
  const warm=0xb4cbc6, timber=0xbba585, cream=0xf0e4cc, teal=0x608d85, rail=0xb1c9c7, ink=0x263d45;
  const wallZ=18.115;
  // Decorative room finishes, offset from structural surfaces to avoid z-fighting.
  box(5.94,.024,8.77,-5.18,-.002,22.54,0xb5b9aa);
  for(const px of [-7.6,-6.4,-5.2,-4.0,-2.8])box(.014,.003,8.73,px,.011,22.54,0x9aaca5);
  for(const pz of [19.15,20.35,21.55,22.75,23.95,25.15,26.35])box(5.90,.003,.014,-5.18,.012,pz,0x9aaca5);
  box(5.94,.022,.019,-5.18,.009,18.173,teal);
  // Tiny local procedural contact shade, avoiding an extra light/shadow-map pass.
  const contact=document.createElement('canvas');contact.width=contact.height=64;
  const brush=contact.getContext('2d'),tone=brush.createRadialGradient(32,32,7,32,32,32);
  tone.addColorStop(0,'rgba(30,48,47,.29)');tone.addColorStop(.52,'rgba(30,48,47,.18)');tone.addColorStop(1,'rgba(30,48,47,0)');
  brush.fillStyle=tone;brush.fillRect(0,0,64,64);
  const shade=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(contact),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  for(const [px,pz,w,d] of [[-6.68,19.9,2.03,3.05],[-7.72,19.17,1.05,1.05]]){
    const patch=new THREE.Mesh(new THREE.PlaneGeometry(w,d),shade);
    patch.position.set(px,.016,pz);patch.rotation.x=-Math.PI/2;scene.add(patch);
  }
  box(2.35,1.83,.04,-6.65,1.20,wallZ,warm);
  box(.024,1.18,8.75,-8.09,.76,22.54,0xc6d0c1);
  box(.033,.055,8.74,-8.066,1.36,22.54,teal);
  box(2.31,.032,.058,-6.65,2.095,wallZ+.02,teal);

  // A stylized, clearly labeled training headwall with decorative outlet markings.
  box(2.18,.36,.145,-6.65,1.65,wallZ+.06,cream);
  box(2.18,.045,.15,-6.65,1.493,wallZ+.065,rail);
  for(const [px,color] of [[-7.37,teal],[-7.02,teal],[-6.64,ink],[-6.28,teal],[-5.94,ink]]){
    box(.24,.20,.018,px,1.656,wallZ+.144,0xf9f1df);
    box(.052,.058,.02,px,1.664,wallZ+.16,color);
    box(.08,.012,.022,px,1.59,wallZ+.162,rail);
  }
  const photo=document.createElement('canvas'); photo.width=512;photo.height=128;
  const ctx=photo.getContext('2d');
  ctx.fillStyle='#284d54';ctx.fillRect(0,0,512,128);
  ctx.fillStyle='#ffeccb';ctx.fillRect(0,0,512,10);
  ctx.fillStyle='#fff';ctx.font='bold 42px Arial';ctx.textAlign='center';ctx.direction='rtl';
  ctx.fillText('جناح العناية • نموذج تدريبي',256,78,475);
  const map=new THREE.CanvasTexture(photo);map.colorSpace=THREE.SRGBColorSpace;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.43,.36),new THREE.MeshBasicMaterial({map}));
  sign.position.set(-6.65,2.38,wallZ+.04);scene.add(sign);

  // Recessed look with a neutral housing, warm diffuser and side coves.
  for(const pz of [20.0,24.82]){
    box(2.80,.13,1.12,-5.59,2.94,pz,0x91a8a3);
    box(2.59,.045,.92,-5.59,2.855,pz,0xffeac0,false,true);
    for(const px of [-6.40,-5.59,-4.78])box(.022,.019,.90,px,2.827,pz,0xf4deba);
  }
  box(.19,.09,8.40,-7.96,2.87,22.53,cream);
  box(.085,.035,8.35,-7.956,2.802,22.53,0xffe5b4,false,true);

  // Decorative bedside cabinet and folded supplies; its box alone supplies collision.
  box(.62,.76,.61,-7.72,.40,19.17,timber,true);
  box(.69,.07,.68,-7.72,.813,19.17,cream);
  for(const y of [.28,.49,.69]){
    box(.52,.16,.04,-7.72,y,19.49,0xc2b493);
    box(.17,.025,.045,-7.72,y+.033,19.523,ink);
  }
  box(.31,.055,.24,-7.76,.876,19.15,teal);
  box(.25,.046,.20,-7.71,.925,19.163,0xf3e6ca);

  const make=(name,g,color,x,y,z)=>{
    const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,roughness:.76}));
    m.name=name;m.position.set(x,y,z);scene.add(m);return m;
  };
  // Static unconnected stand. No bag, fluids, dosing or interactive device behavior.
  make('empty equipment stand',new THREE.CylinderGeometry(.028,.032,1.73,9),rail,-7.67,.94,21.38);
  make('stand hanger',new THREE.CylinderGeometry(.019,.019,.42,8),rail,-7.67,1.815,21.38).rotation.z=Math.PI/2;
  for(const [x,z,turn] of [[-7.67,21.38,0],[-7.67,21.38,Math.PI/2]])
    make('stand base',new THREE.BoxGeometry(.45,.046,.062),darkMetal(),x,.066,z).rotation.y=turn;
  function darkMetal(){return 0x455c65;}

  // Track and parked fabric along the outer wall, kept clear of the doorway and walking lane.
  box(.063,.049,4.14,-7.92,2.718,21.15,rail);
  box(2.13,.049,.063,-6.84,2.718,23.195,rail);
  const fabric=new THREE.PlaneGeometry(1.45,1.98,30,14);
  fabric.rotateY(Math.PI/2);
  const p=fabric.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getZ(i);
    p.setX(i,.071*Math.sin(42*u)+.018*Math.sin(83*u));
    p.setY(i,p.getY(i)-.045*Math.cos(16*u)*(1-(p.getY(i)+.99)/1.98));
  }
  fabric.computeVertexNormals();
  const curtain=make('parked privacy curtain',fabric,0x669e94,-7.925,1.69,19.97);
  curtain.material.side=THREE.DoubleSide;
  for(const at of [19.33,19.71,20.15,20.61])box(.03,.075,.031,-7.925,2.682,at,rail);
}
