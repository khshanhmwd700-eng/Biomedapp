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
  if (profileObj?.university_name) return String(profileObj.university_name).trim();
  if (profileObj?.university) return String(profileObj.university).trim();
  const mail = userObj?.email || profileObj?.username || profileObj?.academic_email || "";
  return extractUniversityFromEmail(mail);
}

function hasUniversityEmail(userOrEmail) {
  const email = typeof userOrEmail === "string"
    ? userOrEmail
    : (userOrEmail?.email || currentSessionUser?.email || "");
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

function openResetPasswordScreen() {
  isPasswordRecoveryMode = true;
  openAccountModal("recover");
  const resetBox = document.getElementById("resetPasswordBox");
  const requestBox = document.getElementById("recoverEmailRequestBox");
  if (resetBox) resetBox.style.display = "block";
  if (requestBox) requestBox.style.display = "none";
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
  if (!sbClient || !user) return null;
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
      return fixed || { ...existing, ...updates, role: updates.role || safeRole };
    }
    return { ...existing, role: safeRole };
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
  return created || row;
}

async function syncProfileWithArabUniversityRpc(payload) {
  if (!sbClient || !currentSessionUser) {
    throw new Error("يجب تسجيل الدخول أولاً لربط الجامعة بحسابك.");
  }

  const cleanEmail = String(payload.academic_email || "").trim().toLowerCase();
  const domain = extractArabDomainFromEmail(cleanEmail);
  if (!domain) {
    throw new Error("يرجى إدخال بريد إلكتروني جامعي صحيح.");
  }

  const { data, error } = await sbClient.rpc("register_student_university", {
    p_user_id: currentSessionUser.id,
    p_academic_email: cleanEmail,
    p_university_name_ar: String(payload.university_name_ar || "").trim(),
    p_country_ar: String(payload.country_ar || "").trim(),
    p_governorate_ar: String(payload.governorate_ar || "").trim()
  });

  if (error) throw error;

  const uniName = data?.name_ar || String(payload.university_name_ar || "").trim();
  const countryAr = String(payload.country_ar || "").trim();
  const governorateAr = String(payload.governorate_ar || "").trim();

  await sbClient
    .from("profiles")
    .update({
      university: uniName,
      university_name: uniName,
      university_id: data?.id || null,
      academic_email: cleanEmail,
      country_ar: countryAr,
      governorate_ar: governorateAr
    })
    .eq("id", currentSessionUser.id);

  currentProfile = {
    ...(currentProfile || {}),
    university: uniName,
    university_name: uniName,
    university_id: data?.id || null,
    academic_email: cleanEmail,
    country_ar: countryAr,
    governorate_ar: governorateAr
  };

  syncMemberInLocalStores(currentSessionUser.id, {
    university: uniName,
    university_name: uniName,
    country_ar: countryAr,
    governorate_ar: governorateAr
  });

  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`ربط الحساب بجامعة: ${uniName} (${countryAr} - ${governorateAr})`);
  }

  applyRolePermissions();
  return data;
}

async function initAuthSession() {
  if (!sbClient) return;
  const recoveryFromUrl = hasRecoveryParamsInUrl();

  const { data } = await sbClient.auth.getSession();
  currentSessionUser = data?.session?.user || null;
  if (currentSessionUser) {
    currentProfile = await ensureUserProfile(currentSessionUser);
  }
  applyRolePermissions();

  if (recoveryFromUrl) {
    openResetPasswordScreen();
  }

  sbClient.auth.onAuthStateChange(async (event, session) => {
    currentSessionUser = session?.user || null;
    if (currentSessionUser) {
      currentProfile = await ensureUserProfile(currentSessionUser);
    } else {
      currentProfile = null;
    }

    if (event === "PASSWORD_RECOVERY" || hasRecoveryParamsInUrl()) {
      openResetPasswordScreen();
      return;
    }

    applyRolePermissions();
    if (!isPasswordRecoveryMode && typeof syncCloudNow === "function") {
      await syncCloudNow();
    }
  });
}

function renderAvatarBadge(el, profileObj) {
  if (!el) return;
  const name = profileObj?.full_name || currentSessionUser?.email || "ط";
  const avatar = profileObj?.avatar_url || "";
  if (avatar && (avatar.startsWith("data:image/") || /^https?:\/\//i.test(avatar))) {
    el.innerHTML = `<img src="${escapeText(avatar)}" alt="" style="width:100%; height:100%; border-radius:50%; object-fit:cover;" />`;
  } else {
    el.textContent = name.trim().charAt(0) || "ط";
  }
}

function applyRolePermissions() {
  const isSuspended = Boolean(currentProfile?.is_suspended);
  const active = Boolean(currentSessionUser && currentProfile && currentProfile.is_active !== false && !isSuspended);
  const rKey = active && isAllowedRoleKey(currentProfile.role) ? currentProfile.role : "student";
  const meta = getRoleMeta(rKey);
  const isUniUser = Boolean(currentSessionUser && hasUniversityEmail(currentSessionUser.email));
  const detectedUni = currentSessionUser
    ? getDetectedUniversityLabel(currentSessionUser, currentProfile)
    : "";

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

  renderAvatarBadge(document.getElementById("homeUserAvatar"), active ? currentProfile : null);

  const badge = document.getElementById("currentRoleBadge");
  if (badge) {
    badge.textContent = active ? `${currentProfile.full_name} • ${meta.label}` : "الحساب: الطالب";
  }
  const drawerRole = document.getElementById("drawerRoleName");
  if (drawerRole) drawerRole.textContent = active ? `${currentProfile.full_name} (${meta.label})` : "الطالب";

  if (!meta.canEditContent && typeof editingItemId !== "undefined") editingItemId = null;
  if (typeof renderSmartWelcome === "function") renderSmartWelcome();
  if (typeof activeDeptKey !== "undefined" && typeof activeItemId !== "undefined" && activeDeptKey && activeItemId && typeof renderItemDetail === "function") {
    renderItemDetail(activeDeptKey, activeItemId);
  }
  if (isPasswordRecoveryMode) {
    openResetPasswordScreen();
  }
}

function handleAvatarPick(e, mode) {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    alert("يرجى اختيار ملف صورة صالح.");
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    alert("حجم الصورة كبير جداً (الحد الأقصى 2 ميغابايت).");
    return;
  }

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
        const el = document.getElementById("profAvatarPreview");
        if (el) el.textContent = "تم تجهيز الصورة الجديدة";
      }
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function openAccountModal(defaultTab) {
  closeBox("drawerBackdrop");
  const active = Boolean(currentSessionUser && currentProfile);
  const meta = getRoleMeta(getActiveRoleKey());
  const roleLabelEl = document.getElementById("modalActiveRoleLabel");
  const roleDescEl = document.getElementById("modalActiveRoleDesc");
  if (roleLabelEl) roleLabelEl.textContent = active ? `${currentProfile.full_name} (${meta.label})` : "الطالب";
  if (roleDescEl) roleDescEl.textContent = meta.desc;
  switchAccountTab(defaultTab || "login");
  document.getElementById("accountModal")?.classList.add("open");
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
    alert("يرجى إدخال بريد إلكتروني صحيح وكلمة المرور.");
    return;
  }
  if (!sbClient) {
    alert("خدمة قاعدة البيانات السحابية غير متاحة.");
    return;
  }

  const { data, error } = await sbClient.auth.signInWithPassword({ email, password });
  if (error) {
    alert("تعذر تسجيل الدخول: " + error.message);
    return;
  }

  currentSessionUser = data.user;
  currentProfile = await ensureUserProfile(data.user);
  if (currentProfile && (currentProfile.is_active === false || currentProfile.is_suspended === true)) {
    await sbClient.auth.signOut();
    currentSessionUser = null;
    currentProfile = null;
    applyRolePermissions();
    alert("هذا الحساب موقوف حالياً.");
    return;
  }

  const passEl = document.getElementById("loginPasswordInput");
  if (passEl) passEl.value = "";
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`تسجيل الدخول (${getRoleMeta(getActiveRoleKey()).label})`);
  }
  applyRolePermissions();
  if (typeof syncCloudNow === "function") await syncCloudNow();
  closeBox("accountModal");
  showToast(`أهلاً بك ${getActorDisplayName()}`);
}

async function registerNewAccount() {
  const fullName = (document.getElementById("regFullNameInput")?.value || "").trim();
  const email = (document.getElementById("regUsernameInput")?.value || "").trim();
  const stage = (document.getElementById("regStageInput")?.value || "").trim();
  const password = (document.getElementById("regPasswordInput")?.value || "").trim();
  const bio = (document.getElementById("regBioInput")?.value || "").trim();

  if (!fullName || fullName.length < 2 || !isValidEmail(email) || password.length < 6) {
    alert("يرجى تعبئة الاسم الكامل، بريد إلكتروني صحيح، وكلمة مرور لا تقل عن 6 أحرف.");
    return;
  }
  if (!sbClient) {
    alert("خدمة قاعدة البيانات السحابية غير متاحة.");
    return;
  }

  const { data, error } = await sbClient.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } }
  });
  if (error) {
    alert("تعذر إنشاء الحساب: " + error.message);
    return;
  }

  if (data.user && data.session) {
    currentSessionUser = data.user;
    const avatarVal = typeof regAvatarBase64 !== "undefined" ? regAvatarBase64 : "";
    currentProfile = await ensureUserProfile(data.user, { fullName, stage, bio, avatar: avatarVal });
    if (typeof regAvatarBase64 !== "undefined") regAvatarBase64 = "";
    if (typeof recordCloudActivity === "function") {
      await recordCloudActivity(`تسجيل حساب جديد للعضو: ${fullName}`);
    }
    applyRolePermissions();
    if (typeof syncCloudNow === "function") await syncCloudNow();
    closeBox("accountModal");
    showToast("تم إنشاء الحساب وتسجيل الدخول بنجاح");
  } else {
    showToast("تم إرسال رابط تأكيد إلى بريدك الإلكتروني");
  }
}

async function recoverAccountPassword() {
  const email = (document.getElementById("recUsernameInput")?.value || "").trim();
  if (!isValidEmail(email)) {
    alert("يرجى إدخال بريد إلكتروني صحيح مسجل.");
    return;
  }
  if (!sbClient) return;

  const cleanRedirectUrl = `${window.location.origin}${window.location.pathname}`;
  const { error } = await sbClient.auth.resetPasswordForEmail(email, {
    redirectTo: cleanRedirectUrl
  });
  if (error) {
    alert("تعذر إرسال رابط الاستعادة: " + error.message);
    return;
  }
  showToast("تم إرسال رابط استعادة كلمة المرور إلى بريدك");
}

async function updateRecoveredPassword() {
  const passEl = document.getElementById("newRecoveredPasswordInput");
  const confirmEl = document.getElementById("confirmRecoveredPasswordInput");
  const newPassword = (passEl?.value || "").trim();
  const confirmPassword = (confirmEl?.value || "").trim();

  if (!newPassword || newPassword.length < 6) {
    alert("يرجى إدخال كلمة مرور جديدة لا تقل عن 6 أحرف.");
    return;
  }
  if (newPassword !== confirmPassword) {
    alert("كلمة المرور وتأكيدها غير متطابقين.");
    return;
  }
  if (!sbClient) return;

  const { data, error } = await sbClient.auth.updateUser({ password: newPassword });
  if (error) {
    alert("تعذر تحديث كلمة المرور: " + error.message);
    return;
  }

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
    currentSessionUser = data.user;
    currentProfile = await ensureUserProfile(data.user);
  }

  applyRolePermissions();
  if (typeof syncCloudNow === "function") await syncCloudNow();
  closeBox("accountModal");
  showToast(`تم تحديث كلمة المرور وتسجيل دخولك بنجاح (${getActorDisplayName()})`);
}

function renderProfileTab() {
  const box = document.getElementById("profileDetailsBox");
  if (!box) return;
  if (typeof profAvatarBase64 !== "undefined") profAvatarBase64 = currentProfile?.avatar_url || "";
  const avPrev = document.getElementById("profAvatarPreview");
  if (avPrev) avPrev.textContent = currentProfile?.avatar_url ? "توجد صورة شخصية مضافة" : "لا توجد صورة شخصية مضافة";

  const nameInp = document.getElementById("profNameInput");
  const stageInp = document.getElementById("profStageInput");
  const bioInp = document.getElementById("profBioInput");

  if (!currentSessionUser || !currentProfile) {
    box.innerHTML = `<strong>وضع الطالب العام</strong><p>أنت تتصفح حالياً كطالب. يمكنك تسجيل الدخول أو إنشاء حساب جديد للانضمام إلى الفريق.</p>`;
    if (nameInp) nameInp.value = "";
    if (stageInp) stageInp.value = "";
    if (bioInp) bioInp.value = "";
    return;
  }
  const meta = getRoleMeta(currentProfile.role);
  const uniLabel = getDetectedUniversityLabel(currentSessionUser, currentProfile);
  const locationParts = [currentProfile.country_ar, currentProfile.governorate_ar].filter(Boolean).join(" — ");
  const safeAvatar = currentProfile.avatar_url && (currentProfile.avatar_url.startsWith("data:image/") || /^https?:\/\//i.test(currentProfile.avatar_url))
    ? `<img src="${escapeText(currentProfile.avatar_url)}" alt="" style="width:100%; height:100%; border-radius:50%; object-fit:cover;"/>`
    : escapeText((currentProfile.full_name || "ع").charAt(0));

  box.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px;">
      <div class="avatar-mini">${safeAvatar}</div>
      <div>
        <strong>${escapeText(currentProfile.full_name)} (${escapeText(currentProfile.username || currentSessionUser.email)})</strong>
        <p>الدور: <strong>${escapeText(meta.label)}</strong> • الحالة: ${currentProfile.is_active !== false && !currentProfile.is_suspended ? "نشط" : "موقوف"}${uniLabel ? ` • الجامعة: <strong>${escapeText(uniLabel)}</strong>` : ""}${locationParts ? ` • ${escapeText(locationParts)}` : ""}<br/>${escapeText(currentProfile.stage || "")} ${currentProfile.bio ? `• ${escapeText(currentProfile.bio)}` : ""}</p>
      </div>
    </div>
  `;
  if (nameInp) nameInp.value = currentProfile.full_name || "";
  if (stageInp) stageInp.value = currentProfile.stage || "";
  if (bioInp) bioInp.value = currentProfile.bio || "";
}

async function saveProfileChanges() {
  if (!currentSessionUser || !sbClient) return;
  const newName = (document.getElementById("profNameInput")?.value || "").trim();
  if (!newName || newName.length < 2) {
    alert("يرجى إدخال اسم صحيح.");
    return;
  }
  const stage = (document.getElementById("profStageInput")?.value || "").trim().slice(0, 120);
  const bio = (document.getElementById("profBioInput")?.value || "").trim().slice(0, 300);
  const detectedUni = extractUniversityFromEmail(currentSessionUser.email || "") || currentProfile?.university_name || currentProfile?.university || "";
  const avatarVal = typeof profAvatarBase64 !== "undefined" ? profAvatarBase64 : (currentProfile?.avatar_url || "");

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
    .eq("id", currentSessionUser.id)
    .select()
    .single();

  if (error) {
    alert("تعذر حفظ الملف الشخصي: " + error.message);
    return;
  }
  currentProfile = data;
  syncMemberInLocalStores(currentSessionUser.id, {
    fullName: data.full_name,
    stage: data.stage,
    bio: data.bio,
    avatar: data.avatar_url,
    university: data.university_name || data.university
  });
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`تحديث الملف الشخصي للعضو: ${newName}`);
  }
  applyRolePermissions();
  if (typeof syncCloudNow === "function") await syncCloudNow();
  renderProfileTab();
  showToast("تم حفظ بيانات الملف الشخصي في السحابة");
}

async function logoutCurrentUser() {
  if (sbClient) await sbClient.auth.signOut();
  currentSessionUser = null;
  currentProfile = null;
  if (typeof editingItemId !== "undefined") editingItemId = null;
  closeBox("drawerBackdrop");
  closeBox("accountModal");
  applyRolePermissions();
  if (typeof loadStore === "function" && typeof updateStatsAndCounters === "function") {
    const s = loadStore();
    updateStatsAndCounters(s);
    if (typeof renderDepartmentsGrid === "function") renderDepartmentsGrid(s);
  }
  showToast("تم تسجيل الخروج");
}

async function updateMemberRole(userId, newRole) {
  if (!canSuperAdmin() || !sbClient) return;
  if (!userId || !isAllowedRoleKey(newRole)) {
    alert("دور غير صالح.");
    return;
  }
  if (currentSessionUser && userId === currentSessionUser.id && newRole !== "super_admin") {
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

  const roleLabel = getRoleMeta(updatedRow.role).label;
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`تغيير دور ${targetName} إلى: ${roleLabel}`);
  }
  if (typeof syncCloudNow === "function") await syncCloudNow();
  if (typeof renderTeamHub === "function") renderTeamHub();
  showToast(`تم حفظ دور ${targetName} (${roleLabel}) وتسجيله في النشاطات`);
}

async function toggleMemberActive(userId, currentActive) {
  if (!canSuperAdmin() || !sbClient) return;
  if (!userId) return;
  if (currentSessionUser && userId === currentSessionUser.id) {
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
    is_suspended: !isNowActive
  });

  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`${isNowActive ? "تفعيل" : "إيقاف"} حساب عضو`);
  }
  if (typeof syncCloudNow === "function") await syncCloudNow();
  if (typeof renderTeamHub === "function") renderTeamHub();
  showToast(isNowActive ? "تم تفعيل الحساب" : "تم إيقاف الحساب");
}

function getSafeActorName() {
  if (currentProfile && currentProfile.full_name) {
    return String(currentProfile.full_name).trim().slice(0, 120);
  }
  if (currentSessionUser && currentSessionUser.email) {
    return String(currentSessionUser.email).trim().slice(0, 120);
  }
  return "الطالب";
}

async function safeRecordActivity(actionText) {
  const cleanAction = String(actionText || "").trim().slice(0, 400);
  if (!cleanAction) return;
  const actor = getSafeActorName();
  const roleLabel = getRoleMeta(typeof getActiveRoleKey === "function" ? getActiveRoleKey() : "student").label;
  const timeStr = new Date().toLocaleString("ar-IQ");

  if (typeof db === "object" && db) {
    db.auditLog = Array.isArray(db.auditLog) ? db.auditLog : [];
    db.auditLog.unshift({ id: "log-" + Date.now(), actor, role_label: roleLabel, action: cleanAction, time: timeStr });
    if (typeof saveLocal === "function") {
      try { saveLocal(); } catch (_) {}
    }
  }

  if (sbClient && currentSessionUser) {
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
