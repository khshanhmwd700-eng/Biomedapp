// Original fictional imaging classroom. The scanner is a geometric exhibit;
// it generates no exposure, settings, measurements, patient images or clinical workflow.
export function createRadiologyBay(THREE,scene,box){
  const centerX=6.50,centerZ=20.67;
  const frame=new THREE.Group();frame.name="fictional-imaging-scanner";
  frame.position.set(centerX,0,centerZ);frame.rotation.y=-Math.PI/2;scene.add(frame);
  const material=(c,rough=.65,metal=0)=>new THREE.MeshStandardMaterial({color:c,roughness:rough,metalness:metal});
  const shell=material(0xe7ece7), dark=material(0x394e5e), metal=material(0x8fa8b4,.44,.3);
  const slate=material(0x506f86), glass=material(0x7cb8c2,.36,.13);
  const cyan=new THREE.MeshBasicMaterial({color:0x73eee5});
  const violet=new THREE.MeshBasicMaterial({color:0xb4baff});
  function mesh(name,g,mat,parent,x,y,z){
    const m=new THREE.Mesh(g,mat);m.name=name;m.position.set(x,y,z);parent.add(m);return m;
  }
  const b=(name,w,h,d,mat,parent,x,y,z)=>mesh(name,new THREE.BoxGeometry(w,h,d),mat,parent,x,y,z);
  function annulus(name,r,h,depth,z,mat){
    const shape=new THREE.Shape();shape.absarc(0,0,r,0,Math.PI*2,false);
    const hole=new THREE.Path();hole.absarc(0,0,h,0,Math.PI*2,true);shape.holes.push(hole);
    return mesh(name,new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.021,bevelSize:.023,bevelSegments:2,steps:1,curveSegments:32}),mat,frame,0,1.27,z);
  }
  annulus("molded outer gantry",1.03,.585,.47,-.235,shell);
  annulus("matte rear service trim",1.018,.579,.07,-.304,dark);
  annulus("machined inner bezel",.704,.552,.092,.225,metal);
  annulus("unlit educational bore",.579,.533,.49,-.235,slate);
  annulus("front illuminated rim",.685,.657,.023,.333,cyan);
  annulus("fine front border",.996,.968,.022,.262,slate);
  b("plinth",2.10,.215,.74,dark,frame,0,.13,0);
  b("table guide foundation",.66,.40,1.55,slate,frame,0,.25,1.06);
  b("linear guide rail",.084,.22,1.61,metal,frame,-.225,.50,1.06);
  b("linear guide rail",.084,.22,1.61,metal,frame,.225,.50,1.06);
  b("fictional status accent",.17,.052,.028,violet,frame,.84,1.49,.282);
  b("fictional status accent",.102,.052,.028,cyan,frame,.84,1.39,.282);

  const table=new THREE.Group();table.name="animated demonstration platform";frame.add(table);
  b("platform",.52,.105,1.70,shell,table,0,.775,.99);
  b("padded insert",.43,.042,1.56,glass,table,0,.845,1);
  for(const x of [-.235,.235])b("raised side rail",.047,.057,1.46,metal,table,x,.87,1.05);
  const phantom=mesh("synthetic geometric phantom",new THREE.CylinderGeometry(.136,.136,.35,18),violet,table,0,1.008,.87);
  phantom.rotation.x=Math.PI/2;
  b("phantom cradle",.32,.08,.36,dark,table,0,.89,.87);

  // Decorative floor, ceiling panels, room-side windows and a dedicated observation desk.
  box(5.93,.022,8.77,5.18,-.002,22.50,0xc2cbca);
  box(3.83,.009,2.76,6.06,.013,20.67,0xa9c8c9);
  box(.043,.009,2.78,4.16,.019,20.67,0x557f8b);
  for(const x of [3.19,4.39,5.59,6.79,7.99])box(.013,.005,8.72,x,.012,22.51,0x9eafb0);
  for(const z of [19.29,20.49,21.69,22.89,24.09,25.29,26.49])
    box(5.85,.005,.012,5.18,.013,z,0x9eafb0);
  box(.035,1.28,8.68,8.083,.75,22.50,0xadc6c5);
  box(.046,.045,8.66,8.06,1.42,22.50,0x678896);
  for(const z of [20.23,24.63]){
    box(2.12,.115,.94,5.56,2.95,z,0xa9bfc4);
    box(1.96,.034,.78,5.56,2.878,z,0xe2f7ea,false,true);
  }
  box(2.72,.07,.135,5.87,2.40,26.839,0x58757f);
  box(2.72,.075,.14,5.87,1.40,26.836,0x58757f);
  box(2.57,.92,.033,5.87,1.90,26.813,0x5a818f);
  for(const x of [4.55,5.41,6.30,7.19])box(.045,.97,.049,x,1.90,26.783,0xb4cad0);
  for(const x of [4.85,5.62,6.52])box(.09,.90,.016,x,1.91,26.78,0x779da7);
  box(2.25,.73,.63,5.85,.39,26.23,0x6a8290,true);
  box(2.34,.091,.69,5.85,.806,26.23,0xd2dfde);
  box(.64,.42,.10,5.49,1.13,26.30,0x314853);
  box(.56,.32,.016,5.49,1.136,26.242,0x072e43);
  for(const [k,color] of [0x4b829b,0xa0dbd1,0xddf0df].entries())
    box(.44-k*.115,.018,.011,5.49,1.22-k*.066,26.230,color,false,true);
  box(.37,.033,.20,5.50,.868,26.02,0x617787);
  box(.69,.79,.56,7.56,.418,24.72,0x9aaeb0,true);
  box(.75,.071,.62,7.56,.845,24.72,0xeff2eb);
  for(const y of [.28,.51,.71])box(.46,.128,.025,7.56,y,24.416,0xd6e4df);

  function plaque(label,x,y,z,yaw,w){
    const art=document.createElement("canvas");art.width=768;art.height=126;
    const ctx=art.getContext("2d");ctx.fillStyle="#224653";ctx.fillRect(0,0,768,126);
    ctx.fillStyle="#9bf3e6";ctx.fillRect(0,0,768,10);ctx.fillStyle="#fff";ctx.font="bold 44px Arial";
    ctx.textAlign="center";ctx.direction="rtl";ctx.fillText(label,384,81,700);
    const map=new THREE.CanvasTexture(art);map.colorSpace=THREE.SRGBColorSpace;
    const m=mesh("Arabic room sign",new THREE.PlaneGeometry(w,.33),new THREE.MeshBasicMaterial({map}),scene,x,y,z);
    m.rotation.y=yaw;
  }
  plaque("التصوير الطبي • نموذج تعليمي",8.063,2.53,20.67,-Math.PI/2,2.35);
  plaque("نافذة الملاحظة",5.87,2.62,26.775,Math.PI,1.49);

  let extended=false;
  function controls(host){
    const panel=document.createElement("fieldset");panel.id="radiologyDemoBox";
    const legend=document.createElement("legend");legend.textContent="محاكاة هندسية: المنصة وحلقة التصوير";
    const note=document.createElement("p");note.textContent="الأسطوانة الملوّنة مجسّم هندسي خيالي. الزر يحرّك المنصة في المشهد فقط، ولا يشغّل جهازاً أو يصدر أشعة.";
    const button=document.createElement("button");button.type="button";button.textContent="حرّك منصة المجسّم";
    const output=document.createElement("output");output.setAttribute("role","status");
    output.textContent=extended?"المنصة داخل الحلقة في النموذج.":"المنصة خارج الحلقة في النموذج.";
    button.addEventListener("click",()=>{
      extended=!extended;
      output.textContent=extended?"تحرّكت المنصة نحو الحلقة. أغلق التمرين لرؤية المجسّم.":"عادت المنصة إلى الخارج. أغلق التمرين لرؤية المجسّم.";
    });
    panel.append(legend,note,button,output);host.append(panel);
  }
  return{
    // Reserve the envelope of the table's full animation; corridor/door stays clear.
    bounds:[[6.15,6.87,19.59,21.75],[4.62,6.24,20.33,21.01]],
    controls,
    tick(dt){
      const goal=extended?-.62:0;
      table.position.z+=(goal-table.position.z)*Math.min(1,6*dt);
      return table.position.z;
    }
  };
}
