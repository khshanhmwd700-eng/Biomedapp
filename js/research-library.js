/* BIOMEDAPP bibliography: original Arabic reading notes, not full article copies. */
(() => {
 'use strict';
 const sources=Object.freeze([
  ['إشارات القلب','PTB-XL: مجموعة بيانات لتخطيط القلب','Wagner وآخرون','Scientific Data، 2020، المقال 154','10.1038/s41597-020-0495-6','يعرض البحث وصف البيانات وتقسيمات التدريب والاختبار. راقب توزيع السجلات بحسب صاحبها قبل مقارنة الطرق.'],
  ['الإشارات الحيوية','PhysioNet: بيانات وأدوات الإشارات الفسيولوجية','Goldberger وآخرون','Circulation، 2000، المجلد 101','10.1161/01.cir.101.23.e215','يعرّف البحث أرشيف الإشارات وأدوات تحليلها. فرّق بين تعريف مجموعة البيانات ووثائق الأداة قبل تطبيق طريقة منشورة.'],
  ['تنظيم صور الدماغ','BIDS: بنية لتنظيم بيانات أبحاث التصوير العصبي','Gorgolewski وآخرون','Scientific Data، 2016، المقال 160044','10.1038/sdata.2016.44','يناقش البحث توحيد أسماء الملفات والبيانات الوصفية. جرّب تنظيم ملفات وهمية بحيث يستطيع باحث آخر فهمها دون تخمين.'],
  ['الأطراف والإشارات العضلية','NinaPro: بيانات الإشارات العضلية لأبحاث الأطراف الصناعية','Atzori وآخرون','Scientific Data، 2014، المقال 140053','10.1038/sdata.2014.53','يوثّق البحث بيانات الإشارات العضلية والحركة. فرّق بين إعادة تجربة على نفس المثال واختبارها على مجموعة مستقلة.']
 ]);
 function el(p,n,t){const x=document.createElement(n);if(t)x.textContent=t;p.append(x);return x;}
 function render(panel){
  panel.replaceChildren();
  el(panel,'h3','بحوث ومراجع علمية');
  const uploads=el(panel,'section');uploads.className='info-box';
  el(uploads,'h4','دراسات تطبيقية قابلة للتنزيل');
  el(uploads,'p','دراسات أصلية قصيرة مبنية على بيانات افتراضية. مواد تعليمية وليست أبحاثاً محكّمة.');
  for(const [title,file] of [['أثر المتوسط المتحرك على الاستجابة','moving-average.pdf'],['المتوسط وحدود القراءات المتكررة','repeat-measurement.pdf']]){
    const a=el(uploads,'a',title+' · PDF');a.href='./assets/research/'+file;a.download=file;a.className='themed-btn';a.style.margin='4px';
  }
  el(panel,'p','فهرس ببليوغرافي وملخّصات قراءة بالعربية. الأرقام المرجعية مكتوبة دون روابط خارجية، ولا تُعاد استضافة المقالات هنا.');
  for(const [tag,title,author,venue,doi,note] of sources){
   const item=el(panel,'article');item.className='info-box';
   el(item,'span',tag).className='clinical-tag';el(item,'h4',title);
   el(item,'p',author+' • '+venue);el(item,'p',note);
   const code=el(item,'code',doi);code.dir='ltr';code.setAttribute('aria-label','DOI: '+doi);
  }
 }
 window.BIOMEDAPP_RESEARCH_LIBRARY=Object.freeze({render});
})();
