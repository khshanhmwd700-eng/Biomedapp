// Original procedural linkage demonstrator: geometric measurement only, not a clinical device.
export function createWorkshop(THREE, scene, box, x, z) {
  const navy=0x234454, brass=0xf1bb63, teal=0x35a995;
  box(1.58,.76,.65,x,.42,z,navy,true);
  box(1.66,.12,.72,x,.84,z,0x82a6af);
  for(const offset of [-.47,.02,.51]){
    box(.38,.22,.04,x+offset,.52,z+.34,0x3c6174);
    box(.14,.028,.035,x+offset,.55,z+.372,brass);
  }
  box(1.04,.78,.108,x,1.32,z-.22,navy);
  box(.88,.62,.025,x,1.33,z-.157,0xdceeea);
  const hinge=new THREE.Group();
  hinge.position.set(x,1.12,z-.102);scene.add(hinge);
  const make=(g,c)=>(new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:c,roughness:.55})));
  const pin=make(new THREE.CylinderGeometry(.062,.062,.12,16),brass);
  pin.rotation.x=Math.PI/2;pin.position.copy(hinge.position);scene.add(pin);
  const arm=make(new THREE.BoxGeometry(.052,.47,.042),teal);
  arm.position.y=.235;hinge.add(arm);
  const tip=make(new THREE.SphereGeometry(.042,12,8),navy);
  tip.position.y=.47;hinge.add(tip);
  for(let angle=-45;angle<=45;angle+=15){
    const r=angle*Math.PI/180;
    const tick=make(new THREE.BoxGeometry(.016,.06,.015),angle===0?brass:navy);
    tick.position.set(x+Math.sin(r)*.48,1.12+Math.cos(r)*.48,z-.133);
    tick.rotation.z=-r;scene.add(tick);
  }

  let angle=0;
  return { controls(container) {
    const panel=document.createElement('fieldset');panel.id='workshopControls';
    const title=document.createElement('legend');title.textContent='منضدة تدريب هندسية: قارن زاويتين';
    const note=document.createElement('p');note.textContent='حرّك الذراع الهندسية. قارن قراءتين باستعمال علامة الصفر الثابتة؛ هذا نموذج هندسي وليس جهازاً طبياً.';
    // The modal can fill a phone screen; mirror the actual scene joint locally.
    const ns='http://www.w3.org/2000/svg';
    function svg(tag,attrs) {
      const node=document.createElementNS(ns,tag);
      for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
      return node;
    }
    const sketch=svg('svg',{viewBox:'0 0 100 60',width:100,height:60,role:'img','aria-label':'رسم مباشر لزاوية الذراع'});
    const pivot={x1:50,y1:51,x2:50,y2:7};
    sketch.append(svg('line',{...pivot,stroke:'currentColor','stroke-dasharray':'4 3'}));
    const armSketch=svg('line',{...pivot,stroke:'#27a593','stroke-width':5,'stroke-linecap':'round'});
    sketch.append(armSketch,svg('circle',{cx:50,cy:51,r:4,fill:'#dc9e34'}));
    const returnNote=document.createElement('small');returnNote.textContent='أغلق النافذة وانظر إلى المنضدة لترى الزاوية نفسها في المشهد.';
    const label=document.createElement('label');label.htmlFor='workshopAngle';label.textContent='زاوية الذراع (درجة)';
    const slider=document.createElement('input'); slider.type='range'; slider.id='workshopAngle';
    slider.min='-45';slider.max='45';slider.step='5';slider.value=String(angle);
    const readout=document.createElement('output');readout.htmlFor='workshopAngle';
    const record=document.createElement('button');record.type='button';record.textContent='ثبّت القراءة للمقارنة';
    const comparison=document.createElement('p');comparison.setAttribute('role','status');
    let reference=null;
    function update(){
      angle=Number(slider.value);
      hinge.rotation.z=-angle*Math.PI/180;
      readout.value=angle+'°';
      armSketch.setAttribute('transform','rotate('+angle+' 50 51)');
      readout.dataset.armRotation=String(hinge.rotation.z);
      comparison.textContent=reference===null?'لم تُثبّت قراءة بعد.':'القراءة المثبّتة: '+reference+'°؛ الفرق: '+Math.abs(angle-reference)+'°.';
    }
    slider.addEventListener('input',update);
    record.addEventListener('click',()=>{reference=angle;update();});
    panel.append(title,note,sketch,label,slider,readout,record,comparison,returnNote);
    container.append(panel);update();
  }};
}
