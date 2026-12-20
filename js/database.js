/* ============================================================================
   موسوعة الطب الحياتي — قاعدة البيانات، الجودة، والمزامنة السحابية
   File: js/database.js  (مُحدَّث — كامل بدون حذف)
   ============================================================================ */

function deepCloneSafe(obj) {
  if (typeof structuredClone === "function") {
    try { return structuredClone(obj); } catch (_) {}
  }
  try { return JSON.parse(JSON.stringify(obj)); } catch (_) { return obj; }
}

function getDbSessionUserSafe() {
  if (typeof getSessionUserSafe === "function") return getSessionUserSafe();
  if (typeof currentSessionUser !== "undefined" && currentSessionUser) return currentSessionUser;
  if (typeof window !== "undefined" && window.currentSessionUser) return window.currentSessionUser;
  return null;
}

function getDbProfileSafe() {
  if (typeof getProfileSafe === "function") return getProfileSafe();
  if (typeof currentProfile !== "undefined" && currentProfile) return currentProfile;
  if (typeof window !== "undefined" && window.currentProfile) return window.currentProfile;
  return null;
}

function setDbProfileSafe(val) {
  if (typeof setProfileSafe === "function") {
    setProfileSafe(val);
    return;
  }
  const merged =
    val && typeof applySavedProfileOverride === "function"
      ? applySavedProfileOverride(val)
      : val;
  if (typeof currentProfile !== "undefined") {
    currentProfile = merged;
  }
  if (typeof window !== "undefined") {
    window.currentProfile = merged;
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

  const activeProf = getDbProfileSafe();
  const uniId =
    rawItem.universityId ||
    rawItem.university_id ||
    activeProf?.university_id ||
    null;

  const uniName =
    rawItem.universityName ||
    rawItem.university_name ||
    (activeProf?.university_name || activeProf?.university) ||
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

  const items = Object.create(null);
  const unmappedItems = Object.create(null);
  const sourceItems = new Map(Object.entries(raw?.items || {}).filter(([, list]) => Array.isArray(list)));
  const savedArchive = new Map(Object.entries(raw?.unmappedItems || {}).filter(([, list]) => Array.isArray(list)));
  const isReservedKey = (key) => key === "prototype" || Object.hasOwn(Object.prototype, key);
  const isUsableList = (list) => Array.isArray(list) &&
    list.every((row) => row && typeof row === "object" && !Array.isArray(row));

  const configured = Array.isArray(raw?.departments)
    ? raw.departments.filter((d) => typeof d?.key === "string" && d.key && !isReservedKey(d.key))
    : [];
  const hasExplicitDepartments = configured.length > 0;
  const depts = hasExplicitDepartments ? configured : deepCloneSafe(fallbackDepts);
  if (!hasExplicitDepartments) {
    // Recover the three bundled legacy sections without creating controls for arbitrary backup keys.
    const legacyDepartments = [
      { key: "robotics", title: "الروبوتات الطبية", note: "الروبوتات والتحكم الطبي", icon: "robot" },
      { key: "orthotics", title: "المساند الطبية", note: "مقومات وتقويمات العظام والمفاصل", icon: "brace" },
      { key: "rehab", title: "هندسة التأهيل", note: "الأجهزة والمنظومات المساعدة", icon: "rehab" }
    ];
    const keys = new Set(depts.map((d) => d.key));
    for (const legacy of legacyDepartments) {
      if (!keys.has(legacy.key) && isUsableList(sourceItems.get(legacy.key) ?? savedArchive.get(legacy.key))) {
        depts.push(legacy);
      }
    }
  }

  for (const key of new Set(depts.map((d) => d.key))) {
    const current = sourceItems.get(key);
    const archived = savedArchive.get(key);
    const seed = fallbackSeed.items?.[key];
    let chosen = Array.isArray(seed) ? deepCloneSafe(seed) : [];
    if (isUsableList(current)) {
      chosen = current;
      sourceItems.delete(key);
      // A current bucket (even intentionally empty) wins. An older same-key
      // bucket remains archived, including conflicting or duplicate record IDs.
    } else if (isUsableList(archived)) {
      chosen = archived;
      savedArchive.delete(key);
    }
    items[key] = chosen.map((x) => normalizeQualityItem(x));
  }

  // Archives are not enumerated by search, quiz, or atlas. If an unconfigured
  // key exists in both inputs, preserve both lists, active input first, once.
  for (const key of new Set([...sourceItems.keys(), ...savedArchive.keys()])) {
    const current = sourceItems.get(key);
    const archived = savedArchive.get(key);
    unmappedItems[key] = deepCloneSafe(
      current && archived ? [...current, ...archived] : (current ?? archived)
    );
  }

  const users = Array.isArray(raw?.users)
    ? raw.users.map((u) => {
        const suspended = Boolean(u.is_suspended ?? u.isSuspended ?? (u.active === false) ?? (u.is_active === false));
        const avatarVal = u.avatar_url || u.avatar || "";
        return {
          ...u,
          fullName: u.fullName || u.full_name || "",
          full_name: u.full_name || u.fullName || "",
          avatar: avatarVal,
          avatar_url: avatarVal,
          is_suspended: suspended,
          isSuspended: suspended,
          is_active: !suspended,
          active: !suspended
        };
      })
    : [];

  return {
    departments: depts,
    items,
    unmappedItems,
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
        : deepCloneSafe(fallbackSeed.teamIdeas || []),
    developerRankRequests: Array.isArray(raw?.developerRankRequests) ? raw.developerRankRequests : [],
    devicesTechLimbs: Array.isArray(raw?.devicesTechLimbs) ? raw.devicesTechLimbs : [],
    universityChallenges:
      raw?.universityChallenges && typeof raw.universityChallenges === "object"
        ? raw.universityChallenges
        : { teams: [], challenges: [] },
    notifications: Array.isArray(raw?.notifications) ? raw.notifications : []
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
  let normalized;
  try {
    normalized = normalizeStore(data);
    localStorage.setItem(key, JSON.stringify(normalized));
  } catch {
    return false;
  }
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
  return true;
}

function getActiveRoleKey() {
  if (typeof getEffectiveUserState === "function") {
    return getEffectiveUserState().roleKey;
  }
  const sessionUser = getDbSessionUserSafe();
  const profile = getDbProfileSafe();
  if (
    !sessionUser ||
    !profile ||
    profile.is_active === false ||
    profile.is_suspended === true
  ) {
    return "student";
  }
  return profile.role || "contributor";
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
      canSuperAdmin: false,
      canOwner: false
    }
  );
}

function getActorDisplayName() {
  const sessionUser = getDbSessionUserSafe();
  const profile = getDbProfileSafe();
  if (!sessionUser) return "الطالب";
  return profile?.full_name || profile?.fullName || sessionUser.email || "عضو الفريق";
}

function canEditContent() {
  if (typeof hasPermission === "function") return hasPermission("canEditContent");
  return Boolean(getRoleMeta(getActiveRoleKey()).canEditContent);
}
function canManageDepts() {
  if (typeof hasPermission === "function") return hasPermission("canManageDepts");
  return Boolean(getRoleMeta(getActiveRoleKey()).canManageDepts);
}
function canReview() {
  if (typeof hasPermission === "function") return hasPermission("canReview");
  return Boolean(getRoleMeta(getActiveRoleKey()).canReview);
}
function canSuperAdmin() {
  if (typeof hasPermission === "function") return hasPermission("canSuperAdmin");
  return Boolean(getRoleMeta(getActiveRoleKey()).canSuperAdmin);
}
async function verifyDbOwnerAuthority(expectedUserId = null) {
  if (typeof sbClient === "undefined" || !sbClient?.auth) return false;
  try {
    const { data, error: authError } = await sbClient.auth.getUser();
    const user = data?.user;
    if (authError || !user?.id || (expectedUserId !== null && user.id !== expectedUserId)) return false;
    if (typeof isOwnerAccount === "function" && !isOwnerAccount(user)) return false;
    const { data: profile, error } = await sbClient.from("profiles").select("id, role, is_active, is_suspended").eq("id", user.id).maybeSingle();
    return !error && profile?.role === "owner" && profile.is_active !== false && profile.is_suspended !== true;
  } catch (error) { console.error("Owner session verification failed:", error); return false; }
}
function canOwner() {
  if (typeof isTeamOwner === "function") return isTeamOwner();
  if (typeof hasPermission === "function") return hasPermission("canOwner");
  return getActiveRoleKey() === "owner";
}

async function recordCloudActivity(actionText) {
  const action = String(actionText || "").trim().slice(0, 1000);
  if (!action) return { success: false, localSaved: false, cloudSaved: false };
  const profile = getDbProfileSafe();
  const entry = {
    id: "local-log-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
    actor: getActorDisplayName(),
    roleLabel: getActiveRoleKey(),
    action,
    time: new Date().toLocaleString("ar-IQ")
  };
  let localSaved = false;
  try {
    const store = loadStore();
    store.auditLog = [entry, ...(Array.isArray(store.auditLog) ? store.auditLog : [])].slice(0, 300);
    localSaved = saveLocalStore(store);
  } catch (error) { console.warn("Local activity log save failed:", error); }

  try {
    if (typeof sbClient === "undefined" || !sbClient?.auth) throw new Error("Activity logging is unavailable offline");
    const { data: authData, error: authError } = await sbClient.auth.getUser();
    if (authError || !authData?.user?.id || (profile?.id && authData.user.id !== profile.id)) throw authError || new Error("Live session verification failed");
    const { data, error } = await sbClient.rpc("biomedapp_record_activity", { p_action: action });
    if (error) throw error;
    if (!data?.id) throw new Error("Server did not confirm activity log insertion");
    return { success: true, localSaved, cloudSaved: true };
  } catch (error) {
    console.warn("Cloud activity log save failed:", error);
    return { success: false, localSaved, cloudSaved: false, error };
  }
}

async function refreshUniversityContributionsCount(universityId) {
  if (!sbClient || !universityId) return false;
  try {
    const { data: rows, error: readError } = await sbClient.from("encyclopedia_items").select("id, payload").eq("status", "approved");
    if (readError) throw readError;
    if (!Array.isArray(rows)) throw new Error("Invalid contributions response");
    const count = rows.filter((r) => String(r.payload?.universityId || r.payload?.university_id || "") === String(universityId)).length;
    const { data, error } = await sbClient.rpc("biomedapp_refresh_university_contributions_count", { p_university_id: String(universityId) });
    if (error) throw error;
    if (!data?.updated) throw new Error("The server did not confirm the contribution count update");
    return true;
  } catch (error) { console.error("University contribution count update failed:", error); return false; }
}
async function upsertItemToCloud(deptKey, itemObj, statusVal) {
  const actor = getActorDisplayName();
  const sessionUser = getDbSessionUserSafe();
  const activeProf = getDbProfileSafe();
  const cleanItem = normalizeQualityItem(itemObj, actor);
  if (
    typeof sbClient !== "undefined" &&
    sbClient &&
    sessionUser &&
    canEditContent()
  ) {
    if (typeof setSyncStatus === "function") setSyncStatus("جاري الحفظ في السحابة...", "normal");
    const effectiveStatus = statusVal || "approved";
    try {
    const { data: saved, error } = await sbClient.from("encyclopedia_items").upsert({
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
    }).select("id").maybeSingle();
    if (error) throw error;
    if (!saved?.id) throw new Error("لم يؤكد الخادم حفظ المادة.");
    const store = loadStore();
    store.items[deptKey] = store.items[deptKey] || [];
    const idx = store.items[deptKey].findIndex((x) => x.id === cleanItem.id);
    if (idx >= 0) store.items[deptKey][idx] = cleanItem;
    else store.items[deptKey].unshift(cleanItem);
    saveLocalStore(store);
      if (typeof hasUnsyncedChanges !== "undefined") hasUnsyncedChanges = false;
      if (typeof setSyncStatus === "function") setSyncStatus("متصل ومزامن مع قاعدة البيانات السحابية", "ok");
      const targetUniId =
        cleanItem.universityId ||
        activeProf?.university_id ||
        null;
      if (effectiveStatus === "approved" && targetUniId) {
        await refreshUniversityContributionsCount(targetUniId);
        if (typeof window.loadArabUniversitiesHub === "function") {
          window.loadArabUniversitiesHub(true);
        }
      }
      return { success: true, synced: true };
    } catch (error) {
      console.error("Item upsert failed:", error);
      if (typeof hasUnsyncedChanges !== "undefined") hasUnsyncedChanges = true;
      if (typeof setSyncStatus === "function") setSyncStatus("تعذر حفظ المادة في الخادم", "warn");
      if (typeof showToast === "function") showToast("تعذر حفظ المادة في قاعدة البيانات.", "error");
      return { success: false, error };
    }
  } else {
    if (typeof setSyncStatus === "function") setSyncStatus("يلزم تسجيل الدخول والاتصال بالخادم لحفظ المادة", "warn");
    return { success: false, error: new Error("Cloud save requires an authenticated editor") };
  }
}

async function deleteItemFromCloud(deptKey, itemId) {
  const sessionUser = getDbSessionUserSafe();
  if (!sessionUser || !sbClient || !(canManageDepts() || canEditContent())) {
    if (typeof showToast === "function") showToast("لا توجد صلاحية لحذف المادة.", "error");
    return { success: false };
  }
  try {
    const { data, error } = await sbClient.from("encyclopedia_items").delete().eq("id", itemId).select("id");
    if (error) throw error;
    if (!Array.isArray(data) || !data.length) throw new Error("لم يؤكد الخادم حذف المادة.");
    const store = loadStore();
    store.items[deptKey] = (store.items[deptKey] || []).filter((x) => x.id !== itemId);
    saveLocalStore(store);
    if (typeof setSyncStatus === "function") setSyncStatus("تأكد حذف المادة من Supabase", "ok");
    return { success: true };
  } catch (error) {
    console.error("Item delete failed:", error);
    if (typeof setSyncStatus === "function") setSyncStatus("تعذر حذف المادة من الخادم؛ لم تتغير النسخة المحلية", "warn");
    if (typeof showToast === "function") showToast("تعذّر حذف المادة من قاعدة البيانات.", "error");
    return { success: false, error };
  }
}
async function addQueueRequestToCloud(reqObj) {
  const sessionUser = getDbSessionUserSafe();
  if (!sessionUser || !sbClient) return { success: false };
  try {
    const { data, error } = await sbClient.rpc("biomedapp_submit_review_request", { p_request_id: String(reqObj.id), p_payload: reqObj });
    if (error) throw error;
    if (!data?.id || data.status !== "pending") throw new Error("لم يؤكد الخادم إضافة الطلب.");
    const store = loadStore();
    store.pendingRequests = [reqObj, ...(store.pendingRequests || []).filter((r) => r.id !== reqObj.id)];
    saveLocalStore(store);
    if (typeof setSyncStatus === "function") setSyncStatus("أُرسل الطلب إلى قائمة المراجعة", "ok");
    return { success: true };
  } catch (error) {
    console.error("Review request insert failed:", error);
    if (typeof setSyncStatus === "function") setSyncStatus("تعذّر إرسال الطلب إلى الخادم", "warn");
    if (typeof showToast === "function") showToast("تعذّر إرسال طلب المراجعة.", "error");
    return { success: false, error };
  }
}
async function removeQueueRequestFromCloud(reqId) {
  const sessionUser = getDbSessionUserSafe();
  if (!sessionUser || !sbClient || !canReview()) return { success: false };
  try {
    const { data, error } = await sbClient.rpc("biomedapp_remove_review_request", { p_request_id: String(reqId) });
    if (error) throw error;
    if (!data?.id || data.status !== "removed") throw new Error("لم يؤكد الخادم حذف الطلب.");
    const store = loadStore();
    store.pendingRequests = (store.pendingRequests || []).filter((r) => r.id !== reqId);
    saveLocalStore(store);
    if (typeof setSyncStatus === "function") setSyncStatus("تأكد حذف طلب المراجعة", "ok");
    return { success: true };
  } catch (error) {
    console.error("Review request delete failed:", error);
    if (typeof setSyncStatus === "function") setSyncStatus("فشل حذف الطلب من الخادم", "warn");
    if (typeof showToast === "function") showToast("تعذّر حذف طلب المراجعة.", "error");
    return { success: false, error };
  }
}
async function fetchNotificationsFromCloud() {
  if (typeof sbClient === "undefined" || !sbClient) return null;
  try {
    const { data, error } = await sbClient
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30);
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Invalid notifications response");
    return data.map((n) => ({
      id: n.id,
      title: n.title || "",
      body: n.body || "",
      target_user: n.target_user || null,
      is_external: Boolean(n.is_external),
      created_at: n.created_at || "",
      created_by: n.created_by || ""
    }));
  } catch (error) {
    console.error("Notifications fetch failed:", error);
    return null;
  }
}

// PostgREST may cap a single response. Build the full result before replacing
// the existing catalogue, never accepting a truncated or contradictory read.
async function readPublishedItemPages(client, keepReading) {
  const pageSize = 100;
  const maxItems = 20000;
  const ids = new Set();
  const items = [];
  let total = null;
  try {
    while (total === null || items.length < total) {
      if (!keepReading()) return { sessionChanged: true };
      const offset = items.length;
      const { data, count, error } = await client.from("encyclopedia_items")
        .select("*", { count: "exact" })
        .eq("status", "approved")
        .order("id", { ascending: true })
        .range(offset, offset + pageSize - 1);
      if (!keepReading()) return { sessionChanged: true };
      if (error || !Array.isArray(data) || data.length > pageSize ||
          !Number.isInteger(count) || count < 0 || count > maxItems ||
          (total !== null && total !== count) || offset + data.length > count ||
          (!data.length && offset < count)) return { complete: false };
      total = count;
      for (const row of data) {
        if (!row || (typeof row.id !== "string" && typeof row.id !== "number") ||
            !String(row.id).trim() || ids.has(String(row.id))) return { complete: false };
        if (row.status !== "approved") return { complete: false };
        ids.add(String(row.id));
        items.push(row);
      }
    }
    // Preserve the earlier UI's newest-first order while paging by a stable ID.
    items.sort((a, b) => (Date.parse(b.updated_at) || 0) - (Date.parse(a.updated_at) || 0));
    return { complete: true, items };
  } catch {
    return { complete: false };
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
    const sessionUser = getDbSessionUserSafe();
    const sessionId = sessionUser?.id ?? null;
    const sameSession = () => (getDbSessionUserSafe()?.id ?? null) === sessionId;
    const sessionChanged = () => {
      if (typeof setSyncStatus === "function") setSyncStatus("تغيّر الحساب أثناء المزامنة؛ حدّث البيانات للحساب الحالي.", "warn");
    };
    const prevUsersMap = new Map((store.users || []).map((u) => [String(u.id), u]));

    if (sessionUser) {
      const { data: profRows, error: profErr } = await sbClient
        .from("profiles")
        .select(canOwner() ? "*" : "id, full_name, username, email, role, is_active, is_suspended, stage, avatar_url")
        .order("created_at", { ascending: true });
      if (!sameSession()) return sessionChanged();
      if (profErr) {
        syncFailed = true;
      } else if (Array.isArray(profRows)) {
        const mine = profRows.find((p) => String(p.id) === String(sessionUser.id));
        const currentLocalProf = getDbProfileSafe();
        const mergedMine = mine
          ? (typeof applySavedProfileOverride === "function"
              ? applySavedProfileOverride({ ...(currentLocalProf || {}), ...mine })
              : { ...(currentLocalProf || {}), ...mine })
          : currentLocalProf;

        if (mergedMine) {
          setDbProfileSafe(mergedMine);
        }

        const isAdminOrMgr = canOwner() || canSuperAdmin() || canManageDepts();
        const visibleRows = isAdminOrMgr ? profRows : mergedMine ? [mergedMine] : [];
        store.users = visibleRows.map((p) => {
          const prevUser = prevUsersMap.get(String(p.id)) || {};
          const mergedRow =
            String(p.id) === String(sessionUser.id) && typeof applySavedProfileOverride === "function"
              ? applySavedProfileOverride({ ...prevUser, ...p })
              : { ...prevUser, ...p };
          const isSuspended = Boolean(mergedRow.is_suspended ?? mergedRow.isSuspended ?? (mergedRow.is_active === false) ?? (mergedRow.active === false));
          const av = mergedRow.avatar_url || mergedRow.avatar || prevUser.avatar || prevUser.avatar_url || "";
          const nm = mergedRow.full_name || mergedRow.fullName || prevUser.fullName || prevUser.full_name || mergedRow.username || "";
          return {
            id: mergedRow.id,
            fullName: nm,
            full_name: nm,
            username: mergedRow.username || prevUser.username || "",
            email: mergedRow.email || prevUser.email || "",
            academicEmail: mergedRow.academic_email || prevUser.academicEmail || "",
            universityId: mergedRow.university_id || prevUser.universityId || null,
            university: mergedRow.university_name || mergedRow.university || prevUser.university || "",
            university_name: mergedRow.university_name || mergedRow.university || prevUser.university_name || "",
            countryAr: mergedRow.country_ar || prevUser.countryAr || "",
            governorateAr: mergedRow.governorate_ar || prevUser.governorateAr || "",
            stage: mergedRow.stage !== undefined ? mergedRow.stage : (prevUser.stage || ""),
            bio: mergedRow.bio !== undefined ? mergedRow.bio : (prevUser.bio || ""),
            avatar: av,
            avatar_url: av,
            role: mergedRow.role || prevUser.role || "contributor",
            is_suspended: isSuspended,
            isSuspended,
            is_active: !isSuspended,
            active: !isSuspended
          };
        });
      }
    }
    // إذا لم يوجد sessionUser، لا تمسح store.users — اتركها كما هي

    const catalogue = await readPublishedItemPages(sbClient, sameSession);
    if (catalogue.sessionChanged) return sessionChanged();
    const departmentKeys = new Set(store.departments.map((d) => d.key));
    if (!catalogue.complete || catalogue.items.some((row) => !departmentKeys.has(row.dept_key))) {
      // Do not discard local content or silently classify unknown departments as devices.
      syncFailed = true;
    } else if (catalogue.items.length) {
      const grouped = Object.fromEntries(store.departments.map((d) => [d.key, []]));
      catalogue.items.forEach((r) => {
        const dk = r.dept_key;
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

    const { data: projectRows, error: projectErr } = await sbClient
      .from("biomedapp_projects")
      .select("*")
      .order("created_at", { ascending: false });
    if (projectErr) {
      syncFailed = true;
    } else if (Array.isArray(projectRows) && projectRows.length) {
      const cloudProjects = projectRows.map((p) => ({
        id: p.id,
        request_id: p.request_id,
        title: p.title,
        author: p.author,
        uni: p.university || "",
        publishedByUni: p.published_by_uni || "",
        status: p.status || "",
        problem: p.problem || "",
        tools: p.tools || ""
      }));
      const cloudIds = new Set(cloudProjects.map((p) => String(p.request_id || p.id)));
      store.projects = [...cloudProjects, ...(store.projects || []).filter((p) => !cloudIds.has(String(p.request_id || p.id)))];
    }

    if (sessionUser && canReview()) {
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

    } else if (sessionUser) {
      const { data: myQ, error: myQErr } = await sbClient
        .from("review_queue")
        .select("*")
        .eq("submitted_by", sessionUser.id)
        .order("created_at", { ascending: false });
      if (myQErr) syncFailed = true;
      else if (Array.isArray(myQ)) {
        store.pendingRequests = myQ.map((q) => ({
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
    }

    if (!sameSession()) return sessionChanged();
    const notifs = await fetchNotificationsFromCloud();
    if (notifs === null) {
      syncFailed = true;
    } else {
      store.notifications = notifs.filter((n) => n.target_user == null || n.target_user === sessionId);
    }

    if (!sameSession()) return sessionChanged();
    const wantsOwnerData = Boolean(sessionUser && canOwner());
    const hasOwnerAccess = wantsOwnerData && await verifyDbOwnerAuthority(sessionId);
    if (!sameSession()) return sessionChanged();
    if (wantsOwnerData && !hasOwnerAccess) syncFailed = true;
    if (hasOwnerAccess) {
      const { data: logRows, error: logErr } = await sbClient.rpc("biomedapp_get_activity_logs");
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
      if (!sameSession()) return sessionChanged();
      try {
        const { data: rankRows, error: rankError } = await sbClient
          .from("rank_requests")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(50);
        if (rankError) throw rankError;
        if (Array.isArray(rankRows)) {
          store.developerRankRequests = rankRows.map((r) => ({
            id: r.id,
            personName: r.full_name || "",
            email: r.email || "",
            role: r.requested_role || "",
            purpose: r.note || "",
            status: r.status || "pending",
            createdAt: r.created_at ? new Date(r.created_at).toLocaleString("ar-IQ") : ""
          }));
        }
      } catch (rankError) { syncFailed = true; console.error("Rank requests fetch failed:", rankError); }
    }

    if (!sameSession()) return sessionChanged();
    if (!saveLocalStore(store)) {
      if (typeof setSyncStatus === "function") setSyncStatus("تعذّر حفظ نتيجة المزامنة محلياً؛ بقيت النسخة السابقة.", "warn");
      return;
    }
    try {
      if (typeof applyRolePermissions === "function") applyRolePermissions();
      if (typeof renderProfileTab === "function") renderProfileTab();
    } catch (e) {
      console.warn("applyRolePermissions warning:", e?.message || e);
    }
    if (typeof renderExternalNotifications === "function") {
      try { renderExternalNotifications(); } catch (_) {}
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
