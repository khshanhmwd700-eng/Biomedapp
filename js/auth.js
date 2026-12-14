let isPasswordRecoveryMode = false;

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

function openResetPasswordScreen() {
  isPasswordRecoveryMode = true;
  openAccountModal("recover");
  const resetBox = document.getElementById("resetPasswordBox");
  const requestBox = document.getElementById("recoverEmailRequestBox");
  if (resetBox) resetBox.style.display = "block";
  if (requestBox) requestBox.style.display = "none";
}

async function ensureUserProfile(user, extraFields) {
  if (!sbClient || !user) return null;
  const isOwnerEmail = (user.email || "").toLowerCase() === "khshanhmwd700@gmail.com";

  const { data: existing } = await sbClient
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (existing) {
    if (isOwnerEmail && (existing.role !== "super_admin" || existing.is_active === false)) {
      const { data: fixed } = await sbClient
        .from("profiles")
        .update({ role: "super_admin", is_active: true })
        .eq("id", user.id)
        .select()
        .single();
      return fixed || { ...existing, role: "super_admin", is_active: true };
    }
    return existing;
  }

  const { count } = await sbClient.from("profiles").select("*", { count: "exact", head: true });
  const assignedRole = (count === 0 || isOwnerEmail) ? "super_admin" : "contributor";

  const row = {
    id: user.id,
    full_name: extraFields?.fullName || user.user_metadata?.full_name || user.email.split("@")[0],
    username: user.email,
    stage: extraFields?.stage || "هندسة الطب الحياتي — المرحلة الثانية",
    bio: extraFields?.bio || "",
    avatar_url: extraFields?.avatar || "",
    role: assignedRole,
    is_active: true
  };
  const { data: created } = await sbClient.from("profiles").upsert(row).select().single();
  return created || row;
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
    }

    applyRolePermissions();
    if (!isPasswordRecoveryMode) {
      await syncCloudNow();
    }
  });
}

function renderAvatarBadge(el, profileObj) {
  if (!el) return;
  const name = profileObj?.full_name || currentSessionUser?.email || "ط";
  if (profileObj?.avatar_url) {
    el.innerHTML = `<img src="${profileObj.avatar_url}" alt="" style="width:100%; height:100%; border-radius:50%; object-fit:cover;" />`;
  } else {
    el.textContent = name.trim().charAt(0) || "ط";
  }
}

function applyRolePermissions() {
  const active = Boolean(currentSessionUser && currentProfile && currentProfile.is_active !== false);
  const rKey = active ? (currentProfile.role || "contributor") : "student";
  const meta = getRoleMeta(rKey);

  document.body.classList.toggle("is-logged-in", active);
  document.body.classList.toggle("can-edit-content", meta.canEditContent);
  document.body.classList.toggle("can-manage-depts", meta.canManageDepts);
  document.body.classList.toggle("can-review", meta.canReview);
  document.body.classList.toggle("can-super-admin", meta.canSuperAdmin);

  renderAvatarBadge(document.getElementById("homeUserAvatar"), active ? currentProfile : null);

  const badge = document.getElementById("currentRoleBadge");
  if (badge) {
    badge.textContent = active ? `${currentProfile.full_name} • ${meta.label}` : "الحساب: الطالب";
  }
  const drawerRole = document.getElementById("drawerRoleName");
  if (drawerRole) drawerRole.textContent = active ? `${currentProfile.full_name} (${meta.label})` : "الطالب";

  if (!meta.canEditContent) editingItemId = null;
  renderSmartWelcome();
  if (activeDeptKey && activeItemId) renderItemDetail(activeDeptKey, activeItemId);
  if (isPasswordRecoveryMode) {
    openResetPasswordScreen();
  }
}

function handleAvatarPick(e, mode) {
  const file = e.target.files?.[0];
  if (!file) return;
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
        regAvatarBase64 = dataUrl;
        document.getElementById("regAvatarPreview").textContent = "تم تجهيز الصورة الشخصية";
      } else {
        profAvatarBase64 = dataUrl;
        document.getElementById("profAvatarPreview").textContent = "تم تجهيز الصورة الجديدة";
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
  document.getElementById("modalActiveRoleLabel").textContent = active ? `${currentProfile.full_name} (${meta.label})` : "الطالب";
  document.getElementById("modalActiveRoleDesc").textContent = meta.desc;
  switchAccountTab(defaultTab || "login");
  document.getElementById("accountModal").classList.add("open");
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
  const email = (document.getElementById("loginUsernameInput").value || "").trim();
  const password = (document.getElementById("loginPasswordInput").value || "").trim();
  if (!email || !password) { alert("يرجى إدخال البريد الإلكتروني وكلمة المرور."); return; }
  if (!sbClient) { alert("خدمة قاعدة البيانات السحابية غير متاحة."); return; }

  const { data, error } = await sbClient.auth.signInWithPassword({ email, password });
  if (error) { alert("تعذر تسجيل الدخول: " + error.message); return; }

  currentSessionUser = data.user;
  currentProfile = await ensureUserProfile(data.user);
  if (currentProfile && currentProfile.is_active === false) {
    await sbClient.auth.signOut();
    alert("هذا الحساب موقوف حالياً.");
    return;
  }

  document.getElementById("loginPasswordInput").value = "";
  await recordCloudActivity(`تسجيل الدخول (${getRoleMeta(getActiveRoleKey()).label})`);
  applyRolePermissions();
  await syncCloudNow();
  closeBox("accountModal");
  showToast(`أهلاً بك ${getActorDisplayName()}`);
}

async function registerNewAccount() {
  const fullName = (document.getElementById("regFullNameInput").value || "").trim();
  const email = (document.getElementById("regUsernameInput").value || "").trim();
  const stage = (document.getElementById("regStageInput").value || "").trim();
  const password = (document.getElementById("regPasswordInput").value || "").trim();
  const bio = (document.getElementById("regBioInput").value || "").trim();

  if (!fullName || !email || !password) { alert("يرجى تعبئة الاسم الكامل والبريد الإلكتروني وكلمة المرور."); return; }
  if (!sbClient) { alert("خدمة قاعدة البيانات السحابية غير متاحة."); return; }

  const { data, error } = await sbClient.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } }
  });
  if (error) { alert("تعذر إنشاء الحساب: " + error.message); return; }

  if (data.user && data.session) {
    currentSessionUser = data.user;
    currentProfile = await ensureUserProfile(data.user, { fullName, stage, bio, avatar: regAvatarBase64 });
    regAvatarBase64 = "";
    await recordCloudActivity(`تسجيل حساب جديد للعضو: ${fullName}`);
    applyRolePermissions();
    await syncCloudNow();
    closeBox("accountModal");
    showToast("تم إنشاء الحساب وتسجيل الدخول بنجاح");
  } else {
    showToast("تم إرسال رابط تأكيد إلى بريدك الإلكتروني");
  }
}

async function recoverAccountPassword() {
  const email = (document.getElementById("recUsernameInput").value || "").trim();
  if (!email) {
    alert("يرجى إدخال البريد الإلكتروني المسجل.");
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
  await syncCloudNow();
  closeBox("accountModal");
  showToast(`تم تحديث كلمة المرور وتسجيل دخولك بنجاح (${getActorDisplayName()})`);
}

function renderProfileTab() {
  const box = document.getElementById("profileDetailsBox");
  profAvatarBase64 = currentProfile?.avatar_url || "";
  document.getElementById("profAvatarPreview").textContent = currentProfile?.avatar_url ? "توجد صورة شخصية مضافة" : "لا توجد صورة شخصية مضافة";
  if (!currentSessionUser || !currentProfile) {
    box.innerHTML = `<strong>وضع الطالب العام</strong><p>أنت تتصفح حالياً كطالب. يمكنك تسجيل الدخول أو إنشاء حساب جديد للانضمام إلى الفريق.</p>`;
    document.getElementById("profNameInput").value = "";
    document.getElementById("profStageInput").value = "";
    document.getElementById("profBioInput").value = "";
    return;
  }
  const meta = getRoleMeta(currentProfile.role);
  box.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px;">
      <div class="avatar-mini">${currentProfile.avatar_url ? `<img src="${currentProfile.avatar_url}" alt="" style="width:100%; height:100%; border-radius:50%; object-fit:cover;"/>` : escapeText((currentProfile.full_name || "ع").charAt(0))}</div>
      <div>
        <strong>${escapeText(currentProfile.full_name)} (${escapeText(currentProfile.username || currentSessionUser.email)})</strong>
        <p>الدور: <strong>${escapeText(meta.label)}</strong> • الحالة: ${currentProfile.is_active !== false ? "نشط" : "موقوف"}<br/>${escapeText(currentProfile.stage || "")} ${currentProfile.bio ? `• ${escapeText(currentProfile.bio)}` : ""}</p>
      </div>
    </div>
  `;
  document.getElementById("profNameInput").value = currentProfile.full_name || "";
  document.getElementById("profStageInput").value = currentProfile.stage || "";
  document.getElementById("profBioInput").value = currentProfile.bio || "";
}

async function saveProfileChanges() {
  if (!currentSessionUser || !sbClient) return;
  const newName = (document.getElementById("profNameInput").value || "").trim();
  if (!newName) return;
  const stage = (document.getElementById("profStageInput").value || "").trim();
  const bio = (document.getElementById("profBioInput").value || "").trim();

  const { data, error } = await sbClient
    .from("profiles")
    .update({ full_name: newName, stage, bio, avatar_url: profAvatarBase64 })
    .eq("id", currentSessionUser.id)
    .select()
    .single();

  if (error) { alert("تعذر حفظ الملف الشخصي: " + error.message); return; }
  currentProfile = data;
  await recordCloudActivity(`تحديث الملف الشخصي للعضو: ${newName}`);
  applyRolePermissions();
  await syncCloudNow();
  renderProfileTab();
  showToast("تم حفظ بيانات الملف الشخصي في السحابة");
}

async function logoutCurrentUser() {
  if (sbClient) await sbClient.auth.signOut();
  currentSessionUser = null;
  currentProfile = null;
  editingItemId = null;
  closeBox("drawerBackdrop");
  closeBox("accountModal");
  applyRolePermissions();
  showToast("تم تسجيل الخروج");
}

async function updateMemberRole(userId, newRole) {
  if (!canSuperAdmin() || !sbClient) return;
  const { error } = await sbClient.from("profiles").update({ role: newRole }).eq("id", userId);
  if (error) { alert("تعذر تحديث الدور: " + error.message); return; }
  await recordCloudActivity(`تغيير دور عضو إلى: ${getRoleMeta(newRole).label}`);
  await syncCloudNow();
  renderTeamHub();
  showToast("تم تحديث دور العضو في السحابة");
}

async function toggleMemberActive(userId, currentActive) {
  if (!canSuperAdmin() || !sbClient) return;
  const nextActive = !currentActive;
  const { error } = await sbClient.from("profiles").update({ is_active: nextActive }).eq("id", userId);
  if (error) { alert("تعذر تغيير حالة الحساب: " + error.message); return; }
  await recordCloudActivity(`${nextActive ? "تفعيل" : "إيقاف"} حساب عضو`);
  await syncCloudNow();
  renderTeamHub();
  showToast(nextActive ? "تم تفعيل الحساب" : "تم إيقاف الحساب");
}
