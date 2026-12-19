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
 #bioAtlas nav{background:#0c2444;border-inline-end:3px solid #dfc598}
 #bioAtlas .studio{margin-top:18px;overflow-wrap:anywhere}
 #bioAtlas .studio .tiles:not(:empty){margin-block:12px}
 #bioAtlas .studio img{max-width:100%;max-height:240px;object-fit:contain}
 #bioAtlas .studio p{white-space:pre-wrap}
 #bioAtlas .chain{display:flex;flex-wrap:wrap;gap:8px}
 #bioAtlas .chain span{padding:8px 13px;border:1px solid #15968e;border-radius:12px}
 #bioAtlas article>b:before{content:'◇';color:#957740;padding:8px}
 #bioAtlas article button{border-color:#d6dee7}
 #bioAtlas textarea{min-height:90px}
 #bioAtlas .studio label{display:block;margin:7px 0}
 .dark-mode #bioAtlas,.dark-mode #bioAtlas :is(article,details,article button,.lesson:not(:empty),input,textarea,select){background:#122742!important;color:#eff8ff!important;border-color:#42647d}
 .dark-mode #bioAtlas :is(h2,h3,p,b,a,output,.intro){color:#c3efea}
 #smartWelcomeBanner #welcomeGreetingTitle{display:none}

 #bioAtlas{--ink:#102b4b;--aqua:#086c69;--edge:#d6e4ec;--surface:#fff;--tint:#e3f5f2;border-radius:22px;box-shadow:0 12px 38px #102b4b10}
 .dark-mode #bioAtlas{--ink:#effaff;--aqua:#7de4d6;--edge:#385672;--surface:#122742;--tint:#203d56}
 #bioAtlas *{box-sizing:border-box}
 #bioAtlas nav{width:246px;padding:12px;background:linear-gradient(170deg,#102d50,#081c34);border:0}
 #bioAtlas nav button{min-height:47px;margin:3px 0;padding:11px 10px;gap:12px;color:#e3edf7;border-radius:12px;font-weight:550}
 #bioAtlas nav button:first-child{margin-bottom:14px;border:1px solid #ffffff35;color:#efd6a9}
 #bioAtlas nav svg{width:21px;height:21px;stroke-linecap:round}
 #bioAtlas nav button:hover{background:#ffffff16}
 #bioAtlas nav button[aria-current=true]{background:#096d6c;color:white;box-shadow:inset -3px 0 #ebcc96}
 #bioAtlas nav.narrow{width:68px;padding:9px}
 #bioAtlas nav.narrow button{justify-content:center}
 #bioAtlas article{background:linear-gradient(155deg,#e0f4f1,transparent 290px),#f5f8fc}
 #bioAtlas article>b{display:inline-flex;align-items:center;gap:9px;font-weight:800;letter-spacing:2px}
 #bioAtlas article>b:before{content:none}
 #bioAtlas article>b svg{width:37px;height:30px}
 #bioAtlas article h2{letter-spacing:-.4px;color:var(--ink)}
 #bioAtlas article button{min-height:46px;border:1px solid var(--edge);padding:11px 15px;border-radius:13px;overflow-wrap:anywhere;transition:box-shadow .18s,border-color .18s,transform .18s}
 #bioAtlas article button:after{content:none}
 #bioAtlas article>.tiles{grid-template-columns:repeat(auto-fit,minmax(min(100%,205px),1fr));gap:13px}
 #bioAtlas article>.tiles button{min-height:82px;justify-content:flex-start;gap:12px;box-shadow:0 4px 12px #12395308}
 #bioAtlas article>.tiles button svg{width:40px;height:40px;padding:9px;border-radius:12px;color:var(--aqua);background:var(--tint)}
 #bioAtlas article>.tiles button:after{content:'';width:8px;height:8px;flex:none;border:solid currentColor;border-width:0 0 2px 2px;transform:rotate(45deg);margin-inline-start:auto;opacity:.6}
 #bioAtlas article button:hover,#bioAtlas article button[data-active]{background:var(--surface);color:var(--aqua);border-color:var(--aqua);box-shadow:0 5px 15px #08796f17}
 #bioAtlas article button:active{transform:scale(.98)}
 #bioAtlas :is(button,input,select,textarea,summary):focus-visible{outline:3px solid #ce9232;outline-offset:2px}
 #bioAtlas .studio{border-top:1px solid var(--edge);padding-top:8px}
 #bioAtlas .studio:empty,#bioAtlas [hidden]{display:none!important}
 #bioAtlas article button[data-primary]{background:#086c69!important;color:white!important}
 #bioAtlas article button[data-danger]{color:#aa353c!important;background:#fff3f2!important;border-color:#efcecb}
 #bioAtlas details{border:1px solid var(--edge);padding:14px;border-radius:14px}
 #bioAtlas summary{color:var(--aqua);min-height:30px}
 #bioAtlas article input.toolFind{width:100%;max-width:none;background:var(--surface);border-color:var(--edge);padding:11px 15px;border-radius:13px;margin:0 0 14px}
 #bioAtlas .notice{padding:12px 16px;background:var(--tint);color:var(--ink);border-inline-start:3px solid #cbab73;border-radius:10px}
 @media(max-width:720px){
 #bioAtlas{display:block;border-radius:16px}
 #bioAtlas nav,#bioAtlas nav.narrow{width:100%;padding:6px 10px}
 #bioAtlas nav.narrow button:not(:first-child){display:none!important}
 #bioAtlas nav.narrow button:first-child{justify-content:flex-start}
 #bioAtlas nav button:first-child{margin:0;border:none}
 #bioAtlas nav.narrow button:first-child span{display:inline}
 #bioAtlas nav button:first-child:after{content:'−';margin-inline-start:auto}
 #bioAtlas nav.narrow button:first-child:after{content:'+'}
 #bioAtlas article>.tiles{grid-template-columns:1fr;gap:8px}
 #bioAtlas article>.tiles button{min-height:62px;padding:9px 12px;font-size:14px}
 #bioAtlas article input,#bioAtlas article select,#bioAtlas article textarea{font-size:16px}
 }
 @media(prefers-reduced-motion:reduce){#bioAtlas article button{transition:none}}
 </style><nav aria-label="أقسام الموسوعة"></nav><article><b dir="ltr"><svg aria-hidden="true" viewBox="0 0 40 30"><path d="M1 16H10L15 5L21 26L26 12L29 16H39" stroke="currentColor" stroke-width="3" fill="none" stroke-linejoin="round"/></svg>BIOMEDAPP</b><h2 tabindex="-1"></h2><p class="intro"></p><div class="tiles"></div><div class="lesson"></div></article>`;
 home.prepend(root);
 const q=s=>root.querySelector(s),nav=q('nav'),tiles=q('.tiles'),lesson=q('.lesson');
 const mobile=()=>matchMedia('(max-width:720px)').matches;
 const icon=i=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="${paths[i]}"/></svg>`;
 function button(parent,label,action,symbol=''){
  const b=document.createElement('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);
  b.innerHTML=symbol;node(b,'span',label);if(/^(تأكيد|اعتماد|حفظ|إرسال|إضافة محتوى|مساهمة علمية)/.test(label))b.dataset.primary='';if(/^(نقل إلى|رفض)/.test(label))b.dataset.danger='';b.onclick=action;parent.append(b);return b;
 }
 const toggle=button(nav,'الأقسام',()=>fold(!nav.classList.contains('narrow')),'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 5H21M3 12H17M3 19H21"/></svg>');
 function fold(v){nav.classList.toggle('narrow',v);toggle.setAttribute('aria-expanded',String(!v))}
 fold(mobile());
 matchMedia('(max-width:720px)').addEventListener('change',()=>fold(mobile()));
 nav.onkeydown=e=>{if(e.key==='Escape'){fold(true);toggle.focus()}};
 const finder=document.createElement('input'),empty=document.createElement('small');
 finder.type='search';finder.className='toolFind';finder.placeholder='ابحث في أدوات هذا القسم';finder.setAttribute('aria-label',finder.placeholder);
 empty.textContent='لا توجد أدوات مطابقة';empty.hidden=true;empty.setAttribute('role','status');tiles.before(finder,empty);
 finder.oninput=()=>{for(const b of tiles.children)b.hidden=!b.textContent.includes(finder.value.trim());empty.hidden=!!tiles.querySelector('button:not([hidden])')};
 tiles.onclick=e=>{const b=e.target.closest('button');if(b&&tiles.contains(b)){tiles.querySelector('[data-active]')?.removeAttribute('data-active');b.dataset.active=''}};
 new MutationObserver(()=>finder.hidden=tiles.childElementCount<5).observe(tiles,{childList:true});finder.hidden=true;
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
 function card(label,fn){button(tiles,label,fn,icon(Number(view)||0))}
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
 function safe(value){const holder=document.createElement('span');holder.textContent=value;return holder.innerHTML}
 function device(d,row){
  const [area,name,principle,parts,task,fault,yes,no]=d;
  show(`<h3>${safe(area)} · ${safe(name)}</h3><p>${safe(principle)}</p><b>المكونات</b><p>${safe(parts)}</p><b>مهمة المهندس</b><p>${safe(task)}</p><details open><summary>محاكاة عطل تعليمية</summary><p>${safe(fault)}. ما الجزء الأرجح ارتباطاً بالملاحظة؟</p><div class="tiles"></div><output aria-live="polite"></output></details>`);
  const diagram=document.createElement('div');diagram.className='chain';
  parts.split('،').forEach(x=>node(diagram,'span',x.trim()));lesson.prepend(diagram);
  if(row)fileLink(lesson,row.meta);
   if(editor())button(lesson,'تحرير بطاقة الجهاز',()=>compose(lesson,'1','جهاز',row,{base:devices.indexOf(d),title:name,body:principle,department:area,parts,task,fault,yes,no}));
   if(rank)button(lesson,'تقرير فحص خاص',()=>compose(lesson,'5','personal',null,{title:name,category:'تقرير فحص',body:task+'\nالملاحظة: '+fault+'\nالنتيجة: '}));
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
  const current=++revision;finder.value='';empty.hidden=true;extras.forEach(b=>b.removeAttribute('aria-current'));
  if(mobile())fold(true);
  links.forEach((b,j)=>b.setAttribute('aria-current',String(i===j)));
  q('h2').textContent=titles[i];tiles.replaceChildren();lesson.replaceChildren();
  home.dataset.atlasPage=String(i);
  q('.intro').textContent=descriptions[i];view=String(i);mount();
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
    const updated=records.filter(r=>r.section==='1'&&r.kind==='جهاز'&&r.state==='published'&&r.meta.department===area&&['parts','task','fault','yes','no'].every(k=>typeof r.meta[k]==='string'&&r.meta[k].trim()));
    function choice(d,row){button(sub,d[1],()=>{device(d,row);lesson.prepend(sub)})}
    for(const d of devices.filter(d=>d[0]===area))if(!updated.some(r=>r.meta.base===devices.indexOf(d)))choice(d);
    const seen=new Set();
    for(const r of updated){
     const m=r.meta;if(Number.isInteger(m.base)){if(seen.has(m.base))continue;seen.add(m.base)}
     choice([area,r.title,r.body,m.parts,m.task,m.fault,m.yes,m.no],r)
    }
   });
  }
  if(i===2){
   card('مختبر النماذج ثلاثية الأبعاد',()=>location.assign('./lab3d.html'));
   card('مصنع الأطراف',()=>location.assign('./prosthetics-factory.html'));
   card('الإلكترونيات الطبية · قانون أوم',()=>slider('مصدر 5 فولت · I = V/R','المقاومة بالكيلو أوم',x=>x+' kΩ → '+(5/x).toFixed(3)+' mA'));
   card('التصوير الطبي · الصدى',()=>slider('نموذج بسرعة ثابتة 1540 م/ث','زمن الذهاب والعودة بالميكروثانية',x=>x+' μs → '+(.77*x).toFixed(2)+' mm'));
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
   card('الإشارات الحيوية · المرشح',()=>slider('تردد القطع • C = 1 µF','المقاومة بالكيلو أوم',x=>x+' kΩ → '+(1000/(2*Math.PI*x)).toFixed(2)+' Hz'));
   card('أخذ العينات',()=>slider('إشارة جيبية 20 هرتز','معدل أخذ العينات في الثانية',x=>x+' Hz · '+(x>40?'أعلى من حد نايكويست':'لا يكفي لتمثيل مضمون')));
   card('تضخيم الإشارات',()=>slider('دخل ثابت 2 ملي فولت','معامل التضخيم المثالي',x=>'× '+x+' → '+2*x+' mV'));
  }
  if(i===6)card('المواسم والتحكيم والنتائج',league);
  if(i===2){
   card('الميكانيكا الحيوية',()=>slider('عزم قوة عمودية مقدارها 10 نيوتن','طول الذراع بالسنتيمتر',x=>x+' cm → '+(x/10).toFixed(1)+' N·m'));
   card('تقرير التجربة',()=>{if(rank)compose(lesson,'5','personal',null,{category:'تقرير تجربة',body:'الهدف\nالمتغيرات\nالقياسات\nالاستنتاج'});else show('سجّل الدخول لحفظ تقريرك الخاص.')})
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
     if(payload.deadline&&payload.starts>=payload.deadline)throw Error();
     const r=table.startsWith('@')?await sbClient.rpc('bio_association',{action:table.slice(1),details:payload}):await sbClient.from('bio_'+table).insert(payload);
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
   const seasons=await rows('seasons'),owner=rank==='owner';
   const clubs=await sbClient.from('bio_clubs').select('*'),members=await sbClient.from('bio_members').select('*');
   if(clubs.error||members.error)throw Error();
   if(token!==revision)return;
   show('<h3>دوري الجامعات</h3>');
   add('p','التصميم 40 • الأدلة 40 • وضوح العرض 20. الترتيب حسب متوسط التحكيم. مدة الموسم ثلاثة أشهر.');
   if(owner)form('إنشاء موسم',[['title','اسم الموسم'],['category','علمي أو هندسي أو ابتكاري'],['brief','مسألة الموسم','text',800,3],['starts','البداية بالتوقيت المحلي','datetime-local'],['deadline','إغلاق التسليم','datetime-local']],'seasons');
   const club=clubs.data.find(c=>c.captain===uid),member=members.data.find(m=>m.person===uid),admin=owner||rank==='super_admin';
   if(!club&&!member)form('طلب اعتماد جامعة وفريق',[['university','الجامعة'],['squad','اسم الفريق']],'@apply');
   for(const c of clubs.data){
    const box=add('details','');add('summary',c.university+' · '+c.squad+(c.approved?'':' • بانتظار الاعتماد'),box);
    add('p','معرّف القائد '+c.captain,box);
    const action=(label,op,target)=>button(box,label,async()=>{
     const code=op==='approve'?prompt('أدخل الرمز الرسمي الموحّد للجامعة بعد التحقق من هويتها'):null;
     if(op==='approve'&&!code)return;
     const r=await sbClient.rpc('bio_association',{action:op,details:{club:c.id,target,code}});
     if(r.error)add('p','تعذر التنفيذ. تحقق من الصلاحية أو وجود فريق معتمد مسبقاً.',box);else if(token===revision)league()
    });
    if(admin&&!c.approved)action('اعتماد الجامعة والفريق','approve');
    if(!club&&!member&&c.approved)action('طلب الانضمام','join');
    for(const m of members.data.filter(x=>x.club===c.id)){
     add('p',(m.accepted?'عضو • ':'طلب • ')+m.person,box);
     if(c.captain===uid&&!m.accepted)action('قبول العضو','accept',m.person)
    }
   }
   if(!seasons.length){add('p','لا توجد مواسم منشورة حالياً.');return}
   const pick=add('select','',add('label','الموسم'));
   seasons.forEach(s=>add('option',(Date.now()>=Date.parse(s.closing)?'الأرشيف · ':'')+s.title,pick).value=s.id);
   const season=seasons.find(s=>s.id===selectedSeason)||seasons[0];
   selectedSeason=pick.value=season.id;
   pick.onchange=()=>{selectedSeason=pick.value;league()};
   const id=season.id, now=Date.now(),open=now<Date.parse(season.deadline),final=now>=Date.parse(season.closing);
   if(admin&&open)form('اعتماد محكّم',[['target','معرّف حساب المراجع']], '@judge',{season:id});
   add('h3',now<Date.parse(season.starts)?'قريباً':open?'التسجيل والتسليم':final?'النتائج النهائية':'مرحلة التحكيم');
   add('p',season.category+' · '+season.brief);
   add('p','آخر تسليم '+new Date(season.deadline).toLocaleString('ar')+' • إعلان النتائج '+new Date(season.closing).toLocaleString('ar'));
   const [teams,entries,scores,judges]=await Promise.all(['teams','entries','scores','judges'].map(t=>rows(t,id)));
   if(token!==revision)return;
   const notice=add('p',final?'صدرت نتائج الموسم':(open?'المتبقي للتسليم':'المتبقي لإعلان النتيجة')+' · '+Math.ceil((Date.parse(open?season.deadline:season.closing)-now)/3600000)+' ساعة');notice.className='notice';
   const mine=teams.find(t=>t.captain===uid),judge=judges.some(j=>j.judge===uid);
   if(open&&now>=Date.parse(season.starts)&&club?.approved&&!mine&&!judge)form('تسجيل الفريق الرسمي',[],'teams',{season:id,club:club.id,university:club.university,squad:club.squad});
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
   for(const [pos,t] of standings(teams,final?scores:[]).entries()){
    const profile=add('details','',add('li','',list));
    add('summary',t.university+' · '+t.squad,profile);
    add('p',season.title+' · '+season.category,profile);
    if(final)add('p',t.average===null?'دون تقييم':'المركز '+(pos+1)+' · '+t.average.toFixed(2)+' / 100',profile);
    const past=add('div','',profile);
    button(profile,'سجل الجامعة عبر المواسم',async()=>{
     past.replaceChildren();
     try{for(const old of seasons.filter(x=>Date.parse(x.closing)<=Date.now())){
      const [roster,marks]=await Promise.all(['teams','scores'].map(k=>rows(k,old.id)));
      const result=standings(roster,marks).find(x=>x.university===t.university);
      if(result)add('p',old.title+' · '+result.squad+' · '+(result.average==null?'دون تقييم':result.average.toFixed(2)+' / 100'),past)
     }if(!past.children.length)add('p','لا توجد نتائج مؤرشفة.',past)}catch{add('p','تعذر تحميل الأرشيف',past)}
    })
   }
  }catch{if(token===revision)show('تعذر الوصول إلى خدمة المواسم. يلزم اتصال وخدمة مهيأة. لا تُحتسب نقاط السجل المحلي ضمن الدوري.')}
 }
 let selectedSeason='';
 function standings(teams,scores){
  return teams.map(t=>{
   const marks=scores.filter(s=>s.team===t.id);
   return {...t,average:marks.length?marks.reduce((n,s)=>n+s.design+s.evidence+s.clarity,0)/marks.length:null}
  }).sort((a,b)=>(b.average??-1)-(a.average??-1)||a.squad.localeCompare(b.squad,'ar'))
 }
 // Phase 3. All mutations go through the staging RPCs.
 const names=titles.slice(), labels={pending:'بانتظار المراجعة',published:'منشور',rejected:'مرفوض',trash:'في السلة',hidden:'مخفي',private:'خاص'};
 const groups=['إعلان','جهاز|سيناريو|مخطط','تجربة|دليل مختبر','كتاب|مرجع|بحث|قاموس|دليل فني|مخطط','مسار|دورة|درس|سؤال','محاضرة عامة','خبر بطولة','مشروع|فكرة','تدريب صيفي|فرصة عمل|مهارة|توجيه مهني','نقاش|سؤال علمي|تعليق','إعلان'];
 let rank='',uid='',records=[],hidden=[],extras=[],view='0',generation=0,busy=false;
 const area=document.createElement('div');area.className='studio';root.querySelector('article').append(area);
 const manager=()=>['owner','super_admin','content_manager'].includes(rank),editor=()=>manager()||rank==='editor',review=()=>editor()||rank==='reviewer';
 function node(p,tag,text=''){const n=document.createElement(tag);n.textContent=text;p.append(n);return n}
 function field(p,label,v='',type='text'){
  const n=node(node(p,'label',label),Array.isArray(type)?'select':type==='textarea'?'textarea':'input');
  if(Array.isArray(type))type.forEach(t=>node(n,'option',t).value=t);
  if(n.tagName==='INPUT')n.type=type;n.value=v??'';return n
 }
 function drawMenu(){
  extras.forEach(n=>n.remove());extras=[];
  const order=links.map((btn,i)=>({btn,i,row:records.find(r=>r.kind==='settings'&&r.section===String(i)&&r.state!=='trash')}));
  for(const row of records.filter(r=>r.kind==='section'&&r.section==='root'&&r.state==='published')){
   const btn=button(nav,'',()=>custom(row));extras.push(btn);order.push({btn,i:-1,row})
  }
  for(const {btn,i,row} of order.sort((a,b)=>(a.row?.meta.order??a.i)-(b.row?.meta.order??b.i))){
   const label=row?.title||names[i],idx=Number(row?.meta.icon??(i<0?3:i));
   if(i>=0)titles[i]=label;
   btn.title=label;btn.setAttribute('aria-label',label);
   btn.innerHTML=icon(Number.isInteger(idx)&&idx>=0&&idx<11?idx:3);node(btn,'span',label);
   btn.style.display=hidden.includes(String(i))&&i>0&&i<10?'none':'flex';nav.append(btn)
  }
 }
 function custom(row){
  page(0);tiles.replaceChildren();view=row.id;q('h2').textContent=row.title;q('.intro').textContent=row.body;
  links.concat(extras).forEach(b=>b.setAttribute('aria-current',String(b.title===row.title)));mount()
 }
 async function refresh(){
  const id=++generation;
  try{
   const user=(await sbClient.auth.getUser()).data?.user;
   const [role,data,mask]=await Promise.all([user?sbClient.rpc('bio_rank'):{data:''},sbClient.from('bio_items').select('*').order('updated',{ascending:false}),sbClient.rpc('bio_hidden')]);
   if(id!==generation)return;
   if(role.error||data.error||mask.error)throw Error();
   records=Array.isArray(data.data)?data.data:[];rank=role.data||'';uid=user?.id||'';hidden=Array.isArray(mask.data)?mask.data:[];
   drawMenu();mount();return true
  }catch{if(id===generation){area.replaceChildren();node(area,'small','خدمة المحتوى الإضافي غير متصلة. الأدوات الأساسية متاحة.');}return false}
 }
 async function save(payload,p){
  if(busy)return;busy=true;
  const out=node(p,'output','جارٍ الحفظ…');
  try{
   const res=await sbClient.rpc('bio_save',{payload});
   if(res.error||!res.data)throw Error();
   if(await refresh()){
    if(payload.kind==='جهاز'&&view==='1')lesson.replaceChildren();
    node(area,'output','تم الحفظ في قاعدة البيانات.')
   }
  }catch{out.textContent='تعذر الحفظ. تحقق من الصلاحية وحداثة النسخة ثم أعد المحاولة.'}
  finally{busy=false}
 }
 function fileLink(p,m){
  if(!/^data:(image\/(png|jpeg|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(m.file||''))return;
  if(m.file.startsWith('data:image')){const img=node(p,'img');img.alt=m.filename||'مرفق';img.src=m.file}
  const a=node(p,'a','تنزيل المرفق');a.href=m.file;a.download='biomed.'+m.file.split('/')[1].split(';')[0]
 }
 function compose(p,key,kind,old,seed={}){
  p.replaceChildren();const m=old?.meta||seed,priv=kind==='personal',section=['settings','section'].includes(kind);
  node(p,'h3',section?'إعدادات القسم':priv?'سجل خاص بالحساب':kind);
  const title=field(p,'العنوان',old?.title||seed.title),body=field(p,'المحتوى',old?.body||seed.body,'textarea'),inputs={};
  if(section){
   inputs.order=field(p,'الترتيب',m.order??(Number(key)||0),'number');inputs.icon=field(p,'رقم الأيقونة من 0 إلى 10',m.icon??(Number(key)||0),'number')
  }else{
   if(kind==='جهاز'){
    inputs.department=field(p,'قسم المستشفى',m.department||devices[0][0],[...new Set(devices.map(d=>d[0]))]);
    inputs.department.disabled=Number.isInteger(m.base);
    for(const [key,label] of Object.entries({parts:'المكونات',task:'المهمة الهندسية',fault:'وصف العطل',yes:'الإجابة الصحيحة',no:'الخيار الآخر'}))inputs[key]=field(p,label,m[key])
   }
   if(priv)inputs.category=field(p,'نوع السجل',m.category||'مادة',['الجامعة والقسم والمرحلة','مادة','محاضرة','جدول دراسي','امتحان','مهمة','نتيجة','تقرير فحص','تقرير تجربة','سيرة ذاتية','تقدم تعليمي']);
   for(const [k,t] of Object.entries({group:'الجامعة أو المسار',topic:'المجال أو المادة',level:'المستوى أو المرحلة',date:'التاريخ والوقت',source:'رابط المصدر المرخّص'}))inputs[k]=field(p,t,m[k],priv&&k==="date"&&!m[k]?"datetime-local":"text");
   if(priv)inputs.progress=field(p,'التقدم من 0 إلى 100',m.progress||0,'number');
   if(['سؤال','سيناريو'].includes(kind))for(const [k,t] of Object.entries({answer:'الإجابة الصحيحة',other:'البديل الخاطئ',reason:'التفسير العلمي'}))inputs[k]=field(p,t,m[k]);
   if(kind==='تجربة'){inputs.factor=field(p,'معامل التحويل الخطي',m.factor??1,'number');inputs.unit=field(p,'وحدة الناتج',m.unit)}
  }
  const upload=field(p,'صورة أو PDF مرخّص حتى 1 ميغابايت','','file');upload.accept='image/png,image/jpeg,image/webp,application/pdf';
  const remove=field(p,'إزالة المرفق القديم','','checkbox');
  button(p,'معاينة قبل الحفظ',async()=>{
   preview.replaceChildren();const meta={...m};delete meta.title;delete meta.body;
   for(const [k,v] of Object.entries(inputs))meta[k]=v.type==='number'?Number(v.value):v.value.trim();
   if(remove.checked){delete meta.file;delete meta.filename}
   const f=upload.files[0];
   try{
    if(!title.value.trim()||title.value.length>180||body.value.length>12000||meta.progress<0||meta.progress>100||meta.icon<0||meta.icon>10||meta.source&&!/^https:\/\//i.test(meta.source))throw Error();
    if(kind==='جهاز'&&(!body.value.trim()||!meta.parts||!meta.task||!meta.fault||!meta.yes||!meta.no||meta.yes===meta.no))throw Error();
    if(inputs.answer&&(!meta.answer||!meta.other||!meta.reason||meta.answer===meta.other||!meta.source))throw Error();
    if(['مرجع','كتاب','بحث','فرصة عمل','تدريب صيفي'].includes(kind)&&!meta.source)throw Error();
    if(f){
     if(f.size>1048576||!upload.accept.split(',').includes(f.type))throw Error();
     meta.file=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(f)});meta.filename=f.name
    }
   }catch{node(preview,'output','تحقق من العنوان والحقول ورابط المصدر HTTPS وحجم المرفق.');return}
   const state=priv?'private':kind==='report'||!editor()||old?.state==='pending'?'pending':'published';
   const row={...old,section:key,kind,title:title.value.trim(),body:body.value,meta,state};
   node(preview,'h3',row.title);node(preview,'p',row.body);fileLink(preview,meta);
   node(preview,'p',Object.keys(inputs).map(k=>meta[k]).filter(Boolean).join(' • '));
   button(preview,state==='pending'?'إرسال للمراجعة':priv?'حفظ خاص':'تأكيد النشر',()=>save(row,preview))
  });
  const preview=node(p,'div');p.oninput=()=>preview.replaceChildren()
 }
 function entry(p,row){
  const box=node(p,'details'),m=row.meta;
  node(box,'summary',row.title+' · '+(m.category||row.kind)+' · '+labels[row.state]);
  node(box,'p',[m.group,m.topic,m.level,m.date,m.progress!=null?m.progress+'%':''].filter(Boolean).join(' • '));
  node(box,'p',row.body);fileLink(box,m);
  if(/^https:\/\//i.test(m.source)){const a=node(box,'a','المصدر');a.href=m.source;a.target='_blank';a.rel='noopener noreferrer'}
  const bar=node(box,'div');bar.className='tiles';
  const change=state=>{if(state!=='trash'||confirm('نقل هذا العنصر إلى سلة المحذوفات؟'))return save({...row,state},box)};
  if(row.kind==='section'&&row.state==='published')button(bar,'استعراض القسم',()=>custom(row));
  if(row.state==='published'&&m.answer){
   const out=node(box,'output');
   for(const v of [m.answer,m.other].sort(()=>Math.random()-.5)){
    const b=button(bar,'',()=>{
     out.textContent=(v===m.answer?'إجابة صحيحة. ':'الإجابة الصحيحة هي '+m.answer+'. ')+m.reason;
     if(rank&&v===m.answer)button(out,'حفظ الإنجاز',()=>save({section:'5',kind:'personal',title:row.title,body:'اجتياز السؤال',meta:{category:'تقدم تعليمي',progress:100},state:'private'},box))
    });b.textContent=v;b.title=v;b.setAttribute('aria-label',v)
   }
  }
  if(row.kind==='تجربة'){
   const n=field(box,'قيمة الدخل',1,'number'),o=node(box,'output');n.oninput=()=>o.textContent=(Number(n.value)*Number(m.factor)).toFixed(3)+' '+m.unit;n.oninput()
  }
  const can=['settings','section'].includes(row.kind)?manager():editor();
  if(row.state==='private'||can&&['published','hidden'].includes(row.state)||row.author===uid&&['pending','rejected'].includes(row.state)&&row.kind!=='report')button(bar,'تعديل',()=>compose(box,row.section,row.kind,row));
  if(can&&['published','hidden','trash'].includes(row.state)){
   button(bar,row.state==='published'?'إخفاء':'استعادة',()=>change(row.state==='published'?'hidden':'published'));
   if(row.state!=='trash')button(bar,'نقل إلى السلة',()=>change('trash'))
  }
  if(review()&&row.state==='pending'&&row.author!==uid){
   if(row.kind!=='report')button(bar,'اعتماد ونشر',()=>change('published'));button(bar,'رفض أو إغلاق',()=>change('rejected'))
  }
  if(rank&&row.state==='published'&&row.section==='9'){
   button(bar,'تعليق',()=>compose(box,'9','تعليق',null,{parent:row.id,title:'رد على '+row.title}));
   button(bar,'إبلاغ',()=>compose(box,'9','report',null,{parent:row.id,title:'بلاغ عن '+row.title}))
  }
 }
 function mount(){
  area.replaceChildren();
  const key=view,i=Number(key),config=records.find(x=>x.section===key&&x.kind==='settings'&&x.state!=='trash');
  if(titles[i])q('h2').textContent=titles[i];
  if(config){q('.intro').textContent=config.body;fileLink(area,config.meta)}
  const bar=node(area,'div');bar.className='tiles';const panel=node(area,'div');
  if(manager()){
   if(i!==10&&i!==0&&titles[i])button(bar,'تخصيص القسم',()=>compose(panel,key,'settings',config,{title:titles[i],body:q('.intro').textContent}));
   button(bar,'قسم فرعي جديد',()=>compose(panel,key,'section'));
   if(i===10)button(bar,'قسم رئيسي جديد',()=>compose(panel,'root','section'))
  }
  if(rank&&i!==10){
   const options=(groups[i]||'مقال|مرجع|درس').split('|');
   button(bar,editor()?'إضافة محتوى':'مساهمة علمية',()=>{
    panel.replaceChildren();const pick=field(panel,'التصنيف',options[0],options),form=node(panel,'div');
    pick.onchange=()=>compose(form,key,pick.value);pick.onchange()
   });
   if([1,2,5,8].includes(i))button(bar,'سجل خاص',()=>compose(panel,'5','personal',null,{category:({1:'تقرير فحص',2:'تقرير تجربة',8:'سيرة ذاتية'})[i]}))
  }
  const rows=records.filter(x=>i===10&&review()?x.state!=='private':x.section===key&&x.kind!=='settings'&&(x.state!=='trash'||editor()));
  if(i===10&&rank==='owner'){
   node(area,'p','المحتوى '+rows.length+' • المراجعة '+rows.filter(x=>x.state==='pending').length+' • السلة '+rows.filter(x=>x.state==='trash').length);
   button(bar,'سجل الإدارة',async()=>{
    const r=await sbClient.from('bio_history').select('id,admin_name,operation,at_time').order('at_time',{ascending:false}).limit(100);
    panel.replaceChildren();if(r.error)return node(panel,'p','تعذر قراءة السجل');
    for(const x of r.data){
     const line=node(panel,'p',[x.admin_name,x.operation,new Date(x.at_time).toLocaleString('ar')].join(' • '));
     if(x.operation.startsWith('update:')&&x.operation!=='update:private')button(line,'استعادة النسخة السابقة',async()=>{
      if(!confirm('استعادة النسخة السابقة المعتمدة؟'))return;
      const r=await sbClient.rpc('bio_revert',{event_id:x.id});
      if(r.error||!r.data)node(line,'output','لا توجد نسخة قابلة للاستعادة.');else await refresh()
     })
    }
   })
  }
  if(i===5&&rank){
   const plans=rows.filter(x=>x.state==='private'&&x.meta.date&&Number.isFinite(Date.parse(x.meta.date))&&Number(x.meta.progress||0)<100).sort((a,b)=>Date.parse(a.meta.date)-Date.parse(b.meta.date));
   if(plans.length){
    const agenda=node(area,'details');agenda.open=true;node(agenda,'summary','جدولي • '+plans.length);
    for(const plan of plans){
     const when=Date.parse(plan.meta.date),delta=when-Date.now();
     const line=node(agenda,'p',(delta<0?'فات الموعد':delta<86400000?'خلال 24 ساعة':'قادم')+' · '+plan.title+' · '+new Date(when).toLocaleString('ar'));
     line.className='notice';
     button(line,'تم الإنجاز',()=>save({...plan,meta:{...plan.meta,progress:100}},line))
    }
   }
  }
  if(!rows.length)return;
  const search=field(area,'البحث بالعنوان أو الجامعة أو المجال'),filter=field(area,'التصنيف','الكل',['الكل',...new Set(rows.map(x=>x.meta.category||x.kind))]);
  const out=node(area,'div');
  search.oninput=filter.onchange=()=>{
   out.replaceChildren();
   rows.filter(x=>(filter.value==='الكل'||(x.meta.category||x.kind)===filter.value)&&[x.title,x.body,x.meta.group,x.meta.topic].join(' ').toLowerCase().includes(search.value.trim().toLowerCase())).sort((a,b)=>(a.meta.order||0)-(b.meta.order||0)).forEach(x=>entry(out,x))
  };filter.onchange()
 }
 page(0);refresh();
 if(typeof sbClient!=='undefined')sbClient?.auth?.onAuthStateChange?.((event)=>{
  if(!['SIGNED_OUT','SIGNED_IN','USER_UPDATED'].includes(event))return;
  generation++;records=[];rank=uid='';area.replaceChildren();lesson.replaceChildren();drawMenu();page(0);setTimeout(refresh,0)
 });

})();
