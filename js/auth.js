/* ============================================================================
   موسوعة الطب الحياتي — المصادقة، الجامعات، الملف الشخصي، والصلاحيات
   File: js/auth.js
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
}

function getSessionUserSafe() {
  if (typeof currentSessionUser !== "undefined" && currentSessionUser) return currentSessionUser;
  if (typeof window !== "undefined" && window.currentSessionUser) return window.currentSessionUser;
  return typeof currentSessionUser !== "undefined" ? currentSessionUser : null;
}

function setSessionUserSafe(val) {
  if (typeof currentSessionUser !== "undefined") {
    currentSessionUser = val;
  }
  if (typeof window !== "undefined") {
    window.currentSessionUser = val;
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
        is_suspended: Boolean(matched.is_suspended ?? matched.isSuspended)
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

/* ============================================================================
   فحص الرتب والصلاحيات في السكربت
   ============================================================================ */

function getEffectiveUserState() {
  const { sessionUser, profile } = resolveEffectiveProfileData();
  const patch = readPersistedProfileOverride();
  const activeEmail = (profile?.email || profile?.username || sessionUser?.email || patch?.email || "").toLowerCase();
  const isOwnerByEmail = Boolean(activeEmail && isOwnerAccount(activeEmail));

  const isSuspended = Boolean(profile?.is_suspended || profile?.isSuspended || profile?.active === false);
  const hasAnyAccountIdentity = Boolean(sessionUser || profile || isOwnerByEmail || patch?.full_name);
  const isAuthenticated = Boolean(hasAnyAccountIdentity && !isSuspended);

  const roleMap = typeof ROLE_META === "object" && ROLE_META ? ROLE_META : {};
  let candidateRole = profile?.role || patch?.role || (isOwnerByEmail ? "owner" : (sessionUser ? "contributor" : "student"));
  if (isOwnerByEmail && candidateRole !== "owner" && candidateRole !== "super_admin") {
    candidateRole = "owner";
  }

  const roleKey = isAuthenticated && roleMap[candidateRole]
    ? candidateRole
    : (isAuthenticated ? "contributor" : "student");

  const isOwner = Boolean(
    isAuthenticated && (isOwnerByEmail || roleKey === "owner" || roleKey === "super_admin")
  );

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
  if (permissionName === "canBroadcast" || permissionName === "canSuperAdmin" || permissionName === "canOwner") {
    return isOwner || Boolean(meta && meta[permissionName]);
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
  if (!hasPermission(permissionName)) {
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
  const { data: sessionData, error: sessionErr } = await sbClient.auth.getSession();
  const activeUser = sessionData?.session?.user;
  if (sessionErr || !activeUser) return false;

  if ((requiredFlag === "canBroadcast" || requiredFlag === "canOwner") && isOwnerAccount(activeUser.email || "")) {
    return true;
  }

  const { data: freshProfile, error: profErr } = await sbClient
    .from("profiles")
    .select("role, is_active, is_suspended")
    .eq("id", activeUser.id)
    .maybeSingle();

  if (profErr || !freshProfile) return false;
  if (freshProfile.is_active === false || freshProfile.is_suspended === true) return false;

  const isOwnerRole = freshProfile.role === "owner" || freshProfile.role === "super_admin" || isOwnerAccount(activeUser.email || "");
  if (requiredFlag === "canBroadcast" || requiredFlag === "canOwner") {
    return isOwnerRole;
  }

  const roleMap = typeof ROLE_META === "object" && ROLE_META ? ROLE_META : {};
  const meta = roleMap[freshProfile.role];
  if (!meta) return false;
  return requiredFlag ? Boolean(meta[requiredFlag]) : true;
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
}

async function ensureUserProfile(user, extraFields) {
  if (typeof sbClient === "undefined" || !sbClient || !user) return applySavedProfileOverride(null);
  const isOwnerEmail = isOwnerAccount(user.email || "");
  const detectedUni = String(extraFields?.university || "").trim() || extractUniversityFromEmail(user.email || "");

  const { data: existing, error: fetchErr } = await sbClient
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (fetchErr) {
    console.warn("Profile fetch warning:", fetchErr.message);
  }

  if (existing) {
    const safeRole = isOwnerEmail ? "owner" : (isAllowedRoleKey(existing.role) ? existing.role : "contributor");
    const updates = {};
    if (isOwnerEmail && (existing.role !== "owner" && existing.role !== "super_admin" || existing.is_active === false || existing.is_suspended === true)) {
      updates.role = "owner";
      updates.is_active = true;
      updates.is_suspended = false;
    }
    const currentUni = existing.university_name || existing.university || "";
    if (detectedUni && currentUni !== detectedUni) {
      updates.university = detectedUni;
      updates.university_name = detectedUni;
    }

    if (Object.keys(updates).length) {
      const { data: fixed } = await sbClient
        .from("profiles")
        .update(updates)
        .eq("id", user.id)
        .select()
        .single();
      return applySavedProfileOverride(fixed || { ...existing, ...updates, role: safeRole });
    }
    return applySavedProfileOverride({ ...existing, role: safeRole });
  }

  const assignedRole = isOwnerEmail ? "owner" : "contributor";
  const row = {
    id: user.id,
    full_name: String(extraFields?.fullName || user.user_metadata?.full_name || user.email.split("@")[0]).slice(0, 120),
    username: user.email,
    email: user.email,
    academic_email: user.email,
    university: detectedUni,
    university_name: detectedUni,
    country_ar: String(extraFields?.countryAr || "").trim().slice(0, 100),
    governorate_ar: String(extraFields?.governorateAr || "").trim().slice(0, 100),
    stage: String(extraFields?.stage || "هندسة الطب الحياتي — المرحلة الثانية").slice(0, 120),
    bio: String(extraFields?.bio || "").slice(0, 300),
    avatar_url: typeof extraFields?.avatar === "string" && extraFields.avatar.startsWith("data:image/") ? extraFields.avatar : "",
    role: assignedRole,
    is_active: true,
    is_suspended: false
  };

  const { data: created } = await sbClient.from("profiles").upsert(row).select().single();
  return applySavedProfileOverride(created || row);
}

async function syncProfileWithArabUniversityRpc(payload = {}) {
  const sessionUser = getSessionUserSafe();
  const activeProf = getProfileSafe();
  const userId = sessionUser?.id || activeProf?.id || "local-user";

  const cleanEmail = String(
    payload.academic_email ||
    payload.email ||
    document.getElementById("uniAcademicEmailInput")?.value ||
    document.getElementById("academicEmailInput")?.value ||
    sessionUser?.email ||
    activeProf?.email ||
    ""
  ).trim().toLowerCase();

  const domain = extractArabDomainFromEmail(cleanEmail);
  if (!domain) {
    throw new Error("يرجى إدخال بريد إلكتروني جامعي صحيح.");
  }

  const uniNameInput = String(
    payload.university_name_ar ||
    payload.university_name ||
    payload.university ||
    document.getElementById("uniNameInput")?.value ||
    document.getElementById("universityNameInput")?.value ||
    extractUniversityFromEmail(cleanEmail) ||
    ""
  ).trim();

  const countryAr = String(
    payload.country_ar ||
    payload.country ||
    document.getElementById("uniCountryInput")?.value ||
    "العراق"
  ).trim();

  const governorateAr = String(
    payload.governorate_ar ||
    payload.governorate ||
    document.getElementById("uniGovernorateInput")?.value ||
    ""
  ).trim();

  let rpcData = {
    id: null,
    name_ar: uniNameInput,
    email_domain: domain,
    country_ar: countryAr,
    governorate_ar: governorateAr
  };

  if (typeof sbClient !== "undefined" && sbClient && sessionUser) {
    const { data, error } = await sbClient.rpc("register_student_university", {
      p_user_id: sessionUser.id,
      p_academic_email: cleanEmail,
      p_university_name_ar: uniNameInput,
      p_country_ar: countryAr,
      p_governorate_ar: governorateAr
    });

    if (!error && data) {
      rpcData = data;
    } else {
      const { data: existingUni } = await sbClient
        .from("arab_universities")
        .select("*")
        .eq("email_domain", domain)
        .maybeSingle();

      if (existingUni) {
        const nextCount = Number(existingUni.members_count || 0) + 1;
        const { data: updatedUni } = await sbClient
          .from("arab_universities")
          .update({
            name_ar: existingUni.name_ar || uniNameInput,
            country_ar: countryAr || existingUni.country_ar,
            governorate_ar: governorateAr || existingUni.governorate_ar,
            members_count: nextCount
          })
          .eq("id", existingUni.id)
          .select()
          .maybeSingle();
        rpcData = updatedUni || { ...existingUni, name_ar: existingUni.name_ar || uniNameInput };
      } else {
        const { data: insertedUni } = await sbClient
          .from("arab_universities")
          .insert({
            name_ar: uniNameInput,
            email_domain: domain,
            country_ar: countryAr,
            governorate_ar: governorateAr,
            members_count: 1
          })
          .select()
          .maybeSingle();
        if (insertedUni) rpcData = insertedUni;
      }

      await sbClient
        .from("profiles")
        .update({
          university: rpcData?.name_ar || uniNameInput,
          university_name: rpcData?.name_ar || uniNameInput,
          university_id: rpcData?.id || null,
          academic_email: cleanEmail,
          country_ar: countryAr,
          governorate_ar: governorateAr
        })
        .eq("id", sessionUser.id);
    }
  }

  const uniName = rpcData?.name_ar || uniNameInput;
  const uniPatch = {
    id: userId,
    university: uniName,
    university_name: uniName,
    university_id: rpcData?.id || null,
    academic_email: cleanEmail,
    country_ar: countryAr,
    governorate_ar: governorateAr
  };
  saveLastProfilePatch(uniPatch);

  setProfileSafe({
    ...(activeProf || {}),
    ...uniPatch
  });

  syncMemberInLocalStores(userId, uniPatch);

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
}

function openGuestTeamJoinModal() {
  const overlay = document.getElementById("guestTeamJoinOverlay");
  if (overlay) overlay.style.display = "flex";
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

  const { data } = await sbClient.auth.getSession();
  const sessionUser = data?.session?.user || null;
  setSessionUserSafe(sessionUser);

  if (sessionUser) {
    const prof = await ensureUserProfile(sessionUser);
    setProfileSafe(prof);
  } else {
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
    }
  }

  sbClient.auth.onAuthStateChange(async (event, session) => {
    if (event === "SIGNED_OUT") {
      setSessionUserSafe(null);
      setProfileSafe(null);
      restoreTeamMembersIfMissing();
      applyRolePermissions();
      renderProfileTab();
      return;
    }

    const nextUser = session?.user || null;
    if (nextUser) {
      setSessionUserSafe(nextUser);
      const overlay = document.getElementById("guestTeamJoinOverlay");
      if (overlay) overlay.style.display = "none";
      const prof = await ensureUserProfile(nextUser);
      setProfileSafe(prof);
    }

    if (event === "PASSWORD_RECOVERY" || hasRecoveryParamsInUrl()) {
      openResetPasswordScreen();
      return;
    }

    applyRolePermissions();
    renderProfileTab();
    if (typeof renderTeamHub === "function") {
      try { renderTeamHub(); } catch (_) {}
    }
  });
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

function applyRolePermissions() {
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
  const password = (document.getElementById("loginPasswordInput")?.value || "").trim();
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

  const { data, error } = await sbClient.auth.signInWithPassword({ email, password });
  if (error || !data?.user) {
    const errText = error?.message || "تعذر تسجيل الدخول.";
    showRedAlertBanner("تعذر تسجيل الدخول: " + errText);
    alert("تعذر تسجيل الدخول: " + errText);
    return;
  }

  setSessionUserSafe(data.user);
  const prof = await ensureUserProfile(data.user);
  setProfileSafe(prof);

  if (prof && (prof.is_active === false || prof.is_suspended === true)) {
    await sbClient.auth.signOut();
    setSessionUserSafe(null);
    setProfileSafe(null);
    applyRolePermissions();
    renderProfileTab();
    showRedAlertBanner("هذا الحساب موقوف حالياً.");
    alert("هذا الحساب موقوف حالياً.");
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

function ensureProfileEmailInput() {
  const profTab = document.getElementById("accTabProfile") || document.getElementById("profileDetailsBox")?.parentElement;
  if (!profTab) return null;

  let emailInp = document.getElementById("profEmailInput");
  if (!emailInp) {
    const nameInp = document.getElementById("profNameInput");
    const wrapper = document.createElement("div");
    wrapper.id = "profEmailFieldWrap";
    wrapper.style.cssText = "margin:10px 0;";
    wrapper.innerHTML = `
      <label for="profEmailInput" style="display:block; font-weight:800; font-size:0.86rem; margin-bottom:5px;">البريد الإلكتروني للحساب (الإيميل)</label>
      <input id="profEmailInput" type="email" placeholder="example@domain.com" style="width:100%; padding:9px 11px; border-radius:10px; border:1px solid var(--card-border, #cbd5e1); font-size:0.88rem; box-sizing:border-box;" />
    `;
    if (nameInp && nameInp.parentElement) {
      nameInp.parentElement.insertAdjacentElement("afterend", wrapper);
    } else {
      profTab.prepend(wrapper);
    }
    emailInp = document.getElementById("profEmailInput");
  }
  return emailInp;
}

function renderProfileTab() {
  const box = document.getElementById("profileDetailsBox");
  if (!box) return;
  const { sessionUser, profile } = resolveEffectiveProfileData();
  const { isAuthenticated: active, isOwner, roleKey, meta } = getEffectiveUserState();

  const currentAvatar = profile?.avatar_url || profile?.avatar || "";
  if (typeof profAvatarBase64 !== "undefined") profAvatarBase64 = currentAvatar;
  if (typeof window !== "undefined") window.profAvatarBase64 = currentAvatar;

  const avPrev = document.getElementById("profAvatarPreview");
  if (avPrev) avPrev.textContent = currentAvatar ? "توجد صورة شخصية مضافة" : "لا توجد صورة شخصية مضافة";

  const nameInp = document.getElementById("profNameInput");
  const emailInp = ensureProfileEmailInput();
  const stageInp = document.getElementById("profStageInput");
  const bioInp = document.getElementById("profBioInput");

  const displayEmail = profile?.email || sessionUser?.email || profile?.username || "";
  const displayName = profile?.full_name || profile?.fullName || sessionUser?.user_metadata?.full_name || displayEmail || "المهندس اسماعيل";
  const displayStage = profile?.stage || "";
  const displayBio = profile?.bio || "";
  const uniLabel = getDetectedUniversityLabel(sessionUser, profile);
  const locationParts = [profile?.country_ar, profile?.governorate_ar].filter(Boolean).join(" — ");
  const roleText = isOwner ? "المالك (Owner)" : (meta.label || roleKey);

  const safeAvatarHtml = isValidAvatarSrc(currentAvatar)
    ? `<img src="${escapeText(currentAvatar)}" alt="${escapeText(displayName)}" style="width:100%; height:100%; border-radius:50%; object-fit:cover; display:block;"/>`
    : escapeText(String(displayName).trim().charAt(0) || "ط");

  box.innerHTML = `
    <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
      <div id="profileLiveAvatarThumb" class="avatar-mini" style="width:52px; height:52px; min-width:52px; border-radius:50%; overflow:hidden; display:flex; align-items:center; justify-content:center; font-weight:800;">${safeAvatarHtml}</div>
      <div style="flex:1; min-width:200px;">
        <strong style="font-size:0.96rem; display:block;">${escapeText(displayName)}</strong>
        <div style="font-size:0.82rem; color:var(--text-muted, #64748b); margin-top:2px;">
          ${displayEmail ? `الإيميل: <strong>${escapeText(displayEmail)}</strong> • ` : ""}الدور: <strong>${escapeText(roleText)}</strong>
          ${uniLabel ? ` • الجامعة: <strong>${escapeText(uniLabel)}</strong>` : ""}
          ${locationParts ? ` • ${escapeText(locationParts)}` : ""}
        </div>
        ${(displayStage || displayBio) ? `<p style="margin:4px 0 0; font-size:0.82rem;">${escapeText(displayStage)} ${displayBio ? `• ${escapeText(displayBio)}` : ""}</p>` : ""}
        ${!active ? `<div style="margin-top:4px; font-size:0.78rem; color:#b45309;">يمكنك تعديل الاسم والإيميل والصورة والبيانات وحفظها مباشرة هنا.</div>` : ""}
      </div>
    </div>
  `;

  if (nameInp) nameInp.value = displayName;
  if (emailInp) emailInp.value = displayEmail;
  if (stageInp) stageInp.value = displayStage;
  if (bioInp) bioInp.value = displayBio;
}

async function saveProfileChanges() {
  const { sessionUser, profile } = resolveEffectiveProfileData();
  const nameInp = document.getElementById("profNameInput");
  const emailInp = ensureProfileEmailInput();
  const stageInp = document.getElementById("profStageInput");
  const bioInp = document.getElementById("profBioInput");

  const newName = (nameInp?.value || profile?.full_name || sessionUser?.user_metadata?.full_name || "").trim();
  if (!newName || newName.length < 2) {
    showProfileSaveFeedback("يرجى إدخال اسم صحيح لا يقل عن حرفين.", true);
    return;
  }

  const newEmail = (emailInp?.value || profile?.email || sessionUser?.email || "").trim().toLowerCase();
  if (newEmail && !isValidEmail(newEmail)) {
    showProfileSaveFeedback("يرجى إدخال بريد إلكتروني صحيح.", true);
    return;
  }

  const stage = (stageInp?.value || "").trim().slice(0, 120);
  const bio = (bioInp?.value || "").trim().slice(0, 300);

  const pickedAvatar =
    (typeof profAvatarBase64 !== "undefined" && profAvatarBase64) ||
    (typeof window !== "undefined" && window.profAvatarBase64) ||
    "";
  const avatarVal = pickedAvatar || profile?.avatar_url || profile?.avatar || "";

  const detectedUni =
    extractUniversityFromEmail(newEmail || sessionUser?.email || "") ||
    profile?.university_name ||
    profile?.university ||
    "";

  const isOwner = Boolean(
    isOwnerAccount(newEmail || "") ||
    isOwnerAccount(sessionUser?.email || "") ||
    profile?.role === "owner" ||
    profile?.role === "super_admin"
  );

  const userId = sessionUser?.id || profile?.id || "local-user";
  let activeSession = sessionUser;
  let authEmailNote = "";

  if (typeof sbClient !== "undefined" && sbClient && activeSession) {
    if (newEmail && newEmail !== String(activeSession.email || "").toLowerCase()) {
      const { data: authUpdated, error: authEmailErr } = await sbClient.auth.updateUser({
        email: newEmail
      });
      if (authEmailErr) {
        authEmailNote = " (تنبيه تحديث إيميل الدخول: " + authEmailErr.message + ")";
      } else {
        if (authUpdated?.user) {
          activeSession = authUpdated.user;
          setSessionUserSafe(authUpdated.user);
        }
        authEmailNote = " (تم طلب/تحديث البريد الإلكتروني للحساب؛ راجع بريدك إذا كان التأكيد مفعّلاً)";
      }
    }

    const dbPayload = {
      full_name: newName.slice(0, 120),
      username: newEmail || activeSession.email,
      email: newEmail || activeSession.email,
      university: detectedUni,
      university_name: detectedUni,
      stage,
      bio,
      avatar_url: avatarVal,
      role: isOwner ? "owner" : (profile?.role || "contributor"),
      is_active: true,
      is_suspended: false
    };

    const { data: updatedDbRow, error: dbErr } = await sbClient
      .from("profiles")
      .upsert({ id: activeSession.id, ...dbPayload }, { onConflict: "id" })
      .select()
      .maybeSingle();

    if (dbErr) {
      console.warn("Profile DB upsert warning:", dbErr.message);
    } else if (updatedDbRow) {
      Object.assign(dbPayload, updatedDbRow);
    }
  }

  const savedRecord = {
    ...(profile || {}),
    id: userId,
    full_name: newName,
    fullName: newName,
    email: newEmail || activeSession?.email || profile?.email || "",
    username: newEmail || activeSession?.email || profile?.username || "",
    university: detectedUni,
    university_name: detectedUni,
    stage,
    bio,
    avatar_url: avatarVal,
    avatar: avatarVal,
    role: isOwner ? "owner" : (profile?.role || "contributor"),
    is_active: true,
    is_suspended: false
  };

  if (typeof profAvatarBase64 !== "undefined") profAvatarBase64 = avatarVal;
  if (typeof window !== "undefined") window.profAvatarBase64 = avatarVal;

  saveLastProfilePatch({
    id: userId,
    full_name: savedRecord.full_name,
    fullName: savedRecord.fullName,
    email: savedRecord.email,
    username: savedRecord.username,
    university: savedRecord.university,
    university_name: savedRecord.university_name,
    stage: savedRecord.stage,
    bio: savedRecord.bio,
    avatar_url: savedRecord.avatar_url,
    avatar: savedRecord.avatar,
    role: savedRecord.role
  });

  setProfileSafe(savedRecord);
  syncMemberInLocalStores(userId, {
    fullName: savedRecord.full_name,
    full_name: savedRecord.full_name,
    email: savedRecord.email,
    username: savedRecord.username,
    stage: savedRecord.stage,
    bio: savedRecord.bio,
    avatar: savedRecord.avatar_url,
    avatar_url: savedRecord.avatar_url,
    university: savedRecord.university_name || savedRecord.university,
    university_name: savedRecord.university_name || savedRecord.university,
    role: savedRecord.role
  });

  if (typeof recordCloudActivity === "function") {
    try { await recordCloudActivity(`تحديث الملف الشخصي للعضو: ${newName}`); } catch (_) {}
  }

  showRedAlertBanner("");
  applyRolePermissions();
  renderProfileTab();
  showProfileSaveFeedback("تم حفظ الاسم والإيميل والصورة والبيانات بنجاح" + authEmailNote);
}

async function logoutCurrentUser() {
  showRedAlertBanner("");
  clearPersistedProfileOverride();
  if (typeof profAvatarBase64 !== "undefined") profAvatarBase64 = "";
  if (typeof window !== "undefined") window.profAvatarBase64 = "";

  if (typeof sbClient !== "undefined" && sbClient) {
    try {
      await sbClient.auth.signOut({ scope: "local" });
    } catch (_) {
      try { await sbClient.auth.signOut(); } catch (_) {}
    }
  }

  setSessionUserSafe(null);
  setProfileSafe(null);
  restoreTeamMembersIfMissing();

  const loginPass = document.getElementById("loginPasswordInput");
  if (loginPass) loginPass.value = "";

  if (typeof editingItemId !== "undefined") editingItemId = null;
  if (typeof closeBox === "function") {
    closeBox("drawerBackdrop");
    closeBox("accountModal");
  }
  applyRolePermissions();
  renderProfileTab();
  if (typeof renderTeamHub === "function") {
    try { renderTeamHub(); } catch (_) {}
  }
  if (typeof loadStore === "function" && typeof updateStatsAndCounters === "function") {
    const s = loadStore();
    updateStatsAndCounters(s);
    if (typeof renderDepartmentsGrid === "function") renderDepartmentsGrid(s);
  }
  showToast("تم تسجيل الخروج");
}

async function updateMemberRole(userId, newRole) {
  const allowed = await guardAction("canSuperAdmin", "تغيير رتبة الأعضاء متاح للمالك (Owner) فقط.");
  if (!allowed || typeof sbClient === "undefined" || !sbClient) return;

  const sessionUser = getSessionUserSafe();
  if (!userId || !isAllowedRoleKey(newRole)) {
    alert("دور غير صالح.");
    return;
  }
  if (sessionUser && userId === sessionUser.id && newRole !== "owner" && newRole !== "super_admin") {
    alert("لا يمكن خفض رتبة المالك لنفسه.");
    return;
  }
  const currentStore = typeof loadStore === "function" ? loadStore() : null;
  const membersList = Array.isArray(currentStore?.users) ? currentStore.users : (Array.isArray(db?.users) ? db.users : []);
  const targetMember = membersList.find((u) => String(u.id) === String(userId));
  const targetName = targetMember?.fullName || targetMember?.username || "عضو";

  if (targetMember && isOwnerAccount(targetMember.username || targetMember.email || "") && newRole !== "owner" && newRole !== "super_admin") {
    alert("لا يمكن تغيير صلاحيات حساب المالك (Owner).");
    return;
  }

  const { data: updatedRow, error } = await sbClient
    .from("profiles")
    .update({ role: newRole })
    .eq("id", userId)
    .select("id, role, is_active, is_suspended")
    .maybeSingle();

  if (error) {
    alert("تعذر تحديث الدور: " + error.message);
    restoreTeamMembersIfMissing();
    if (typeof renderTeamHub === "function") renderTeamHub();
    return;
  }

  if (!updatedRow) {
    alert("لم يتم تحديث الدور في قاعدة البيانات؛ تحقق من سياسات RLS على جدول profiles.");
    restoreTeamMembersIfMissing();
    if (typeof renderTeamHub === "function") renderTeamHub();
    return;
  }

  syncMemberInLocalStores(userId, {
    role: updatedRow.role,
    active: updatedRow.is_active !== false && !updatedRow.is_suspended,
    is_suspended: Boolean(updatedRow.is_suspended)
  });

  const roleLabel = ROLE_META[updatedRow.role]?.label || updatedRow.role;
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`تغيير دور ${targetName} إلى: ${roleLabel}`);
  }
  if (typeof renderTeamHub === "function") renderTeamHub();
  showToast(`تم حفظ دور ${targetName} (${roleLabel}) وتسجيله في النشاطات`);
}

async function toggleMemberActive(userId, currentActive) {
  const allowed = await guardAction("canSuperAdmin", "تفعيل أو إيقاف الحسابات متاح للمالك (Owner) فقط.");
  if (!allowed || typeof sbClient === "undefined" || !sbClient) return;

  const sessionUser = getSessionUserSafe();
  if (!userId) return;
  if (sessionUser && userId === sessionUser.id) {
    alert("لا يمكنك إيقاف حسابك الحالي.");
    return;
  }
  const currentStore = typeof loadStore === "function" ? loadStore() : null;
  const membersList = Array.isArray(currentStore?.users) ? currentStore.users : (Array.isArray(db?.users) ? db.users : []);
  const targetMember = membersList.find((u) => String(u.id) === String(userId));
  if (targetMember && isOwnerAccount(targetMember.username || targetMember.email || "")) {
    alert("لا يمكن إيقاف حساب المالك (Owner).");
    return;
  }

  const nextActive = !currentActive;
  const { data: updatedRow, error } = await sbClient
    .from("profiles")
    .update({ is_active: nextActive, is_suspended: !nextActive })
    .eq("id", userId)
    .select("id, role, is_active, is_suspended")
    .maybeSingle();

  if (error) {
    alert("تعذر تغيير حالة الحساب: " + error.message);
    restoreTeamMembersIfMissing();
    if (typeof renderTeamHub === "function") renderTeamHub();
    return;
  }

  if (!updatedRow) {
    alert("لم يتم تحديث حالة الحساب في قاعدة البيانات؛ تحقق من سياسات RLS على جدول profiles.");
    restoreTeamMembersIfMissing();
    if (typeof renderTeamHub === "function") renderTeamHub();
    return;
  }

  const isNowActive = updatedRow.is_active !== false && !updatedRow.is_suspended;
  syncMemberInLocalStores(userId, {
    active: isNowActive,
    is_suspended: !isNowActive,
    isSuspended: !isNowActive
  });

  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`${isNowActive ? "تفعيل" : "إيقاف"} حساب عضو`);
  }
  if (typeof renderTeamHub === "function") renderTeamHub();
  showToast(isNowActive ? "تم تفعيل الحساب" : "تم إيقاف الحساب");
}

function getSafeActorName() {
  const { sessionUser, profile } = resolveEffectiveProfileData();
  if (profile && profile.full_name) {
    return String(profile.full_name).trim().slice(0, 120);
  }
  if (sessionUser && sessionUser.email) {
    return String(sessionUser.email).trim().slice(0, 120);
  }
  return "الطالب";
}

async function safeRecordActivity(actionText) {
  const sessionUser = getSessionUserSafe();
  const cleanAction = String(actionText || "").trim().slice(0, 400);
  if (!cleanAction) return;
  const actor = getSafeActorName();
  const roleLabel = getEffectiveUserState().isOwner ? "المالك (Owner)" : (getEffectiveUserState().meta.label || "طالب");
  const timeStr = new Date().toLocaleString("ar-IQ");
  const newEntry = { id: "log-" + Date.now(), actor, role_label: roleLabel, roleLabel, action: cleanAction, time: timeStr };

  if (typeof loadStore === "function" && typeof saveLocalStore === "function") {
    const store = loadStore();
    if (store) {
      store.auditLog = Array.isArray(store.auditLog) ? store.auditLog : [];
      store.auditLog.unshift(newEntry);
      saveLocalStore(store);
    }
  }

  if (typeof db === "object" && db) {
    db.auditLog = Array.isArray(db.auditLog) ? db.auditLog : [];
    db.auditLog.unshift(newEntry);
    if (typeof saveLocal === "function") {
      try { saveLocal(); } catch (_) {}
    }
  }

  if (typeof sbClient !== "undefined" && sbClient && sessionUser) {
    const { error } = await sbClient.rpc("record_activity_log", {
      p_actor: actor,
      p_role_label: roleLabel,
      p_action: cleanAction
    });
    if (error) {
      console.warn("Activity RPC warning:", error.message);
    }
  }
}

async function recordCloudActivity(actionText) {
  return safeRecordActivity(actionText);
}

(function bindAvatarAndProfileObservers() {
  if (typeof document === "undefined") return;
  readPersistedProfileOverride();
  restoreTeamMembersIfMissing();

  const refreshVisuals = () => {
    restoreTeamMembersIfMissing();
    const patch = readPersistedProfileOverride();
    const prof = getProfileSafe();
    if (patch && (prof || patch.full_name || patch.avatar_url || patch.avatar)) {
      setProfileSafe(prof || patch);
    }
    const { sessionUser, profile } = resolveEffectiveProfileData();
    const effective = applySavedProfileOverride(profile || patch);
    renderAvatarBadge(document.getElementById("homeUserAvatar"), effective);
    renderAvatarBadge(document.getElementById("welcomeUserAvatar"), effective);

    const badge = document.getElementById("currentRoleBadge");
    if (badge) {
      const { isAuthenticated, isOwner, meta } = getEffectiveUserState();
      const name = effective?.full_name || sessionUser?.email || effective?.email || "";
      if (isAuthenticated && name && badge.textContent.includes("الطالب")) {
        badge.textContent = `${name} • ${isOwner ? "المالك (Owner)" : meta.label}`;
      }
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", refreshVisuals, { once: true });
  } else {
    refreshVisuals();
  }

  setInterval(refreshVisuals, 1200);
})();
