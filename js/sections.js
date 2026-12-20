/* ============================================================================
   موسوعة الطب الحياتي — الأقسام، الأجهزة والمواضيع، القاموس، المشاريع، والمختبر
   File: js/sections.js
   ============================================================================ */

const QUALITY_REPORTS_STORAGE_KEY = "biomedapp_scientific_quality_reports_v1";
const COMPLETED_TOPICS_STORAGE_KEY = "biomedapp_completed_topics_v1";

function safeSectionsEscapeText(str) {
  if (typeof escapeText === "function") return escapeText(str);
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeSectionsEscapeAttr(str) {
  if (typeof escapeJsAttr === "function") return escapeJsAttr(str);
  return String(str || "")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function safeSectionsHttpUrl(value) {
  const raw = String(value || "").trim();
  if (!raw || /[\u0000-\u0020\\]/.test(raw)) return "";
  try {
    const parsed = new URL(raw, typeof location !== "undefined" ? location.href : "https://biomedapp.invalid/");
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
  } catch (_) { return ""; }
}

function safeSectionsImageUrl(value) {
  const raw = String(value || "").trim();
  if (/^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(raw)) return raw;
  return safeSectionsHttpUrl(raw);
}

function safeSectionsAttachmentUrl(value) {
  const raw = String(value || "").trim();
  return /^data:(?:application\/pdf|image\/(?:png|jpeg|gif|webp|svg\+xml)|text\/(?:plain|csv));base64,[a-z0-9+/=]+$/i.test(raw) ? raw : "";
}

function safeSectionsToast(msg) {
  if (typeof showToast === "function") {
    showToast(msg);
  } else if (msg) {
    console.log(msg);
  }
}

function loadQualityReportsStore() {
  try {
    const raw = localStorage.getItem(QUALITY_REPORTS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function saveQualityReportsStore(list) {
  try {
    localStorage.setItem(QUALITY_REPORTS_STORAGE_KEY, JSON.stringify(list));
  } catch (e) {}
}

function loadCompletedTopicsSet() {
  try {
    const raw = localStorage.getItem(COMPLETED_TOPICS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch (e) {
    return new Set();
  }
}

function saveCompletedTopicsSet(setObj) {
  try {
    localStorage.setItem(COMPLETED_TOPICS_STORAGE_KEY, JSON.stringify(Array.from(setObj)));
  } catch (e) {}
}

function getCurrentUserUniversityName() {
  if (typeof currentProfile !== "undefined" && (currentProfile?.university_name || currentProfile?.university)) {
    return String(currentProfile.university_name || currentProfile.university).trim();
  }
  if (
    typeof extractUniversityFromEmail === "function" &&
    typeof currentSessionUser !== "undefined" &&
    currentSessionUser?.email
  ) {
    const extracted = extractUniversityFromEmail(currentSessionUser.email);
    if (extracted) return String(extracted).trim();
  }
  const badgeUni = document.getElementById("userUniversityBadge")?.textContent?.trim() || "";
  if (badgeUni) return badgeUni.split("•")[0].trim();
  const headerUni = document.getElementById("headerUniText")?.textContent?.trim() || "";
  return headerUni;
}

function getIconSvg(type) {
  const svgs = {
    device: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 10a6 6 0 0 0 12 0V4"/><path d="M10 16a6 6 0 0 0 12 0v-3"/><circle cx="22" cy="11" r="2"/></svg>`,
    limb: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 20h6l2-7 4-3-2-3-5 2-2-5H7v16z"/></svg>`,
    robot: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4"/><circle cx="9" cy="13" r="1.5"/><circle cx="15" cy="13" r="1.5"/></svg>`,
    brace: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 4c2 3 2 5 0 8s-2 5 0 8"/><path d="M16 4c-2 3-2 5 0 8s2 5 0 8"/><path d="M8 12h8"/></svg>`,
    wave: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12h4l2-6 4 12 2-6h8"/></svg>`,
    scan: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 12h18"/></svg>`,
    mat: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 3 20 8 20 16 12 21 4 16 4 8"/></svg>`,
    rehab: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>`
  };
  return svgs[type] || svgs.device;
}

// Original local illustrations for known seed records and scientific categories.
const biomedArchiveArt = new Map(Object.entries({"seed-devices":["جهاز مراقبة العلامات الحيوية (Patient Monitor)","devices/device-09"],"seed-prosthetics":["طرف علوي إلكتروني (Myoelectric Arm)","devices/device-27"],"seed-robotics":["روبوت المساعدة الجراحية","sections/archive-robotics"],"seed-orthotics":["مسند مفصل الركبة (Knee Orthosis)","sections/archive-orthotics"],"seed-biosignals":["تخطيط القلب الكهربائي (ECG)","devices/device-13"],"seed-imaging":["التصوير بالموجات فوق الصوتية (Ultrasound)","devices/device-12"],"seed-biomaterials":["سبائك التيتانيوم الطبية (Ti-6Al-4V)","sections/archive-metals"],"seed-rehab":["جهاز إعادة التأهيل الحركي للأطراف","sections/archive-rehab"],"dev-ecg-1":["جهاز تخطيط القلب الكهربائي","devices/device-13"]}));
const biomedDepartmentArt = new Map(Object.entries({"devices":"sections/medical-devices","imaging":"devices/device-21","prosthetics":"sections/prosthetics-factory","electronics":"devices/device-29","biosignals":"devices/device-13","imgproc":"sections/archive-imaging-analysis","labequip":"devices/device-23","clinical":"sections/career-center","biomaterials":"sections/archive-metals","biomechanics":"devices/device-28","informatics":"sections/archive-data","robotics":"sections/archive-robotics","orthotics":"sections/archive-orthotics","rehab":"sections/archive-rehab"}));
function biomedLegacyImage(item, detail=false) {
  const attached = safeSectionsImageUrl(item.image);
  const source = biomedArchiveArt.get(item.id);
  if (attached && (detail || attached.startsWith('data:image/'))) return { url: attached, drawing: false };
  return source?.[0] === item.title ? { url: './assets/'+source[1]+'.svg', drawing: true } : null;
}

function renderDepartmentsGrid(storeData) {
  const store = storeData || (typeof loadStore === "function" ? loadStore() : null);
  const grid = document.getElementById("departmentsGrid");
  if (!grid || !store) return;
  const depts = Array.isArray(store.departments) && store.departments.length
    ? store.departments
    : (typeof DEFAULT_DEPARTMENTS !== "undefined" ? DEFAULT_DEPARTMENTS : []);

  grid.innerHTML = depts.map((d) => {
    const count = ((store.items && store.items[d.key]) || []).length;
    const art = biomedDepartmentArt.get(d.key);
    const photo = window.BIOMEDAPP_PHOTOS?.archive?.[d.key];
    const visual = art || photo
      ? `<img class="bioDeptArt" src="${photo?.url||'./assets/'+art+'.svg'}" alt="" width="480" height="270" loading="lazy" decoding="async">`
      : `<div class="icon-circle">${getIconSvg(d.icon)}</div>`;
    return `<div class="bioDeptTile"><div class="dept-card" role="button" tabindex="0" onkeydown="if(!event.repeat &amp;&amp; (event.key==='Enter'||event.key===' ')){event.preventDefault();this.click();}" onclick="openDepartment('${safeSectionsEscapeAttr(d.key)}')">${visual}<h3>${safeSectionsEscapeText(d.title)}</h3><p>${safeSectionsEscapeText(d.overview||d.note)}</p><span class="dept-count-chip">${count} موضوع / جهاز</span></div></div>`;
  }).join("");
}

function openDepartment(deptKey) {
  if (typeof loadStore !== "function") return;
  const store = loadStore();
  const dept = (store.departments || []).find((d) => d.key === deptKey);
  if (!dept) return;
  if (typeof activeDeptKey !== "undefined") activeDeptKey = deptKey;
  if (typeof activeItemId !== "undefined") activeItemId = null;
  if (typeof editingItemId !== "undefined") editingItemId = null;
  if (typeof filterMode !== "undefined") filterMode = "all";
  if (typeof activeClinicalFilter !== "undefined") activeClinicalFilter = "";
  if (typeof activeSubBranchFilter !== "undefined") activeSubBranchFilter = "";
  if (typeof sortEssentialFirst !== "undefined") sortEssentialFirst = false;

  clearBranchForm();
  if (typeof hideAllSections === "function") hideAllSections();
  const sec = document.getElementById("branchSection");
  if (sec) sec.style.display = "block";
  const titleEl = document.getElementById("branchPageTitle");
  if (titleEl) titleEl.textContent = dept.title;
  const subEl = document.getElementById("branchSubNote");
  if (subEl) subEl.textContent = dept.note || "";
  const searchEl = document.getElementById("branchSearchInput");
  if (searchEl) searchEl.value = "";
  renderSubBranchChips(deptKey);
  renderBranch(deptKey);
  let practice=document.getElementById('bioBranchPractice');
  if(!practice&&sec){
    practice=document.createElement('section');practice.id='bioBranchPractice';practice.className='info-box';
    const note=document.getElementById('branchSubNote');
    if(note)note.after(practice);else sec.prepend(practice);
  }
  if(practice){
    const added=window.BIOMEDAPP_BRANCH_PRACTICE?.[deptKey]||[];
    practice.replaceChildren();practice.hidden=!added.length;
    if(added.length){
      const h=document.createElement('h3');h.textContent='خمسة مواضيع وتمارين تعليمية';practice.append(h);
      const note=document.createElement('p');note.textContent='إضافات تعليمية قيد المراجعة العلمية، بأمثلة افتراضية فقط.';practice.append(note);
      for(const [title,concept,task] of added){
        const row=document.createElement('details'),heading=document.createElement('summary');
        heading.textContent=title;row.append(heading);
        const body=document.createElement('p');body.textContent=concept;row.append(body);
        const exercise=document.createElement('p');exercise.textContent='جرّب: '+task;row.append(exercise);
        practice.append(row);
      }
    }
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderSubBranchChips(deptKey) {
  if (typeof loadStore !== "function") return;
  const store = loadStore();
  const list = (store.items && store.items[deptKey]) || [];
  const subs = [...new Set(list.map((x) => (x.subBranch || "").trim()).filter(Boolean))];
  const box = document.getElementById("subBranchFilterChips");
  if (!box) return;
  if (!subs.length) { box.innerHTML = ""; return; }
  const curSub = typeof activeSubBranchFilter !== "undefined" ? activeSubBranchFilter : "";
  box.innerHTML = `<button type="button" class="chip-btn ${curSub === "" ? "active" : ""}" onclick="setSubBranchFilter('')">كل الفروع</button>` +
    subs.map((s) => `<button type="button" class="chip-btn ${curSub === s ? "active" : ""}" onclick="setSubBranchFilter('${safeSectionsEscapeAttr(s)}')">${safeSectionsEscapeText(s)}</button>`).join("");
}

function setSubBranchFilter(sub) {
  if (typeof activeSubBranchFilter !== "undefined") activeSubBranchFilter = sub;
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  if (dk) {
    renderSubBranchChips(dk);
    renderBranch(dk);
  }
}

function selectFilterChip(mode, role, btn) {
  if (typeof filterMode !== "undefined") filterMode = mode;
  if (typeof activeClinicalFilter !== "undefined") activeClinicalFilter = role;
  document.querySelectorAll("#clinicalFilterChips .chip-btn").forEach((b) => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  if (dk) renderBranch(dk);
}

function toggleEssentialSort() {
  if (typeof sortEssentialFirst !== "undefined") sortEssentialFirst = !sortEssentialFirst;
  const flag = typeof sortEssentialFirst !== "undefined" ? sortEssentialFirst : false;
  document.getElementById("sortEssentialBtn")?.classList.toggle("active-sort", flag);
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  if (dk) renderBranch(dk);
}

function renderBranch(deptKey) {
  if (typeof loadStore !== "function") return;
  const store = loadStore();
  const q = (document.getElementById("branchSearchInput")?.value || "").trim().toLowerCase();
  const completedSet = loadCompletedTopicsSet();
  const fMode = typeof filterMode !== "undefined" ? filterMode : "all";
  const cFilter = typeof activeClinicalFilter !== "undefined" ? activeClinicalFilter : "";
  const sFilter = typeof activeSubBranchFilter !== "undefined" ? activeSubBranchFilter : "";
  const sortEss = typeof sortEssentialFirst !== "undefined" ? sortEssentialFirst : false;

  let list = [...((store.items && store.items[deptKey]) || [])];
  if (fMode === "essential") list = list.filter((x) => Boolean(x.essential));
  if (fMode === "role" && cFilter) list = list.filter((x) => x.clinicalRole === cFilter);
  if (sFilter) list = list.filter((x) => (x.subBranch || "").trim() === sFilter);
  if (q) {
    list = list.filter((x) =>
      [
        x.title,
        x.enTitle,
        x.acronym,
        x.subBranch,
        x.publishedByUni,
        x.description,
        x.physics,
        (x.parts || []).map((p) => `${p.name} ${p.role}`).join(" ")
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }
  if (sortEss) list.sort((a, b) => Number(Boolean(b.essential)) - Number(Boolean(a.essential)));
  const container = document.getElementById("branchItemsContainer");
  if (!container) return;
  if (!list.length) {
    container.innerHTML = `<div class="info-box" style="text-align:center; color:var(--text-muted);">لا توجد عناصر مطابقة حالياً في هذا القسم.</div>`;
    return;
  }
  container.innerHTML = list.map((item) => {
    const done = completedSet.has(item.id);
    const art = biomedLegacyImage(item);
    const pubUni = (item.publishedByUni || "").trim();
    return `
      <div class="item-title-card bioLegacyItem" role="button" tabindex="0" onkeydown="if(!event.repeat &amp;&amp; (event.key==='Enter'||event.key===' ')){event.preventDefault();this.click();}" onclick="openItemDetail('${safeSectionsEscapeAttr(item.id)}')">
        ${art ? `<img class="bioLegacyImage" src="${safeSectionsEscapeText(art.url)}" alt="" width="480" height="270" loading="lazy" decoding="async">` : ""}
        <div class="item-title-main">
          <h3 class="item-card-heading">${safeSectionsEscapeText(item.title)} ${item.acronym ? `<span style="color:var(--accent-dark);">(${safeSectionsEscapeText(item.acronym)})</span>` : ""}</h3>
          ${item.essential ? `<span class="essential-tag">أساسي</span>` : ""}
          ${item.clinicalRole ? `<span class="clinical-tag">${safeSectionsEscapeText(item.clinicalRole)}</span>` : ""}
          ${item.subBranch ? `<span class="clinical-tag">${safeSectionsEscapeText(item.subBranch)}</span>` : ""}
          ${pubUni ? `<span class="pulse-pill">تم النشر من قبل: ${safeSectionsEscapeText(pubUni)}</span>` : ""}
          ${done ? `<span class="clinical-tag">✓ مكتمل</span>` : ""}
          ${item.description ? `<p class="bioLegacySummary">${safeSectionsEscapeText(item.description)}</p>` : ""}
        </div>
        <span class="open-badge">فتح الملف ←</span>
      </div>
    `;
  }).join("");
}

function startEditingItem(itemId) {
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  if (typeof canEditContent !== "function" || !canEditContent() || !dk || typeof loadStore !== "function") return;
  const store = loadStore();
  const item = ((store.items && store.items[dk]) || []).find((x) => x.id === itemId);
  if (!item) return;
  if (typeof editingItemId !== "undefined") editingItemId = item.id;
  if (typeof hideAllSections === "function") hideAllSections();
  const branchSec = document.getElementById("branchSection");
  if (branchSec) branchSec.style.display = "block";
  const headingEl = document.getElementById("branchFormHeading");
  if (headingEl) headingEl.textContent = `تعديل: ${item.title}`;
  const saveBtn = document.getElementById("saveBranchItemBtn");
  if (saveBtn) saveBtn.textContent = typeof canReview === "function" && canReview() ? "حفظ التعديلات" : "إرسال التعديل للمراجعة";
  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.value = v;
  };
  setVal("fTitle", item.title || "");
  setVal("fEnTitle", item.enTitle || "");
  setVal("fAcronym", item.acronym || "");
  setVal("fSubBranch", item.subBranch || "");
  setVal("fPublishedByUni", item.publishedByUni || getCurrentUserUniversityName() || "");
  const essEl = document.getElementById("fEssential");
  if (essEl) essEl.checked = Boolean(item.essential);
  setVal("fClinicalRole", item.clinicalRole || "");
  setVal("fDesc", item.description || "");
  setVal("fHistory", item.history || "");
  setVal("fPhysics", item.physics || "");
  setVal("fPurpose", item.purpose || "");
  setVal("fParts", (item.parts || []).map((p) => `${p.name}: ${p.role}`).join("\n"));
  setVal("fSignalFlow", item.signalFlow || "");
  setVal("fVersions", item.versions || "");
  setVal("fProsCons", item.prosCons || "");
  setVal("fFaults", item.faults || "");
  setVal("fCompanies", item.companies || "");
  setVal("fRelatedTerms", item.relatedTerms || "");
  setVal("fVideoUrl", item.videoUrl || "");
  setVal("fQuizQ", item.quizQ || "");
  setVal("fQuizA", item.quizA || "");
  setVal("fSource", item.source || "");
  if (typeof currentPhotoBase64 !== "undefined") currentPhotoBase64 = item.image || "";
  const prevImg = document.getElementById("fPreviewImg");
  const prevBox = document.getElementById("fPreviewBox");
  if (item.image) {
    if (prevImg) prevImg.src = item.image;
    if (prevBox) prevBox.style.display = "block";
  } else if (prevBox) {
    prevBox.style.display = "none";
  }
  if (typeof currentAttachmentName !== "undefined") currentAttachmentName = item.attachmentName || "";
  if (typeof currentAttachmentData !== "undefined") currentAttachmentData = item.attachmentData || "";
  const attInfo = document.getElementById("fAttachmentInfo");
  if (attInfo) attInfo.textContent = item.attachmentName ? `الملف المرفق الحالي: ${item.attachmentName}` : "";
  document.getElementById("branchItemFormBox")?.scrollIntoView({ behavior: "smooth" });
}

function openItemDetail(itemId) {
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  if (!dk) return;
  if (typeof activeItemId !== "undefined") activeItemId = itemId;
  if (typeof activePartIdx !== "undefined") activePartIdx = 0;
  if (typeof hideAllSections === "function") hideAllSections();
  const detailSec = document.getElementById("itemDetailSection");
  if (detailSec) detailSec.style.display = "block";
  renderItemDetail(dk, itemId);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function backToBranchFromDetail() {
  if (typeof activeItemId !== "undefined") activeItemId = null;
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  if (!dk) {
    if (typeof goHome === "function") goHome();
    return;
  }
  if (typeof hideAllSections === "function") hideAllSections();
  const branchSec = document.getElementById("branchSection");
  if (branchSec) branchSec.style.display = "block";
  renderSubBranchChips(dk);
  renderBranch(dk);
}

function selectInteractivePart(idx) {
  if (typeof activePartIdx !== "undefined") activePartIdx = idx;
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  const iid = typeof activeItemId !== "undefined" ? activeItemId : null;
  if (dk && iid) renderItemDetail(dk, iid);
}

function toggleTopicCompletion(itemId) {
  const set = loadCompletedTopicsSet();
  if (set.has(itemId)) set.delete(itemId);
  else set.add(itemId);
  saveCompletedTopicsSet(set);
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  const iid = typeof activeItemId !== "undefined" ? activeItemId : null;
  if (dk && iid) renderItemDetail(dk, iid);
  safeSectionsToast(set.has(itemId) ? "تم تعليم الموضوع كمدروس" : "تمت إزالة علامة الإتمام");
}

function toggleFavoriteForCurrentItem(itemId, deptKey) {
  if (typeof toggleFavorite !== "function" || typeof loadStore !== "function") return;
  const store = loadStore();
  const item = ((store.items && store.items[deptKey]) || []).find((x) => String(x.id) === String(itemId));
  if (!item) return;
  toggleFavorite({
    id: item.id,
    title: item.title,
    type: "جهاز/موضوع",
    deptKey
  });
}

async function rateScientificItem(itemId, ratingVal) {
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  if (!dk || typeof loadStore !== "function") return;
  const score = Math.max(1, Math.min(5, Number(ratingVal || 5)));
  const store = loadStore();
  const arr = (store.items && store.items[dk]) || [];
  const idx = arr.findIndex((x) => x.id === itemId);
  if (idx < 0) return;
  const item = arr[idx];
  const prevVotes = Number(item.qualityVotes || 0);
  const prevAvg = Number(item.qualityRating || 0);
  const nextVotes = prevVotes + 1;
  const nextAvg = Number(((prevAvg * prevVotes + score) / nextVotes).toFixed(1));
  item.qualityRating = nextAvg;
  item.qualityVotes = nextVotes;
  if (typeof saveLocalStore === "function") saveLocalStore(store);
  renderItemDetail(dk, itemId);
  safeSectionsToast(`تم تسجيل تقييمك (${score}/5) — المتوسط الحالي: ${nextAvg}/5`);
}

async function reportScientificError(itemId) {
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  if (!dk || typeof loadStore !== "function") return;
  const note = window.prompt("اكتب وصف الخطأ العلمي أو الملاحظة المرجعية لهذا الموضوع:");
  if (!note || !note.trim()) return;
  const store = loadStore();
  const item = ((store.items && store.items[dk]) || []).find((x) => x.id === itemId);
  const actor = typeof getActorDisplayName === "function" ? getActorDisplayName() : "طالب";
  const reports = loadQualityReportsStore();
  reports.unshift({
    id: "qrep_" + Date.now(),
    deptKey: dk,
    itemId,
    itemTitle: item?.title || itemId,
    reportedBy: actor,
    note: note.trim(),
    createdAt: new Date().toLocaleString("ar-IQ")
  });
  saveQualityReportsStore(reports);
  if (typeof addQueueRequestToCloud === "function") {
    const queued = await addQueueRequestToCloud({
      id: "req-err-" + Date.now(),
      reqType: "scientific_error_report",
      deptKey: dk,
      targetItemId: itemId,
      contributor: actor,
      title: `إبلاغ عن خطأ علمي في: ${item?.title || itemId}`,
      description: note.trim()
    });
    if (!queued?.success) { safeSectionsToast("تعذر إرسال البلاغ إلى الخادم."); return false; }
  } else { safeSectionsToast("تعذر إرسال البلاغ إلى الخادم."); return false; }
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إبلاغ عن خطأ علمي في: ${item?.title || itemId}`);
  }
  safeSectionsToast("تم إرسال بلاغ الخطأ العلمي للمراجعة");
}

function renderItemQualityAndRatingHtml(item) {
  const avg = Number(item.qualityRating || 0);
  const votes = Number(item.qualityVotes || 0);
  const reviewedBy = item.reviewerName || item.approvedBy || "بانتظار التدقيق";
  const reviewedAt = item.reviewedAt ? new Date(item.reviewedAt).toLocaleDateString("ar-IQ") : "غير مسجل";
  const versionStr = Array.isArray(item.revisionHistory) && item.revisionHistory.length
    ? item.revisionHistory[item.revisionHistory.length - 1].version
    : "v1.0";

  return `
    <div class="spec-item">
      <strong>الجودة العلمية والمراجعة والتوثيق</strong>
      <p>
        الإصدار: <strong>${safeSectionsEscapeText(versionStr)}</strong> •
        تاريخ المراجعة العلمية: <strong>${safeSectionsEscapeText(reviewedAt)}</strong> •
        المراجع: <strong>${safeSectionsEscapeText(reviewedBy)}</strong><br/>
        تقييم الجودة العلمية: <strong>${votes ? `${avg} / 5 (${votes} تقييم)` : "لم يُقيّم بعد"}</strong>
      </p>
      <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px; align-items:center;">
        <span style="font-size:0.78rem; color:var(--text-muted);">قيّم الموضوع:</span>
        ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="chip-btn" style="padding:3px 8px; font-size:0.75rem;" onclick="rateScientificItem('${safeSectionsEscapeAttr(item.id)}', ${n})">${n} ★</button>`).join("")}
        <button type="button" class="danger-btn" style="padding:4px 9px; font-size:0.75rem;" onclick="reportScientificError('${safeSectionsEscapeAttr(item.id)}')">إبلاغ عن خطأ علمي</button>
      </div>
    </div>
  `;
}

function renderItemDetail(deptKey, itemId) {
  if (typeof loadStore !== "function") return;
  const store = loadStore();
  const dept = (store.departments || []).find((d) => d.key === deptKey);
  const item = ((store.items && store.items[deptKey]) || []).find((x) => x.id === itemId);
  const container = document.getElementById("itemDetailContainer");
  const deptLabel = document.getElementById("detailDeptLabel");
  if (deptLabel) deptLabel.textContent = dept ? dept.title : "الملف العلمي";
  if (!container) return;
  if (!item) { container.innerHTML = `<div class="info-box">العنصر غير موجود.</div>`; return; }

  if (typeof trackRecentView === "function") trackRecentView(item.title, deptKey, itemId);
  const favActive = typeof isFavorited === "function" ? isFavorited(item.id) : false;
  const doneActive = loadCompletedTopicsSet().has(item.id);
  const pubUni = (item.publishedByUni || "").trim();
  const parts = Array.isArray(item.parts) ? item.parts : [];
  const pIdx = typeof activePartIdx !== "undefined" ? activePartIdx : 0;
  const currentPart = parts[pIdx] || parts[0];

  const partsHtml = parts.length
    ? `<div class="spec-item"><strong>المكونات الداخلية الرئيسية (اضغط على أي جزء لمعرفة وظيفته)</strong><div class="parts-interactive-wrap">${parts.map((p, i) => `<button type="button" class="part-pill-btn ${i === pIdx ? "active" : ""}" onclick="selectInteractivePart(${i})">${safeSectionsEscapeText(p.name)}</button>`).join("")}</div>${currentPart ? `<div class="part-detail-drawer"><strong style="color:var(--accent-dark); display:block; margin-bottom:3px;">وظيفة الجزء: ${safeSectionsEscapeText(currentPart.name)}</strong><div>${safeSectionsEscapeText(currentPart.role)}</div></div>` : ""}</div>`
    : "";

  const relatedHtml = typeof renderRelatedLinksHtml === "function" ? renderRelatedLinksHtml(item.relatedTerms, store) : "";
  const safeAttachmentUrl = safeSectionsAttachmentUrl(item.attachmentData);
  const attachmentHtml = safeAttachmentUrl && item.attachmentName ? `<div class="spec-item"><strong>ملف / مخطط مرفق</strong><a href="${safeSectionsEscapeText(safeAttachmentUrl)}" download="${safeSectionsEscapeText(item.attachmentName)}" class="themed-btn" style="margin-top:6px; text-decoration:none;">تحميل المرفق: ${safeSectionsEscapeText(item.attachmentName)} ↓</a></div>` : "";
  const quizSet = typeof revealedQuizIds !== "undefined" ? revealedQuizIds : new Set();
  const quizShown = quizSet.has(item.id);
  const quizHtml = item.quizQ ? `<div class="spec-item"><strong>سؤال مراجعة للطلبة</strong><p>${safeSectionsEscapeText(item.quizQ)}</p>${item.quizA ? `<button type="button" class="themed-btn" style="margin-top:8px; padding:4px 10px; font-size:0.77rem;" onclick="toggleQuiz('${safeSectionsEscapeAttr(item.id)}')">${quizShown ? "إخفاء الإجابة" : "إظهار الإجابة"}</button><div class="quiz-answer-box ${quizShown ? "shown" : ""}">${safeSectionsEscapeText(item.quizA)}</div>` : ""}</div>` : "";
  const qualityHtml = renderItemQualityAndRatingHtml(item);

  const createdBy = item.createdBy || item.contributor || "غير محدد";
  const updatedBy = item.updatedBy || createdBy;
  const approvedBy = item.approvedBy || createdBy;
  const deviceArt = biomedLegacyImage(item,true);

  container.innerHTML = `
    <article class="detail-card">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${item.essential ? `<span class="essential-tag">أساسي</span>` : ""}
          ${item.clinicalRole ? `<span class="clinical-tag">${safeSectionsEscapeText(item.clinicalRole)}</span>` : ""}
          ${item.subBranch ? `<span class="clinical-tag">${safeSectionsEscapeText(item.subBranch)}</span>` : ""}
          ${item.acronym ? `<span class="pulse-pill">${safeSectionsEscapeText(item.acronym)}</span>` : ""}
          ${pubUni ? `<span class="pulse-pill">تم النشر من قبل: ${safeSectionsEscapeText(pubUni)}</span>` : ""}
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="chip-btn" style="padding:5px 10px; font-size:0.78rem;" onclick="toggleTopicCompletion('${safeSectionsEscapeAttr(item.id)}')">${doneActive ? "✓ مكتمل الدراسة" : "تحديد كمدروس"}</button>
          <button type="button" class="themed-btn" style="padding:5px 10px; font-size:0.78rem;" onclick="toggleFavoriteForCurrentItem('${safeSectionsEscapeAttr(item.id)}', '${safeSectionsEscapeAttr(deptKey)}')">${favActive ? "★ محفوظ في المفضلة" : "☆ حفظ في المفضلة"}</button>
          <button type="button" class="themed-btn perm-item perm-edit" style="padding:5px 10px; font-size:0.78rem;" onclick="startEditingItem('${safeSectionsEscapeAttr(item.id)}')">تعديل</button>
          <button type="button" class="danger-btn perm-item perm-depts" onclick="deleteBranchItem('${safeSectionsEscapeAttr(item.id)}')">حذف</button>
        </div>
      </div>

      <h2 style="margin:0 0 4px; font-size:1.12rem;">${safeSectionsEscapeText(item.title)}</h2>
      ${item.enTitle ? `<div style="font-size:0.86rem; color:var(--accent-dark); font-weight:700; margin-bottom:10px;">${safeSectionsEscapeText(item.enTitle)} ${item.acronym ? `(${safeSectionsEscapeText(item.acronym)})` : ""}</div>` : ""}
      ${pubUni ? `<div style="font-size:0.82rem; color:var(--accent-dark); font-weight:700; margin-bottom:10px;">تم النشر من قبل: ${safeSectionsEscapeText(pubUni)}</div>` : ""}
      ${deviceArt ? `<figure class="bioLegacyFigure"><img src="${safeSectionsEscapeText(deviceArt.url)}" alt="${safeSectionsEscapeText(item.title)}" width="480" height="270" decoding="async" />${deviceArt.drawing ? "<figcaption>رسم توضيحي تعليمي</figcaption>" : ""}</figure>` : ""}

      <div class="specs-list">
        ${item.description ? `<div class="spec-item"><strong>التعريف العلمي</strong><p>${safeSectionsEscapeText(item.description)}</p></div>` : ""}
        ${item.history ? `<div class="spec-item"><strong>تاريخ التطور</strong><p>${safeSectionsEscapeText(item.history)}</p></div>` : ""}
        ${item.physics ? `<div class="spec-item"><strong>مبدأ العمل</strong><p>${safeSectionsEscapeText(item.physics)}</p></div>` : ""}
        ${item.purpose ? `<div class="spec-item"><strong>الهدف من الاستخدام والتطبيقات الطبية</strong><p>${safeSectionsEscapeText(item.purpose)}</p></div>` : ""}
        ${partsHtml}
        ${item.signalFlow ? `<div class="spec-item"><strong>المخطط الوظيفي ومسار الإشارة</strong><p>${safeSectionsEscapeText(item.signalFlow)}</p></div>` : ""}
        ${item.versions ? `<div class="spec-item"><strong>أنواع الجهاز وإصداراته</strong><p>${safeSectionsEscapeText(item.versions)}</p></div>` : ""}
        ${item.prosCons ? `<div class="spec-item"><strong>المميزات والمحددات والعيوب</strong><p>${safeSectionsEscapeText(item.prosCons)}</p></div>` : ""}
        ${item.faults ? `<div class="spec-item"><strong>الأخطاء الشائعة والأعطال ومعلومات السلامة</strong><p>${safeSectionsEscapeText(item.faults)}</p></div>` : ""}
        ${item.companies ? `<div class="spec-item"><strong>الشركات المصنعة / المواد</strong><p>${safeSectionsEscapeText(item.companies)}</p></div>` : ""}
        ${relatedHtml}
        ${attachmentHtml}
        ${safeSectionsHttpUrl(item.videoUrl) ? `<div class="spec-item"><strong>رابط خارجي</strong><p><a href="${safeSectionsEscapeText(safeSectionsHttpUrl(item.videoUrl))}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-dark); font-weight:700;">فتح الرابط ↗</a></p></div>` : ""}
        ${quizHtml}
        ${item.source ? `<div class="spec-item"><strong>المصادر والمراجع العلمية</strong><p>${safeSectionsEscapeText(item.source)}</p></div>` : ""}
        ${qualityHtml}
        <div class="spec-item">
          <strong>سجل التتبع العلمي للموضوع</strong>
          <p>أضافه: ${safeSectionsEscapeText(createdBy)} ${item.createdAt ? `(${safeSectionsEscapeText(item.createdAt)})` : ""}
${pubUni ? `الجهة الجامعية الناشرة: ${safeSectionsEscapeText(pubUni)}` : ""}
آخر تعديل بواسطة: ${safeSectionsEscapeText(updatedBy)} ${item.updatedAt ? `(${safeSectionsEscapeText(item.updatedAt)})` : ""}
المعتمد علمياً بواسطة: ${safeSectionsEscapeText(approvedBy)}</p>
        </div>
      </div>

      <div class="disclaimer-note"><strong>تنويه علمي:</strong> هذه المعلومات مخصصة لأغراض التعليم الهندسي والأكاديمي؛ تشغيل وصيانة الأجهزة الطبية السريرية الحقيقية يخضعان لإشراف المختصين ومعايير السلامة المعتمدة.</div>
      <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <button type="button" class="themed-btn" onclick="backToBranchFromDetail()">العودة للقسم</button>
        <span class="pulse-pill">أضافه: ${safeSectionsEscapeText(createdBy)}</span>
      </div>
    </article>
  `;
}

function toggleQuiz(id) {
  if (typeof revealedQuizIds !== "undefined") {
    if (revealedQuizIds.has(id)) revealedQuizIds.delete(id);
    else revealedQuizIds.add(id);
  }
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  const iid = typeof activeItemId !== "undefined" ? activeItemId : null;
  if (dk && iid) renderItemDetail(dk, iid);
}

function parsePartsLines(rawText) {
  return (rawText || "").split("\n").map((line) => line.trim()).filter(Boolean).map((line, i) => {
    const idx = line.indexOf(":");
    if (idx === -1) return { id: "p-" + i, name: line, role: "مكون رئيسي ضمن منظومة الجهاز." };
    return { id: "p-" + i, name: line.slice(0, idx).trim(), role: line.slice(idx + 1).trim() };
  });
}

async function saveBranchItem() {
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  if (typeof canEditContent !== "function" || !canEditContent() || !dk || typeof loadStore !== "function") return;
  const titleEl = document.getElementById("fTitle");
  const title = (titleEl?.value || "").trim();
  if (!title) { alert("يرجى كتابة الاسم باللغة العربية."); return; }

  const store = loadStore();
  const actorName = typeof getActorDisplayName === "function" ? getActorDisplayName() : "عضو الفريق";
  const nowIso = new Date().toISOString();
  const nowStr = new Date().toLocaleString("ar-IQ");
  const arr = (store.items && store.items[dk]) || [];
  const editId = typeof editingItemId !== "undefined" ? editingItemId : null;
  const existingIdx = editId ? arr.findIndex((x) => x.id === editId) : -1;
  const prevItem = existingIdx >= 0 ? arr[existingIdx] : null;
  const isReviewer = typeof canReview === "function" && canReview();
  const publishedByUni =
    (document.getElementById("fPublishedByUni")?.value || "").trim() ||
    prevItem?.publishedByUni ||
    getCurrentUserUniversityName() ||
    "";

  const baseHistory = Array.isArray(prevItem?.revisionHistory) && prevItem.revisionHistory.length
    ? [...prevItem.revisionHistory]
    : [
        {
          version: "v1.0",
          date: prevItem?.createdAt || nowIso,
          by: prevItem?.createdBy || actorName,
          note: "إنشاء المادة العلمية"
        }
      ];

  const nextVersionNum = `v1.${baseHistory.length}`;
  const updatedHistory = existingIdx >= 0
    ? [
        ...baseHistory,
        {
          version: nextVersionNum,
          date: nowIso,
          by: actorName,
          note: isReviewer ? "تحديث ومراجعة المادة العلمية" : "إرسال تعديل للمراجعة العلمية"
        }
      ]
    : baseHistory;

  const sourceText = (document.getElementById("fSource")?.value || "").trim();
  const refsList = sourceText
    ? sourceText.split("\n").map((s) => s.trim()).filter(Boolean)
    : (Array.isArray(prevItem?.references) ? prevItem.references : []);

  const payload = {
    ...(prevItem || {}),
    id: editId || ("dev-" + Date.now()),
    title,
    enTitle: (document.getElementById("fEnTitle")?.value || "").trim(),
    acronym: (document.getElementById("fAcronym")?.value || "").trim(),
    subBranch: (document.getElementById("fSubBranch")?.value || "").trim(),
    publishedByUni,
    createdBy: prevItem?.createdBy || actorName,
    createdAt: prevItem?.createdAt || nowStr,
    updatedBy: actorName,
    updatedAt: nowStr,
    approvedBy: isReviewer ? actorName : (prevItem?.approvedBy || "بانتظار التدقيق"),
    reviewerName: isReviewer ? actorName : (prevItem?.reviewerName || ""),
    reviewedAt: isReviewer ? nowIso : (prevItem?.reviewedAt || ""),
    workflowStatus: isReviewer ? "approved" : "pending_review",
    references: refsList,
    revisionHistory: updatedHistory,
    qualityRating: Number(prevItem?.qualityRating || 0),
    qualityVotes: Number(prevItem?.qualityVotes || 0),
    essential: Boolean(document.getElementById("fEssential")?.checked),
    clinicalRole: document.getElementById("fClinicalRole")?.value || "",
    description: (document.getElementById("fDesc")?.value || "").trim(),
    history: (document.getElementById("fHistory")?.value || "").trim(),
    physics: (document.getElementById("fPhysics")?.value || "").trim(),
    purpose: (document.getElementById("fPurpose")?.value || "").trim(),
    parts: parsePartsLines(document.getElementById("fParts")?.value || ""),
    signalFlow: (document.getElementById("fSignalFlow")?.value || "").trim(),
    versions: (document.getElementById("fVersions")?.value || "").trim(),
    prosCons: (document.getElementById("fProsCons")?.value || "").trim(),
    faults: (document.getElementById("fFaults")?.value || "").trim(),
    companies: (document.getElementById("fCompanies")?.value || "").trim(),
    relatedTerms: (document.getElementById("fRelatedTerms")?.value || "").trim(),
    image: typeof currentPhotoBase64 !== "undefined" ? currentPhotoBase64 : "",
    attachmentName: typeof currentAttachmentName !== "undefined" ? currentAttachmentName : "",
    attachmentData: typeof currentAttachmentData !== "undefined" ? currentAttachmentData : "",
    videoUrl: (document.getElementById("fVideoUrl")?.value || "").trim(),
    quizQ: (document.getElementById("fQuizQ")?.value || "").trim(),
    quizA: (document.getElementById("fQuizA")?.value || "").trim(),
    source: sourceText
  };

  if (existingIdx >= 0 && !isReviewer) {
    if (typeof addQueueRequestToCloud === "function") {
      const queued = await addQueueRequestToCloud({
        id: "req-edit-" + Date.now(),
        reqType: "edit_item",
        deptKey: dk,
        targetItemId: payload.id,
        contributor: actorName,
        title: `تعديل على: ${title}`,
        description: payload.description || payload.physics || "تعديل معلومات ومراجع العنصر",
        draftPayload: payload
      });
      if (!queued?.success) { safeSectionsToast("تعذر إرسال التعديل إلى الخادم؛ بقيت البيانات دون اعتماد."); return false; }
    } else { safeSectionsToast("تعذر إرسال التعديل إلى الخادم؛ بقيت البيانات دون اعتماد."); return false; }
    if (typeof recordCloudActivity === "function") {
      await recordCloudActivity(`إرسال تعديل العنصر (${title}) إلى قائمة المراجعة`);
    }
    clearBranchForm();
    safeSectionsToast("تم إرسال التعديل إلى قائمة المراجعة");
    return;
  }

  if (typeof upsertItemToCloud === "function") {
    const saved = await upsertItemToCloud(dk, payload, "approved");
    if (!saved?.success) return false;
  } else { safeSectionsToast("تعذر حفظ الملف العلمي في الخادم."); return false; }
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(existingIdx >= 0 ? `تعديل العنصر: ${title}` : `إضافة عنصر جديد: ${title}`);
  }
  if (typeof syncCloudNow === "function") {
    await syncCloudNow();
  }
  clearBranchForm();
  renderSubBranchChips(dk);
  renderBranch(dk);
  safeSectionsToast("تم حفظ الملف العلمي في السحابة");
}

function clearBranchForm() {
  if (typeof editingItemId !== "undefined") editingItemId = null;
  const headingEl = document.getElementById("branchFormHeading");
  if (headingEl) headingEl.textContent = "إضافة جهاز أو موضوع علمي متكامل في هذا القسم";
  const saveBtn = document.getElementById("saveBranchItemBtn");
  if (saveBtn) saveBtn.textContent = "حفظ العنصر";
  ["fTitle", "fEnTitle", "fAcronym", "fSubBranch", "fDesc", "fHistory", "fPhysics", "fPurpose", "fParts", "fSignalFlow", "fVersions", "fProsCons", "fFaults", "fCompanies", "fRelatedTerms", "fVideoUrl", "fQuizQ", "fQuizA", "fSource"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  const pubUniEl = document.getElementById("fPublishedByUni");
  if (pubUniEl) pubUniEl.value = getCurrentUserUniversityName() || "";
  const essEl = document.getElementById("fEssential");
  if (essEl) essEl.checked = false;
  const roleEl = document.getElementById("fClinicalRole");
  if (roleEl) roleEl.value = "";
  const photoEl = document.getElementById("fPhoto");
  if (photoEl) photoEl.value = "";
  const attEl = document.getElementById("fAttachment");
  if (attEl) attEl.value = "";
  const attInfo = document.getElementById("fAttachmentInfo");
  if (attInfo) attInfo.textContent = "";
  if (typeof currentPhotoBase64 !== "undefined") currentPhotoBase64 = "";
  if (typeof currentAttachmentName !== "undefined") currentAttachmentName = "";
  if (typeof currentAttachmentData !== "undefined") currentAttachmentData = "";
  const prevBox = document.getElementById("fPreviewBox");
  if (prevBox) prevBox.style.display = "none";
}

async function deleteBranchItem(id) {
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  if ((!canManageDepts() && !canEditContent()) || !dk || typeof loadStore !== "function") return;
  const store = loadStore();
  const target = ((store.items && store.items[dk]) || []).find((x) => x.id === id);
  if (typeof deleteItemFromCloud === "function") {
    const deleted = await deleteItemFromCloud(dk, id);
    if (!deleted?.success) return false;
  } else { safeSectionsToast("تعذر حذف العنصر من الخادم."); return false; }
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`حذف العنصر: ${target?.title || id}`);
  }
  if (typeof syncCloudNow === "function") {
    await syncCloudNow();
  }
  safeSectionsToast("تم حذف العنصر من الخادم.");
  backToBranchFromDetail();
  return true;
}

function openDictionarySection(initialQuery) {
  if (typeof closeBox === "function") closeBox("drawerBackdrop");
  if (typeof hideAllSections === "function") hideAllSections();
  const sec = document.getElementById("dictionarySection");
  if (sec) sec.style.display = "block";
  if (typeof dictLetterFilter !== "undefined") dictLetterFilter = "ALL";
  const searchEl = document.getElementById("dictSearchInput");
  if (searchEl) searchEl.value = initialQuery || "";
  renderDictionaryAlpha();
  renderDictionary();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderDictionaryAlpha() {
  const box = document.getElementById("dictAlphaFilter");
  if (!box) return;
  const curLetter = typeof dictLetterFilter !== "undefined" ? dictLetterFilter : "ALL";
  const letters = ["ALL", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
  box.innerHTML = letters.map((l) => `<button type="button" class="chip-btn ${curLetter === l ? "active" : ""}" onclick="setDictLetter('${l}')">${l === "ALL" ? "الكل" : l}</button>`).join("");
}

function setDictLetter(l) {
  if (typeof dictLetterFilter !== "undefined") dictLetterFilter = l;
  renderDictionaryAlpha();
  renderDictionary();
}

function normalizeDictionaryQuery(value) {
  return String(value ?? "").normalize("NFKC").toLowerCase()
    .replace(/[\u0640\u064B-\u065F\u0670]/g, "")
    .replace(/\s+/g, " ").trim();
}

function renderDictionary() {
  if (typeof loadStore !== "function") return;
  const store = loadStore();
  const listBox = document.getElementById("dictionaryListBox");
  if (!listBox) return;
  const q = normalizeDictionaryQuery(document.getElementById("dictSearchInput")?.value);
  const curLetter = typeof dictLetterFilter !== "undefined" ? dictLetterFilter : "ALL";
  let list = window.BIOMEDAPP_DICTIONARY_V31?.merge(store.dictionary) || [...(store.dictionary || [])];
  if (curLetter !== "ALL") list = list.filter((t) => normalizeDictionaryQuery(t.en).startsWith(curLetter.toLowerCase()));
  if (q) list = list.filter((t) => normalizeDictionaryQuery([t.en, t.ar, t.def, t.example].join(" ")).includes(q));
  let counter=document.getElementById('bioDictionaryCount');
  if(!counter){counter=document.createElement('p');counter.id='bioDictionaryCount';counter.className='notice';counter.setAttribute('aria-live','polite');listBox.before(counter);}
  counter.textContent='عدد المصطلحات المطابقة: '+list.length+' • قاموس تعليمي هندسي.';
  listBox.innerHTML = list.length
    ? list.map((t) => {
        const favState = typeof isFavorited === "function" ? isFavorited(t.id) : false;
        return `<div class="info-box"><div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;"><div><strong style="font-size:1rem; color:var(--accent-dark);">${safeSectionsEscapeText(t.en)}</strong><span style="font-weight:800; margin-right:8px;">— ${safeSectionsEscapeText(t.ar)}</span>${t.pron ? `<span class="clinical-tag">${safeSectionsEscapeText(t.pron)}</span>` : ""}</div><button type="button" class="themed-btn" style="padding:4px 9px; font-size:0.76rem;" onclick="toggleFavorite({ id: '${safeSectionsEscapeAttr(t.id)}', title: '${safeSectionsEscapeAttr(`${t.en} (${t.ar})`)}', type: 'مصطلح' })">${favState ? "★ محفوظ" : "☆ مفضلة"}</button></div><p style="margin:0 0 6px; font-size:0.9rem;">${safeSectionsEscapeText(t.def)}</p>${t.example ? `<div style="font-size:0.8rem; color:var(--text-muted);">مثال: ${safeSectionsEscapeText(t.example)}</div>` : ""}</div>`;
      }).join("")
    : `<div class="info-box" style="text-align:center; color:var(--text-muted);">لا توجد مصطلحات مطابقة.</div>`;
}

async function addDictionaryTerm() {
  if (typeof canEditContent !== "function" || !canEditContent() || typeof loadStore !== "function") return;
  const en = (document.getElementById("termEnInput")?.value || "").trim();
  const ar = (document.getElementById("termArInput")?.value || "").trim();
  if (!en || !ar) { alert("المصطلح الإنجليزي والترجمة العربية مطلوبان."); return; }
  const store = loadStore();
  store.dictionary = Array.isArray(store.dictionary) ? store.dictionary : [];
  store.dictionary.unshift({
    id: "term-" + Date.now(),
    en,
    ar,
    pron: (document.getElementById("termPronInput")?.value || "").trim(),
    def: (document.getElementById("termDefInput")?.value || "").trim(),
    example: (document.getElementById("termExampleInput")?.value || "").trim(),
    createdBy: typeof getActorDisplayName === "function" ? getActorDisplayName() : "عضو الفريق"
  });
  if (typeof saveLocalStore !== "function" || !saveLocalStore(store)) {
    safeSectionsToast("تعذّر حفظ المصطلح على هذا المتصفح.");
    return false;
  }
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إضافة مصطلح: ${en}`);
  }
  ["termEnInput", "termArInput", "termPronInput", "termDefInput", "termExampleInput"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  renderDictionary();
  safeSectionsToast("تم حفظ المصطلح على هذا المتصفح؛ لم يُنشر للمستخدمين الآخرين.");
}

function openProjectsSection() {
  if (typeof closeBox === "function") closeBox("drawerBackdrop");
  if (typeof hideAllSections === "function") hideAllSections();
  const sec = document.getElementById("projectsSection");
  if (sec) sec.style.display = "block";
  const uniInput = document.getElementById("projUniInput");
  if (uniInput && !uniInput.value.trim()) {
    const autoUni = getCurrentUserUniversityName();
    if (autoUni) uniInput.value = autoUni;
  }
  renderProjects();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderProjects() {
  if (typeof loadStore !== "function") return;
  const store = loadStore();
  const box = document.getElementById("projectsListBox");
  if (!box) return;
  box.innerHTML = (store.projects || []).length
    ? (store.projects || []).map((p) => {
        const pubUni = (p.publishedByUni || p.uni || "").trim();
        return `<div class="info-box"><div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;"><strong style="font-size:0.98rem;">${safeSectionsEscapeText(p.title)}</strong><div style="display:flex; gap:6px; flex-wrap:wrap;">${pubUni ? `<span class="pulse-pill">تم النشر من قبل: ${safeSectionsEscapeText(pubUni)}</span>` : ""}<span class="pulse-pill">${safeSectionsEscapeText(p.status || "مشروع")}</span></div></div><div style="font-size:0.8rem; color:var(--accent-dark); font-weight:700; margin-bottom:6px;">${safeSectionsEscapeText(p.author)} ${p.uni ? `• ${safeSectionsEscapeText(p.uni)}` : ""}</div><p style="margin:0 0 6px; font-size:0.9rem;">${safeSectionsEscapeText(p.problem || "")}</p>${p.tools ? `<div style="font-size:0.8rem; color:var(--text-muted);">الأدوات والتقنيات: ${safeSectionsEscapeText(p.tools)}</div>` : ""}</div>`;
      }).join("")
    : `<div class="info-box">لا توجد مشاريع منشورة بعد.</div>`;
}

async function submitStudentProject() {
  const title = (document.getElementById("projTitleInput")?.value || "").trim();
  const author = (document.getElementById("projAuthorInput")?.value || "").trim();
  if (!title || !author) { alert("اسم المشروع وصاحبه مطلوبان."); return; }
  const uniVal = (document.getElementById("projUniInput")?.value || "").trim() || getCurrentUserUniversityName();
  if (typeof addQueueRequestToCloud === "function") {
    const queued = await addQueueRequestToCloud({
      id: "req-proj-" + Date.now(),
      reqType: "project",
      title,
      author,
      contributor: typeof getActorDisplayName === "function" ? getActorDisplayName() : author,
      uni: uniVal,
      publishedByUni: uniVal,
      status: document.getElementById("projStatusInput")?.value || "قيد التنفيذ",
      problem: (document.getElementById("projProblemInput")?.value || "").trim(),
      tools: (document.getElementById("projToolsInput")?.value || "").trim()
    });
    if (!queued?.success) { safeSectionsToast("تعذر إرسال المشروع إلى الخادم."); return false; }
  } else { safeSectionsToast("تعذر إرسال المشروع إلى الخادم."); return false; }
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إرسال مشروع للمراجعة: ${title}`);
  }
  ["projTitleInput", "projAuthorInput", "projUniInput", "projProblemInput", "projToolsInput"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  safeSectionsToast("تم إرسال المشروع إلى قائمة «بانتظار المراجعة»");
}

function openLibrarySection() {
  if (typeof closeBox === "function") closeBox("drawerBackdrop");
  if (typeof hideAllSections === "function") hideAllSections();
  const sec = document.getElementById("librarySection");
  if (sec) sec.style.display = "block";
  renderLibrary();
  let research=document.getElementById('legacyResearchBibliography');
  if(!research&&sec&&window.BIOMEDAPP_RESEARCH_LIBRARY){
    research=document.createElement('section');research.id='legacyResearchBibliography';
    document.getElementById('libraryListBox')?.before(research);
  }
  if(research&&window.BIOMEDAPP_RESEARCH_LIBRARY)window.BIOMEDAPP_RESEARCH_LIBRARY.render(research);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderLibrary() {
  if (typeof loadStore !== "function") return;
  const store = loadStore();
  const box = document.getElementById("libraryListBox");
  if (!box) return;
  box.innerHTML = (store.library || []).map((r) => { const url = safeSectionsHttpUrl(r.url); return `<div class="info-box"><div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;"><strong style="font-size:0.95rem;">${safeSectionsEscapeText(r.title)}</strong><span class="clinical-tag">${safeSectionsEscapeText(r.cat)}</span></div><p style="margin:0; font-size:0.88rem;">${safeSectionsEscapeText(r.desc)}</p>${url ? `<a href="${safeSectionsEscapeText(url)}" target="_blank" rel="noopener noreferrer" class="themed-btn" style="margin-top:8px; text-decoration:none;">فتح الرابط ↗</a>` : ""}</div>`; }).join("");
}

async function addLibraryResource() {
  if (typeof canEditContent !== "function" || !canEditContent() || typeof loadStore !== "function") return;
  const title = (document.getElementById("resTitleInput")?.value || "").trim();
  if (!title) return;
  const store = loadStore();
  store.library = Array.isArray(store.library) ? store.library : [];
  store.library.unshift({
    id: "lib-" + Date.now(),
    title,
    cat: document.getElementById("resCatInput")?.value || "كتاب مرجعي",
    desc: (document.getElementById("resDescInput")?.value || "").trim(),
    url: (document.getElementById("resUrlInput")?.value || "").trim()
  });
  if (typeof saveLocalStore === "function") saveLocalStore(store);
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إضافة مصدر للمكتبة: ${title}`);
  }
  ["resTitleInput", "resDescInput", "resUrlInput"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  renderLibrary();
  safeSectionsToast("تم حفظ المصدر");
}

function openVirtualLabsSection() {
  if (typeof closeBox === "function") closeBox("drawerBackdrop");
  if (typeof hideAllSections === "function") hideAllSections();
  const sec = document.getElementById("virtualLabsSection");
  if (sec) sec.style.display = "block";
  renderVirtualLabs();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateLabParamLive(which, val) {
  const num = Number(val);
  if (which === "A" && typeof labParamA !== "undefined") labParamA = num;
  if (which === "B" && typeof labParamB !== "undefined") labParamB = num;

  const store = typeof loadStore === "function" ? loadStore() : null;
  const labs = store?.virtualLabs || [];
  const curLabId = typeof activeLabId !== "undefined" ? activeLabId : null;
  const cur = labs.find((l) => l.id === curLabId) || labs[0];
  const isEcg = (cur?.simType || "ecg") === "ecg";
  const pA = typeof labParamA !== "undefined" ? labParamA : 70;
  const pB = typeof labParamB !== "undefined" ? labParamB : 20;

  const lblA = document.getElementById("labParamALabel");
  const lblB = document.getElementById("labParamBLabel");
  if (lblA) lblA.textContent = `${isEcg ? "معدل النبض (HR)" : "العمق (Depth)"} (${pA})`;
  if (lblB) lblB.textContent = `${isEcg ? "تشويش 50Hz" : "الكسب (Gain)"} (${pB})`;

  drawLabCanvas(cur?.simType || "ecg");
}

function renderVirtualLabs() {
  if (typeof loadStore !== "function") return;
  const store = loadStore();
  const labs = store.virtualLabs || [];
  const curLabId = typeof activeLabId !== "undefined" ? activeLabId : null;
  const tabsEl = document.getElementById("virtualLabTabs");
  if (tabsEl) {
    tabsEl.innerHTML = labs.map((l) => `<button type="button" class="chip-btn ${l.id === curLabId ? "active" : ""}" onclick="selectLab('${safeSectionsEscapeAttr(l.id)}')">${safeSectionsEscapeText(l.title)}</button>`).join("");
  }
  const cur = labs.find((l) => l.id === curLabId) || labs[0];
  if (!cur) return;
  const setText = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };
  setText("activeLabTitle", cur.title);
  setText("activeLabGoal", cur.goal);
  setText("activeLabSteps", cur.steps);
  setText("activeLabSafety", cur.safety);
  const isEcg = (cur.simType || "ecg") === "ecg";
  const pA = typeof labParamA !== "undefined" ? labParamA : 70;
  const pB = typeof labParamB !== "undefined" ? labParamB : 20;
  const controlsEl = document.getElementById("labSimControls");
  if (controlsEl) {
    controlsEl.innerHTML = `
      <div class="lab-slider-box"><label id="labParamALabel" style="font-size:0.8rem; font-weight:700; display:block; margin-bottom:5px;">${isEcg ? "معدل النبض (HR)" : "العمق (Depth)"} (${pA})</label><input type="range" min="10" max="100" value="${pA}" oninput="updateLabParamLive('A', this.value)" style="width:100%;" /></div>
      <div class="lab-slider-box"><label id="labParamBLabel" style="font-size:0.8rem; font-weight:700; display:block; margin-bottom:5px;">${isEcg ? "تشويش 50Hz" : "الكسب (Gain)"} (${pB})</label><input type="range" min="0" max="100" value="${pB}" oninput="updateLabParamLive('B', this.value)" style="width:100%;" /></div>
    `;
  }
  drawLabCanvas(cur.simType || "ecg");
}

function selectLab(id) {
  if (typeof activeLabId !== "undefined") activeLabId = id;
  renderVirtualLabs();
}

function drawLabCanvas(type) {
  const c = document.getElementById("labSimCanvas");
  if (!c) return;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  const pA = typeof labParamA !== "undefined" ? labParamA : 70;
  const pB = typeof labParamB !== "undefined" ? labParamB : 20;
  const w = c.width, h = c.height;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "#20C5B5";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (type === "ecg") {
    const spacing = Math.max(45, 130 - pA * 0.65);
    const noise = (pB / 100) * 14;
    for (let x = 0; x < w; x++) {
      const p = x % spacing;
      let yOff = 0;
      if (p > 8 && p < 16) yOff = -8;
      else if (p >= 16 && p < 22) yOff = -52;
      else if (p >= 22 && p < 28) yOff = 18;
      else if (p >= 34 && p < 44) yOff = -12;
      const y = h / 2 + yOff + Math.sin(x * 0.7) * noise;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
  } else {
    const echoX = 100 + (pA / 100) * (w - 180);
    const echoH = 18 + (pB / 100) * 55;
    ctx.moveTo(20, h / 2); ctx.lineTo(echoX, h / 2); ctx.lineTo(echoX, h / 2 - echoH); ctx.lineTo(echoX, h / 2 + echoH); ctx.lineTo(echoX, h / 2); ctx.lineTo(w - 20, h / 2);
  }
  ctx.stroke();
}

function openOverviewPage(key) {
  if (typeof closeBox === "function") closeBox("drawerBackdrop");
  if (typeof hideAllSections === "function") hideAllSections();
  const sec = document.getElementById("overviewSection");
  if (sec) sec.style.display = "block";
  const store = typeof loadStore === "function" ? loadStore() : null;
  const depts = store?.departments || [];
  if (!depts.length) return;
  const picker = document.getElementById("overviewDeptPicker");
  const chosenKey = key || depts[0].key;
  if (typeof activeOverviewKey !== "undefined") activeOverviewKey = chosenKey;
  if (picker) {
    picker.innerHTML = depts.map((d) => `<option value="${safeSectionsEscapeText(d.key)}">${safeSectionsEscapeText(d.title)}</option>`).join("");
    picker.value = chosenKey;
  }
  switchOverviewDept(chosenKey);
}

function switchOverviewDept(key) {
  const store = typeof loadStore === "function" ? loadStore() : null;
  const depts = store?.departments || [];
  const dept = depts.find((d) => d.key === key) || depts[0];
  if (!dept) return;
  const headingEl = document.getElementById("overviewDeptHeading");
  if (headingEl) headingEl.textContent = dept.title;
  const textEl = document.getElementById("overviewPageText");
  if (textEl) textEl.textContent = dept.overview || dept.note;
}
