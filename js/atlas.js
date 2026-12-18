// BIOMEDAPP • feature/biomedapp-expansion
(() => {
 const home=document.getElementById('homeSection');
 if(!home || document.getElementById('bioAtlas')) return;
 const titles='الرئيسية|المستشفى الافتراضي|المختبرات الهندسية|المكتبة العلمية|أكاديمية الطب الحياتي|حقيبة الطالب|تحديات الجامعات العربية|مركز الابتكار والمشاريع|المركز المهني|المجتمع الأكاديمي|مركز الإدارة'.split('|');
 const devices=[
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
 </style><nav aria-label="أقسام الموسوعة"></nav><article><b dir="ltr">BIOMEDAPP</b><h2 tabindex="-1"></h2><div class="tiles"></div><div class="lesson"></div></article>`;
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
 [['الفرق والمنافسات','UniversityChallengesSection'],['الجامعات العربية','ArabUniversitiesSection']],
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
 let revision=0;
 async function allowed(permission){
  try{
   const {data,error}=await sbClient.auth.getUser();
   if(error||!data?.user?.id)return false;
   const r=await sbClient.from('profiles').select('id,role,is_active,is_suspended').eq('id',data.user.id).maybeSingle();
   const p=r.data;
   if(r.error||!p||p.id!==data.user.id||p.is_active!==true||p.is_suspended!==false)return false;
   if(p.role==='owner'&&(!window.isOwnerAccount||!window.isOwnerAccount(data.user)))return false;
   return !!getRoleMeta(p.role)?.[permission] && !!window[permission]?.();
  }catch{return false}
 }
 async function page(i){
  const current=++revision;
  if(mobile())fold(true);
  links.forEach((b,j)=>b.setAttribute('aria-current',String(i===j)));
  q('h2').textContent=titles[i];tiles.replaceChildren();lesson.replaceChildren();
  if(!i)titles.slice(1,10).forEach((t,j)=>button(tiles,t,()=>page(j+1),icon(j+1)));
  actions[i].forEach(([name,fn])=>card(name,()=>{const open=window['open'+fn];if(typeof open==='function')open();else show('تعذر تحميل الأداة. أعد تحميل الصفحة.')}));
  if(i===1){
   card('مكتب مهندس الطب الحياتي',()=>check('خطة الجولة',['مراجعة بلاغات الأقسام','ترتيب أولويات الفحص','توثيق نتائج الجولة'],'office'));
   card('الصيانة',()=>check('سجل تدريب الصيانة',['تحديد الأصل ورقمه','توثيق وصف العطل','مقارنة النتائج بالمواصفات','إرفاق تقرير الاختبار'],'service'));
   devices.forEach(d=>card(d[0],()=>device(d)));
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
 page(0);
})();

