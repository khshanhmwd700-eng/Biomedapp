const names=Object.freeze({monitor:'شاشة مراقبة تعليمية',bed:'سرير تعليمي',cabinet:'خزانة'});
const success=Object.freeze({place:'وُضع العنصر عند علامة التصويب.',rotate:'دُوّر العنصر المحدد.',move:'نُقل العنصر إلى علامة التصويب.',remove:'أُزيل العنصر المحدد.',reset:'استُعيد ترتيب الجولة الأصلي.'});
export function mountHospitalLayoutEditor(host,actions){
 if(!host||new URLSearchParams(location.search).get('layout')!=='1'||host.querySelector('.hospitalLayoutEditor'))return null;
 const doc=host.ownerDocument;
 const create=(tag,text)=>{const e=doc.createElement(tag);if(text)e.textContent=text;return e};
 const panel=create('details');panel.className='hospitalLayoutEditor';
 const heading=create('summary','ترتيب أثاث المشهد (تجريبي)');
 const help=create('p','ادخل ورشة الهندسة الطبية واقترب من منطقة الأرضية المظللة، ثم وجّه علامة التصويب إليها (اللون الأخضر يعني أن المكان متاح) ثم اختر «ضع عند التصويب». التعديل محلي في هذا المتصفح للعناصر المضافة فقط، ولا يغيّر المستشفى للآخرين.');
 const status=create('p','لا يوجد عنصر محدد.');status.className='layoutMessage';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const controls=create('div');controls.className='layoutControls';
 const label=(caption,input)=>{const l=create('label',caption);l.append(input);controls.append(l);return l};
 const kind=create('select');for(const [key,value] of Object.entries(names)){const o=create('option',value);o.value=key;kind.append(o);}label('العنصر المراد إضافته',kind);
 const selected=create('select');label('العنصر المضاف المحدد',selected);
 const buttons=create('div');buttons.className='layoutActions';controls.style.setProperty('min-width','0');controls.append(buttons);
 let busy=false, items=[], buttonMap={};
 const updateControls=()=>{const has=items.some(x=>String(x.id)===selected.value);kind.disabled=busy;selected.disabled=busy||!items.length;for(const [key,b] of Object.entries(buttonMap))b.disabled=busy||(['rotate','move','remove'].includes(key)&&!has)||(key==='reset'&&!items.length);};
 const feedback=(value,ok=true)=>{status.textContent=value;status.dataset.error=String(!ok);};
 function refresh(preferred=selected.value){
  try{const list=actions.getItems();items=Array.isArray(list)?list.filter(x=>x&&(typeof x.id==='string'||Number.isFinite(x.id))&&String(x.id)&&Object.hasOwn(names,x.type)):[];}catch{items=[];feedback('تعذّر عرض ترتيب المشهد المحلي.',false);}
  const empty=create('option','اختر عنصراً مضافاً');empty.value='';selected.replaceChildren(empty);
  items.forEach((item,i)=>{const o=create('option',typeof item.label==='string'&&item.label.trim()?item.label:names[item.type]+' • '+(i+1));o.value=String(item.id);selected.append(o);});
  selected.value=items.some(x=>String(x.id)===String(preferred))?String(preferred):'';updateControls();
 }
 async function invoke(command){
  if(busy||typeof actions[command]!=='function')return;
  const active=items.find(x=>String(x.id)===selected.value);
  if(['rotate','move','remove'].includes(command)&&!active)return;
  if(command==='reset'&&!window.confirm('إعادة الترتيب تحذف العناصر التي أضفتها في هذا المتصفح. هل تريد المتابعة؟'))return;
  busy=true;updateControls();
  try{
   const argument=command==='place'?kind.value:active?.id;
   const result=await (command==='reset'?actions.reset():actions[command](argument));
   const ok=result===true||result?.ok===true;
   refresh(ok&&command==='place'?result?.id??'':ok&&['remove','reset'].includes(command)?'':selected.value);
   feedback(typeof result?.message==='string'&&result.message?result.message:ok?success[command]:'تعذّر تنفيذ التعديل. غيّر موضع التصويب أو اختر عنصراً آخر.',ok);
  }catch{refresh();feedback('تعذّر تنفيذ التعديل في المشهد. لم تُعرض نتيجة نجاح.',false);}
  finally{busy=false;updateControls();}
 }
 for(const [key,caption] of Object.entries({place:'ضع عند التصويب',rotate:'دوّر المحدد',move:'انقل إلى التصويب',remove:'احذف المحدد',reset:'استعد الترتيب الأصلي'})){
  const b=create('button',caption);b.type='button';b.dataset.layoutAction=key;b.addEventListener('click',()=>{void invoke(key);});buttons.append(b);buttonMap[key]=b;
 }
 selected.addEventListener('change',()=>{updateControls();feedback(selected.value?'تم تحديد '+selected.selectedOptions[0].textContent+'.':'لا يوجد عنصر محدد.');});
 panel.append(heading,help,controls,status);host.append(panel);refresh();
 return Object.freeze({refresh,select:id=>refresh(id),remove:()=>panel.remove()});
}
