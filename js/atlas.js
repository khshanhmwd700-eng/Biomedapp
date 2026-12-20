// BIOMEDAPP • feature/biomedapp-expansion
(() => {
 const home=document.getElementById('homeSection');
 if(!home || document.getElementById('bioAtlas')) return;
 const titles='الرئيسية|المستشفى الافتراضي|المختبرات الهندسية|المكتبة العلمية|أكاديمية الطب الحياتي|حقيبة الطالب|شبكة الجامعات العربية|المشاريع والابتكارات|المركز المهني|المجتمع الأكاديمي|إدارة الموسوعة'.split('|');
 const devices=[
 ['الطوارئ','جهاز الشفط','يولّد فرق الضغط تدفقاً نحو خزان التجميع','مضخة، مرشح، خزان','قارن قراءة نموذج مغلق بالمرجع','يتراجع فرق الضغط عند تسريب تجريبي','وصلة الخزان','مؤقت العرض'],
 ['العمليات','مصباح العمليات','توزع عدسات متعددة الضوء لتقليل الظلال','مصابيح، عدسات، منظم تيار','ارسم خريطة الاستضاءة على سطح قياس','انخفاض إضاءة قطاع واحد','مجموعة مصابيح القطاع','مفتاح التغذية العام'],
 ['العناية المركزة','مضخة التسريب','تضغط بكرات متتابعة الأنبوب لدفع السائل','بكرات، محرك، حساس دوران','سجّل حجم سائل الاختبار مقابل الزمن','المحرك يدور والبكرات ثابتة','وصلة الحركة','لوحة الألوان'],
 ['الأشعة','كاشف الأشعة الرقمي','تحول مصفوفة الكاشف الطاقة إلى قيم رقمية','مصفوفة، دوائر قراءة، محول','حلل صورة اختبار محفوظة','خط مفقود في الموضع نفسه بكل الصور الخام','قناة قراءة الصف','حامل الشاشة'],
 ['القلب','مسجل هولتر','يخزن عينات الإشارة زمنياً للمراجعة','أقطاب، محول، ذاكرة','قارن الطوابع الزمنية بمرجع','كل القنوات سليمة لكن التوقيت ينجرف','ساعة التسجيل','الأقطاب'],
 ['المختبرات الطبية','المطياف الضوئي','يقارن شدة الضوء النافذ بشدة مرجعية','مصدر، مرشح، كاشف','راجع منحنى شدة مرجعي','الضوء يصل للكاشف دون إشارة خرج','الكاشف','حامل العينة'],
 ['غسيل الكلى','ميزان السوائل','يحوّل تشوه خلية الحمل إلى إشارة وزن','خلية حمل، مضخم، شاشة','قارن القراءات بكتل مرجعية','تتغير القراءة مع ثني كابل الحساس','كابل خلية الحمل','جرس التنبيه'],
 ['التعقيم','مسجل الحرارة','يحول إشارة المجس إلى سلسلة قياسات مؤرخة','مجس، ساعة، ذاكرة','راجع انتظام الفاصل الزمني','تظهر القراءة الآنية وتغيب الملفات','ذاكرة التسجيل','المجس'],
 ['الطوارئ','مراقب العلامات الحيوية','يلتقط إشارات متعددة ويعرض تغيرها مع الزمن','مجسات، مضخم، شاشة','قارن القنوات بمولد إشارات','فقد قناة واحدة','كابل القناة','الشاشة','demo-hospital-monitor'],
 ['العمليات','مضخة الحقن','يحوّل المحرك دورانه إلى حركة خطية للمكبس','محرك، لولب، حساس ضغط','سجّل انحراف الإزاحة على منصة اختبار','يدور المحرك دون انتقال الحركة','لولب النقل','البطارية'],
 ['العناية المركزة','جهاز التنفس','ينظم تدفق الغاز بالتغذية الراجعة','صمامات، حساس تدفق، متحكم','قارن قراءة التدفق بمرجع مختبري','المرجع يسجل تدفقاً والقراءة ثابتة عند الصفر','مسار قياس التدفق','إضاءة الشاشة'],
 ['الأشعة','جهاز الموجات فوق الصوتية','يحسب العمق من زمن عودة الصدى','مسبار، مستقبل، معالج','قارن صورة نموذج اختباري بالمرجع','شريط مفقود يتبع مسباراً بعينه','عناصر المسبار','ذاكرة الصور'],
 ['القلب','جهاز تخطيط القلب','يضخم فروق الجهد ويحولها إلى موجات رقمية','أقطاب، مضخم تفاضلي، محول رقمي','راجع شكل موجة اختبار معلومة','تشويش يتبع سلكاً عند تبديله','السلك','الطابعة'],
 ['المختبرات الطبية','جهاز الطرد المركزي','يفصل مكونات العينة باختلاف الترسيب أثناء الدوران','دوار، محرك، مقياس سرعة','قارن السرعة بمقياس مستقل','دوران ثابت وقراءة سرعة متقطعة','حساس السرعة','مؤقت الدورة'],
 ['غسيل الكلى','جهاز الغسيل الدموي','يتيح انتقال المذاب عبر غشاء شبه منفذ','مرشح، مضخات، حساس موصلية','راجع سجل قياسات محلول مرجعي','انحراف قراءة الموصلية وحدها','دائرة الموصلية','مؤشر الوقت'],
 ['التعقيم','المعقم البخاري','ينقل البخار المتكثف الحرارة إلى الحمولة','حجرة، سخان، مجسات','قارن سجل الحرارة بمرجع مستقل','السجل ثابت رغم تغير حرارة المرجع','قناة الحرارة','مفتاح الإضاءة']
 ];
 // Append only: saved edits refer to the original device indices.
 const sources=[
 ['WHO • مراقبة المريض ودعم التنفس','https://www.who.int/publications-detail-redirect/WHO-2019-nCoV-MedDev-TS-O2T.V2'],
 ['FDA • قياس التأكسج','https://www.fda.gov/consumers/consumer-updates/pulse-oximeter-basics'],
 ['WHO • أجهزة قياس الضغط','https://www.who.int/publications/i/item/9789240002654'],
 ['FDA • إزالة الرجفان','https://www.fda.gov/medical-devices/cardiovascular-devices/automated-external-defibrillators-aeds'],
 ['FDA • تقنيات ضخ السوائل','https://www.fda.gov/medical-devices/infusion-pumps/what-infusion-pump'],
 ['FDA • التصوير بالأشعة السينية','https://www.fda.gov/radiation-emitting-products/medical-imaging/medical-x-ray-imaging'],
 ['FDA • التصوير المقطعي','https://www.fda.gov/radiation-emitting-products/medical-x-ray-imaging/computed-tomography-ct'],
 ['FDA • الرنين المغناطيسي','https://www.fda.gov/radiation-emitting-products/medical-imaging/mri-magnetic-resonance-imaging'],
 ['FDA • الموجات فوق الصوتية','https://www.fda.gov/radiation-emitting-products/medical-imaging/ultrasound-imaging'],
 ['OpenStax • المجاهر','https://openstax.org/books/university-physics-volume-3/pages/2-8-microscopes-and-telescopes'],
 ['MedlinePlus • تعداد الدم','https://www.medlineplus.gov/lab-tests/complete-blood-count-cbc/'],
 ['NIDDK • الغسيل الدموي','https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/hemodialysis'],
 ['NCBI • منظومة التخدير','https://www.ncbi.nlm.nih.gov/sites/books/NBK572060/'],
 ['FDA • الجراحة الكهربائية','https://www.fda.gov/media/87995/download#page=28'],
 ['Merck • مكونات الأطراف','https://www.merckmanuals.com/en-ca/home/special-subjects/limb-prosthetics/prosthesis-parts'],
 ['MedlinePlus • تخطيط القلب','https://www.medlineplus.gov/ency/article/003868.htm'],
 ['WHO • برامج الصيانة','https://www.who.int/publications-detail-redirect/9789241501538'],
 ['OpenStax • قانون أوم','https://openstax.org/books/college-physics-2e/pages/20-2-ohms-law-resistance-and-simple-circuits'],
 ['OpenStax • القدرة والطاقة','https://openstax.org/books/college-physics/pages/20-4-electric-power-and-energy'],
 ['OpenStax • عزم القوة','https://openstax.org/books/university-physics-volume-1/pages/10-6-torque'],
 ['Analog Devices • أخذ العينات','https://www.analog.com/media/en/training-seminars/tutorials/MT-002.pdf'],
 ['Analog Devices • مرشح الترددات المنخفضة','https://www.analog.com/en/resources/glossary/low-pass-filter.html'],
 ['OpenStax • الموجات والصوت','https://openstax.org/books/college-physics/pages/17-section-summary']
 ];
 function cite(parent,n){
  const entry=sources[n];if(entry)node(parent,"p",entry[0]);
 }
 const sourceIndex={2:4,3:5,4:15,8:0,9:4,10:0,11:8,12:15,14:11};
 const additions=[
 ['الطوارئ','مقياس التأكسج النبضي','يقدّر تشبع الأكسجين من تغيّر امتصاص الضوء الأحمر وتحت الأحمر مع النبض، وتتأثر جودة الإشارة بالحركة.','باعث ثنائي الطول الموجي، كاشف ضوئي، مضخم، معالج','قارن منحنيي المحاكاة مع الحركة وبدونها.','لا يستجيب المسار الأحمر فقط مع سلامة المستقبل المشترك','قناة الباعث الأحمر','شاشة العرض',1,'demo-fingertip-oximeter'],
 ['العناية المركزة','جهاز قياس ضغط الدم الإلكتروني','يحلل التذبذبات المتراكبة على ضغط الكفّة ويقدّر ضغط الدم بخوارزمية الجهاز.','كفّة، مضخة وصمام، حساس ضغط، محول ومعالج','ميّز بين هبوط الضغط الحقيقي وانحراف قراءة الحساس باستخدام سجل مرجعي.','يبقى ضغط المرجع ثابتاً فيما تنجرف القراءة الرقمية','مسار القياس','تسرّب الكفّة',2],
 ['الطوارئ','مزيل الرجفان الخارجي الآلي','يحلل إشارة القلب ويضبط نقل الطاقة المخزنة وفق منطق الحماية في الجهاز.','أقطاب، تحليل الإشارة، وحدة تخزين الطاقة، دائرة إخراج','افصل بين مسار التحليل ومسار القدرة في مخطط الكتل فقط.','تعرض محاكاة الطاقة قيمة سليمة ولا تُقرأ إشارة التخطيط','قناة الإشارة','إضاءة الشاشة',3],
 ['الأشعة','جهاز الأشعة السينية','تختلف شدة الفوتونات الواصلة إلى الكاشف باختلاف توهين المواد، فتتكون صورة إسقاطية.','مولد، أنبوب، محدد حقل، كاشف، محطة عرض','قارن صورتين مؤرشفتين لمجسم اختبار دون تشغيل مصدر إشعاع.','الصورة المؤرشفة سليمة على محطة أخرى فقط','محطة العرض','أنبوب الأشعة',5],
 ['الأشعة','المفراس • CT','يجمع إسقاطات من زوايا مختلفة ويعيد بناء مقاطع تمثل توهين الأشعة في الحجم المصوّر.','منظومة دوران، مصدر وكواشف، نظام اقتناء، حاسوب إعادة بناء','قارن إعادة بناء البيانات نفسها بإعدادين وحدد أثر التنعيم.','تتغير حدة الحواف عند إعادة معالجة الملف نفسه','خوارزمية إعادة البناء','سرعة الطاولة',6],
 ['الأشعة','التصوير بالرنين المغناطيسي • MRI','تثير نبضات التردد الراديوي المغنطة وتشفّر تدرجات المجال الموضع، ثم تُعاد الصورة من الإشارة المستقبلة.','مغناطيس، تدرجات، ملفات إرسال واستقبال، إعادة بناء','تتبّع إشارة قناة واحدة في ملف تدريبي. لا تدخل بيئة المغناطيس.','يغيب خرج قناة واحدة في سجل الاستقبال مع بقاء القنوات الأخرى','مسار استقبال القناة','شاشة مشتركة',7],
 ['المختبرات الطبية','المجهر الضوئي','تكوّن العدسة الشيئية صورة مكبّرة تفحصها العينية. زيادة التكبير وحدها لا تضمن تحسن الاستبانة.','مصدر ضوء، مكثف، عدسة شيئية، عدسة عينية','احسب تكبير شيئية 40× وعينية 10× وقارنه بتكبير كل منهما.','تدور بقعة مع العينية وحدها في نموذج بصري','العينية','مصدر الضوء',9],
 ['المختبرات الطبية','محلل تعداد الدم • CBC','يعرض أعداد خلايا الدم ومؤشراتها. تختلف تقنيات القياس بين الطرز، ويعرض هذا التدريب مسار معالجة البيانات فقط.','وحدة قياس، معالجة رقمية، واجهة نتائج، اتصال بنظام المختبر','قارن رموز الحقول في سجل محاكاة مع تقرير العرض.','القيم المحلية مطابقة للمرجع لكن ترتيب الأعمدة يتبدل بعد التصدير','ربط حقول التصدير','مصدر تغذية الشاشة',10],
 ['العمليات','محطة التخدير','تجمع منظومة توصيل الغازات ودائرة التنفس والمراقبة في محطة ذات مسارات مستقلة للتحكم والإنذار.','وحدة إمداد، تنظيم تدفق، دائرة تنفس، مراقبة وإنذارات','تتبّع مسار إنذار افتراضي من الحساس حتى واجهة العرض.','يسجل النظام التنبيه وتعرضه الشاشة دون صوت في المحاكاة','مسار التنبيه الصوتي','قناة القياس',12],
 ['العمليات','جهاز الجراحة الكهربائية • الكي','يولّد تياراً عالي التردد لتأثير حراري موضعي. يختلف مسار الرجوع بين التكوينين الأحادي والثنائي.','مولد تردد عال، دائرة تحكم، ملحقات إخراج، مراقبة','قارن مخططي مسار التيار دون تشغيل مولد حقيقي.','يبقى سجل الاستشعار سليماً لكن أمر التنشيط لا يظهر في سجل المدخلات','مسار أمر التحكم','عرض الاستطاعة',13],
 ['التأهيل','طرف علوي صناعي','ينقل التجويف الحركة والحمل إلى الطرف، وقد يعتمد فتح اليد على كابل ميكانيكي أو إشارة عضلية معالجة.','تجويف، تعليق، وحدة تحكم، أداة نهائية','ارسم مسار التحكم وقارن استجابة النموذج عند تغيير الكسب.','تصل إشارة الأمر للمحرك ويدور محوره دون تحرك الأصابع','ناقل الحركة','حساس الأمر',14],
 ['التأهيل','طرف سفلي صناعي','تنقل البنية الحمل من التجويف إلى القدم. يعتمد وجود وحدة الركبة على مستوى البتر.','تجويف، تعليق، وصلات، قدم','قارن عزم حمل افتراضي عند تغيير ذراع القوة بنفس المقدار.','تتغير الزاوية بين علامتين على وصلة واحدة تحت الحمل الافتراضي','ثبات الوصلة','حساس نبض خارجي',14],
 ['ورشة الهندسة الطبية','منصة قياس المقاومة','تحسب المقاومة من نسبة الجهد إلى التيار ضمن النموذج الأومي المثالي.','مصدر اختبار، مقاومة مرجعية، قياس جهد وتيار','قارن القراءة عند قيمتين معلومتين ثم احسب الخطأ النسبي.','يتضاعف الجهد المقروء وحده فيما لا يتغير المرجع','معامل قناة الجهد','وحدة عرض الزمن',17]
 ];
 for(const item of additions){sourceIndex[devices.length]=item[8];const entry=item.slice(0,8);if(item[9])entry.push(item[9]);devices.push(entry)}
 const ward=x=>({'الأشعة':'التصوير الطبي','القلب':'العناية المركزة','التعقيم':'ورشة الهندسة الطبية'})[x]||x;
 const exercises=[
 ['دورية الإشارة','التردد بالهرتز','T = 1/f','ms',x=>1000/x,'ضاعف التردد. لماذا ينخفض زمن الدورة إلى النصف؟',22],
 ['طول الموجة','التردد بالكيلوهرتز','λ = c/f • c = 1500 m/s','m',x=>1.5/x,'قارن ترددين في الوسط نفسه. ما الذي يبقى ثابتاً؟',22],
 ['حجم تسجيل أحادي القناة','مدة التسجيل بالثواني','500 sample/s × 2 byte/sample × t','byte',x=>1000*x,'احسب الحجم لقناتين دون ضغط ثم قارن.',20],
 ['التردد الظاهري بعد أخذ العينات','تردد الدخل بالهرتز','fs = 80 Hz • |f − round(f/fs) × fs|','Hz',x=>Math.abs(x-Math.round(x/80)*80),'قارن 30 و50 هرتز وفسّر فقدان التمييز.',20],
 ['طاقة حمل ثابت','زمن التشغيل بالدقائق','E = 2 W × t','J',x=>120*x,'قارن الطاقة عند مضاعفة الزمن مع ثبات القدرة.',18],
 ['مقاومتان على التوازي','المقاومة الثانية بالكيلو أوم','R = 10R₂ / (10 + R₂)','kΩ',x=>10*x/(10+x),'اختبر مقاومتين متساويتين. هل تقل النتيجة عن كل منهما؟',17],
 ['التكبير البصري','تكبير العدسة الشيئية','M = 10 × Mobj','×',x=>10*x,'ثبّت العينية عند 10 ثم قارن 4 و40. ميّز التكبير عن الاستبانة.',9],
 ['اتزان رافعة','ذراع الحمل بالسنتيمتر','F × 0.2 m = 20 N × d','N',x=>x,'حدّد متى تساوي القوة المطلوبة وزن الحمل، مع إهمال الاحتكاك.',19]
 ];

 const projectRefs=["https://openstax.org/books/physics/pages/6-key-equations","https://www.analog.com/media/en/technical-documentation/technical-articles/ECG-EEG-EMG_FINAL.pdf","https://scikit-learn.org/stable/modules/neighbors.html","https://scikit-image.org/docs/stable/auto_examples/color_exposure/plot_equalize.html","https://physionet.org/content/mitdb/1.0.0/","https://docs.arduino.cc/built-in-examples/analog/Calibration/"];
 const briefs=[
 ['قياس نبض القلب','حوّل الزمن بين قمتين إلى معدل في الدقيقة.','حساس ضوئي ← مؤقت ← عرض المعدل','الفاصل بالملّي ثانية',800,100,3000,x=>60000/x,'نبضة/دقيقة','جرّب 1000 ثم 500. يجب أن يتضاعف المعدل من 60 إلى 120. ناقش أثر قمة إضافية.',4],
 ['قياس درجة حرارة الجسم','عاير مقياساً خطياً افتراضياً من نقطتي مرجع، دون قياس شخص.','حساس تجريبي ← محول رقمي ← تعويض الإزاحة','قراءة المحول',400,200,600,x=>30+(x-200)*10/400,'°C','اضبط الطرفين 200 و600 عند 30 و40. تحقّق أن نقطة المنتصف 35، ثم ناقش اللاخطية.',5],
 ['مراقبة وضعية الجلوس','استخرج زاوية ميل نموذج ساكن من مركبتي التسارع.','مقياس تسارع ← حساب زاوية ← مؤشر','المركبة الأفقية نسبة إلى الرأسية بالمئة',100,-200,200,x=>Math.atan2(x,100)*180/Math.PI,'درجة','اختبر الصفر ثم 100 و−100. يجب أن تتغير إشارة الزاوية مع الاتجاه. افصل الحركة عن الميل.',0],
 ['صندوق التذكير بالأدوية','احسب زمن الانتظار لموعد افتراضي يتكرر يومياً دون اقتراح علاج.','ساعة ← مقارنة بالموعد 08:00 ← ضوء','الدقائق منذ منتصف الليل',465,0,1439,x=>(480-x+1440)%1440,'دقيقة','اختبر 479 و480 و481. توقّع 1 ثم 0 ثم 1439. وثّق سلوك عبور منتصف الليل.',5],
 ['إنذار انخفاض المحلول','قدّر مقدار السائل في وعاء اختبار من الكتلة بعد التصفير.','خلية حمل ← طرح وزن الوعاء ← مقارنة','الكتلة الكلية بالغرام',150,50,550,x=>x-50,'مل ماء تقريباً','استخدم وعاءً افتراضياً كتلته 50 غراماً وكثافة 1 غ/مل. جرّب 75 ثم 100 وسجّل متى ينخفض المتبقي عن 30 مل.',5],
 ['قياس التأكسج الضوئي','حلّل نسبة المركبة المتغيرة إلى الثابتة في قناتين، دون تحويلها إلى تشبع سريري.','باعثان ← ملتقط ضوئي ← نسبة النسب','سعة الأحمر، وحدة نسبية',12,1,40,x=>(x/1000)/(20/800),'R','ثبّت الأحمر المستمر عند 1000 وتحت الأحمر عند 20 و800. تحقق من R=1 عند 25. لا تستنتج SpO₂ دون معايرة.',5],
 ['قفاز ترجمة لغة الإشارة','اختبر فصل وضعيتين لإصبع واحد بوصفه خطوة قبل بناء معجم حركات.','مجس انحناء ← تطبيع ← فئة وضعية','قراءة المجس',480,200,800,x=>x>=500?'منثنٍ':'ممدود','','عاير المدى بين 200 و800 ثم اختبر 499 و500. وضّح سبب الحاجة إلى عدة أصابع ومعلومات الحركة لترجمة إشارة كاملة.',5],
 ['يد صناعية تتحكم بها الحساسات','حوّل إشارة قبض نسبية إلى زاوية محدودة.','مجس ضغط ← متحكم ← محرك افتراضي','إشارة القبض بالمئة',50,0,100,x=>Math.min(75,x*0.9),'درجة','ارفع الدخل تدريجياً من الصفر وخطّط الاستجابة. عند 100 تبقى الزاوية 75 بسبب قيد النموذج.',5],
 ['مراقبة المريض عن بُعد','قيّم موثوقية نقل قياسات صناعية من دون بيانات أشخاص.','مولّد قياسات ← قناة اتصال ← عدّاد فقد','عدد الحزم الواصلة من أصل 200',194,0,200,x=>100*(200-x)/200,'% فقد','قارن 200 و190 حزمة. يجب أن ينتقل الفقد من صفر إلى 5%. صمّم حقلاً لتمييز الحزم المعادة.',5],
 ['تحليل إشارات ECG','قارن متوسط ثلاث عينات بالعينة الوسطى لاكتشاف أثر التنعيم على قمة افتراضية.','إشارة رقمية ← مرشح متوسط ← مقارنة القمة','العينة الوسطى بالميكروفولت',900,-500,1500,x=>(100+x+200)/3,'µV','ثبّت الجوار عند 100 و200. مع 900 يعطي المرشح 400. ناقش انخفاض القمة وتأثير طول النافذة.',4],
 ['التحكم بالأطراف بإشارات EMG','حوّل غلاف إشارة عضلية مسجلة إلى أمر تحكم محدود.','غلاف رقمي ← طرح خط الأساس ← تشبع الأمر','غلاف الإشارة بوحدة نسبية',55,0,150,x=>Math.min(100,Math.max(0,x-10)),'%','اختبر 5 و60 و130. توقّع 0 و50 و100. هذا تدريب على معالجة إشارات مسجلة فقط.',1],
 ['تحليل المشي والحركة','احسب متوسط سرعة جسم على مسار افتراضي طوله ستة أمتار.','علامتا موقع ← فرق زمني ← سرعة','مدة العبور بعُشر الثانية',60,10,200,x=>60/x,'م/ث','قارن 60 و120. توقّع 1 و0.5 م/ث. فسّر لماذا لا يكشف المتوسط وحده عدم تماثل الخطوات.',0],
 ['معالجة الصور الطبية','وسّع تباين شدّة بكسل في صورة تعليمية ضمن نافذة 40 إلى 200.','بكسل ← قص القيم ← إعادة تدريج','شدة البكسل',120,0,255,x=>Math.round(255*Math.max(0,Math.min(1,(x-40)/160))),'من 255','اختبر 40 و120 و200. توقّع 0 و128 و255. حدّد القيم التي فقدت الفروق بعد القص.',3],
 ['تصنيف الصور الطبية بالتعلّم الآلي','صنّف سطوع رقعة افتراضية بأقرب جار. لا يصنّف النموذج أمراضاً.','متوسط البكسلات ← مسافة ← فئة','متوسط الشدة',80,0,255,x=>Math.abs(x-50)<=Math.abs(x-190)?'منخفضة':'مرتفعة','','استعمل مرجعين 50 و190. اختبر التعادل عند 120 ثم 121. افصل مجموعة الاختبار عن التدريب في التطبيق الموسّع.',2],
 ['روبوت إعادة التأهيل','احسب عزم نموذج مفصل افتراضي تحت حمل عمودي، من دون تحريكه على شخص.','قوة ← ذراع 0.25 م ← عزم مفصل','القوة بالنيوتن',20,0,80,x=>0.25*x,'N·m','اختبر 20 و40. توقّع 5 و10 نيوتن متر. قارن ذلك بحالة اتجاه القوة الموازي للذراع.',0]
 ];
 function workshop(){
  show('<h3>مشاريع تدريبية • محاكاة برمجية</h3><p>لا تمثل أعمالاً مقدّمة من طلاب أو أجهزة معتمدة. تشغيل الكود هنا لا يتطلب شراء مكوّنات. تكلفة البناء المادي تحتاج عروض أسعار محلية.</p>');
  const pick=field(lesson,'اختر المشروع',briefs[0][0],briefs.map(x=>x[0])),panel=node(lesson,'section');
  pick.onchange=()=>{
   panel.replaceChildren();
   const i=pick.selectedIndex,[title,goal,flow,label,start,min,max,fn,unit,exercise,ref]=briefs[i];
   node(panel,'h3',title+' • '+['مبتدئ','متوسط','متقدم'][Math.floor(i/5)]);
   node(panel,'p',goal);node(panel,'strong','مخطط الإشارة والمكونات');node(panel,'p',flow);
   node(panel,'p','١. حدّد المدخل والمخرج. ٢. غيّر المدخل وقارن النتيجة بحساب يدوي. ٣. اختبر الحالات التالية ودوّن الفرق.');
   node(panel,'p',exercise);
   const x=field(panel,label,start,'range');x.min=min;x.max=max;x.value=start;
   const out=node(panel,'output');out.setAttribute('aria-live','polite');
   const code=node(panel,'pre');code.dir='ltr';code.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';
   x.oninput=()=>{const v=fn(Number(x.value));out.textContent=x.value+' ← '+(typeof v==='number'?Number(v.toFixed(4)):v)+' '+unit;code.textContent='const model = '+fn.toString()+';\nconsole.log(model('+x.value+'));'};
   x.oninput();
   node(panel,'p',['OpenStax • الحركة','Analog Devices • الأقطاب','scikit-learn • أقرب الجيران','scikit-image • التباين','PhysioNet • تخطيط القلب','Arduino • معايرة المدخلات'][ref]);
   if(i===5)cite(panel,1);if([7,10].includes(i))cite(panel,14)
  };pick.onchange()
 }
 function assembly(){
  show('<h3>تجميع وظيفي افتراضي</h3><p>مقارنة تعليمية بين خمس بنيات. لا يُستخدم النموذج لاختيار طرف لشخص أو لتقدير سعر منتج تجاري.</p>');
  const options=['يد ميكانيكية بكابل','يد بتحكم عضلي','طرف علوي بمرفق ميكانيكي','طرف تحت الركبة','طرف فوق الركبة'];
  const list=field(lesson,'البنية',options[0],options),panel=node(lesson,'section');
  list.onchange=()=>{
   panel.replaceChildren();
   const i=list.selectedIndex;
   const parts=[['التجويف','واجهة توزيع الحمل'],['التعليق','تثبيت الطرف بالنسبة للتجويف']];
   if(i===1)parts.push(['أقطاب ووحدة معالجة','تحويل الإشارة العضلية إلى أمر'],['بطارية ومحرك','تحويل الطاقة إلى حركة']);
   if(i===2)parts.push(['مرفق','تغيير وضع الساعد']);
   if(i===0||i===2)parts.push(['كابل','نقل الشد الميكانيكي']);
   if(i===4)parts.push(['ركبة صناعية','تنظيم الثني والمد في نموذج المشي']);
   if(i>=3)parts.push(['وصلة بنيوية','نقل الحمل إلى القدم']);
   parts.push(i<3?['أداة نهائية','تنفيذ القبض والإفلات']:['قدم صناعية','نقل الحمل إلى الأرض']);
   const total=node(panel,'output'),prices=[],selected=[];
   const sum=()=>{const used=selected.map((x,j)=>x.checked?prices[j]:null).filter(Boolean);
    total.textContent='المكونات المختارة '+used.length+' / '+parts.length+' • '+(!used.length||used.some(x=>!x.value||!x.validity.valid)?'أدخل أسعار المكونات المختارة بالدينار العراقي لتقدير المجموع':'المجموع التقديري '+used.reduce((v,x)=>v+Number(x.value),0).toLocaleString('ar-IQ')+' د.ع')};
   for(const [part,job] of parts){
    const box=field(panel,'إضافة '+part+' • '+job,'','checkbox'),price=field(panel,'سعر '+part+' (د.ع)','','number');
    price.min=0;price.max=1000000000;price.disabled=true;box.onchange=()=>{price.disabled=!box.checked;sum()};price.oninput=sum;prices.push(price);selected.push(box)
   }
   sum();cite(panel,14)
  };list.onchange()
 }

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
 #bioAtlas #bioArchive{padding:clamp(10px,2vw,16px);border:1px solid var(--edge);border-radius:14px;margin:0 0 14px;background:var(--surface);color:var(--ink)}
 #bioAtlas #bioArchive[hidden]{display:none!important}
 #bioArchiveReturn[hidden]{display:none!important}
 #bioAtlas #bioArchive h3{scroll-margin-top:90px;margin:0 0 6px}
 #bioAtlas #bioArchive p{margin:0 0 10px}
 #mainRoutes{display:grid;gap:5px;padding:8px}
 #mainRoutes button{display:flex;align-items:center;gap:10px;border:0;border-radius:10px;background:#102b4b;color:white;padding:12px;min-height:46px;text-align:start;font:inherit;cursor:pointer}
 #mainRoutes button[aria-current=true]{background:#08645f;box-shadow:inset -4px 0 #f4c469}
 #mainRoutes svg{width:21px;height:21px;fill:none;stroke:currentColor}
 #atlasSearch{grid-column:1/-1;position:relative;margin:8px 0}
 #atlasSearch input{font:inherit;border:1px solid #8196ac;border-radius:15px;background:white;color:#102b4b;padding:12px 16px;width:100%;box-sizing:border-box}
 #atlasSearch div:not(:empty){display:grid;gap:5px;max-height:45vh;overflow:auto;padding:8px}
 #atlasSearch button{background:#ebf5fa;color:#12395a;padding:12px;border:0;text-align:start;font:inherit;border-radius:10px;cursor:pointer}
 .dark-mode #atlasSearch :is(input,button){background:#102b4b;color:white}
 #bioAtlas .tiles button small{padding:2px 7px;background:#08645f;color:white;border-radius:14px}
 #bioAtlas .tiles button[hidden]{display:none!important}
 #drawerBackdrop .drawer{overflow-y:auto;overscroll-behavior:contain}
 #drawerBackdrop .drawer>details{padding:12px;flex-shrink:0}
 #mainRoutes{flex-shrink:0}
 #bioAtlas{scroll-margin-top:130px}

 #homeSection[data-atlas-ready]>:is(.legacy-home-promo,.team-pulse-card,.home-top-bar,.global-search-box,.bottom-overview-bar,.sync-status-line){display:none!important}
 #homeSection[data-atlas-ready]:not([data-show-classic-welcome])>#smartWelcomeBanner{display:none!important}
 #bioAtlas .bioArchiveCreditEntry{font-size:.85rem;margin-top:12px}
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
#newUserRedPromoBanner,#homeSection[data-atlas-page]>.home-top-bar,#guestTeamJoinOverlay{display:none!important}
 #bioAtlas .studio details summary{line-height:1.7;padding:7px 0;overflow-wrap:anywhere}
 #bioAtlas .studio :is(button,summary),#bioWelcome button{min-height:46px}
 #bioAtlas .studio input[type=checkbox]{width:20px;height:20px;vertical-align:middle}
 #bioAtlas .studio output{padding:8px 0}
 #bioAtlas .studio .tiles button{justify-content:center;text-align:center}
 #bioAtlas .studio .tiles button:disabled{opacity:.58;cursor:wait}
 #bioAtlas .studio :is(input,select,textarea){max-width:100%}
 #bioAtlas .studio details[open]{border-inline-start:3px solid var(--aqua)}
 #bioWelcome{box-sizing:border-box;width:min(470px,94vw);max-height:90dvh;overflow:auto;overscroll-behavior:contain;border:1px solid #bfd9df;border-radius:24px;padding:clamp(20px,4vw,34px);margin:auto;background:linear-gradient(150deg,#dcf5f1,transparent 210px),#fff;color:#102b4b;font:inherit;text-align:right;line-height:1.85;box-shadow:0 26px 90px #061a3840;overflow-wrap:anywhere}
 #bioWelcome::backdrop{background:linear-gradient(130deg,#081b38eb,#073e50c9);backdrop-filter:blur(7px)}
 #bioWelcome>b{display:flex;align-items:center;gap:10px;font-size:14px;letter-spacing:3px;color:#096e6a}
 #bioWelcome>b svg{width:42px}
 #bioWelcome .bioBadge{display:grid;place-items:center;background:#102b4b;color:#f1d5a0;border-radius:19px;width:66px;height:66px;margin:24px 0 16px}
 #bioWelcome .bioBadge svg{width:34px}
 #bioWelcome h2{font-size:clamp(22px,4vw,29px);line-height:1.45;outline:0;margin:0;color:inherit}
 #bioWelcome p{font-size:16px;margin:12px 0 16px;color:#415d72}
 #bioWelcome progress{display:block;width:100%;height:8px;accent-color:#08766e}
 #bioWelcome .bioActions,#bioAtlas .bioTools{display:flex;gap:9px;flex-wrap:wrap;margin-top:16px}
 #bioWelcome button,#bioAtlas .bioTools button{display:flex;justify-content:center;align-items:center;font:inherit;font-size:14px;font-weight:700;min-height:46px;border-radius:13px;border:1px solid #c6dce3;color:#123857;background:#fff;cursor:pointer;padding:10px 15px;overflow-wrap:anywhere}
 #bioWelcome button{flex:1 1 120px}
 #bioWelcome button:first-child{background:#08736d;border-color:#08736d;color:white;flex-basis:100%}
 #bioWelcome button:hover,#bioAtlas .bioTools button:hover{box-shadow:0 3px 9px #08736d22;border-color:#08736d}
 #bioWelcome button:focus-visible{outline:3px solid #bc903b;outline-offset:2px}
 #bioWelcome input,#bioWelcome output{display:block;max-width:100%;margin:15px 0}
 #bioAtlas .bioTools{margin:0 0 10px;float:left}
 #bioAtlas article h2{clear:both}
 .dark-mode #bioWelcome{background:#102742;color:#f5faff}
 .dark-mode #bioWelcome :is(p,b){color:#bde9e4}
 @media(max-width:850px){#bioAtlas .bioTools{float:none;margin:12px 0}#bioAtlas .bioTools button{flex:1;padding:7px}}


 #bioAtlas:not(.dark-mode) article>b{color:var(--brandChoice)}
 body:not(.dark-mode) #bioAtlas nav button[aria-current=true],body:not(.dark-mode) #bioAtlas article button[data-primary]{background:var(--brandChoice)!important}
 #bioAtlas .ownerPanel{background:var(--surface);padding:clamp(12px,2vw,22px);border:1px solid var(--edge);border-top:4px solid #c4a263;border-radius:16px;margin:14px 0}
 #bioAtlas .ownerPanel small{color:var(--aqua);font-weight:700;letter-spacing:1.4px}
 #bioAtlas .ownerPanel .rightsGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:8px}
 #bioAtlas .ownerPanel button{margin-block:5px}
 #bioAtlas .ownerPanel select{width:100%;max-width:100%;min-height:45px}
 #bioAtlas .ownerPanel label{font-weight:600}
 #bioAtlas .ownerPanel :is(button,select){overflow-wrap:anywhere}

 #bioAtlas .classPreview{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr));gap:12px;list-style:none;padding:0;margin:14px 0}
 #bioAtlas .classPreview li{border:1px solid var(--edge);background:var(--surface);display:flex;align-items:center;padding:17px 14px;gap:12px;border-radius:16px;min-height:94px;box-shadow:0 4px 15px #10243a08}
 #bioAtlas .classPreview li>div:first-child{background:var(--tint);color:var(--aqua);border-radius:13px;padding:10px;display:grid;place-items:center}
 #bioAtlas .classPreview small{display:block;color:var(--bio-gold);font-weight:600;font-size:13px}
 #bioAtlas .classPreview strong{font-size:15px;color:var(--ink)}
 #bioAtlas .classPreview svg{width:23px;height:23px}
 #bioAtlas nav button:last-child span{unicode-bidi:plaintext;line-height:1.65}
  #appRoot .top-header, html body .top-header{background:#0d2744!important;border-bottom:1px solid #42627b;color:#f0f7fb}
 html body .top-header .brand-title{color:#f0f7fb!important}
 html body .top-header .brand-sub{color:#c3d6e4!important}
 html body .top-header :is(.header-account-btn,.header-nav-btn){color:#f4fbff!important;border:1px solid #5b7589}
 #bioAtlas .bioHero{isolation:isolate;position:relative;direction:rtl;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);min-height:clamp(230px,29vw,370px);margin:0 0 17px;overflow:hidden;border:1px solid #365571;border-radius:21px;background:#102944;color:#f4fbff;box-shadow:0 12px 26px #122b4322}
 #bioAtlas .bioHero[hidden],#bioAtlas .bioHeroActions button[hidden]{display:none!important}
 #bioAtlas .bioHeroCopy{position:relative;z-index:1;align-content:center;padding:clamp(18px,4vw,42px);background:linear-gradient(270deg,#102944 60%,#102944cc)}
 #bioAtlas .bioHero small{display:block;font-size:.79rem;color:#f2d296;font-weight:750;letter-spacing:.03em}
 #bioAtlas .bioHero h3{color:#f7fcff;font-size:clamp(1.6rem,3.2vw,2.82rem);margin:4px 0 8px;line-height:1.24}
 #bioAtlas .bioHero p{color:#d4e9ef;margin:0 0 14px;font-size:clamp(.85rem,1.4vw,1rem);line-height:1.7}
 #bioAtlas .bioHeroArt{display:block;position:absolute;inset-block:0;left:0;width:56%;height:100%;opacity:.85;object-fit:cover}
 #bioAtlas .bioHeroPhoto{object-position:left center}
 #bioAtlas article .bioHeroActions button:not(:disabled){background:#e6c889!important;color:#13283d!important;border-color:#eacb89;justify-content:center;min-height:44px}
 #bioAtlas article>.bioDashboard{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
 #bioAtlas article>.bioDashboard button{align-items:flex-start;flex-direction:column;justify-content:space-between;gap:8px;min-height:106px;padding:13px;background:linear-gradient(140deg,#153858,#102540)!important;color:#f3fbff!important;border-color:#31536d;box-shadow:0 6px 12px #0f213220}
 #bioAtlas article>.bioDashboard button:hover{border-color:#d6b677;box-shadow:0 8px 18px #0f213242}
 #bioAtlas article>.bioDashboard button:after{content:none}
 #bioAtlas article>.bioDashboard button svg{color:#f0d09b;background:#ffffff17;width:37px;height:37px;padding:8px}
 #bioAtlas article>.bioDashboard button span{line-height:1.45}
 @media(min-width:1460px){#bioAtlas article>.bioDashboard{grid-template-columns:repeat(5,minmax(0,1fr))}}
 @media(max-width:690px){#bioAtlas article>.bioDashboard{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#bioAtlas .bioHero{display:block;min-height:0}#bioAtlas .bioHeroCopy{padding:15px 13px;background:linear-gradient(270deg,#102944f7 18%,#102944e8 57%,#102944a8)}#bioAtlas .bioHeroArt{width:92%;opacity:.6}#bioAtlas article>.bioDashboard button{padding:10px;min-height:91px}}
 @media(max-width:355px){#bioAtlas .bioHeroActions button{width:100%}#bioAtlas article>.bioDashboard button{padding:8px}}
 #bioAtlas .bioSectionArt{display:grid;grid-template-columns:minmax(96px,27%) minmax(0,1fr);align-items:center;gap:clamp(10px,2.5vw,20px);padding:10px 12px;margin:3px 0 15px;border:1px solid #7995a363;border-radius:16px}
 #bioAtlas .bioSectionArt[hidden]{display:none!important}
 #bioAtlas .bioSectionArt img{display:block;width:100%;height:auto;border-radius:9px}
 #bioAtlas .bioSectionArt .intro{margin:0}
 #bioAtlas .tiles.bioIllustratedCatalogue{grid-template-columns:repeat(auto-fit,minmax(min(100%,195px),1fr))}
 #bioAtlas article>.tiles .bioDeviceCard{display:grid;gap:8px;overflow:hidden;padding:0 0 12px;min-width:0;align-content:start;justify-content:stretch}
 #bioAtlas article>.tiles .bioDeviceCard:after{content:none}
 #bioAtlas .bioDeviceCard>span,#bioAtlas .bioDeviceCard>small,#bioAtlas .bioDeviceCard>p{margin:0 12px}
 #bioAtlas .bioDeviceCard>span{font-weight:800;font-size:1rem}
 #bioAtlas .bioDeviceCard>p{font-weight:400;font-size:.92rem;line-height:1.65}
 #bioAtlas .bioDeviceCard>small{width:fit-content}
 #bioAtlas .bioType{color:#17364b;background:#e7eff2;font-size:.76rem;justify-self:start}
 #bioAtlas .bioPhotoCredit{font-weight:400;font-size:.88rem;color:inherit}
 #bioAtlas .bioPhotoCredit a{color:inherit;text-decoration:underline;text-underline-offset:3px}
 #bioAtlas .bioSectionArt>.bioPhotoCredit{grid-column:1/-1}
 #bioAtlas .bioReferencePhoto{object-fit:contain;background:#e6edf1}
 .dark-mode #bioAtlas .bioReferencePhoto{background:#142436}
 #bioAtlas .bioDevicePhoto{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:contain;background:#152d49}
 #bioAtlas .bioDeviceCard .bioImageBlank{display:grid;place-items:center;font-size:.85rem;color:#fff}
 #bioAtlas .bioDeviceFigure{margin:8px 0 14px;max-width:610px}
 #bioAtlas .bioDeviceFigure .bioDevicePhoto{border-radius:13px}
 #bioAtlas .bioDeviceFigure figcaption{font-size:.88rem;margin-top:5px}
 #bioAtlas article>.bioDashboard .bioHomeCard{padding:0 0 10px;justify-content:flex-start;overflow:hidden;min-height:0}
 #bioAtlas .bioHomeCard img{width:100%;height:auto;aspect-ratio:2.25;object-fit:cover}
 #bioAtlas .bioHomeCard span{padding:0 10px}
 #bioAtlas .bioHomeCard small{padding:0 10px;color:#dceaf1;font-size:.86rem;font-weight:400;line-height:1.45}
 @media(max-width:415px){#bioAtlas .tiles.bioIllustratedCatalogue{grid-template-columns:1fr}}
 /* Navigation hierarchy and a shared visual rhythm for the public Atlas. */
 #bioAtlas .bioNavLabel,#mainRoutes .bioNavLabel{display:block;margin:15px 3px 5px;padding-inline:8px;color:#edcb90;font-size:.73rem;font-weight:800;letter-spacing:.035em}
 #bioAtlas nav.narrow .bioNavLabel{display:none}
 #bioAtlas nav button[data-route]{margin-block:3px;padding:9px 11px}
 #bioAtlas nav button[data-route="0"],#mainRoutes button[data-route="0"]{margin-block-end:8px}
 #bioAtlas nav button[aria-current="true"],#mainRoutes button[aria-current="true"]{box-shadow:inset -3px 0 #e0b96d;border-color:#bb9a573F}
 #bioAtlas .tiles .bioShelfLabel{grid-column:1/-1;display:flex;align-items:center;gap:10px;margin:16px 0 2px;color:var(--ink);font-size:clamp(.98rem,1.6vw,1.16rem);font-weight:850;line-height:1.5;scroll-margin-top:104px}
 #bioAtlas .tiles .bioShelfLabel:after{content:'';height:1px;min-width:10px;flex:1;background:linear-gradient(270deg,#c5a468,transparent)}
 #bioAtlas article>.bioDashboard button{min-width:0;min-height:116px;justify-content:flex-start;padding:13px;border-radius:16px}
 #bioAtlas article>.bioDashboard .bioHomeCard{min-height:116px}
 #bioAtlas article>.bioDashboard .bioHomeCard:not(:has(img)){padding:12px}
 #bioAtlas article>.bioDashboard button span{font-size:clamp(.89rem,1.4vw,1rem);font-weight:850;line-height:1.5}
 #bioAtlas article>.bioDashboard small{display:block;width:auto;padding:0;background:none;border-radius:0;font-size:.76rem;line-height:1.55;color:#deebf4}
 #bioAtlas .bioHomeCard:has(img) small{padding-inline:10px}
 #bioAtlas .bioHeroCopy .bioHeroActions{margin-top:14px}
 #homeSection[data-atlas-page]>.global-search-box,#homeSection[data-atlas-page="0"] #bioAtlas .toolFind{display:none!important}
 #atlasSearch input{min-height:48px;font-size:16px}
 #atlasSearch button:focus-visible{outline:3px solid #b5893b;outline-offset:2px}
 #bioAtlas article>.bioDashboard button:focus-visible,#mainRoutes button:focus-visible{outline:3px solid #e5a942;outline-offset:3px}
 #mainRoutes{gap:4px;padding:10px 9px;background:linear-gradient(150deg,#112c4e,#0b203b);border:1px solid #2f4962;border-radius:15px}
 #mainRoutes .bioNavLabel{margin-block:8px 2px}
 #mainRoutes button{background:transparent;border:1px solid transparent;border-radius:9px;padding-block:8px}
 #mainRoutes button:hover{background:#ffffff13;border-color:#ffffff25}
 #drawerBackdrop .drawer{width:min(340px,91vw);gap:11px}
 #drawerBackdrop .drawer-items .themed-btn{min-height:44px;border:1px solid #819eae4a;border-radius:9px}
 #drawerBackdrop .drawer details>summary{cursor:pointer;padding:4px 2px 7px;line-height:1.6;font-weight:800}
 #drawerBackdrop .drawer-items .drawer-group[hidden]{display:none!important}
 @media(max-width:720px){
  #bioAtlas>nav{display:none!important}
  #bioAtlas>nav+article,#bioAtlas>nav:not(.narrow)+article{display:block}
  #bioAtlas .tiles .bioShelfLabel{margin-top:13px}
  #bioAtlas article>.bioDashboard button,#bioAtlas article>.bioDashboard .bioHomeCard{min-height:97px}
  #bioAtlas article>.bioDashboard small{font-size:.72rem}
 }
 </style><nav aria-label="أقسام الموسوعة"></nav><article><h2 tabindex="-1"></h2><p class="intro"></p><div class="tiles"></div><div class="lesson"></div></article>`;
 home.querySelector(':scope > .info-box')?.classList.add('legacy-home-promo');
 home.prepend(root);
 for(const p of document.querySelectorAll('#accountModal .spec-item p')){
  if(p.textContent.includes('المدير الرئيسي (Owner)'))p.textContent='يمكن لأصحاب البريد الجامعي المعتمد طلب رتبة للمراجعة. الرتب المعتمدة هي الطالب والمساهم والمراجع العلمي والمحرر العلمي ومدير المحتوى والمدير الرئيسي والمالك. تخضع الإجراءات لصلاحيات الحساب على الخادم.';
 }
 for(const b of home.querySelectorAll('.info-box strong'))if(b.textContent.includes('قيد الإنشاء'))b.textContent='شارك في تطوير الموسوعة مع الفريق الطلابي.';
 const q=s=>root.querySelector(s),nav=q('nav'),tiles=q('.tiles'),lesson=q('.lesson');
 tiles.insertAdjacentHTML('beforebegin',"<section class=\"bioHero\" aria-labelledby=\"bioHeroTitle\" hidden><div class=\"bioHeroCopy\"><small>مرجعٌ علميٌّ وتجاربٌ هندسية</small><h3 id=\"bioHeroTitle\">موسوعة الطب الحياتي</h3><p>تعرّف على الأجهزة الطبية، واستكشف المستشفى الافتراضي، وجرّب الهندسة عملياً.</p><div class=\"bioHeroActions\"></div></div><img class=\"bioHeroArt\" src=\"./assets/biomed-hero.svg\" alt=\"\" width=\"800\" height=\"390\"></section>");
 const introHero=q('.bioHero');
 function organizeTiles(sets){
  const entries=[...tiles.querySelectorAll(':scope > button')];
  if(!entries.length)return;
  const matched=new Set();
  const groups=sets.map(([label,test])=>[label,entries.filter(b=>{
   if(matched.has(b)||!test(b))return false;matched.add(b);return true;
  })]);
  const rest=entries.filter(b=>!matched.has(b));
  if(rest.length)groups.push(['واجهات وتمارين إضافية',rest]);
  for(const [i,[title,items]] of groups.entries()){
   if(!items.length)continue;
   const key='section-'+i,h=node(tiles,'h3',title);
   h.className='bioShelfLabel';h.dataset.shelf=key;
   for(const b of items){b.dataset.shelf=key;tiles.append(b)}
  }
 }
 const intro=q('.intro'),sectionBanner=document.createElement('div');
 sectionBanner.className='bioSectionArt';sectionBanner.hidden=true;
 intro.before(sectionBanner);
 const sectionArt={2:'engineering-labs',3:'scientific-library',4:'academy',5:'student-bag',6:'university-network',7:'project-workshop',8:'career-center',9:'academic-community',10:'administration',11:'classroom',12:'medical-devices',13:'prosthetics-factory',14:'biomedical-topics'};
 const homeArtDesc={2:'تجارب الإشارات والقياس',3:'مراجع وقاموس علمي',5:'ملاحظاتك والمواد المحفوظة',6:'الفرق والمواسم الجامعية',7:'معرض الأعمال وتمارين المشاريع',12:'صور الأجهزة وشرح عملها',13:'مكونات الأطراف وتجاربها',14:'الفروع والموضوعات العلمية'};
 function artImage(name,css='',lazy=true){
  const img=document.createElement('img');img.alt='';img.className=css;img.width=480;img.height=270;
  img.loading=lazy?'lazy':'eager';img.decoding='async';
  img.src=name;return img
 }
 const photos=()=>window.BIOMEDAPP_PHOTOS||{devices:{},sections:{},archive:{}};
 function sectionImage(slug,lazy=true){
  const photo=photos().sections[slug];
  return artImage(photo?.url||'./assets/sections/'+slug+'.svg',photo?'bioReferencePhoto':'',lazy)
 }
 function setSectionArt(i){
  const slug=sectionArt[i];sectionBanner.hidden=!slug;
  sectionBanner.replaceChildren();
  if(slug){
   sectionBanner.append(sectionImage(slug,false),intro);
   const photo=photos().sections[slug];
   if(photo)addPhotoCredit(sectionBanner,photo,true)
  }
  else sectionBanner.after(intro)
 }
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
 const normalize=value=>String(value).normalize('NFKD').replace(/[\u064B-\u065F\u0670ـ]/g,'').replace(/ى/g,'ي').toLowerCase().trim();
 finder.oninput=()=>{
  const words=normalize(finder.value).split(/\s+/);
  for(const b of tiles.querySelectorAll(':scope > button'))b.hidden=!words.every(w=>(b.dataset.search||normalize(b.textContent)).includes(w));
  for(const label of tiles.querySelectorAll('.bioShelfLabel'))label.hidden=![...tiles.querySelectorAll(':scope > button:not([hidden])')].some(b=>b.dataset.shelf===label.dataset.shelf);
  empty.hidden=!!tiles.querySelector('button:not([hidden])')
 };

 tiles.onclick=e=>{const b=e.target.closest('button');if(b&&tiles.contains(b)){tiles.querySelector('[data-active]')?.removeAttribute('data-active');b.dataset.active=''}};
 new MutationObserver(()=>finder.hidden=tiles.childElementCount<5).observe(tiles,{childList:true});finder.hidden=true;
 const ARCHIVE_ROUTE=14, ARCHIVE_HASH='#area=biomedical-sections';
 titles.push('القاعات الدراسية • BIOMED Classroom','موسوعة الأجهزة الطبية','مصنع الأطراف الصناعية','أقسام الطب الحياتي');
 const navSets=[
  {key:'home',label:'',ids:[0]},
  {key:'knowledge',label:'المعرفة والمراجع',ids:[14,12,3]},
  {key:'practice',label:'المحاكاة والتطبيق',ids:[1,2,13]},
  {key:'community',label:'الدراسة والمشاركة',ids:[11,5,7,6]},
  {key:'manage',label:'إدارة الموسوعة',ids:[10]},
  {key:'custom',label:'أقسام إضافية',ids:[]}
 ];
 const mainOrder=navSets.flatMap(g=>g.ids);
 paths.push('M3 4H21V16H3ZM8 20H16M12 16V20M7 8H17M7 12H13');
 paths.push('M2 4H22V17H2ZM5 11H9L11 7L14 14L16 11H20M8 21H16M12 17V21','M7 3H17L15 11H9ZM9 13H15V18L21 20V22H8Z','M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z');
 const links=titles.map((t,i)=>button(nav,t,()=>page(i),icon(i)));
 const actions=[
 [['الدعم والحقوق','SupportRightsSection']], [['دليل الأجهزة والتقنيات','DevicesTechLimbsSection']],
 [['المختبر والمحاكاة','VirtualLabsSection']], [['المراجع','LibrarySection'],['القاموس','DictionarySection']],
 [['اختبار سريع','QuickQuizModal'],['دليل الدراسة','StudentGuideModal']],
 [['ملاحظاتي','StudentNotesModal'],['المفضلة','FavoritesModal']],
 [['السجل والتدريب المحلي','UniversityChallengesSection'],['الجامعات العربية','ArabUniversitiesSection']],
 [['معرض المشاريع وإضافة مشروع','ProjectsSection']],[],
 [['فريق الموسوعة','TeamHub'],['طلب رتبة','RankRequestModal']],[]];
 actions.push([],actions[1],[],[]);actions[1]=[];
 const support=actions[0].pop();links.forEach((b,i)=>b.dataset.route=i);
 const heroStart=button(q('.bioHeroActions'),'استكشف الأقسام',()=>{
  const h=tiles.querySelector('.bioShelfLabel');if(h){h.scrollIntoView({block:'start'});h.focus({preventScroll:true})}
 },icon(14));
 const homeLabels={1:'المستشفى الافتراضي',2:'المختبرات الهندسية',5:'حقيبة الطالب'};
 const shelfNotes={1:'جولة تعليمية في الأقسام',11:'الواجبات داخل قاعاتك',5:'ملاحظاتك ومفضّلاتك'};
 function renderDashboard(){
  tiles.replaceChildren();
  for(const set of navSets.filter(g=>['knowledge','practice','community'].includes(g.key))){
   const available=set.ids.filter(readable);
   if(!available.length)continue;
   const h=node(tiles,'h3',set.label);h.className='bioShelfLabel';h.tabIndex=-1;h.dataset.shelf=set.key;
   for(const i of available){
    const slug=sectionArt[i],b=button(tiles,homeLabels[i]||titles[i],()=>page(i),slug?'':icon(i));
    b.dataset.homeRoute=String(i);b.dataset.shelf=set.key;b.classList.add('bioHomeCard');
    if(slug)b.prepend(sectionImage(slug));
    const desc=shelfNotes[i]||homeArtDesc[i];if(desc)node(b,'small',desc)
   }
   if(set.key==='practice'&&readable(2)){
    const b=button(tiles,'النمذجة ثلاثية الأبعاد',()=>location.assign('./lab3d.html'),icon(2));
    b.dataset.homeRoute='lab3d';b.dataset.shelf= set.key;b.classList.add('bioHomeCard');node(b,'small','مجسّمات وتجارب تفاعلية');
   }
  }
  heroStart.hidden=!tiles.querySelector('button');
 }
  function show(html){lesson.innerHTML=html;lesson.scrollIntoView({block:'nearest'})}
 function card(label,fn){return button(tiles,label,fn,icon(Number(view)||0))}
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
 function readable(id){
  if(id===ARCHIVE_ROUTE)return Boolean(archiveGrid)&&readable(12)&&readable(1);
  const k=String(id);
  if(id===10)return review();
  if(!id)return true;
  const state=records.find(r=>r.kind==='settings'&&r.section===k&&r.state==='published')?.meta.availability;
  return has(k,'view')&&!hidden.includes(k)&&(!state||state==='متاح'||rank==='owner')
 }
 function catalogue(){
  const result=devices.map(d=>({d}));
  const seen=new Set();
  const edits=records.filter(x=>x.section==='1'&&x.kind==='جهاز'&&x.state==='published')
   .sort((a,b)=>String(b.updated_at||'').localeCompare(String(a.updated_at||'')));
  for(const row of edits){
   const m=row.meta||{};
   const d=[m.department,row.title,row.body,m.parts,m.task,m.fault,m.yes,m.no];
   if(!d.every(x=>typeof x==='string'&&x.trim()))continue;
   if(Number.isInteger(m.base)&&devices[m.base]){
    if(!seen.has(m.base))result[m.base]={d,row};
    seen.add(m.base)
   }else result.push({d,row})
  }
  return result
 }
 const archiveGrid=document.getElementById('departmentsGrid');
 const archivePane=document.createElement('section');archivePane.id='bioArchive';archivePane.hidden=true;
 const archiveHeading=node(archivePane,'h3','أرشيف الموضوعات حسب التصنيف العلمي');
 archiveHeading.id='bioArchiveHeading';archiveHeading.tabIndex=-1;archivePane.setAttribute('aria-labelledby',archiveHeading.id);
 node(archivePane,'p','اختر قسماً لعرض موضوعاته. أعداد الأرشيف منفصلة عن عدد بطاقات الأجهزة في الفهرس.');
 function setArchive(focus=false){
  const allowed=view===String(ARCHIVE_ROUTE)&&readable(ARCHIVE_ROUTE);
  archivePane.hidden=!allowed;if(allowed&&focus)archiveHeading.focus();
 }
 const branchBar=document.querySelector('#branchSection .branch-bar');
 const archiveBack=branchBar&&button(branchBar,'العودة إلى أقسام الطب الحياتي',async()=>{
  if(!readable(ARCHIVE_ROUTE)){window.goHome();return}
  window.goHome();await page(ARCHIVE_ROUTE);setArchive(true)
 });
 if(archiveBack){archiveBack.id='bioArchiveReturn';archiveBack.classList.add('themed-btn');archiveBack.hidden=true;}
 if(archiveGrid){
  tiles.before(archivePane);archivePane.append(archiveGrid);archiveGrid.style.removeProperty('display');
   if(Object.keys(photos().archive).length){
    const legal=node(archivePane,'button','اعتمادات الصور والتراخيص');legal.type='button';legal.className='bioArchiveCreditEntry';
    legal.onclick=()=>location.assign('./photo-credits.html');
  }
  archiveGrid.addEventListener('click',e=>{
   if(archiveBack&&e.target.closest('.dept-card'))archiveBack.hidden=archivePane.hidden||view!==String(ARCHIVE_ROUTE)||!readable(ARCHIVE_ROUTE)
  },true)
 }
 const searchBox=document.createElement('section');searchBox.id='atlasSearch';root.before(searchBox);
 const query=node(searchBox,'input');query.type='search';query.placeholder='ابحث في الأقسام والأجهزة والمكوّنات والمصطلحات والمشاريع';
 query.setAttribute('aria-label',query.placeholder);
 const results=node(searchBox,'div');results.setAttribute('aria-live','polite');
 function clearResults(){query.value='';results.replaceChildren()}
 query.onkeydown=e=>{if(e.key==='Escape')clearResults();if(e.key==='Enter')results.querySelector('button')?.click()};
 query.oninput=()=>{
  results.replaceChildren();const key=normalize(query.value);if(!key)return;
  const words=key.split(/\s+/),seen=new Set();
  const match=(title,body,open,identity=title)=>{
   const id=normalize(identity),corpus=normalize(title+' '+body);
   if(!id||seen.has(id)||!words.every(w=>corpus.includes(w)))return false;
   seen.add(id);button(results,title,open);return true
  };
  for(const i of mainOrder){
   if(!readable(i))continue;
   match(titles[i],descriptions[i],()=>page(i));
   for(const [label,fn] of actions[i])match(label,titles[i],async()=>{
    await page(i);const el=[...tiles.children].find(b=>b.dataset.legacy===fn||b.title===label);
    if(el)el.click()
   })
  }
  if(readable(12)&&readable(1))for(const {d,row} of catalogue()){
   match(d[1]+' • '+ward(d[0]),d.slice(0,5).join(' '),async()=>{
    await page(12);if(view==='12'&&readable(1))device(d,row)
   },'device:'+d[1])
  }
  if(readable(7))briefs.forEach(([name,goal],i)=>match(name,goal,async()=>{
   await page(7);if(view!=='7')return;workshop();const pick=lesson.querySelector('select');pick.selectedIndex=i;pick.onchange()
  }));
  if(readable(3))sources.forEach(([title],i)=>match(title,'مرجع علمي',async()=>{
   await page(3);if(view!=='3')return;show('<h3>المراجع العلمية</h3>');cite(lesson,i)
  }));
  // Preserve the local encyclopedia, dictionary and project search in the single search box.
  const store=typeof loadStore==='function'?loadStore():null;
  if(store){
   let legacyCount=0;
   if(readable(12)&&readable(1)&&readable(ARCHIVE_ROUTE)&&typeof window.jumpToDevice==='function'){
    for(const d of (Array.isArray(store.departments)?store.departments:[]))for(const item of (Array.isArray(store.items?.[d.key])?store.items[d.key]:[])){
     if(legacyCount>=8||!item?.id||!item?.title)continue;
     const parts=(Array.isArray(item.parts)?item.parts:[]).map(p=>[p?.name,p?.role].join(' ')).join(' ');
     if(match(item.title+' • '+d.title,[item.enTitle,item.acronym,item.subBranch,item.description,item.physics,item.publishedByUni,item.relatedTerms,item.source,parts].join(' '),()=>{clearResults();window.jumpToDevice(d.key,item.id)},'device:'+item.title))legacyCount++;
    }
   }
   let shown=0;
   if(readable(3)&&typeof window.openDictionarySection==='function'){
    for(const t of (window.BIOMEDAPP_DICTIONARY_V31?.merge(store.dictionary)||store.dictionary||[])){
     if(shown>=8||!t?.en)continue;
     if(match(t.en+' — '+(t.ar||''),[t.def,t.example,'مصطلح علمي'].join(' '),()=>{clearResults();window.openDictionarySection(t.en)},'term:'+t.en))shown++;
    }
   }
   shown=0;
   if(readable(7)&&typeof window.openProjectsSection==='function'){
    for(const p of (Array.isArray(store.projects)?store.projects:[])){
     if(shown>=8||!p?.title)continue;
     if(match(p.title,[p.author,p.uni,p.publishedByUni,p.problem,p.tools,'مشروع طلابي'].join(' '),()=>{clearResults();window.openProjectsSection()},'project:'+p.title))shown++;
    }
   }
  }
  if(!results.childElementCount)node(results,'p','لم نجد نتيجة مطابقة')
 };
 const drawer=document.querySelector('#drawerBackdrop .drawer');
 if(drawer){
  const head=drawer.querySelector('.drawer-head'),legacy=drawer.querySelector('.drawer-items');
  const routes=document.createElement('nav');routes.id='mainRoutes';routes.setAttribute('aria-label','أقسام الموسوعة');
  head.after(routes);
  if(legacy){
   const more=document.createElement('details');legacy.before(more);
   node(more,'summary','أدوات إضافية وإعدادات');more.append(legacy);
   const duplicates=new Map([['goHome()',0],['openLibrarySection()',3],['openProjectsSection()',7]]);
   const duplicateRank=legacy.querySelector('#requestRankBtn');
   if(duplicateRank)duplicateRank.classList.add('atlas-routed');
   legacy.querySelector('.drawer-group-title').textContent='أدوات وروابط متخصصة';
   legacy.querySelectorAll('button[onclick]').forEach(b=>{
    const route=duplicates.get(b.getAttribute('onclick').trim());
    if(route!==undefined)b.dataset.legacyAlias=route;
   })
  }
  const oldOpen=window.openDrawer;
  const rebuild=()=>{
   routes.replaceChildren();
   for(const b of nav.children){
    if(b===toggle||b.hidden||b.style.display==='none')continue;
    if(b.classList.contains('bioNavLabel')){routes.append(b.cloneNode(true));continue}
    if(b.tagName!=='BUTTON')continue;
    const copy=b.cloneNode(true);copy.removeAttribute('style');copy.removeAttribute('id');
    copy.onclick=()=>{
     window.closeBox('drawerBackdrop');
     if(!home.getClientRects().length)window.goHome();
     b.click();root.scrollIntoView({block:'start'});q('h2').tabIndex=-1;q('h2').focus({preventScroll:true})
    };
    routes.append(copy)
   }
   for(const alias of legacy?.querySelectorAll('[data-legacy-alias]')||[]){
    alias.classList.toggle('atlas-routed',!!routes.querySelector('[data-route="'+alias.dataset.legacyAlias+'"]'));
   }
  };
  window.openDrawer=function(...args){rebuild();oldOpen.apply(this,args);drawer.scrollTop=0;routes.querySelector('button')?.focus({preventScroll:true})};
  new MutationObserver(()=>{if(drawer.closest('.open'))rebuild()}).observe(nav,{childList:true,attributes:true,subtree:true,attributeFilter:['style','aria-current']});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drawer.closest('.open')){window.closeBox('drawerBackdrop');document.querySelector('.menu-btn')?.focus()}})
 }

 // Independent ward exercises use invented digital evidence only; no patient data, settings, or field service instructions.
 const wardCases=new Map([
  ['الطوارئ',['قناة العرض الغائبة','سجّل مولّد الاختبار ثلاث موجات افتراضية. ملف القياس المحفوظ يحوي القنوات الثلاث، لكن واجهة العرض تعرض الأولى والثالثة فقط.','أقارن ربط القناة الثانية بواجهة العرض','أفترض أن المولّد لم ينتج القناة الثانية','وجود القناة في الملف يدعم فحص الربط بين السجل والعرض أولاً، ولا يثبت سبباً مادياً.']],
  ['العمليات',['إنذار ظاهر بلا صوت','محاكي محطة العمليات يعرض حدث الإنذار ويسجّله في وقت واحد. سجل خرج الصوت الافتراضي لا يحوي الحدث.','أقارن سجل الحدث مع خرج الصوت الافتراضي','أعامل غياب الصوت كدليل على غياب الحدث','الحدث مثبت في سجل المحاكي. غياب تمثيله الصوتي مسار آخر للفحص في النموذج.']],
  ['العناية المركزة',['طابع زمني غير متطابق','أعاد المحاكي تشغيل الملف نفسه على لوحتين. تطابقت العينات، لكن طوابع اللوحة الثانية تقدّمت خمس ثوانٍ في كامل السجل.','أقارن طريقة تحويل المرجع الزمني في اللوحتين','أستنتج أن قيم العينات تغيرت','الإزاحة موجودة في الطوابع لا القيم، لذلك المقارنة الأولى تُعنى بالوقت.']],
  ['التصوير الطبي',['تباين العرض والبيانات الخام','عرضت محطتان ملف مجسم تدريبي واحداً. تطابقت مصفوفة البكسلات الخام، لكن التباين المرئي اختلف.','أقارن تحويل السطوع والتباين في العرض','أستنتج أن ملف البيانات الخام تبدّل','القيم الخام متطابقة في السيناريو؛ اختلاف تحويل العرض تفسير يستحق الفحص أولاً.']],
  ['المختبرات الطبية',['أعمدة تغيّرت عند التصدير','سجل عينات صناعية من عشرة صفوف يطابق الشاشة. بعد التصدير ظهر عنوان العمود B فوق قيم العمود C.','أقارن أسماء الحقول وترتيبها عند التصدير','أعتبر كل قراءة في سجل العينات خاطئة','المشكلة تظهر عند التصدير، لذلك افحص ارتباط العناوين بالحقول قبل اتهام القياس.']],
  ['غسيل الكلى',['مرجع وإشارة بوحدتين افتراضيتين','شاشة تدريب رقمية تعرض قيمة بواحدة مختبرية، وملف المحاكي يحمل القيمة نفسها بعد التحويل إلى وحدة أصغر. الأعداد وحدها مختلفة.','أوحّد وحدة المقارنة قبل تقييم الفرق','أعلن وجود اختلاف في القياس من الأعداد فقط','قد يختلف الرقم عند تمثيل الكمية نفسها بوحدتين؛ لا تقارن قيمتين قبل توحيد المرجع.']],
  ['ورشة الهندسة الطبية',['معرّف ثابت بعد النقل','سجل الجرد الافتراضي يضم عنصراً واحداً بمعرّف ثابت، موثقاً في حدثين: كان في المختبر ثم ظهر في الورشة.','أربط الحدثين بالأصل نفسه وأحفظ التاريخ','أعد الحدثين أصلين مستقلين','معرّف العنصر واحد؛ الحدثان يمثلان تغيير الموقع، لا وجود عنصرين.']],
  ['التأهيل',['إزاحة مرئية في الرسم','تغيّر موضع علامة في فيديو محاكى بعد تبديل زاوية الكاميرا الافتراضية، بينما ظلت إحداثيات العلامة في المشهد نفسه.','أفرّق بين إسقاط الصورة وحركة العلامة في المشهد','أعد تغير البكسل دليلاً على حركة العلامة نفسها','موضع الإسقاط قد يتغير دون حركة داخل المشهد. هذا مثال هندسي لا يقيس أداء شخص.']]
 ]);
 function renderWardCase(target,unit){
  const entry=wardCases.get(unit);if(!entry)return;
  const [title,evidence,right,wrong,why]=entry;
  const box=node(target,'section');box.dataset.wardExercise=unit;
  node(box,'h4','تحليل دليل افتراضي: '+title);
  node(box,'p','تمرين هندسي ببيانات خيالية، لا يوجّه إلى تشخيص طبي أو تشغيل جهاز حقيقي. لا تُسجّل درجة أو تقدّم لهذا التمرين.');
  node(box,'p',evidence);
  node(box,'p','ما الخطوة التحليلية الأولى التي يدعمها هذا الدليل؟');
  const choices=node(box,'div');choices.className='tiles';
  const result=node(box,'output');result.setAttribute('aria-live','polite');
  const answer=(label,ok)=>button(choices,label,()=>{
   result.textContent=ok?'استنتاج مدعوم: '+why:'لا يدعم الدليل هذا الاستنتاج. قارن موضع ظهور الفرق في السجل ثم أعد المحاولة.';
   result.dataset.outcome=ok?'supported':'retry';
  });
  const wrongFirst=[...wardCases.keys()].indexOf(unit)%2===0;
  if(wrongFirst)answer(wrong,false);
  answer(right,true);
  if(!wrongFirst)answer(wrong,false);
  const reset=button(box,'إعادة التمرين',()=>{result.textContent='';delete result.dataset.outcome;choices.querySelector('button').focus()});
  reset.type='button';
  cite(box,16);
 }
 function deviceModelId(d,row){
  const base=Number.isInteger(row?.meta?.base)?row.meta.base:devices.indexOf(d);
  return devices[base]?.[8];
 }
 function addPhotoCredit(parent,photo,isCover=false){
  if(!isCover)node(parent,'small','صورة مرجعية تعليمية.').className='bioPhotoCredit';
 }
 function catalogArt(d,row){
  const index=row?.meta?.base??devices.indexOf(d);
  const uploaded=row?.meta?.file;
  if(typeof uploaded==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(uploaded))
   return {url:uploaded,note:'صورة مرفقة بالبطاقة المنشورة'};
  if(!Number.isInteger(index)||!devices[index]||normalize(devices[index][1])!==normalize(d[1]))return null;
  const photo=photos().devices[String(index+1)];
  if(photo)return {url:photo.url,photo};
  return {url:'./assets/devices/device-'+String(index+1).padStart(2,'0')+'.svg',note:'رسم تعليمي مؤقت • لا توجد صورة فوتوغرافية مطابقة موثّقة بعد'};
 }
 function deviceFigure(d,row){
  const figure=document.createElement('figure');figure.className='bioDeviceFigure';
  const art=catalogArt(d,row);
  if(art){
   const img=artImage(art.url,'bioDevicePhoto'+(art.photo?' bioReferencePhoto':''),false);
   img.alt=d[1];figure.append(img);
   const caption=node(figure,'figcaption');
   if(art.photo)addPhotoCredit(caption,art.photo);else caption.textContent=art.note;
  }
  else node(figure,'figcaption','لا توجد صورة منشورة خاصة بهذا الجهاز بعد.');
  return figure
 }
 function device(d,row){
  const [area,name,principle,parts,task,fault,yes,no]=d;
  show(`<h3>${safe(area)} · ${safe(name)}</h3><p>${safe(principle)}</p><b>المكونات</b><p>${safe(parts)}</p><b>مهمة المهندس</b><p>${safe(task)}</p><details open><summary>محاكاة عطل تعليمية</summary><p>${safe(fault)}. ما الجزء الأرجح ارتباطاً بالملاحظة؟</p><div class="tiles"></div><output aria-live="polite"></output></details>`);
  const diagram=document.createElement('div');diagram.className='chain';
  parts.split('،').forEach(x=>node(diagram,'span',x.trim()));
  if(view==='1'){
   lesson.prepend(diagram);
   if(row)fileLink(lesson,row.meta);
  }else{
   const title=lesson.querySelector('h3');title.after(deviceFigure(d,row));
   lesson.querySelector('details').before(diagram);
   if(row&&!catalogArt(d,row)?.url.startsWith('data:image/'))fileLink(lesson,row.meta);
   title.tabIndex=-1;title.focus({preventScroll:true});
  }
  const index=row?.meta.base??devices.indexOf(d);
  node(lesson,'p','تدريب هندسي • راجع سجل الفحص وتعليمات الشركة قبل تقييم الصيانة. السيناريو افتراضي، ولا يُستخدم لتشخيص جهاز حقيقي أو تشغيله.');
  if(sourceIndex[index]!=null)cite(lesson,sourceIndex[index]);
  cite(lesson,16);
  const modelId=deviceModelId(d,row);
  if(modelId){
   const link=node(lesson,'a','افتح نموذج هذا الجهاز ثلاثي الأبعاد');
   link.className='themed-btn';
   link.href='./lab3d.html#'+new URLSearchParams({model:modelId,from:view==='1'?'hospital':'catalog'});
  }
   if(editor())button(lesson,'تحرير بطاقة الجهاز',()=>compose(lesson,'1','جهاز',row,{base:index,title:name,body:principle,department:area,parts,task,fault,yes,no}));
   if(rank)button(lesson,'تقرير فحص خاص',()=>compose(lesson,'5','personal',null,{title:name,category:'تقرير فحص',body:task+'\nالملاحظة: '+fault+'\nالنتيجة: '}));
  const choices=[yes,no];if(Math.random()<.5)choices.reverse();
  choices.forEach(x=>button(lesson.querySelector('.tiles'),x,()=>lesson.querySelector('output').textContent=x===yes?'صحيح في هذا النموذج. '+task:'راجع مصدر الإشارة أو الحركة ثم حاول مجدداً.'));
 }
 function slider(title,label,calc){
  show('<h3>'+title+'</h3><label>'+label+'<br><input type="range" min="1" max="100" value="25"></label><br><output dir="ltr"></output>');
  const el=lesson.querySelector('input');el.oninput=()=>lesson.querySelector('output').textContent=calc(+el.value);el.oninput()
 }
 const descriptions=['ابدأ رحلة التعلّم، أو ابحث في فهرس الموسوعة.','اختر وحدة سريرية لاستكشاف أجهزتها وتحليل الأعطال.','غيّر المتغيرات وقارن النتائج في نماذج تعليمية مبسطة.','تصفح المراجع وفسّر مصطلحات الأجهزة.','راجع أساسياتك ثم اختبر فهمك.','ارجع إلى ملاحظاتك والمواد المحفوظة.','شارك في الموسم الجامعي أو راجع سجل التدريب المنفصل.','استعرض أعمال الطلبة ووثّق مشروعك.','تابع مهارات التدريب واستعد للتوظيف.','تعرّف إلى الفريق وطرق المساهمة في الموسوعة.','الوصول حسب الرتبة وحالة الحساب.'];
 descriptions[ARCHIVE_ROUTE]='استكشف فروع الطب الحياتي وموضوعاتها مرتبة بحسب تصنيفها العلمي.';
 const routed=new Set(actions.flat().map(([,fn])=>'open'+fn+'()'));
 routed.add('openDevelopersTeamModal()');
 for(const el of document.querySelectorAll('.drawer-items button,.drawer-items a,.bottom-overview-bar button')){
  if(routed.has(el.getAttribute('onclick'))||['./lab3d.html','./prosthetics-factory.html'].includes(el.getAttribute('href')))el.classList.add('atlas-routed')
 }
 for(const el of document.querySelectorAll('.drawer-group')){
  if(!el.querySelector('button:not(.atlas-routed),a:not(.atlas-routed)'))el.classList.add('atlas-routed')
 }
 const previousHome=window.goHome;
 if(typeof previousHome==='function')window.goHome=function(...args){
  const value=previousHome.apply(this,args);
  home.removeAttribute('data-show-classic-welcome');void page(0);return value;
 };
 for(const [name,value] of [['showSmartWelcome',true],['hideSmartWelcome',false]]){
  const fn=window[name];if(typeof fn==='function')window[name]=function(...args){
   home.toggleAttribute('data-show-classic-welcome',value);
   return fn.apply(this,args);
  };
 }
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
 descriptions.push('أنشئ قاعة أو انضم بدعوة، وسلّم واجبات نصية خاصة. الملفات والاختبارات المباشرة غير متاحة بعد.','تتبّع مبدأ العمل والمكونات ومهمة المهندس في كل جهاز.','اختر المكونات واستكشف النماذج التعليمية ضمن المصنع.');
 async function classroom(){
  finder.hidden=true;
  const box=node(area,'div'),who=uid;
  if(!who||!rank){node(box,'p','سجّل الدخول للانضمام إلى قاعة دراسية.');return}
  const active=()=>box.isConnected&&uid===who&&view==='11';
  const call=async cmd=>{
   const {data,error}=await sbClient.rpc('bio_learning',{cmd});
   if(error||!data||!active())throw Error();
   return data
  };
  const note=node(box,'p','جارٍ تحميل القاعات…');note.setAttribute('role','status');
  const body=node(box,'div');
  let sending=false,pendingJoin=null;
  const assignmentDrafts=new Map(),pendingAssignments=new Map();
  function action(parent,label,fn){
   return button(parent,label,async()=>{
    if(sending||!active())return;
    sending=true;note.textContent='جارٍ التحقق…';
    try{const result=await fn();if(active())note.textContent=typeof result==='string'?result:''}
    catch{if(active())note.textContent='تعذّر تأكيد العملية. راجع البيانات والصلاحيات واتصال بيئة الاختبار.'}
    finally{sending=false}
   })
  }
  async function write(cmd,refresh){
   const res=await call(cmd);
   if(!res.ok||!res.id)throw Error();
   await refresh()
  }
  async function join(invite){
   if(!invite)return 'أدخل رمز الدعوة قبل المتابعة.';
   if(pendingJoin?.invite!==invite){
    const res=await call({op:'join',id:invite});
    if(res.ok!==true||typeof res.id!=='string'||!res.id.trim())throw Error();
    pendingJoin={invite,id:res.id}
   }
   try{await list(pendingJoin.id)}catch{
    return 'لم تُؤكَّد عضويتك من قائمة قاعاتك بعد. أعد المحاولة بنفس الرمز للتحقق فقط.'
   }
   pendingJoin=null;
   return 'تأكّد الانضمام: القاعة موجودة في قائمة قاعاتك.'
  }
  async function list(expectedId){
   const rooms=await call({op:'list'});
   if(!Array.isArray(rooms)||(expectedId&&rooms.filter(x=>x?.id===expectedId).length!==1))throw Error();
   body.replaceChildren();
   node(body,'h3','قاعاتي');
   if(!rooms.length)node(body,'p','لم تنضم إلى قاعة بعد.');
   for(const x of rooms)action(body,[x.subject,x.university,x.department,x.stage].join(' • '),()=>room(x));
   const code=field(body,'رمز الدعوة');
   const joinButton=action(body,'الانضمام إلى القاعة',()=>join(code.value.trim()));
   code.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();joinButton.click()}});
   if(has('11','manage')){
    const form=node(body,'details');node(form,'summary','إنشاء قاعة دراسية');
    const fields=['المادة','الجامعة','القسم','المرحلة'].map(label=>field(form,label));
    action(form,'إنشاء القاعة',()=>{
     const [body,university,department,stage]=fields.map(el=>el.value.trim());
     return write({op:'create',body,university,department,stage},list)
    })
   }
  }
  const submitLabel='تسليم الحل',verifyLabel='تحقّق من التسليم';
  function markAssignmentPending(control){
   control.title=verifyLabel;control.setAttribute('aria-label',verifyLabel);control.querySelector('span').textContent=verifyLabel
  }
  async function submitAssignment(x,t,answer,control){
   let pending=pendingAssignments.get(t.id);
   if(!pending){
    if(Date.parse(t.due)<=Date.now())return 'أُغلق موعد التسليم لهذا الواجب.';
    const text=answer.value.trim(), count=[...text].length;
    if(count<2||count>6000)return 'اكتب حلاً نصياً من حرفين إلى ٦٠٠٠ حرف قبل التسليم.';
    assignmentDrafts.set(t.id,answer.value);
    pending={id:null,text};pendingAssignments.set(t.id,pending);markAssignmentPending(control);
    try{
     const res=await call({op:'submit',id:t.id,body:text});
     if(res.ok===true&&typeof res.id==='string'&&res.id.trim())pending.id=res.id
    }catch{}
   }
   try{
    const tasks=await call({op:'tasks',id:x.id});
    const found=Array.isArray(tasks)?tasks.filter(item=>item?.id===t.id):[];
    const matches=pending.id&&found.length===1&&Array.isArray(found[0].answers)?found[0].answers.filter(a=>a?.id===pending.id&&a.task===t.id&&a.student===who&&a.body===pending.text):[];
    if(matches.length===1){
     if(assignmentDrafts.get(t.id)?.trim()===pending.text)assignmentDrafts.delete(t.id);
     pendingAssignments.delete(t.id);
     await room(x,tasks);
     return 'تأكد تسليم الإصدار بعد قراءته من سجل الواجب.'
    }
    if(!pending.id&&found.length===1&&Array.isArray(found[0].answers))await room(x,tasks);
   }catch{}
   return pending.id?'لم يظهر الإصدار المطابق بعد. مسودتك باقية هنا؛ زر التحقق يقرأ السجل فقط.':'لم يَصِل رقم تسليم مؤكَّد. مسودتك باقية هنا؛ راجع الإصدارات في القاعة قبل أي إرسال جديد.';
  }
  async function room(x,loaded){
   const tasks=Array.isArray(loaded)?loaded:await call({op:'tasks',id:x.id}),reload=()=>room(x);
   body.replaceChildren();action(body,'العودة إلى قاعاتي',()=>list());node(body,'h3',x.subject);
   if(x.teacher){
    const code=field(body,'رمز الدعوة الخاص بالقاعة',x.invite);code.readOnly=true;
    action(body,'تغيير رمز الدعوة',()=>confirm('سيبطل الرمز السابق. هل تريد المتابعة؟')&&write({op:'rotate',id:x.id},list));
    const prompt=field(body,'نص الواجب','','textarea'),due=field(body,'موعد التسليم بالتوقيت المحلي','','datetime-local');
    const refs=[11,12,1,2,13,7],resource=field(body,'القسم المرتبط',titles[11],refs.map(i=>titles[i]));
    action(body,'نشر الواجب',()=>write({op:'task',id:x.id,body:prompt.value,due:new Date(due.value).toISOString(),resource:String(refs[resource.selectedIndex])},reload))
   }
   if(!tasks.length)node(body,'p','لا توجد واجبات بعد.');
   for(const t of tasks){
    const card=node(body,'section');node(card,'h3',t.body);node(card,'p','الموعد • '+new Date(t.due).toLocaleString('ar-IQ'));
    if(t.resource!=='11'&&has(t.resource,'view'))button(card,'فتح '+titles[+t.resource],()=>page(+t.resource));
    if(!x.teacher&&(Date.parse(t.due)>Date.now()||pendingAssignments.has(t.id))){
     const answer=field(card,'الحل النصي الخاص • يحتفظ النظام بكل إصدار',assignmentDrafts.get(t.id)||'','textarea');
     answer.addEventListener('input',()=>{if(active())assignmentDrafts.set(t.id,answer.value)});
     const sendAnswer=action(card,submitLabel,()=>submitAssignment(x,t,answer,sendAnswer));
     if(pendingAssignments.has(t.id))markAssignmentPending(sendAnswer);
     node(card,'p','المسودة مؤقتة داخل صفحة القاعات. لا يظهر تأكيد إلا بعد قراءة الإصدار من سجل الواجب.');
    }
    for(const a of t.answers){
     const panel=node(card,'details');node(panel,'summary',(x.teacher?a.student+' • ':'')+new Date(a.submitted).toLocaleString('ar-IQ')+' • '+(a.grade==null?'بانتظار التقييم':a.grade+' / 100'));
     node(panel,'p',a.body);if(a.feedback)node(panel,'p',a.feedback);
     if(x.teacher){
      const mark=field(panel,'الدرجة من 100',a.grade??'','number'),feedback=field(panel,'ملاحظات التدريسي',a.feedback||'');
      action(panel,'حفظ التقييم',()=>{if(!mark.value)throw Error();return write({op:'grade',id:a.id,grade:Number(mark.value),body:feedback.value},reload)})
     }
    }
   }
  }
  try{await list();note.textContent=''}catch{note.textContent='القاعات غير متاحة حالياً. يلزم تفعيل مخطط الاختبار.'}
 }
 async function page(i){
  clearResults();const current=++revision;finder.value='';empty.hidden=true;extras.forEach(b=>b.removeAttribute('aria-current'));
  if(i===10&&!review()||i===ARCHIVE_ROUTE&&!readable(ARCHIVE_ROUTE)||i>0&&i!==10&&i!==ARCHIVE_ROUTE&&(hidden.includes(String(i))||!has(String(i),'view')))i=0;
  if(mobile())fold(true);
  if(i===ARCHIVE_ROUTE&&location.hash!==ARCHIVE_HASH)history.replaceState(history.state,'',ARCHIVE_HASH);
  else if(i!==ARCHIVE_ROUTE&&view===String(ARCHIVE_ROUTE)&&location.hash===ARCHIVE_HASH)history.replaceState(history.state,'',location.pathname+location.search);
  links.forEach((b,j)=>b.setAttribute('aria-current',String(i===j)));
  q('h2').textContent=titles[i];tiles.replaceChildren();lesson.replaceChildren();
  home.dataset.atlasPage=String(i);
  introHero.hidden=i!==0;tiles.classList.toggle('bioDashboard',i===0);
  tiles.classList.toggle('bioIllustratedCatalogue',i===12);setSectionArt(i);
  if(archiveBack)archiveBack.hidden=true;
  q('.intro').textContent=descriptions[i];view=String(i);mount();if(i===11||i===ARCHIVE_ROUTE)return;
  const status=records.find(x=>x.kind==='settings'&&x.section===view&&x.state==='published')?.meta.availability;
  if(i>0&&i!==10&&status&&status!=='متاح'&&rank!=='owner'){area.replaceChildren();node(area,'p',status).className='notice';return}
  
  actions[i].forEach(([name,fn])=>{
   const config=records.find(r=>r.kind==='settings'&&r.section===String(i)&&r.state==='published');
   const b=card(config?.meta['label'+fn]||name,()=>{const open=window['open'+fn];if(typeof open==='function')open();else show('تعذر تحميل الأداة. أعد تحميل الصفحة.')});b.dataset.legacy=fn
  });
  if(i===12&&readable(12)&&readable(1)){
   q('.intro').textContent='عدد بطاقات الأجهزة المتاحة '+catalogue().length+' • الصور الموثّقة فوتوغرافية ومرجعية، والرسوم المؤقتة موسومة. ابحث بالاسم أو القسم أو المكوّن.';
   for(const {d,row} of catalogue()){
    const b=button(tiles,d[1],()=>device(d,row));b.className='bioDeviceCard';
    const art=catalogArt(d,row);
    if(art){
     b.prepend(artImage(art.url,'bioDevicePhoto'+(art.photo?' bioReferencePhoto':'')));
     if(art.photo||!art.url.startsWith('data:image/')){
      const marker=node(b,'small',art.photo?'صورة فوتوغرافية':'رسم مؤقت');marker.className='bioType';
     }
    }
    else{const blank=node(b,'span','لا توجد صورة منشورة');blank.className='bioDevicePhoto bioImageBlank';b.prepend(blank)}
    const tag=node(b,'small',d[0]);b.querySelector('span:not(.bioImageBlank)').before(tag);
    const summary=node(b,'p',d[2]);summary.id='bioDeviceSummary-'+tiles.childElementCount;
    b.setAttribute('aria-describedby',summary.id);
    b.dataset.search=normalize(d.slice(0,5).join(' '));
   }
  }
  const scienceTopics={1:'hospital',2:'labs',3:'library',4:'tracks',5:'quiz',7:'projects',12:'catalog',13:'catalog&area=prosthetics'};
  if(scienceTopics[i])card('معاينة الحزمة العلمية المحلية',()=>location.assign('./science-preview.html#section='+scienceTopics[i]));
  if(i===12&&Object.keys(photos().devices).length)card('إسناد الصور والتراخيص',()=>location.assign('./photo-credits.html'));
  if(i===3&&Object.keys(photos().sections).length)card('إسناد الصور والتراخيص',()=>location.assign('./photo-credits.html'));
  if(i===3)card('بحوث ومراجع علمية',()=>window.BIOMEDAPP_RESEARCH_LIBRARY?.render(lesson));
  if(i===3&&document.documentElement.dataset.privateHospitalWing==='ready')card('إيداع بحث أو كتاب PDF · اختبار',()=>location.assign('./preview-academic.html#research-quarantine'));
  if(i===3)card('مصادر الأجهزة والتجارب',()=>{show('<h3>مراجع الأجهزة والمختبرات</h3>');sources.forEach((_,n)=>cite(lesson,n))});
  if(i===7)card('مشاريع برمجية متدرجة',workshop);
  if(i===6||i===7)card('مختبر تدقيق أدلة المشروع',()=>location.assign('./project-evidence-lab.html'));
  if(i===13)card('اختيار المكونات وتقدير التكلفة',assembly);
  if(i===13)card('فتح مصنع الأطراف التفاعلي',()=>location.assign('./prosthetics-factory.html'));
  if(i===13)card('مختبر حركة المفصل الصناعي',()=>location.assign('./prosthetics-joint-lab.html'));
  if(i===13)card('مختبر توزيع الحمل',()=>location.assign('./prosthetics-load-balance-lab.html'));
  if(i===13)card('مختبر التحقق من تجميع النموذج',()=>location.assign('./prosthetics-fixture-check.html'));
  if(i===5)for(const n of [4,8])if(has(String(n),'view')&&!hidden.includes(String(n)))card(titles[n],()=>page(n));
  if(i===6&&has('9','view')&&!hidden.includes('9'))card(titles[9],()=>page(9));
  if([4,8,9].includes(i))card('العودة إلى '+titles[i===9?6:5],()=>page(i===9?6:5));
  if(i===1){
   if(document.documentElement.dataset.privateHospitalWing==='ready'){
    card('المستشفى المطوّر • طابقان',()=>location.assign('./virtual-hospital/index.html'));
    card('ورشة المهندس الطبي في المستشفى المطوّر',()=>location.assign('./virtual-hospital/index.html?room=engineering'));
   }
   card('تمرين استلام الأجهزة ومطابقة السجل',()=>location.assign('./workshop-equipment-intake.html'));
   card('دخول مبنى المستشفى ثلاثي الأبعاد',()=>location.assign('./hospital3d.html'));
   card('ورشة الهندسة الطبية ثلاثية الأبعاد',()=>location.assign('./hospital3d.html#workshop'));
   card('غرفة التصوير الطبي ثلاثية الأبعاد',()=>location.assign('./hospital3d.html#imaging'));
   card('مكتب مهندس الطب الحياتي',()=>check('خطة الجولة',['مراجعة بلاغات الأقسام','ترتيب أولويات الفحص','توثيق نتائج الجولة'],'office'));
   card('الصيانة',()=>check('سجل تدريب الصيانة',['تحديد الأصل ورقمه','توثيق وصف العطل','مقارنة النتائج بالمواصفات','إرفاق تقرير الاختبار'],'service'));
   const items=catalogue();
   for(const area of new Set(items.map(x=>ward(x.d[0])))){
    const group=items.filter(x=>ward(x.d[0])===area);
    const b=card(area,()=>{
     show('<h3>'+safe(area)+'</h3>');
     const sub=node(lesson,'div');sub.className='tiles';
     for(const {d,row} of group)button(sub,d[1],()=>{device(d,row);lesson.prepend(sub)})
     renderWardCase(lesson,area);
    });
    node(b,'small',String(group.length)).setAttribute('aria-hidden','true');
    b.setAttribute('aria-label',area+'، عدد الأجهزة '+group.length);
   }
  }
  if(i===2){
   card('مختبر النماذج ثلاثية الأبعاد',()=>location.assign('./lab3d.html'));
   card('مختبر الإشارات: المتوسط والوسيط',()=>location.assign('./signal-transients-lab.html'));
   card('مختبر توأم العينات',()=>location.assign('./sampling-twins-lab.html'));
   card('مختبر التكميم والقصّ',()=>location.assign('./quantizer-range-lab.html'));
   card('مختبر تصحيح انحراف الحساس',()=>location.assign('./sensor-calibration-lab.html'));
   card('مختبر الضوضاء المشتركة',()=>location.assign('./common-mode-noise-lab.html'));
   card('تجربة مقسّم الجهد',()=>slider('جهد الدخل 5 فولت ومقاومة علوية 10 كيلو أوم','المقاومة السفلية بالكيلو أوم',x=>(5*x/(10+x)).toFixed(3)+' V'));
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
  if(i===6)card('مسارات التحديات المقترحة',()=>show('<h3>تحديات للتحضير • لم يبدأ التسجيل</h3><p>الابتكار الهندسي • قارن نموذجاً أولياً بمرجع وأرفق نتائج الاختبار.</p><p>تشخيص الأعطال • حلّل سجل محاكاة وبيّن كيف استبعدت الأسباب البديلة.</p><p>المحتوى العلمي • اكتب شرحاً موثّقاً يربط المبدأ بسؤال تطبيقي وإجابة معللة.</p><p>معايير مقترحة لكل مسار • الدقة العلمية 30، الابتكار 20، قابلية التطبيق 20، جودة التنفيذ 20، التوثيق 10. لا تغيّر هذه المقترحات آلية الموسم الحالي.</p>'));
  if(i===6)card('المواسم والتحكيم والنتائج',league);
  if(i===2){
   card('الميكانيكا الحيوية',()=>slider('عزم قوة عمودية مقدارها 10 نيوتن','طول الذراع بالسنتيمتر',x=>x+' cm → '+(x/10).toFixed(1)+' N·m'));
   card('قدرة الحمل المقاوم',()=>slider('مصدر مثالي 5 فولت • P = V²/R','المقاومة بالكيلو أوم',x=>(25/x).toFixed(3)+' mW'));
   card('دقة المحول الرقمي',()=>slider('محول 12 بت • مجال من الصفر حتى الجهد المرجعي','الجهد المرجعي بعُشر الفولت',x=>(100*x/4096).toFixed(4)+' mV / LSB'));
   card('استطالة نابض',()=>slider('ثابت المرونة 200 نيوتن لكل متر • ضمن المجال الخطي','القوة بالنيوتن',x=>x*5+' mm'));
   for(const [title,label,formula,unit,calc,prompt,source] of exercises)card(title,()=>{
    slider(formula,label,x=>calc(x).toFixed(3)+' '+unit);
    node(lesson,'p',prompt);cite(lesson,source)
   });
   card('تقرير التجربة',()=>{if(rank)compose(lesson,'5','personal',null,{category:'تقرير تجربة',body:'الهدف\nالمتغيرات\nالقياسات\nالاستنتاج'});else show('سجّل الدخول لحفظ تقريرك الخاص.')})
  }
  if(i===8){
   card('التدريب الميداني',()=>check('سجل المهارات',['رسم مخطط كتل جهاز','قراءة كتيب خدمة','صياغة تقرير عطل'],'skills'));
   card('ملف التوظيف',()=>check('تجهيز ملف التقديم',['تحديث السيرة الذاتية','توثيق مشروع مع نتائج القياس','مراجعة متطلبات الوظيفة'],'career'))
  }
  if(i===1)organizeTiles([
   ['المستشفى المطوّر',b=>b.title.includes('المستشفى المطوّر')],
   ['تمارين الأقسام والصيانة',b=>b.title.startsWith('تمرين')||/مكتب مهندس|^الصيانة$/.test(b.title)||/عدد الأجهزة/.test(b.getAttribute('aria-label')||'')],
   ['الجولة الأصلية ثلاثية الأبعاد',b=>/الأبعاد/.test(b.title)],
   ['المحتوى العلمي',b=>b.title.includes('الحزمة العلمية')]
  ]);
  if(i===2)organizeTiles([
   ['مختبرات ومحاكاة تفاعلية',b=>/^(مختبر|المختبر والمحاكاة)/.test(b.title)],
   ['الحسابات والتمارين السريعة',b=>typeof b.onclick==='function'&&!/الحزمة|تقرير/.test(b.title)],
   ['المواد والتوثيق',b=>/الحزمة|تقرير/.test(b.title)]
  ]);
  if(i===13)organizeTiles([
   ['التصميم والتجميع',b=>/فتح مصنع|اختيار المكونات/.test(b.title)],
   ['مختبرات الأطراف',b=>b.title.startsWith('مختبر')],
   ['المحتوى العلمي',b=>b.title.includes('الحزمة العلمية')]
  ]);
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
  const form=(label,fields,table,extra={},composition=null)=>{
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
     let payload={...extra};
     for(const [key,v] of new FormData(f)){
      const type=f.elements.namedItem(key).type;
      payload[key]=type==='number'?Number(v):type==='datetime-local'?new Date(v).toISOString():v.trim()
     }
     if(composition)payload=composition(payload);
     if(!payload||payload.deadline&&payload.starts>=payload.deadline)throw Error();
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
   if(owner)form('إنشاء موسم',[['title','اسم الموسم'],['category','تصنيف الموسم: بحث علمي، هندسي، ابتكاري'],['brief','مسألة الموسم','text',800,3],['starts','البداية بالتوقيت المحلي','datetime-local'],['deadline','إغلاق التسليم','datetime-local']],'seasons');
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
   const phaseHeading=add('h3',now<Date.parse(season.starts)?'قريباً':open?'التسجيل والتسليم':final?'نهاية الموسم':'مرحلة التحكيم');
   add('p',season.category+' · '+season.brief);
   add('p','آخر تسليم '+new Date(season.deadline).toLocaleString('ar')+' • إعلان النتائج '+new Date(season.closing).toLocaleString('ar'));
   async function finalResults(seasonID){
    const {data,error}=await sbClient.rpc('bio_league_standings',{p_season:seasonID});
    if(error||typeof data?.closed!=='boolean'||!Array.isArray(data.standings))throw Error();
    return data
   }
   const [teams,entries,judges]=await Promise.all(['teams','entries','judges'].map(t=>rows(t,id)));
   const mine=teams.find(t=>t.captain===uid),judge=judges.some(j=>j.judge===uid);
   let judgedTeams=new Set();
   let official=null;
   try {official=await finalResults(id);}catch{}
   if(official?.closed)phaseHeading.textContent='النتائج النهائية';
   if(judge&&!mine&&!open&&!final&&!official?.closed){
    const reply=await sbClient.from('bio_scores').select('team').eq('season',id).eq('judge',uid);
    if(reply.error||!Array.isArray(reply.data))throw Error();
    judgedTeams=new Set(reply.data.map(mark=>mark.team));
   }

   if(token!==revision)return;
   const notice=add('p',official?.closed?'صدرت نتائج الموسم':final?'النتائج الرسمية غير متاحة من الخادم حالياً':(open?'المتبقي للتسليم':'المتبقي لإعلان النتيجة')+' · '+Math.ceil((Date.parse(open?season.deadline:season.closing)-now)/3600000)+' ساعة');notice.className='notice';
   if(!official?.closed&&open&&now>=Date.parse(season.starts)&&club?.approved&&!mine&&!judge)form('تسجيل الفريق الرسمي',[],'teams',{season:id,club:club.id,university:club.university,squad:club.squad});
   if(mine){
    add('h3',mine.squad);
    if(entries.some(e=>e.team===mine.id))add('p','تم استلام المشاركة.');
    else if(open&&!official?.closed){
     const research=/بحث|بحوث|research/i.test(season.category||'');
     if(research){
      add('p','مسار البحوث: سلّم ملخصاً واحداً للفريق. أدرج DOI أو مرجع الدليل نصّاً، دون بيانات خاصة أو ملفات غير منشورة.');
      form('تسليم بحث الفريق',[['title','عنوان البحث','text',160,3],['question','سؤال البحث','text',420,10],['method','المنهج','text',800,20],['evidence','النتائج والدليل أو DOI','text',780,10],['limits','الحدود وما لا تثبته النتائج','text',530,10]],'entries',{},p=>{
       const labels=[['title','العنوان'],['question','السؤال'],['method','المنهج'],['evidence','الدليل'],['limits','الحدود']];
       if(!labels.every(([k])=>typeof p[k]==='string'&&p[k].length>2))return null;
       const answer=labels.map(([k,l])=>l+': '+p[k]).join('\n\n');
       return answer.length<=3000?{season:id,team:mine.id,answer}:null;
      });
     }else form('تسليم نهائي لمرة واحدة',[['answer','الحل والأدلة','text',3000,10]],'entries',{season:id,team:mine.id});
    }
   }
   if(judge&&!mine&&!open&&!final&&!official?.closed)for(const entry of entries){
    add('h3',teams.find(t=>t.id===entry.team)?.squad);
    const answer=add('p',entry.answer);answer.style.whiteSpace='pre-wrap';
    if(judgedTeams.has(entry.team))add('p','تم التحكيم');
    else form('اعتماد الدرجة',[['design','التصميم من 40','number',40],['evidence','الأدلة من 40','number',40],['clarity','العرض من 20','number',20],['note','تعليل الدرجة','text',500,3]],'scores',{season:id,team:entry.team})
   }
   add('h3',official?.closed?'الترتيب حسب متوسط درجات المحكّمين من 100':'الفرق المسجلة');
   const list=add('ol','');
   for(const t of official?.closed?official.standings:teams){
    const profile=add('details','',add('li','',list));
    add('summary',t.university+' · '+t.squad,profile);
    add('p',season.title+' · '+season.category,profile);
    if(official?.closed)add('p',t.average===null?'دون تقييم':'المركز '+t.rank+' · '+Number(t.average).toFixed(2)+' / 100',profile);
    const past=add('div','',profile);
    button(profile,'سجل الجامعة عبر المواسم',async()=>{
     past.replaceChildren();
     try{for(const old of seasons.filter(x=>Date.parse(x.closing)<=Date.now())){
      const archived=await finalResults(old.id);
      const result=archived.closed&&archived.standings.find(x=>x.university===t.university);
      if(result)add('p',old.title+' · '+result.squad+' · '+(result.average==null?'دون تقييم':Number(result.average).toFixed(2)+' / 100'),past)
     }if(!past.children.length)add('p','لا توجد نتائج مؤرشفة.',past)}catch{add('p','تعذر تحميل الأرشيف',past)}
    })
   }
  }catch{if(token===revision)show('تعذر الوصول إلى خدمة المواسم. يلزم اتصال وخدمة مهيأة. لا تُحتسب نقاط السجل المحلي ضمن الدوري.')}
 }
 let selectedSeason='';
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
 function identity(){return records.find(x=>x.kind==='settings'&&x.section==='0'&&x.state==='published')?.meta||{}}
 function drawMenu(){
  const brand=identity();
  root.style.setProperty('--brandChoice',({'كحلي':'#12395a','بترولي':'#16596a'})[brand.palette]||'#086c69');
  extras.forEach(n=>n.remove());extras=[];
  nav.querySelectorAll('.bioNavLabel').forEach(n=>n.remove());
  const order=links.map((btn,i)=>({btn,i,row:records.find(r=>r.kind==='settings'&&r.section===String(i)&&r.state!=='trash')}));
  for(const row of records.filter(r=>r.kind==='section'&&r.section==='root'&&r.state==='published')){
   const btn=button(nav,'',()=>custom(row));extras.push(btn);order.push({btn,i:-1,row})
  }
  for(const {btn,i,row} of order){
   const label=row?.title||names[i],idx=Number(row?.meta.icon??(i<0?3:i));
   if(i>=0)titles[i]=label;
   btn.title=label;btn.setAttribute('aria-label',label);
   btn.innerHTML=icon(Number.isInteger(idx)&&idx>=0&&idx<paths.length?idx:3);node(btn,'span',label);
   btn.style.display=(i>=0&&!mainOrder.includes(i))||(i===10&&!review())||(i===ARCHIVE_ROUTE&&!readable(ARCHIVE_ROUTE))||(i!==0&&i!==10&&i!==ARCHIVE_ROUTE&&!has(i<0?row.id:String(i),'view'))||hidden.includes(String(i))&&i>0&&i!==10?'none':'flex';
  }
  for(const group of navSets){
   const entries=order.filter(x=>x.btn.style.display!=='none'&&(group.key==='custom'?x.i<0:group.ids.includes(x.i)));
   entries.sort((a,b)=>(a.row?.meta.order??mainOrder.indexOf(a.i))-(b.row?.meta.order??mainOrder.indexOf(b.i)));
   if(!entries.length)continue;
   if(group.label)node(nav,'span',group.label).className='bioNavLabel';
   for(const x of entries)nav.append(x.btn);
  }
 }
 function custom(row){
  if(!has(row.id,"view"))return;
  page(0);introHero.hidden=true;tiles.classList.remove('bioDashboard');tiles.replaceChildren();view=row.id;q('h2').textContent=row.title;q('.intro').textContent=row.body;
  links.concat(extras).forEach(b=>b.setAttribute('aria-current',String(b.title===row.title)));mount();
  if(row.meta.availability&&row.meta.availability!=='متاح'&&rank!=='owner'){area.replaceChildren();node(area,'p',row.meta.availability)}
 }
 async function refresh(){
  const id=++generation;
  let user;
  try{
   user=(await sbClient.auth.getUser()).data?.user;
   let name='';
   if(user)try{name=(await sbClient.from('profiles').select('full_name').eq('id',user.id).maybeSingle()).data?.full_name}catch{}
   if(id!==generation)return;
   const [role,data,mask]=await Promise.all([user?sbClient.rpc('bio_rank'):{data:''},sbClient.from('bio_items').select('*').order('updated',{ascending:false}),sbClient.rpc('bio_hidden')]);
   if(id!==generation)return;
   if(role.error||data.error||mask.error){
    records=[];rank=uid='';hidden=[];drawMenu();arrive(user,name);countAlerts();throw Error()
   }
   records=Array.isArray(data.data)?data.data:[];rank=role.data||'';uid=user?.id||'';hidden=Array.isArray(mask.data)?mask.data:[];
   rights={};
   if(rank){
    const sections=[...titles.map((_,i)=>String(i)),...records.filter(x=>x.kind==='section').map(x=>x.id)];
    const access=await sbClient.rpc('bio_rights',{sections});
    if(id!==generation)return;
    if(!access.error&&access.data)rights=access.data
   }
   drawMenu();mount();arrive(user,name);countAlerts();return true
  }catch{if(id===generation){if(!attempted)arrive(user,'');area.replaceChildren();node(area,'small',user?'خدمة المحتوى الإضافي غير متصلة. الأدوات الأساسية متاحة.':'سجّل الدخول للوصول إلى محتوى حسابك وحقيبتك الخاصة.');}return false}
 }
 async function save(payload,p){
  if(busy)return;busy=true;
  const out=node(p,'output','جارٍ الحفظ…');
  try{
   const res=await sbClient.rpc('bio_save',{payload});
   if(res.error||!res.data)throw Error();
   if(await refresh()){
    if(payload.kind==='settings')await page(Number(view)||0);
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
   if(key!=='0'&&key!=='10')inputs.availability=field(p,'حالة العرض',m.availability||'متاح',['متاح','قيد التطوير','قيد الصيانة']);
   if(key==='0'){
    inputs.welcome=field(p,'رسالة شاشة الدخول',m.welcome||'');
    inputs.mission=field(p,'رؤية الموسوعة',m.mission||'','textarea');
    inputs.palette=field(p,'لون الهوية',m.palette||'فيروزي',['فيروزي','كحلي','بترولي'])
   }
   inputs.tour=field(p,'نص الجولة التعريفية',m.tour||'');
   if(kind==='settings')for(const [name,fn] of actions[Number(key)]||[])inputs['label'+fn]=field(p,'اسم الأداة • '+name,m['label'+fn]||name);
   inputs.order=field(p,'الترتيب',m.order??(mainOrder.includes(+key)?mainOrder.indexOf(+key):mainOrder.length),'number');inputs.icon=field(p,'رقم الأيقونة من 0 إلى 13',m.icon??(Number(key)||0),'number')
  }else{
   if(kind==='جهاز'){
    inputs.department=field(p,'قسم المستشفى',m.department||devices[0][0],[...new Set(devices.map(d=>d[0]))]);
    inputs.department.disabled=Number.isInteger(m.base);
    for(const [key,label] of Object.entries({parts:'المكونات',task:'المهمة الهندسية',fault:'وصف العطل',yes:'الإجابة الصحيحة',no:'الخيار الآخر'}))inputs[key]=field(p,label,m[key])
   }
   if(priv)inputs.category=field(p,'نوع السجل',m.category||'مادة',['الجامعة والقسم والمرحلة','مادة','محاضرة','جدول دراسي','امتحان','مهمة','نتيجة','تقرير فحص','تقرير تجربة','سيرة ذاتية','تقدم تعليمي']);
   for(const [k,t] of Object.entries({group:'الجامعة أو المسار',topic:'المجال أو المادة',level:'المستوى أو المرحلة',date:'التاريخ والوقت',source:'رابط المصدر المرخّص'}))inputs[k]=field(p,t,m[k],priv&&k==="date"&&!m[k]?"datetime-local":"text");
   if(priv){
    inputs.emailReminder=field(p,'تذكير بريدي للموعد عبر خدمة الاختبار المحلية','','checkbox');inputs.emailReminder.checked=m.emailReminder===true;
    inputs.minutes=field(p,'مدة الموعد بالدقائق',m.minutes??60,'number');
    inputs.repeat=field(p,'تكرار الموعد',m.repeat||'مرة واحدة',['مرة واحدة','يومي','أسبوعي']);
   }
   if(priv)inputs.progress=field(p,'التقدم من 0 إلى 100',m.progress||0,'number');
   if(['سؤال','سيناريو'].includes(kind))for(const [k,t] of Object.entries({answer:'الإجابة الصحيحة',other:'البديل الخاطئ',reason:'التفسير العلمي'}))inputs[k]=field(p,t,m[k]);
   if(kind==='تجربة'){inputs.factor=field(p,'معامل التحويل الخطي',m.factor??1,'number');inputs.unit=field(p,'وحدة الناتج',m.unit)}
  }
  const upload=field(p,'صورة أو PDF مرخّص حتى 1 ميغابايت','','file');upload.accept='image/png,image/jpeg,image/webp,application/pdf';
  const remove=field(p,'إزالة المرفق القديم','','checkbox');
  button(p,'معاينة قبل الحفظ',async()=>{
   preview.replaceChildren();const meta={...m};delete meta.title;delete meta.body;
   for(const [k,v] of Object.entries(inputs))meta[k]=v.type==='checkbox'?v.checked:v.type==='number'?Number(v.value):v.value.trim();
   if(priv){
    if(meta.date&&Number.isFinite(Date.parse(meta.date)))meta.dueUtc=new Date(meta.date).toISOString();else delete meta.dueUtc;
    if(meta.emailReminder&&!meta.dueUtc){node(preview,'output','أدخل موعداً صالحاً للتذكير.');return}
   }
   if(remove.checked){delete meta.file;delete meta.filename}
   const f=upload.files[0];
   try{
    if(!title.value.trim()||title.value.length>180||body.value.length>12000||meta.progress<0||meta.progress>100||meta.icon<0||meta.icon>=paths.length||meta.source&&!/^https:\/\//i.test(meta.source))throw Error();
    if(priv&&(!Number.isInteger(meta.minutes)||meta.minutes<1||meta.minutes>1440))throw Error();
    if(kind==='جهاز'&&(!body.value.trim()||!meta.parts||!meta.task||!meta.fault||!meta.yes||!meta.no||meta.yes===meta.no))throw Error();
    if(inputs.answer&&(!meta.answer||!meta.other||!meta.reason||meta.answer===meta.other||!meta.source))throw Error();
    if(['مرجع','كتاب','بحث','فرصة عمل','تدريب صيفي'].includes(kind)&&!meta.source)throw Error();
    if(f){
     if(f.size>1048576||!upload.accept.split(',').includes(f.type))throw Error();
     meta.file=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(f)});meta.filename=f.name
    }
   }catch{node(preview,'output','تحقق من العنوان والحقول ورابط المصدر HTTPS وحجم المرفق.');return}
   const state=priv?'private':kind==='report'||kind==='مراجعة أرشيفية'||!has(key,'publish')&&!section||old?.state==='pending'?'pending':'published';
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
  if(typeof m.source==='string'&&m.source.trim())node(box,'p','مصدر المادة: '+m.source);
  const bar=node(box,'div');bar.className='tiles';
  if(row.state==='private'||rank==='owner'&&['published','trash','hidden'].includes(row.state)){
   const history=node(box,'div');button(bar,'النسخ السابقة',()=>versions(history,row))
  }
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
  const can=['settings','section'].includes(row.kind)?has(row.section,'manage'):has(row.section,'edit')&&has(row.section,'publish');
  if(row.state==='private'||(can&&row.kind!=='مراجعة أرشيفية')&&['published','hidden'].includes(row.state)||row.author===uid&&['pending','rejected'].includes(row.state)&&row.kind!=='report')button(bar,'تعديل',()=>compose(box,row.section,row.kind,row));
  if(can&&['published','hidden','trash'].includes(row.state)){
   button(bar,row.state==='published'?'إخفاء':'استعادة',()=>change(row.state==='published'?'hidden':'published'));
   if(row.state!=='trash'&&has(row.section,'delete'))button(bar,'نقل إلى السلة',()=>change('trash'))
  }
  if(has(row.section,'review')&&row.state==='pending'&&row.author!==uid){
   if(row.kind!=='report'&&has(row.section,'approve'))button(bar,'اعتماد ونشر',()=>change('published'));button(bar,'رفض أو إغلاق',()=>change('rejected'))
  }
  if(rank&&row.state==='published'&&row.section==='9'){
   button(bar,'تعليق',()=>compose(box,'9','تعليق',null,{parent:row.id,title:'رد على '+row.title}));
   button(bar,'إبلاغ',()=>compose(box,'9','report',null,{parent:row.id,title:'بلاغ عن '+row.title}))
  }
 }
function archive(panel,key){
  panel.replaceChildren();
  const source=loadStore(),list=[];
  function collect(category,path,rows){
   if(!Array.isArray(rows))return;
   rows.forEach((v,index)=>{
    if(!v||typeof v!=='object')return;
    const title=String(v.title||v.name||v.term||v.question||v.word||v.label||category+' '+(index+1));
    const ref=path+'/'+(v.id||v.key||title);
    const current=records.find(x=>x.state==='published'&&x.kind==='مراجعة أرشيفية'&&x.meta.ref===ref);
    const body=Object.entries(v).filter(([k,x])=>typeof x==='string'&&x&&!/^(id|title|name|term|word|label|email|author|image|avatar|url|user|phone|created|updated|approved|reviewer|submitted|status|workflow|added|owner|editor)/i.test(k)&&!x.startsWith('data:')).map(([k,x])=>k+' — '+x).join('\n');
    list.push({category,ref,title:current?.title||title,body:current?.body||body})
   })
  }
  if(key==='1'){
   for(const [name,rows] of Object.entries(source.items||{}))collect(source.departments.find(d=>d.key===name)?.name||name,'items/'+name,rows);
   collect('أجهزة وتقنيات','devicesTechLimbs',source.devicesTechLimbs)
  }
  if(key==='2')collect('المختبرات','virtualLabs',source.virtualLabs);
  if(key==='3'){collect('القاموس','dictionary',source.dictionary);collect('المكتبة','library',source.library)}
  if(key==='7')collect('المشاريع','projects',source.projects);
  if(key==='9')collect('أفكار الفريق','teamIdeas',source.teamIdeas);
  if(!list.length)return node(panel,'p','لا توجد مواد قديمة محمّلة في هذا القسم.');
  node(panel,'p','راجع النص قبل الإرسال. تبقى النسخة الأصلية محفوظة. تُنشر المراجعة المعتمدة في القسم.');
  const search=field(panel,'البحث في الأرشيف'),results=node(panel,'div');
  search.oninput=()=>{
   results.replaceChildren();
   for(const item of list.filter(x=>(x.title+x.category+x.body).toLowerCase().includes(search.value.trim().toLowerCase()))){
    const box=node(results,'details');node(box,'summary',item.category+' · '+item.title);node(box,'p',item.body);
    button(box,'اقتراح مراجعة',()=>{box.open=true;compose(box,key,'مراجعة أرشيفية',null,item)})
   }
   if(!results.children.length)node(results,'p','لا توجد نتائج')
  };search.oninput()
 }
 async function versions(panel,row){
  panel.replaceChildren();const who=uid;
  try{
   const r=await sbClient.rpc('bio_versions',{target:row.id});
   if(r.error||!Array.isArray(r.data))throw Error();
   if(!r.data.length)node(panel,'p','لا توجد إصدارات أقدم.');
   for(const v of r.data){
    const details=node(panel,'details');node(details,'summary',v.title+' • '+new Date(v.saved).toLocaleString('ar'));
    node(details,'p',v.body);
    button(details,'اختيار هذه النسخة',()=>{
     const b=button(details,'تأكيد استعادة السجل ومرفقاته',async()=>{
      b.disabled=true;
      try{
       if(!who||who!==uid)throw Error();
       const saved=await sbClient.rpc('bio_restore',{target:row.id,version_id:v.seq,expected:row.updated});
       if(saved.error||saved.data!==row.id)throw Error();
       if(await refresh())node(area,'output','تمت الاستعادة وحُفظت النسخة السابقة.')
      }catch{node(panel,'output','تعذرت الاستعادة. راجع الصلاحية وحداثة السجل.')}
     });b.focus()
    })
   }
  }catch{node(panel,'output','لم تتوفر خدمة نسخ السجلات. تحقق من ترحيل الاستعادة.')}
 }
 function desktopAlerts(){
  if(!uid||!('Notification' in window)||Notification.permission!=='granted'||!remembered(keyFor('notify')))return;
  const pending=alerts().filter(a=>!remembered(keyFor('read.'+a.id))&&!remembered(keyFor('sent.'+a.id)));
  if(!pending.length)return;
  try{
   const who=uid,notice=new Notification('BIOMEDAPP',{body:'لديك مستجدات في الموسوعة. افتح الإشعارات لمراجعتها.',tag:'biomedapp'});
   notice.onclick=()=>{if(who===uid){window.focus();bell.click()}notice.close()};
   pending.forEach(a=>remember(keyFor('sent.'+a.id)))
  }catch{}
 }
 function notificationPreferences(actions){
  if(!uid||!('Notification' in window)||!window.isSecureContext)return;
  const k=keyFor('notify');
  button(actions,remembered(k)?'إيقاف إشعارات الجهاز':'تفعيل إشعارات الجهاز',async()=>{
   if(remembered(k)){memory.delete(k);try{localStorage.removeItem(k)}catch{}welcome.close();return}
   try{
    if(await Notification.requestPermission()!=='granted')throw Error();
    remember(k);desktopAlerts();welcome.close()
   }catch{node(actions,'output','لم يُمنح الإذن بإظهار الإشعارات.')}
  })
 }

const permissionLabels={view:'العرض',add:'الإضافة',edit:'التعديل',delete:'الحذف',publish:'النشر',review:'المراجعة',approve:'الاعتماد',manage:'إدارة القسم'};
 let rights={};
 function has(section,op){
  if(!rank)return op==='view';
  if(rank==='owner')return true;
  const fallback={view:true,add:true,edit:editor(),delete:editor(),publish:editor(),review:review(),approve:review(),manage:manager()};
  return rights[section]?.[op]??fallback[op]
 }
 function ownerConsole(container){
  const card=node(container,'div');card.className='ownerPanel';
  node(card,'small','BIOMEDAPP   /   OWNER CONTROL CENTER');
  node(card,'h3','مركز تحكم المالك');
  const tools=node(card,'div');tools.className='tiles';
  const panel=node(card,'div');
  const select=(p,label,items)=>{
   const n=node(node(p,'label',label),'select');
   for(const [key,text] of items)node(n,'option',text).value=key;
   return n
  };
  const sections=()=>titles.map((t,i)=>[String(i),t]).filter(([id])=>id!=='root').concat(records.filter(x=>x.kind==='section'&&x.state==='published').map(x=>[x.id,x.title]));
  button(tools,'الأقسام والقوائم',()=>{
   panel.replaceChildren();
   const target=select(panel,'القسم',sections().filter(([id])=>id!=='10'));
   const sheet=node(panel,'div');
   target.onchange=()=>{
    const v=target.value,custom=records.find(x=>x.id===v),cfg=records.find(x=>x.section===v&&x.kind==='settings'&&x.state!=='trash');
    if(custom)compose(sheet,custom.section,'section',custom);
    else compose(sheet,v,'settings',cfg,{title:titles[v],body:descriptions[v]})
   };target.onchange()
  });
  button(tools,'الهوية والترحيب',()=>{panel.replaceChildren();compose(panel,'0','settings',records.find(x=>x.section==='0'&&x.kind==='settings'&&x.state!=='trash'),{title:titles[0],body:descriptions[0]})});
  button(tools,'إعلان عام',()=>compose(panel,'0','إعلان'));
  button(tools,'إدارة المنافسات',()=>{page(6);league()});
  button(tools,'طلبات المراجعة',()=>{panel.replaceChildren();const queue=records.filter(x=>x.state==='pending');node(panel,'p','بانتظار المراجعة • '+queue.length);queue.forEach(x=>entry(panel,x))});
  button(tools,'سلة المحذوفات',()=>{panel.replaceChildren();const trash=records.filter(x=>x.state==='trash');node(panel,'p','عناصر محذوفة • '+trash.length);trash.forEach(x=>entry(panel,x))});
  let pending=false;
  async function control(cmd){
   if(rank!=='owner'||pending)return;
   if(cmd.op!=='list'&&!confirm('تأكيد التغيير المحدد؟ سيُسجّل القرار في سجل الإدارة.'))return;
   pending=true;const feedback=node(panel,'output','جارٍ التحقق…');
   try{
    const r=await sbClient.rpc('bio_control',{cmd});
    if(r.error||!r.data||rank!=='owner')throw Error();
    if(cmd.op==='list'){render(r.data);return}
    if(r.data.ok!==true)throw Error();
    const list=await sbClient.rpc('bio_control',{cmd:{op:'list'}});
    if(list.error||!list.data)throw Error();
    render(list.data);node(panel,'output','تم حفظ القرار وتحديث القائمة.')
   }catch{feedback.textContent='تعذر تأكيد العملية. تحقق من الصلاحية والبيانات ثم أعد تحميل القائمة.'}
   finally{pending=false}
  }
  button(tools,'إدارة الحسابات والصلاحيات',()=>control({op:'list'}));
  function render(data){
   panel.replaceChildren();
   const group=title=>{const g=node(panel,'details');node(g,'summary',title);return g};
   const members=data.members.map(m=>[m.id,(m.name||'عضو')+' • '+m.id.slice(0,8)]);
   const roles=data.roles.map(r=>[r.id,r.label]);
   const form=group('الرتب المخصصة');
   const label=field(form,'اسم الرتبة');
   button(form,'إنشاء رتبة',()=>control({op:'create',label:label.value.trim()}));
   if(roles.length){
    const role=select(form,'الرتبة',roles);
    button(form,'تغيير الاسم',()=>control({op:'rename',role_id:role.value,label:label.value.trim()}));
    button(form,'حذف الرتبة ومنحها',()=>control({op:'drop',role_id:role.value}));
    if(members.length){
     const member=select(form,'العضو',members);
     for(const [op,title] of [['assign','إسناد الرتبة'],['unassign','سحب الرتبة']])button(form,title,()=>control({op,target:member.value,role_id:role.value}));
     for(const a of data.assignments)node(form,'p',new Map(members).get(a.member)+' • '+new Map(roles).get(a.role_id))
    }
   }
   if(members.length){
    const account=group('حالة الحساب والرتبة الأساسية');
    const target=select(account,'العضو',members),role=select(account,'الرتبة',Object.entries({student:'طالب',contributor:'مساهم',reviewer:'مراجع علمي',editor:'محرر علمي',content_manager:'مدير المحتوى',super_admin:'المدير الرئيسي'})),active=field(account,'حساب مفعّل','','checkbox');
    target.onchange=()=>{const m=data.members.find(x=>x.id===target.value);role.value=m.role;active.checked=m.active};target.onchange();
    button(account,'حفظ حالة الحساب',()=>control({op:'account',target:target.value,role:role.value,active:active.checked}))
   }
   const access=group('صلاحيات المحتوى حسب القسم');access.open=true;
   node(access,'p','المنع الصريح يتقدّم على السماح. اترك الخيار على «موروث» لاستخدام الصلاحيات الأخرى. يلزم السماح بالمراجعة والاعتماد معاً لقبول مساهمة.');
   const scope=select(access,'تطبيق على',[['member','عضو'],['role','رتبة مخصصة'],['team','فريق معتمد'],['university','جامعة معتمدة']]);
   const pane=node(access,'div');
   scope.onchange=()=>{
    pane.replaceChildren();
    const opts=({member:members,role:roles,team:data.teams.map(x=>[x.id,x.name]),university:data.universities.map(x=>[x.id,x.name])})[scope.value];
    if(!opts.length)return node(pane,'p','لا توجد عناصر متاحة لهذا النطاق.');
    const target=select(pane,'الجهة',opts),section=select(pane,'القسم',sections());
    const grid=node(pane,'div');grid.className='rightsGrid';const fields={};
    for(const [name,text] of Object.entries(permissionLabels))fields[name]=select(grid,text,[['','موروث'],['true','سماح'],['false','منع']]);
    const expires=field(pane,'انتهاء المنح والمنع • اتركه فارغاً للدوام','','datetime-local');
    target.onchange=section.onchange=()=>{
     const rule=data.rules.find(r=>r.scope===scope.value&&r.subject===target.value&&r.section===section.value);
     for(const [k,f] of Object.entries(fields))f.value=String(rule?.rights[k]??'');
     const d=rule?.expires&&new Date(rule.expires);
     expires.value=d?new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16):''
    };target.onchange();
    const args=()=>({scope:scope.value,target:target.value,section:section.value});
    button(pane,'تطبيق الصلاحيات',()=>{
     const rights=Object.fromEntries(Object.entries(fields).filter(([,x])=>x.value).map(([k,f])=>[k,f.value==='true']));
     if(!Object.keys(rights).length)return node(pane,'output','حدد صلاحية واحدة أو استخدم إلغاء التخصيص.');
     return control({op:'rule',...args(),rights,expires:expires.value?new Date(expires.value).toISOString():null})
    });
    button(pane,'إلغاء التخصيص',()=>control({op:'clear',...args()}))
   };scope.onchange()
  }
 }

 function mount(){
  area.replaceChildren();
  setArchive();
  if(view===String(ARCHIVE_ROUTE))return;
  if(view==='0')renderDashboard();
  const currentStatus=records.find(x=>x.kind==='settings'&&x.section===view&&x.state==='published')?.meta.availability;
  if(rank!=='owner'&&currentStatus&&currentStatus!=='متاح'){
   tiles.replaceChildren();lesson.replaceChildren();node(area,'p',currentStatus);return
  }
  if(view==='11'){classroom();return}
  const key=view,i=Number(key),config=records.find(x=>x.section===key&&x.kind==='settings'&&x.state!=='trash');
  if(titles[i])q('h2').textContent=titles[i];
  if(titles[i])for(const [label,fn] of actions[i]){
   const b=tiles.querySelector('[data-legacy="'+fn+'"]');if(!b)continue;
   const text=config?.meta['label'+fn]||label;b.title=text;b.setAttribute('aria-label',text);b.querySelector('span').textContent=text
  }
  if(config){q('.intro').textContent=config.body;fileLink(area,config.meta)}
  const bar=node(area,'div');bar.className='tiles';const panel=node(area,'div');
  if(has(key,'manage')&&(i!==0&&i!==10||rank==='owner')){
   if(i!==10&&titles[i])button(bar,'تخصيص القسم',()=>compose(panel,key,'settings',config,{title:titles[i],body:q('.intro').textContent}));
   button(bar,'قسم فرعي جديد',()=>compose(panel,key,'section'));
   if(i===10)button(bar,'قسم رئيسي جديد',()=>compose(panel,'root','section'))
  }
  if(editor()&&[1,2,3,7,9].includes(i))button(bar,'مراجعة الأرشيف',()=>archive(panel,key));
  if(rank&&i!==10&&has(key,'add')){
   const options=(groups[i]||'مقال|مرجع|درس').split('|');
   button(bar,has(key,'publish')?'إضافة محتوى':'مساهمة علمية',()=>{
    panel.replaceChildren();const pick=field(panel,'التصنيف',options[0],options),form=node(panel,'div');
    pick.onchange=()=>compose(form,key,pick.value);pick.onchange()
   });
   if([1,2,5,8].includes(i))button(bar,'سجل خاص',()=>compose(panel,'5','personal',null,{category:({1:'تقرير فحص',2:'تقرير تجربة',8:'سيرة ذاتية'})[i]}))
  }
  const rows=records.filter(x=>i===10&&review()?x.state!=='private':x.section===key&&x.kind!=='settings'&&(x.state!=='trash'||editor()));
  if(i===10&&rank==='owner'){
   ownerConsole(area);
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
   const plans=schedule();
   if(plans.length){
    const agenda=node(area,'details');agenda.open=true;node(agenda,'summary','جدولي • '+plans.length);
    for(const item of plans){
     const {x:plan,start,end,delta}=item;
     const clash=plans.some(other=>item!==other&&other.start<end&&other.end>start);
     const line=node(agenda,'p',(clash?'تعارض مواعيد • ':'')+(delta<0?'فات الموعد':delta<86400000?'خلال 24 ساعة':'قادم')+' · '+plan.title+' · '+new Date(start).toLocaleString('ar')+' • '+(plan.meta.minutes||60)+' دقيقة');
     line.className='notice';
     const days=({'يومي':1,'أسبوعي':7})[plan.meta.repeat];
     if(days)button(line,'إنجاز ونقل للموعد التالي',()=>{
      const d=new Date(start);d.setDate(d.getDate()+days);
      const date=new Date(d.getTime()-60000*d.getTimezoneOffset()).toISOString().slice(0,16);
      return save({...plan,meta:{...plan.meta,date,dueUtc:d.toISOString(),progress:0}},line)
     });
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
const welcome=node(document.body,'dialog');welcome.id='bioWelcome';welcome.dir='rtl';welcome.setAttribute('aria-labelledby','bioWelcomeTitle');
 const tools=document.createElement('div');tools.className='bioTools';q('article').prepend(tools);
 const memory=new Set();
 let actor='',display='',attempted='';
 const keyFor=(type,who=actor)=>'biomed.v3.'+type+'.'+(who||'guest');
 function remembered(k){try{return memory.has(k)||localStorage.getItem(k)==='1'}catch{return memory.has(k)}}
 function remember(k){memory.add(k);try{localStorage.setItem(k,'1')}catch{}}
 function panel(title,subtitle,index,firstWelcome=false){
  welcome.replaceChildren();
  if(firstWelcome){
   const logo=node(welcome,'img');logo.className='bio-welcome-logo';logo.src='./icon-192.png';
   logo.alt='شعار موسوعة الطب الحياتي';logo.width=112;logo.height=112;
  }else{
   const badge=node(welcome,'div');badge.className='bioBadge';badge.innerHTML=icon(index);
  }
  const heading=node(welcome,'h2',title);heading.id='bioWelcomeTitle';heading.tabIndex=-1;
  node(welcome,'p',subtitle);
  const actions=node(welcome,'div');actions.className='bioActions';
  if(!welcome.open)welcome.showModal();heading.focus({preventScroll:true});welcome.scrollTop=0;
  welcome.oncancel=null;return actions
 }
 async function endTour(){
  const destination=new URLSearchParams(location.hash.slice(1));
  remember(keyFor('intro'));welcome.close();
  if(!await restoreAtlasLocation(destination))await page(0);
  q('h2').focus({preventScroll:true});root.scrollIntoView({block:'start'})
 }
 function mission(){
  const actions=panel('كلمة النظام',identity().mission||'رؤيتنا أن يجد طالب الطب الحياتي بالعربية طريقاً واضحاً من دراسة المبدأ إلى فهم الجهاز والعمل الهندسي.',4);
  for(const [label,text] of [['رسالتنا','نجمع الشرح العلمي والتجربة والمراجعة في مكان واحد.'],['أهدافنا','تنمية مهارات التحليل والتصميم والتوثيق، وربط الجامعات بالمشاريع المشتركة.'],['دورك','جرّب المحاكاة، وشارك مشروعك ومصادرك، وساعد زملاءك بتصحيح معلومة أو اقتراح تجربة.']]){
   const p=node(welcome,'p');node(p,'strong',label+' • ');p.append(text);actions.before(p)
  }
  button(actions,'الانتقال إلى الرئيسية',endTour);welcome.oncancel=e=>{e.preventDefault();endTour()}
 }
 function greeting(){
  const actions=panel('أهلاً بك'+(display?'، '+display:''),'يسعدنا انضمامك إلى مجتمع موسوعة الطب الحياتي.',0);
  button(actions,'قراءة كلمة النظام',mission);welcome.oncancel=e=>{e.preventDefault();endTour()}
 }
 function tour(){
  const route=[...nav.children].map(b=>links.indexOf(b)).filter(i=>i>=0&&links[i].style.display!=='none'&&(i!==10||review()));
  const step=n=>{
   const i=route[n],actions=panel(titles[i],records.find(r=>r.kind==='settings'&&r.section===String(i)&&r.state==='published')?.meta.tour||records.find(r=>r.kind==='settings'&&r.section===String(i)&&r.state==='published')?.body||descriptions[i],i);
   const count=node(welcome,'small','جولة الأقسام • '+(n+1)+' من '+route.length);
   const meter=node(welcome,'progress');meter.max=route.length;meter.value=n+1;meter.setAttribute('aria-label','تقدّم الجولة');actions.before(count,meter);
   button(actions,n+1===route.length?'إنهاء الجولة':'التالي',()=>n+1===route.length?greeting():step(n+1));
   if(n)button(actions,'السابق',()=>step(n-1));
   button(actions,'تخطي الجولة',greeting);
   welcome.oncancel=e=>{e.preventDefault();greeting()}
  };step(0)
 }
 function account(tab){
  welcome.close();window.skipGuestTeamJoin?.();window.openAccountModal(tab)
 }
 function arrive(user,name){
  const who=user?.id||'';
  actor=who;display=String(name||user?.user_metadata?.full_name||user?.email?.split('@')[0]||'').slice(0,75);
  if(typeof isPasswordRecoveryMode!=='undefined'&&isPasswordRecoveryMode)return;
  if(attempted===keyFor('intro')||remembered(keyFor('intro'))||location.hash.includes('type=recovery')||document.querySelector('#accountModal.open')&&!who)return;
  attempted=keyFor('intro');
  if(who){tour();return}
  const actions=panel('موسوعة الطب الحياتي',identity().welcome||'استكشف أجهزة المستشفى الافتراضي، وطبّق ما تتعلّمه في المختبرات الهندسية.',1,true);
  button(actions,'تسجيل الدخول',()=>account('login'));button(actions,'إنشاء حساب',()=>account('register'));
  button(actions,'التصفح كزائر',()=>{window.skipGuestTeamJoin?.();tour()});
  welcome.oncancel=e=>{e.preventDefault();window.skipGuestTeamJoin?.();endTour()}
 }
 button(tools,'الإعدادات',()=>{
  const actions=panel('الإعدادات','التفضيلات والجولة التعريفية',5);
  button(actions,'إعادة الجولة',tour);
  button(actions,actor?'الملف الشخصي':'تسجيل الدخول',()=>account(actor?'profile':'login'));
  const theme=window.toggleThemeMode;
  if(typeof theme==='function')button(actions,document.body.classList.contains('dark-mode')?'الوضع النهاري':'الوضع الليلي',()=>{theme();welcome.close()});
  if(uid&&rank)button(actions,'نسخة حقيبتي',backupPanel);
  button(actions,'إغلاق',()=>welcome.close())
 });
 function myItems(){return records.filter(x=>x.kind==='personal'&&x.state==='private'&&x.author===uid)}
 function snapshot(){return {version:1,owner:uid,created:new Date().toISOString(),items:myItems().map(({title,body,meta})=>({title,body,meta}))}}
 function readCopy(raw){
  const data=JSON.parse(raw);
  if(!uid||data.owner!==uid||data.version!==1||!Array.isArray(data.items)||!data.items.every(x=>typeof x?.title==='string'&&x.title.trim()&&x.title.length<=180&&typeof x.body==='string'&&x.body.length<=12000&&x.meta&&typeof x.meta==='object'&&!Array.isArray(x.meta)&&Object.values(x.meta).every(v=>v===null||['string','number','boolean'].includes(typeof v))))throw Error();
  const seen=new Set(myItems().map(r=>r.title));
  return data.items.filter(x=>{if(seen.has(x.title))return false;seen.add(x.title);return true})
 }
 function backupPanel(){
  const who=uid,actions=panel('نسخة حقيبتي','تنزيل نسخة JSON غير مشفّرة من سجلات حقيبتك الخاصة المحمّلة حالياً فقط. قد تشمل مرفقات مضمنة في هذه السجلات. لا تشمل القاعات الدراسية أو الحسابات أو الملفات المخزّنة خارج سجلات الحقيبة. احتفظ بها في مكان آمن. الاستعادة تعيد سجلات الحقيبة المفقودة دون استبدال الموجود.',5);
  const out=node(welcome,'output');out.setAttribute('aria-live','polite');
  button(actions,'تنزيل نسخة الحقيبة • '+myItems().length,()=>{
   if(!who||who!==uid)return;
   const link=node(welcome,'a');link.download='BIOMEDAPP-'+new Date().toISOString().slice(0,10)+'.json';
   const blob=new Blob([JSON.stringify(snapshot())],{type:'application/json'});if(blob.size>32000000){link.remove();out.textContent='تتجاوز النسخة حد الاستعادة البالغ 32 ميغابايت.';return}const url=link.href=URL.createObjectURL(blob);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
  });
  const input=field(welcome,'استعادة سجلات الحقيبة من ملف JSON','','file');input.accept='.json';
  const confirmBox=node(welcome,'div');confirmBox.className='bioActions';
  input.onchange=async()=>{
   confirmBox.replaceChildren();out.textContent='';
   try{
    const f=input.files[0];if(!f||f.size>32000000)throw Error();
    const rows=readCopy(await f.text());out.textContent='سجلات الحقيبة الجديدة • '+rows.length;
    if(rows.length)button(confirmBox,'تأكيد استعادة سجلات الحقيبة',async()=>{
     confirmBox.replaceChildren();input.disabled=true;let done=0;
     try{for(const x of rows){
      if(!who||uid!==who||!welcome.open||!confirmBox.isConnected)break;
      const result=await sbClient.rpc('bio_save',{payload:{section:'5',kind:'personal',state:'private',title:x.title,body:x.body,meta:x.meta}});
      if(result.error||!result.data)break;done++
     }}catch{}finally{out.textContent='استُعيد '+done+' من '+rows.length+' من سجلات الحقيبة.';await refresh();input.disabled=false}
    })
   }catch{out.textContent='تعذّر قراءة نسخة الحقيبة. اختر ملف JSON صالحاً لهذا الحساب حتى 32 ميغابايت.'}
  };button(actions,'إغلاق',()=>welcome.close())
 }
 function schedule(){
  const now=Date.now();
  return myItems().filter(x=>x.meta.date&&Number.isFinite(Date.parse(x.meta.date))&&Number(x.meta.progress||0)<100).map(x=>{
   const start=Date.parse(x.meta.date),end=start+60000*(Number(x.meta.minutes)||60);
   return {x,start,end,delta:start-now}
  }).sort((a,b)=>a.start-b.start)
 }
 function alerts(){
  const due=schedule().filter(p=>p.delta<86400000).map(p=>({id:p.x.id+p.x.updated,text:(p.delta<0?'فات الموعد • ':'خلال 24 ساعة • ')+p.x.title,i:5}));
  for(const x of records)if(x.state==='published'&&['خبر بطولة','إعلان'].includes(x.kind)&&Number(x.section)>=0&&Number(x.section)<10&&Number.isInteger(Number(x.section))&&!hidden.includes(x.section))due.push({id:x.id+x.updated,text:x.title,i:Number(x.section)});
  return due
 }
 function countAlerts(){
  desktopAlerts();const n=alerts().filter(a=>!remembered(keyFor('read.'+a.id))).length;
  bell.querySelector('span').textContent='الإشعارات'+(n?' • '+n:'');bell.setAttribute('aria-label',bell.textContent)
 }
 button(tools,'الدعم والحقوق',()=>window.openSupportRightsSection()).dataset.legacy=support[1];
 const bell=button(tools,'الإشعارات',()=>{
  const items=alerts(),actions=panel('الإشعارات',items.length?'المواعيد والإعلانات المنشورة':'لا توجد إشعارات حالياً.',6);
  notificationPreferences(actions);for(const a of items){
   const b=button(actions,'',()=>{remember(keyFor('read.'+a.id));countAlerts();welcome.close();page(a.i)});
   b.querySelector('span').textContent=(remembered(keyFor('read.'+a.id))?'':'● ')+a.text;b.setAttribute('aria-label',b.textContent)
  }
  if(items.length)button(actions,'تحديد الكل كمقروء',()=>{items.forEach(a=>remember(keyFor('read.'+a.id)));countAlerts();welcome.close()});
  button(actions,'إغلاق',()=>welcome.close())
 });
 setInterval(()=>{if(!document.hidden)countAlerts()},60000);

 drawMenu();page(0);home.dataset.atlasReady='true';
 const initialRevision=revision;
 async function restoreAtlasLocation(params){
  const key=params.get('area');
  const archive=key==='biomedical-sections'||key==='medical-devices'&&params.get('topic')==='archive';
  let target=null,model=null;
  if(archive&&readable(ARCHIVE_ROUTE))target=ARCHIVE_ROUTE;
  else if(key==='medical-devices'&&readable(12)&&readable(1))target=12;
  else if(key==='hospital3d'&&readable(1))target=1;
  else if(key==='sampling-lab'&&readable(2))target=2;
  else{
   const id=params.get('device3d'),origin=params.get('origin3d');
   const section=origin==='hospital'?1:origin==='catalog'?12:null;
   if(id&&section&&readable(section)&&readable(1)){
    model=catalogue().find(({d,row})=>deviceModelId(d,row)===id);
    if(model)target=section;
   }
  }
  if(target===null)return false;
  if(home.style.display==='none')window.goHome();
  const expected=revision+1;
  await page(target);
  if(model&&view===String(target)&&revision===expected)device(model.d,model.row);
  return true;
 }
 const routeNow=()=>restoreAtlasLocation(new URLSearchParams(location.hash.slice(1)));
 window.addEventListener('hashchange',()=>{if(location.hash)void routeNow();});
 window.addEventListener('pageshow',e=>{
  if(!e.persisted)return;
  if(location.hash)void routeNow();
  else if(home.style.display!=='none')void page(0);
 });
 refresh().then(async()=>{if(revision===initialRevision)await routeNow();});
 if(typeof sbClient!=='undefined')sbClient?.auth?.onAuthStateChange?.((event)=>{
  if(!['SIGNED_OUT','SIGNED_IN','USER_UPDATED'].includes(event))return;
  generation++;welcome.close();attempted='';actor=display='';hidden=[];records=[];rank=uid='';countAlerts();area.replaceChildren();lesson.replaceChildren();drawMenu();page(0);setTimeout(refresh,0)
 });

})();



