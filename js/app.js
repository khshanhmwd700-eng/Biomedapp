/* ============================================================================
   موسوعة الطب الحياتي — إدارة الرتب، المفضلة، التقدم، الفريق، والتهيئة
   File: js/app.js
   ============================================================================ */

const REQUESTABLE_ROLES = ["contributor", "reviewer", "editor", "content_manager"];
const RED_BANNER_MAX_VIEWS = 3; // يمكنك ضبطها إلى 2 أو 3

function escapeJsAttr(str) {
  return String(str || "")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getCompletedTopicsCount() {
  try {
    const key = typeof COMPLETED_TOPICS_KEY !== "undefined" ? COMPLETED_TOPICS_KEY : "biomedapp_completed_topics_v1";
    const raw = localStorage.getItem(key) || localStorage.getItem("biomedapp_completed_topics_v1");
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.length : 0;
  } catch (_) {
    return 0;
  }
}

async function syncAfterDeptChange(activityText) {
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(activityText);
  }
  if (typeof syncCloudNow === "function") {
    await syncCloudNow();
  }
  const latestStore = typeof loadStore === "function" ? loadStore() : null;
  if (latestStore) {
    updateStatsAndCounters(latestStore);
    if (typeof renderDepartmentsGrid === "function") {
      renderDepartmentsGrid(latestStore);
    }
  }
}

function openRankRequestModal() {
  if (!currentSessionUser) {
    alert("يرجى تسجيل الدخول أولاً.");
    return;
  }
  const isUni = typeof hasUniversityEmail === "function"
    ? hasUniversityEmail(currentSessionUser.email)
    : false;
  if (!isUni) {
    alert("طلب الرتبة متاح فقط لحسابات الإيميل الجامعي المعتمد.");
    return;
  }
  const uni = typeof extractUniversityFromEmail === "function"
    ? extractUniversityFromEmail(currentSessionUser.email)
    : "";
  const uniEl = document.getElementById("rankRequestUniDisplay");
  if (uniEl) {
    uniEl.textContent = `الجامعة المستخرجة: ${uni || "جامعة معتمدة"}`;
  }
  document.getElementById("rankRequestModal")?.classList.add("open");
}

async function submitRankRequest() {
  if (!sbClient || !currentSessionUser) return;
  const isUni = typeof hasUniversityEmail === "function"
    ? hasUniversityEmail(currentSessionUser.email)
    : false;
  if (!isUni) {
    alert("هذا الحساب ليس إيميل جامعي.");
    return;
  }

  const chosenRole = document.getElementById("rankRoleSelect")?.value || "contributor";
  if (!REQUESTABLE_ROLES.includes(chosenRole)) {
    alert("الرتبة المختارة غير مسموحة.");
    return;
  }

  const note = (document.getElementById("rankNoteInput")?.value || "").trim().slice(0, 400);
  const uni = typeof extractUniversityFromEmail === "function"
    ? extractUniversityFromEmail(currentSessionUser.email)
    : "";
  const fullName = typeof getActorDisplayName === "function"
    ? getActorDisplayName()
    : (currentSessionUser.email || "عضو");
  const reqId = "rank-" + Date.now();

  const { error } = await sbClient.from("rank_requests").insert({
    id: reqId,
    user_id: currentSessionUser.id,
    full_name: fullName,
    email: currentSessionUser.email,
    university: uni,
    requested_role: chosenRole,
    note,
    status: "pending"
  });

  if (error) {
    alert("تعذر إرسال طلب الرتبة: " + error.message);
    return;
  }

  if (typeof recordCloudActivity === "function") {
    const roleLabel = typeof getRoleMeta === "function" ? getRoleMeta(chosenRole).label : chosenRole;
    await recordCloudActivity(`طلب رتبة (${roleLabel}) من ${uni} بواسطة ${fullName}`);
  }

  const noteEl = document.getElementById("rankNoteInput");
  if (noteEl) noteEl.value = "";
  closeBox("rankRequestModal");
  showToast("تم إرسال طلب الرتبة إلى المدير الرئيسي للمراجعة");
}

async function renderAdminRankRequests(containerId = "adminRankRequestsBox") {
  const box = document.getElementById(containerId);
  if (!box) return;
  if (typeof canSuperAdmin !== "function" || !canSuperAdmin() || !sbClient) {
    box.innerHTML = "";
    return;
  }

  const { data, error } = await sbClient
    .from("rank_requests")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  if (error) {
    box.innerHTML = `<div class="spec-item"><p>تعذر جلب طلبات الرتبة.</p></div>`;
    return;
  }

  if (!data || !data.length) {
    box.innerHTML = `<div class="spec-item"><p>لا توجد طلبات رتبة جديدة حالياً.</p></div>`;
    return;
  }

  box.innerHTML = data.map((r) => {
    const roleLabel = typeof getRoleMeta === "function" ? getRoleMeta(r.requested_role).label : r.requested_role;
    return `
      <div class="spec-item" style="margin-bottom:8px;">
        <strong>${escapeText(r.full_name)} — ${escapeText(r.university)}</strong>
        <p style="margin:4px 0;">الإيميل الجامعي: <strong>${escapeText(r.email)}</strong> • الرتبة المطلوبة: <strong>${escapeText(roleLabel)}</strong></p>
        ${r.note ? `<p style="font-size:0.84rem; color:var(--text-muted);">ملاحظة: ${escapeText(r.note)}</p>` : ""}
        <div style="display:flex; gap:8px; margin-top:8px;">
          <button type="button" class="themed-btn" style="padding:5px 10px;" onclick="decideRankRequest('${escapeJsAttr(r.id)}', '${escapeJsAttr(r.user_id)}', '${escapeJsAttr(r.requested_role)}', 'approved')">موافقة ومنح الرتبة</button>
          <button type="button" class="danger-btn" onclick="decideRankRequest('${escapeJsAttr(r.id)}', '${escapeJsAttr(r.user_id)}', '${escapeJsAttr(r.requested_role)}', 'rejected')">رفض</button>
        </div>
      </div>
    `;
  }).join("");
}

async function decideRankRequest(reqId, targetUserId, requestedRole, decision) {
  if (typeof canSuperAdmin !== "function" || !canSuperAdmin() || !sbClient) return;
  const reviewer = typeof getActorDisplayName === "function" ? getActorDisplayName() : "المدير الرئيسي";

  if (decision === "approved") {
    const { error: profErr } = await sbClient
      .from("profiles")
      .update({ role: requestedRole, is_active: true, is_suspended: false })
      .eq("id", targetUserId);

    if (profErr) {
      alert("تعذر ترقية العضو: " + profErr.message);
      return;
    }
  }

  const { error: reqErr } = await sbClient
    .from("rank_requests")
    .update({
      status: decision,
      reviewed_by: reviewer,
      reviewed_at: new Date().toISOString()
    })
    .eq("id", reqId);

  if (reqErr) {
    alert("تعذر تحديث حالة الطلب: " + reqErr.message);
    return;
  }

  if (typeof recordCloudActivity === "function") {
    const roleLabel = typeof getRoleMeta === "function" ? getRoleMeta(requestedRole).label : requestedRole;
    await recordCloudActivity(`${decision === "approved" ? "الموافقة على" : "رفض"} طلب رتبة (${roleLabel})`);
  }

  if (typeof syncCloudNow === "function") await syncCloudNow();
  await renderAdminRankRequests("adminRankRequestsBox");
  showToast(decision === "approved" ? "تم منح الرتبة للعضو بنجاح" : "تم رفض طلب الرتبة");
}

function showToast(msg) {
  const el = document.getElementById("toastBanner");
  if (!el) {
    alert(String(msg || ""));
    return;
  }
  el.textContent = String(msg || "");
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

function readJsonStorageArray(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

// ----------------------------------------------------------------------------
// إدارة المفضلة (إضافة، تعديل ملاحظة، حذف، وتحديث الواجهة فوراً)
// ----------------------------------------------------------------------------
function getFavorites() {
  const key = typeof FAV_KEY !== "undefined" ? FAV_KEY : "biomed_favorites_v25";
  return readJsonStorageArray(key);
}

function saveFavoritesList(list) {
  const safeList = Array.isArray(list) ? list : [];
  const key = typeof FAV_KEY !== "undefined" ? FAV_KEY : "biomed_favorites_v25";
  try {
    localStorage.setItem(key, JSON.stringify(safeList));
  } catch (_) {}
  if (typeof loadStore === "function") {
    updateStatsAndCounters(loadStore());
  }
  if (document.getElementById("favoritesModal")?.classList.contains("open")) {
    renderFavoritesListBox();
  }
  if (activeDeptKey && activeItemId && typeof renderItemDetail === "function") {
    renderItemDetail(activeDeptKey, activeItemId);
  }
  if (document.getElementById("dictionarySection")?.style.display === "block" && typeof renderDictionary === "function") {
    renderDictionary();
  }
}

function toggleFavorite(entry) {
  if (!entry || !entry.id) return;
  const list = getFavorites();
  const idx = list.findIndex((x) => String(x.id) === String(entry.id));
  if (idx >= 0) {
    list.splice(idx, 1);
    showToast("تمت الإزالة من المفضلة");
    if (typeof recordCloudActivity === "function") {
      recordCloudActivity(`إزالة من المفضلة: ${entry.title || entry.id}`);
    }
  } else {
    list.unshift({
      id: entry.id,
      title: entry.title || "عنصر",
      type: entry.type || "موضوع",
      deptKey: entry.deptKey || "",
      note: entry.note || "",
      updatedAt: new Date().toLocaleString("ar-IQ")
    });
    showToast("تمت الإضافة إلى المفضلة");
    if (typeof recordCloudActivity === "function") {
      recordCloudActivity(`إضافة إلى المفضلة: ${entry.title || entry.id}`);
    }
  }
  saveFavoritesList(list);
}

function editFavoriteNote(id, newNote) {
  const list = getFavorites();
  const item = list.find((x) => String(x.id) === String(id));
  if (!item) return;
  item.note = String(newNote ?? "").trim().slice(0, 400);
  item.updatedAt = new Date().toLocaleString("ar-IQ");
  saveFavoritesList(list);
  showToast("تم حفظ التعديل في المفضلة");
  if (typeof recordCloudActivity === "function") {
    recordCloudActivity(`تعديل ملاحظة في المفضلة: ${item.title || id}`);
  }
}

function removeFavoriteById(id) {
  const list = getFavorites();
  const target = list.find((x) => String(x.id) === String(id));
  const next = list.filter((x) => String(x.id) !== String(id));
  saveFavoritesList(next);
  showToast("تم حذف العنصر من المفضلة");
  if (typeof recordCloudActivity === "function") {
    recordCloudActivity(`حذف من المفضلة: ${target?.title || id}`);
  }
}

function renderFavoritesListBox() {
  const favs = getFavorites();
  const box = document.getElementById("favoritesListBox");
  if (!box) return;

  if (!favs.length) {
    box.innerHTML = `<div class="spec-item"><p>قائمة المفضلة فارغة حالياً.</p></div>`;
    return;
  }

  box.innerHTML = favs
    .map((f, idx) => {
      const safeId = escapeJsAttr(f.id);
      const inputId = `favNoteInput_${idx}`;
      return `
        <div class="spec-item" style="margin-bottom:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <div>
              <strong>${escapeText(f.title || "بدون عنوان")}</strong>
              <div style="font-size:0.78rem; color:var(--text-muted);">${escapeText(f.type || "مفضلة")}${f.updatedAt ? ` • ${escapeText(f.updatedAt)}` : ""}</div>
            </div>
            <div style="display:flex; gap:6px;">
              ${f.deptKey ? `<button type="button" class="themed-btn" style="padding:4px 9px; font-size:0.76rem;" onclick="closeBox('favoritesModal'); jumpToDevice('${escapeJsAttr(f.deptKey)}', '${safeId}');">فتح</button>` : ""}
              <button type="button" class="danger-btn" style="padding:4px 9px; font-size:0.76rem;" onclick="removeFavoriteById('${safeId}')">حذف</button>
            </div>
          </div>
          <div style="display:flex; gap:6px; margin-top:8px;">
            <input id="${inputId}" type="text" value="${escapeText(f.note || "")}" placeholder="أضف أو عدّل ملاحظتك..." style="flex:1; padding:6px 9px; border-radius:8px; border:1px solid var(--card-border); font-size:0.82rem;" />
            <button type="button" class="themed-btn" style="padding:5px 10px; font-size:0.78rem;" onclick="editFavoriteNote('${safeId}', document.getElementById('${inputId}')?.value || '')">حفظ التعديل</button>
          </div>
        </div>
      `;
    })
    .join("");
}

function openFavoritesModal() {
  closeBox("drawerBackdrop");
  renderFavoritesListBox();
  document.getElementById("favoritesModal")?.classList.add("open");
}

function isFavorited(id) {
  return getFavorites().some((x) => String(x.id) === String(id));
}

function getSeenItemIds() {
  const key = typeof SEEN_KEY !== "undefined" ? SEEN_KEY : "biomed_seen_v25";
  return readJsonStorageArray(key);
}

function markItemSeen(itemId) {
  if (!itemId) return;
  const key = typeof SEEN_KEY !== "undefined" ? SEEN_KEY : "biomed_seen_v25";
  try {
    const set = new Set(getSeenItemIds());
    set.add(itemId);
    localStorage.setItem(key, JSON.stringify([...set]));
    if (typeof loadStore === "function") {
      updateStatsAndCounters(loadStore());
    }
  } catch (_) {}
}

function trackRecentView(title, deptKey, itemId) {
  markItemSeen(itemId);
  const key = typeof RECENT_KEY !== "undefined" ? RECENT_KEY : "biomed_recent_v25";
  try {
    let list = readJsonStorageArray(key);
    list = list.filter((x) => x.itemId !== itemId);
    list.unshift({ title, deptKey, itemId });
    list = list.slice(0, 3);
    localStorage.setItem(key, JSON.stringify(list));
    renderSmartWelcome();
  } catch (_) {}
}

function renderSmartWelcome() {
  const titleEl = document.getElementById("welcomeGreetingTitle");
  const subEl = document.getElementById("recentViewedLine");
  const active = Boolean(currentSessionUser && currentProfile);
  const roleKey = typeof getActiveRoleKey === "function" ? getActiveRoleKey() : "student";
  const roleLabel = typeof getRoleMeta === "function" ? getRoleMeta(roleKey).label : "الطالب";
  if (titleEl) {
    titleEl.textContent = active
      ? `أهلاً بك ${currentProfile.full_name} (${roleLabel}) 👋`
      : "أهلاً بك في موسوعة الطب الحياتي 👋";
  }
  const key = typeof RECENT_KEY !== "undefined" ? RECENT_KEY : "biomed_recent_v25";
  try {
    const recent = readJsonStorageArray(key);
    if (subEl && recent.length) {
      subEl.innerHTML =
        "آخر ما شاهدته: " +
        recent
          .map(
            (r) =>
              `<a href="#" onclick="jumpToDevice('${escapeJsAttr(r.deptKey)}','${escapeJsAttr(r.itemId)}'); return false;" style="color:var(--accent-dark); font-weight:700;">${escapeText(r.title)}</a>`
          )
          .join(" • ");
    }
  } catch (_) {}
}

function updateStatsAndCounters(store) {
  if (!store || !Array.isArray(store.departments)) return;
  let totalItems = 0;
  const contrib = {};
  store.departments.forEach((d) => {
    const arr = (store.items && store.items[d.key]) || [];
    totalItems += arr.length;
    arr.forEach((item) => {
      const c = (item.createdBy || item.contributor || "").trim();
      if (c) contrib[c] = (contrib[c] || 0) + 1;
    });
  });

  const seenCount = getSeenItemIds().length;
  const completedCount = getCompletedTopicsCount();
  const pct = totalItems > 0 ? Math.min(100, Math.round((seenCount / totalItems) * 100)) : 0;
  const progLine = document.getElementById("studentProgressLine");
  const progBar = document.getElementById("studentProgressBar");
  if (progLine) {
    progLine.textContent = `نسبة استكشاف المواضيع: ${pct}% (${seenCount} من ${totalItems} • مكتمل: ${completedCount})`;
  }
  if (progBar) progBar.style.width = `${pct}%`;

  const elItems = document.getElementById("totalEntriesBadge");
  const elTerms = document.getElementById("totalTermsBadge");
  const elFav = document.getElementById("favCountBadge");
  if (elItems) elItems.textContent = `الأجهزة والمواضيع: ${totalItems}`;
  if (elTerms) elTerms.textContent = `المصطلحات: ${(store.dictionary || []).length}`;
  if (elFav) elFav.textContent = getFavorites().length;

  const pCount = (store.pendingRequests || []).length;
  ["homePendingCount", "drawerPendingCount", "modalPendingCount"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = pCount;
  });

  const mPill = document.getElementById("hubMembersCountPill");
  const pPill = document.getElementById("hubPendingCountPill");
  const aPill = document.getElementById("hubAuditCountPill");
  if (mPill) mPill.textContent = `عدد أعضاء الفريق: ${(store.users || []).length}`;
  if (pPill) pPill.textContent = `بانتظار المراجعة: ${pCount}`;
  if (aPill) aPill.textContent = `النشاطات المسجلة: ${(store.auditLog || []).length}`;

  const top = Object.entries(contrib).sort((a, b) => b[1] - a[1]);
  const topEl = document.getElementById("teamTopContributorText");
  if (topEl && top.length) topEl.textContent = `الأكثر مساهمة في الفريق: ${top[0][0]} (${top[0][1]} مشاركة)`;

  const bytes = new TextEncoder().encode(JSON.stringify(store)).length;
  const sizeEl = document.getElementById("payloadSizeLabel");
  if (sizeEl) sizeEl.textContent = `حجم البيانات: ${(bytes / 1024).toFixed(1)} KB`;
}

function buildQuizPool(store) {
  const pool = [];
  if (!store || !Array.isArray(store.departments)) return pool;
  store.departments.forEach((d) => {
    ((store.items && store.items[d.key]) || []).forEach((item) => {
      if (item.quizQ && item.quizA) {
        pool.push({ device: item.title, q: item.quizQ, a: item.quizA });
      }
    });
  });
  if (!pool.length) {
    pool.push({
      device: "جهاز تخطيط القلب (ECG)",
      q: "ما وظيفة المضخم الحيوي التفاضلي في أجهزة تسجيل الإشارات الحيوية؟",
      a: "تكبير الإشارة الحيوية الضعيفة ورفض الضجيج المشترك (CMRR)."
    });
  }
  return pool;
}

function openQuickQuizModal() {
  closeBox("drawerBackdrop");
  quizIndex = 0;
  quizScore = 0;
  quizAnswered = false;
  renderQuickQuiz();
  document.getElementById("quickQuizModal")?.classList.add("open");
}

function renderQuickQuiz() {
  const pool = buildQuizPool(typeof loadStore === "function" ? loadStore() : null);
  const body = document.getElementById("quickQuizBody");
  if (!body) return;
  if (quizIndex >= pool.length) {
    body.innerHTML = `<div class="spec-item"><strong>أحسنت! أكملت جولة المراجعة السريعة 🎉</strong><p>نتيجتك: ${quizScore} من ${pool.length}</p></div><div style="display:flex; gap:8px; justify-content:flex-end; margin-top:10px;"><button type="button" class="themed-btn" onclick="openQuickQuizModal()">إعادة المحاولة</button><button type="button" class="themed-btn" onclick="closeBox('quickQuizModal')">إغلاق</button></div>`;
    return;
  }
  const cur = pool[quizIndex];
  body.innerHTML = `
    <div style="font-size:0.78rem; color:var(--accent-dark); font-weight:700; margin-bottom:6px;">السؤال ${quizIndex + 1} من ${pool.length} • الموضوع: ${escapeText(cur.device)}</div>
    <div class="spec-item"><strong>السؤال:</strong><p>${escapeText(cur.q)}</p></div>
    ${quizAnswered ? `<div class="spec-item" style="background:#f0fdf4; border-right-color:var(--success);"><strong>الإجابة النموذجية:</strong><p>${escapeText(cur.a)}</p></div>` : ""}
    <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:flex-end; margin-top:10px;">
      ${
        !quizAnswered
          ? `<button type="button" class="themed-btn" onclick="quizAnswered=true; renderQuickQuiz();">إظهار الإجابة</button>`
          : `<button type="button" class="themed-btn" onclick="quizScore++; quizIndex++; quizAnswered=false; renderQuickQuiz();">عرفتها بشكل صحيح ✓</button><button type="button" class="themed-btn" onclick="quizIndex++; quizAnswered=false; renderQuickQuiz();">السؤال التالي ←</button>`
      }
    </div>
  `;
}

function getStudentNotes() {
  const key = typeof NOTES_KEY !== "undefined" ? NOTES_KEY : "biomed_student_notes_v25";
  return readJsonStorageArray(key);
}

function openStudentNotesModal() {
  closeBox("drawerBackdrop");
  renderStudentNotes();
  document.getElementById("studentNotesModal")?.classList.add("open");
}

function saveStudentNote() {
  const inp = document.getElementById("studentNoteInput");
  const text = (inp?.value || "").trim().slice(0, 1000);
  if (!text) return;
  const key = typeof NOTES_KEY !== "undefined" ? NOTES_KEY : "biomed_student_notes_v25";
  const list = getStudentNotes();
  list.unshift({ id: "note-" + Date.now(), text, time: new Date().toLocaleString("ar-IQ") });
  try {
    localStorage.setItem(key, JSON.stringify(list.slice(0, 40)));
  } catch (_) {}
  if (inp) inp.value = "";
  renderStudentNotes();
  showToast("تم حفظ الملاحظة الدراسية");
}

function deleteStudentNote(id) {
  const key = typeof NOTES_KEY !== "undefined" ? NOTES_KEY : "biomed_student_notes_v25";
  try {
    localStorage.setItem(key, JSON.stringify(getStudentNotes().filter((n) => n.id !== id)));
  } catch (_) {}
  renderStudentNotes();
}

function renderStudentNotes() {
  const list = getStudentNotes();
  const box = document.getElementById("studentNotesList");
  if (!box) return;
  box.innerHTML = list.length
    ? list
        .map(
          (n) =>
            `<div class="spec-item"><p>${escapeText(n.text)}</p><div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;"><span style="font-size:0.74rem; color:var(--text-muted);">${escapeText(n.time)}</span><button type="button" class="danger-btn" onclick="deleteStudentNote('${escapeJsAttr(n.id)}')">حذف</button></div></div>`
        )
        .join("")
    : `<div class="spec-item"><p style="color:var(--text-muted);">لا توجد ملاحظات محفوظة بعد.</p></div>`;
}

function setSyncStatus(text, mode) {
  const pill = document.getElementById("syncStatusBadge");
  if (!pill) return;
  pill.textContent = text;
  pill.className = "sync-status-pill" + (mode ? " " + mode : "");
}

function runGlobalSearch(rawQuery) {
  const box = document.getElementById("globalSearchResults");
  if (!box) return;
  const q = (rawQuery || "").trim().toLowerCase();
  if (!q) {
    box.innerHTML = "";
    return;
  }
  const store = typeof loadStore === "function" ? loadStore() : null;
  if (!store) return;
  const matches = [];
  (store.departments || []).forEach((d) => {
    ((store.items && store.items[d.key]) || []).forEach((item) => {
      const partsText = (item.parts || []).map((p) => `${p.name} ${p.role}`).join(" ");
      const hay = [
        item.title,
        item.enTitle,
        item.acronym,
        item.subBranch,
        item.publishedByUni,
        item.description,
        item.physics,
        partsText,
        item.relatedTerms,
        item.source
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (hay.includes(q)) {
        matches.push({
          type: `جهاز / موضوع (${d.title})`,
          title: `${item.title} ${item.acronym ? `(${item.acronym})` : ""}`,
          action: `jumpToDevice('${escapeJsAttr(d.key)}', '${escapeJsAttr(item.id)}')`
        });
      }
    });
  });
  (store.dictionary || []).forEach((t) => {
    if (`${t.en} ${t.ar} ${t.def} ${t.example}`.toLowerCase().includes(q)) {
      matches.push({
        type: "مصطلح علمي",
        title: `${t.en} — ${t.ar}`,
        action: `openDictionarySection('${escapeJsAttr(t.en)}')`
      });
    }
  });
  (store.projects || []).forEach((p) => {
    if (`${p.title} ${p.author} ${p.uni || ""} ${p.publishedByUni || ""} ${p.problem} ${p.tools}`.toLowerCase().includes(q)) {
      matches.push({
        type: "مشروع طلابي",
        title: p.title,
        action: `openProjectsSection()`
      });
    }
  });
  box.innerHTML = matches.length
    ? matches
        .slice(0, 8)
        .map(
          (m) =>
            `<div class="item-title-card" style="margin:0; padding:10px 12px;" onclick="${m.action}"><div><strong style="font-size:0.88rem; display:block;">${escapeText(m.title)}</strong><span style="font-size:0.75rem; color:var(--accent-dark);">${escapeText(m.type)}</span></div><span class="open-badge">فتح ←</span></div>`
        )
        .join("")
    : `<div class="spec-item"><p style="color:var(--text-muted);">لا توجد نتائج مطابقة لـ "${escapeText(rawQuery)}".</p></div>`;
}

function jumpToDevice(deptKey, itemId) {
  if (typeof openDepartment === "function") openDepartment(deptKey);
  if (typeof openItemDetail === "function") openItemDetail(itemId);
}

function renderRelatedLinksHtml(rawRelated, store) {
  const tokens = (rawRelated || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!tokens.length || !store) return "";
  const allDevices = [];
  (store.departments || []).forEach((d) => {
    ((store.items && store.items[d.key]) || []).forEach((it) => allDevices.push({ deptKey: d.key, item: it }));
  });
  const buttons = tokens.map((tok) => {
    const low = tok.toLowerCase();
    const foundDev = allDevices.find(
      ({ item }) =>
        (item.title || "").toLowerCase().includes(low) ||
        (item.enTitle || "").toLowerCase() === low ||
        (item.acronym || "").toLowerCase() === low
    );
    if (foundDev) {
      return `<button type="button" class="rel-link-btn linked" onclick="jumpToDevice('${escapeJsAttr(foundDev.deptKey)}', '${escapeJsAttr(foundDev.item.id)}')">${escapeText(tok)} ← جهاز</button>`;
    }
    const foundTerm = (store.dictionary || []).find(
      (t) => (t.en || "").toLowerCase() === low || (t.ar || "").toLowerCase() === low
    );
    if (foundTerm) {
      return `<button type="button" class="rel-link-btn linked" onclick="openDictionarySection('${escapeJsAttr(foundTerm.en)}')">${escapeText(tok)} ← قاموس</button>`;
    }
    return `<button type="button" class="rel-link-btn" onclick="openDictionarySection('${escapeJsAttr(tok)}')">${escapeText(tok)} 🔍</button>`;
  });
  return `<div class="spec-item"><strong>المصطلحات والأجهزة المرتبطة</strong><div class="related-links-wrap">${buttons.join("")}</div></div>`;
}

function hideAllSections() {
  [
    "homeSection",
    "branchSection",
    "itemDetailSection",
    "dictionarySection",
    "projectsSection",
    "librarySection",
    "virtualLabsSection",
    "overviewSection",
    "teamHubSection",
    "arabUniversitiesSection",
    "supportRightsSection"
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });
}

function goHome() {
  activeDeptKey = null;
  activeItemId = null;
  editingItemId = null;
  closeBox("drawerBackdrop");
  hideAllSections();
  const home = document.getElementById("homeSection");
  if (home) home.style.display = "flex";
  renderSmartWelcome();
  if (typeof renderDepartmentsGrid === "function") {
    renderDepartmentsGrid();
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openTeamHub() {
  closeBox("drawerBackdrop");
  hideAllSections();
  const hub = document.getElementById("teamHubSection");
  if (hub) hub.style.display = "block";
  renderTeamHub();
}

async function saveMemberRoleFromRow(userId, selectId) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  if (typeof updateMemberRole === "function") {
    await updateMemberRole(userId, sel.value);
  }
}

async function toggleMemberSuspension(userId, currentlySuspended) {
  if (typeof canSuperAdmin !== "function" || !canSuperAdmin() || !sbClient || !userId) return;

  const nextSuspended = !Boolean(currentlySuspended);

  const { error } = await sbClient
    .from("profiles")
    .update({
      is_suspended: nextSuspended,
      is_active: !nextSuspended
    })
    .eq("id", userId);

  if (error) {
    alert("تعذر تحديث حالة الحساب: " + error.message);
    return;
  }

  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(
      `${nextSuspended ? "إيقاف حساب عضو" : "إعادة تفعيل حساب عضو"} (${userId})`
    );
  }

  if (typeof syncCloudNow === "function") {
    await syncCloudNow();
  }

  const latestStore = typeof loadStore === "function" ? loadStore() : null;
  if (latestStore) {
    const target = (latestStore.users || []).find((x) => String(x.id) === String(userId));
    if (target) {
      target.is_suspended = nextSuspended;
      target.isSuspended = nextSuspended;
      target.active = !nextSuspended;
      if (typeof saveLocalStore === "function") saveLocalStore(latestStore);
    }
  }

  renderTeamHub();
  showToast(nextSuspended ? "تم إيقاف الحساب وحفظه" : "تمت إعادة تفعيل الحساب");
}

function renderTeamHub() {
  const store = typeof loadStore === "function" ? loadStore() : null;
  if (!store) return;
  updateStatsAndCounters(store);
  const isSuper = typeof canSuperAdmin === "function" && canSuperAdmin();
  const canSeeMembers = isSuper || (typeof canManageDepts === "function" && canManageDepts());

  if (isSuper && typeof renderAdminRankRequests === "function") {
    renderAdminRankRequests("adminRankRequestsBox");
  }

  const membersBox = document.getElementById("teamMembersBox");
  if (membersBox) {
    if (!canSeeMembers) {
      membersBox.innerHTML = `<div class="spec-item"><p style="color:var(--text-muted);">قائمة أعضاء الفريق وصلاحياتهم تظهر للمدير الرئيسي ومدير المحتوى فقط.</p></div>`;
    } else {
      membersBox.innerHTML = (store.users || []).length
        ? (store.users || [])
            .map((u, idx) => {
              const isSuspended = Boolean(u.is_suspended ?? u.isSuspended ?? (u.active === false));
              const isActive = !isSuspended;
              const selectId = `roleSelect_${idx}`;
              const roleOptions = Object.keys(ROLE_META)
                .map((rk) => `<option value="${rk}" ${u.role === rk ? "selected" : ""}>${escapeText(ROLE_META[rk].label)}</option>`)
                .join("");
              const safeAvatar =
                u.avatar && (String(u.avatar).startsWith("data:image/") || /^https?:\/\//i.test(String(u.avatar)))
                  ? `<img src="${escapeText(u.avatar)}" alt="" style="width:100%; height:100%; border-radius:50%; object-fit:cover;"/>`
                  : escapeText((u.fullName || "ع").charAt(0));
              const roleLabel = typeof getRoleMeta === "function" ? getRoleMeta(u.role).label : u.role;

              return `
                <div class="spec-item">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                    <div style="display:flex; align-items:center; gap:10px;">
                      <div class="avatar-mini">${safeAvatar}</div>
                      <div>
                        <strong>${escapeText(u.fullName)} <span style="font-weight:600; color:var(--text-muted);">(${escapeText(u.username)})</span></strong>
                        <p>الدور: <strong>${escapeText(roleLabel)}</strong> • الحالة: ${isActive ? `<span style="color:var(--success); font-weight:700;">نشط</span>` : `<span style="color:var(--danger); font-weight:700;">موقوف</span>`}${u.stage ? `<br/><span style="font-size:0.78rem; color:var(--text-muted);">${escapeText(u.stage)}</span>` : ""}</p>
                      </div>
                    </div>
                    ${
                      isSuper
                        ? `
                      <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                        <select id="${selectId}" style="padding:5px 8px; border-radius:8px; border:1px solid var(--card-border); font-size:0.8rem;">${roleOptions}</select>
                        <button type="button" class="themed-btn" style="padding:5px 10px; font-size:0.76rem;" onclick="saveMemberRoleFromRow('${escapeJsAttr(u.id)}', '${selectId}')">حفظ</button>
                        ${u.role !== "super_admin" ? `<button type="button" class="${isSuspended ? "themed-btn" : "danger-btn"}" style="padding:5px 9px; font-size:0.76rem;" onclick="toggleMemberSuspension('${escapeJsAttr(u.id)}', ${isSuspended})">${isSuspended ? "تفعيل الحساب" : "إيقاف الحساب"}</button>` : ""}
                      </div>
                    `
                        : ""
                    }
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div class="spec-item"><p>سيظهر أعضاء الفريق هنا بعد تسجيل الدخول ومزامنة السحابة.</p></div>`;
    }
  }

  const counts = {};
  (store.departments || []).forEach((d) => {
    ((store.items && store.items[d.key]) || []).forEach((item) => {
      const c = (item.createdBy || item.contributor || "").trim();
      if (c) counts[c] = (counts[c] || 0) + 1;
    });
  });
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const leaderBox = document.getElementById("teamLeaderboardBox");
  if (leaderBox) {
    leaderBox.innerHTML = sorted.length
      ? sorted.map(([name, cnt], i) => `<div class="spec-item"><strong>${i + 1}. ${escapeText(name)}</strong><p>المساهمات العلمية المنشورة: ${cnt}</p></div>`).join("")
      : `<div class="spec-item"><p>لا توجد مساهمات مسجلة بالاسم بعد.</p></div>`;
  }

  const ideasBox = document.getElementById("teamIdeasListBox");
  if (ideasBox) {
    ideasBox.innerHTML = (store.teamIdeas || []).map((t) => `<div class="spec-item"><strong>${escapeText(t.author || "طالب")}</strong><p>${escapeText(t.text)}</p></div>`).join("");
  }
}

async function addTeamIdeaPost() {
  const authorEl = document.getElementById("newIdeaAuthorInput");
  const textEl = document.getElementById("newIdeaTextInput");
  const fallbackActor = typeof getActorDisplayName === "function" ? getActorDisplayName() : "طالب";
  const author = (authorEl?.value || "").trim().slice(0, 120) || fallbackActor;
  const text = (textEl?.value || "").trim().slice(0, 1000);
  if (!text) return;
  const store = typeof loadStore === "function" ? loadStore() : null;
  if (!store) return;
  store.teamIdeas = Array.isArray(store.teamIdeas) ? store.teamIdeas : [];
  store.teamIdeas.unshift({ id: "ti-" + Date.now(), author, text });
  if (typeof saveLocalStore === "function") saveLocalStore(store);
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`مشاركة في مساحة الفريق بواسطة: ${author}`);
  }
  if (textEl) textEl.value = "";
  renderTeamHub();
  showToast("تم نشر المشاركة");
}

function openTeamPrompt() {
  closeBox("drawerBackdrop");
  const store = typeof loadStore === "function" ? loadStore() : null;
  const sel = document.getElementById("teamDeptSelect");
  if (sel && store) {
    sel.innerHTML = (store.departments || []).map((d) => `<option value="${escapeText(d.key)}">${escapeText(d.title)}</option>`).join("");
  }
  document.getElementById("teamSubmitModal")?.classList.add("open");
}

async function savePendingTeamRequest() {
  const title = (document.getElementById("teamTitleInput")?.value || "").trim().slice(0, 180);
  if (!title) {
    alert("اسم الجهاز أو المقترح مطلوب.");
    return;
  }
  const contributor = typeof getActorDisplayName === "function" ? getActorDisplayName() : "مساهم";
  const defaultUni = typeof getCurrentUserUniversityName === "function" ? getCurrentUserUniversityName() : "";
  if (typeof addQueueRequestToCloud === "function") {
    await addQueueRequestToCloud({
      id: "req-" + Date.now(),
      reqType: "device",
      deptKey: document.getElementById("teamDeptSelect")?.value || "devices",
      contributor,
      publishedByUni: defaultUni,
      title,
      enTitle: (document.getElementById("teamEnInput")?.value || "").trim().slice(0, 180),
      description: (document.getElementById("teamDescInput")?.value || "").trim().slice(0, 3000),
      parts: typeof parsePartsLines === "function" ? parsePartsLines(document.getElementById("teamPartsInput")?.value || "") : []
    });
  }
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إرسال مقترح/مسودة للمراجعة: ${title}`);
  }
  ["teamTitleInput", "teamEnInput", "teamDescInput", "teamPartsInput"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  closeBox("teamSubmitModal");
  showToast("تم إرسال المقترح إلى قائمة «بانتظار المراجعة»");
}

function openPendingModal() {
  if (typeof canReview !== "function" || !canReview()) return;
  closeBox("drawerBackdrop");
  const store = typeof loadStore === "function" ? loadStore() : null;
  const box = document.getElementById("pendingRequestsList");
  if (!box || !store) return;
  box.innerHTML = (store.pendingRequests || []).length
    ? (store.pendingRequests || [])
        .map((r) => {
          const typeLabel =
            r.reqType === "project"
              ? "مشروع طلابي"
              : r.reqType === "edit_item"
                ? "تعديل محتوى قائم"
                : r.reqType === "scientific_error_report"
                  ? "بلاغ خطأ علمي"
                  : "مقترح / مسودة جهاز";
          return `<div class="spec-item" style="margin-bottom:8px;"><strong>${escapeText(r.title)} (${typeLabel})</strong><p>${escapeText(r.description || r.problem || "")}</p>${r.contributor || r.author ? `<div style="font-size:0.78rem; color:var(--accent-dark); margin-top:4px;">المساهم: ${escapeText(r.contributor || r.author)}${r.publishedByUni || r.uni ? ` • ${escapeText(r.publishedByUni || r.uni)}` : ""}</div>` : ""}<div style="margin-top:8px; display:flex; gap:8px;"><button type="button" class="themed-btn" style="padding:5px 10px;" onclick="approveRequest('${escapeJsAttr(r.id)}')">اعتماد ونشر</button><button type="button" class="danger-btn" onclick="rejectRequest('${escapeJsAttr(r.id)}')">إعادة / رفض</button></div></div>`;
        })
        .join("")
    : `<div class="spec-item"><p>لا توجد مقترحات أو تعديلات أو مشاريع بانتظار المراجعة حالياً.</p></div>`;
  document.getElementById("pendingModal")?.classList.add("open");
}

async function approveRequest(id) {
  if (typeof canReview !== "function" || !canReview()) return;
  const store = typeof loadStore === "function" ? loadStore() : null;
  if (!store) return;
  const req = (store.pendingRequests || []).find((r) => r.id === id);
  if (!req) return;
  const reviewerName = typeof getActorDisplayName === "function" ? getActorDisplayName() : "مراجع";
  const nowIso = new Date().toISOString();
  const nowStr = new Date().toLocaleString("ar-IQ");
  const fallbackDept = store.departments?.[0]?.key || "devices";

  if (req.reqType === "project") {
    store.projects = Array.isArray(store.projects) ? store.projects : [];
    const uniName = req.publishedByUni || req.uni || "";
    store.projects.unshift({
      id: "pr-" + Date.now(),
      title: req.title,
      author: req.author,
      uni: uniName,
      publishedByUni: uniName,
      status: req.status,
      problem: req.problem,
      tools: req.tools,
      createdBy: req.contributor || req.author,
      updatedBy: reviewerName
    });
    if (typeof saveLocalStore === "function") saveLocalStore(store);
  } else if (req.reqType === "edit_item" && req.draftPayload) {
    const dk = store.items?.[req.deptKey] ? req.deptKey : fallbackDept;
    if (typeof upsertItemToCloud === "function") {
      await upsertItemToCloud(
        dk,
        {
          ...req.draftPayload,
          approvedBy: reviewerName,
          reviewerName,
          reviewedAt: nowIso,
          updatedAt: nowStr
        },
        "approved"
      );
    }
  } else if (req.reqType === "scientific_error_report") {
    const dk = store.items?.[req.deptKey] ? req.deptKey : fallbackDept;
    const targetItem = (store.items?.[dk] || []).find((x) => x.id === req.targetItemId);
    if (targetItem && typeof upsertItemToCloud === "function") {
      await upsertItemToCloud(
        dk,
        {
          ...targetItem,
          reviewerName,
          reviewedAt: nowIso,
          approvedBy: reviewerName,
          updatedBy: reviewerName,
          updatedAt: nowStr
        },
        "approved"
      );
    }
  } else {
    const dk = store.items?.[req.deptKey] ? req.deptKey : fallbackDept;
    if (typeof upsertItemToCloud === "function") {
      await upsertItemToCloud(
        dk,
        {
          id: "dev-" + Date.now(),
          title: req.title,
          enTitle: req.enTitle || "",
          publishedByUni: req.publishedByUni || "",
          createdBy: req.contributor || "مساهم",
          createdAt: nowStr,
          updatedBy: reviewerName,
          updatedAt: nowStr,
          approvedBy: reviewerName,
          reviewerName,
          reviewedAt: nowIso,
          description: req.description || "",
          parts: req.parts || []
        },
        "approved"
      );
    }
  }

  if (typeof removeQueueRequestFromCloud === "function") {
    await removeQueueRequestFromCloud(id);
  }
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`مراجعة واعتماد ونشر: ${req.title}`);
  }
  openPendingModal();
  showToast("تم اعتماد الطلب ونشره");
}

async function rejectRequest(id) {
  if (typeof canReview !== "function" || !canReview()) return;
  const store = typeof loadStore === "function" ? loadStore() : null;
  const req = (store?.pendingRequests || []).find((r) => r.id === id);
  if (typeof removeQueueRequestFromCloud === "function") {
    await removeQueueRequestFromCloud(id);
  }
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إعادة/رفض بعد المراجعة: ${req?.title || id}`);
  }
  openPendingModal();
  showToast("تم إرجاع/رفض الطلب");
}

// ----------------------------------------------------------------------------
// سجل النشاطات (جلب مباشر من Supabase activity_logs + دمج المحلي)
// ----------------------------------------------------------------------------
let latestCloudAuditLogs = [];

async function fetchCloudActivityLogs() {
  if (!sbClient) return [];
  try {
    const { data, error } = await sbClient
      .from("activity_logs")
      .select("id, actor_name, actor_email, actor_role, action, target, details, created_at")
      .order("created_at", { ascending: false })
      .limit(80);

    if (error || !Array.isArray(data)) return [];
    return data.map((row) => ({
      id: row.id,
      actor: row.actor_name || row.actor_email || "عضو",
      roleLabel: row.actor_role || "",
      action: [row.action, row.target, row.details].filter(Boolean).join(" — "),
      time: row.created_at ? new Date(row.created_at).toLocaleString("ar-IQ") : ""
    }));
  } catch (_) {
    return [];
  }
}

async function openActivityLogModal() {
  closeBox("drawerBackdrop");
  const store = typeof loadStore === "function" ? loadStore() : null;
  const cloudLogs = await fetchCloudActivityLogs();
  latestCloudAuditLogs = cloudLogs;

  const combined = cloudLogs.length ? cloudLogs : (store?.auditLog || []);
  const sel = document.getElementById("activityMemberFilter");
  if (sel) {
    const prevVal = sel.value || "ALL";
    const actors = [...new Set(combined.map((a) => a.actor).filter(Boolean))];
    sel.innerHTML =
      `<option value="ALL">كل الأعضاء</option>` +
      actors.map((a) => `<option value="${escapeText(a)}">${escapeText(a)}</option>`).join("");
    if (actors.includes(prevVal)) sel.value = prevVal;
  }
  renderActivityLog();
  document.getElementById("activityLogModal")?.classList.add("open");
}

function renderActivityLog() {
  const store = typeof loadStore === "function" ? loadStore() : null;
  const chosen = document.getElementById("activityMemberFilter")?.value || "ALL";
  const box = document.getElementById("auditLogList");
  if (!box) return;

  const sourceList = latestCloudAuditLogs.length ? latestCloudAuditLogs : (store?.auditLog || []);
  const list = sourceList.filter((a) => chosen === "ALL" || a.actor === chosen);

  box.innerHTML = list.length
    ? list
        .map(
          (a) =>
            `<div class="spec-item"><strong>${escapeText(a.action)}</strong><p style="font-size:0.78rem; color:var(--text-muted);">العضو: ${escapeText(a.actor || "")} ${a.roleLabel || a.role_label ? `(${escapeText(a.roleLabel || a.role_label)})` : ""} • الوقت: ${escapeText(a.time || a.created_at || "")}</p></div>`
        )
        .join("")
    : `<div class="spec-item"><p>لا توجد نشاطات مسجلة لهذا الاختيار.</p></div>`;
}

function openManageDeptsModal() {
  if (typeof canManageDepts !== "function" || !canManageDepts()) return;
  const store = typeof loadStore === "function" ? loadStore() : null;
  const box = document.getElementById("manageDeptsList");
  if (!box || !store) return;
  box.innerHTML = (store.departments || [])
    .map(
      (d) =>
        `<div class="spec-item"><strong>${escapeText(d.title)}</strong><p style="font-size:0.8rem; color:var(--text-muted); margin-bottom:6px;">${escapeText(d.note || "")}</p><div style="display:flex; gap:6px; flex-wrap:wrap;"><button type="button" class="themed-btn" style="padding:4px 9px; font-size:0.76rem;" onclick="renameDeptPrompt('${escapeJsAttr(d.key)}')">تعديل الاسم/الوصف</button><button type="button" class="danger-btn" onclick="deleteDept('${escapeJsAttr(d.key)}')">حذف القسم</button></div></div>`
    )
    .join("");
  document.getElementById("manageDeptsModal")?.classList.add("open");
}

async function renameDeptPrompt(key) {
  if (typeof canManageDepts !== "function" || !canManageDepts()) return;
  const store = typeof loadStore === "function" ? loadStore() : null;
  if (!store) return;
  const dept = (store.departments || []).find((d) => d.key === key);
  if (!dept) return;
  const newTitle = prompt("الاسم الجديد للقسم:", dept.title);
  if (!newTitle || !newTitle.trim()) return;
  const newNote = prompt("الوصف المختصر للفروع:", dept.note || "") ?? dept.note;
  dept.title = newTitle.trim().slice(0, 120);
  dept.note = String(newNote || "").trim().slice(0, 200);
  if (typeof saveLocalStore === "function") saveLocalStore(store);
  await syncAfterDeptChange(`تعديل بيانات القسم: ${dept.title}`);
  openManageDeptsModal();
  showToast("تم تحديث بيانات القسم");
}

async function deleteDept(key) {
  if (typeof canManageDepts !== "function" || !canManageDepts() || !confirm("هل أنت متأكد من حذف هذا القسم وجميع عناصره؟")) return;
  const store = typeof loadStore === "function" ? loadStore() : null;
  if (!store) return;
  const dept = (store.departments || []).find((d) => d.key === key);
  store.departments = (store.departments || []).filter((d) => d.key !== key);
  if (store.items) delete store.items[key];
  if (typeof saveLocalStore === "function") saveLocalStore(store);
  await syncAfterDeptChange(`حذف القسم: ${dept?.title || key}`);
  if (activeDeptKey === key) {
    goHome();
  } else {
    openManageDeptsModal();
  }
  showToast("تم حذف القسم");
}

function openAddDeptModal() {
  if (typeof canManageDepts !== "function" || !canManageDepts()) return;
  document.getElementById("addDeptModal")?.classList.add("open");
}

async function saveNewDepartment() {
  if (typeof canManageDepts !== "function" || !canManageDepts()) return;
  const title = (document.getElementById("newDeptTitle")?.value || "").trim().slice(0, 120);
  const note = (document.getElementById("newDeptNote")?.value || "").trim().slice(0, 200);
  if (!title) return;
  const store = typeof loadStore === "function" ? loadStore() : null;
  if (!store) return;
  const key = "dept_" + Date.now();
  store.departments = Array.isArray(store.departments) ? store.departments : [];
  store.items = store.items || {};
  store.departments.push({
    key,
    title,
    note: note || "تخصص علمي",
    overview: (document.getElementById("newDeptOverview")?.value || "").trim().slice(0, 500) || title,
    icon: "device"
  });
  store.items[key] = [];
  if (typeof saveLocalStore === "function") saveLocalStore(store);
  await syncAfterDeptChange(`إضافة قسم جديد: ${title}`);
  ["newDeptTitle", "newDeptNote", "newDeptOverview"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  closeBox("addDeptModal");
  showToast("تمت إضافة القسم الجديد");
}

function openQuickAddModal() {
  if (typeof canEditContent !== "function" || !canEditContent()) return;
  const store = typeof loadStore === "function" ? loadStore() : null;
  const sel = document.getElementById("quickDeptSelect");
  if (sel && store) {
    sel.innerHTML = (store.departments || []).map((d) => `<option value="${escapeText(d.key)}">${escapeText(d.title)}</option>`).join("");
  }
  document.getElementById("quickAddModal")?.classList.add("open");
}

function goSelectedDeptForAdd() {
  const k = document.getElementById("quickDeptSelect")?.value;
  closeBox("quickAddModal");
  if (k && typeof openDepartment === "function") openDepartment(k);
}

function handleFilePick(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    alert("يرجى اختيار ملف صورة صالح.");
    return;
  }
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 800 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      currentPhotoBase64 = c.toDataURL("image/jpeg", 0.72);
      const prevImg = document.getElementById("fPreviewImg");
      const prevBox = document.getElementById("fPreviewBox");
      if (prevImg) prevImg.src = currentPhotoBase64;
      if (prevBox) prevBox.style.display = "block";
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function handleAttachmentPick(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > 1.5 * 1024 * 1024) {
    alert("حجم الملف كبير؛ يُفضل أن يكون أقل من 1.5 MB.");
    e.target.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = (ev) => {
    currentAttachmentName = file.name;
    currentAttachmentData = String(ev.target.result || "");
    const info = document.getElementById("fAttachmentInfo");
    if (info) info.textContent = `تم اختيار الملف: ${file.name}`;
  };
  reader.readAsDataURL(file);
}

function openDrawer() {
  document.getElementById("drawerBackdrop")?.classList.add("open");
}

function closeBox(id) {
  document.getElementById(id)?.classList.remove("open");
}

function getGhConfig() {
  const key = typeof GH_KEY !== "undefined" ? GH_KEY : "biomed_gh_cfg_v25";
  try {
    return {
      owner: "khshanhmwd700-eng",
      repo: "Biomedapp",
      branch: "main",
      token: "",
      ...JSON.parse(localStorage.getItem(key) || "{}")
    };
  } catch (_) {
    return { owner: "khshanhmwd700-eng", repo: "Biomedapp", branch: "main", token: "" };
  }
}

function openGhModal() {
  if (typeof canSuperAdmin !== "function" || !canSuperAdmin()) return;
  closeBox("drawerBackdrop");
  const cfg = getGhConfig();
  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.value = v;
  };
  setVal("ghOwner", cfg.owner);
  setVal("ghRepo", cfg.repo);
  setVal("ghBranch", cfg.branch);
  setVal("ghToken", cfg.token);
  document.getElementById("ghModal")?.classList.add("open");
}

function saveGhConfig() {
  if (typeof canSuperAdmin !== "function" || !canSuperAdmin()) return;
  const key = typeof GH_KEY !== "undefined" ? GH_KEY : "biomed_gh_cfg_v25";
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        owner: (document.getElementById("ghOwner")?.value || "").trim(),
        repo: (document.getElementById("ghRepo")?.value || "").trim(),
        branch: (document.getElementById("ghBranch")?.value || "").trim() || "main",
        token: (document.getElementById("ghToken")?.value || "").trim()
      })
    );
  } catch (_) {}
  closeBox("ghModal");
  showToast("تم حفظ الإعدادات");
}

function exportBackupJson() {
  const store = typeof loadStore === "function" ? loadStore() : {};
  const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "biomed-encyclopedia-backup.json";
  a.click();
  showToast("تم تصدير النسخة الاحتياطية");
}

async function importBackupJson(e) {
  if (typeof canSuperAdmin !== "function" || !canSuperAdmin()) return;
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (ev) => {
    try {
      const parsed = JSON.parse(String(ev.target.result || "{}"));
      if (!parsed || typeof parsed !== "object") throw new Error("invalid");
      if (typeof saveLocalStore === "function") saveLocalStore(parsed);
      updateStatsAndCounters(parsed);
      if (typeof renderDepartmentsGrid === "function") renderDepartmentsGrid(parsed);
      if (typeof recordCloudActivity === "function") {
        await recordCloudActivity("استيراد نسخة احتياطية JSON");
      }
      showToast("تم استيراد النسخة الاحتياطية");
    } catch (_) {
      alert("الملف غير صالح.");
    }
  };
  reader.readAsText(file);
}

function escapeText(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ----------------------------------------------------------------------------
// الإشعار الأحمر العام (يظهر 2-3 مرات + زر تخطي) + إرسال تبليغ للأعضاء
// ----------------------------------------------------------------------------
function readBannerTracker(announcementId) {
  try {
    const raw = localStorage.getItem(`biomed_red_banner_v1_${announcementId}`);
    return raw ? JSON.parse(raw) : { count: 0, skipped: false };
  } catch (_) {
    return { count: 0, skipped: false };
  }
}

function writeBannerTracker(announcementId, state) {
  try {
    localStorage.setItem(`biomed_red_banner_v1_${announcementId}`, JSON.stringify(state));
  } catch (_) {}
}

function renderRedAnnouncementBanner(announcement) {
  const old = document.getElementById("biomedRedBanner");
  if (old) old.remove();

  const id = announcement?.id || "encyclopedia-under-construction-v1";
  const maxViews = Math.min(3, Math.max(2, Number(announcement?.max_views) || RED_BANNER_MAX_VIEWS));
  const state = readBannerTracker(id);

  if (state.skipped || state.count >= maxViews) {
    return;
  }

  state.count += 1;
  writeBannerTracker(id, state);

  const title = announcement?.title || "الموسوعة قيد الإنشاء — انضم إلى فريق العمل الآن";
  const message =
    announcement?.message ||
    "ملاحظة: الموسوعة قيد الإنشاء حالياً. ندعوك للانضمام والمشاركة في الفريق حتى نستمر جميعاً في بناء وتطوير المحتوى.";

  const banner = document.createElement("div");
  banner.id = "biomedRedBanner";
  banner.setAttribute("dir", "rtl");
  banner.style.cssText =
    "position:sticky;top:0;z-index:1200;background:linear-gradient(90deg,#991b1b 0%,#dc2626 100%);color:#ffffff;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 4px 14px rgba(153,27,27,0.35);border-bottom:2px solid #fca5a5;";

  banner.innerHTML = `
    <div style="flex:1;line-height:1.55;">
      <div style="font-weight:800;font-size:0.95rem;">⚠️ ${escapeText(title)}</div>
      <div style="font-size:0.84rem;opacity:0.97;margin-top:2px;">${escapeText(message)}</div>
    </div>
    <button id="biomedSkipBannerBtn" type="button" style="background:#ffffff;color:#991b1b;border:none;border-radius:8px;padding:7px 14px;font-weight:800;cursor:pointer;font-size:0.82rem;flex-shrink:0;">تخطي</button>
  `;

  document.body.prepend(banner);

  document.getElementById("biomedSkipBannerBtn")?.addEventListener("click", () => {
    const cur = readBannerTracker(id);
    cur.skipped = true;
    writeBannerTracker(id, cur);
    banner.remove();
  });
}

async function initRedAnnouncementBanner() {
  let activeAnnouncement = {
    id: "encyclopedia-under-construction-v1",
    title: "الموسوعة قيد الإنشاء — انضم إلى فريق العمل الآن",
    message:
      "ملاحظة: الموسوعة قيد الإنشاء والتطوير. انضم واشترك معنا في الفريق حتى نستمر جميعاً في بناء وتطوير المحتوى.",
    max_views: RED_BANNER_MAX_VIEWS
  };

  if (sbClient) {
    try {
      const { data, error } = await sbClient
        .from("announcements")
        .select("id, title, message, max_views, created_at")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!error && data) {
        activeAnnouncement = data;
      }
    } catch (_) {}
  }

  renderRedAnnouncementBanner(activeAnnouncement);
}

// إرسال إشعار/تبليغ عام لكل الأعضاء + طلب تنبيه الجهاز عند التفاعل
async function sendBroadcastNotificationToMembers(title, message, maxViews = 3) {
  const cleanTitle = String(title || "").trim();
  const cleanMsg = String(message || "").trim();
  if (!cleanTitle || !cleanMsg) {
    alert("يرجى كتابة عنوان ونص الإشعار.");
    return;
  }

  if (sbClient) {
    const { data, error } = await sbClient
      .from("announcements")
      .insert({
        title: cleanTitle,
        message: cleanMsg,
        severity: "danger",
        max_views: Math.min(3, Math.max(2, Number(maxViews) || 3)),
        is_active: true
      })
      .select()
      .maybeSingle();

    if (error) {
      alert("تعذر إرسال التبليغ العام: " + error.message);
      return;
    }

    if (data) {
      writeBannerTracker(data.id, { count: 0, skipped: false });
      renderRedAnnouncementBanner(data);
    }
  }

  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إرسال تبليغ عام للأعضاء: ${cleanTitle}`);
  }

  if ("Notification" in window) {
    if (Notification.permission === "granted") {
      new Notification(cleanTitle, { body: cleanMsg });
    } else if (Notification.permission === "default") {
      Notification.requestPermission().then((perm) => {
        if (perm === "granted") {
          new Notification(cleanTitle, { body: cleanMsg });
        }
      });
    }
  }

  showToast("تم إرسال التبليغ لجميع الأعضاء");
}

window.sendBroadcastNotificationToMembers = sendBroadcastNotificationToMembers;

function bootAppInterface() {
  const initStore = typeof loadStore === "function" ? loadStore() : null;
  if (initStore) {
    updateStatsAndCounters(initStore);
    if (typeof renderDepartmentsGrid === "function") {
      renderDepartmentsGrid(initStore);
    }
  }
  renderSmartWelcome();
  if (typeof applyRolePermissions === "function") {
    applyRolePermissions();
  }
  initRedAnnouncementBanner();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootAppInterface);
} else {
  bootAppInterface();
}

if (typeof initAuthSession === "function") {
  initAuthSession().then(async () => {
    if (typeof syncCloudNow === "function") {
      await syncCloudNow();
    }
    bootAppInterface();
  });
} else if (typeof syncCloudNow === "function") {
  syncCloudNow().then(() => bootAppInterface());
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
