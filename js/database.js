/* ============================================================================
   موسوعة الطب الحياتي — قاعدة البيانات، الجودة، والمزامنة السحابية
   File: js/database.js
   ============================================================================ */

function deepCloneSafe(obj) {
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(obj);
    } catch (_) {}
  }
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch (_) {
    return obj;
  }
}

function normalizeQualityItem(rawItem = {}, actorName = "عضو الفريق") {
  const nowIso = new Date().toISOString();
  const statusMap = {
    draft: "draft",
    pending_review: "pending_review",
    approved: "approved",
    needs_update: "needs_update"
  };

  const isApprovedRecord =
    rawItem.status === "approved" ||
    rawItem.workflowStatus === "approved" ||
    Boolean(rawItem.approvedBy && rawItem.approvedBy !== "بانتظار التدقيق");

  const normalizedStatus =
    statusMap[rawItem.workflowStatus] ||
    (isApprovedRecord ? "approved" : "pending_review");

  const refs = Array.isArray(rawItem.references)
    ? rawItem.references.filter(Boolean)
    : typeof rawItem.references === "string" && rawItem.references.trim()
      ? rawItem.references.split("\n").map((s) => s.trim()).filter(Boolean)
      : rawItem.source
        ? [String(rawItem.source).trim()].filter(Boolean)
        : [];

  const reviewer = rawItem.reviewerName || rawItem.approvedBy || "";
  const reviewedAtValue =
    rawItem.reviewedAt ||
    (isApprovedRecord && reviewer ? (rawItem.updatedAt || nowIso) : "");

  const history = Array.isArray(rawItem.revisionHistory) && rawItem.revisionHistory.length
    ? rawItem.revisionHistory
    : [
        {
          version: "v1.0",
          date: rawItem.createdAt || nowIso,
          by: rawItem.createdBy || actorName,
          note: "إنشاء المادة العلمية"
        }
      ];

  const uniId =
    rawItem.universityId ||
    rawItem.university_id ||
    (typeof currentProfile !== "undefined" ? currentProfile?.university_id : null) ||
    null;

  const uniName =
    rawItem.universityName ||
    rawItem.university_name ||
    (typeof currentProfile !== "undefined" ? (currentProfile?.university_name || currentProfile?.university) : "") ||
    "";

  const publishedByUni =
    rawItem.publishedByUni ||
    rawItem.published_by_uni ||
    uniName ||
    "";

  return {
    ...rawItem,
    universityId: uniId,
    universityName: uniName,
    publishedByUni,
    workflowStatus: normalizedStatus,
    references: refs,
    reviewerName: reviewer,
    reviewedAt: reviewedAtValue,
    revisionHistory: history
  };
}

function formatQualityDateLabel(val) {
  if (!val) return "";
  const str = String(val).trim();
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("ar-IQ");
  }
  return str;
}

function normalizeStore(raw) {
  const fallbackDepts =
    typeof DEFAULT_DEPARTMENTS !== "undefined" && Array.isArray(DEFAULT_DEPARTMENTS) && DEFAULT_DEPARTMENTS.length
      ? DEFAULT_DEPARTMENTS
      : [];

  const fallbackSeed =
    typeof SEED_DATA !== "undefined" && SEED_DATA
      ? SEED_DATA
      : {
          items: {},
          dictionary: [],
          projects: [],
          library: [],
          virtualLabs: [],
          teamIdeas: []
        };

  const depts =
    Array.isArray(raw?.departments) && raw.departments.length
      ? raw.departments
      : deepCloneSafe(fallbackDepts);

  const items = {};
  depts.forEach((d) => {
    const rawList = Array.isArray(raw?.items?.[d.key]) ? raw.items[d.key] : null;
    const seedList = (fallbackSeed.items && fallbackSeed.items[d.key]) || [];
    const chosen = rawList && rawList.length ? rawList : rawList ? rawList : deepCloneSafe(seedList);
    items[d.key] = chosen.map((x) => normalizeQualityItem(x));
  });

  const users = Array.isArray(raw?.users)
    ? raw.users.map((u) => {
        const suspended = Boolean(u.is_suspended ?? u.isSuspended ?? (u.active === false));
        return {
          ...u,
          is_suspended: suspended,
          isSuspended: suspended,
          active: !suspended
        };
      })
    : [];

  return {
    departments: depts,
    items,
    dictionary:
      Array.isArray(raw?.dictionary) && raw.dictionary.length
        ? raw.dictionary
        : deepCloneSafe(fallbackSeed.dictionary || []),
    projects:
      Array.isArray(raw?.projects) && raw.projects.length
        ? raw.projects
        : deepCloneSafe(fallbackSeed.projects || []),
    library:
      Array.isArray(raw?.library) && raw.library.length
        ? raw.library
        : deepCloneSafe(fallbackSeed.library || []),
    virtualLabs:
      Array.isArray(raw?.virtualLabs) && raw.virtualLabs.length
        ? raw.virtualLabs
        : deepCloneSafe(fallbackSeed.virtualLabs || []),
    users,
    auditLog: Array.isArray(raw?.auditLog) ? raw.auditLog : [],
    pendingRequests: Array.isArray(raw?.pendingRequests) ? raw.pendingRequests : [],
    teamIdeas:
      Array.isArray(raw?.teamIdeas) && raw.teamIdeas.length
        ? raw.teamIdeas
        : deepCloneSafe(fallbackSeed.teamIdeas || [])
  };
}

function loadStore() {
  const key = typeof STORAGE_KEY !== "undefined" ? STORAGE_KEY : "biomed_encyclopedia_v25";
  const fallbackSeed = typeof SEED_DATA !== "undefined" && SEED_DATA ? SEED_DATA : { items: {} };
  try {
    const str = localStorage.getItem(key);
    if (!str) return normalizeStore(fallbackSeed);
    const normalized = normalizeStore(JSON.parse(str));
    if (!normalized.departments || !normalized.departments.length) {
      return normalizeStore(fallbackSeed);
    }
    return normalized;
  } catch {
    return normalizeStore(fallbackSeed);
  }
}

function saveLocalStore(data) {
  const key = typeof STORAGE_KEY !== "undefined" ? STORAGE_KEY : "biomed_encyclopedia_v25";
  const normalized = normalizeStore(data);
  try {
    localStorage.setItem(key, JSON.stringify(normalized));
  } catch {}
  try {
    if (typeof updateStatsAndCounters === "function") updateStatsAndCounters(normalized);
  } catch (e) {
    console.warn("updateStatsAndCounters warning:", e?.message || e);
  }
  try {
    if (typeof renderDepartmentsGrid === "function") renderDepartmentsGrid(normalized);
  } catch (e) {
    console.warn("renderDepartmentsGrid warning:", e?.message || e);
  }
}

function getActiveRoleKey() {
  if (
    typeof currentSessionUser === "undefined" ||
    !currentSessionUser ||
    typeof currentProfile === "undefined" ||
    !currentProfile ||
    currentProfile.is_active === false ||
    currentProfile.is_suspended === true
  ) {
    return "student";
  }
  return currentProfile.role || "contributor";
}

function getRoleMeta(roleKey) {
  const metaMap = typeof ROLE_META !== "undefined" ? ROLE_META : {};
  return (
    metaMap[roleKey] ||
    metaMap.student || {
      label: "الطالب",
      canEditContent: false,
      canManageDepts: false,
      canReview: false,
      canSuperAdmin: false
    }
  );
}

function getActorDisplayName() {
  if (typeof currentSessionUser === "undefined" || !currentSessionUser) return "الطالب";
  return (typeof currentProfile !== "undefined" && currentProfile?.full_name) || currentSessionUser.email || "عضو الفريق";
}

function canEditContent() {
  return Boolean(getRoleMeta(getActiveRoleKey()).canEditContent);
}
function canManageDepts() {
  return Boolean(getRoleMeta(getActiveRoleKey()).canManageDepts);
}
function canReview() {
  return Boolean(getRoleMeta(getActiveRoleKey()).canReview);
}
function canSuperAdmin() {
  return Boolean(getRoleMeta(getActiveRoleKey()).canSuperAdmin);
}

async function refreshUniversityContributionsCount(universityId) {
  if (typeof sbClient === "undefined" || !sbClient || !universityId) return;
  try {
    const { data: rows, error } = await sbClient
      .from("encyclopedia_items")
      .select("id, payload")
      .eq("status", "approved");

    if (!error && Array.isArray(rows)) {
      const count = rows.filter((r) => {
        const pid = r.payload?.universityId || r.payload?.university_id || null;
        return pid && String(pid) === String(universityId);
      }).length;

      await sbClient
        .from("arab_universities")
        .update({ contributions_count: count, updated_at: new Date().toISOString() })
        .eq("id", universityId);
    }
  } catch (_) {}
}

async function upsertItemToCloud(deptKey, itemObj, statusVal) {
  const actor = getActorDisplayName();
  const cleanItem = normalizeQualityItem(itemObj, actor);
  const store = loadStore();
  store.items[deptKey] = store.items[deptKey] || [];
  const idx = store.items[deptKey].findIndex((x) => x.id === cleanItem.id);
  if (idx >= 0) store.items[deptKey][idx] = cleanItem;
  else store.items[deptKey].unshift(cleanItem);
  saveLocalStore(store);

  if (
    typeof sbClient !== "undefined" &&
    sbClient &&
    typeof currentSessionUser !== "undefined" &&
    currentSessionUser &&
    canEditContent()
  ) {
    if (typeof setSyncStatus === "function") setSyncStatus("جاري الحفظ في السحابة...", "normal");
    const effectiveStatus = statusVal || "approved";
    const { error } = await sbClient.from("encyclopedia_items").upsert({
      id: cleanItem.id,
      dept_key: deptKey,
      title: cleanItem.title,
      en_title: cleanItem.enTitle || "",
      acronym: cleanItem.acronym || "",
      sub_branch: cleanItem.subBranch || "",
      clinical_role: cleanItem.clinicalRole || "",
      essential: Boolean(cleanItem.essential),
      status: effectiveStatus,
      created_by: cleanItem.createdBy || actor,
      updated_by: cleanItem.updatedBy || actor,
      approved_by: cleanItem.approvedBy || cleanItem.reviewerName || "",
      payload: cleanItem,
      updated_at: new Date().toISOString()
    });
    if (error) {
      if (typeof hasUnsyncedChanges !== "undefined") hasUnsyncedChanges = true;
      if (typeof setSyncStatus === "function") setSyncStatus("حُفظ محلياً — تعذر المزامنة السحابية", "warn");
    } else {
      if (typeof hasUnsyncedChanges !== "undefined") hasUnsyncedChanges = false;
      if (typeof setSyncStatus === "function") setSyncStatus("متصل ومزامن مع قاعدة البيانات السحابية", "ok");
      const targetUniId =
        cleanItem.universityId ||
        (typeof currentProfile !== "undefined" ? currentProfile?.university_id : null) ||
        null;
      if (effectiveStatus === "approved" && targetUniId) {
        await refreshUniversityContributionsCount(targetUniId);
        if (typeof window.loadArabUniversitiesHub === "function") {
          window.loadArabUniversitiesHub(true);
        }
      }
    }
  } else {
    if (typeof hasUnsyncedChanges !== "undefined") hasUnsyncedChanges = true;
    if (typeof setSyncStatus === "function") setSyncStatus("حُفظ محلياً", "warn");
  }
}

async function deleteItemFromCloud(deptKey, itemId) {
  const store = loadStore();
  const removedItem = (store.items[deptKey] || []).find((x) => x.id === itemId);
  store.items[deptKey] = (store.items[deptKey] || []).filter((x) => x.id !== itemId);
  saveLocalStore(store);
  if (
    typeof sbClient !== "undefined" &&
    sbClient &&
    typeof currentSessionUser !== "undefined" &&
    currentSessionUser &&
    (canManageDepts() || canEditContent())
  ) {
    const { error } = await sbClient.from("encyclopedia_items").delete().eq("id", itemId);
    if (error) {
      if (typeof hasUnsyncedChanges !== "undefined") hasUnsyncedChanges = true;
      if (typeof setSyncStatus === "function") setSyncStatus("حُذف محلياً — تعذر الحذف من السحابة", "warn");
    } else {
      if (typeof hasUnsyncedChanges !== "undefined") hasUnsyncedChanges = false;
      if (typeof setSyncStatus === "function") setSyncStatus("متصل ومزامن مع قاعدة البيانات السحابية", "ok");
      const targetUniId = removedItem?.universityId || removedItem?.university_id || null;
      if (targetUniId) {
        await refreshUniversityContributionsCount(targetUniId);
      }
    }
  } else {
    if (typeof hasUnsyncedChanges !== "undefined") hasUnsyncedChanges = true;
    if (typeof setSyncStatus === "function") setSyncStatus("حُذف محلياً", "warn");
  }
}

async function addQueueRequestToCloud(reqObj) {
  const store = loadStore();
  store.pendingRequests = [reqObj, ...(store.pendingRequests || [])];
  saveLocalStore(store);
  if (typeof sbClient !== "undefined" && sbClient && typeof currentSessionUser !== "undefined" && currentSessionUser) {
    const { error } = await sbClient.from("review_queue").insert({
      id: reqObj.id,
      req_type: reqObj.reqType,
      dept_key: reqObj.deptKey || "",
      target_item_id: reqObj.targetItemId || "",
      contributor: reqObj.contributor || reqObj.author || getActorDisplayName(),
      title: reqObj.title,
      summary: reqObj.description || reqObj.problem || "",
      payload: reqObj
    });
    if (error) {
      if (typeof hasUnsyncedChanges !== "undefined") hasUnsyncedChanges = true;
      if (typeof setSyncStatus === "function") setSyncStatus("حُفظ محلياً — تعذر إرسال الطلب للسحابة", "warn");
    }
  }
}

async function removeQueueRequestFromCloud(reqId) {
  const store = loadStore();
  store.pendingRequests = (store.pendingRequests || []).filter((r) => r.id !== reqId);
  saveLocalStore(store);
  if (
    typeof sbClient !== "undefined" &&
    sbClient &&
    typeof currentSessionUser !== "undefined" &&
    currentSessionUser &&
    canReview()
  ) {
    const { error } = await sbClient.from("review_queue").delete().eq("id", reqId);
    if (error) {
      if (typeof hasUnsyncedChanges !== "undefined") hasUnsyncedChanges = true;
      if (typeof setSyncStatus === "function") setSyncStatus("حُذف محلياً — تعذر تحديث قائمة المراجعة", "warn");
    }
  }
}

async function syncCloudNow() {
  if (typeof isSyncingNow !== "undefined" && isSyncingNow) return;
  if (typeof isSyncingNow !== "undefined") isSyncingNow = true;
  if (typeof setSyncStatus === "function") setSyncStatus("جاري المزامنة مع السحابة...", "normal");
  let syncFailed = false;
  try {
    if (typeof sbClient === "undefined" || !sbClient) {
      if (typeof setSyncStatus === "function") setSyncStatus("وضع محلي", "warn");
      return;
    }
    const store = loadStore();

    if (typeof currentSessionUser === "undefined" || !currentSessionUser) {
      store.users = [];
      store.pendingRequests = [];
      store.auditLog = [];
    } else {
      const { data: profRows, error: profErr } = await sbClient
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: true });
      if (profErr) {
        syncFailed = true;
      } else if (Array.isArray(profRows)) {
        const mine = profRows.find((p) => p.id === currentSessionUser.id);
        if (mine && typeof currentProfile !== "undefined") currentProfile = mine;

        const isAdminOrMgr = canSuperAdmin() || canManageDepts();
        const visibleRows = isAdminOrMgr ? profRows : mine ? [mine] : [];
        store.users = visibleRows.map((p) => {
          const isSuspended = Boolean(p.is_suspended ?? (p.is_active === false));
          return {
            id: p.id,
            fullName: p.full_name,
            username: p.username,
            academicEmail: p.academic_email || "",
            universityId: p.university_id || null,
            university: p.university_name || p.university || "",
            countryAr: p.country_ar || "",
            governorateAr: p.governorate_ar || "",
            stage: p.stage || "",
            bio: p.bio || "",
            avatar: p.avatar_url || "",
            role: p.role || "contributor",
            is_suspended: isSuspended,
            isSuspended,
            active: !isSuspended
          };
        });
      }
    }

    const { data: itemRows, error: itemErr } = await sbClient
      .from("encyclopedia_items")
      .select("*")
      .eq("status", "approved")
      .order("updated_at", { ascending: false });
    if (itemErr) {
      syncFailed = true;
    } else if (Array.isArray(itemRows) && itemRows.length) {
      const grouped = {};
      store.departments.forEach((d) => {
        grouped[d.key] = [];
      });
      itemRows.forEach((r) => {
        const dk = grouped[r.dept_key] ? r.dept_key : store.departments[0]?.key || "devices";
        if (!grouped[dk]) grouped[dk] = [];
        const obj = normalizeQualityItem(
          {
            ...(r.payload || {}),
            id: r.id,
            title: r.title,
            enTitle: r.en_title || r.payload?.enTitle || "",
            acronym: r.acronym || r.payload?.acronym || "",
            subBranch: r.sub_branch || r.payload?.subBranch || "",
            clinicalRole: r.clinical_role || r.payload?.clinicalRole || "",
            essential: Boolean(r.essential),
            status: r.status || r.payload?.status || "approved",
            createdBy: r.created_by || r.payload?.createdBy || "",
            updatedBy: r.updated_by || r.payload?.updatedBy || "",
            approvedBy: r.approved_by || r.payload?.approvedBy || ""
          },
          getActorDisplayName()
        );
        grouped[dk].push(obj);
      });
      store.items = { ...store.items, ...grouped };
    }

    if (typeof currentSessionUser !== "undefined" && currentSessionUser && canReview()) {
      const { data: qRows, error: qErr } = await sbClient
        .from("review_queue")
        .select("*")
        .order("created_at", { ascending: false });
      if (qErr) {
        syncFailed = true;
      } else if (Array.isArray(qRows)) {
        store.pendingRequests = qRows.map((q) => ({
          ...(q.payload || {}),
          id: q.id,
          reqType: q.req_type,
          deptKey: q.dept_key,
          targetItemId: q.target_item_id,
          contributor: q.contributor,
          title: q.title,
          description: q.summary
        }));
      }

      const { data: logRows, error: logErr } = await sbClient
        .from("activity_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(150);
      if (logErr) {
        syncFailed = true;
      } else if (Array.isArray(logRows)) {
        store.auditLog = logRows.map((l) => ({
          id: l.id,
          actor: l.actor || l.actor_name || l.actor_email || "عضو",
          roleLabel: l.role_label || l.actor_role || "",
          action: l.action || [l.target, l.details].filter(Boolean).join(" — ") || "",
          time: l.created_at ? new Date(l.created_at).toLocaleString("ar-IQ") : ""
        }));
      }
    } else {
      store.pendingRequests = [];
      store.auditLog = [];
    }

    saveLocalStore(store);
    try {
      if (typeof applyRolePermissions === "function") applyRolePermissions();
    } catch (e) {
      console.warn("applyRolePermissions warning:", e?.message || e);
    }
    if (!syncFailed) {
      if (typeof hasUnsyncedChanges !== "undefined") hasUnsyncedChanges = false;
      const lastEl = document.getElementById("lastSyncedLabel");
      if (lastEl) lastEl.textContent = `آخر مزامنة: ${new Date().toLocaleTimeString("ar-IQ")}`;
      if (typeof setSyncStatus === "function") setSyncStatus("متصل ومزامن مع Supabase", "ok");
    } else {
      if (typeof setSyncStatus === "function") setSyncStatus("تمت مزامنة بعض البيانات — تعذر جلب الباقي", "warn");
    }
  } catch {
    if (typeof setSyncStatus === "function") setSyncStatus("تعذر الاتصال بالسحابة — عرض البيانات المحلية", "warn");
  } finally {
    if (typeof isSyncingNow !== "undefined") isSyncingNow = false;
  }
}

function escapeQualityHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getWorkflowStatusBadge(statusKey = "approved") {
  const map = {
    approved: { label: "معتمد علمياً", tone: "ok" },
    pending_review: { label: "قيد المراجعة", tone: "warn" },
    needs_update: { label: "يحتاج تحديث", tone: "warn" },
    draft: { label: "مسودة", tone: "normal" }
  };
  return map[statusKey] || map.pending_review;
}

function renderQualityBlockHtml(rawItem = {}) {
  const item = typeof normalizeQualityItem === "function" ? normalizeQualityItem(rawItem) : rawItem;

  const badge = getWorkflowStatusBadge(item.workflowStatus);
  const author = item.createdBy || "غير محدد";
  const reviewer = item.reviewerName || item.approvedBy || "لم يُحدَّد بعد";
  const reviewedDate = item.reviewedAt ? formatQualityDateLabel(item.reviewedAt) : "غير مسجّل";

  const refsList = Array.isArray(item.references) && item.references.length
    ? item.references
    : item.source
      ? [item.source]
      : [];

  const refsHtml = refsList.length
    ? `<ul>${refsList.map((r) => `<li>${escapeQualityHtml(r)}</li>`).join("")}</ul>`
    : `<p>لا توجد مراجع مضافة بعد.</p>`;

  const historyHtml =
    Array.isArray(item.revisionHistory) && item.revisionHistory.length
      ? `<ul>${item.revisionHistory
          .map((h) => {
            const dt = formatQualityDateLabel(h.date);
            return `<li><strong>${escapeQualityHtml(h.version || "تحديث")}</strong> — ${escapeQualityHtml(h.note || "")} (${escapeQualityHtml(h.by || "")}${dt ? ` • ${escapeQualityHtml(dt)}` : ""})</li>`;
          })
          .join("")}</ul>`
      : `<p>لا يوجد سجل إصدارات مسجّل.</p>`;

  return `
    <div class="spec-item">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
        <strong>حالة الاعتماد والمراجعة العلمية</strong>
        <span class="sync-status-pill ${escapeQualityHtml(badge.tone)}">${escapeQualityHtml(badge.label)}</span>
      </div>
      <p style="margin:4px 0;">المعدّ / المساهم: <strong>${escapeQualityHtml(author)}</strong>${item.publishedByUni ? ` • الجامعة: <strong>${escapeQualityHtml(item.publishedByUni)}</strong>` : ""}</p>
      <p style="margin:4px 0;">المراجع / المعتمد: <strong>${escapeQualityHtml(reviewer)}</strong> • تاريخ المراجعة: <strong>${escapeQualityHtml(reviewedDate)}</strong></p>
      <div style="margin-top:8px;"><strong>المراجع والمصادر:</strong>${refsHtml}</div>
      <div style="margin-top:8px;"><strong>سجل الإصدارات:</strong>${historyHtml}</div>
    </div>
  `;
}
