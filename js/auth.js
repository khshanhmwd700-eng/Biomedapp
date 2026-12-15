/* ============================================================================
   موسوعة الطب الحياتي — المصادقة، الجامعات، الملف الشخصي، والصلاحيات
   File: js/auth.js
   ============================================================================ */

let isPasswordRecoveryMode = false;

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
  if (!patchObj || typeof patchObj !== "object") return;
  const prev =
    typeof window !== "undefined" && window.__lastSavedProfilePatch && typeof window.__lastSavedProfilePatch === "object"
      ? window.__lastSavedProfilePatch
      : {};
  if (typeof window !== "undefined") {
    window.__lastSavedProfilePatch = {
      ...prev,
      ...patchObj,
      avatar_url:
        patchObj.avatar_url !== undefined
          ? patchObj.avatar_url
          : (patchObj.avatar !== undefined ? patchObj.avatar : prev.avatar_url || ""),
      avatar:
        patchObj.avatar !== undefined
          ? patchObj.avatar
          : (patchObj.avatar_url !== undefined ? patchObj.avatar_url : prev.avatar || "")
    };
  }
}

function applySavedProfileOverride(profObj) {
  if (!profObj || typeof profObj !== "object") return profObj;
  const patch = typeof window !== "undefined" ? window.__lastSavedProfilePatch : null;
  if (!patch || typeof patch !== "object") return profObj;
  if (patch.id && profObj.id && String(patch.id) !== String(profObj.id)) return profObj;

  const merged = {
    ...profObj,
    full_name: patch.full_name || profObj.full_name,
    stage: patch.stage !== undefined ? patch.stage : profObj.stage,
    bio: patch.bio !== undefined ? patch.bio : profObj.bio,
    university: patch.university || profObj.university,
    university_name: patch.university_name || patch.university || profObj.university_name,
    university_id: patch.university_id !== undefined ? patch.university_id : profObj.university_id,
    academic_email: patch.academic_email || profObj.academic_email,
    country_ar: patch.country_ar !== undefined ? patch.country_ar : profObj.country_ar,
    governorate_ar: patch.governorate_ar !== undefined ? patch.governorate_ar : profObj.governorate_ar,
    avatar_url: patch.avatar_url || profObj.avatar_url || profObj.avatar || "",
    avatar: patch.avatar || patch.avatar_url || profObj.avatar || profObj.avatar_url || ""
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

  if (!profile && sessionUser && typeof loadStore === "function") {
    const store = loadStore();
    const users = Array.isArray(store?.users) ? store.users : [];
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
        role: matched.role || "student",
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
      profile = applySavedProfileOverride(profile);
      setProfileSafe(profile);
    }
  } else if (profile) {
    profile = applySavedProfileOverride(profile);
    if (!profile.avatar_url && profile.avatar) {
      profile = { ...profile, avatar_url: profile.avatar };
    }
  }

  return { sessionUser, profile };
}

/* ============================================================================
   فحص الرتب والصلاحيات في السكربت
   ============================================================================ */

function getEffectiveUserState() {
  const { sessionUser, profile } = resolveEffectiveProfileData();
  const isSuspended = Boolean(profile?.is_suspended || profile?.isSuspended || profile?.active === false);
  const isAuthenticated = Boolean(sessionUser && profile && profile.is_active !== false && !isSuspended);
  const roleMap = typeof ROLE_META === "object" && ROLE_META ? ROLE_META : {};
  const roleKey = isAuthenticated && roleMap[profile.role] ? profile.role : "student";
  const meta = roleMap[roleKey] || roleMap.student || {};

  return {
    user: sessionUser,
    profile,
    isAuthenticated,
    isSuspended,
    roleKey,
    meta
  };
}

function hasPermission(permissionName) {
  const { isAuthenticated, meta } = getEffectiveUserState();
  if (!isAuthenticated || !permissionName) return false;
  return Boolean(meta && meta[permissionName]);
}

function hasAnyRole(allowedRoles = []) {
  const { isAuthenticated, roleKey } = getEffectiveUserState();
  if (!isAuthenticated) return false;
  return Array.isArray(allowedRoles) && allowedRoles.includes(roleKey);
}

async function guardAction(permissionName, denyMessage = "لا تملك الصلاحية المطلوبة لتنفيذ هذا الإجراء.") {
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

  const { data: freshProfile, error: profErr } = await sbClient
    .from("profiles")
    .select("role, is_active, is_suspended")
    .eq("id", activeUser.id)
    .maybeSingle();

  if (profErr || !freshProfile) return false;
  if (freshProfile.is_active === false || freshProfile.is_suspended === true) return false;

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
  const profTab = document.getElementById("accTabProfile") || document.querySelector("#accountModal .modal-body");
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
  const mail = userObj?.email || effectiveProf?.username || effectiveProf?.academic_email || "";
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
  if (!userId || !patch || typeof patch !== "object") return;
  if (typeof loadStore === "function" && typeof saveLocalStore === "function") {
    const store = loadStore();
    if (store && Array.isArray(store.users)) {
      store.users = store.users.map((u) => (String(u.id) === String(userId) ? { ...u, ...patch } : u));
      saveLocalStore(store);
    }
  }
  if (typeof db === "object" && db && Array.isArray(db.users)) {
    db.users = db.users.map((u) => (String(u.id) === String(userId) ? { ...u, ...patch } : u));
    if (typeof saveLocal === "function") {
      try { saveLocal(); } catch (_) {}
    }
  }
}

async function ensureUserProfile(user, extraFields) {
  if (typeof sbClient === "undefined" || !sbClient || !user) return null;
  const ownerEmail = (typeof OWNER_EMAIL === "string" ? OWNER_EMAIL : "khshanhmwd700@gmail.com").toLowerCase();
  const isOwnerEmail = (user.email || "").toLowerCase() === ownerEmail;
  const detectedUni = String(extraFields?.university || "").trim() || extractUniversityFromEmail(user.email || "");

  const { data: existing, error: fetchErr } = await sbClient
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (fetchErr) {
    console.warn("Profile fetch warning:", fetchErr.message);
    showRedAlertBanner("تعذر قراءة بيانات الملف الشخصي من قاعدة البيانات: " + fetchErr.message);
  }

  if (existing) {
    const safeRole = isAllowedRoleKey(existing.role) ? existing.role : "contributor";
    const updates = {};
    if (isOwnerEmail && (safeRole !== "super_admin" || existing.is_active === false || existing.is_suspended === true)) {
      updates.role = "super_admin";
      updates.is_active = true;
      updates.is_suspended = false;
    }
    const currentUni = existing.university_name || existing.university || "";
    if (detectedUni && currentUni !== detectedUni) {
      updates.university = detectedUni;
      updates.university_name = detectedUni;
    }
    if (extraFields?.countryAr && !existing.country_ar) {
      updates.country_ar = String(extraFields.countryAr).trim().slice(0, 100);
    }
    if (extraFields?.governorateAr && !existing.governorate_ar) {
      updates.governorate_ar = String(extraFields.governorateAr).trim().slice(0, 100);
    }

    if (Object.keys(updates).length) {
      const { data: fixed } = await sbClient
        .from("profiles")
        .update(updates)
        .eq("id", user.id)
        .select()
        .single();
      return applySavedProfileOverride(fixed || { ...existing, ...updates, role: updates.role || safeRole });
    }
    return applySavedProfileOverride({ ...existing, role: safeRole });
  }

  const assignedRole = isOwnerEmail ? "super_admin" : "contributor";

  const row = {
    id: user.id,
    full_name: String(extraFields?.fullName || user.user_metadata?.full_name || user.email.split("@")[0]).slice(0, 120),
    username: user.email,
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
  if (typeof sbClient === "undefined" || !sbClient || !sessionUser) {
    throw new Error("يجب تسجيل الدخول أولاً لربط الجامعة بحسابك.");
  }

  const cleanEmail = String(
    payload.academic_email ||
    payload.email ||
    document.getElementById("uniAcademicEmailInput")?.value ||
    document.getElementById("academicEmailInput")?.value ||
    sessionUser.email ||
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

  let rpcData = null;
  const { data, error } = await sbClient.rpc("register_student_university", {
    p_user_id: sessionUser.id,
    p_academic_email: cleanEmail,
    p_university_name_ar: uniNameInput,
    p_country_ar: countryAr,
    p_governorate_ar: governorateAr
  });

  if (error) {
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
      const { data: insertedUni, error: insErr } = await sbClient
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

      if (insErr) {
        throw new Error(error.message || insErr.message);
      }
      rpcData = insertedUni || {
        name_ar: uniNameInput,
        email_domain: domain,
        country_ar: countryAr,
        governorate_ar: governorateAr
      };
    }
  } else {
    rpcData = data;
  }

  const uniName = rpcData?.name_ar || uniNameInput;

  const { data: updatedProfRow } = await sbClient
    .from("profiles")
    .update({
      university: uniName,
      university_name: uniName,
      university_id: rpcData?.id || null,
      academic_email: cleanEmail,
      country_ar: countryAr,
      governorate_ar: governorateAr
    })
    .eq("id", sessionUser.id)
    .select()
    .maybeSingle();

  const uniPatch = {
    id: sessionUser.id,
    university: uniName,
    university_name: uniName,
    university_id: rpcData?.id || null,
    academic_email: cleanEmail,
    country_ar: countryAr,
    governorate_ar: governorateAr
  };
  saveLastProfilePatch(uniPatch);

  const updatedProfile = {
    ...(getProfileSafe() || {}),
    ...(updatedProfRow || {}),
    ...uniPatch
  };
  setProfileSafe(updatedProfile);

  syncMemberInLocalStores(sessionUser.id, {
    university: uniName,
    university_name: uniName,
    university_id: rpcData?.id || null,
    academic_email: cleanEmail,
    country_ar: countryAr,
    governorate_ar: governorateAr
  });

  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`ربط الحساب بجامعة: ${uniName} (${countryAr} - ${governorateAr})`);
  }

  applyRolePermissions();
  renderProfileTab();
  return rpcData;
}

async function initAuthSession() {
  if (typeof sbClient === "undefined" || !sbClient) {
    showRedAlertBanner("تعذر الاتصال بقاعدة البيانات السحابية.");
    applyRolePermissions();
    return;
  }
  const recoveryFromUrl = hasRecoveryParamsInUrl();

  const { data } = await sbClient.auth.getSession();
  const sessionUser = data?.session?.user || null;
  setSessionUserSafe(sessionUser);

  if (sessionUser) {
    const prof = await ensureUserProfile(sessionUser);
    setProfileSafe(prof);
  }
  applyRolePermissions();
  renderProfileTab();

  if (recoveryFromUrl) {
    openResetPasswordScreen();
  }

  sbClient.auth.onAuthStateChange(async (event, session) => {
    const nextUser = session?.user || null;
    setSessionUserSafe(nextUser);
    if (nextUser) {
      const prof = await ensureUserProfile(nextUser);
      setProfileSafe(prof);
    } else {
      setProfileSafe(null);
    }

    if (event === "PASSWORD_RECOVERY" || hasRecoveryParamsInUrl()) {
      openResetPasswordScreen();
      return;
    }

    applyRolePermissions();
    renderProfileTab();
    if (!isPasswordRecoveryMode && typeof syncCloudNow === "function") {
      await syncCloudNow();
      applyRolePermissions();
    }
  });
}

function renderAvatarBadge(el, profileObj) {
  if (!el) return;
  const sessionUser = getSessionUserSafe();
  const effective = applySavedProfileOverride(profileObj) || {};
  const name =
    effective?.full_name ||
    effective?.fullName ||
    sessionUser?.user_metadata?.full_name ||
    sessionUser?.email ||
    "ط";
  const avatar = effective?.avatar_url || effective?.avatar || "";

  if (avatar && (String(avatar).startsWith("data:image/") || /^https?:\/\//i.test(String(avatar)))) {
    el.innerHTML = `<img src="${escapeText(avatar)}" alt="" style="width:100%; height:100%; border-radius:50%; object-fit:cover; display:block;" />`;
  } else {
    el.textContent = String(name).trim().charAt(0) || "ط";
  }
}

function applyRolePermissions() {
  const { sessionUser, profile } = resolveEffectiveProfileData();
  const { isAuthenticated: active, roleKey: rKey, meta } = getEffectiveUserState();

  if (profile) {
    setProfileSafe(profile);
  }

  const isUniUser = Boolean(
    sessionUser && (hasUniversityEmail(sessionUser.email) || getDetectedUniversityLabel(sessionUser, profile))
  );
  const detectedUni = sessionUser ? getDetectedUniversityLabel(sessionUser, profile) : "";

  document.body.classList.toggle("is-logged-in", active);
  document.body.classList.toggle("can-edit-content", Boolean(meta.canEditContent));
  document.body.classList.toggle("can-manage-depts", Boolean(meta.canManageDepts));
  document.body.classList.toggle("can-review", Boolean(meta.canReview));
  document.body.classList.toggle("can-super-admin", Boolean(meta.canSuperAdmin));
  document.body.classList.toggle("has-uni-email", isUniUser);

  ["requestRankBtn", "drawerRequestRankBtn", "profileRequestRankBtn"].forEach((btnId) => {
    const b = document.getElementById(btnId);
    if (b) b.style.display = isUniUser ? "inline-flex" : "none";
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

  const effectiveProfile = profile
    ? profile
    : sessionUser
      ? applySavedProfileOverride({
          id: sessionUser.id,
          full_name: sessionUser.user_metadata?.full_name || sessionUser.email,
          avatar_url: ""
        })
      : null;

  renderAvatarBadge(document.getElementById("homeUserAvatar"), effectiveProfile);
  renderAvatarBadge(document.getElementById("welcomeUserAvatar"), effectiveProfile);

  const labelName = profile?.full_name || sessionUser?.user_metadata?.full_name || sessionUser?.email || "الطالب";
  const badge = document.getElementById("currentRoleBadge");
  if (badge) {
    badge.textContent = active ? `${labelName} • ${meta.label}` : "الحساب: الطالب";
  }

  const drawerRole = document.getElementById("drawerRoleName");
  if (drawerRole) {
    drawerRole.textContent = active ? `${labelName} (${meta.label})` : "الطالب";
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
  if (file.size > 2 * 1024 * 1024) {
    showRedAlertBanner("حجم الصورة كبير جداً (الحد الأقصى 2 ميغابايت).");
    alert("حجم الصورة كبير جداً (الحد الأقصى 2 ميغابايت).");
    return;
  }

  showRedAlertBanner("");
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      c.getContext("2d").drawImage(img, 0, 0, 128, 128);
      const dataUrl = c.toDataURL("image/jpeg", 0.65);
      if (mode === "reg") {
        if (typeof regAvatarBase64 !== "undefined") regAvatarBase64 = dataUrl;
        const el = document.getElementById("regAvatarPreview");
        if (el) el.textContent = "تم تجهيز الصورة الشخصية";
      } else {
        if (typeof profAvatarBase64 !== "undefined") profAvatarBase64 = dataUrl;
        if (typeof window !== "undefined") window.profAvatarBase64 = dataUrl;
        const el = document.getElementById("profAvatarPreview");
        if (el) el.textContent = "تم تجهيز الصورة الجديدة";
      }
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function openAccountModal(defaultTab) {
  if (typeof closeBox === "function") closeBox("drawerBackdrop");
  const { sessionUser, profile } = resolveEffectiveProfileData();
  const active = Boolean(sessionUser && profile);
  const { meta } = getEffectiveUserState();
  const roleLabelEl = document.getElementById("modalActiveRoleLabel");
  const roleDescEl = document.getElementById("modalActiveRoleDesc");
  if (roleLabelEl) roleLabelEl.textContent = active ? `${profile.full_name} (${meta.label})` : "الطالب";
  if (roleDescEl) roleDescEl.textContent = meta.desc || "";
  const targetTab = defaultTab || (active ? "profile" : "login");
  switchAccountTab(targetTab);
  document.getElementById("accountModal")?.classList.add("open");
  if (!sessionUser) {
    showRedAlertBanner("لم يتم العثور على جلسة دخول فعالة في هذا المتصفح؛ سجّل الدخول لتظهر بيانات ملفك وتتمكن من الحفظ.");
  } else if (!profile) {
    showRedAlertBanner("تم تسجيل الدخول ولكن لم يكتمل جلب صف الملف الشخصي؛ تحقق من ربط الحساب في قاعدة البيانات.");
  } else {
    showRedAlertBanner("");
  }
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
  if (error) {
    showRedAlertBanner("تعذر تسجيل الدخول: " + error.message);
    alert("تعذر تسجيل الدخول: " + error.message);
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
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`تسجيل الدخول (${getEffectiveUserState().meta.label})`);
  }
  applyRolePermissions();
  renderProfileTab();
  if (typeof syncCloudNow === "function") await syncCloudNow();
  applyRolePermissions();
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
    const avatarVal = typeof regAvatarBase64 !== "undefined" ? regAvatarBase64 : "";
    const prof = await ensureUserProfile(data.user, { fullName, stage, bio, avatar: avatarVal });
    setProfileSafe(prof);
    if (typeof regAvatarBase64 !== "undefined") regAvatarBase64 = "";
    if (typeof recordCloudActivity === "function") {
      await recordCloudActivity(`تسجيل حساب جديد للعضو: ${fullName}`);
    }
    applyRolePermissions();
    renderProfileTab();
    if (typeof syncCloudNow === "function") await syncCloudNow();
    applyRolePermissions();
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

  applyRolePermissions();
  renderProfileTab();
  if (typeof syncCloudNow === "function") await syncCloudNow();
  if (typeof closeBox === "function") closeBox("accountModal");
  showToast(`تم تحديث كلمة المرور وتسجيل دخولك بنجاح (${typeof getActorDisplayName === "function" ? getActorDisplayName() : "عضو"})`);
}

function renderProfileTab() {
  const box = document.getElementById("profileDetailsBox");
  if (!box) return;
  const { sessionUser, profile } = resolveEffectiveProfileData();

  const currentAvatar = profile?.avatar_url || profile?.avatar || "";
  if (typeof profAvatarBase64 !== "undefined") profAvatarBase64 = currentAvatar;
  if (typeof window !== "undefined") window.profAvatarBase64 = currentAvatar;
  const avPrev = document.getElementById("profAvatarPreview");
  if (avPrev) avPrev.textContent = currentAvatar ? "توجد صورة شخصية مضافة" : "لا توجد صورة شخصية مضافة";

  const nameInp = document.getElementById("profNameInput");
  const stageInp = document.getElementById("profStageInput");
  const bioInp = document.getElementById("profBioInput");

  if (!sessionUser || !profile) {
    box.innerHTML = `<strong>وضع الطالب العام</strong><p>أنت تتصفح حالياً كطالب. يمكنك تسجيل الدخول أو إنشاء حساب جديد للانضمام إلى الفريق.</p>`;
    if (nameInp) nameInp.value = "";
    if (stageInp) stageInp.value = "";
    if (bioInp) bioInp.value = "";
    return;
  }
  const displayName = profile.full_name || sessionUser.user_metadata?.full_name || sessionUser.email || "عضو";
  const displayStage = profile.stage || "";
  const displayBio = profile.bio || "";
  const meta = ROLE_META[profile.role] || ROLE_META.student;
  const uniLabel = getDetectedUniversityLabel(sessionUser, profile);
  const locationParts = [profile.country_ar, profile.governorate_ar].filter(Boolean).join(" — ");
  const safeAvatar = currentAvatar && (currentAvatar.startsWith("data:image/") || /^https?:\/\//i.test(currentAvatar))
    ? `<img src="${escapeText(currentAvatar)}" alt="" style="width:100%; height:100%; border-radius:50%; object-fit:cover;"/>`
    : escapeText(displayName.charAt(0));

  box.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px;">
      <div class="avatar-mini">${safeAvatar}</div>
      <div>
        <strong>${escapeText(displayName)} (${escapeText(profile.username || sessionUser.email)})</strong>
        <p>الدور: <strong>${escapeText(meta.label)}</strong> • الحالة: ${profile.is_active !== false && !profile.is_suspended ? "نشط" : "موقوف"}${uniLabel ? ` • الجامعة: <strong>${escapeText(uniLabel)}</strong>` : ""}${locationParts ? ` • ${escapeText(locationParts)}` : ""}<br/>${escapeText(displayStage)} ${displayBio ? `• ${escapeText(displayBio)}` : ""}</p>
      </div>
    </div>
  `;
  if (nameInp) nameInp.value = displayName;
  if (stageInp) stageInp.value = displayStage;
  if (bioInp) bioInp.value = displayBio;
}

async function saveProfileChanges() {
  const { sessionUser, profile } = resolveEffectiveProfileData();
  if (!sessionUser || typeof sbClient === "undefined" || !sbClient) {
    showProfileSaveFeedback("لا يمكن الحفظ لأن جلسة تسجيل الدخول غير مفعلة أو قاعدة البيانات غير متصلة.", true);
    return;
  }
  const newName = (document.getElementById("profNameInput")?.value || "").trim();
  if (!newName || newName.length < 2) {
    showProfileSaveFeedback("يرجى إدخال اسم صحيح لا يقل عن حرفين.", true);
    return;
  }
  const stage = (document.getElementById("profStageInput")?.value || "").trim().slice(0, 120);
  const bio = (document.getElementById("profBioInput")?.value || "").trim().slice(0, 300);
  const detectedUni = extractUniversityFromEmail(sessionUser.email || "") || profile?.university_name || profile?.university || "";
  const pickedAvatar =
    (typeof profAvatarBase64 !== "undefined" && profAvatarBase64) ||
    (typeof window !== "undefined" && window.profAvatarBase64) ||
    "";
  const avatarVal = pickedAvatar || profile?.avatar_url || profile?.avatar || "";

  const { data, error } = await sbClient
    .from("profiles")
    .update({
      full_name: newName.slice(0, 120),
      university: detectedUni,
      university_name: detectedUni,
      stage,
      bio,
      avatar_url: avatarVal
    })
    .eq("id", sessionUser.id)
    .select()
    .maybeSingle();

  if (error) {
    showProfileSaveFeedback("تعذر حفظ الملف الشخصي: " + error.message, true);
    return;
  }
  if (!data) {
    showProfileSaveFeedback("لم يتم تحديث الصف في قاعدة البيانات؛ تحقق من تطابق معرف الحساب مع جدول profiles.", true);
    return;
  }

  showRedAlertBanner("");
  const savedRecord = {
    ...data,
    full_name: data.full_name || newName,
    university: data.university_name || data.university || detectedUni,
    university_name: data.university_name || data.university || detectedUni,
    stage: data.stage !== undefined ? data.stage : stage,
    bio: data.bio !== undefined ? data.bio : bio,
    avatar_url: data.avatar_url || avatarVal,
    avatar: data.avatar_url || avatarVal
  };

  saveLastProfilePatch({
    id: sessionUser.id,
    full_name: savedRecord.full_name,
    university: savedRecord.university,
    university_name: savedRecord.university_name,
    stage: savedRecord.stage,
    bio: savedRecord.bio,
    avatar_url: savedRecord.avatar_url,
    avatar: savedRecord.avatar
  });

  setProfileSafe(savedRecord);
  syncMemberInLocalStores(sessionUser.id, {
    fullName: savedRecord.full_name,
    full_name: savedRecord.full_name,
    stage: savedRecord.stage,
    bio: savedRecord.bio,
    avatar: savedRecord.avatar_url,
    avatar_url: savedRecord.avatar_url,
    university: savedRecord.university_name || savedRecord.university,
    university_name: savedRecord.university_name || savedRecord.university
  });
  if (typeof recordCloudActivity === "function") {
    try { await recordCloudActivity(`تحديث الملف الشخصي للعضو: ${newName}`); } catch (_) {}
  }
  applyRolePermissions();
  renderProfileTab();
  showProfileSaveFeedback("تم حفظ بيانات الملف الشخصي بنجاح");
  if (typeof syncCloudNow === "function") {
    try {
      await syncCloudNow();
      setProfileSafe(applySavedProfileOverride(getProfileSafe() || savedRecord));
      applyRolePermissions();
      renderProfileTab();
    } catch (_) {}
  }
}

async function logoutCurrentUser() {
  showRedAlertBanner("");
  if (typeof window !== "undefined") window.__lastSavedProfilePatch = null;
  if (typeof sbClient !== "undefined" && sbClient) await sbClient.auth.signOut();
  setSessionUserSafe(null);
  setProfileSafe(null);
  if (typeof editingItemId !== "undefined") editingItemId = null;
  if (typeof closeBox === "function") {
    closeBox("drawerBackdrop");
    closeBox("accountModal");
  }
  applyRolePermissions();
  renderProfileTab();
  if (typeof loadStore === "function" && typeof updateStatsAndCounters === "function") {
    const s = loadStore();
    updateStatsAndCounters(s);
    if (typeof renderDepartmentsGrid === "function") renderDepartmentsGrid(s);
  }
  showToast("تم تسجيل الخروج");
}

async function updateMemberRole(userId, newRole) {
  const allowed = await guardAction("canSuperAdmin", "تغيير رتبة الأعضاء متاح للمدير الرئيسي فقط.");
  if (!allowed || typeof sbClient === "undefined" || !sbClient) return;

  const sessionUser = getSessionUserSafe();
  if (!userId || !isAllowedRoleKey(newRole)) {
    alert("دور غير صالح.");
    return;
  }
  if (sessionUser && userId === sessionUser.id && newRole !== "super_admin") {
    alert("لا يمكن خفض رتبة المدير الرئيسي لنفسه.");
    return;
  }
  const ownerEmail = (typeof OWNER_EMAIL === "string" ? OWNER_EMAIL : "khshanhmwd700@gmail.com").toLowerCase();
  const currentStore = typeof loadStore === "function" ? loadStore() : null;
  const membersList = Array.isArray(currentStore?.users) ? currentStore.users : (Array.isArray(db?.users) ? db.users : []);
  const targetMember = membersList.find((u) => String(u.id) === String(userId));
  const targetName = targetMember?.fullName || targetMember?.username || "عضو";

  if (targetMember && (targetMember.username || "").toLowerCase() === ownerEmail && newRole !== "super_admin") {
    alert("لا يمكن تغيير صلاحيات حساب المدير الرئيسي (Owner).");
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
    if (typeof syncCloudNow === "function") await syncCloudNow();
    if (typeof renderTeamHub === "function") renderTeamHub();
    return;
  }

  if (!updatedRow) {
    alert("لم يتم تحديث الدور في قاعدة البيانات؛ تحقق من سياسات RLS على جدول profiles.");
    if (typeof syncCloudNow === "function") await syncCloudNow();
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
  if (typeof syncCloudNow === "function") await syncCloudNow();
  if (typeof renderTeamHub === "function") renderTeamHub();
  showToast(`تم حفظ دور ${targetName} (${roleLabel}) وتسجيله في النشاطات`);
}

async function toggleMemberActive(userId, currentActive) {
  const allowed = await guardAction("canSuperAdmin", "تفعيل أو إيقاف الحسابات متاح للمدير الرئيسي فقط.");
  if (!allowed || typeof sbClient === "undefined" || !sbClient) return;

  const sessionUser = getSessionUserSafe();
  if (!userId) return;
  if (sessionUser && userId === sessionUser.id) {
    alert("لا يمكنك إيقاف حسابك الحالي.");
    return;
  }
  const ownerEmail = (typeof OWNER_EMAIL === "string" ? OWNER_EMAIL : "khshanhmwd700@gmail.com").toLowerCase();
  const currentStore = typeof loadStore === "function" ? loadStore() : null;
  const membersList = Array.isArray(currentStore?.users) ? currentStore.users : (Array.isArray(db?.users) ? db.users : []);
  const targetMember = membersList.find((u) => String(u.id) === String(userId));
  if (targetMember && (targetMember.username || "").toLowerCase() === ownerEmail) {
    alert("لا يمكن إيقاف حساب المدير الرئيسي (Owner).");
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
    if (typeof syncCloudNow === "function") await syncCloudNow();
    if (typeof renderTeamHub === "function") renderTeamHub();
    return;
  }

  if (!updatedRow) {
    alert("لم يتم تحديث حالة الحساب في قاعدة البيانات؛ تحقق من سياسات RLS على جدول profiles.");
    if (typeof syncCloudNow === "function") await syncCloudNow();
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
  if (typeof syncCloudNow === "function") await syncCloudNow();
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
  const roleLabel = getEffectiveUserState().meta.label || "طالب";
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
