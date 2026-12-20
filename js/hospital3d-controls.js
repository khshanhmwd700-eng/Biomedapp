export function attachHospitalControls({canvas,points,onQuality}){
 const byId=id=>document.getElementById(id);
 const frame=byId("hospitalFrame"),joy=byId("joystick"),thumb=joy.querySelector(".joystickThumb");
 const quality=byId("viewQuality"),expand=byId("expandView"),map=byId("miniMapDraw");
 let held=null,strafe=0,forward=0,expanded=false;
 for(const area of [canvas,byId("touchMove"),...frame.querySelectorAll(".actions button,.viewTools button,.viewTools select")]){
  for(const event of ["contextmenu","selectstart"])area.addEventListener(event,e=>e.preventDefault());
 }
 const project=(x,z)=>[69+x*7.1,10+z*4.5];
 const el=(tag,attr={},text="")=>{
  const e=document.createElementNS("http://www.w3.org/2000/svg",tag);
  for(const [key,value] of Object.entries(attr))e.setAttribute(key,String(value));
  if(text)e.textContent=text;
  map.append(e);return e;
 };
 el("rect",{x:2,y:-29,width:139,height:209,rx:6,fill:"#1b4051"});
 const [hallX,hallY]=project(-2.15,0);
 el("rect",{x:hallX,y:hallY,width:4.30*7.1,height:36*4.5,fill:"#9bd0ca",rx:2});
 const [wingX,wingY]=project(2.15,-7), [branchX,branchY]=project(-2.15,-7);
 el("rect",{id:"miniEngineeringCorridor",x:branchX,y:branchY,width:4.30*7.1,height:7*4.5,fill:"#9bd0ca",rx:2});
 el("rect",{id:"miniEngineeringWing",x:wingX,y:wingY,width:7*7.1,height:5*4.5,fill:"#f2bf79",rx:2});
 el("text",{x:wingX+24,y:wingY+15,fill:"#092431","text-anchor":"middle","font-size":10,"font-weight":700},"الورشة");
 points.forEach((point,i)=>{
  const left=point.side<0?-8.2:2.15;
  const [x,y]=project(left,point.low);
  const w=6.05*7.1,h=(point.high-point.low)*4.5;
  el("rect",{x:x+1,y:y+1,width:w-2,height:h-2,rx:2,fill:"#"+point.u[2].toString(16).padStart(6,"0"),stroke:"#102d3e","stroke-width":1});
  const label=el("text",{x:x+w/2,y:y+h/2+4,fill:"#092431","text-anchor":"middle","font-weight":700,"font-size":12},String(i+1));
  const title=document.createElementNS("http://www.w3.org/2000/svg","title");
  title.textContent=point.u[0];label.append(title);
 });
 const marker=el("g",{id:"miniPlayer"});
 const pointer=document.createElementNS("http://www.w3.org/2000/svg","path");
 pointer.setAttribute("d","M0 -8 6 5 0 3 -6 5Z");pointer.setAttribute("fill","#fff");
 pointer.setAttribute("stroke","#10243a");pointer.setAttribute("stroke-width","1.65");marker.append(pointer);
 function updateMiniMap(x,z,yaw){
  const [left,top]=project(x,z);
  marker.setAttribute("transform","translate("+left.toFixed(2)+" "+top.toFixed(2)+") rotate("+(-yaw*180/Math.PI).toFixed(1)+")");
  marker.dataset.x=x.toFixed(3);marker.dataset.z=z.toFixed(3);
 }
 function measure(e){
  const b=joy.getBoundingClientRect(),radius=Math.max(14,Math.min(b.width,b.height)*.30);
  let x=(e.clientX-b.left-b.width/2)/radius,y=(e.clientY-b.top-b.height/2)/radius;
  const length=Math.hypot(x,y);
  if(length>1){x/=length;y/=length}
  thumb.style.transform="translate("+Math.round(x*radius)+"px,"+Math.round(y*radius)+"px)";
  const power=length<.12?0:1;
  strafe=x*power;forward=-y*power;
 }
 function release(){
  const id=held;held=null;strafe=0;forward=0;thumb.style.transform="";
  if(id!==null&&joy.hasPointerCapture?.(id))joy.releasePointerCapture(id);
 }
 joy.addEventListener("pointerdown",e=>{
  if(held!==null||e.button>0)return;
  e.preventDefault();held=e.pointerId;joy.setPointerCapture?.(held);measure(e);
 });
 joy.addEventListener("pointermove",e=>{if(held===e.pointerId){e.preventDefault();measure(e)}});
 for(const event of ["pointerup","pointercancel","lostpointercapture"])joy.addEventListener(event,e=>{if(held===e.pointerId)release()});
 function setFallback(on){
  expanded=on;frame.classList.toggle("is-expanded",on);document.body.classList.toggle("has-expanded-hospital",on);
 }
 function syncExpand(){
  const active=expanded||document.fullscreenElement===frame;
  expand.setAttribute("aria-pressed",String(active));expand.textContent=active?"خروج من ملء الشاشة":"ملء الشاشة";
 }
 expand.addEventListener("click",async()=>{
  if(expanded){setFallback(false);syncExpand();return}
  if(document.fullscreenElement===frame){try{await document.exitFullscreen()}catch{}syncExpand();return}
  try{
   if(frame.requestFullscreen)await frame.requestFullscreen();
   if(document.fullscreenElement!==frame)setFallback(true);
  }catch{setFallback(true)}
  syncExpand();
 });
 document.addEventListener("fullscreenchange",syncExpand);
 window.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&expanded&&!document.querySelector('dialog[open]')){setFallback(false);syncExpand()}
 });
 function applyQuality(){
  const mode=["lite","balanced","high"].includes(quality.value)?quality.value:"balanced";
  frame.dataset.quality=mode;onQuality(mode);
 }
 quality.addEventListener("change",applyQuality);
 return {axes:()=>({strafe,forward}),release,updateMiniMap,start(){
  quality.disabled=false;expand.disabled=false;syncExpand();applyQuality();
 }};
}
