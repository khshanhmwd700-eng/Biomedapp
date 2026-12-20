/* ============================================================================
   موسوعة الطب الحياتي — المصادقة، الجامعات، الملف الشخصي، والصلاحيات
   File: js/auth.js  (نسخة نهائية معدّلة — try/catch + retry + owner فقط)
   ============================================================================ */

let isPasswordRecoveryMode = false;
const LOCAL_PROFILE_BACKUP_KEY = "biomed_saved_profile_override_v1";
const LOCAL_TEAM_MEMBERS_BACKUP_KEY = "biomed_team_members_cache_v1";
const GUEST_JOIN_SKIPPED_KEY = "biomed_guest_join_skipped_v1";

const UNIVERSITY_DOMAINS = {
  "shu.edu.iq": "جامعة الشطرة",
  "uosh.edu.iq": "جامعة الشطرة",
  "utq.edu.iq": "جامعة ذي قار",
  "uot.edu.iq": "الجامعة التكنولوجية",
  "uobaghdad.edu.iq": "جامعة بغداد",
  "uomosul.edu.iq": "جامعة الموصل",
  "uobasrah.edu.iq": "جامعة البصرة",
  "uokufa.edu.iq": "جامعة الكوفة",
  "uoanbar.edu.iq": "جامعة الأنبار",
  "uodiyala.edu.iq": "جامعة ديالى",
  "uokerbala.edu.iq": "جامعة كربلاء",
  "uobabylon.edu.iq": "جامعة بابل",
  "uomustansiriyah.edu.iq": "الجامعة المستنصرية"
};

function getOwnerEmailNormalized() {
  return (typeof OWNER_EMAIL === "string" ? OWNER_EMAIL : "khshanhmwd700@gmail.com").trim().toLowerCase();
}

function isOwnerAccount(emailOrUserOrProfile) {
  const ownerEmail = getOwnerEmailNormalized();
  const candidate =
    typeof emailOrUserOrProfile === "string"
      ? emailOrUserOrProfile
      : (
          emailOrUserOrProfile?.email ||
          emailOrUserOrProfile?.username ||
          emailOrUserOrProfile?.user?.email ||
          ""
        );
  return Boolean(candidate && String(candidate).trim().toLowerCase() === ownerEmail);
}

function readPersistedProfileOverride() {
  if (typeof window !== "undefined" && window.__lastSavedProfilePatch && typeof window.__lastSavedProfilePatch === "object") {
    return window.__lastSavedProfilePatch;
  }
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      if (typeof window !== "undefined") window.__lastSavedProfilePatch = parsed;
      return parsed;
    }
  } catch (_) {}
  return null;
}

function writePersistedProfileOverride(patchObj) {
  if (!patchObj || typeof patchObj !== "object") return;
  const prev = readPersistedProfileOverride() || {};
  const nextAvatar =
    patchObj.avatar_url !== undefined
      ? patchObj.avatar_url
      : (patchObj.avatar !== undefined ? patchObj.avatar : (prev.avatar_url || prev.avatar || ""));

  const nextPatch = {
    ...prev,
    ...patchObj,
    avatar_url: nextAvatar,
    avatar: nextAvatar
  };

  if (typeof window !== "undefined") {
    window.__lastSavedProfilePatch = nextPatch;
  }
  try {
    localStorage.setItem(LOCAL_PROFILE_BACKUP_KEY, JSON.stringify(nextPatch));
  } catch (_) {}
  return nextPatch;
}

function clearPersistedProfileOverride() {
  if (typeof window !== "undefined") {
    window.__lastSavedProfilePatch = null;
  }
  try {
    localStorage.removeItem(LOCAL_PROFILE_BACKUP_KEY);
  } catch (_) {}
}

function saveTeamMembersCache(list) {
  if (!Array.isArray(list) || !list.length) return;
  try {
    localStorage.setItem(LOCAL_TEAM_MEMBERS_BACKUP_KEY, JSON.stringify(list));
  } catch (_) {}
}

function readTeamMembersCache() {
  try {
    const raw = localStorage.getItem(LOCAL_TEAM_MEMBERS_BACKUP_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

function restoreTeamMembersIfMissing() {
  const cached = readTeamMembersCache();
  if (!cached.length) return;

  if (typeof loadStore === "function" && typeof saveLocalStore === "function") {
    try {
      const store = loadStore();
      if (store && (!Array.isArray(store.users) || store.users.length === 0)) {
        store.users = cached;
        saveLocalStore(store);
      } else if (store && Array.isArray(store.users) && store.users.length > 0) {
        saveTeamMembersCache(store.users);
      }
    } catch (_) {}
  }

  if (typeof db === "object" && db) {
    if (!Array.isArray(db.users) || db.users.length === 0) {
      db.users = cached;
    } else {
      saveTeamMembersCache(db.users);
    }
  }
} function getSessionUserSafe() {
  if (typeof currentSessionUser !== "undefined" && currentSessionUser) return currentSessionUser;
  if (typeof window !== "undefined" && window.currentSessionUser) return window.currentSessionUser;
  return typeof currentSessionUser !== "undefined" ? currentSessionUser : null;
}

function setSessionUserSafe(val) {
  const previousId = getSessionUserSafe()?.id ?? null;
  if (typeof currentSessionUser !== "undefined") {
    currentSessionUser = val;
  }
  if (typeof window !== "undefined") {
    window.currentSessionUser = val;
  }
  if (previousId !== (val?.id ?? null) && typeof onLocalStudentSessionChanged === "function") {
    onLocalStudentSessionChanged();
  }
}

function getProfileSafe() {
  if (typeof currentProfile !== "undefined" && currentProfile) return currentProfile;
  if (typeof window !== "undefined" && window.currentProfile) return window.currentProfile;
  return typeof currentProfile !== "undefined" ? currentProfile : null;
}

function setProfileSafe(val) {
  const merged = val ? applySavedProfileOverride(val) : null;
  if (typeof currentProfile !== "undefined") {
    currentProfile = merged;
  }
  if (typeof window !== "undefined") {
    window.currentProfile = merged;
  }
}

function saveLastProfilePatch(patchObj) {
  return writePersistedProfileOverride(patchObj);
}

function applySavedProfileOverride(profObj) {
  const patch = readPersistedProfileOverride();
  if (!profObj || typeof profObj !== "object") {
    return patch ? { ...patch } : profObj;
  }
  if (!patch || typeof patch !== "object") return profObj;
  if (patch.id && profObj.id && String(patch.id) !== String(profObj.id)) return profObj;

  const avatarFinal = patch.avatar_url || patch.avatar || profObj.avatar_url || profObj.avatar || "";
  const merged = {
    ...profObj,
    full_name: patch.full_name || profObj.full_name || profObj.fullName || "",
    fullName: patch.full_name || profObj.fullName || profObj.full_name || "",
    email: patch.email || profObj.email || "",
    username: patch.username || patch.email || profObj.username || "",
    stage: patch.stage !== undefined ? patch.stage : (profObj.stage || ""),
    bio: patch.bio !== undefined ? patch.bio : (profObj.bio || ""),
    university: patch.university || profObj.university || "",
    university_name: patch.university_name || patch.university || profObj.university_name || "",
    university_id: patch.university_id !== undefined ? patch.university_id : profObj.university_id,
    academic_email: patch.academic_email || profObj.academic_email || "",
    country_ar: patch.country_ar !== undefined ? patch.country_ar : (profObj.country_ar || ""),
    governorate_ar: patch.governorate_ar !== undefined ? patch.governorate_ar : (profObj.governorate_ar || ""),
    avatar_url: avatarFinal,
    avatar: avatarFinal
  };

  if (profObj.role && isAllowedRoleKey(profObj.role)) {
    merged.role = profObj.role;
  } else if (patch.role && isAllowedRoleKey(patch.role)) {
    merged.role = patch.role;
  }

  return merged;
}

function resolveEffectiveProfileData() {
  const sessionUser = getSessionUserSafe();
  let profile = getProfileSafe();
  const patch = readPersistedProfileOverride();
  restoreTeamMembersIfMissing();

  if (!profile && sessionUser) {
    let users = [];
    if (typeof loadStore === "function") {
      try {
        const store = loadStore();
        if (Array.isArray(store?.users)) users = store.users;
      } catch (_) {}
    }
    if (!users.length) users = readTeamMembersCache();

    const matched = users.find(
      (u) =>
        (u.id && String(u.id) === String(sessionUser.id)) ||
        (u.username && sessionUser.email && String(u.username).toLowerCase() === String(sessionUser.email).toLowerCase()) ||
        (u.email && sessionUser.email && String(u.email).toLowerCase() === String(sessionUser.email).toLowerCase())
    );
    if (matched) {
      profile = {
        id: matched.id || sessionUser.id,
        full_name: matched.full_name || matched.fullName || sessionUser.user_metadata?.full_name || sessionUser.email,
        username: matched.username || matched.email || sessionUser.email,
        email: matched.email || sessionUser.email || "",
        role: matched.role || "contributor",
        university: matched.university || matched.university_name || "",
        university_name: matched.university_name || matched.university || "",
        stage: matched.stage || "",
        bio: matched.bio || "",
        country_ar: matched.country_ar || "",
        governorate_ar: matched.governorate_ar || "",
        avatar_url: matched.avatar_url || matched.avatar || "",
        avatar: matched.avatar || matched.avatar_url || "",
        is_active: matched.is_active !== false && matched.active !== false,
        is_suspended: Boolean(matched.is_suspended || matched.isSuspended)
      };
    } else {
      const isOwner = isOwnerAccount(sessionUser.email || "");
      profile = {
        id: sessionUser.id,
        full_name: sessionUser.user_metadata?.full_name || sessionUser.email,
        username: sessionUser.email,
        email: sessionUser.email,
        role: isOwner ? "owner" : "contributor",
        is_active: true,
        is_suspended: false
      };
    }
  }

  if (!profile && patch && (patch.full_name || patch.avatar_url || patch.avatar || patch.email)) {
    const isOwner = Boolean(
      isOwnerAccount(sessionUser?.email || "") ||
      isOwnerAccount(patch.email || "") ||
      patch.role === "owner" ||
      patch.role === "super_admin"
    );
    profile = {
      id: sessionUser?.id || patch.id || "local-user",
      full_name: patch.full_name || sessionUser?.user_metadata?.full_name || sessionUser?.email || patch.email || "العضو",
      username: patch.email || sessionUser?.email || "",
      email: patch.email || sessionUser?.email || "",
      role: patch.role || (isOwner ? "owner" : "contributor"),
      is_active: true,
      is_suspended: false,
      ...patch
    };
  }

  if (profile) {
    profile = applySavedProfileOverride(profile);
    if (!profile.avatar_url && profile.avatar) {
      profile = { ...profile, avatar_url: profile.avatar };
    }
    setProfileSafe(profile);
  }

  return { sessionUser, profile };
}
function getEffectiveUserState() {
  const { sessionUser, profile } = resolveEffectiveProfileData();
  const patch = readPersistedProfileOverride();
  const activeEmail = String(sessionUser?.email || "").trim().toLowerCase();
  const isOwnerByEmail = Boolean(sessionUser?.id && activeEmail && isOwnerAccount(activeEmail));

  const isSuspended = Boolean(profile?.is_suspended || profile?.isSuspended || profile?.active === false);
  const hasAnyAccountIdentity = Boolean(sessionUser || profile || isOwnerByEmail || patch?.full_name);
  const isAuthenticated = Boolean(hasAnyAccountIdentity && !isSuspended);

  const roleMap = typeof ROLE_META === "object" && ROLE_META ? ROLE_META : {};
  const rawRole = profile?.role || patch?.role || (sessionUser ? "contributor" : "student");
  let candidateRole = isOwnerByEmail ? "owner" : rawRole;
  if (!isOwnerByEmail && String(candidateRole).toLowerCase() === "owner") candidateRole = "student";

  const roleKey = isAuthenticated && roleMap[candidateRole]
    ? candidateRole
    : (isAuthenticated ? "contributor" : "student");

  const isOwner = Boolean(isAuthenticated && isOwnerByEmail);

  const meta = roleMap[roleKey] || roleMap.contributor || roleMap.student || {
    label: isAuthenticated ? "عضو الفريق" : "الطالب",
    canEditContent: isAuthenticated,
    canManageDepts: isOwner,
    canReview: isOwner,
    canSuperAdmin: isOwner,
    canOwner: isOwner
  };

  return {
    user: sessionUser,
    profile,
    isAuthenticated,
    isSuspended,
    isOwner,
    roleKey,
    meta
  };
}

function isTeamOwner() {
  return Boolean(getEffectiveUserState().isOwner);
}

function isCurrentUserOwner() {
  return Boolean(getEffectiveUserState().isOwner);
}

function canSendGlobalBroadcast() {
  return Boolean(isCurrentUserOwner());
}

async function guardGlobalBroadcast() {
  if (!canSendGlobalBroadcast()) {
    const msg = "إرسال الإشعارات العامة للجميع متاح لصاحب صلاحية المالك (Owner) فقط.";
    if (typeof showToast === "function") showToast(msg);
    else alert(msg);
    return false;
  }
  return true;
}

function hasPermission(permissionName) {
  const { isAuthenticated, isOwner, meta } = getEffectiveUserState();
  if (!isAuthenticated || !permissionName) return false;
  if (permissionName === "canBroadcast" || permissionName === "canOwner") {
    return isOwner;
  }
  if (permissionName === "canSuperAdmin") {
    return isOwner || Boolean(meta && meta.canSuperAdmin);
  }
  return Boolean(meta && meta[permissionName]);
}

function hasAnyRole(allowedRoles = []) {
  const { isAuthenticated, roleKey } = getEffectiveUserState();
  if (!isAuthenticated) return false;
  return Array.isArray(allowedRoles) && allowedRoles.includes(roleKey);
}

async function guardAction(permissionName, denyMessage = "لا تملك الصلاحية المطلوبة لتنفيذ هذا الإجراء.") {
  if (permissionName === "canBroadcast") {
    return await guardGlobalBroadcast();
  }
  if (!await verifyLiveSessionAndRole(permissionName)) {
    if (typeof showToast === "function") {
      showToast(denyMessage);
    } else {
      alert(denyMessage);
    }
    return false;
  }
  return true;
}

async function verifyLiveSessionAndRole(requiredFlag = "") {
  if (typeof sbClient === "undefined" || !sbClient) return false;
  try {
    const { data: authData, error: authError } = await sbClient.auth.getUser();
    const activeUser = authData?.user;
    if (authError || !activeUser?.id) return false;
    const { data: freshProfile, error: profErr } = await sbClient.from("profiles").select("role, email, is_active, is_suspended").eq("id", activeUser.id).maybeSingle();
    if (profErr || !freshProfile || freshProfile.is_active === false || freshProfile.is_suspended === true) return false;
    const canonicalOwner = typeof isOwnerAccount === "function" && isOwnerAccount(activeUser.email || "");
    if (requiredFlag === "canBroadcast" || requiredFlag === "canOwner") return canonicalOwner;
    const roleKey = freshProfile.role === "owner" && !canonicalOwner ? "student" : freshProfile.role;
    const roleMap = typeof ROLE_META === "object" && ROLE_META ? ROLE_META : {};
    const meta = roleMap[roleKey];
    if (!meta) return false;
    return requiredFlag ? Boolean(meta[requiredFlag]) : true;
  } catch (error) {
    console.warn("Live session permission check failed:", error?.message || error);
    return false;
  }
}

function showRedAlertBanner(messageText) {
  const cleanMsg = String(messageText || "").trim();
  const modalBody = document.querySelector("#accountModal .modal-body") || document.getElementById("accountModal");
  let banner = document.getElementById("authRedAlertBanner");

  if (!cleanMsg) {
    if (banner) banner.style.display = "none";
    return;
  }

  if (!banner && modalBody) {
    banner = document.createElement("div");
    banner.id = "authRedAlertBanner";
    banner.style.cssText = [
      "background:#fef2f2",
      "color:#b91c1c",
      "border:1px solid #ef4444",
      "border-radius:10px",
      "padding:10px 12px",
      "margin:10px 0",
      "font-size:13px",
      "font-weight:700",
      "line-height:1.5"
    ].join(";");
    modalBody.prepend(banner);
  }

  if (banner) {
    banner.textContent = "⚠️ " + cleanMsg;
    banner.style.display = "block";
  }
}

function showProfileSaveFeedback(msg, isError = false) {
  const profTab =
    document.getElementById("accTabProfile") ||
    document.getElementById("profileDetailsBox")?.parentElement ||
    document.querySelector("#accountModal .modal-body");
  let statusBox = document.getElementById("profileSaveStatusBanner");

  if (!statusBox && profTab) {
    statusBox = document.createElement("div");
    statusBox.id = "profileSaveStatusBanner";
    statusBox.style.cssText = [
      "border-radius:10px",
      "padding:10px 12px",
      "margin:10px 0",
      "font-size:0.86rem",
      "font-weight:800",
      "line-height:1.5"
    ].join(";");
    profTab.prepend(statusBox);
  }

  if (statusBox) {
    statusBox.style.background = isError ? "#fef2f2" : "#ecfdf5";
    statusBox.style.color = isError ? "#b91c1c" : "#047857";
    statusBox.style.border = isError ? "1px solid #ef4444" : "1px solid #10b981";
    statusBox.textContent = (isError ? "⚠️ " : "✅ ") + String(msg || "");
    statusBox.style.display = "block";
  }

  if (typeof showToast === "function") {
    showToast(msg);
  } else {
    alert(msg);
  }
}

function extractArabDomainFromEmail(email = "") {
  const clean = String(email || "").trim().toLowerCase();
  const atIdx = clean.indexOf("@");
  if (atIdx <= 0 || atIdx === clean.length - 1) return "";
  return clean.slice(atIdx + 1).trim();
}

function extractUniversityFromEmail(email = "") {
  const clean = String(email || "").trim().toLowerCase();
  const parts = clean.split("@");
  if (parts.length !== 2) return "";
  const domain = parts[1];

  if (UNIVERSITY_DOMAINS[domain]) {
    return UNIVERSITY_DOMAINS[domain];
  }

  for (const [dom, uniName] of Object.entries(UNIVERSITY_DOMAINS)) {
    if (domain.endsWith("." + dom)) return uniName;
  }

  if (domain.includes(".edu")) {
    const rootPart = domain.split(".edu")[0].split(".").pop() || "university";
    return `جامعة (${rootPart.toUpperCase()})`;
  }

  return "";
}

function getDetectedUniversityLabel(userObj, profileObj) {
  const effectiveProf = applySavedProfileOverride(profileObj);
  if (effectiveProf?.university_name) return String(effectiveProf.university_name).trim();
  if (effectiveProf?.university) return String(effectiveProf.university).trim();
  const mail = userObj?.email || effectiveProf?.email || effectiveProf?.username || effectiveProf?.academic_email || "";
  return extractUniversityFromEmail(mail);
}

function hasUniversityEmail(userOrEmail) {
  const sessionUser = getSessionUserSafe();
  const email = typeof userOrEmail === "string"
    ? userOrEmail
    : (userOrEmail?.email || sessionUser?.email || "");
  return Boolean(extractUniversityFromEmail(email));
}

function hasRecoveryParamsInUrl() {
  const href = window.location.href || "";
  const hash = window.location.hash || "";
  const search = window.location.search || "";
  return (
    href.includes("type=recovery") ||
    hash.includes("type=recovery") ||
    search.includes("type=recovery")
  );
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function isAllowedRoleKey(role) {
  return Boolean(role && typeof ROLE_META === "object" && Object.prototype.hasOwnProperty.call(ROLE_META, role));
}

function applyResetPasswordUiState() {
  const resetBox = document.getElementById("resetPasswordBox");
  const requestBox = document.getElementById("recoverEmailRequestBox");
  if (resetBox) resetBox.style.display = "block";
  if (requestBox) requestBox.style.display = "none";
}

function openResetPasswordScreen() {
  isPasswordRecoveryMode = true;
  openAccountModal("recover");
  applyResetPasswordUiState();
}

function syncMemberInLocalStores(userId, patch) {
  if (!patch || typeof patch !== "object") return;
  if (typeof loadStore === "function" && typeof saveLocalStore === "function") {
    const store = loadStore();
    if (store && Array.isArray(store.users)) {
      store.users = store.users.map((u) => {
        const sameId = userId && u.id && String(u.id) === String(userId);
        const sameMail = patch.email && u.email && String(u.email).toLowerCase() === String(patch.email).toLowerCase();
        return sameId || sameMail ? { ...u, ...patch } : u;
      });
      saveTeamMembersCache(store.users);
      saveLocalStore(store);
    }
  }
  if (typeof db === "object" && db && Array.isArray(db.users)) {
    db.users = db.users.map((u) => {
      const sameId = userId && u.id && String(u.id) === String(userId);
      const sameMail = patch.email && u.email && String(u.email).toLowerCase() === String(patch.email).toLowerCase();
      return sameId || sameMail ? { ...u, ...patch } : u;
    });
    saveTeamMembersCache(db.users);
    if (typeof saveLocal === "function") {
      try { saveLocal(); } catch (_) {}
    }
  }
} async function ensureUserProfile(user, extraFields) {
  const safeFallback = { id: user?.id || null, full_name: user?.user_metadata?.full_name || user?.email || "", email: user?.email || "", role: "student", is_active: false, is_suspended: false, profile_sync_failed: true };
  if (typeof sbClient === "undefined" || !sbClient?.auth || !user?.id) return safeFallback;
  try {
    const { data: authData, error: authError } = await sbClient.auth.getUser();
    const liveUser = authData?.user;
    if (authError || !liveUser?.id || liveUser.id !== user.id) throw authError || new Error("انتهت جلسة الدخول.");
    const detectedUni = String(extraFields?.university || "").trim() || extractUniversityFromEmail(user.email || "");
    const { data: existing, error: fetchError } = await sbClient.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (fetchError) throw fetchError;
    if (existing) {
      const updates = {};
      const currentUni = existing.university_name || existing.university || "";
      if (detectedUni && currentUni !== detectedUni) { updates.university = detectedUni; updates.university_name = detectedUni; }
      if (Object.keys(updates).length) {
        const { data: updated, error } = await sbClient.from("profiles").update(updates).eq("id", user.id).select("*").maybeSingle();
        if (error) throw error;
        if (!updated?.id) throw new Error("لم يؤكد الخادم تحديث الملف الشخصي.");
        return applySavedProfileOverride(updated);
      }
      return applySavedProfileOverride(existing);
    }
    const row = {
      id: user.id,
      full_name: String(extraFields?.fullName || user.user_metadata?.full_name || user.email?.split("@")[0] || "").slice(0, 120),
      username: user.email || "", email: user.email || "", academic_email: user.email || "",
      university: detectedUni, university_name: detectedUni,
      country_ar: String(extraFields?.countryAr || "").trim().slice(0, 100),
      governorate_ar: String(extraFields?.governorateAr || "").trim().slice(0, 100),
      stage: String(extraFields?.stage || "هندسة الطب الحياتي — المرحلة الثانية").slice(0, 120),
      bio: String(extraFields?.bio || "").slice(0, 300),
      avatar_url: typeof extraFields?.avatar === "string" && extraFields.avatar.startsWith("data:image/") ? extraFields.avatar : ""
    };
    const { data: created, error: insertError } = await sbClient.from("profiles").upsert(row, { onConflict: "id" }).select("*").maybeSingle();
    if (insertError) throw insertError;
    if (!created?.id) throw new Error("لم يؤكد الخادم إنشاء الملف الشخصي.");
    return applySavedProfileOverride(created);
  } catch (error) {
    console.error("Profile persistence failed:", error);
    if (typeof showToast === "function") showToast("تعذرت مزامنة الملف الشخصي مع الخادم. ستُقيّد الصلاحيات حتى نجاح المزامنة.", "error");
    return safeFallback;
  }
}
async function syncProfileWithArabUniversityRpc(payload = {}) {
  const sessionUser = getSessionUserSafe();
  const activeProf = getProfileSafe();
  if (!sessionUser?.id || typeof sbClient === "undefined" || !sbClient) {
    const message = "يرجى تسجيل الدخول والاتصال بالخادم قبل ربط الجامعة.";
    if (typeof showToast === "function") showToast(message);
    throw new Error(message);
  }

  const { data: authData, error: authError } = await sbClient.auth.getUser();
  const liveUser = authData?.user;
  if (authError || !liveUser?.id || liveUser.id !== sessionUser.id) {
    const message = "انتهت جلسة الدخول أو تعذر التحقق منها؛ لم تُحفظ بيانات الجامعة.";
    if (typeof showToast === "function") showToast(message);
    throw new Error(message);
  }

  const cleanEmail = String(payload.academic_email || payload.email ||
    document.getElementById("uniAcademicEmailInput")?.value ||
    document.getElementById("academicEmailInput")?.value || liveUser.email || "").trim().toLowerCase();
  const domain = extractArabDomainFromEmail(cleanEmail);
  if (!domain) throw new Error("يرجى إدخال بريد إلكتروني جامعي صحيح.");
  const uniNameInput = String(payload.university_name_ar || payload.university_name || payload.university ||
    document.getElementById("uniNameInput")?.value || document.getElementById("universityNameInput")?.value ||
    extractUniversityFromEmail(cleanEmail) || "").trim();
  const countryAr = String(payload.country_ar || payload.country || document.getElementById("uniCountryInput")?.value || "العراق").trim();
  const governorateAr = String(payload.governorate_ar || payload.governorate || document.getElementById("uniGovernorateInput")?.value || "").trim();

  let response;
  try {
    response = await sbClient.rpc("register_student_university", {
      p_user_id: liveUser.id,
      p_academic_email: cleanEmail,
      p_university_name_ar: uniNameInput,
      p_country_ar: countryAr,
      p_governorate_ar: governorateAr
    });
  } catch (error) {
    if (typeof showToast === "function") showToast("تعذر الاتصال بخادم تسجيل الجامعة؛ لم تُحفظ البيانات.");
    throw error;
  }
  if (response?.error) {
    if (typeof showToast === "function") showToast("تعذر ربط الجامعة: " + (response.error.message || "رفض الخادم العملية."));
    throw response.error;
  }

  const rawData = Array.isArray(response?.data) ? response.data[0] : response?.data;
  if (!rawData || typeof rawData !== "object" || !rawData.id || !rawData.name_ar) {
    const message = "لم يؤكد الخادم ربط الجامعة؛ لم تُحدّث البيانات المحلية.";
    if (typeof showToast === "function") showToast(message);
    throw new Error(message);
  }
  const rpcData = rawData;
  const uniName = rpcData.name_ar || uniNameInput;
  const uniPatch = {
    id: liveUser.id, university: uniName, university_name: uniName,
    university_id: rpcData.id || null, academic_email: cleanEmail,
    country_ar: countryAr, governorate_ar: governorateAr
  };
  saveLastProfilePatch(uniPatch);
  setProfileSafe({ ...(activeProf || {}), ...uniPatch });
  syncMemberInLocalStores(liveUser.id, uniPatch);
  if (typeof recordCloudActivity === "function") {
    try { await recordCloudActivity(`ربط الحساب بجامعة: ${uniName} (${countryAr} - ${governorateAr})`); } catch (_) {}
  }
  applyRolePermissions();
  renderProfileTab();
  if (typeof renderTeamHub === "function") renderTeamHub();
  return rpcData;
}

function skipGuestTeamJoin() {
  try {
    localStorage.setItem(GUEST_JOIN_SKIPPED_KEY, "1");
  } catch (_) {}
  const overlay = document.getElementById("guestTeamJoinOverlay");
  if (overlay) overlay.style.display = "none";
  if (typeof renderNewUserRedAlertBanner === "function") renderNewUserRedAlertBanner();
}

function openGuestTeamJoinModal() {
  const overlay = document.getElementById("guestTeamJoinOverlay");
  if (overlay) overlay.style.display = "flex";
}

// Supabase may hold its session lock while notifying listeners. Only capture
// state synchronously there; all SDK/DOM hydration runs after the callback.
let authEventRevision = 0;
let authSessionRevision = 0;
let authObserved = false;
let authObservedUser = null;
let authAppliedRevision = -1;
let authProfileWork = null;
let authRecoveryRevision = -1;

function observeAuthUser(user, signedOut = false) {
  if (!authObserved || signedOut || (authObservedUser?.id || null) !== (user?.id || null)) {
    authSessionRevision++;
    authProfileWork = null;
  }
  authObserved = true;
  authObservedUser = user || null;
  return authSessionRevision;
}

function isAuthSessionCurrent(revision, user) {
  return revision === authSessionRevision && (authObservedUser?.id || null) === (user?.id || null);
}

function applyObservedAuthUser(revision, user) {
  if (!isAuthSessionCurrent(revision, user)) return false;
  if (authAppliedRevision !== revision) {
    authAppliedRevision = revision;
    setProfileSafe(null);
  }
  setSessionUserSafe(user);
  return true;
}

async function loadObservedAuthProfile(revision, user) {
  if (!isAuthSessionCurrent(revision, user) || !user?.id) return null;
  if (authProfileWork?.revision === revision) return authProfileWork.promise;
  const work = { revision };
  work.promise = Promise.resolve().then(() => {
    if (!isAuthSessionCurrent(revision, user)) return null;
    return ensureUserProfile(user);
  }).then(profile => isAuthSessionCurrent(revision, user) ? profile : null)
    .finally(() => { if (authProfileWork === work) authProfileWork = null; });
  authProfileWork = work;
  return work.promise;
}

function onDeferredAuthStateChange(event, session) {
  const eventRevision = ++authEventRevision;
  const user = event === "SIGNED_OUT" ? null : session?.user || null;
  const revision = observeAuthUser(user, event === "SIGNED_OUT");
  if (event === "PASSWORD_RECOVERY") authRecoveryRevision = revision;
  setTimeout(async () => {
    if (eventRevision !== authEventRevision || !applyObservedAuthUser(revision, user)) return;
    if (!user) {
      if (event === "SIGNED_OUT") restoreTeamMembersIfMissing();
    } else {
      const overlay = document.getElementById("guestTeamJoinOverlay");
      if (overlay) overlay.style.display = "none";
      try {
        const profile = await loadObservedAuthProfile(revision, user);
        if (eventRevision !== authEventRevision || !isAuthSessionCurrent(revision, user)) return;
        if (profile) setProfileSafe(profile);
      } catch (error) {
        if (eventRevision !== authEventRevision || !isAuthSessionCurrent(revision, user)) return;
        console.warn("ensureUserProfile (auth change) failed:", error?.message);
      }
    }
    if (event !== "SIGNED_OUT" && (authRecoveryRevision === revision || hasRecoveryParamsInUrl())) {
      authRecoveryRevision = -1;
      openResetPasswordScreen();
      return;
    }
    applyRolePermissions();
    renderProfileTab();
    if (user && typeof renderTeamHub === "function") {
      try { renderTeamHub(); } catch (_) {}
    }
  }, 0);
}

async function initAuthSession() {
  readPersistedProfileOverride();
  restoreTeamMembersIfMissing();

  if (typeof sbClient === "undefined" || !sbClient) {
    applyRolePermissions();
    renderProfileTab();
    return;
  }

  const recoveryFromUrl = hasRecoveryParamsInUrl();
  const before = authEventRevision;
  try {
    sbClient.auth.onAuthStateChange(onDeferredAuthStateChange);
    const { data, error } = await sbClient.auth.getSession();
    if (error) {
      console.warn("getSession error:", error.message);
      applyRolePermissions();
      renderProfileTab();
      return;
    }

    const currentEvent = authEventRevision;
    // A real event may have superseded the startup snapshot while it was awaited.
    const sessionUser = currentEvent === before ? data?.session?.user || null : authObservedUser;
    const revision = observeAuthUser(sessionUser);
    if (!applyObservedAuthUser(revision, sessionUser)) return;

    if (sessionUser) {
      try {
        const profile = await loadObservedAuthProfile(revision, sessionUser);
        if (!isAuthSessionCurrent(revision, sessionUser)) return;
        if (profile) setProfileSafe(profile);
      } catch (error) {
        if (!isAuthSessionCurrent(revision, sessionUser)) return;
        console.warn("ensureUserProfile failed:", error?.message);
      }
    } else if (currentEvent === before) {
      const patch = readPersistedProfileOverride();
      if (patch) setProfileSafe(patch);
    }

    applyRolePermissions();
    renderProfileTab();

    if (recoveryFromUrl) {
      openResetPasswordScreen();
    } else if (!sessionUser) {
      let skipped = false;
      try {
        skipped = localStorage.getItem(GUEST_JOIN_SKIPPED_KEY) === "1";
      } catch (_) {}
      const overlay = document.getElementById("guestTeamJoinOverlay");
      if (overlay && !skipped) {
        overlay.style.display = "flex";
        if (typeof renderNewUserRedAlertBanner === "function") renderNewUserRedAlertBanner();
      }
    }
  } catch (error) {
    console.warn("initAuthSession error:", error?.message);
    applyRolePermissions();
    renderProfileTab();
  }
}

function isValidAvatarSrc(src) {
  if (!src || typeof src !== "string") return false;
  const clean = src.trim();
  return clean.startsWith("data:image/") || /^https?:\/\//i.test(clean) || clean.startsWith("blob:") || clean.startsWith("./") || clean.startsWith("/");
}

function renderAvatarBadge(el, profileObj) {
  if (!el) return;
  const { sessionUser, profile } = resolveEffectiveProfileData();
  const effective = applySavedProfileOverride(profileObj || profile) || {};
  const name =
    effective?.full_name ||
    effective?.fullName ||
    sessionUser?.user_metadata?.full_name ||
    sessionUser?.email ||
    effective?.email ||
    "ط";
  const avatar = effective?.avatar_url || effective?.avatar || "";

  if (isValidAvatarSrc(avatar)) {
    el.innerHTML = `<img src="${escapeText(avatar)}" alt="${escapeText(name)}" style="width:100%; height:100%; border-radius:50%; object-fit:cover; display:block;" />`;
  } else {
    el.textContent = String(name).trim().charAt(0) || "ط";
  }
}

function renderProfileTab() {
  try {
    const { sessionUser, profile } = resolveEffectiveProfileData();
    const effective = applySavedProfileOverride(profile || {}) || {};
    const user = sessionUser || {};
    const fullName = String(effective.full_name || effective.fullName || user.user_metadata?.full_name || user.email || "الطالب");
    const email = String(user.email || effective.email || "");
    const { isAuthenticated, isOwner, meta } = getEffectiveUserState();
    const roleLabel = isOwner ? "المالك" : (meta?.label || String(effective.role || "الطالب") || "الطالب");
    const details = document.getElementById("profileDetailsBox");
    if (details) {
      details.textContent = isAuthenticated ? `الحساب: ${fullName} • الرتبة: ${roleLabel}` : "لم تسجل الدخول. يمكنك تسجيل الدخول أو إنشاء حساب للانضمام إلى الموسوعة.";
    }
    const values = {
      profNameInput: fullName,
      profEmailInput: email,
      profStageInput: String(effective.stage || effective.specialty || ""),
      profBioInput: String(effective.bio || "")
    };
    for (const [id, value] of Object.entries(values)) {
      const field = document.getElementById(id);
      if (field && document.activeElement !== field) field.value = value;
    }
    const roleLabelEl = document.getElementById("modalActiveRoleLabel");
    if (roleLabelEl) roleLabelEl.textContent = isAuthenticated ? roleLabel : "الطالب";
    const roleDesc = document.getElementById("modalActiveRoleDesc");
    if (roleDesc) roleDesc.textContent = isAuthenticated ? "تُحدد صلاحيات الحساب وفق بيانات الجلسة وسياسات الخادم." : "سجّل الدخول للوصول إلى ملفك ومزامنة بياناتك.";
    const avatar = document.getElementById("profAvatarPreview");
    if (avatar) renderAvatarBadge(avatar, effective);
    const save = document.getElementById("saveProfileSubmitBtn");
    if (save) save.disabled = !isAuthenticated;
  } catch (error) {
    console.warn("renderProfileTab error:", error?.message || error);
  }
}

function applyRolePermissions() {
  try {
    const { sessionUser, profile } = resolveEffectiveProfileData();
    const { isAuthenticated: active, isOwner, roleKey: rKey, meta } = getEffectiveUserState();

    if (profile) {
      setProfileSafe(profile);
    }
    restoreTeamMembersIfMissing();

    const isUniUser = Boolean(
      active && (hasUniversityEmail(sessionUser?.email || profile?.email) || getDetectedUniversityLabel(sessionUser, profile))
    );
    const detectedUni = active ? getDetectedUniversityLabel(sessionUser, profile) : "";

    document.body.classList.toggle("is-logged-in", active);
    document.body.classList.toggle("is-owner", isOwner);
    document.body.classList.toggle("is-team-owner", isOwner);
    document.body.classList.toggle("can-edit-content", Boolean(meta.canEditContent));
    document.body.classList.toggle("can-manage-depts", Boolean(meta.canManageDepts));
    document.body.classList.toggle("can-review", Boolean(meta.canReview));
    document.body.classList.toggle("can-super-admin", Boolean(meta.canSuperAdmin || isOwner));
    document.body.classList.toggle("can-broadcast", isOwner);
    document.body.classList.toggle("has-uni-email", isUniUser);

    ["requestRankBtn", "drawerRequestRankBtn", "profileRequestRankBtn"].forEach((btnId) => {
      const b = document.getElementById(btnId);
      if (b) b.style.display = isUniUser ? "inline-flex" : "none";
    });

    document.querySelectorAll(".owner-only-team-edit").forEach((el) => {
      el.style.display = isOwner ? "block" : "none";
    });

    const uniBadge = document.getElementById("userUniversityBadge");
    if (uniBadge) {
      uniBadge.textContent = detectedUni || "";
      uniBadge.style.display = detectedUni ? "inline-flex" : "none";
    }

    const headerUniBadge = document.getElementById("headerUniBadge");
    const headerUniText = document.getElementById("headerUniText");
    if (headerUniBadge && headerUniText) {
      headerUniText.textContent = detectedUni || "";
      headerUniBadge.style.display = detectedUni ? "inline-flex" : "none";
    }

    const effectiveProfile = profile || readPersistedProfileOverride() || null;

    renderAvatarBadge(document.getElementById("homeUserAvatar"), effectiveProfile);
    renderAvatarBadge(document.getElementById("welcomeUserAvatar"), effectiveProfile);

    const labelName =
      effectiveProfile?.full_name ||
      effectiveProfile?.fullName ||
      sessionUser?.user_metadata?.full_name ||
      sessionUser?.email ||
      effectiveProfile?.email ||
      "الطالب";

    const badge = document.getElementById("currentRoleBadge");
    if (badge) {
      badge.textContent = active ? `${labelName} • ${isOwner ? "المالك (Owner)" : meta.label}` : "الحساب: الطالب";
    }

    const drawerRole = document.getElementById("drawerRoleName");
    if (drawerRole) {
      drawerRole.textContent = active ? `${labelName} (${isOwner ? "Owner" : meta.label})` : "الطالب";
    }

    if (!meta.canEditContent && typeof editingItemId !== "undefined") editingItemId = null;
    if (typeof renderSmartWelcome === "function") renderSmartWelcome();
    if (typeof renderNewUserRedAlertBanner === "function") renderNewUserRedAlertBanner();
    if (
      typeof activeDeptKey !== "undefined" &&
      typeof activeItemId !== "undefined" &&
      activeDeptKey &&
      activeItemId &&
      typeof renderItemDetail === "function"
    ) {
      renderItemDetail(activeDeptKey, activeItemId);
    }
    if (isPasswordRecoveryMode) {
      applyResetPasswordUiState();
    }
  } catch (e) {
    console.warn("applyRolePermissions error:", e?.message);
    document.body.classList.add("is-logged-in");
  }
}

function handleAvatarPick(e, mode) {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showRedAlertBanner("يرجى اختيار ملف صورة صالح.");
    alert("يرجى اختيار ملف صورة صالح.");
    return;
  }
  if (file.size > 3 * 1024 * 1024) {
    showRedAlertBanner("حجم الصورة كبير جداً (الحد الأقصى 3 ميغابايت).");
    alert("حجم الصورة كبير جداً (الحد الأقصى 3 ميغابايت).");
    return;
  }

  showRedAlertBanner("");
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = 160;
      c.getContext("2d").drawImage(img, 0, 0, 160, 160);
      const dataUrl = c.toDataURL("image/jpeg", 0.72);
      if (mode === "reg") {
        if (typeof regAvatarBase64 !== "undefined") regAvatarBase64 = dataUrl;
        const el = document.getElementById("regAvatarPreview");
        if (el) el.textContent = "تم تجهيز الصورة الشخصية";
      } else {
        if (typeof profAvatarBase64 !== "undefined") profAvatarBase64 = dataUrl;
        if (typeof window !== "undefined") window.profAvatarBase64 = dataUrl;

        writePersistedProfileOverride({
          avatar_url: dataUrl,
          avatar: dataUrl
        });

        const currentProf = getProfileSafe() || {};
        setProfileSafe({
          ...currentProf,
          avatar_url: dataUrl,
          avatar: dataUrl
        });

        const el = document.getElementById("profAvatarPreview");
        if (el) el.textContent = "تم تجهيز الصورة الجديدة (اضغط حفظ الملف الشخصي لتثبيتها)";

        const liveThumb = document.getElementById("profileLiveAvatarThumb");
        if (liveThumb) {
          liveThumb.innerHTML = `<img src="${escapeText(dataUrl)}" alt="" style="width:100%; height:100%; border-radius:50%; object-fit:cover; display:block;"/>`;
        }
        applyRolePermissions();
      }
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function openAccountModal(defaultTab) {
  if (typeof closeBox === "function") closeBox("drawerBackdrop");
  const { sessionUser, profile } = resolveEffectiveProfileData();
  const { isAuthenticated: active, isOwner, meta } = getEffectiveUserState();
  const displayName = profile?.full_name || sessionUser?.user_metadata?.full_name || sessionUser?.email || profile?.email || "العضو";
  const roleTitle = isOwner ? "المالك (Owner)" : meta.label;

  const roleLabelEl = document.getElementById("modalActiveRoleLabel");
  const roleDescEl = document.getElementById("modalActiveRoleDesc");
  if (roleLabelEl) roleLabelEl.textContent = active ? `${displayName} (${roleTitle})` : "الطالب";
  if (roleDescEl) roleDescEl.textContent = meta.desc || "";

  const targetTab = defaultTab || (active ? "profile" : "login");
  switchAccountTab(targetTab);
  document.getElementById("accountModal")?.classList.add("open");
  showRedAlertBanner("");
  if (targetTab === "profile") renderProfileTab();
}

function switchAccountTab(tab) {
  ["login", "register", "recover", "profile"].forEach((t) => {
    const div = document.getElementById("accTab" + t.charAt(0).toUpperCase() + t.slice(1));
    const btn = document.getElementById("tabBtn" + t.charAt(0).toUpperCase() + t.slice(1));
    if (div) div.style.display = t === tab ? "block" : "none";
    if (btn) btn.classList.toggle("active", t === tab);
  });
  if (tab === "profile") renderProfileTab();
}

async function loginWithAccount() {
  const email = (document.getElementById("loginUsernameInput")?.value || "").trim();
  const password = document.getElementById("loginPasswordInput")?.value || "";
  if (!isValidEmail(email) || !password) {
    showRedAlertBanner("يرجى إدخال بريد إلكتروني صحيح وكلمة المرور.");
    alert("يرجى إدخال بريد إلكتروني صحيح وكلمة المرور.");
    return;
  }
  if (typeof sbClient === "undefined" || !sbClient) {
    showRedAlertBanner("خدمة قاعدة البيانات السحابية غير متاحة.");
    alert("خدمة قاعدة البيانات السحابية غير متاحة.");
    return;
  }

  const before = authEventRevision;
  const { data, error } = await sbClient.auth.signInWithPassword({ email, password });
  if (error || !data?.user) {
    const errText = error?.message || "تعذر تسجيل الدخول.";
    showRedAlertBanner("تعذر تسجيل الدخول: " + errText);
    alert("تعذر تسجيل الدخول: " + errText);
    return;
  }

  const user = data.user;
  if (authEventRevision !== before && authObservedUser?.id !== user.id) return;
  const revision = observeAuthUser(user);
  if (!applyObservedAuthUser(revision, user)) return;
  const prof = await loadObservedAuthProfile(revision, user);
  if (!prof || !isAuthSessionCurrent(revision, user)) return;
  setProfileSafe(prof);

  const profileFailed = Boolean(prof.profile_sync_failed);
  const inactive = prof.is_active === false || prof.is_suspended === true;
  if (profileFailed || inactive) {
    await sbClient.auth.signOut();
    // Do not clear a newer session if it arrived while signOut was pending.
    if (authObservedUser && !isAuthSessionCurrent(revision, user)) return;
    applyObservedAuthUser(observeAuthUser(null, true), null);
    applyRolePermissions();
    renderProfileTab();
    const message = profileFailed
      ? "تعذر مزامنة ملف الحساب مع الخادم. تحقق من الاتصال ثم أعد المحاولة."
      : "هذا الحساب موقوف حالياً.";
    showRedAlertBanner(message);
    if (!profileFailed) alert(message);
    return;
  }

  showRedAlertBanner("");
  const passEl = document.getElementById("loginPasswordInput");
  if (passEl) passEl.value = "";

  const overlay = document.getElementById("guestTeamJoinOverlay");
  if (overlay) overlay.style.display = "none";

  restoreTeamMembersIfMissing();
  applyRolePermissions();
  renderProfileTab();
  if (typeof renderTeamHub === "function") {
    try { renderTeamHub(); } catch (_) {}
  }
  if (typeof recordCloudActivity === "function") {
    try { await recordCloudActivity(`تسجيل الدخول (${getEffectiveUserState().meta.label})`); } catch (_) {}
  }

  if (!isAuthSessionCurrent(revision, user)) return;
  if (typeof closeBox === "function") closeBox("accountModal");
  showToast(`أهلاً بك ${typeof getActorDisplayName === "function" ? getActorDisplayName() : (prof?.full_name || data.user.email)}`);
}

async function registerNewAccount() {
  const fullName = (document.getElementById("regFullNameInput")?.value || "").trim();
  const email = (document.getElementById("regUsernameInput")?.value || "").trim();
  const stage = (document.getElementById("regStageInput")?.value || "").trim();
  const password = (document.getElementById("regPasswordInput")?.value || "").trim();
  const bio = (document.getElementById("regBioInput")?.value || "").trim();

  if (!fullName || fullName.length < 2 || !isValidEmail(email) || password.length < 6) {
    showRedAlertBanner("يرجى تعبئة الاسم الكامل، بريد إلكتروني صحيح، وكلمة مرور لا تقل عن 6 أحرف.");
    alert("يرجى تعبئة الاسم الكامل، بريد إلكتروني صحيح، وكلمة مرور لا تقل عن 6 أحرف.");
    return;
  }
  if (typeof sbClient === "undefined" || !sbClient) {
    showRedAlertBanner("خدمة قاعدة البيانات السحابية غير متاحة.");
    alert("خدمة قاعدة البيانات السحابية غير متاحة.");
    return;
  }

  const { data, error } = await sbClient.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } }
  });
  if (error) {
    showRedAlertBanner("تعذر إنشاء الحساب: " + error.message);
    alert("تعذر إنشاء الحساب: " + error.message);
    return;
  }

  if (data.user && data.session) {
    showRedAlertBanner("");
    setSessionUserSafe(data.user);
    const overlay = document.getElementById("guestTeamJoinOverlay");
    if (overlay) overlay.style.display = "none";
    const avatarVal = typeof regAvatarBase64 !== "undefined" ? regAvatarBase64 : "";
    const prof = await ensureUserProfile(data.user, { fullName, stage, bio, avatar: avatarVal });
    if (prof?.profile_sync_failed) {
      await sbClient.auth.signOut();
      setSessionUserSafe(null);
      setProfileSafe(null);
      applyRolePermissions();
      renderProfileTab();
      if (typeof closeBox === "function") closeBox("accountModal");
      showToast("تم إنشاء الحساب، لكن تعذرت مزامنة ملفه مع الخادم؛ أعد المحاولة بعد التحقق من الاتصال.");
      return;
    }
    setProfileSafe(prof);
    if (typeof regAvatarBase64 !== "undefined") regAvatarBase64 = "";
    restoreTeamMembersIfMissing();
    applyRolePermissions();
    renderProfileTab();
    if (typeof renderTeamHub === "function") {
      try { renderTeamHub(); } catch (_) {}
    }
    if (typeof recordCloudActivity === "function") {
      try { await recordCloudActivity(`تسجيل حساب جديد للعضو: ${fullName}`); } catch (_) {}
    }
    if (typeof closeBox === "function") closeBox("accountModal");
    showToast("تم إنشاء الحساب وتسجيل الدخول بنجاح");
  } else {
    showToast("تم إرسال رابط تأكيد إلى بريدك الإلكتروني");
  }
}

async function recoverAccountPassword() {
  const email = (document.getElementById("recUsernameInput")?.value || "").trim();
  if (!isValidEmail(email)) {
    showRedAlertBanner("يرجى إدخال بريد إلكتروني صحيح مسجل.");
    alert("يرجى إدخال بريد إلكتروني صحيح مسجل.");
    return;
  }
  if (typeof sbClient === "undefined" || !sbClient) return;

  const cleanRedirectUrl = `${window.location.origin}${window.location.pathname}`;
  const { error } = await sbClient.auth.resetPasswordForEmail(email, {
    redirectTo: cleanRedirectUrl
  });
  if (error) {
    showRedAlertBanner("تعذر إرسال رابط الاستعادة: " + error.message);
    alert("تعذر إرسال رابط الاستعادة: " + error.message);
    return;
  }
  showRedAlertBanner("");
  showToast("تم إرسال رابط استعادة كلمة المرور إلى بريدك");
}

async function updateRecoveredPassword() {
  const passEl = document.getElementById("newRecoveredPasswordInput");
  const confirmEl = document.getElementById("confirmRecoveredPasswordInput");
  const newPassword = (passEl?.value || "").trim();
  const confirmPassword = (confirmEl?.value || "").trim();

    if (!newPassword || newPassword.length < 6) {
    showRedAlertBanner("يرجى إدخال كلمة مرور جديدة لا تقل عن 6 أحرف.");
    alert("يرجى إدخال كلمة مرور جديدة لا تقل عن 6 أحرف.");
    return;
  }
  if (newPassword !== confirmPassword) {
    showRedAlertBanner("كلمة المرور وتأكيدها غير متطابقين.");
    alert("كلمة المرور وتأكيدها غير متطابقين.");
    return;
  }
  if (typeof sbClient === "undefined" || !sbClient) return;

  const { data, error } = await sbClient.auth.updateUser({ password: newPassword });
  if (error) {
    showRedAlertBanner("تعذر تحديث كلمة المرور: " + error.message);
    alert("تعذر تحديث كلمة المرور: " + error.message);
    return;
  }

  showRedAlertBanner("");
  if (passEl) passEl.value = "";
  if (confirmEl) confirmEl.value = "";
  isPasswordRecoveryMode = false;

  if (window.history && window.history.replaceState) {
    window.history.replaceState(null, "", `${window.location.origin}${window.location.pathname}`);
  }

  const resetBox = document.getElementById("resetPasswordBox");
  const requestBox = document.getElementById("recoverEmailRequestBox");
  if (resetBox) resetBox.style.display = "none";
  if (requestBox) requestBox.style.display = "block";

  if (data?.user) {
    setSessionUserSafe(data.user);
    const prof = await ensureUserProfile(data.user);
    setProfileSafe(prof);
  }

  restoreTeamMembersIfMissing();
  applyRolePermissions();
  renderProfileTab();
  if (typeof closeBox === "function") closeBox("accountModal");
  showToast(`تم تحديث كلمة المرور وتسجيل دخولك بنجاح (${typeof getActorDisplayName === "function" ? getActorDisplayName() : "عضو"})`);
}
