import { createHospitalLayout } from "./hospital-layout-core.js";
import { mountHospitalLayoutEditor } from "./hospital3d-layout-ui.js";

const pad={minX:3.8,maxX:8.28,minZ:-5.90,maxZ:-3.21};
const equipment={
  monitor:{width:.66,depth:.58,height:1.34,label:"شاشة تدريب على عربة"},
  bed:{width:.80,depth:1.64,height:.90,label:"سرير تدريب"},
  cabinet:{width:.64,depth:.53,height:.91,label:"خزانة معدات تدريب"}
};
const savedKey="biomed.hospital-workshop-layout.v1";
const radius=.22;
const overlaps=(f,[a,b,c,d],margin=0)=>f.minX<b+margin&&f.maxX>a-margin&&f.minZ<d+margin&&f.maxZ>c-margin;
function footprint(item){
 const {width,depth}=equipment[item.prototype],turn=item.rotation%180!==0;
 const dx=(turn?depth:width)/2,dz=(turn?width:depth)/2;
 return {minX:item.x-dx,maxX:item.x+dx,minZ:item.z-dz,maxZ:item.z+dz};
}
export function attachWorkshopLayout({THREE,scene,viewport,solids}){
 const core=createHospitalLayout({prototypes:equipment,bounds:pad,grid:.25,
   canPlace:f=>solids.every(w=>!overlaps(f,w,.22))});
 let layout=core.empty(),pose={x:0,z:0,yaw:0,pitch:0}, selected=null;
 try{
   const raw=localStorage.getItem(savedKey);
   if(raw){const read=core.parse(raw);if(read.ok)layout=read.layout;}
 }catch{}
 const style=document.createElement("link");style.rel="stylesheet";style.href="./css/hospital3d-layout-ui.css";document.head.append(style);
 const host=document.createElement("div");host.id="workshopLayoutHost";
 document.querySelector("#hospitalFrame .controls").after(host);
 const props=new THREE.Group();scene.add(props);
 const material=(color,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness:.67,metalness});
 const mats={mint:material(0x478e86),dark:material(0x233a49),steel:material(0xa3bcc0,.25),light:material(0xeff0df)};
 const geo=new Map();
 const getGeo=(w,h,d)=>{
  const key=[w,h,d].join(",");
  if(!geo.has(key))geo.set(key,new THREE.BoxGeometry(w,h,d));
  return geo.get(key);
 };
 const draw=(g,w,h,d,x,y,z,mat)=>{
  const mesh=new THREE.Mesh(getGeo(w,h,d),mats[mat]);mesh.position.set(x,y,z);g.add(mesh);return mesh;
 };
 function makeProp(type){
  const g=new THREE.Group();
  switch(type){
   case "monitor":
    draw(g,.61,.08,.54,0,.13,0,"dark");
    draw(g,.105,.88,.105,0,.58,0,"steel");
    draw(g,.54,.33,.14,0,1.12,0,"mint");
    draw(g,.45,.24,.016,0,1.13,.073,"dark");
    draw(g,.24,.021,.008,0,1.13,.086,"light");
    break;
   case "bed":
    draw(g,.69,.48,1.47,0,.31,0,"steel");
    draw(g,.74,.14,1.52,0,.63,0,"light");
    draw(g,.47,.08,.31,0,.742,-.52,"light");
    draw(g,.73,.32,.08,0,.69,-.76,"mint");
    draw(g,.73,.26,.08,0,.63,.77,"mint");
    draw(g,.70,.05,1.05,0,.725,.18,"mint");
    break;
   case "cabinet":
    draw(g,.57,.79,.45,0,.43,0,"mint");
    draw(g,.62,.066,.51,0,.854,0,"light");
    for(const y of [.29,.52,.73]){
     draw(g,.51,.17,.028,0,y,.232,"steel");
     draw(g,.16,.026,.028,0,y+.032,.256,"dark");
    }
    break;
  }
  const f=equipment[type];
  for(const x of [-1,1])for(const z of [-1,1])
   draw(g,.088,.092,.086,x*(f.width/2-.062),.059,z*(f.depth/2-.062),"dark");
  return g;
 }
 const outlineMat=new THREE.MeshBasicMaterial({color:0x54dac1,transparent:true,opacity:.38,depthWrite:false});
 const ghostMat=outlineMat.clone();ghostMat.opacity=.42;
 const layer=new THREE.Mesh(new THREE.PlaneGeometry(pad.maxX-pad.minX,pad.maxZ-pad.minZ),outlineMat.clone());
 layer.material.opacity=.12;layer.position.set((pad.minX+pad.maxX)/2,.019,(pad.minZ+pad.maxZ)/2);
 layer.rotation.x=-Math.PI/2;scene.add(layer);
 const highlight=new THREE.Mesh(new THREE.RingGeometry(.41,.45,32),outlineMat);
 highlight.rotation.x=-Math.PI/2;highlight.position.y=.023;highlight.visible=false;scene.add(highlight);
 let ghost=null,ghostType=null;
 function showGhost(type){
  if(ghostType===type&&ghost)return;
  if(ghost)scene.remove(ghost);
  ghostType=type;ghost=makeProp(type);
  ghost.traverse(e=>{if(e.isMesh)e.material=ghostMat;});scene.add(ghost);
 }
 function sync(){
  props.clear();
  for(const item of layout.items){
   const mesh=makeProp(item.prototype);
   mesh.position.set(item.x,0,item.z);mesh.rotation.y=-item.rotation*Math.PI/180;props.add(mesh);
  }
  viewport.dataset.layoutCount=String(layout.items.length);
 }
 function persist(){
  const out=core.serialize(layout);
  if(!out.ok)return false;
  try{localStorage.setItem(savedKey,out.json);return localStorage.getItem(savedKey)===out.json;}catch{return false;}
 }
 function finish(next){
  if(!next.ok)return {ok:false,message:"هذا الموضع غير متاح. جرّب نقطة داخل المساحة المظللة وبعيداً عن الأجسام."};
  layout=next.layout;sync();const saved=persist();
  return {ok:true,id:next.item?.id,message:saved?undefined:"تغيّر المشهد في الجلسة فقط. لم يتم الحفظ في المتصفح."};
 }
 function aim(){
  const down=Math.sin(pose.pitch);
  const distance=down<-.4?Math.min(2.65,1.6/-down):1.45;
  const horizontal=Math.max(1,distance*Math.cos(pose.pitch));
  return {x:pose.x-Math.sin(pose.yaw)*horizontal,z:pose.z-Math.cos(pose.yaw)*horizontal};
 }
 function preview(type,id,rotateDelta=0,stay=false){
  const item=id?layout.items.find(v=>v.id===id):null;
  if(id&&!item)return {ok:false,error:"not-found"};
  const target=stay?{x:item.x,z:item.z}:aim();
  const candidate={...target,prototype:type||item.prototype,rotation:(item?.rotation||0)+rotateDelta};
  if(item)candidate.id=item.id;
  const draft=core.upsert(layout,candidate);
  if(!draft.ok)return draft;
  const f=footprint(draft.item);
  return overlaps(f,[pose.x-radius,pose.x+radius,pose.z-radius,pose.z+radius],.07)?{ok:false,error:"too-close"}:draft;
 }
 const editor=mountHospitalLayoutEditor(host,{
  getItems:()=>layout.items.map(item=>({id:item.id,type:item.prototype,label:equipment[item.prototype].label,rotation:item.rotation})),
  place:type=>finish(preview(type)),
  rotate:(id,angle)=>finish(preview(null,id,Number(angle)===-90?-90:90,true)),
  move:id=>finish(preview(null,id)),
  remove:id=>finish(core.remove(layout,id)),
  reset:()=>{layout=core.empty();selected=null;sync();const saved=persist();return{ok:true,message:saved?undefined:"تمت إعادة الترتيب في الجلسة فقط. لم يتم الحفظ في المتصفح."}}
 });
 sync();
 return {
  blocks(x,z){return layout.items.some(item=>overlaps(footprint(item),[x-radius,x+radius,z-radius,z+radius]));},
  update(next){
   pose=next;
   if(!editor)return;
   const activeType=host.querySelector('[data-layout-type]')?.value||host.querySelector('select')?.value;
   const activeID=host.querySelector('[data-layout-item]')?.value||host.querySelectorAll('select')[1]?.value;
   if(activeID!==selected)selected=activeID;
   const selectedItem=layout.items.find(v=>v.id===selected);
   highlight.visible=Boolean(selectedItem);
   if(selectedItem)highlight.position.set(selectedItem.x,.023,selectedItem.z);
   const type=equipment[activeType]?activeType:(selectedItem?.prototype||"monitor");
   showGhost(type);
   const {x,z}=aim(),draft=preview(type);
   ghost.visible=pose.z<-.25&&x>2.55&&x<9&&z>-6.8&&z<-2.25;
   if(ghost.visible){
    ghost.position.set(draft.ok?draft.item.x:Math.round(x*4)/4,.015,draft.ok?draft.item.z:Math.round(z*4)/4);
    ghostMat.color.setHex(draft.ok?0x54dac1:0xe19070);
   }
   viewport.dataset.layoutPreview=!ghost.visible?"hidden":draft.ok?"valid":"blocked";
  }
 };
}
