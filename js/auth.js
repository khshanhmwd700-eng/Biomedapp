let isPasswordRecoveryMode = false;

function openResetPasswordScreen() {
  isPasswordRecoveryMode = true;
  openAccountModal("recover");
  const resetBox = document.getElementById("resetPasswordBox");
  if (resetBox) resetBox.style.display = "block";
}

async function initAuthSession() {
  if (!sbClient) return;
  const { data } = await sbClient.auth.getSession();
  currentSessionUser = data?.session?.user || null;
  if (currentSessionUser) {
    currentProfile = await ensureUserProfile(currentSessionUser);
  }
  applyRolePermissions();

  sbClient.auth.onAuthStateChange(async (event, session) => {
    currentSessionUser = session?.user || null;
    if (currentSessionUser) {
      currentProfile = await ensureUserProfile(currentSessionUser);
    } else {
      currentProfile = null;
    }

    if (event === "PASSWORD_RECOVERY") {
      openResetPasswordScreen();
    }

    applyRolePermissions();
    await syncCloudNow();
  });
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
  const inputEl = document.getElementById("newRecoveredPasswordInput");
  const newPassword = (inputEl?.value || "").trim();
  if (!newPassword || newPassword.length < 6) {
    alert("يرجى إدخال كلمة مرور جديدة لا تقل عن 6 أحرف.");
    return;
  }
  if (!sbClient) return;

  const { data, error } = await sbClient.auth.updateUser({ password: newPassword });
  if (error) {
    alert("تعذر تحديث كلمة المرور: " + error.message);
    return;
  }

  if (inputEl) inputEl.value = "";
  isPasswordRecoveryMode = false;
  const resetBox = document.getElementById("resetPasswordBox");
  if (resetBox) resetBox.style.display = "none";

  if (data?.user) {
    currentSessionUser = data.user;
    currentProfile = await ensureUserProfile(data.user);
  }
  applyRolePermissions();
  await syncCloudNow();
  closeBox("accountModal");
  showToast("تم تحديث كلمة المرور وتسجيل دخولك بنجاح");
}
