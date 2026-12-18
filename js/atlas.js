// BIOMEDAPP • feature/biomedapp-expansion
(() => {
 const home=document.getElementById('homeSection');
 if(!home || document.getElementById('bioAtlas')) return;
 const titles='الرئيسية|المستشفى الافتراضي|المختبرات الهندسية|المكتبة العلمية|أكاديمية الطب الحياتي|حقيبة الطالب|تحديات الجامعات العربية|مركز الابتكار والمشاريع|المركز المهني|المجتمع الأكاديمي|مركز الإدارة'.split('|');
 const devices=[
 ['الطوارئ','جهاز الشفط','يولّد فرق الضغط تدفقاً نحو خزان التجميع','مضخة، مرشح، خزان','قارن قراءة نموذج مغلق بالمرجع','يتراجع فرق الضغط عند تسريب تجريبي','وصلة الخزان','مؤقت العرض'],
 ['العمليات','مصباح العمليات','توزع عدسات متعددة الضوء لتقليل الظلال','مصابيح، عدسات، منظم تيار','ارسم خريطة الاستضاءة على سطح قياس','انخفاض إضاءة قطاع واحد','مجموعة مصابيح القطاع','مفتاح التغذية العام'],
 ['العناية المركزة','مضخة التسريب','تضغط بكرات متتابعة الأنبوب لدفع السائل','بكرات، محرك، حساس دوران','سجّل حجم سائل الاختبار مقابل الزمن','المحرك يدور والبكرات ثابتة','وصلة الحركة','لوحة الألوان'],
 ['الأشعة','كاشف الأشعة الرقمي','تحول مصفوفة الكاشف الطاقة إلى قيم رقمية','مصفوفة، دوائر قراءة، محول','حلل صورة اختبار محفوظة','خط مفقود في الموضع نفسه بكل الصور الخام','قناة قراءة الصف','حامل الشاشة'],
 ['القلب','مسجل هولتر','يخزن عينات الإشارة زمنياً للمراجعة','أقطاب، محول، ذاكرة','قارن الطوابع الزمنية بمرجع','كل القنوات سليمة لكن التوقيت ينجرف','ساعة التسجيل','الأقطاب'],
 ['المختبرات الطبية','المطياف الضوئي','يقارن شدة الضوء النافذ بشدة مرجعية','مصدر، مرشح، كاشف','راجع منحنى شدة مرجعي','الضوء يصل للكاشف دون إشارة خرج','الكاشف','حامل العينة'],
 ['غسيل الكلى','ميزان السوائل','يحوّل تشوه خلية الحمل إلى إشارة وزن','خلية حمل، مضخم، شاشة','قارن القراءات بكتل مرجعية','تتغير القراءة مع ثني كابل الحساس','كابل خلية الحمل','جرس التنبيه'],
 ['التعقيم','مسجل الحرارة','يحول إشارة المجس إلى سلسلة قياسات مؤرخة','مجس، ساعة، ذاكرة','راجع انتظام الفاصل الزمني','تظهر القراءة الآنية وتغيب الملفات','ذاكرة التسجيل','المجس'],
 ['الطوارئ','مراقب العلامات الحيوية','يلتقط إشارات متعددة ويعرض تغيرها مع الزمن','مجسات، مضخم، شاشة','قارن القنوات بمولد إشارات','فقد قناة واحدة','كابل القناة','الشاشة'],
 ['العمليات','مضخة الحقن','يحوّل المحرك دورانه إلى حركة خطية للمكبس','محرك، لولب، حساس ضغط','سجّل انحراف الإزاحة على منصة اختبار','يدور المحرك دون انتقال الحركة','لولب النقل','البطارية'],
 ['العناية المركزة','جهاز التنفس','ينظم تدفق الغاز بالتغذية الراجعة','صمامات، حساس تدفق، متحكم','قارن قراءة التدفق بمرجع مختبري','المرجع يسجل تدفقاً والقراءة ثابتة عند الصفر','مسار قياس التدفق','إضاءة الشاشة'],
 ['الأشعة','جهاز الموجات فوق الصوتية','يحسب العمق من زمن عودة الصدى','مسبار، مستقبل، معالج','قارن صورة نموذج اختباري بالمرجع','شريط مفقود يتبع مسباراً بعينه','عناصر المسبار','ذاكرة الصور'],
 ['القلب','جهاز تخطيط القلب','يضخم فروق الجهد ويحولها إلى موجات رقمية','أقطاب، مضخم تفاضلي، محول رقمي','راجع شكل موجة اختبار معلومة','تشويش يتبع سلكاً عند تبديله','السلك','الطابعة'],
 ['المختبرات الطبية','جهاز الطرد المركزي','يفصل مكونات العينة باختلاف الترسيب أثناء الدوران','دوار، محرك، مقياس سرعة','قارن السرعة بمقياس مستقل','دوران ثابت وقراءة سرعة متقطعة','حساس السرعة','مؤقت الدورة'],
 ['غسيل الكلى','جهاز الغسيل الدموي','يتيح انتقال المذاب عبر غشاء شبه منفذ','مرشح، مضخات، حساس موصلية','راجع سجل قياسات محلول مرجعي','انحراف قراءة الموصلية وحدها','دائرة الموصلية','مؤشر الوقت'],
 ['التعقيم','المعقم البخاري','ينقل البخار المتكثف الحرارة إلى الحمولة','حجرة، سخان، مجسات','قارن سجل الحرارة بمرجع مستقل','السجل ثابت رغم تغير حرارة المرجع','قناة الحرارة','مفتاح الإضاءة']
 ];
 const paths=['M3 11L12 3L21 11V21H3ZM9 21V14H15V21','M4 3H20V21H4ZM12 7V17M7 12H17','M8 3H16M10 3V10L4 21H20L14 10V3M7 16H17','M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21','M2 9L12 4L22 9L12 14ZM6 11V17Q12 22 18 17V11','M4 8H20V21H4ZM8 8V4H16V8M4 14H20','M6 3H18V10A6 6 0 0 1 6 10ZM6 5H2Q2 11 6 11M18 5H22Q22 11 18 11M12 16V21M7 21H17','M9 17Q1 8 9 4Q12 2 15 4Q23 8 15 17ZM9 21H15','M3 7H21V20H3ZM8 7V4H16V7M3 12H21M12 11V15','M8 11A4 4 0 1 1 8 3A4 4 0 1 1 8 11M2 21Q2 13 8 13T14 21M16 5Q22 8 16 11M16 14Q22 14 22 21','M5 11H19V21H5ZM8 11V7A4 4 0 0 1 16 7V11M12 15V18'];
 const root=document.createElement('div');
 root.id='bioAtlas';
 root.innerHTML=`<style>
 #bioAtlas{display:flex;direction:rtl;background:#f4f8fb;color:#10243a;border:1px solid #dbe6ed;border-radius:18px;overflow:hidden;margin:12px auto;width:100%;max-width:1300px;text-align:right;line-height:1.8}
 #bioAtlas nav{position:static;display:block;height:auto;max-width:none;background:#10243a;padding:8px;flex:none;width:232px;box-sizing:border-box}
 #bioAtlas button{display:flex;align-items:center;gap:9px;padding:11px;border-radius:10px;font:inherit;font-size:14px;cursor:pointer;text-align:right;background:white;color:#123953;border:1px solid #d7e6ed;min-height:44px}
 #bioAtlas nav button{width:100%;color:white;background:none;border:none}
 #bioAtlas button:focus-visible{outline:3px solid #db9431} #bioAtlas button:hover,#bioAtlas nav [aria-current=true]{background:#08796f;color:white}
 #bioAtlas svg{width:20px;flex:none}
 #bioAtlas article{background:linear-gradient(145deg,#e8f7f5,#f7faff 55%);flex:1;min-width:0;padding:clamp(10px,3vw,32px)}
 #bioAtlas .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,178px),1fr));gap:9px}
 #bioAtlas h2,#bioAtlas h3{color:#123953;margin:10px 0}
 #bioAtlas details{background:white;padding:12px;border-radius:10px;margin:8px 0}
 #bioAtlas summary{cursor:pointer;font-weight:bold}
 #bioAtlas input{max-width:95%;accent-color:#08796f}
 #bioAtlas nav.narrow{width:58px}#bioAtlas .narrow span{display:none}
 @media(max-width:720px){#bioAtlas nav:not(.narrow){width:100%}#bioAtlas nav:not(.narrow)+article{display:none}}
 .atlas-routed,#homeSection>.bottom-overview-bar{display:none!important}
 #homeSection[data-atlas-page]:not([data-atlas-page="0"])>:is(.welcome-banner,.home-top-bar,.global-search-box,#globalSearchResults){display:none!important}
 #homeSection[data-atlas-page]:not([data-atlas-page="1"])>#departmentsGrid{display:none!important}
 #homeSection[data-atlas-page]:not([data-atlas-page="9"])>:is(.team-pulse-card,.info-box:nth-child(2)){display:none!important}
 #bioAtlas{box-shadow:0 12px 32px #12395312;align-items:stretch}
 #bioAtlas article>b{letter-spacing:3px;color:#086860;font-size:12px}
 #bioAtlas article h2{font-size:clamp(21px,3vw,32px);line-height:1.35}
 #bioAtlas .intro{color:#456073;margin:4px 0 20px}
 #bioAtlas article button{font-weight:650;justify-content:space-between;box-shadow:0 3px 9px #0e304808}
 #bioAtlas article button:after{content:'←';color:inherit}
 #bioAtlas .lesson:not(:empty){background:#fff;padding:15px;margin-top:16px;border-radius:14px;border-right:4px solid #08796f;overflow-wrap:anywhere}
 #bioAtlas form{border-bottom:1px solid #cbe1e0;padding:12px 0}
 #bioAtlas :is(input:not([type=checkbox]),textarea,select){display:block;width:95%;padding:9px;background:#f3f9fb;color:#10243a;border:1px solid #94b9be;border-radius:9px;margin:6px 0;box-sizing:border-box;font:inherit}
 #bioAtlas output{display:block;color:#09685d;font-weight:bold}
 #bioAtlas nav button{line-height:1.45}
 @media(max-width:720px){#bioAtlas nav.narrow{width:51px;padding:4px}#bioAtlas article{padding:12px}#bioAtlas article button{font-size:13px}}
 </style><nav aria-label="أقسام الموسوعة"></nav><article><b dir="ltr">BIOMEDAPP</b><h2 tabindex="-1"></h2><p class="intro"></p><div class="tiles"></div><div class="lesson"></div></article>`;
 home.prepend(root);
 const q=s=>root.querySelector(s),nav=q('nav'),tiles=q('.tiles'),lesson=q('.lesson');
 const mobile=()=>matchMedia('(max-width:720px)').matches;
 const icon=i=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="${paths[i]}"/></svg>`;
 function button(parent,label,action,symbol=''){
  const b=document.createElement('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);
  b.innerHTML=symbol+'<span>'+label+'</span>';b.onclick=action;parent.append(b);return b;
 }
 const toggle=button(nav,'الأقسام',()=>fold(!nav.classList.contains('narrow')),'☰');
 function fold(v){nav.classList.toggle('narrow',v);toggle.setAttribute('aria-expanded',String(!v))}
 fold(mobile());
 const links=titles.map((t,i)=>button(nav,t,()=>page(i),icon(i)));
 const actions=[
 [['الدعم والحقوق','SupportRightsSection']], [['دليل الأجهزة والتقنيات','DevicesTechLimbsSection']],
 [['المختبر والمحاكاة','VirtualLabsSection']], [['المراجع','LibrarySection'],['القاموس','DictionarySection']],
 [['اختبار سريع','QuickQuizModal'],['دليل الدراسة','StudentGuideModal']],
 [['ملاحظاتي','StudentNotesModal'],['المفضلة','FavoritesModal']],
 [['السجل والتدريب المحلي','UniversityChallengesSection'],['الجامعات العربية','ArabUniversitiesSection']],
 [['معرض المشاريع وإضافة مشروع','ProjectsSection']],[],
 [['فريق الموسوعة','TeamHub'],['طلب رتبة','RankRequestModal']],[]];
 function show(html){lesson.innerHTML=html;lesson.scrollIntoView({block:'nearest'})}
 function card(label,fn){button(tiles,label,fn)}
 function check(title,items,key){
  show('<h3>'+title+'</h3><p>تُحفظ علاماتي على هذا الجهاز</p>');
  items.forEach((s,i)=>{
   const row=document.createElement('label'),box=document.createElement('input');
   box.type='checkbox';row.style.display='block';row.append(box,' '+s);lesson.append(row);
   const k='biomed.atlas.'+key+i;
   try{box.checked=localStorage.getItem(k)==='1'}catch{}
   box.onchange=()=>{try{localStorage.setItem(k,box.checked?'1':'0')}catch{row.append(' — تعذر الحفظ')}}
  })
 }
 function device(d){
  const [area,name,principle,parts,task,fault,yes,no]=d;
  show(`<h3>${area} · ${name}</h3><p>${principle}</p><b>المكونات</b><p>${parts}</p><b>مهمة المهندس</b><p>${task}</p><details open><summary>محاكاة عطل تعليمية</summary><p>${fault}. ما الجزء الأرجح ارتباطاً بالملاحظة؟</p><div class="tiles"></div><output aria-live="polite"></output></details>`);
  const choices=[yes,no];if(Math.random()<.5)choices.reverse();
  choices.forEach(x=>button(lesson.querySelector('.tiles'),x,()=>lesson.querySelector('output').textContent=x===yes?'صحيح في هذا النموذج. '+task:'راجع مصدر الإشارة أو الحركة ثم حاول مجدداً.'));
 }
 function slider(title,label,calc){
  show('<h3>'+title+'</h3><label>'+label+'<br><input type="range" min="1" max="100" value="25"></label><br><output dir="ltr"></output>');
  const el=lesson.querySelector('input');el.oninput=()=>lesson.querySelector('output').textContent=calc(+el.value);el.oninput()
 }
 const descriptions=['ابدأ رحلة التعلّم، أو ابحث في فهرس الموسوعة.','اختر وحدة سريرية لاستكشاف أجهزتها وتحليل الأعطال.','غيّر المتغيرات وقارن النتائج في نماذج تعليمية مبسطة.','تصفح المراجع وفسّر مصطلحات الأجهزة.','راجع أساسياتك ثم اختبر فهمك.','ارجع إلى ملاحظاتك والمواد المحفوظة.','شارك في الموسم الجامعي أو راجع سجل التدريب المنفصل.','استعرض أعمال الطلبة ووثّق مشروعك.','تابع مهارات التدريب واستعد للتوظيف.','تعرّف إلى الفريق وطرق المساهمة في الموسوعة.','الوصول حسب الرتبة وحالة الحساب.'];
 const routed=new Set(actions.flat().map(([,fn])=>'open'+fn+'()'));
 routed.add('openDevelopersTeamModal()');
 for(const el of document.querySelectorAll('.drawer-items button,.drawer-items a,.bottom-overview-bar button')){
  if(routed.has(el.getAttribute('onclick'))||['./lab3d.html','./prosthetics-factory.html'].includes(el.getAttribute('href')))el.classList.add('atlas-routed')
 }
 for(const el of document.querySelectorAll('.drawer-group')){
  if(!el.querySelector('button:not(.atlas-routed),a:not(.atlas-routed)'))el.classList.add('atlas-routed')
 }
 const previousHome=window.goHome;
 if(typeof previousHome==='function')window.goHome=function(...args){const value=previousHome.apply(this,args);page(0);return value};
 let revision=0;
 async function allowed(permission){
  try{
   const {data,error}=await sbClient.auth.getUser();
   if(error||!data?.user?.id)return false;
   const r=await sbClient.from('profiles').select('id,role,is_active,is_suspended').eq('id',data.user.id).maybeSingle();
   const p=r.data;
   if(r.error||!p||p.id!==data.user.id||p.is_active!==true||p.is_suspended!==false)return false;
   if(p.role==='owner'&&typeof window.isOwnerAccount==='function'&&!window.isOwnerAccount(data.user))return false;
   return !!getRoleMeta(p.role)?.[permission] && !!window[permission]?.();
  }catch{return false}
 }
 async function page(i){
  const current=++revision;
  if(mobile())fold(true);
  links.forEach((b,j)=>b.setAttribute('aria-current',String(i===j)));
  q('h2').textContent=titles[i];tiles.replaceChildren();lesson.replaceChildren();
  home.dataset.atlasPage=String(i);
  q('.intro').textContent=descriptions[i];
  if(!i){
   card('استئناف التعلّم',()=>page(5));
   card('جولة في المستشفى',()=>page(1));
   card('تجربة هندسية',()=>page(2));
  }
  
  actions[i].forEach(([name,fn])=>card(name,()=>{const open=window['open'+fn];if(typeof open==='function')open();else show('تعذر تحميل الأداة. أعد تحميل الصفحة.')}));
  if(i===1){
   card('مكتب مهندس الطب الحياتي',()=>check('خطة الجولة',['مراجعة بلاغات الأقسام','ترتيب أولويات الفحص','توثيق نتائج الجولة'],'office'));
   card('الصيانة',()=>check('سجل تدريب الصيانة',['تحديد الأصل ورقمه','توثيق وصف العطل','مقارنة النتائج بالمواصفات','إرفاق تقرير الاختبار'],'service'));
   for(const area of new Set(devices.map(d=>d[0])))card(area,()=>{
    show('<h3>'+area+'</h3>');
    const sub=document.createElement('div');sub.className='tiles';lesson.append(sub);
    for(const d of devices.filter(d=>d[0]===area))button(sub,d[1],()=>{device(d);lesson.prepend(sub)})
   });
  }
  if(i===2){
   card('مختبر النماذج ثلاثية الأبعاد',()=>location.assign('./lab3d.html'));
   card('مصنع الأطراف',()=>location.assign('./prosthetics-factory.html'));
   card('حاسبة قانون أوم',()=>slider('مصدر 5 فولت · I = V/R','المقاومة بالكيلو أوم',x=>x+' kΩ → '+(5/x).toFixed(3)+' mA'));
   card('محاكاة الصدى',()=>slider('نموذج بسرعة ثابتة 1540 م/ث','زمن الذهاب والعودة بالميكروثانية',x=>x+' μs → '+(.77*x).toFixed(2)+' mm'));
   card('استكشاف أجزاء الساق',()=>{
    slider('نموذج هندسي مبسط لساق صناعية','زاوية الدوران',x=>x*3.6+'°');
    const model=document.createElement('div');model.style.cssText='margin:28px auto;width:60px;height:140px;transform-style:preserve-3d';
    for(const [w,h,z,y,c] of [[56,44,50,0,'#137971'],[16,80,16,44,'#657e98'],[38,16,90,124,'#123953']]){
     for(let j=0;j<6;j++){
      const face=document.createElement('div'),a=j<4?(j%2?z:w):w,b=j<4?h:z;
      face.style.cssText='position:absolute;background:'+c+';border:1px solid #b8d8df;width:'+a+'px;height:'+b+'px;left:'+(30-a/2)+'px;top:'+(y+(h-b)/2)+'px;transform:'+(j<4?'rotateY('+90*j+'deg)':'rotateX('+(j===4?90:-90)+'deg)')+' translateZ('+(j<4?(j%2?w:z):h)/2+'px)';model.append(face)
     }
    }
    lesson.append(model);const s=lesson.querySelector('input');const rotate=()=>model.style.transform='perspective(500px) rotateX(-18deg) rotateY('+s.value*3.6+'deg)';s.addEventListener('input',rotate);rotate()
   })
  }
  if(i===2){
   card('مرشح الإشارات',()=>slider('تردد القطع • C = 1 µF','المقاومة بالكيلو أوم',x=>x+' kΩ → '+(1000/(2*Math.PI*x)).toFixed(2)+' Hz'));
   card('أخذ العينات',()=>slider('إشارة جيبية 20 هرتز','معدل أخذ العينات في الثانية',x=>x+' Hz · '+(x>40?'أعلى من حد نايكويست':'لا يكفي لتمثيل مضمون')));
   card('تضخيم الإشارات',()=>slider('دخل ثابت 2 ملي فولت','معامل التضخيم المثالي',x=>'× '+x+' → '+2*x+' mV'));
  }
  if(i===6)card('المواسم والتحكيم والنتائج',league);
  if(i===8){
   card('التدريب الميداني',()=>check('سجل المهارات',['رسم مخطط كتل جهاز','قراءة كتيب خدمة','صياغة تقرير عطل'],'skills'));
   card('ملف التوظيف',()=>check('تجهيز ملف التقديم',['تحديث السيرة الذاتية','توثيق مشروع مع نتائج القياس','مراجعة متطلبات الوظيفة'],'career'))
  }
  if(i===10){
   show('جارٍ التحقق من صلاحيات الحساب…');
   const [review,manage]=await Promise.all(['canReview','canManageDepts'].map(allowed));
   if(revision!==current)return;
   show(review||manage?'اختر أداة الإدارة':'لا توجد صلاحيات إدارية مؤكدة لهذا الحساب.');
   for(const [fn,label,perm] of [['openPendingModal','المراجعة','canReview'],['openManageDeptsModal','الأقسام','canManageDepts'],['openActivityLogModal','السجل','canReview']]){
    if(perm==='canReview'?review:manage)card(label,async()=>{
     const ok=await allowed(perm);
     if(current!==revision)return;
     if(ok&&typeof window[fn]==='function')window[fn]();else page(10);
    })
   }
  }
 }
 async function league(){
  const token=++revision;
  show('<h3>دوري الجامعات</h3><p>جارٍ الاتصال…</p>');
  const add=(tag,value,parent=lesson)=>{
   const node=document.createElement(tag);node.textContent=value;parent.append(node);return node
  };
  const form=(label,fields,table,extra={})=>{
   const f=add('form','');
   add('h3',label,f);
   for(const [name,title,type='text',max=100,min=2] of fields){
    const input=add(max>200?'textarea':'input','',add('label',title,f));
    input.name=name; input.required=true;
    if(type==='number'){input.type=type;input.min=0;input.max=max}
    else if(type==='datetime-local')input.type=type;
    else {input.minLength=min;input.maxLength=max}
   }
   const msg=add('output','',f),send=add('button',label,f);
   f.onsubmit=async ev=>{
    ev.preventDefault();send.disabled=true;
    try{
     const payload={...extra};
     for(const [key,v] of new FormData(f)){
      const type=f.elements.namedItem(key).type;
      payload[key]=type==='number'?Number(v):type==='datetime-local'?new Date(v).toISOString():v.trim()
     }
     if(payload.deadline&&payload.deadline>=payload.closing)throw Error();
     const r=await sbClient.from('bio_'+table).insert(payload);
     if(r.error){msg.textContent=r.error.code==='23505'?'هذا التسجيل موجود بالفعل.':'تعذر الحفظ. تحقق من الصلاحية والموعد والحقول.';return}
     if(token===revision){if(payload.title)selectedSeason='';await league()}
    }catch{msg.textContent='تحقق من اتصالك ومن ترتيب المواعيد.'}
    finally{send.disabled=false}
   }
  };
  try{
   const {data,error}=await sbClient.auth.getUser();
   if(token!==revision)return;
   if(error||!data?.user){show('سجّل الدخول لعرض المواسم والمشاركة.');button(lesson,'الحساب',()=>openAccountModal('profile'));return}
   const uid=data.user.id;
   async function rows(table,season){
    const query=sbClient.from('bio_'+table).select('*');
    const result=await (season?query.eq('season',season):query.order('deadline',{ascending:false}));
    if(result.error)throw Error();return result.data
   }
   const seasons=await rows('seasons'),owner=await allowed('canOwner');
   if(token!==revision)return;
   show('<h3>دوري الجامعات</h3>');
   if(owner)form('إنشاء موسم',[['title','اسم الموسم'],['brief','مسألة الموسم','text',800,3],['deadline','نهاية التسليم بالتوقيت المحلي','datetime-local'],['closing','نهاية التحكيم بالتوقيت المحلي','datetime-local']],'seasons');
   if(!seasons.length){add('p','لا توجد مواسم منشورة حالياً.');return}
   const pick=add('select','',add('label','الموسم'));
   seasons.forEach(s=>add('option',s.title,pick).value=s.id);
   const season=seasons.find(s=>s.id===selectedSeason)||seasons[0];
   selectedSeason=pick.value=season.id;
   pick.onchange=()=>{selectedSeason=pick.value;league()};
   const id=season.id, now=Date.now(),open=now<Date.parse(season.deadline),final=now>=Date.parse(season.closing);
   add('h3',open?'التسجيل والتسليم':final?'النتائج النهائية':'مرحلة التحكيم');
   add('p',season.brief);
   add('p','آخر تسليم '+new Date(season.deadline).toLocaleString('ar')+' • إعلان النتائج '+new Date(season.closing).toLocaleString('ar'));
   const [teams,entries,scores,judges]=await Promise.all(['teams','entries','scores','judges'].map(t=>rows(t,id)));
   if(token!==revision)return;
   const mine=teams.find(t=>t.captain===uid),judge=judges.some(j=>j.judge===uid);
   if(open&&!mine&&!judge)form('تسجيل فريق',[['university','الجامعة'],['squad','اسم الفريق']],'teams',{season:id});
   if(mine){
    add('h3',mine.squad);
    if(entries.some(e=>e.team===mine.id))add('p','تم استلام المشاركة.');
    else if(open)form('تسليم نهائي لمرة واحدة',[['answer','الحل والأدلة','text',3000,10]],'entries',{season:id,team:mine.id});
   }
   if(judge&&!mine&&!open&&!final)for(const entry of entries){
    add('h3',teams.find(t=>t.id===entry.team)?.squad);
    add('p',entry.answer);
    if(scores.some(s=>s.team===entry.team&&s.judge===uid))add('p','تم التحكيم');
    else form('اعتماد الدرجة',[['design','التصميم من 40','number',40],['evidence','الأدلة من 40','number',40],['clarity','العرض من 20','number',20],['note','تعليل الدرجة','text',500,3]],'scores',{season:id,team:entry.team})
   }
   add('h3',final?'الترتيب حسب متوسط درجات المحكّمين من 100':'الفرق المسجلة');
   const list=add('ol','');
   for(const t of standings(teams,final?scores:[]))add('li',t.squad+' · '+t.university+(final?(t.average===null?' — دون تقييم':' — '+t.average.toFixed(2)+' / 100') :''),list)
  }catch{if(token===revision)show('تعذر الوصول إلى خدمة المواسم. يلزم اتصال وخدمة مهيأة. لا تُحتسب نقاط السجل المحلي ضمن الدوري.')}
 }
 let selectedSeason='';
 function standings(teams,scores){
  return teams.map(t=>{
   const marks=scores.filter(s=>s.team===t.id);
   return {...t,average:marks.length?marks.reduce((n,s)=>n+s.design+s.evidence+s.clarity,0)/marks.length:null}
  }).sort((a,b)=>(b.average??-1)-(a.average??-1)||a.squad.localeCompare(b.squad,'ar'))
 }
 page(0);
})();
