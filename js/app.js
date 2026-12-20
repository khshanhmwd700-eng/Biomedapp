/* ============================================================================
   موسوعة الطب الحياتي — إدارة الرتب، المفضلة، التقدم، الفريق، والتهيئة
   File: js/app.js  (نسخة كاملة ومصححة)
   ============================================================================ */

const REQUESTABLE_ROLES = ["contributor", "reviewer", "editor", "content_manager"];
const RED_BANNER_MAX_VIEWS = 3;
const VAPID_PUBLIC_KEY = "";
const DEFAULT_TELEGRAM_URL = typeof TELEGRAM_CHANNEL_URL !== "undefined" ? TELEGRAM_CHANNEL_URL : "https://t.me/Biomedapp";
const DEV_RANK_REQUESTS_KEY = "biomedapp_dev_rank_requests_v1";

const DTL_ENTRIES_KEY = "biomedapp_devices_tech_limbs_v1";
const UNI_CHALLENGES_KEY = "biomedapp_uni_challenges_v1";

let isAppInitialized = false;
let activeDtlFilter = "ALL";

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
  if (flagName === "canBroadcast" && typeof canSendGlobalBroadcast === "function") {
    return canSendGlobalBroadcast();
  }
  if (typeof hasPermission === "function") {
    return hasPermission(flagName);
  }
  return typeof fallbackFn === "function" ? Boolean(fallbackFn()) : false;
}

async function verifyLiveOwnerAuthority(denyMessage = "تتطلب هذه العملية صلاحية المالك.") {
  if (typeof sbClient === "undefined" || !sbClient) { showToast("الخادم غير متاح؛ لم تُنفذ العملية."); return false; }
  try {
    const { data: authData, error: authError } = await sbClient.auth.getUser();
    const user = authData?.user;
    if (authError || !user?.id || typeof isOwnerAccount !== "function" || !isOwnerAccount(user.email || "")) { showToast(denyMessage); return false; }
    const { data: profile, error: profileError } = await sbClient.from("profiles").select("role, is_active, is_suspended").eq("id", user.id).maybeSingle();
    if (profileError || !profile || profile.role !== "owner" || profile.is_active === false || profile.is_suspended === true) { showToast("تعذر التحقق من صلاحية المالك الفعالة."); return false; }
    return true;
  } catch (error) { console.error("Live owner verification failed:", error); showToast("تعذر التحقق من صلاحية المالك."); return false; }
}

async function ensureActionAllowed(flagName, fallbackFn, denyMessage) {
  if (flagName === "canOwner" || flagName === "canBroadcast") return await verifyLiveOwnerAuthority(denyMessage);
  if (typeof guardAction === "function") return await guardAction(flagName, denyMessage);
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

function renderExternalNotifications() {
  const existing = document.getElementById("externalNotificationsBanner");
  if (existing) existing.remove();

  const store = typeof loadStore === "function" ? loadStore() : null;
  if (!store || !Array.isArray(store.notifications) || !store.notifications.length) return;

  const dismissedKey = "biomedapp_dismissed_notifs_v1";
  let dismissed = [];
  try { dismissed = JSON.parse(localStorage.getItem(dismissedKey) || "[]"); } catch (_) {}

  const userId = typeof getSessionUserSafe === "function" ? getSessionUserSafe()?.id ?? null : null;
  const visible = store.notifications
    .filter((n) => n && (n.target_user == null || n.target_user === userId) && !dismissed.includes(n.id))
    .slice(0, 2);
  if (!visible.length) return;

  const banner = document.createElement("div");
  banner.id = "externalNotificationsBanner";
  banner.style.cssText = [
    "background:linear-gradient(135deg,#10243A,#243B53)",
    "color:#FFFFFF",
    "border:2px solid #19B8B0",
    "border-radius:14px",
    "padding:12px 14px",
    "margin:10px auto",
    "max-width:1120px",
    "box-shadow:0 10px 24px rgba(16,36,58,0.28)",
    "font-size:0.86rem",
    "line-height:1.6"
  ].join(";");

  banner.innerHTML = visible.map((n) => `
    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:8px;">
      <div style="flex:1;">
        <div style="font-weight:900; color:#D6A84B; margin-bottom:4px;">🔔 ${safeAppEscapeText(n.title || "إشعار")}</div>
        <div style="color:#E2E8F0;">${safeAppEscapeText(n.body || "")}</div>
      </div>
      <button type="button" onclick="dismissExternalNotification('${escapeJsAttr(n.id)}')" style="background:rgba(255,255,255,0.14); color:#fff; border:none; border-radius:8px; padding:3px 9px; cursor:pointer; font-size:0.78rem;">✕</button>
    </div>
  `).join("");

  const home = document.getElementById("homeSection");
  if (home && home.parentNode) home.parentNode.insertBefore(banner, home);
  else document.body.prepend(banner);
}

function dismissExternalNotification(id) {
  try {
    const key = "biomedapp_dismissed_notifs_v1";
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    if (!list.includes(id)) list.push(id);
    localStorage.setItem(key, JSON.stringify(list));
  } catch (_) {}
  renderExternalNotifications();
}

window.dismissExternalNotification = dismissExternalNotification;

function shouldShowGuestTeamJoinModal() {
  try {
    if (localStorage.getItem(GUEST_JOIN_SKIPPED_KEY) === "1") return false;
  } catch (_) {}
  const state = typeof getEffectiveUserState === "function" ? getEffectiveUserState() : null;
  if (state && state.isAuthenticated) return false;
  const sessionUser =
    (typeof currentSessionUser !== "undefined" && currentSessionUser) ||
    (typeof window !== "undefined" && window.currentSessionUser) ||
    null;
  return !sessionUser;
}

function showGuestTeamJoinIfNeeded() {
  const overlay = document.getElementById("guestTeamJoinOverlay");
  if (!overlay) return;
  if (shouldShowGuestTeamJoinModal()) {
    overlay.style.display = "flex";
    overlay.classList.add("open");
  } else {
    overlay.style.display = "none";
    overlay.classList.remove("open");
  }
}

function skipGuestTeamPrompt() {
  try {
    localStorage.setItem(GUEST_JOIN_SKIPPED_KEY, "1");
  } catch (_) {}
  const overlay = document.getElementById("guestTeamJoinOverlay");
  if (overlay) {
    overlay.style.display = "none";
    overlay.classList.remove("open");
  }
}

function getDeveloperRankRequests() {
  return readJsonStorageArray(DEV_RANK_REQUESTS_KEY);
}

function saveDeveloperRankRequests(list) {
  try {
    localStorage.setItem(DEV_RANK_REQUESTS_KEY, JSON.stringify(Array.isArray(list) ? list : []));
  } catch (_) {}
}

function renderDeveloperRankRequestsPreview() {
  const box = document.getElementById("developerRankRequestsPreview");
  if (!box) return;
  const list = getDeveloperRankRequests();
  if (!list.length) {
    box.innerHTML = `<div class="spec-item"><p>لا توجد طلبات رتب مسجلة محلياً بعد.</p></div>`;
    return;
  }
  box.innerHTML = list
    .slice(0, 8)
    .map(
      (r) => `
      <div class="spec-item" style="margin-bottom:8px;">
        <strong>${safeAppEscapeText(r.personName)} — رتبة: ${safeAppEscapeText(r.role)}</strong>
        <p style="margin:4px 0;">الغرض: ${safeAppEscapeText(r.purpose)}</p>
        <div style="font-size:0.75rem; color:var(--text-muted);">${safeAppEscapeText(r.createdAt)}${r.email ? ` • ${safeAppEscapeText(r.email)}` : ""}</div>
      </div>
    `
    )
    .join("");
}

function openDevelopersTeamModal() {
  closeBox("drawerBackdrop");
  const modal = document.getElementById("developersTeamModal");
  if (!modal) return;
  const nameEl = document.getElementById("devReqPersonName");
  const emailEl = document.getElementById("devReqEmail");
  const state = typeof getEffectiveUserState === "function" ? getEffectiveUserState() : null;
  if (nameEl && !nameEl.value && state?.profile?.full_name) {
    nameEl.value = state.profile.full_name;
  }
  if (emailEl && !emailEl.value && (state?.user?.email || state?.profile?.email)) {
    emailEl.value = state.user?.email || state.profile?.email || "";
  }
  renderDeveloperRankRequestsPreview();
  modal.classList.add("open");
}

async function submitDeveloperRankApplication(event) {
  if (event && typeof event.preventDefault === "function") event.preventDefault();
  const personName = (document.getElementById("devReqPersonName")?.value || "").trim().slice(0, 140);
  const role = String(document.getElementById("devReqRole")?.value || "contributor").trim().toLowerCase().replace(/\s+/g, "_");
  const purpose = (document.getElementById("devReqPurpose")?.value || "").trim().slice(0, 1200);
  if (!personName || !purpose || !REQUESTABLE_ROLES.includes(role)) {
    showToast("يرجى إدخال الاسم والرتبة المقبولة وسبب الطلب.");
    return false;
  }
  if (typeof sbClient === "undefined" || !sbClient) { showToast("الخادم غير متاح؛ لم يُرسل الطلب."); return false; }
  try {
    const { data: authData, error: authError } = await sbClient.auth.getUser();
    const user = authData?.user;
    if (authError || !user?.id) { showToast("يرجى تسجيل الدخول قبل إرسال طلب الرتبة."); return false; }
    const { data: inserted, error: insertError } = await sbClient.rpc("biomedapp_submit_rank_request", {
      p_requested_role: role,
      p_note: "غرض الطلب: " + purpose
    });
    if (insertError) throw insertError;
    if (!inserted?.id || inserted.status !== "pending") throw new Error("لم يؤكد الخادم تسجيل الطلب.");
    const record = { id: inserted.id, personName: personName || user.user_metadata?.full_name || user.email, email: user.email, role: role, purpose: purpose, createdAt: new Date().toLocaleString("ar-IQ") };
    const currentList = getDeveloperRankRequests();
    currentList.unshift(record);
    saveDeveloperRankRequests(currentList.slice(0, 50));
    if (typeof recordCloudActivity === "function") {
      try { await recordCloudActivity("طلب رتبة لفريق المطورين (" + record.personName + " — " + role + ")"); }
      catch (logError) { console.warn("Rank request activity log failed:", logError); }
    }
    const purposeEl = document.getElementById("devReqPurpose");
    if (purposeEl) purposeEl.value = "";
    renderDeveloperRankRequestsPreview();
    showToast("تم إرسال طلب الرتبة لفريق مطورين الموسوعة بنجاح");
    return true;
  } catch (error) {
    console.error("Developer rank request failed:", error);
    showToast("تعذر إرسال طلب الرتبة: " + (error?.message || "خطأ غير معروف."));
    return false;
  }
}

window.showGuestTeamJoinIfNeeded = showGuestTeamJoinIfNeeded;
window.skipGuestTeamPrompt = skipGuestTeamPrompt;
window.openDevelopersTeamModal = openDevelopersTeamModal;
window.submitDeveloperRankApplication = submitDeveloperRankApplication;

function getDefaultDevicesTechLimbs() {
  return [
    {
      id: "dtl-1",
      category: "الأجهزة الطبية",
      title: "جهاز تخطيط القلب الكهربائي (ECG)",
      techSpec: "Differential Amplifier + Notch Filter 50/60Hz + 12-Lead Acquisition",
      description: "يلتقط الإشارات الكهربائية القلبية من سطح الجلد ويعرض الموجات (P, QRS, T) لتشخيص اضطرابات النظم القلبي.",
      createdAt: "المرجع الأساسي"
    },
    {
      id: "dtl-2",
      category: "تقنيات الأجهزة",
      title: "تقنية التصوير بالأمواج فوق الصوتية دوبلر (Doppler Ultrasound)",
      techSpec: "Piezoelectric Transducer Array + Phase/Frequency Shift Processing",
      description: "تحليل تغير تردد الموجات الصوتية المنعكسة عن كريات الدم الحمراء لقياس سرعة واتجاه الجريان الدموي.",
      createdAt: "المرجع الأساسي"
    },
    {
      id: "dtl-3",
      category: "تقنيات صناعة الأطراف",
      title: "طرف علوي إلكتروني حيوي (Myoelectric Prosthetic Hand)",
      techSpec: "Surface EMG Sensors + Servomotors + Carbon Fiber Socket",
      description: "يقرأ الإشارات العضلية المتبقية ويترجمها إلى حركات قبض وإمساك متعددة مع مقبس مصمم حسب تشريح البتر.",
      createdAt: "المرجع الأساسي"
    }
  ];
}

function getDevicesTechLimbsList() {
  try {
    const raw = localStorage.getItem(DTL_ENTRIES_KEY);
    if (!raw) {
      const defaults = getDefaultDevicesTechLimbs();
      localStorage.setItem(DTL_ENTRIES_KEY, JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : getDefaultDevicesTechLimbs();
  } catch (_) {
    return getDefaultDevicesTechLimbs();
  }
}

function saveDevicesTechLimbsList(list) {
  try {
    localStorage.setItem(DTL_ENTRIES_KEY, JSON.stringify(Array.isArray(list) ? list : []));
  } catch (_) {}
}

function setDtlFilter(category, btnEl) {
  activeDtlFilter = category || "ALL";
  const chips = document.querySelectorAll("#dtlFilterChips .chip-btn");
  chips.forEach((b) => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
  renderDevicesTechLimbsList();
}

function renderDevicesTechLimbsList() {
  const box = document.getElementById("dtlEntriesListBox");
  if (!box) return;
  const all = getDevicesTechLimbsList();
  const filtered = activeDtlFilter === "ALL"
    ? all
    : all.filter((x) => x.category === activeDtlFilter);

  if (!filtered.length) {
    box.innerHTML = `<div class="spec-item"><p>لا توجد عناصر ضمن هذا التصنيف حالياً.</p></div>`;
    return;
  }

  box.innerHTML = filtered
    .map(
      (item) => `
      <div class="spec-item" style="margin-bottom:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <strong>${safeAppEscapeText(item.title)}</strong>
          <span class="role-chip">${safeAppEscapeText(item.category)}</span>
        </div>
        ${item.techSpec ? `<div style="font-size:0.8rem; color:var(--accent-dark); font-weight:700; margin-top:4px;">التقنية / المواصفات: ${safeAppEscapeText(item.techSpec)}</div>` : ""}
        <p style="margin-top:6px;">${safeAppEscapeText(item.description)}</p>
        <div style="font-size:0.74rem; color:var(--text-muted); margin-top:4px;">${safeAppEscapeText(item.createdAt || "")}</div>
      </div>
    `
    )
    .join("");
}

async function addDeviceTechLimbEntry() {
  const category = (document.getElementById("dtlCategorySelect")?.value || "الأجهزة الطبية").trim();
  const title = (document.getElementById("dtlTitleInput")?.value || "").trim().slice(0, 180);
  const techSpec = (document.getElementById("dtlTechSpecInput")?.value || "").trim().slice(0, 300);
  const description = (document.getElementById("dtlDescInput")?.value || "").trim().slice(0, 2500);

  if (!title || !description) {
    showToast("يرجى إدخال العنوان والشرح العلمي على الأقل");
    return;
  }

  const list = getDevicesTechLimbsList();
  const entry = {
    id: "dtl-" + Date.now(),
    category,
    title,
    techSpec,
    description,
    createdAt: new Date().toLocaleString("ar-IQ")
  };
  list.unshift(entry);
  saveDevicesTechLimbsList(list);

  ["dtlTitleInput", "dtlTechSpecInput", "dtlDescInput"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });

  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إضافة عنصر في (${category}): ${title}`);
  }
  renderDevicesTechLimbsList();
  showToast("تمت إضافة العنصر وحفظه بنجاح");
}

function openDevicesTechLimbsSection() {
  closeBox("drawerBackdrop");
  hideAllSections();
  const sec = document.getElementById("devicesTechLimbsSection");
  if (sec) sec.style.display = "block";
  renderDevicesTechLimbsList();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

window.openDevicesTechLimbsSection = openDevicesTechLimbsSection;
window.addDeviceTechLimbEntry = addDeviceTechLimbEntry;
window.setDtlFilter = setDtlFilter;

function getDefaultUniChallengesState() {
  return {
    teams: [
      {
        id: "uteam-1",
        university: "جامعة الشطرة",
        squadName: "فريق الشطرة للأجهزة والأنظمة الحيوية",
        leader: "فريق الهندسة الطبية",
        points: 150
      },
      {
        id: "uteam-2",
        university: "جامعة بغداد",
        squadName: "فريق بغداد للابتكار الطبي",
        leader: "فريق المشاريع الطبية",
        points: 135
      }
    ],
    challenges: [
      {
        id: "uch-1",
        title: "تحدي تصميم نظام قياس وتصفية إشارة ECG منخفضة الضجيج",
        domain: "الأجهزة الطبية وتقنيات الأجهزة",
        reward: 50,
        description: "تقديم تصميم دائرة ومخطط إشارة واضح مع تحليل نسبة الضجيج واستقرار خط الأساس."
      },
      {
        id: "uch-2",
        title: "تحدي تطوير مقبس وميكانيكية طرف صناعي خفيف الوزن",
        domain: "تقنيات صناعة الأطراف",
        reward: 60,
        description: "اقتراح تصميم هندسي عملي يوازن بين خفة الوزن والمتانة وسهولة الاستخدام."
      }
    ]
  };
}

function getUniChallengesState() {
  try {
    const raw = localStorage.getItem(UNI_CHALLENGES_KEY);
    if (!raw) {
      const def = getDefaultUniChallengesState();
      localStorage.setItem(UNI_CHALLENGES_KEY, JSON.stringify(def));
      return def;
    }
    const parsed = JSON.parse(raw);
    return {
      teams: Array.isArray(parsed?.teams) ? parsed.teams : getDefaultUniChallengesState().teams,
      challenges: Array.isArray(parsed?.challenges) ? parsed.challenges : getDefaultUniChallengesState().challenges
    };
  } catch (_) {
    return getDefaultUniChallengesState();
  }
}

function saveUniChallengesState(state) {
  try {
    localStorage.setItem(UNI_CHALLENGES_KEY, JSON.stringify(state));
  } catch (_) {}
}

async function registerUniversityTeam() {
  const university = (document.getElementById("uniTeamNameInput")?.value || "").trim().slice(0, 140);
  const squadName = (document.getElementById("uniTeamSquadInput")?.value || "").trim().slice(0, 160);
  const leader = (document.getElementById("uniTeamLeadInput")?.value || "").trim().slice(0, 120) || "ممثل الفريق";
  const points = Math.max(0, Number(document.getElementById("uniTeamPointsInput")?.value || 100) || 100);

  if (!university || !squadName) {
    showToast("يرجى إدخال اسم الجامعة واسم الفريق الجامعي");
    return;
  }

  const state = getUniChallengesState();
  const existingIdx = state.teams.findIndex(
    (t) => String(t.university).toLowerCase() === university.toLowerCase() && String(t.squadName).toLowerCase() === squadName.toLowerCase()
  );
  if (existingIdx >= 0) {
    state.teams[existingIdx] = { ...state.teams[existingIdx], leader, points };
  } else {
    state.teams.push({
      id: "uteam-" + Date.now(),
      university,
      squadName,
      leader,
      points
    });
  }
  saveUniChallengesState(state);

  ["uniTeamNameInput", "uniTeamSquadInput", "uniTeamLeadInput"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });

  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`تسجيل فريق جامعة (${squadName} — ${university})`);
  }
  renderUniversityChallengesBoard();
  showToast("تم حفظ فريق الجامعة في جدول التنافس");
}

async function createUniversityChallenge() {
  const title = (document.getElementById("challengeTitleInput")?.value || "").trim().slice(0, 180);
  const domain = (document.getElementById("challengeDomainInput")?.value || "تحدي جامعي").trim().slice(0, 120);
  const reward = Math.max(10, Number(document.getElementById("challengeRewardInput")?.value || 50) || 50);
  const description = (document.getElementById("challengeDescInput")?.value || "").trim().slice(0, 1500);

  if (!title) {
    showToast("يرجى إدخال عنوان التحدي");
    return;
  }

  const state = getUniChallengesState();
  state.challenges.unshift({
    id: "uch-" + Date.now(),
    title,
    domain,
    reward,
    description: description || "تحدٍ علمي وهندسي مفتوح لفرق الجامعات."
  });
  saveUniChallengesState(state);

  ["challengeTitleInput", "challengeDomainInput", "challengeDescInput"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });

  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إطلاق تحدٍ بين الجامعات: ${title}`);
  }
  renderUniversityChallengesBoard();
  showToast("تم نشر التحدي بين الجامعات");
}

async function awardChallengePointsToTeam(teamId, deltaPoints = 25) {
  const state = getUniChallengesState();
  const team = state.teams.find((t) => String(t.id) === String(teamId));
  if (!team) return;
  team.points = Math.max(0, Number(team.points || 0) + Number(deltaPoints || 0));
  saveUniChallengesState(state);
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`منح +${deltaPoints} نقطة لفريق ${team.squadName} (${team.university})`);
  }
  renderUniversityChallengesBoard();
  showToast(`تمت إضافة ${deltaPoints} نقطة لفريق ${team.squadName}`);
}

function renderUniversityChallengesBoard() {
  const state = getUniChallengesState();
  const lbBox = document.getElementById("universityTeamsLeaderboardBox");
  const chBox = document.getElementById("universityChallengesListBox");

  if (lbBox) {
    const sortedTeams = [...state.teams].sort((a, b) => Number(b.points || 0) - Number(a.points || 0));
    lbBox.innerHTML = sortedTeams.length
      ? sortedTeams
          .map(
            (t, i) => `
          <div class="spec-item" style="margin-bottom:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <div>
                <strong>${i + 1}. ${safeAppEscapeText(t.squadName)} — ${safeAppEscapeText(t.university)}</strong>
                <p style="margin:4px 0;">القائد: ${safeAppEscapeText(t.leader || "—")} • النقاط: <strong>${Number(t.points || 0)}</strong></p>
              </div>
              <button type="button" class="themed-btn" style="padding:5px 10px; font-size:0.78rem;" onclick="awardChallengePointsToTeam('${escapeJsAttr(t.id)}', 25)">+25 نقطة تحدٍ</button>
            </div>
          </div>
        `
          )
          .join("")
      : `<div class="spec-item"><p>لا توجد فرق جامعات مسجلة بعد.</p></div>`;
  }

  if (chBox) {
    chBox.innerHTML = state.challenges.length
      ? state.challenges
          .map(
            (c) => `
          <div class="spec-item" style="margin-bottom:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong>${safeAppEscapeText(c.title)}</strong>
              <span class="role-chip">+${Number(c.reward || 50)} نقطة • ${safeAppEscapeText(c.domain)}</span>
            </div>
            <p style="margin-top:6px;">${safeAppEscapeText(c.description)}</p>
          </div>
        `
          )
          .join("")
      : `<div class="spec-item"><p>لا توجد تحديات نشطة حالياً.</p></div>`;
  }
}

function openUniversityChallengesSection() {
  closeBox("drawerBackdrop");
  hideAllSections();
  const sec = document.getElementById("universityChallengesSection");
  if (sec) sec.style.display = "block";
  renderUniversityChallengesBoard();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

window.openUniversityChallengesSection = openUniversityChallengesSection;
window.registerUniversityTeam = registerUniversityTeam;
window.createUniversityChallenge = createUniversityChallenge;
window.awardChallengePointsToTeam = awardChallengePointsToTeam;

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
              icon: "./icon-192.png",
              badge: "./icon-192.png",
              vibrate: [180, 90, 180],
              tag: `biomed-device-notif-${Date.now()}-${i}`
            });
          } else {
            new Notification(safeTitle, { body: safeBody, icon: "./icon-192.png" });
          }
        }
        return true;
      } catch (_) {}
    }
  }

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
      "background:#10243A",
      "color:#ffffff",
      "border:2px solid #19B8B0",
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
        <div style="font-weight:800; color:#D6A84B; margin-bottom:2px;">🔔 ${safeAppEscapeText(safeTitle)}</div>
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
  const guestOverlay = document.getElementById("guestTeamJoinOverlay");
  if (guestOverlay && getComputedStyle(guestOverlay).display !== "none") {
    if (existing) existing.style.display = "none";
    return;
  }
  if (!isNewOrGuestUser() || isDismissed) {
    if (existing) existing.style.display = "none";
    return;
  }

  let banner = existing;
  if (!banner) {
    banner = document.createElement("div");
    banner.id = "newUserRedPromoBanner";
    banner.style.cssText = [
      "background:linear-gradient(135deg,#10243A 0%,#243B53 100%)",
      "color:#ffffff",
      "border:2px solid #19B8B0",
      "border-radius:14px",
      "padding:12px 14px",
      "margin:10px auto",
      "max-width:1120px",
      "box-shadow:0 10px 24px rgba(16,36,58,0.28)",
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
        <div style="font-weight:900; font-size:0.94rem; margin-bottom:4px; color:#D6A84B;">
          🚨 أهلاً بك في موسوعة الطب الحياتي! كن جزءاً من صناعة المحتوى الطبي الهندسي
        </div>
        <div style="color:#E2E8F0; font-size:0.83rem;">
          انضم إلى فريق العمل، اطلب رتبتك الأكاديمية، ساهم في تطوير الموسوعة والأجهزة والمصطلحات، وتابع آخر التحديثات والمشاريع على قناة التليغرام الرسمية.
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
          <button type="button" onclick="if(typeof openAccountModal==='function')openAccountModal('register');" style="background:#19B8B0; color:#10243A; border:none; border-radius:9px; padding:6px 12px; font-weight:800; font-size:0.78rem; cursor:pointer;">انضم للفريق الآن</button>
          <button type="button" onclick="openDevelopersTeamModal();" style="background:#D6A84B; color:#10243A; border:none; border-radius:9px; padding:6px 12px; font-weight:800; font-size:0.78rem; cursor:pointer;">نظام المطورين وطلب رتبة</button>
          <button type="button" onclick="openTeamHub();" style="background:rgba(255,255,255,0.16); color:#ffffff; border:1px solid rgba(255,255,255,0.45); border-radius:9px; padding:6px 12px; font-weight:800; font-size:0.78rem; cursor:pointer;">تطوير الموسوعة والفريق</button>
          <a href="${safeAppEscapeText(DEFAULT_TELEGRAM_URL)}" target="_blank" rel="noopener noreferrer" style="background:#0284c7; color:#ffffff; border:1px solid #bae6fd; border-radius:9px; padding:6px 12px; font-weight:800; font-size:0.78rem; text-decoration:none; display:inline-flex; align-items:center; gap:4px;">📢 قناة التليغرام</a>
        </div>
      </div>
      <button type="button" onclick="dismissNewUserRedAlert();" title="إخفاء" style="background:rgba(0,0,0,0.25); color:#ffffff; border:1px solid rgba(255,255,255,0.35); border-radius:8px; padding:4px 9px; font-size:0.78rem; font-weight:700; cursor:pointer;">إخفاء ✕</button>
    </div>
  `;
  banner.style.display = "block";
}

async function openBroadcastModal() {
  const allowed = await ensureActionAllowed(
    "canBroadcast",
    typeof canSendGlobalBroadcast === "function" ? canSendGlobalBroadcast : null,
    "إرسال الإشعارات العامة للجميع متاح لصاحب صلاحية المالك (Owner) فقط."
  );
  if (!allowed) return;
  closeBox("drawerBackdrop");
  requestDeviceNotificationPermission().catch(() => {});
  document.getElementById("broadcastNotificationModal")?.classList.add("open");
}

async function sendBroadcastNotification(payloadOrTitle, bodyArg, repeatArg) {
  if (typeof sbClient === "undefined" || !sbClient) { showToast("الخادم غير متاح؛ لم يُرسل التبليغ."); return false; }
  try {
    const { data: authData, error: authError } = await sbClient.auth.getUser();
    const user = authData?.user;
    if (authError || !user?.id || typeof isOwnerAccount !== "function" || !isOwnerAccount(user.email || "")) {
      showToast("إرسال التبليغات العامة متاح للمالك فقط."); return false;
    }
    const { data: ownerProfile, error: ownerProfileError } = await sbClient.from("profiles").select("role, is_active, is_suspended").eq("id", user.id).maybeSingle();
    if (ownerProfileError || !ownerProfile || ownerProfile.role !== "owner" || ownerProfile.is_active === false || ownerProfile.is_suspended === true) {
      showToast("تعذر التحقق من صلاحية المالك الفعالة؛ لم يُرسل التبليغ."); return false;
    }
    const isObj = payloadOrTitle && typeof payloadOrTitle === "object";
    const title = String(isObj ? (payloadOrTitle.title || document.getElementById("broadcastTitleInput")?.value || "") : (payloadOrTitle || document.getElementById("broadcastTitleInput")?.value || "")).trim().slice(0, 140);
    const message = String(isObj ? (payloadOrTitle.message || payloadOrTitle.body || document.getElementById("broadcastMessageInput")?.value || "") : (bodyArg || document.getElementById("broadcastMessageInput")?.value || "")).trim().slice(0, 500);
    const repeatCount = Math.min(5, Math.max(1, Number(isObj ? (payloadOrTitle.repeat || document.getElementById("broadcastMaxViewsSelect")?.value || 1) : (repeatArg || document.getElementById("broadcastMaxViewsSelect")?.value || 1)) || 1));
    if (!title && !message) { showToast("يرجى كتابة عنوان أو نص التبليغ أولاً"); return false; }
    const finalTitle = title || "تبليغ موسوعة الطب الحياتي";
    const finalBody = message || "تم نشر تحديث جديد للأعضاء.";
    const { data: inserted, error: insertError } = await sbClient.rpc("biomedapp_publish_broadcast", {
      p_title: finalTitle, p_body: finalBody
    });
    if (insertError) throw insertError;
    if (!inserted?.id || inserted.is_external !== true) throw new Error("لم يؤكد الخادم تسجيل التبليغ.");
    try { await deliverNotificationToDevice(finalTitle, finalBody, repeatCount); }
    catch (deliveryError) { console.warn("Device notification delivery failed:", deliveryError); }
    if (typeof recordCloudActivity === "function") {
      try { await recordCloudActivity("إرسال تبليغ عام (" + finalTitle + "): " + finalBody); }
      catch (logError) { console.warn("Broadcast activity log failed:", logError); }
    }
    const tEl = document.getElementById("broadcastTitleInput");
    const bEl = document.getElementById("broadcastMessageInput");
    if (tEl) tEl.value = "";
    if (bEl) bEl.value = "";
    closeBox("broadcastNotificationModal");
    showToast("تم تسجيل التبليغ العام في الخادم.");
    return true;
  } catch (error) {
    console.error("Broadcast notification failed:", error);
    showToast("تعذر إرسال التبليغ العام: " + (error?.message || "خطأ غير معروف."));
    return false;
  }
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

// Legacy shared keys remain untouched. An old record has no verified account
// assignment and must not silently appear in a new account's private list.
function getLocalStudentScope() {
  const id = typeof getSessionUserSafe === "function" ? getSessionUserSafe()?.id : null;
  return typeof id === "string" && id ? "account:" + encodeURIComponent(id) : "guest";
}

function scopedLocalStudentKey(base, scope = getLocalStudentScope()) {
  return base + ":per-account-v1:" + scope;
}

function saveLocalStudentArray(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
    return true;
  } catch (_) {
    showToast("تعذّر حفظ التغيير في هذا المتصفح.");
    return false;
  }
}

function onLocalStudentSessionChanged() {
  for (const modalId of ["favoritesModal", "studentNotesModal"]) {
    const modal = document.getElementById(modalId);
    if (modal?.classList.contains("open")) {
      if (typeof closeBox === "function") closeBox(modalId);
      else modal.classList.remove("open");
    }
  }
  const notesInput = document.getElementById("studentNoteInput");
  if (notesInput) notesInput.value = "";
  for (const listId of ["favoritesListBox", "studentNotesList"]) {
    const list = document.getElementById(listId);
    if (list) list.textContent = "";
  }
}

function localFavoritesKey() {
  return scopedLocalStudentKey(typeof FAV_KEY !== "undefined" ? FAV_KEY : "biomed_favorites_v25");
}

function getFavorites() {
  return readJsonStorageArray(localFavoritesKey());
}

function saveFavoritesList(list) {
  if (!saveLocalStudentArray(localFavoritesKey(), Array.isArray(list) ? list : [])) return false;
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
  return true;
}

function toggleFavorite(entry) {
  if (!entry || !entry.id) return false;
  const list = getFavorites();
  const idx = list.findIndex((x) => String(x.id) === String(entry.id));
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.unshift({
      id: entry.id,
      title: entry.title || "عنصر",
      type: entry.type || "موضوع",
      deptKey: entry.deptKey || "",
      note: entry.note || "",
      updatedAt: new Date().toLocaleString("ar-IQ")
    });
  }
  if (!saveFavoritesList(list)) return false;
  showToast(idx >= 0 ? "تمت الإزالة من المفضلة" : "تمت الإضافة إلى المفضلة");
  return true;
}

function editFavoriteNote(id, newNote) {
  const list = getFavorites();
  const item = list.find((x) => String(x.id) === String(id));
  if (!item) return false;
  item.note = String(newNote ?? "").trim().slice(0, 400);
  item.updatedAt = new Date().toLocaleString("ar-IQ");
  if (!saveFavoritesList(list)) return false;
  showToast("تم حفظ التعديل في المفضلة");
  return true;
}

function removeFavoriteById(id) {
  const list = getFavorites();
  const next = list.filter((x) => String(x.id) !== String(id));
  if (next.length === list.length || !saveFavoritesList(next)) return false;
  showToast("تم حذف العنصر من المفضلة");
  return true;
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

function applySmartWelcomeVisibility() {
  const banner = document.getElementById("smartWelcomeBanner");
  if (!banner) return;
  let hidden = false;
  try { hidden = localStorage.getItem("biomedapp_welcome_hidden_v1") === "1"; } catch (_) {}
  if (hidden) banner.style.setProperty("display", "none", "important");
  else banner.style.removeProperty("display");
}

function hideSmartWelcome() {
  try { localStorage.setItem("biomedapp_welcome_hidden_v1", "1"); } catch (_) {}
  const banner = document.getElementById("smartWelcomeBanner");
  if (banner) banner.style.setProperty("display", "none", "important");
}

function showSmartWelcome() {
  try { localStorage.removeItem("biomedapp_welcome_hidden_v1"); } catch (_) {}
  const banner = document.getElementById("smartWelcomeBanner");
  if (banner) banner.style.removeProperty("display");
  if (typeof closeBox === "function") closeBox("drawerBackdrop");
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
  const roleLabel = effectiveState?.isOwner ? "المالك (Owner)" : (effectiveState?.meta?.label || (typeof getRoleMeta === "function" ? getRoleMeta(roleKey).label : (active ? "عضو" : "الطالب")));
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

function localStudentNotesKey() {
  return scopedLocalStudentKey(typeof NOTES_KEY !== "undefined" ? NOTES_KEY : "biomed_student_notes_v25");
}

function getStudentNotes() {
  return readJsonStorageArray(localStudentNotesKey());
}

function openStudentNotesModal() {
  closeBox("drawerBackdrop");
  renderStudentNotes();
  document.getElementById("studentNotesModal")?.classList.add("open");
}

function saveStudentNote() {
  const inp = document.getElementById("studentNoteInput");
  const text = (inp?.value || "").trim().slice(0, 1000);
  if (!text) return false;
  const list = getStudentNotes();
  if (list.length >= 40) {
    showToast("قائمة الملاحظات ممتلئة. لم نحذف أي ملاحظة ولم يُحفظ النص الجديد.");
    return false;
  }
  list.unshift({ id: "note-" + (globalThis.crypto?.randomUUID?.() || Date.now() + "-" + Math.random().toString(36).slice(2)), text, time: new Date().toLocaleString("ar-IQ") });
  if (!saveLocalStudentArray(localStudentNotesKey(), list)) return false;
  if (inp) inp.value = "";
  renderStudentNotes();
  showToast("تم حفظ الملاحظة على هذا المتصفح");
  return true;
}

function deleteStudentNote(id) {
  const list = getStudentNotes();
  const next = list.filter((n) => n.id !== id);
  if (next.length === list.length || !saveLocalStudentArray(localStudentNotesKey(), next)) return false;
  renderStudentNotes();
  return true;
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
    "devicesTechLimbsSection",
    "universityChallengesSection",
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
  showGuestTeamJoinIfNeeded();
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

function isProtectedOwnerProfile(profile) {
  if (!profile || typeof profile !== "object") return false;
  const canonicalEmail = typeof OWNER_EMAIL === "string" ? OWNER_EMAIL.trim().toLowerCase() : "khshanhmwd700@gmail.com";
  const candidateEmail = String(profile.email || profile.username || "").trim().toLowerCase();
  return profile.role === "owner" || Boolean(canonicalEmail && candidateEmail === canonicalEmail);
}

async function saveOwnerTeamMemberEdit() {
  const allowed = await ensureActionAllowed("canOwner", null, "تعديل الفريق متاح للمالك فقط.");
  if (!allowed) return false;
  const fullName = (document.getElementById("ownerMemberNameInput")?.value || "").trim().slice(0, 140);
  const email = (document.getElementById("ownerMemberEmailInput")?.value || "").trim().toLowerCase().slice(0, 160);
  const university = (document.getElementById("ownerMemberUniInput")?.value || "").trim().slice(0, 140);
  const role = (document.getElementById("ownerMemberRoleSelect")?.value || "Contributor").trim();
  const roleToKeyMap = { "Super Admin": "super_admin", "Admin": "content_manager", "Reviewer": "reviewer", "Editor": "editor", "Contributor": "contributor", "Student": "student" };
  const roleKey = roleToKeyMap[role] || (typeof isAllowedRoleKey === "function" && isAllowedRoleKey(role) ? role : "contributor");
  if (!fullName || !email) { showToast("يرجى إدخال الاسم والبريد الإلكتروني للعضو."); return false; }
  if (typeof sbClient === "undefined" || !sbClient) { showToast("الخادم غير متاح؛ لم تُحفظ بيانات العضو."); return false; }
  try {
    const { data: target, error: lookupError } = await sbClient.from("profiles").select("id, email, role").eq("email", email).maybeSingle();
    if (lookupError || !target) throw lookupError || new Error("لا يوجد حساب مسجل بهذا البريد.");
    if (roleKey === "owner") throw new Error("لا يمكن منح رتبة المالك لأي حساب آخر.");
    if (isProtectedOwnerProfile(target)) throw new Error("حساب المالك الأصلي محمي ولا يمكن تعديله من هذه الشاشة.");
    const { data: saved, error: updateError } = await sbClient.from("profiles").update({ full_name: fullName, university: university, university_name: university, role: roleKey }).eq("id", target.id).select("id, email, role").maybeSingle();
    if (updateError || !saved || saved.role !== roleKey || isProtectedOwnerProfile(saved)) throw updateError || new Error("لم يؤكد الخادم حفظ بيانات العضو.");
    if (typeof syncMemberInLocalStores === "function") syncMemberInLocalStores(target.id, { full_name: fullName, fullName: fullName, email: email, university: university, university_name: university, role: roleKey });
    if (typeof recordCloudActivity === "function") { try { await recordCloudActivity("تعديل بيانات عضو الفريق (" + fullName + ") — الرتبة: " + role); } catch (logError) { console.warn("Team activity log failed:", logError); } }
    ["ownerMemberNameInput", "ownerMemberEmailInput", "ownerMemberUniInput"].forEach((id) => { const el = document.getElementById(id); if (el) el.value = ""; });
    renderTeamHub();
    showToast("تم حفظ وتحديث بيانات عضو الفريق.");
    return true;
  } catch (error) { console.error("Team member update failed:", error); showToast("تعذر تحديث العضو: " + (error?.message || "خطأ غير معروف.")); return false; }
}

window.saveOwnerTeamMemberEdit = saveOwnerTeamMemberEdit;

async function updateMemberRole(userId, newRole) {
  const allowed = await ensureActionAllowed("canOwner", null, "تغيير رتب الأعضاء متاح للمالك فقط.");
  if (!allowed || !userId || typeof sbClient === "undefined" || !sbClient) return false;
  const roleKey = String(newRole || "").trim().toLowerCase();
  const allowedRoles = ["student", "contributor", "reviewer", "editor", "content_manager", "super_admin"];
  if (!allowedRoles.includes(roleKey)) { showToast("الرتبة المختارة غير مسموحة."); return false; }
  try {
    const { data: target, error: lookupError } = await sbClient.from("profiles").select("id, email, role").eq("id", userId).maybeSingle();
    if (lookupError || !target) throw lookupError || new Error("لم يُعثر على حساب العضو.");
    if (isProtectedOwnerProfile(target)) throw new Error("حساب المالك الأصلي محمي ولا يمكن تغيير رتبته.");
    const { data: saved, error } = await sbClient.from("profiles").update({ role: roleKey }).eq("id", userId).neq("role", "owner").select("id, email, role").maybeSingle();
    if (error || !saved || saved.role !== roleKey || isProtectedOwnerProfile(saved)) throw error || new Error("لم يؤكد الخادم حفظ الرتبة.");
    if (typeof syncMemberInLocalStores === "function") syncMemberInLocalStores(userId, { role: roleKey });
    if (typeof recordCloudActivity === "function") { try { await recordCloudActivity("تغيير رتبة عضو (" + userId + ") — " + roleKey); } catch (logError) { console.warn("Role activity log failed:", logError); } }
    if (typeof syncCloudNow === "function") { try { await syncCloudNow(); } catch (syncError) { console.warn("Member refresh failed:", syncError); } }
    renderTeamHub(); showToast("تم تحديث رتبة العضو."); return true;
  } catch (error) { console.error("Member role update failed:", error); showToast("تعذر تحديث رتبة العضو: " + (error?.message || "خطأ غير معروف.")); return false; }
}

async function saveMemberRoleFromRow(userId, selectId) {
  const allowed = await ensureActionAllowed("canOwner", null, "تغيير رتب الأعضاء متاح للمالك فقط.");
  if (!allowed) return false;
  const sel = document.getElementById(selectId);
  if (!sel || !userId || typeof updateMemberRole !== "function") return false;
  return await updateMemberRole(userId, sel.value);
}

async function toggleMemberSuspension(userId, currentlySuspended) {
  const allowed = await ensureActionAllowed("canOwner", null, "تفعيل أو إيقاف الحسابات متاح للمالك فقط.");
  if (!allowed || typeof sbClient === "undefined" || !sbClient || !userId) return false;
  const nextSuspended = !Boolean(currentlySuspended);
  try {
    const { data: target, error: lookupError } = await sbClient.from("profiles").select("id, email, role").eq("id", userId).maybeSingle();
    if (lookupError || !target) throw lookupError || new Error("لم يُعثر على حساب العضو.");
    if (isProtectedOwnerProfile(target)) throw new Error("لا يمكن إيقاف حساب المالك الأصلي أو تغيير حالته.");
    const { data: changed, error } = await sbClient.from("profiles").update({ is_suspended: nextSuspended, is_active: !nextSuspended }).eq("id", userId).neq("role", "owner").select("id, email, role, is_suspended, is_active").maybeSingle();
    if (error || !changed || isProtectedOwnerProfile(changed) || Boolean(changed.is_suspended) !== nextSuspended || Boolean(changed.is_active) === nextSuspended) throw error || new Error("لم يؤكد الخادم تحديث حالة الحساب أو أن حساب المالك محمي.");
    if (typeof syncMemberInLocalStores === "function") syncMemberInLocalStores(userId, { is_suspended: nextSuspended, isSuspended: nextSuspended, active: !nextSuspended, is_active: !nextSuspended });
    if (typeof recordCloudActivity === "function") { try { await recordCloudActivity((nextSuspended ? "إيقاف حساب عضو" : "إعادة تفعيل حساب عضو") + " (" + userId + ")"); } catch (logError) { console.warn("Suspension activity log failed:", logError); } }
    if (typeof syncCloudNow === "function") { try { await syncCloudNow(); } catch (syncError) { console.warn("Account refresh failed:", syncError); } }
    const latestStore = typeof loadStore === "function" ? loadStore() : null;
    if (latestStore) { const localTarget = (latestStore.users || []).find((x) => String(x.id) === String(userId)); if (localTarget) { localTarget.is_suspended = nextSuspended; localTarget.isSuspended = nextSuspended; localTarget.active = !nextSuspended; localTarget.is_active = !nextSuspended; if (typeof saveLocalStore === "function") saveLocalStore(latestStore); } }
    renderTeamHub(); showToast(nextSuspended ? "تم إيقاف الحساب" : "تمت إعادة تفعيل الحساب"); return true;
  } catch (error) { console.error("Member suspension update failed:", error); showToast("تعذر تحديث حالة الحساب: " + (error?.message || "خطأ غير معروف.")); return false; }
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
  const canChangeMembers = isActionAllowed("canOwner", null);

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
              const isSuspended = Boolean(u.is_suspended || u.isSuspended || u.active === false || u.is_active === false);
              const isActive = !isSuspended;
              const selectId = `roleSelect_${idx}`;
              const protectedOwner = isProtectedOwnerProfile(u);
              const roleOptions = Object.keys(roleMapObj).filter((rk) => rk !== "owner")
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
                      canChangeMembers && !protectedOwner
                        ? `
                      <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                        <select id="${selectId}" style="padding:5px 8px; border-radius:8px; border:1px solid var(--card-border); font-size:0.8rem;">${roleOptions}</select>
                        <button type="button" class="themed-btn" style="padding:5px 10px; font-size:0.76rem;" onclick="saveMemberRoleFromRow('${escapeJsAttr(u.id)}', '${selectId}')">حفظ</button>
                        ${u.role !== "super_admin" ? `<button type="button" class="${isSuspended ? "themed-btn" : "danger-btn"}" style="padding:5px 9px; font-size:0.76rem;" onclick="toggleMemberSuspension('${escapeJsAttr(u.id)}', ${isSuspended})">${isSuspended ? "تفعيل الحساب" : "إيقاف الحساب"}</button>` : ""}
                      </div>
                    `
                        : (isSuper && protectedOwner ? `<span class="muted-note">حساب المالك الأصلي محمي</span>` : "")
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
    const queued = await addQueueRequestToCloud({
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
    if (!queued?.success) { showToast("تعذر إرسال المقترح إلى الخادم؛ لم يُسجل الطلب.", "error"); return false; }
  } else { showToast("تعذر إرسال المقترح إلى الخادم؛ لم يُسجل الطلب.", "error"); return false; }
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

  const roleKey = typeof getActiveRoleKey === "function" ? getActiveRoleKey() : "contributor";
  const isOwner = typeof isTeamOwner === "function" ? isTeamOwner() : false;
  const approvalLevels = ["reviewer", "editor", "content_manager"];

  req.approvals = Array.isArray(req.approvals) ? req.approvals : [];
  const alreadyApproved = req.approvals.some((a) => a.role === roleKey);
  if (!alreadyApproved && approvalLevels.includes(roleKey)) {
    req.approvals.push({ role: roleKey, by: typeof getActorDisplayName === "function" ? getActorDisplayName() : "مراجع", at: new Date().toISOString() });
  } else if (isOwner) {
    req.ownerApproved = true;
  }

  const hasAllThree = approvalLevels.every((r) => req.approvals.some((a) => a.role === r));

  if (!hasAllThree) {
    saveLocalStore(store);
    const count = req.approvals.length;
    showToast(`تمت الموافقة (${count}/3) — بانتظار باقي الرتب العليا`);
    openPendingModal();
    return;
  }

  if (!isOwner) {
    saveLocalStore(store);
    showToast("اكتملت الموافقات الثلاث — بانتظار موافقة المالك (Owner)");
    openPendingModal();
    return;
  }

  const reviewerName = typeof getActorDisplayName === "function" ? getActorDisplayName() : "مراجع";
  const nowIso = new Date().toISOString();
  const nowStr = new Date().toLocaleString("ar-IQ");
  const fallbackDept = store.departments?.[0]?.key || "devices";
  let queueHandledByServer = false;

  if (req.reqType === "project") {
    if (typeof sbClient === "undefined" || !sbClient) { showToast("الخادم غير متاح؛ بقي طلب المشروع للمراجعة.", "error"); return false; }
    let publishResult;
    try { publishResult = await sbClient.rpc("biomedapp_publish_reviewed_project", { p_request_id: String(id) }); }
    catch (error) { console.error("Project publication failed:", error); showToast("تعذر نشر المشروع على الخادم؛ بقي طلبه للمراجعة.", "error"); return false; }
    const { data: published, error } = publishResult || {};
    if (error) { console.error("Project publication failed:", error); showToast("تعذر نشر المشروع على الخادم؛ بقي طلبه للمراجعة.", "error"); return false; }
    if (!published?.id || published.request_id !== String(id)) { showToast("لم يؤكد الخادم نشر المشروع؛ بقي طلبه للمراجعة.", "error"); return false; }
    queueHandledByServer = true;
    store.projects = Array.isArray(store.projects) ? store.projects : [];
    store.projects = [published, ...store.projects.filter((project) => String(project.request_id || "") !== String(id))];
    store.pendingRequests = (store.pendingRequests || []).filter((request) => String(request.id) !== String(id));
    if (typeof saveLocalStore === "function") saveLocalStore(store);
  } else if (req.reqType === "edit_item" && req.draftPayload) {
    const dk = store.items?.[req.deptKey] ? req.deptKey : fallbackDept;
    if (typeof upsertItemToCloud === "function") {
      const saved = await upsertItemToCloud(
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
      if (!saved?.success) return false;
    }
  } else if (req.reqType === "scientific_error_report") {
    const dk = store.items?.[req.deptKey] ? req.deptKey : fallbackDept;
    const targetItem = (store.items?.[dk] || []).find((x) => x.id === req.targetItemId);
    if (targetItem && typeof upsertItemToCloud === "function") {
      const saved = await upsertItemToCloud(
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
      if (!saved?.success) return false;
    }
  } else {
    const dk = store.items?.[req.deptKey] ? req.deptKey : fallbackDept;
    if (typeof upsertItemToCloud === "function") {
      const saved = await upsertItemToCloud(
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
      if (!saved?.success) return false;
    }
  }

  if (!queueHandledByServer && typeof removeQueueRequestFromCloud === "function") {
    const removed = await removeQueueRequestFromCloud(id);
    if (!removed?.success) { showToast("تم حفظ المحتوى، لكن تعذر تحديث قائمة المراجعة على الخادم.", "error"); return false; }
  } else if (!queueHandledByServer) { showToast("تعذر تحديث قائمة المراجعة على الخادم.", "error"); return false; }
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
    const removed = await removeQueueRequestFromCloud(id);
    if (!removed?.success) { showToast("تعذر رفض الطلب على الخادم.", "error"); return false; }
  } else { showToast("تعذر رفض الطلب على الخادم.", "error"); return false; }
  if (typeof recordCloudActivity === "function") {
    await recordCloudActivity(`إعادة/رفض بعد المراجعة: ${req?.title || id}`);
  }
  openPendingModal();
  showToast("تم إرجاع/رفض الطلب");
}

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
    const { data, error } = await sbClient.rpc("biomedapp_get_activity_logs");
    if (error || !Array.isArray(data)) {
      console.warn("Activity logs fetch warning:", error?.message || "Invalid server response");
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
  const allowedTypes = new Set([
    "application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml",
    "text/plain", "text/csv", "application/csv"
  ]);
  if (!allowedTypes.has(String(file.type || "").toLowerCase())) {
    showToast("نوع الملف غير مدعوم. استخدم PDF أو صورة أو ملف نصي/CSV.");
    e.target.value = "";
    return;
  }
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
  if (id === "guestTeamJoinOverlay") {
    box.style.display = "none";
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
      if (typeof saveLocalStore !== "function" || !saveLocalStore(parsed)) {
        showToast("تعذّر حفظ النسخة الاحتياطية محلياً. لم تُعتمد نسخة جديدة.");
        return;
      }
      const latest = typeof loadStore === "function" ? loadStore() : parsed;
      updateStatsAndCounters(latest);
      if (typeof renderDepartmentsGrid === "function") {
        renderDepartmentsGrid(latest);
      }
      if (typeof recordCloudActivity === "function") {
        await recordCloudActivity("استيراد نسخة احتياطية من ملف JSON");
      }
      // A backup import is local. Do not overwrite it with a cloud pull as part of the import.
      if (typeof applyRolePermissions === "function") {
        applyRolePermissions();
      }
      showToast("تم استيراد النسخة الاحتياطية محلياً. لم تُرفع محتوياتها إلى السحابة.");
    } catch (_) {
      showToast("ملف النسخة الاحتياطية غير صالح");
    } finally {
      e.target.value = "";
    }
  };
  reader.readAsText(file);
}

/* ============================================================================
   تشغيل التطبيق كـ Standalone / PWA + ربط الأزرار والنوافذ والتهيئة الأولية
   ============================================================================ */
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
        if (backdrop.id === "guestTeamJoinOverlay") {
          skipGuestTeamPrompt();
        } else {
          closeBox(backdrop.id);
        }
      }
    });
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    const openBoxes = Array.from(document.querySelectorAll(".modal-backdrop.open, .drawer-backdrop.open"));
    const topBox = openBoxes[openBoxes.length - 1];
    if (topBox?.id) {
      if (topBox.id === "guestTeamJoinOverlay") {
        skipGuestTeamPrompt();
      } else {
        closeBox(topBox.id);
      }
    }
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
  applySmartWelcomeVisibility();
  renderNewUserRedAlertBanner();
  showGuestTeamJoinIfNeeded();
  renderExternalNotifications();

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
  showGuestTeamJoinIfNeeded();
  renderExternalNotifications();
  await registerServiceWorkerSafely();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initBiomedApp, { once: true });
} else {
  initBiomedApp();
}
       
