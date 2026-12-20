import {createTrainingMonitor} from './hospital-training-device.js';

export const signalLesson=[
 "ورشة الهندسة الطبية","مقارنة الإشارة وحركة المجسّم",0x75c8bb,
 "قارن المثالين الاصطناعيين. في أحدهما توجد فجوة بلا نقاط، وفي الآخر يبقى الخط ظاهراً لكنه يهتز. أيهما مثال الحركة؟",
 "الخط موجود ومتذبذب: هذا مثال أثر الحركة المضاف.",
 "الفجوة بلا نقاط هي مثال الحركة.",
 "الفقد الاصطناعي يرسم فجوة بلا نقاط؛ مثال الحركة يضيف اضطراباً إلى الخط الموجود. لا تُستخدم هذه الأنماط لتحديد حالة حقيقية."
];

const labels={reference:"المثال المرجعي",loss:"فقد اصطناعي",motion:"أثر الحركة"};
export function createWorkshopSignalStation(THREE,scene,x=7.30,z=-2.56){
 const state={power:true,scenario:"reference",level:.55,time:0};
 const display=createTrainingMonitor(THREE,{initial:state});
 display.group.position.set(x,0,z);display.group.rotation.y=Math.PI;scene.add(display.group);
 let last=-Infinity;
 function paint(now){
  display.update({...state,time:now/1000});
  last=now;
 }
 function tick(now,near){
  if(near&&state.power&&now-last>=83)paint(now);
  return state.power?state.scenario:"off";
 }
 function controls(container){
  const panel=document.createElement("section");
  panel.className="monitor-panel";panel.id="workshopSignalPanel";panel.setAttribute("aria-label","مقارنة الإشارة الخيالية");
  const heading=document.createElement("h3");heading.textContent="مقارنة الإشارة الخيالية";
  const notice=document.createElement("p");notice.textContent="رسوم بلا وحدات ولا بيانات مرضى. هذه الأزرار تغيّر المثال التدريبي فقط، ولا تشغّل جهازاً طبياً أو تصف صيانته.";
  const drawing=document.createElementNS("http://www.w3.org/2000/svg","svg");
  drawing.setAttribute("viewBox","0 0 200 44");drawing.setAttribute("width","200");drawing.setAttribute("height","44");
  drawing.setAttribute("role","img");
  const trace=document.createElementNS("http://www.w3.org/2000/svg","path");
  trace.setAttribute("stroke","currentColor");trace.setAttribute("stroke-width","2");trace.setAttribute("fill","none");
  drawing.append(trace);
  const output=document.createElement("output");output.setAttribute("role","status");
  function button(text,action){
   const el=document.createElement("button");el.type="button";el.textContent=text;
   el.addEventListener("click",()=>{action();paint(performance.now());render();});
   panel.append(el);return el;
  }
  panel.append(heading,notice,drawing);
  const power=button("طاقة شاشة المحاكاة",()=>{state.power=!state.power;});
  const choices=new Map();
  for(const [mode,label] of Object.entries(labels))choices.set(mode,button(label,()=>{state.scenario=mode;}));
  button("إعادة مثال الإشارة",()=>{state.power=true;state.scenario="reference";});
  panel.append(output);container.append(panel);
  function render(){
   panel.dataset.scenario=state.power?state.scenario:"off";
   power.setAttribute("aria-pressed",String(state.power));
   for(const [mode,el] of choices){el.disabled=!state.power;el.setAttribute("aria-pressed",String(state.scenario===mode&&state.power));}
   const witness=state.power?labels[state.scenario]:"شاشة المحاكاة متوقفة";
   drawing.setAttribute("aria-label",witness);
   output.textContent=witness;
   trace.setAttribute("d",!state.power?"":state.scenario==="loss"
    ?"M2 24L24 24 29 14 35 29 41 24 70 24 M129 24L151 24 156 14 162 29 168 24 198 24"
    :state.scenario==="motion"?"M2 24L20 24 28 14 35 29 42 24 64 24 72 7 80 35 92 2 101 37 112 8 124 34 137 17 149 24 155 19 166 25 198 24"
    :"M2 24L24 24 29 14 35 29 41 24 85 24 91 14 97 29 103 24 147 24 153 14 159 29 165 24 198 24");
  }
  render();
 }
 return {x,z,bounds:[x-.39,x+.39,z-.33,z+.33],tick,controls};
}
