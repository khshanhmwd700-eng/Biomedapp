/* ============================================================================
   موسوعة الطب الحياتي — الأقسام، الأجهزة والمواضيع، القاموس، المشاريع، والمختبر
   File: js/sections.js
   ============================================================================ */

const QUALITY_REPORTS_STORAGE_KEY = "biomedapp_scientific_quality_reports_v1";
const COMPLETED_TOPICS_STORAGE_KEY = "biomedapp_completed_topics_v1";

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
  if (typeof currentProfile !== "undefined" && currentProfile?.university) {
    return String(currentProfile.university).trim();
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

function renderDepartmentsGrid(storeData) {
  const store = storeData || (typeof loadStore === "function" ? loadStore() : null);
  const grid = document.getElementById("departmentsGrid");
  if (!grid || !store) return;
  grid.innerHTML = (store.departments || []).map((d) => {
    const count = ((store.items && store.items[d.key]) || []).length;
    return `<div class="dept-card" onclick="openDepartment('${escapeJsAttr(d.key)}')"><div class="icon-circle">${getIconSvg(d.icon)}</div><h3>${escapeText(d.title)}</h3><p>${escapeText(d.note)}</p><span class="dept-count-chip">${count} موضوع / جهاز</span></div>`;
  }).join("");
}

function openDepartment(deptKey) {
  const store = loadStore();
  const dept = (store.departments || []).find((d) => d.key === deptKey);
  if (!dept) return;
  activeDeptKey = deptKey;
  activeItemId = null;
  editingItemId = null;
  filterMode = "all";
  activeClinicalFilter = "";
  activeSubBranchFilter = "";
  sortEssentialFirst = false;
  clearBranchForm();
  hideAllSections();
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
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderSubBranchChips(deptKey) {
  const store = loadStore();
  const list = (store.items && store.items[deptKey]) || [];
  const subs = [...new Set(list.map((x) => (x.subBranch || "").trim()).filter(Boolean))];
  const box = document.getElementById("subBranchFilterChips");
  if (!box) return;
  if (!subs.length) { box.innerHTML = ""; return; }
  box.innerHTML = `<button type="button" class="chip-btn ${activeSubBranchFilter === "" ? "active" : ""}" onclick="setSubBranchFilter('')">كل الفروع</button>` +
    subs.map((s) => `<button type="button" class="chip-btn ${activeSubBranchFilter === s ? "active" : ""}" onclick="setSubBranchFilter('${escapeJsAttr(s)}')">${escapeText(s)}</button>`).join("");
}

function setSubBranchFilter(sub) {
  activeSubBranchFilter = sub;
  if (activeDeptKey) {
    renderSubBranchChips(activeDeptKey);
    renderBranch(activeDeptKey);
  }
}

function selectFilterChip(mode, role, btn) {
  filterMode = mode;
  activeClinicalFilter = role;
  document.querySelectorAll("#clinicalFilterChips .chip-btn").forEach((b) => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  if (activeDeptKey) renderBranch(activeDeptKey);
}

function toggleEssentialSort() {
  sortEssentialFirst = !sortEssentialFirst;
  document.getElementById("sortEssentialBtn")?.classList.toggle("active-sort", sortEssentialFirst);
  if (activeDeptKey) renderBranch(activeDeptKey);
}

function renderBranch(deptKey) {
  const store = loadStore();
  const q = (document.getElementById("branchSearchInput")?.value || "").trim().toLowerCase();
  const completedSet = loadCompletedTopicsSet();
  let list = [...((store.items && store.items[deptKey]) || [])];
  if (filterMode === "essential") list = list.filter((x) => Boolean(x.essential));
  if (filterMode === "role" && activeClinicalFilter) list = list.filter((x) => x.clinicalRole === activeClinicalFilter);
  if (activeSubBranchFilter) list = list.filter((x) => (x.subBranch || "").trim() === activeSubBranchFilter);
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
  if (sortEssentialFirst) list.sort((a, b) => Number(Boolean(b.essential)) - Number(Boolean(a.essential)));
  const container = document.getElementById("branchItemsContainer");
  if (!container) return;
  if (!list.length) {
    container.innerHTML = `<div class="info-box" style="text-align:center; color:var(--text-muted);">لا توجد عناصر مطابقة حالياً في هذا القسم.</div>`;
    return;
  }
  container.innerHTML = list.map((item) => {
    const done = completedSet.has(item.id);
    const pubUni = (item.publishedByUni || "").trim();
    return `
      <div class="item-title-card" onclick="openItemDetail('${escapeJsAttr(item.id)}')">
        <div class="item-title-main">
          <h3 class="item-card-heading">${escapeText(item.title)} ${item.acronym ? `<span style="color:var(--accent-dark);">(${escapeText(item.acronym)})</span>` : ""}</h3>
          ${item.essential ? `<span class="essential-tag">أساسي</span>` : ""}
          ${item.clinicalRole ? `<span class="clinical-tag">${escapeText(item.clinicalRole)}</span>` : ""}
          ${item.subBranch ? `<span class="clinical-tag">${escapeText(item.subBranch)}</span>` : ""}
          ${pubUni ? `<span class="pulse-pill">تم النشر من قبل: ${escapeText(pubUni)}</span>` : ""}
          ${done ? `<span class="clinical-tag">✓ مكتمل</span>` : ""}
        </div>
        <span class="open-badge">فتح الملف ←</span>
      </div>
    `;
  }).join("");
}

function startEditingItem(itemId) {
  if (!canEditContent() || !activeDeptKey) return;
  const store = loadStore();
  const item = ((store.items && store.items[activeDeptKey]) || []).find((x) => x.id === itemId);
  if (!item) return;
  editingItemId = item.id;
  hideAllSections();
  const branchSec = document.getElementById("branchSection");
  if (branchSec) branchSec.style.display = "block";
  const headingEl = document.getElementById("branchFormHeading");
  if (headingEl) headingEl.textContent = `تعديل: ${item.title}`;
  const saveBtn = document.getElementById("saveBranchItemBtn");
  if (saveBtn) saveBtn.textContent = canReview() ? "حفظ التعديلات" : "إرسال التعديل للمراجعة";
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
  currentPhotoBase64 = item.image || "";
  const prevImg = document.getElementById("fPreviewImg");
  const prevBox = document.getElementById("fPreviewBox");
  if (currentPhotoBase64) {
    if (prevImg) prevImg.src = currentPhotoBase64;
    if (prevBox) prevBox.style.display = "block";
  } else if (prevBox) {
    prevBox.style.display = "none";
  }
  currentAttachmentName = item.attachmentName || "";
  currentAttachmentData = item.attachmentData || "";
  const attInfo = document.getElementById("fAttachmentInfo");
  if (attInfo) attInfo.textContent = currentAttachmentName ? `الملف المرفق الحالي: ${currentAttachmentName}` : "";
  document.getElementById("branchItemFormBox")?.scrollIntoView({ behavior: "smooth" });
}

function openItemDetail(itemId) {
  if (!activeDeptKey) return;
  activeItemId = itemId;
  activePartIdx = 0;
  hideAllSections();
  const detailSec = document.getElementById("itemDetailSection");
  if (detailSec) detailSec.style.display = "block";
  renderItemDetail(activeDeptKey, itemId);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function backToBranchFromDetail() {
  activeItemId = null;
  if (!activeDeptKey) { goHome(); return; }
  hideAllSections();
  const branchSec = document.getElementById("branchSection");
  if (branchSec) branchSec.style.display = "block";
  renderSubBranchChips(activeDeptKey);
  renderBranch(activeDeptKey);
}

function selectInteractivePart(idx) {
  activePartIdx = idx;
  if (activeDeptKey && activeItemId) renderItemDetail(activeDeptKey, activeItemId);
}

function toggleTopicCompletion(itemId) {
  const set = loadCompletedTopicsSet();
  if (set.has(itemId)) set.delete(itemId);
  else set.add(itemId);
  saveCompletedTopicsSet(set);
  if (activeDeptKey && activeItemId) renderItemDetail(activeDeptKey, activeItemId);
  if (typeof showToast === "function") {
    showToast(set.has(itemId) ? "تم تعليم الموضوع كمدروس" : "تمت إزالة علامة الإتمام");
  }
}

async function rateScientificItem(itemId, ratingVal) {
  if (!activeDeptKey) return;
  const score = Math.max(1, Math.min(5, Number(ratingVal || 5)));
  const store = loadStore();
  const arr = (store.items && store.items[activeDeptKey]) || [];
  const idx = arr.findIndex((x) => x.id === itemId);
  if (idx < 0) return;
  const item = arr[idx];
  const prevVotes = Number(item.qualityVotes || 0);
  const prevAvg = Number(item.qualityRating || 0);
  const nextVotes = prevVotes + 1;
  const nextAvg = Number(((prevAvg * prevVotes + score) / nextVotes).toFixed(1));
  item.qualityRating = nextAvg;
  item.qualityVotes = nextVotes;
  saveLocalStore(store);
  renderItemDetail(activeDeptKey, itemId);
  if (typeof showToast === "function") {
    showToast(`تم تسجيل تقييمك (${score}/5) — المتوسط الحالي: ${nextAvg}/5`);
  }
}

async function reportScientificError(itemId) {
  if (!activeDeptKey) return;
  const note = window.prompt("اكتب وصف الخطأ العلمي أو الملاحظة المرجعية لهذا الموضوع:");
  if (!note || !note.trim()) return;
  const store = loadStore();
  const item = ((store.items && store.items[activeDeptKey]) || []).find((x) => x.id === itemId);
  const actor = typeof getActorDisplayName === "function" ? getActorDisplayName() : "طالب";
  const reports = loadQualityReportsStore();
  reports.unshift({
    id: "qrep_" + Date.now(),
    deptKey: activeDeptKey,
    itemId,
    itemTitle: item?.title || itemId,
    reportedBy: actor,
    note: note.trim(),
    createdAt: new Date().toLocaleString("ar-IQ")
  });
  saveQualityReportsStore(reports);
  if (typeof addQueueRequestToCloud === "function") {
    await addQueueRequestToCloud({
      id: "req-err-" + Date.now(),
      reqType: "scientific_error_report",
      deptKey: activeDeptKey,
      targetItemId: itemId,
      contributor: actor,
      title: `إبلاغ عن خطأ علمي في: ${item?.title || itemId}`,
      description: note.trim()
    });
  }
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إبلاغ عن خطأ علمي في: ${item?.title || itemId}`);
  }
  if (typeof showToast === "function") {
    showToast("تم إرسال بلاغ الخطأ العلمي للمراجعة");
  }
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
        الإصدار: <strong>${escapeText(versionStr)}</strong> •
        تاريخ المراجعة العلمية: <strong>${escapeText(reviewedAt)}</strong> •
        المراجع: <strong>${escapeText(reviewedBy)}</strong><br/>
        تقييم الجودة العلمية: <strong>${votes ? `${avg} / 5 (${votes} تقييم)` : "لم يُقيّم بعد"}</strong>
      </p>
      <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px; align-items:center;">
        <span style="font-size:0.78rem; color:var(--text-muted);">قيّم الموضوع:</span>
        ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="chip-btn" style="padding:3px 8px; font-size:0.75rem;" onclick="rateScientificItem('${escapeJsAttr(item.id)}', ${n})">${n} ★</button>`).join("")}
        <button type="button" class="danger-btn" style="padding:4px 9px; font-size:0.75rem;" onclick="reportScientificError('${escapeJsAttr(item.id)}')">إبلاغ عن خطأ علمي</button>
      </div>
    </div>
  `;
}

function renderItemDetail(deptKey, itemId) {
  const store = loadStore();
  const dept = (store.departments || []).find((d) => d.key === deptKey);
  const item = ((store.items && store.items[deptKey]) || []).find((x) => x.id === itemId);
  const container = document.getElementById("itemDetailContainer");
  const deptLabel = document.getElementById("detailDeptLabel");
  if (deptLabel) deptLabel.textContent = dept ? dept.title : "الملف العلمي";
  if (!container) return;
  if (!item) { container.innerHTML = `<div class="info-box">العنصر غير موجود.</div>`; return; }

  trackRecentView(item.title, deptKey, itemId);
  const favActive = isFavorited(item.id);
  const doneActive = loadCompletedTopicsSet().has(item.id);
  const pubUni = (item.publishedByUni || "").trim();
  const parts = Array.isArray(item.parts) ? item.parts : [];
  const currentPart = parts[activePartIdx] || parts[0];

  const partsHtml = parts.length
    ? `<div class="spec-item"><strong>المكونات الداخلية الرئيسية (اضغط على أي جزء لمعرفة وظيفته)</strong><div class="parts-interactive-wrap">${parts.map((p, i) => `<button type="button" class="part-pill-btn ${i === activePartIdx ? "active" : ""}" onclick="selectInteractivePart(${i})">${escapeText(p.name)}</button>`).join("")}</div>${currentPart ? `<div class="part-detail-drawer"><strong style="color:var(--accent-dark); display:block; margin-bottom:3px;">وظيفة الجزء: ${escapeText(currentPart.name)}</strong><div>${escapeText(currentPart.role)}</div></div>` : ""}</div>`
    : "";

  const relatedHtml = renderRelatedLinksHtml(item.relatedTerms, store);
  const attachmentHtml = item.attachmentData && item.attachmentName ? `<div class="spec-item"><strong>ملف / مخطط مرفق</strong><a href="${escapeText(item.attachmentData)}" download="${escapeText(item.attachmentName)}" class="themed-btn" style="margin-top:6px; text-decoration:none;">تحميل المرفق: ${escapeText(item.attachmentName)} ↓</a></div>` : "";
  const quizShown = revealedQuizIds.has(item.id);
  const quizHtml = item.quizQ ? `<div class="spec-item"><strong>سؤال مراجعة للطلبة</strong><p>${escapeText(item.quizQ)}</p>${item.quizA ? `<button type="button" class="themed-btn" style="margin-top:8px; padding:4px 10px; font-size:0.77rem;" onclick="toggleQuiz('${escapeJsAttr(item.id)}')">${quizShown ? "إخفاء الإجابة" : "إظهار الإجابة"}</button><div class="quiz-answer-box ${quizShown ? "shown" : ""}">${escapeText(item.quizA)}</div>` : ""}</div>` : "";
  const qualityHtml = renderItemQualityAndRatingHtml(item);

  const createdBy = item.createdBy || item.contributor || "غير محدد";
  const updatedBy = item.updatedBy || createdBy;
  const approvedBy = item.approvedBy || createdBy;
  const favPayload = escapeJsAttr(JSON.stringify({
    id: item.id,
    title: item.title,
    type: "جهاز/موضوع",
    deptKey: deptKey
  }));

  container.innerHTML = `
    <article class="detail-card">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${item.essential ? `<span class="essential-tag">أساسي</span>` : ""}
          ${item.clinicalRole ? `<span class="clinical-tag">${escapeText(item.clinicalRole)}</span>` : ""}
          ${item.subBranch ? `<span class="clinical-tag">${escapeText(item.subBranch)}</span>` : ""}
          ${item.acronym ? `<span class="pulse-pill">${escapeText(item.acronym)}</span>` : ""}
          ${pubUni ? `<span class="pulse-pill">تم النشر من قبل: ${escapeText(pubUni)}</span>` : ""}
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="chip-btn" style="padding:5px 10px; font-size:0.78rem;" onclick="toggleTopicCompletion('${escapeJsAttr(item.id)}')">${doneActive ? "✓ مكتمل الدراسة" : "تحديد كمدروس"}</button>
          <button type="button" class="themed-btn" style="padding:5px 10px; font-size:0.78rem;" onclick='toggleFavorite(JSON.parse("${favPayload}"))'>${favActive ? "★ محفوظ في المفضلة" : "☆ حفظ في المفضلة"}</button>
          <button type="button" class="themed-btn perm-item perm-edit" style="padding:5px 10px; font-size:0.78rem;" onclick="startEditingItem('${escapeJsAttr(item.id)}')">تعديل</button>
          <button type="button" class="danger-btn perm-item perm-depts" onclick="deleteBranchItem('${escapeJsAttr(item.id)}')">حذف</button>
        </div>
      </div>

      <h2 style="margin:0 0 4px; font-size:1.12rem;">${escapeText(item.title)}</h2>
      ${item.enTitle ? `<div style="font-size:0.86rem; color:var(--accent-dark); font-weight:700; margin-bottom:10px;">${escapeText(item.enTitle)} ${item.acronym ? `(${escapeText(item.acronym)})` : ""}</div>` : ""}
      ${pubUni ? `<div style="font-size:0.82rem; color:var(--accent-dark); font-weight:700; margin-bottom:10px;">تم النشر من قبل: ${escapeText(pubUni)}</div>` : ""}
      ${item.image ? `<img src="${escapeText(item.image)}" alt="${escapeText(item.title)}" style="width:100%; max-height:260px; object-fit:cover; border-radius:12px; margin-bottom:12px;" />` : ""}

      <div class="specs-list">
        ${item.description ? `<div class="spec-item"><strong>التعريف العلمي</strong><p>${escapeText(item.description)}</p></div>` : ""}
        ${item.history ? `<div class="spec-item"><strong>تاريخ التطور</strong><p>${escapeText(item.history)}</p></div>` : ""}
        ${item.physics ? `<div class="spec-item"><strong>مبدأ العمل</strong><p>${escapeText(item.physics)}</p></div>` : ""}
        ${item.purpose ? `<div class="spec-item"><strong>الهدف من الاستخدام والتطبيقات الطبية</strong><p>${escapeText(item.purpose)}</p></div>` : ""}
        ${partsHtml}
        ${item.signalFlow ? `<div class="spec-item"><strong>المخطط الوظيفي ومسار الإشارة</strong><p>${escapeText(item.signalFlow)}</p></div>` : ""}
        ${item.versions ? `<div class="spec-item"><strong>أنواع الجهاز وإصداراته</strong><p>${escapeText(item.versions)}</p></div>` : ""}
        ${item.prosCons ? `<div class="spec-item"><strong>المميزات والمحددات والعيوب</strong><p>${escapeText(item.prosCons)}</p></div>` : ""}
        ${item.faults ? `<div class="spec-item"><strong>الأخطاء الشائعة والأعطال ومعلومات السلامة</strong><p>${escapeText(item.faults)}</p></div>` : ""}
        ${item.companies ? `<div class="spec-item"><strong>الشركات المصنعة / المواد</strong><p>${escapeText(item.companies)}</p></div>` : ""}
        ${relatedHtml}
        ${attachmentHtml}
        ${item.videoUrl ? `<div class="spec-item"><strong>رابط خارجي</strong><p><a href="${escapeText(item.videoUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-dark); font-weight:700;">فتح الرابط ↗</a></p></div>` : ""}
        ${quizHtml}
        ${item.source ? `<div class="spec-item"><strong>المصادر والمراجع العلمية</strong><p>${escapeText(item.source)}</p></div>` : ""}
        ${qualityHtml}
        <div class="spec-item">
          <strong>سجل التتبع العلمي للموضوع</strong>
          <p>أضافه: ${escapeText(createdBy)} ${item.createdAt ? `(${escapeText(item.createdAt)})` : ""}
${pubUni ? `الجهة الجامعية الناشرة: ${escapeText(pubUni)}` : ""}
آخر تعديل بواسطة: ${escapeText(updatedBy)} ${item.updatedAt ? `(${escapeText(item.updatedAt)})` : ""}
المعتمد علمياً بواسطة: ${escapeText(approvedBy)}</p>
        </div>
      </div>

      <div class="disclaimer-note"><strong>تنويه علمي:</strong> هذه المعلومات مخصصة لأغراض التعليم الهندسي والأكاديمي؛ تشغيل وصيانة الأجهزة الطبية السريرية الحقيقية يخضعان لإشراف المختصين ومعايير السلامة المعتمدة.</div>
      <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <button type="button" class="themed-btn" onclick="backToBranchFromDetail()">العودة للقسم</button>
        <span class="pulse-pill">أضافه: ${escapeText(createdBy)}</span>
      </div>
    </article>
  `;
}

function toggleQuiz(id) {
  if (revealedQuizIds.has(id)) revealedQuizIds.delete(id);
  else revealedQuizIds.add(id);
  if (activeDeptKey && activeItemId) renderItemDetail(activeDeptKey, activeItemId);
}

function parsePartsLines(rawText) {
  return (rawText || "").split("\n").map((line) => line.trim()).filter(Boolean).map((line, i) => {
    const idx = line.indexOf(":");
    if (idx === -1) return { id: "p-" + i, name: line, role: "مكون رئيسي ضمن منظومة الجهاز." };
    return { id: "p-" + i, name: line.slice(0, idx).trim(), role: line.slice(idx + 1).trim() };
  });
}

async function saveBranchItem() {
  if (!canEditContent() || !activeDeptKey) return;
  const titleEl = document.getElementById("fTitle");
  const title = (titleEl?.value || "").trim();
  if (!title) { alert("يرجى كتابة الاسم باللغة العربية."); return; }

  const store = loadStore();
  const actorName = getActorDisplayName();
  const nowIso = new Date().toISOString();
  const nowStr = new Date().toLocaleString("ar-IQ");
  const arr = (store.items && store.items[activeDeptKey]) || [];
  const existingIdx = editingItemId ? arr.findIndex((x) => x.id === editingItemId) : -1;
  const prevItem = existingIdx >= 0 ? arr[existingIdx] : null;
  const isReviewer = canReview();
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
    id: editingItemId || ("dev-" + Date.now()),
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
    image: currentPhotoBase64,
    attachmentName: currentAttachmentName,
    attachmentData: currentAttachmentData,
    videoUrl: (document.getElementById("fVideoUrl")?.value || "").trim(),
    quizQ: (document.getElementById("fQuizQ")?.value || "").trim(),
    quizA: (document.getElementById("fQuizA")?.value || "").trim(),
    source: sourceText
  };

  if (existingIdx >= 0 && !isReviewer) {
    await addQueueRequestToCloud({
      id: "req-edit-" + Date.now(),
      reqType: "edit_item",
      deptKey: activeDeptKey,
      targetItemId: payload.id,
      contributor: actorName,
      title: `تعديل على: ${title}`,
      description: payload.description || payload.physics || "تعديل معلومات ومراجع العنصر",
      draftPayload: payload
    });
    if (typeof recordCloudActivity === "function") {
      await recordCloudActivity(`إرسال تعديل العنصر (${title}) إلى قائمة المراجعة`);
    }
    clearBranchForm();
    showToast("تم إرسال التعديل إلى قائمة المراجعة");
    return;
  }

  await upsertItemToCloud(activeDeptKey, payload, "approved");
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(existingIdx >= 0 ? `تعديل العنصر: ${title}` : `إضافة عنصر جديد: ${title}`);
  }
  if (typeof syncCloudNow === "function") {
    await syncCloudNow();
  }
  clearBranchForm();
  renderSubBranchChips(activeDeptKey);
  renderBranch(activeDeptKey);
  showToast("تم حفظ الملف العلمي في السحابة");
}

function clearBranchForm() {
  editingItemId = null;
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
  currentPhotoBase64 = "";
  currentAttachmentName = "";
  currentAttachmentData = "";
  const prevBox = document.getElementById("fPreviewBox");
  if (prevBox) prevBox.style.display = "none";
}

async function deleteBranchItem(id) {
  if ((!canManageDepts() && !canEditContent()) || !activeDeptKey) return;
  const store = loadStore();
  const target = ((store.items && store.items[activeDeptKey]) || []).find((x) => x.id === id);
  await deleteItemFromCloud(activeDeptKey, id);
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`حذف العنصر: ${target?.title || id}`);
  }
  if (typeof syncCloudNow === "function") {
    await syncCloudNow();
  }
  showToast("تم حذف العنصر");
  backToBranchFromDetail();
}

function openDictionarySection(initialQuery) {
  closeBox("drawerBackdrop");
  hideAllSections();
  const sec = document.getElementById("dictionarySection");
  if (sec) sec.style.display = "block";
  dictLetterFilter = "ALL";
  const searchEl = document.getElementById("dictSearchInput");
  if (searchEl) searchEl.value = initialQuery || "";
  renderDictionaryAlpha();
  renderDictionary();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderDictionaryAlpha() {
  const box = document.getElementById("dictAlphaFilter");
  if (!box) return;
  const letters = ["ALL", "A", "B", "C", "D", "E", "M", "P", "S", "T", "U"];
  box.innerHTML = letters.map((l) => `<button type="button" class="chip-btn ${dictLetterFilter === l ? "active" : ""}" onclick="setDictLetter('${l}')">${l === "ALL" ? "الكل" : l}</button>`).join("");
}

function setDictLetter(l) {
  dictLetterFilter = l;
  renderDictionaryAlpha();
  renderDictionary();
}

function renderDictionary() {
  const store = loadStore();
  const listBox = document.getElementById("dictionaryListBox");
  if (!listBox) return;
  const q = (document.getElementById("dictSearchInput")?.value || "").trim().toLowerCase();
  let list = [...(store.dictionary || [])];
  if (dictLetterFilter !== "ALL") list = list.filter((t) => (t.en || "").toUpperCase().startsWith(dictLetterFilter));
  if (q) list = list.filter((t) => `${t.en} ${t.ar} ${t.def} ${t.example}`.toLowerCase().includes(q));
  listBox.innerHTML = list.length
    ? list.map((t) => {
        const favObj = escapeJsAttr(JSON.stringify({ id: t.id, title: `${t.en} (${t.ar})`, type: "مصطلح" }));
        return `<div class="info-box"><div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;"><div><strong style="font-size:1rem; color:var(--accent-dark);">${escapeText(t.en)}</strong><span style="font-weight:800; margin-right:8px;">— ${escapeText(t.ar)}</span>${t.pron ? `<span class="clinical-tag">${escapeText(t.pron)}</span>` : ""}</div><button type="button" class="themed-btn" style="padding:4px 9px; font-size:0.76rem;" onclick='toggleFavorite(JSON.parse("${favObj}"))'>${isFavorited(t.id) ? "★ محفوظ" : "☆ مفضلة"}</button></div><p style="margin:0 0 6px; font-size:0.9rem;">${escapeText(t.def)}</p>${t.example ? `<div style="font-size:0.8rem; color:var(--text-muted);">مثال: ${escapeText(t.example)}</div>` : ""}</div>`;
      }).join("")
    : `<div class="info-box" style="text-align:center; color:var(--text-muted);">لا توجد مصطلحات مطابقة.</div>`;
}

async function addDictionaryTerm() {
  if (!canEditContent()) return;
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
    createdBy: getActorDisplayName()
  });
  saveLocalStore(store);
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إضافة مصطلح: ${en}`);
  }
  ["termEnInput", "termArInput", "termPronInput", "termDefInput", "termExampleInput"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  renderDictionary();
  showToast("تم حفظ المصطلح");
}

function openProjectsSection() {
  closeBox("drawerBackdrop");
  hideAllSections();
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
  const store = loadStore();
  const box = document.getElementById("projectsListBox");
  if (!box) return;
  box.innerHTML = (store.projects || []).length
    ? (store.projects || []).map((p) => {
        const pubUni = (p.publishedByUni || p.uni || "").trim();
        return `<div class="info-box"><div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;"><strong style="font-size:0.98rem;">${escapeText(p.title)}</strong><div style="display:flex; gap:6px; flex-wrap:wrap;">${pubUni ? `<span class="pulse-pill">تم النشر من قبل: ${escapeText(pubUni)}</span>` : ""}<span class="pulse-pill">${escapeText(p.status || "مشروع")}</span></div></div><div style="font-size:0.8rem; color:var(--accent-dark); font-weight:700; margin-bottom:6px;">${escapeText(p.author)} ${p.uni ? `• ${escapeText(p.uni)}` : ""}</div><p style="margin:0 0 6px; font-size:0.9rem;">${escapeText(p.problem || "")}</p>${p.tools ? `<div style="font-size:0.8rem; color:var(--text-muted);">الأدوات والتقنيات: ${escapeText(p.tools)}</div>` : ""}</div>`;
      }).join("")
    : `<div class="info-box">لا توجد مشاريع منشورة بعد.</div>`;
}

async function submitStudentProject() {
  const title = (document.getElementById("projTitleInput")?.value || "").trim();
  const author = (document.getElementById("projAuthorInput")?.value || "").trim();
  if (!title || !author) { alert("اسم المشروع وصاحبه مطلوبان."); return; }
  const uniVal = (document.getElementById("projUniInput")?.value || "").trim() || getCurrentUserUniversityName();
  await addQueueRequestToCloud({
    id: "req-proj-" + Date.now(),
    reqType: "project",
    title,
    author,
    contributor: getActorDisplayName(),
    uni: uniVal,
    publishedByUni: uniVal,
    status: document.getElementById("projStatusInput")?.value || "قيد التنفيذ",
    problem: (document.getElementById("projProblemInput")?.value || "").trim(),
    tools: (document.getElementById("projToolsInput")?.value || "").trim()
  });
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إرسال مشروع للمراجعة: ${title}`);
  }
  ["projTitleInput", "projAuthorInput", "projUniInput", "projProblemInput", "projToolsInput"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  showToast("تم إرسال المشروع إلى قائمة «بانتظار المراجعة»");
}

function openLibrarySection() {
  closeBox("drawerBackdrop");
  hideAllSections();
  const sec = document.getElementById("librarySection");
  if (sec) sec.style.display = "block";
  renderLibrary();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderLibrary() {
  const store = loadStore();
  const box = document.getElementById("libraryListBox");
  if (!box) return;
  box.innerHTML = (store.library || []).map((r) => `<div class="info-box"><div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;"><strong style="font-size:0.95rem;">${escapeText(r.title)}</strong><span class="clinical-tag">${escapeText(r.cat)}</span></div><p style="margin:0; font-size:0.88rem;">${escapeText(r.desc)}</p>${r.url ? `<a href="${escapeText(r.url)}" target="_blank" rel="noopener noreferrer" class="themed-btn" style="margin-top:8px; text-decoration:none;">فتح الرابط ↗</a>` : ""}</div>`).join("");
}

async function addLibraryResource() {
  if (!canEditContent()) return;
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
  saveLocalStore(store);
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إضافة مصدر للمكتبة: ${title}`);
  }
  ["resTitleInput", "resDescInput", "resUrlInput"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  renderLibrary();
  showToast("تم حفظ المصدر");
}

function openVirtualLabsSection() {
  closeBox("drawerBackdrop");
  hideAllSections();
  const sec = document.getElementById("virtualLabsSection");
  if (sec) sec.style.display = "block";
  renderVirtualLabs();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderVirtualLabs() {
  const store = loadStore();
  const labs = store.virtualLabs || [];
  const tabsEl = document.getElementById("virtualLabTabs");
  if (tabsEl) {
    tabsEl.innerHTML = labs.map((l) => `<button type="button" class="chip-btn ${l.id === activeLabId ? "active" : ""}" onclick="selectLab('${escapeJsAttr(l.id)}')">${escapeText(l.title)}</button>`).join("");
  }
  const cur = labs.find((l) => l.id === activeLabId) || labs[0];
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
  const controlsEl = document.getElementById("labSimControls");
  if (controlsEl) {
    controlsEl.innerHTML = `
      <div class="lab-slider-box"><label style="font-size:0.8rem; font-weight:700; display:block; margin-bottom:5px;">${isEcg ? "معدل النبض (HR)" : "العمق (Depth)"} (${labParamA})</label><input type="range" min="10" max="100" value="${labParamA}" oninput="labParamA=Number(this.value); renderVirtualLabs();" style="width:100%;" /></div>
      <div class="lab-slider-box"><label style="font-size:0.8rem; font-weight:700; display:block; margin-bottom:5px;">${isEcg ? "تشويش 50Hz" : "الكسب (Gain)"} (${labParamB})</label><input type="range" min="0" max="100" value="${labParamB}" oninput="labParamB=Number(this.value); renderVirtualLabs();" style="width:100%;" /></div>
    `;
  }
  drawLabCanvas(cur.simType || "ecg");
}

function selectLab(id) {
  activeLabId = id;
  renderVirtualLabs();
}

function drawLabCanvas(type) {
  const c = document.getElementById("labSimCanvas");
  if (!c) return;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  const w = c.width, h = c.height;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "#5b21b6";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (type === "ecg") {
    const spacing = Math.max(45, 130 - labParamA * 0.65);
    const noise = (labParamB / 100) * 14;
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
    const echoX = 100 + (labParamA / 100) * (w - 180);
    const echoH = 18 + (labParamB / 100) * 55;
    ctx.moveTo(20, h / 2); ctx.lineTo(echoX, h / 2); ctx.lineTo(echoX, h / 2 - echoH); ctx.lineTo(echoX, h / 2 + echoH); ctx.lineTo(echoX, h / 2); ctx.lineTo(w - 20, h / 2);
  }
  ctx.stroke();
}

function openOverviewPage(key) {
  closeBox("drawerBackdrop");
  hideAllSections();
  const sec = document.getElementById("overviewSection");
  if (sec) sec.style.display = "block";
  const store = loadStore();
  const depts = store.departments || [];
  if (!depts.length) return;
  const picker = document.getElementById("overviewDeptPicker");
  if (picker) {
    picker.innerHTML = depts.map((d) => `<option value="${escapeText(d.key)}">${escapeText(d.title)}</option>`).join("");
    activeOverviewKey = key || depts[0].key;
    picker.value = activeOverviewKey;
  } else {
    activeOverviewKey = key || depts[0].key;
  }
  switchOverviewDept(activeOverviewKey);
}

function switchOverviewDept(key) {
  const store = loadStore();
  const depts = store.departments || [];
  const dept = depts.find((d) => d.key === key) || depts[0];
  if (!dept) return;
  const headingEl = document.getElementById("overviewDeptHeading");
  if (headingEl) headingEl.textContent = dept.title;
  const textEl = document.getElementById("overviewPageText");
  if (textEl) textEl.textContent = dept.overview || dept.note;
}
