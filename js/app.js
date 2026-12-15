/* ============================================================================
   موسوعة الطب الحياتي — إدارة الرتب، المفضلة، التقدم، الفريق، والتهيئة
   File: js/app.js
   ============================================================================ */

const REQUESTABLE_ROLES = ["contributor", "reviewer", "editor", "content_manager"];
const RED_BANNER_MAX_VIEWS = 3; // يمكنك ضبطها إلى 2 أو 3
const VAPID_PUBLIC_KEY = ""; // ضع مفتاح VAPID العام هنا عند تفعيل Web Push الخارجي
const DEFAULT_TELEGRAM_URL = typeof TELEGRAM_CHANNEL_URL !== "undefined" ? TELEGRAM_CHANNEL_URL : "https://t.me/Biomedapp1";

let isAppInitialized = false;

function safeAppEscapeText(str) {
  if (typeof escapeText === "function") return escapeText(str);
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeJsAttr(str) {
  return String(str || "")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isActionAllowed(flagName, fallbackFn) {
  if (typeof hasPermission === "function") {
    return hasPermission(flagName);
  }
  return typeof fallbackFn === "function" ? Boolean(fallbackFn()) : false;
}

async function ensureActionAllowed(flagName, fallbackFn, denyMessage) {
  if (typeof guardAction === "function") {
    const ok = await guardAction(flagName, denyMessage);
    if (ok) return true;
  }
  return typeof fallbackFn === "function" ? Boolean(fallbackFn()) : false;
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
  if (typeof applyRolePermissions === "function") {
    applyRolePermissions();
  }
}

function openRankRequestModal() {
  const sessionUser =
    (typeof currentSessionUser !== "undefined" && currentSessionUser) ||
    (typeof window !== "undefined" && window.currentSessionUser) ||
    null;
  const profile =
    (typeof currentProfile !== "undefined" && currentProfile) ||
    (typeof window !== "undefined" && window.currentProfile) ||
    null;

  if (!sessionUser) {
    showToast("يرجى تسجيل الدخول أولاً لطلب رتبة في الفريق");
    if (typeof openAccountModal === "function") openAccountModal("login");
    return;
  }
  const isUni = typeof hasUniversityEmail === "function"
    ? (hasUniversityEmail(sessionUser.email) || Boolean(profile?.university_name || profile?.university))
    : true;
  if (!isUni) {
    showToast("طلب الرتبة متاح لحسابات الإيميل الجامعي المعتمد أو المرتبطة بجامعة");
    return;
  }
  const uni = typeof extractUniversityFromEmail === "function"
    ? (extractUniversityFromEmail(sessionUser.email) || profile?.university_name || profile?.university || "")
    : (profile?.university_name || profile?.university || "");
  const uniEl = document.getElementById("rankRequestUniDisplay");
  if (uniEl) {
    uniEl.textContent = `الجامعة المستخرجة: ${uni || "جامعة معتمدة"}`;
  }
  document.getElementById("rankRequestModal")?.classList.add("open");
}

async function submitRankRequest() {
  const sessionUser =
    (typeof currentSessionUser !== "undefined" && currentSessionUser) ||
    (typeof window !== "undefined" && window.currentSessionUser) ||
    null;
  const profile =
    (typeof currentProfile !== "undefined" && currentProfile) ||
    (typeof window !== "undefined" && window.currentProfile) ||
    null;

  if (typeof sbClient === "undefined" || !sbClient || !sessionUser) {
    showToast("تعذر إرسال الطلب؛ تحقق من تسجيل الدخول والاتصال");
    return;
  }
  const isUni = typeof hasUniversityEmail === "function"
    ? (hasUniversityEmail(sessionUser.email) || Boolean(profile?.university_name || profile?.university))
    : true;
  if (!isUni) {
    showToast("هذا الحساب ليس إيميل جامعي");
    return;
  }

  const chosenRole = document.getElementById("rankRoleSelect")?.value || "contributor";
  if (!REQUESTABLE_ROLES.includes(chosenRole)) {
    showToast("الرتبة المختارة غير مسموحة");
    return;
  }

  const note = (document.getElementById("rankNoteInput")?.value || "").trim().slice(0, 400);
  const uni = typeof extractUniversityFromEmail === "function"
    ? (extractUniversityFromEmail(sessionUser.email) || profile?.university_name || profile?.university || "جامعة")
    : (profile?.university_name || profile?.university || "جامعة");
  const fullName = typeof getActorDisplayName === "function"
    ? getActorDisplayName()
    : (profile?.full_name || sessionUser.email || "عضو");
  const reqId = "rank-" + Date.now();

  const { error } = await sbClient.from("rank_requests").insert({
    id: reqId,
    user_id: sessionUser.id,
    full_name: fullName,
    email: sessionUser.email,
    university: uni,
    requested_role: chosenRole,
    note,
    status: "pending"
  });

  if (error) {
    showToast("تعذر إرسال طلب الرتبة: " + error.message);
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
  const isSuper = isActionAllowed("canSuperAdmin", typeof canSuperAdmin === "function" ? canSuperAdmin : null);
  if (!isSuper || typeof sbClient === "undefined" || !sbClient) {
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
        <strong>${safeAppEscapeText(r.full_name)} — ${safeAppEscapeText(r.university)}</strong>
        <p style="margin:4px 0;">الإيميل الجامعي: <strong>${safeAppEscapeText(r.email)}</strong> • الرتبة المطلوبة: <strong>${safeAppEscapeText(roleLabel)}</strong></p>
        ${r.note ? `<p style="font-size:0.84rem; color:var(--text-muted);">ملاحظة: ${safeAppEscapeText(r.note)}</p>` : ""}
        <div style="display:flex; gap:8px; margin-top:8px;">
          <button type="button" class="themed-btn" style="padding:5px 10px;" onclick="decideRankRequest('${escapeJsAttr(r.id)}', '${escapeJsAttr(r.user_id)}', '${escapeJsAttr(r.requested_role)}', 'approved')">موافقة ومنح الرتبة</button>
          <button type="button" class="danger-btn" onclick="decideRankRequest('${escapeJsAttr(r.id)}', '${escapeJsAttr(r.user_id)}', '${escapeJsAttr(r.requested_role)}', 'rejected')">رفض</button>
        </div>
      </div>
    `;
  }).join("");
}

async function decideRankRequest(reqId, targetUserId, requestedRole, decision) {
  const allowed = await ensureActionAllowed(
    "canSuperAdmin",
    typeof canSuperAdmin === "function" ? canSuperAdmin : null,
    "اعتماد أو رفض طلبات الرتبة متاح للمدير الرئيسي فقط."
  );
  if (!allowed || typeof sbClient === "undefined" || !sbClient) return;
  const reviewer = typeof getActorDisplayName === "function" ? getActorDisplayName() : "المدير الرئيسي";

  if (decision === "approved") {
    const { error: profErr } = await sbClient
      .from("profiles")
      .update({ role: requestedRole, is_active: true, is_suspended: false })
      .eq("id", targetUserId);

    if (profErr) {
      showToast("تعذر ترقية العضو: " + profErr.message);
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
    showToast("تعذر تحديث حالة الطلب: " + reqErr.message);
    return;
  }

  if (decision === "approved" && typeof syncMemberInLocalStores === "function") {
    syncMemberInLocalStores(targetUserId, {
      role: requestedRole,
      active: true,
      is_active: true,
      is_suspended: false,
      isSuspended: false
    });
  }

  if (typeof recordCloudActivity === "function") {
    const roleLabel = typeof getRoleMeta === "function" ? getRoleMeta(requestedRole).label : requestedRole;
    await recordCloudActivity(`${decision === "approved" ? "الموافقة على" : "رفض"} طلب رتبة (${roleLabel})`);
  }

  if (typeof syncCloudNow === "function") await syncCloudNow();
  await renderAdminRankRequests("adminRankRequestsBox");
  renderTeamHub();
  showToast(decision === "approved" ? "تم منح الرتبة للعضو بنجاح" : "تم رفض طلب الرتبة");
}

function showToast(msg) {
  const el = document.getElementById("toastBanner");
  if (!el) {
    alert(String(msg || ""));
    return;
  }
  el.textContent = String(msg || "");
  el.style.zIndex = "99999";
  el.classList.add("show");
  if (typeof toastTimer !== "undefined") {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
  } else {
    setTimeout(() => el.classList.remove("show"), 2800);
  }
}

// ----------------------------------------------------------------------------
// إشعارات الجهاز (Device Push / Service Worker / Browser Notification)
// ----------------------------------------------------------------------------
async function requestDeviceNotificationPermission() {
  if (typeof Notification === "undefined") return "unsupported";
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  try {
    return await Notification.requestPermission();
  } catch (_) {
    return "default";
  }
}

async function deliverNotificationToDevice(titleText, bodyText, repeatCount = 1) {
  const safeTitle = String(titleText || "موسوعة الطب الحياتي");
  const safeBody = String(bodyText || "");
  const count = Math.min(5, Math.max(1, Number(repeatCount) || 1));

  if (typeof Notification !== "undefined") {
    let perm = Notification.permission;
    if (perm === "default") {
      perm = await requestDeviceNotificationPermission();
    }

    if (perm === "granted") {
      try {
        const reg = await navigator.serviceWorker?.getRegistration?.();
        for (let i = 0; i < count; i++) {
          if (reg && typeof reg.showNotification === "function") {
            await reg.showNotification(safeTitle, {
              body: safeBody,
              icon: "./icons/icon-192.png",
              badge: "./icons/icon-192.png",
              vibrate: [180, 90, 180],
              tag: `biomed-device-notif-${Date.now()}-${i}`
            });
          } else {
            new Notification(safeTitle, { body: safeBody, icon: "./icons/icon-192.png" });
          }
        }
        return true;
      } catch (_) {}
    }
  }

  // إشعار فوري داخل الجهاز/الشاشة في حال حظر إشعارات النظام
  let alertBar = document.getElementById("devicePushAlertBanner");
  if (!alertBar) {
    alertBar = document.createElement("div");
    alertBar.id = "devicePushAlertBanner";
    alertBar.style.cssText = [
      "position:fixed",
      "top:14px",
      "left:14px",
      "right:14px",
      "max-width:540px",
      "margin:0 auto",
      "z-index:99998",
      "background:#1e1b4b",
      "color:#ffffff",
      "border:2px solid #8b5cf6",
      "border-radius:14px",
      "padding:12px 14px",
      "box-shadow:0 12px 30px rgba(0,0,0,0.28)",
      "font-size:0.86rem",
      "line-height:1.5"
    ].join(";");
    document.body.appendChild(alertBar);
  }

  alertBar.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
      <div>
        <div style="font-weight:800; color:#ddd6fe; margin-bottom:2px;">🔔 ${safeAppEscapeText(safeTitle)}</div>
        <div>${safeAppEscapeText(safeBody)}</div>
      </div>
      <button type="button" onclick="this.parentElement.parentElement.style.display='none'" style="background:rgba(255,255,255,0.14); color:#fff; border:none; border-radius:8px; padding:3px 8px; cursor:pointer; font-size:0.78rem;">✕</button>
    </div>
  `;
  alertBar.style.display = "block";
  clearTimeout(window.__devicePushBannerTimer);
  window.__devicePushBannerTimer = setTimeout(() => {
    if (alertBar) alertBar.style.display = "none";
  }, 5500);
  return false;
}

// ----------------------------------------------------------------------------
// إشعار أحمر للمستخدمين الجدد لتحفيزهم على المشاركة، الانضمام، طلب الرتب، تطوير الموسوعة، وقناة التليغرام
// ----------------------------------------------------------------------------
function isNewOrGuestUser() {
  const sessionUser =
    (typeof currentSessionUser !== "undefined" && currentSessionUser) ||
    (typeof window !== "undefined" && window.currentSessionUser) ||
    null;
  const profile =
    (typeof currentProfile !== "undefined" && currentProfile) ||
    (typeof window !== "undefined" && window.currentProfile) ||
    null;

  if (!sessionUser || !profile) return true;
  if (profile.role === "student" || profile.role === "contributor") return true;
  if (!profile.university_name && !profile.university) return true;
  return false;
}

function dismissNewUserRedAlert() {
  try {
    const key = typeof NEW_USER_BANNER_DISMISSED_KEY !== "undefined"
      ? NEW_USER_BANNER_DISMISSED_KEY
      : "biomedapp_new_user_red_alert_dismissed_v1";
    localStorage.setItem(key, "1");
  } catch (_) {}
  const el = document.getElementById("newUserRedPromoBanner");
  if (el) el.style.display = "none";
}

function renderNewUserRedAlertBanner() {
  const dismissedKey = typeof NEW_USER_BANNER_DISMISSED_KEY !== "undefined"
    ? NEW_USER_BANNER_DISMISSED_KEY
    : "biomedapp_new_user_red_alert_dismissed_v1";
  let isDismissed = false;
  try {
    isDismissed = localStorage.getItem(dismissedKey) === "1";
  } catch (_) {}

  const existing = document.getElementById("newUserRedPromoBanner");
  if (!isNewOrGuestUser() || isDismissed) {
    if (existing) existing.style.display = "none";
    return;
  }

  let banner = existing;
  if (!banner) {
    banner = document.createElement("div");
    banner.id = "newUserRedPromoBanner";
    banner.style.cssText = [
      "background:linear-gradient(135deg,#991b1b 0%,#dc2626 100%)",
      "color:#ffffff",
      "border:2px solid #fca5a5",
      "border-radius:14px",
      "padding:12px 14px",
      "margin:10px auto",
      "max-width:1120px",
      "box-shadow:0 10px 24px rgba(220,38,38,0.28)",
      "font-size:0.86rem",
      "line-height:1.6"
    ].join(";");

    const homeSection = document.getElementById("homeSection");
    if (homeSection && homeSection.parentNode) {
      homeSection.parentNode.insertBefore(banner, homeSection);
    } else {
      document.body.prepend(banner);
    }
  }

  banner.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap;">
      <div style="flex:1; min-width:250px;">
        <div style="font-weight:900; font-size:0.94rem; margin-bottom:4px;">
          🚨 أهلاً بك في موسوعة الطب الحياتي! كن جزءاً من صناعة المحتوى الطبي الهندسي
        </div>
        <div style="color:#fee2e2; font-size:0.83rem;">
          انضم إلى فريق العمل، اطلب رتبتك الأكاديمية، ساهم في تطوير الموسوعة والأجهزة والمصطلحات، وتابع آخر التحديثات والمشاريع على قناة التليغرام الرسمية.
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
          <button type="button" onclick="if(typeof openAccountModal==='function')openAccountModal('register');" style="background:#ffffff; color:#991b1b; border:none; border-radius:9px; padding:6px 12px; font-weight:800; font-size:0.78rem; cursor:pointer;">انضم للفريق الآن</button>
          <button type="button" onclick="openRankRequestModal();" style="background:#7f1d1d; color:#ffffff; border:1px solid #fecaca; border-radius:9px; padding:6px 12px; font-weight:800; font-size:0.78rem; cursor:pointer;">طلب رتبة</button>
          <button type="button" onclick="openTeamHub();" style="background:rgba(255,255,255,0.16); color:#ffffff; border:1px solid rgba(255,255,255,0.45); border-radius:9px; padding:6px 12px; font-weight:800; font-size:0.78rem; cursor:pointer;">تطوير الموسوعة والفريق</button>
          <a href="${safeAppEscapeText(DEFAULT_TELEGRAM_URL)}" target="_blank" rel="noopener noreferrer" style="background:#0284c7; color:#ffffff; border:1px solid #bae6fd; border-radius:9px; padding:6px 12px; font-weight:800; font-size:0.78rem; text-decoration:none; display:inline-flex; align-items:center; gap:4px;">📢 قناة التليغرام</a>
        </div>
      </div>
      <button type="button" onclick="dismissNewUserRedAlert();" title="إخفاء" style="background:rgba(0,0,0,0.25); color:#ffffff; border:1px solid rgba(255,255,255,0.35); border-radius:8px; padding:4px 9px; font-size:0.78rem; font-weight:700; cursor:pointer;">إخفاء ✕</button>
    </div>
  `;
  banner.style.display = "block";
}

// ----------------------------------------------------------------------------
// إرسال إشعار / تبليغ عام للأعضاء + إشعار محلي / Web Push آمن
// ----------------------------------------------------------------------------
function openBroadcastModal() {
  closeBox("drawerBackdrop");
  requestDeviceNotificationPermission().catch(() => {});
  document.getElementById("broadcastModal")?.classList.add("open");
}

async function sendBroadcastNotification(payloadOrTitle, bodyArg, repeatArg) {
  const isObj = payloadOrTitle && typeof payloadOrTitle === "object";
  const title = String(
    isObj
      ? (payloadOrTitle.title || document.getElementById("broadcastTitleInput")?.value || "")
      : (payloadOrTitle || document.getElementById("broadcastTitleInput")?.value || "")
  ).trim().slice(0, 140);

  const message = String(
    isObj
      ? (payloadOrTitle.message || payloadOrTitle.body || document.getElementById("broadcastBodyInput")?.value || "")
      : (bodyArg || document.getElementById("broadcastBodyInput")?.value || "")
  ).trim().slice(0, 500);

  const repeatCount = Math.min(
    5,
    Math.max(
      1,
      Number(
        isObj
          ? (payloadOrTitle.repeat || document.getElementById("broadcastRepeatSelect")?.value || 1)
          : (repeatArg || document.getElementById("broadcastRepeatSelect")?.value || 1)
      ) || 1
    )
  );

  if (!title && !message) {
    showToast("يرجى كتابة عنوان أو نص التبليغ أولاً");
    return false;
  }

  const finalTitle = title || "تبليغ موسوعة الطب الحياتي";
  const finalBody = message || "تم نشر تحديث جديد للأعضاء.";
  const actorName = typeof getActorDisplayName === "function" ? getActorDisplayName() : "الإدارة";

  await deliverNotificationToDevice(finalTitle, finalBody, repeatCount);

  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إرسال تبليغ عام (${finalTitle}): ${finalBody} (${actorName})`);
  }

  const tEl = document.getElementById("broadcastTitleInput");
  const bEl = document.getElementById("broadcastBodyInput");
  if (tEl) tEl.value = "";
  if (bEl) bEl.value = "";
  closeBox("broadcastModal");
  showToast("تم إرسال التبليغ إلى الجهاز وتسجيله بنجاح");
  return true;
}

window.openBroadcastModal = openBroadcastModal;
window.sendBroadcastNotification = sendBroadcastNotification;
window.deliverNotificationToDevice = deliverNotificationToDevice;
window.dismissNewUserRedAlert = dismissNewUserRedAlert;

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
  const dk = typeof activeDeptKey !== "undefined" ? activeDeptKey : null;
  const iid = typeof activeItemId !== "undefined" ? activeItemId : null;
  if (dk && iid && typeof renderItemDetail === "function") {
    renderItemDetail(dk, iid);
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
              <strong>${safeAppEscapeText(f.title || "بدون عنوان")}</strong>
              <div style="font-size:0.78rem; color:var(--text-muted);">${safeAppEscapeText(f.type || "مفضلة")}${f.updatedAt ? ` • ${safeAppEscapeText(f.updatedAt)}` : ""}</div>
            </div>
            <div style="display:flex; gap:6px;">
              ${f.deptKey ? `<button type="button" class="themed-btn" style="padding:4px 9px; font-size:0.76rem;" onclick="closeBox('favoritesModal'); jumpToDevice('${escapeJsAttr(f.deptKey)}', '${safeId}');">فتح</button>` : ""}
              <button type="button" class="danger-btn" style="padding:4px 9px; font-size:0.76rem;" onclick="removeFavoriteById('${safeId}')">حذف</button>
            </div>
          </div>
          <div style="display:flex; gap:6px; margin-top:8px;">
            <input id="${inputId}" type="text" value="${safeAppEscapeText(f.note || "")}" placeholder="أضف أو عدّل ملاحظتك..." style="flex:1; padding:6px 9px; border-radius:8px; border:1px solid var(--card-border); font-size:0.82rem;" />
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
  const effectiveState = typeof getEffectiveUserState === "function" ? getEffectiveUserState() : null;
  const sessionUser =
    effectiveState?.user ||
    (typeof currentSessionUser !== "undefined" && currentSessionUser) ||
    (typeof window !== "undefined" && window.currentSessionUser) ||
    null;
  const profile =
    effectiveState?.profile ||
    (typeof currentProfile !== "undefined" && currentProfile) ||
    (typeof window !== "undefined" && window.currentProfile) ||
    null;
  const isSuspended = Boolean(effectiveState?.isSuspended ?? profile?.is_suspended);
  const active = Boolean(effectiveState ? effectiveState.isAuthenticated : (sessionUser && profile && profile.is_active !== false && !isSuspended));
  const roleKey = effectiveState?.roleKey || (typeof getActiveRoleKey === "function" ? getActiveRoleKey() : (active && profile?.role ? profile.role : "student"));
  const roleLabel = effectiveState?.meta?.label || (typeof getRoleMeta === "function" ? getRoleMeta(roleKey).label : (active ? "عضو" : "الطالب"));
  const displayName = active
    ? (profile.full_name || sessionUser.user_metadata?.full_name || sessionUser.email || "عضو")
    : sessionUser
      ? (profile?.full_name || sessionUser.user_metadata?.full_name || sessionUser.email || "")
      : "";

  if (titleEl) {
    titleEl.textContent = active
      ? `أهلاً بك ${displayName} (${roleLabel}) 👋`
      : displayName
        ? `أهلاً بك ${displayName} 👋`
        : "أهلاً بك في موسوعة الطب الحياتي 👋";
  }

  if (typeof renderAvatarBadge === "function") {
    const avatarPayload = active
      ? profile
      : sessionUser
        ? { full_name: displayName, avatar_url: profile?.avatar_url || "" }
        : null;
    renderAvatarBadge(document.getElementById("homeUserAvatar"), avatarPayload);
    renderAvatarBadge(document.getElementById("welcomeUserAvatar"), avatarPayload);
  }

  const key = typeof RECENT_KEY !== "undefined" ? RECENT_KEY : "biomed_recent_v25";
  try {
    const recent = readJsonStorageArray(key);
    if (subEl) {
      if (recent.length) {
        subEl.innerHTML =
          "آخر ما شاهدته: " +
          recent
            .map(
              (r) =>
                `<a href="#" onclick="jumpToDevice('${escapeJsAttr(r.deptKey)}','${escapeJsAttr(r.itemId)}'); return false;" style="color:var(--accent-dark); font-weight:700;">${safeAppEscapeText(r.title)}</a>`
            )
            .join(" • ");
      } else {
        subEl.textContent = "لم تشاهد أي موضوع علمي بعد.";
      }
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
  if (typeof quizIndex !== "undefined") quizIndex = 0;
  if (typeof quizScore !== "undefined") quizScore = 0;
  if (typeof quizAnswered !== "undefined") quizAnswered = false;
  renderQuickQuiz();
  document.getElementById("quickQuizModal")?.classList.add("open");
}

function renderQuickQuiz() {
  const pool = buildQuizPool(typeof loadStore === "function" ? loadStore() : null);
  const body = document.getElementById("quickQuizBody");
  if (!body) return;
  const qIdx = typeof quizIndex !== "undefined" ? quizIndex : 0;
  const qScore = typeof quizScore !== "undefined" ? quizScore : 0;
  const qAns = typeof quizAnswered !== "undefined" ? quizAnswered : false;

  if (qIdx >= pool.length) {
    body.innerHTML = `<div class="spec-item"><strong>أحسنت! أكملت جولة المراجعة السريعة 🎉</strong><p>نتيجتك: ${qScore} من ${pool.length}</p></div><div style="display:flex; gap:8px; justify-content:flex-end; margin-top:10px;"><button type="button" class="themed-btn" onclick="openQuickQuizModal()">إعادة المحاولة</button><button type="button" class="themed-btn" onclick="closeBox('quickQuizModal')">إغلاق</button></div>`;
    return;
  }
  const cur = pool[qIdx];
  body.innerHTML = `
    <div style="font-size:0.78rem; color:var(--accent-dark); font-weight:700; margin-bottom:6px;">السؤال ${qIdx + 1} من ${pool.length} • الموضوع: ${safeAppEscapeText(cur.device)}</div>
    <div class="spec-item"><strong>السؤال:</strong><p>${safeAppEscapeText(cur.q)}</p></div>
    ${qAns ? `<div class="spec-item" style="background:#f0fdf4; border-right-color:var(--success);"><strong>الإجابة النموذجية:</strong><p>${safeAppEscapeText(cur.a)}</p></div>` : ""}
    <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:flex-end; margin-top:10px;">
      ${
        !qAns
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
            `<div class="spec-item"><p>${safeAppEscapeText(n.text)}</p><div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;"><span style="font-size:0.74rem; color:var(--text-muted);">${safeAppEscapeText(n.time)}</span><button type="button" class="danger-btn" onclick="deleteStudentNote('${escapeJsAttr(n.id)}')">حذف</button></div></div>`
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
            `<div class="item-title-card" style="margin:0; padding:10px 12px;" onclick="${m.action}"><div><strong style="font-size:0.88rem; display:block;">${safeAppEscapeText(m.title)}</strong><span style="font-size:0.75rem; color:var(--accent-dark);">${safeAppEscapeText(m.type)}</span></div><span class="open-badge">فتح ←</span></div>`
        )
        .join("")
    : `<div class="spec-item"><p style="color:var(--text-muted);">لا توجد نتائج مطابقة لـ "${safeAppEscapeText(rawQuery)}".</p></div>`;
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
      return `<button type="button" class="rel-link-btn linked" onclick="jumpToDevice('${escapeJsAttr(foundDev.deptKey)}', '${escapeJsAttr(foundDev.item.id)}')">${safeAppEscapeText(tok)} ← جهاز</button>`;
    }
    const foundTerm = (store.dictionary || []).find(
      (t) => (t.en || "").toLowerCase() === low || (t.ar || "").toLowerCase() === low
    );
    if (foundTerm) {
      return `<button type="button" class="rel-link-btn linked" onclick="openDictionarySection('${escapeJsAttr(foundTerm.en)}')">${safeAppEscapeText(tok)} ← قاموس</button>`;
    }
    return `<button type="button" class="rel-link-btn" onclick="openDictionarySection('${escapeJsAttr(tok)}')">${safeAppEscapeText(tok)} 🔍</button>`;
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
  if (typeof activeDeptKey !== "undefined") activeDeptKey = null;
  if (typeof activeItemId !== "undefined") activeItemId = null;
  if (typeof editingItemId !== "undefined") editingItemId = null;
  closeBox("drawerBackdrop");
  hideAllSections();
  const home = document.getElementById("homeSection");
  if (home) home.style.display = "flex";
  if (typeof applyRolePermissions === "function") {
    applyRolePermissions();
  } else {
    renderSmartWelcome();
  }
  renderNewUserRedAlertBanner();
  if (typeof renderDepartmentsGrid === "function") {
    renderDepartmentsGrid();
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function openTeamHub() {
  closeBox("drawerBackdrop");
  hideAllSections();
  const hub = document.getElementById("teamHubSection");
  if (hub) hub.style.display = "block";
  renderTeamHub();
  if (typeof syncCloudNow === "function") {
    await syncCloudNow();
    if (typeof applyRolePermissions === "function") applyRolePermissions();
    renderTeamHub();
  }
}

async function saveMemberRoleFromRow(userId, selectId) {
  const allowed = await ensureActionAllowed(
    "canSuperAdmin",
    typeof canSuperAdmin === "function" ? canSuperAdmin : null,
    "تغيير رتبة الأعضاء متاح للمدير الرئيسي فقط."
  );
  if (!allowed) return;
  const sel = document.getElementById(selectId);
  if (!sel) return;
  if (typeof updateMemberRole === "function") {
    await updateMemberRole(userId, sel.value);
  }
}

async function toggleMemberSuspension(userId, currentlySuspended) {
  const allowed = await ensureActionAllowed(
    "canSuperAdmin",
    typeof canSuperAdmin === "function" ? canSuperAdmin : null,
    "تفعيل أو إيقاف الحسابات متاح للمدير الرئيسي فقط."
  );
  if (!allowed || typeof sbClient === "undefined" || !sbClient || !userId) return;

  const nextSuspended = !Boolean(currentlySuspended);

  const { error } = await sbClient
    .from("profiles")
    .update({
      is_suspended: nextSuspended,
      is_active: !nextSuspended
    })
    .eq("id", userId);

  if (error) {
    showToast("تعذر تحديث حالة الحساب: " + error.message);
    return;
  }

  if (typeof syncMemberInLocalStores === "function") {
    syncMemberInLocalStores(userId, {
      is_suspended: nextSuspended,
      isSuspended: nextSuspended,
      active: !nextSuspended,
      is_active: !nextSuspended
    });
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
      target.is_active = !nextSuspended;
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
  const isSuper = isActionAllowed("canSuperAdmin", typeof canSuperAdmin === "function" ? canSuperAdmin : null);
  const roleNow = typeof getActiveRoleKey === "function"
    ? getActiveRoleKey()
    : (typeof getEffectiveUserState === "function" ? getEffectiveUserState().roleKey : "student");
  const canManage = isActionAllowed("canManageDepts", typeof canManageDepts === "function" ? canManageDepts : null);
  const canSeeMembers = isSuper || roleNow === "content_manager" || canManage;

  if (isSuper && typeof renderAdminRankRequests === "function") {
    renderAdminRankRequests("adminRankRequestsBox");
  }

  const membersBox = document.getElementById("teamMembersBox");
  if (membersBox) {
    if (!canSeeMembers) {
      membersBox.innerHTML = `<div class="spec-item"><p style="color:var(--text-muted);">قائمة أعضاء الفريق وصلاحياتهم تظهر للمدير الرئيسي ومدير المحتوى فقط.</p></div>`;
    } else {
      const roleMapObj = typeof ROLE_META === "object" && ROLE_META ? ROLE_META : {};
      membersBox.innerHTML = (store.users || []).length
        ? (store.users || [])
            .map((u, idx) => {
              const memberName = u.fullName || u.full_name || u.username || u.email || "عضو";
              const memberUser = u.username || u.email || "";
              const isSuspended = Boolean(u.is_suspended ?? u.isSuspended ?? (u.active === false) ?? (u.is_active === false));
              const isActive = !isSuspended;
              const selectId = `roleSelect_${idx}`;
              const roleOptions = Object.keys(roleMapObj)
                .map((rk) => `<option value="${rk}" ${u.role === rk ? "selected" : ""}>${safeAppEscapeText(roleMapObj[rk].label)}</option>`)
                .join("");
              const avSrc = u.avatar || u.avatar_url || "";
              const safeAvatar =
                avSrc && (String(avSrc).startsWith("data:image/") || /^https?:\/\//i.test(String(avSrc)))
                  ? `<img src="${safeAppEscapeText(avSrc)}" alt="" style="width:100%; height:100%; border-radius:50%; object-fit:cover;"/>`
                  : safeAppEscapeText(String(memberName).charAt(0));
              const roleLabel = typeof getRoleMeta === "function" ? getRoleMeta(u.role).label : (roleMapObj[u.role]?.label || u.role);

              return `
                <div class="spec-item">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                    <div style="display:flex; align-items:center; gap:10px;">
                      <div class="avatar-mini">${safeAvatar}</div>
                      <div>
                        <strong>${safeAppEscapeText(memberName)} ${memberUser ? `<span style="font-weight:600; color:var(--text-muted);">(${safeAppEscapeText(memberUser)})</span>` : ""}</strong>
                        <p>الدور: <strong>${safeAppEscapeText(roleLabel)}</strong> • الحالة: ${isActive ? `<span style="color:var(--success); font-weight:700;">نشط</span>` : `<span style="color:var(--danger); font-weight:700;">موقوف</span>`}${u.stage ? `<br/><span style="font-size:0.78rem; color:var(--text-muted);">${safeAppEscapeText(u.stage)}</span>` : ""}</p>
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
        : `<div class="spec-item"><p>جاري تحميل قائمة الأعضاء من قاعدة البيانات...</p></div>`;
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
      ? sorted.map(([name, cnt], i) => `<div class="spec-item"><strong>${i + 1}. ${safeAppEscapeText(name)}</strong><p>المساهمات العلمية المنشورة: ${cnt}</p></div>`).join("")
      : `<div class="spec-item"><p>لا توجد مساهمات مسجلة بالاسم بعد.</p></div>`;
  }

  const ideasBox = document.getElementById("teamIdeasListBox");
  if (ideasBox) {
    ideasBox.innerHTML = (store.teamIdeas || []).map((t) => `<div class="spec-item"><strong>${safeAppEscapeText(t.author || "طالب")}</strong><p>${safeAppEscapeText(t.text)}</p></div>`).join("");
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
    sel.innerHTML = (store.departments || []).map((d) => `<option value="${safeAppEscapeText(d.key)}">${safeAppEscapeText(d.title)}</option>`).join("");
  }
  document.getElementById("teamSubmitModal")?.classList.add("open");
}

async function savePendingTeamRequest() {
  const title = (document.getElementById("teamTitleInput")?.value || "").trim().slice(0, 180);
  if (!title) {
    showToast("اسم الجهاز أو المقترح مطلوب");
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
  const allowed = isActionAllowed("canReview", typeof canReview === "function" ? canReview : null);
  if (!allowed) return;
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
          return `<div class="spec-item" style="margin-bottom:8px;"><strong>${safeAppEscapeText(r.title)} (${typeLabel})</strong><p>${safeAppEscapeText(r.description || r.problem || "")}</p>${r.contributor || r.author ? `<div style="font-size:0.78rem; color:var(--accent-dark); margin-top:4px;">المساهم: ${safeAppEscapeText(r.contributor || r.author)}${r.publishedByUni || r.uni ? ` • ${safeAppEscapeText(r.publishedByUni || r.uni)}` : ""}</div>` : ""}<div style="margin-top:8px; display:flex; gap:8px;"><button type="button" class="themed-btn" style="padding:5px 10px;" onclick="approveRequest('${escapeJsAttr(r.id)}')">اعتماد ونشر</button><button type="button" class="danger-btn" onclick="rejectRequest('${escapeJsAttr(r.id)}')">إعادة / رفض</button></div></div>`;
        })
        .join("")
    : `<div class="spec-item"><p>لا توجد مقترحات أو تعديلات أو مشاريع بانتظار المراجعة حالياً.</p></div>`;
  document.getElementById("pendingModal")?.classList.add("open");
}

async function approveRequest(id) {
  const allowed = await ensureActionAllowed(
    "canReview",
    typeof canReview === "function" ? canReview : null,
    "اعتماد الطلبات متاح للمراجعين والمديرين فقط."
  );
  if (!allowed) return;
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
  const allowed = await ensureActionAllowed(
    "canReview",
    typeof canReview === "function" ? canReview : null,
    "رفض أو إرجاع الطلبات متاح للمراجعين والمديرين فقط."
  );
  if (!allowed) return;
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
// سجل النشاطات (جلب مباشر من Supabase activity_logs + إظهار اسم العضو الحقيقي)
// ----------------------------------------------------------------------------
let latestCloudAuditLogs = [];

function normalizeActivityEntry(row = {}) {
  const actorName =
    (row.actor && String(row.actor).trim()) ||
    (row.actor_name && String(row.actor_name).trim()) ||
    (row.actor_email && String(row.actor_email).trim()) ||
    "عضو";

  const roleLabel =
    (row.roleLabel && String(row.roleLabel).trim()) ||
    (row.role_label && String(row.role_label).trim()) ||
    (row.actor_role && String(row.actor_role).trim()) ||
    "";

  const actionText =
    (row.action && String(row.action).trim()) ||
    [row.target, row.details]
      .map((v) => (v ? String(v).trim() : ""))
      .filter(Boolean)
      .join(" — ") ||
    "نشاط";

  const timeText =
    (row.time && String(row.time).trim()) ||
    (row.created_at ? new Date(row.created_at).toLocaleString("ar-IQ") : "");

  return {
    id: row.id || ("log-" + Math.random().toString(36).slice(2)),
    actor: actorName,
    roleLabel,
    action: actionText,
    time: timeText
  };
}

async function fetchCloudActivityLogs() {
  const localLogs = ((typeof loadStore === "function" ? loadStore()?.auditLog : []) || []).map(normalizeActivityEntry);
  if (typeof sbClient === "undefined" || !sbClient) return localLogs;

  try {
    const { data, error } = await sbClient
      .from("activity_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error || !Array.isArray(data)) {
      console.warn("Activity logs fetch warning:", error?.message);
      return localLogs;
    }

    const cloudMapped = data.map(normalizeActivityEntry);
    const seenKeys = new Set(cloudMapped.map((x) => `${x.actor}|${x.action}|${x.time}`));
    const merged = [...cloudMapped];

    localLogs.forEach((loc) => {
      const k = `${loc.actor}|${loc.action}|${loc.time}`;
      if (!seenKeys.has(k)) {
        seenKeys.add(k);
        merged.push(loc);
      }
    });

    return merged.length ? merged : localLogs;
  } catch (_) {
    return localLogs;
  }
}

async function openActivityLogModal() {
  closeBox("drawerBackdrop");
  const cloudLogs = await fetchCloudActivityLogs();
  latestCloudAuditLogs = cloudLogs;

  const sel = document.getElementById("activityMemberFilter");
  if (sel) {
    const prevVal = sel.value || "ALL";
    const actors = [...new Set(cloudLogs.map((a) => a.actor).filter(Boolean))];
    sel.innerHTML =
      `<option value="ALL">كل الأعضاء</option>` +
      actors.map((a) => `<option value="${safeAppEscapeText(a)}">${safeAppEscapeText(a)}</option>`).join("");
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

  const fallbackList = ((store?.auditLog) || []).map(normalizeActivityEntry);
  const sourceList = latestCloudAuditLogs.length ? latestCloudAuditLogs : fallbackList;
  const list = sourceList.filter((a) => chosen === "ALL" || a.actor === chosen);

  box.innerHTML = list.length
    ? list
        .map(
          (a) =>
            `<div class="spec-item"><strong>${safeAppEscapeText(a.action)}</strong><p style="font-size:0.78rem; color:var(--text-muted);">القائم بالنشاط: <strong>${safeAppEscapeText(a.actor || "عضو")}</strong>${a.roleLabel ? ` (${safeAppEscapeText(a.roleLabel)})` : ""}${a.time ? ` • الوقت: ${safeAppEscapeText(a.time)}` : ""}</p></div>`
        )
        .join("")
    : `<div class="spec-item"><p>لا توجد نشاطات مسجلة لهذا الاختيار.</p></div>`;
}

function openManageDeptsModal() {
  const allowed = isActionAllowed("canManageDepts", typeof canManageDepts === "function" ? canManageDepts : null);
  if (!allowed) return;
  const store = typeof loadStore === "function" ? loadStore() : null;
  const box = document.getElementById("manageDeptsList");
  if (!box || !store) return;
  box.innerHTML = (store.departments || [])
    .map(
      (d) =>
        `<div class="spec-item"><strong>${safeAppEscapeText(d.title)}</strong><p style="font-size:0.8rem; color:var(--text-muted); margin-bottom:6px;">${safeAppEscapeText(d.note || "")}</p><div style="display:flex; gap:6px; flex-wrap:wrap;"><button type="button" class="themed-btn" style="padding:4px 9px; font-size:0.76rem;" onclick="renameDeptPrompt('${escapeJsAttr(d.key)}')">تعديل الاسم/الوصف</button><button type="button" class="danger-btn" onclick="deleteDept('${escapeJsAttr(d.key)}')">حذف القسم</button></div></div>`
    )
    .join("");
  document.getElementById("manageDeptsModal")?.classList.add("open");
}

async function renameDeptPrompt(key) {
  const allowed = await ensureActionAllowed(
    "canManageDepts",
    typeof canManageDepts === "function" ? canManageDepts : null,
    "تعديل الأقسام متاح لصلاحية إدارة الأقسام فقط."
  );
  if (!allowed) return;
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
  const allowed = await ensureActionAllowed(
    "canManageDepts",
    typeof canManageDepts === "function" ? canManageDepts : null,
    "حذف الأقسام متاح لصلاحية إدارة الأقسام فقط."
  );
  if (!allowed || !confirm("هل أنت متأكد من حذف هذا القسم وجميع عناصره؟")) return;
  const store = typeof loadStore === "function" ? loadStore() : null;
  if (!store) return;
  const dept = (store.departments || []).find((d) => d.key === key);
  store.departments = (store.departments || []).filter((d) => d.key !== key);
  if (store.items) delete store.items[key];
  if (typeof saveLocalStore === "function") saveLocalStore(store);
  await syncAfterDeptChange(`حذف القسم: ${dept?.title || key}`);
  if (typeof activeDeptKey !== "undefined" && activeDeptKey === key) {
    goHome();
  } else {
    openManageDeptsModal();
  }
  showToast("تم حذف القسم");
}

function openAddDeptModal() {
  const allowed = isActionAllowed("canManageDepts", typeof canManageDepts === "function" ? canManageDepts : null);
  if (!allowed) return;
  document.getElementById("addDeptModal")?.classList.add("open");
}

async function saveNewDepartment() {
  const allowed = await ensureActionAllowed(
    "canManageDepts",
    typeof canManageDepts === "function" ? canManageDepts : null,
    "إضافة الأقسام متاحة لصلاحية إدارة الأقسام فقط."
  );
  if (!allowed) return;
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
  const allowed = isActionAllowed("canEditContent", typeof canEditContent === "function" ? canEditContent : null);
  if (!allowed) return;
  const store = typeof loadStore === "function" ? loadStore() : null;
  const sel = document.getElementById("quickDeptSelect");
  if (sel && store) {
    sel.innerHTML = (store.departments || []).map((d) => `<option value="${safeAppEscapeText(d.key)}">${safeAppEscapeText(d.title)}</option>`).join("");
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
    showToast("يرجى اختيار ملف صورة صالح");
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
      const dataUrl = c.toDataURL("image/jpeg", 0.72);
      if (typeof currentPhotoBase64 !== "undefined") currentPhotoBase64 = dataUrl;
      const prevImg = document.getElementById("fPreviewImg");
      const prevBox = document.getElementById("fPreviewBox");
      if (prevImg) prevImg.src = dataUrl;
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
    showToast("حجم الملف كبير؛ يُفضل أن يكون أقل من 1.5 MB");
    e.target.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = (ev) => {
    const attData = String(ev.target.result || "");
    if (typeof currentAttachmentName !== "undefined") currentAttachmentName = file.name;
    if (typeof currentAttachmentData !== "undefined") currentAttachmentData = attData;
    const info = document.getElementById("fAttachmentInfo");
    if (info) info.textContent = `تم اختيار الملف: ${file.name}`;
  };
  reader.readAsDataURL(file);
}

function openDrawer() {
  const drawer = document.getElementById("drawerBackdrop");
  if (!drawer) return;
  drawer.classList.add("open");
  drawer.style.display = drawer.style.display === "none" ? "" : drawer.style.display;
}

function closeBox(id) {
  const box = document.getElementById(id);
  if (!box) return;
  box.classList.remove("open");
  if (id === "drawerBackdrop" && box.style.display === "block") {
    box.style.display = "";
  }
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
  const allowed = isActionAllowed("canSuperAdmin", typeof canSuperAdmin === "function" ? canSuperAdmin : null);
  if (!allowed) return;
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
  const allowed = isActionAllowed("canSuperAdmin", typeof canSuperAdmin === "function" ? canSuperAdmin : null);
  if (!allowed) return;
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
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  showToast("تم تصدير النسخة الاحتياطية");
}

async function importBackupJson(e) {
  const allowed = await ensureActionAllowed(
    "canSuperAdmin",
    typeof canSuperAdmin === "function" ? canSuperAdmin : null,
    "استيراد النسخة الاحتياطية متاح للمدير الرئيسي فقط."
  );
  if (!allowed) return;
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (ev) => {
    try {
      const parsed = JSON.parse(String(ev.target.result || "{}"));
      if (!parsed || typeof parsed !== "object") throw new Error("invalid");
      if (typeof saveLocalStore === "function") saveLocalStore(parsed);
      const latest = typeof loadStore === "function" ? loadStore() : parsed;
      updateStatsAndCounters(latest);
      if (typeof renderDepartmentsGrid === "function") {
        renderDepartmentsGrid(latest);
      }
      if (typeof recordCloudActivity === "function") {
        await recordCloudActivity("استيراد نسخة احتياطية من ملف JSON");
      }
      if (typeof syncCloudNow === "function") {
        await syncCloudNow();
      }
      if (typeof applyRolePermissions === "function") {
        applyRolePermissions();
      }
      showToast("تم استيراد النسخة الاحتياطية بنجاح");
    } catch (_) {
      showToast("ملف النسخة الاحتياطية غير صالح");
    } finally {
      e.target.value = "";
    }
  };
  reader.readAsText(file);
}

// ----------------------------------------------------------------------------
// تشغيل التطبيق كـ Standalone / PWA + ربط الأزرار والنوافذ والتهيئة الأولية
// ----------------------------------------------------------------------------
function isRunningStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator?.standalone === true
  );
}

async function registerServiceWorkerSafely() {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("./sw.js");
  } catch (_) {}
}

function bindGlobalUiListeners() {
  document.querySelectorAll("[data-open-drawer]").forEach((btn) => {
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      openDrawer();
    });
  });

  document.querySelectorAll("[data-close-box]").forEach((btn) => {
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      const targetId = btn.getAttribute("data-close-box");
      if (targetId) closeBox(targetId);
    });
  });

  document.querySelectorAll(".modal-backdrop, .drawer-backdrop").forEach((backdrop) => {
    if (backdrop.dataset.boundBackdrop === "1") return;
    backdrop.dataset.boundBackdrop = "1";
    backdrop.addEventListener("click", (ev) => {
      if (ev.target === backdrop && backdrop.id) {
        closeBox(backdrop.id);
      }
    });
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    const openBoxes = Array.from(document.querySelectorAll(".modal-backdrop.open, .drawer-backdrop.open"));
    const topBox = openBoxes[openBoxes.length - 1];
    if (topBox?.id) closeBox(topBox.id);
  });
}

async function initBiomedApp() {
  if (isAppInitialized) return;
  isAppInitialized = true;

  document.body.classList.toggle("is-standalone", isRunningStandalone());
  bindGlobalUiListeners();

  const initialStore = typeof loadStore === "function" ? loadStore() : null;
  if (initialStore) {
    updateStatsAndCounters(initialStore);
    if (typeof renderDepartmentsGrid === "function") {
      renderDepartmentsGrid(initialStore);
    }
  }
  renderSmartWelcome();
  renderNewUserRedAlertBanner();

  if (typeof initAuthSession === "function") {
    await initAuthSession();
  } else if (typeof applyRolePermissions === "function") {
    applyRolePermissions();
  }

  if (typeof syncCloudNow === "function") {
    await syncCloudNow();
    if (typeof applyRolePermissions === "function") {
      applyRolePermissions();
    } else {
      renderSmartWelcome();
    }
  }

  renderNewUserRedAlertBanner();
  await registerServiceWorkerSafely();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initBiomedApp, { once: true });
} else {
  initBiomedApp();
}
