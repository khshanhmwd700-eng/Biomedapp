/* Local academic review. No persistence, network, remote markup or evaluated content. */
(function (root) {
  "use strict";
  const schema = "biomedapp-science-preview-v1";
  const maxFileBytes = 2 * 1024 * 1024;
  const categories = {
    devices: "الأجهزة الطبية", imaging: "التصوير الطبي", prosthetics: "الأطراف والمساند",
    electronics: "الإلكترونيات الطبية", biosignals: "الإشارات الحيوية",
    imgproc: "معالجة الصور", labequip: "الأجهزة المختبرية", clinical: "الهندسة السريرية",
    biomaterials: "المواد الحيوية", biomechanics: "الميكانيك الحيوي", informatics: "المعلوماتية"
  };
  const labels = {
    catalog: "الدروس والأجهزة", dictionary: "القاموس", library: "المراجع", projects: "المشاريع",
    hospital: "سيناريوهات المستشفى", labs: "الحاسبات والتجارب", quiz: "أسئلة المراجعة",
    tracks: "مسارات التعلّم", workshops: "ورش المحاكاة", review: "مسودات مراجعة الأطلس"
  };
  const text = (value, limit = 8000) => typeof value === "string" ? value.trim().slice(0, limit) : "";
  const normalized = value => text(value).normalize("NFKC").toLowerCase()
    .replace(/[\u0640\u064b-\u065f\u0670]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const strings = value => Array.isArray(value) ? value.map(x => text(x, 500)).filter(Boolean).slice(0, 40) : [];
  function list(value, name) {
    if (!Array.isArray(value) || value.length > 350) throw Error("بنية غير صالحة: " + name);
    return value;
  }
  const isRow = x => x && typeof x === "object" && !Array.isArray(x);
  function labValue(id, values) {
    const allowed = {lab1:2,lab2:1,lab3:2,lab4:2,lab5:2,lab6:2,lab7:2,lab8:3};
    if (!Object.hasOwn(allowed,id) || !Array.isArray(values) || allowed[id] !== values.length ||
        values.some(v=>typeof v!=="number" || !Number.isFinite(v))) return null;
    const [a,b,c]=values;
    let result;
    switch(id){
      case "lab1": if(b===0)return null; result=a/b;break;
      case "lab2": if(a<=0)return null; result=60/a;break;
      case "lab3": if(b===0)return null; result=a/b;break;
      case "lab4": if(b<=0)return null; result=a*b;break;
      case "lab5": if(b<=0)return null; result=a/b;break;
      case "lab6": if(b===0)return null; result=100*(a-b)/b;break;
      case "lab7": if(a<0||b<=0)return null; result=Math.abs(a-Math.round(a/b)*b);break;
      case "lab8": if(!Number.isInteger(a)||a<=0||b<=0||c<=0)return null; result=a*b*c;break;
    }
    return Number.isFinite(result) ? result : null;
  }
  function preparePack(raw) {
    if (!isRow(raw) || raw.schema !== schema || !isRow(raw.catalog) || !isRow(raw.catalog.items) || !isRow(raw.training)) {
      throw Error("هذا ليس ملف معاينة BIOMEDAPP الموحّد.");
    }
    const groups=Object.fromEntries(Object.keys(labels).map(k=>[k,[]]));
    const seen=new Map(); let duplicates=0;
    const add=(group,row,title,extra={},key="")=>{
      if(!isRow(row)||!text(title))return;
      const id=text(row.id,160);
      const token=key || (id ? "id:"+id : "title:"+normalized(title));
      if(!seen.has(group))seen.set(group,new Set());
      if(seen.get(group).has(token)){duplicates++;return;}
      seen.get(group).add(token);
      const record={id,title:text(title,500),...extra};
      groups[group].push(record);
      return record;
    };
    for(const [category,rows] of Object.entries(raw.catalog.items)){
      if(!Object.hasOwn(categories,category))throw Error("قسم علوم غير معروف.");
      for(const r of list(rows,category)){
        if(!isRow(r))continue;
        add("catalog",r,r.title||r.ar,{categoryKey:category,category:categories[category],term:text(r.en,500),
          body:text(r.description),detail:text(r.physics),diagram:strings(r.diagram),
          source:text(r.source),note:text(r.safety),question:text(r.quizQ),answer:text(r.quizA)});
      }
    }
    const ids=new Map(groups.catalog.map(r=>[r.id,r.title]));
    for(const r of list(raw.catalog.dictionary,"القاموس")){
      if(!isRow(r))continue;
      add("dictionary",r,r.ar||r.en,{term:text(r.en,500),body:text(r.def),detail:text(r.example)});
    }
    for(const r of list(raw.catalog.library,"المراجع")){
      if(!isRow(r))continue;
      add("library",r,r.title,{category:text(r.cat,500),body:text(r.desc),source:text(r.url||r.link)},
        text(r.url||r.link) ? "source:"+text(r.url||r.link) : "");
    }
    const training=raw.training;
    for(const r of list(training.labs,"التجارب")){
      if(!isRow(r))continue;
      add("labs",r,r.title,{category:text(r.area,500),body:text(r.method),detail:text(r.formula,300),
        inputs:Array.isArray(r.inputs)&&r.inputs.length<=3&&r.inputs.every(Number.isFinite)?r.inputs:[],
        unit:text(r.unit,80),question:text(r.q),answer:text(r.a),source:text(r.source)});
    }
    const labNames=new Map(groups.labs.map(r=>[r.id,r.title]));
    for(const r of list(raw.catalog.projects,"المشاريع")){
      if(!isRow(r))continue;
      add("projects",r,r.title,{body:text(r.problem),detail:text(r.method),
        diagram:[labNames.get(text(r.labId)),text(r.deliverable)].filter(Boolean)});
    }
    let unresolved=0;
    const scenarios=new Map();
    for(const ward of list(training.hospital,"المستشفى")){
      if(!isRow(ward))continue;
      for(const s of list(ward.scenarios,"السيناريوهات")){
        if(!isRow(s))continue;
        const device=ids.get(text(s.deviceId));
        if(!device){unresolved++;continue;}
        const category=text(ward.name,500);
        const key=JSON.stringify([s.deviceId,s.incident,s.operation,s.exercise,s.safety,s.debrief].map(v=>text(v)));
        const previous=scenarios.get(key);
        if(previous){
          if(category&&!previous.wards.includes(category))previous.wards.push(category);
          previous.category=previous.wards.join("، ");
          duplicates++;
          continue;
        }
        const record=add("hospital",s,text(s.incident)||device,{category,wards:[category].filter(Boolean),term:device,
          body:text(s.operation),detail:text(s.exercise),note:text(s.safety),
          question:text(s.incident),answer:text(s.debrief)},"scenario:"+key);
        if(record)scenarios.set(key,record);
      }
    }
    for(const r of list(training.quiz,"الأسئلة")){
      if(isRow(r))add("quiz",r,r.q,{question:text(r.q),answer:text(r.a)},"question:"+normalized(r.q));
    }
    for(const r of list(training.tracks,"المسارات")){
      if(isRow(r))add("tracks",r,r.title,{body:text(r.assessment),diagram:strings(r.labs).map(x=>labNames.get(x)||x)});
    }
    for(const r of list(training.workshops,"الورش")){
      if(Array.isArray(r))add("workshops",{},r[0],{body:text(r[1]),question:"دوّن ملاحظتك بعد تنفيذ المحاكاة.",answer:text(r[2])});
      else if(isRow(r))add("workshops",r,r.title,{body:text(r.method),answer:text(r.answer)});
    }
    for(const r of list(raw.review,"الأطلس")){
      if(!isRow(r)||!isRow(r.meta))continue;
      const target=ids.get(text(r.meta.deviceId));
      if(!target){unresolved++;continue;}
      const base=r.meta.base;
      if(!Number.isInteger(base)||base<0){unresolved++;continue;}
      add("review",r,r.title,{base,deviceId:text(r.meta.deviceId,160),term:target,body:text(r.body),source:text(r.meta.source),
        note:"مسودة مراجعة: لا تستبدل المادة المنشورة."},"base:"+base);
    }
    const baseline=new Set(stringsAny(raw.baselineIds));
    for(const row of groups.catalog) row.legacyMatch=Boolean(row.id&&baseline.has(row.id));
    const overlaps=groups.catalog.filter(row=>row.legacyMatch).length;
    return {groups,duplicates,unresolved,overlaps};
  }
  function stringsAny(value){
    return Array.isArray(value) ? value.slice(0,1000).map(x=>text(x,160)).filter(Boolean) : [];
  }
  function targetForHash(hash) {
    const data=new URLSearchParams(typeof hash==="string"?hash.replace(/^#/,""):"");
    const wanted=data.get("section");
    const section=Object.hasOwn(labels,wanted)?wanted:"catalog";
    const area=data.get("area");
    return {section,area:section==="catalog"&&Object.hasOwn(categories,area)?area:null};
  }
  function reviewPlan(pack){
    const {groups}=pack;
    return {
      schema:"biomedapp-science-review-plan-v1",
      state:"pending_review",
      automaticPublish:false,
      checklist:[
        "تحقق من الإسناد والترخيص والمراجعة التخصصية.",
        "قارن المعرّفات والمحتوى، ولا تستبدل سجلاً قائمًا تلقائياً.",
        "احفظ رقم النسخة السابقة وتحقق من إمكانية استعادتها في بيئة معزولة.",
        "يلزم اعتماد مستقل وتحقق من صلاحيات الخادم قبل أي نشر."
      ],
      catalog:groups.catalog.map(r=>({id:r.id,category:r.categoryKey,proposed:r.legacyMatch?"compare_existing":"review_new_candidate"})),
      atlas:groups.review.map(r=>({base:r.base,deviceId:r.deviceId,proposed:"compare_existing_atlas_card"})),
      totals:Object.fromEntries(Object.entries(groups).map(([key,rows])=>[key,rows.length])),
      duplicatesOmitted:pack.duplicates,
      unresolvedLinks:pack.unresolved
    };
  }
  function bind(doc){
    const input=doc.getElementById("packFile"),select=doc.getElementById("packSection");
    if(!input || !select)return;
    const status=doc.getElementById("packStatus"),search=doc.getElementById("packSearch");
    const pane=doc.getElementById("packRows"),count=doc.getElementById("packCount");
    const controls=doc.getElementById("packControls"),reviewButton=doc.getElementById("packReviewPlan");
    const destination=targetForHash(root?.location?.hash);
    let current=null,generation=0,figures={},area=destination.area;
    if(reviewButton)reviewButton.disabled=true;
    reviewButton?.addEventListener("click",()=>{
      if(!current)return;
      const json=JSON.stringify(reviewPlan(current),null,2);
      const url=root.URL.createObjectURL(new Blob([json],{type:"application/json"}));
      const link=doc.createElement("a");link.href=url;link.download="BIOMEDAPP-science-review-pending.json";
      doc.body.append(link);link.click();link.remove();
      setTimeout(()=>root.URL.revokeObjectURL(url),1000);
    });
    const node=(tag,value)=>{const el=doc.createElement(tag);if(value!==undefined)el.textContent=value;return el;};
    const append=(parent,tag,value)=>{const el=node(tag,value);parent.append(el);return el;};
    function card(r){
      const a=node("article");
      append(a,"h3",r.title);
      if(r.legacyMatch)append(a,"p","مسودة مرتبطة بمعرّف مادة موجودة سابقاً؛ لم تُنشأ نسخة ثانية داخل الموسوعة.");
      if(r.category||r.term){const p=append(a,"p",[r.category,r.term].filter(Boolean).join(" • "));p.className="meta";}
      for(const line of [r.body,r.detail,r.note])if(line)append(a,"p",line);
      if(r.diagram?.length){const ul=append(a,"ul");r.diagram.forEach(x=>append(ul,"li",x));}
      if(r.source){const d=append(a,"details");append(d,"summary","بيانات المرجع (نص)");append(d,"p",r.source);}
      if(r.question && r.answer){
        append(a,"p",r.question);
        const t=append(a,"textarea");t.setAttribute("aria-label","محاولتك");
        const b=append(a,"button","عرض نص الإجابة بعد المحاولة");b.disabled=true;b.type="button";
        const result=append(a,"p");result.hidden=true;
        t.addEventListener("input",()=>{b.disabled=!text(t.value);result.hidden=true;});
        b.addEventListener("click",()=>{if(text(t.value)){result.textContent=r.answer;result.hidden=false;}});
      }
      if(r.inputs?.length&&labValue(r.id,r.inputs)!==null){
        const line=append(a,"div");line.className="inputs";
        const controls=r.inputs.map((value,i)=>{
          const label=append(line,"label","مدخل "+(i+1)+" ");
          const input=append(label,"input");input.type="number";input.step="any";input.value=value;return input;
        });
        const b=append(a,"button","احسب المثال الاصطناعي");b.type="button";
        const answer=append(a,"p");answer.setAttribute("role","status");
        b.addEventListener("click",()=>{
          const args=controls.map(x=>x.value.trim()===""?NaN:Number(x.value));
          const result=labValue(r.id,args);
          answer.textContent=result===null?"أدخل قيماً صالحة وفق حدود المثال.":String(Number(result.toPrecision(10)))+" "+r.unit;
        });
      }
      return a;
    }
    function render(){
      pane.replaceChildren();if(!current)return;
      const query=normalized(search.value);
      const group=current.groups[select.value]||[];
      const rows=area&&select.value==="catalog"?group.filter(r=>r.categoryKey===area):group;
      const visible=query?rows.filter(r=>normalized([r.title,r.category,r.term,r.body].join(" ")).includes(query)):rows;
      count.textContent=visible.length+" مادة";
      const frag=doc.createDocumentFragment(), shown=new Set();
      for(const r of visible){
        const uri=figures[r.categoryKey];
        if(uri&&!shown.has(r.categoryKey)){
          shown.add(r.categoryKey);
          const f=append(frag,"figure"),img=append(f,"img");
          img.src=uri;img.loading="lazy";
          img.alt="رسم تعليمي لقسم "+r.category+(r.diagram.length?" — "+r.diagram.join("، "):"");
          append(f,"figcaption","BIOMEDAPP • الرسم الأصلي دون تعديل • CC BY 4.0");
        }
        frag.append(card(r));
      }
      pane.append(frag);
    }
    select.addEventListener("change",()=>{area=null;render();});
    search.addEventListener("input",render);
    async function loadText(read, verifiedEmbedded = false){
      const mark=++generation;
      current=null;figures={};controls.hidden=true;pane.replaceChildren();count.textContent="";
      if(reviewButton)reviewButton.disabled=true;
      try{
        const raw=await read();
        const incoming=JSON.parse(raw);
        const parsed=preparePack(incoming);
        if(mark!==generation)return;
        current=parsed;
        // Only the privately generated standalone artifact embeds audited static figures.
        // A selected JSON file cannot supply image or link destinations.
        if(verifiedEmbedded&&isRow(incoming.figures)){
          figures=Object.fromEntries(Object.entries(incoming.figures).filter(([key,uri])=>
            Object.hasOwn(categories,key)&&typeof uri==="string"&&uri.length<18000&&/^data:image\/svg\+xml;base64,[A-Za-z0-9+/]+={0,2}$/.test(uri)));
        }
        select.replaceChildren(...Object.entries(labels).map(([id,label])=>{const o=node("option",label);o.value=id;return o;}));
        search.value="";select.value=destination.section;area=destination.area;controls.hidden=false;
        if(reviewButton)reviewButton.disabled=false;
        status.textContent="المعاينة جاهزة. تكرارات مستبعدة: "+parsed.duplicates+"، روابط غير محلولة: "+parsed.unresolved+
          "، سجلات تتطابق بالمعرّف مع النسخة السابقة (لم تُستبدل): "+parsed.overlaps+"."+
          (area?" تم فتح "+categories[area]+". غيّر القسم لعرض بقية المواد.":"");
        render();
      }catch(error){if(mark===generation)status.textContent="تعذّر تجهيز المعاينة. "+(error instanceof SyntaxError?"تحقق من صيغة JSON.":text(error?.message,120));}
    }
    input.addEventListener("change",()=>{
      const file=input.files?.[0];
      if(file)void loadText(()=>{
        if(file.size>maxFileBytes)throw Error("الملف أكبر من حد المعاينة المحلي.");
        return file.text();
      });
    });
    const embedded=doc.getElementById("packEmbedded");
    if(embedded)void loadText(()=>embedded.textContent,true);
  }
  const api={schema,preparePack,labValue,targetForHash,reviewPlan,bind};
  if(typeof module==="object"&&module.exports)module.exports=api;
  if(root?.document)bind(root.document);
})(typeof window==="undefined" ? null : window);
