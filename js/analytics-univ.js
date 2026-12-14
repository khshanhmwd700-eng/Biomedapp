(function () {
  const UNIV_PROFILE_KEY = "biomedapp_univ_profile_v1";
  const CLEAN_FLAG = "biomedapp_univ_purged_v3";

  if (!localStorage.getItem(CLEAN_FLAG)) {
    localStorage.removeItem(UNIV_PROFILE_KEY);
    localStorage.setItem(CLEAN_FLAG, "1");
  }

  function esc(str) {
    if (typeof escapeText === "function") return escapeText(str || "");
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getSessionEmail() {
    if (typeof currentSessionUser !== "undefined" && currentSessionUser?.email) {
      return String(currentSessionUser.email).trim();
    }
    if (window.currentUser?.email) {
      return String(window.currentUser.email).trim();
    }
    return "";
  }

  function getDetectedUniversity() {
    if (typeof currentProfile !== "undefined" && currentProfile?.university) {
      return String(currentProfile.university).trim();
    }
    const email = getSessionEmail();
    if (email && typeof extractUniversityFromEmail === "function") {
      return String(extractUniversityFromEmail(email) || "").trim();
    }
    return "";
  }

  function loadUnivData() {
    const detectedUni = getDetectedUniversity();
    const profStage = (typeof currentProfile !== "undefined" && currentProfile?.stage)
      ? String(currentProfile.stage).trim()
      : "";

    let parsed = {};
    try {
      parsed = JSON.parse(localStorage.getItem(UNIV_PROFILE_KEY) || "{}");
    } catch (_) {
      parsed = {};
    }

    const university = detectedUni || parsed.university || "";
    const universities = Array.isArray(parsed.universities)
      ? [...new Set(parsed.universities.map((u) => String(u || "").trim()).filter(Boolean))]
      : [];

    if (university && !universities.includes(university)) {
      universities.unshift(university);
    }

    return {
      university,
      college: parsed.college || "",
      department: parsed.department || "",
      stage: parsed.stage || profStage || "",
      universities
    };
  }

  function saveUnivData(d) {
    localStorage.setItem(UNIV_PROFILE_KEY, JSON.stringify(d));
  }

  function computeStats() {
    const db = window.db || {};
    const depts = db.departments || {};
    const deptKeys = Object.keys(depts);

    let totalItems = 0;
    let topDeptName = "لا يوجد";
    let topDeptCount = -1;

    deptKeys.forEach((k) => {
      const list = Array.isArray(depts[k]?.items)
        ? depts[k].items
        : Array.isArray(depts[k]?.devices)
        ? depts[k].devices
        : [];
      totalItems += list.length;
      if (list.length > topDeptCount) {
        topDeptCount = list.length;
        topDeptName = depts[k]?.title || depts[k]?.name || k;
      }
    });

    const termsCount = Array.isArray(db.dictionary) ? db.dictionary.length : 0;
    const projectsCount = Array.isArray(db.projects) ? db.projects.length : 0;
    const pendingCount = Array.isArray(db.pendingRequests) ? db.pendingRequests.length : 0;
    const membersCount = Array.isArray(db.teamMembers) ? db.teamMembers.length : 1;

    return {
      deptCount: deptKeys.length,
      totalItems,
      termsCount,
      projectsCount,
      pendingCount,
      membersCount,
      topDeptName,
      topDeptCount: Math.max(0, topDeptCount)
    };
  }

  function ensureAnalyticsModal() {
    if (!document.getElementById("analyticsUnivModal")) {
      const modal = document.createElement("div");
      modal.id = "analyticsUnivModal";
      modal.className = "modal-backdrop";
      modal.innerHTML = `
        <div class="modal" style="max-width:760px;">
          <div class="modal-top">
            <h3>لوحة التحليلات والإحصائيات ونظام الجامعات</h3>
            <button type="button" class="themed-btn" style="padding:5px 10px;" onclick="closeBox('analyticsUnivModal')">✕</button>
          </div>
          <div id="analyticsStatsGrid" class="specs-list" style="margin-bottom:12px;"></div>
          <div class="info-box">
            <h3 class="info-box-title">الهوية الأكاديمية ونظام الجامعات</h3>
            <div class="field"><label for="univNameInput">الجامعة</label><input type="text" id="univNameInput" placeholder="تُستخرج من الإيميل الجامعي أو اكتب جامعتك..." /></div>
            <div class="field"><label for="collegeNameInput">الكلية</label><input type="text" id="collegeNameInput" placeholder="مثال: كلية الهندسة أو كلية العلوم..." /></div>
            <div class="field"><label for="deptNameInput">القسم العلمي</label><input type="text" id="deptNameInput" placeholder="مثال: هندسة الطب الحياتي..." /></div>
            <div class="field"><label for="stageNameInput">المرحلة الدراسية / الصفة</label><input type="text" id="stageNameInput" placeholder="مثال: المرحلة الثانية / باحث..." /></div>
            <button type="button" class="themed-btn" onclick="saveUnivSettings()">حفظ البيانات الأكاديمية</button>
          </div>
          <div id="registeredUnivsBox" class="specs-list"></div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.addEventListener("click", (e) => {
        if (e.target.id === "analyticsUnivModal" && typeof closeBox === "function") {
          closeBox("analyticsUnivModal");
        }
      });
    }

    if (!document.getElementById("openAnalyticsUnivBtn")) {
      const welcomeActions = document.querySelector("#smartWelcomeBanner > div:last-child");
      if (welcomeActions) {
        const btn = document.createElement("button");
        btn.id = "openAnalyticsUnivBtn";
        btn.type = "button";
        btn.className = "themed-btn";
        btn.style.padding = "5px 10px";
        btn.style.fontSize = "0.77rem";
        btn.textContent = "الإحصائيات والجامعات";
        btn.onclick = () => window.openAnalyticsUniv();
        welcomeActions.appendChild(btn);
      }
    }
  }

  function renderAnalyticsAndUniv() {
    const s = computeStats();
    const statsGrid = document.getElementById("analyticsStatsGrid");
    if (statsGrid) {
      statsGrid.innerHTML = `
        <div class="spec-item">
          <strong>مؤشرات المحتوى والتفاعل الحية</strong>
          <p>• عدد الأقسام العلمية: ${s.deptCount} • إجمالي الأجهزة والمواضيع: ${s.totalItems}
• المصطلحات الطبية المسجلة: ${s.termsCount} • المشاريع الطلابية: ${s.projectsCount}
• أعضاء الفريق المسجلون: ${s.membersCount} • المساهمات بانتظار المراجعة: ${s.pendingCount}
• أكثر الأقسام محتوىً ونشاطاً: ${esc(s.topDeptName)} (${s.topDeptCount} عنصر)</p>
        </div>
      `;
    }

    const u = loadUnivData();
    const uIn = document.getElementById("univNameInput");
    const cIn = document.getElementById("collegeNameInput");
    const dIn = document.getElementById("deptNameInput");
    const stIn = document.getElementById("stageNameInput");
    if (uIn) uIn.value = u.university || "";
    if (cIn) cIn.value = u.college || "";
    if (dIn) dIn.value = u.department || "";
    if (stIn) stIn.value = u.stage || "";

    const listBox = document.getElementById("registeredUnivsBox");
    if (listBox) {
      const list = Array.isArray(u.universities) ? u.universities : [];
      listBox.innerHTML = `
        <div class="spec-item">
          <strong>الجامعات المسجلة (${list.length})</strong>
          <p>${list.length ? list.map((name) => `• ${esc(name)}`).join("<br/>") : "لا توجد جامعات مسجلة بعد — تُضاف تلقائياً عند إدخال جامعة أو تسجيل حساب جامعي."}</p>
        </div>
      `;
    }
  }

  window.saveUnivSettings = async function () {
    const u = loadUnivData();
    const uni = (document.getElementById("univNameInput")?.value || "").trim();
    const col = (document.getElementById("collegeNameInput")?.value || "").trim();
    const dep = (document.getElementById("deptNameInput")?.value || "").trim();
    const stg = (document.getElementById("stageNameInput")?.value || "").trim();

    u.university = uni;
    u.college = col;
    u.department = dep;
    u.stage = stg;
    if (!Array.isArray(u.universities)) u.universities = [];
    if (uni && !u.universities.includes(uni)) u.universities.push(uni);

    saveUnivData(u);

    if (typeof currentProfile !== "undefined" && currentProfile && typeof sb !== "undefined" && sb && currentSessionUser?.id) {
      currentProfile.university = uni;
      if (stg || dep) {
        currentProfile.stage = stg || dep;
      }
      try {
        await sb.from("profiles").update({
          university: uni,
          stage: currentProfile.stage || ""
        }).eq("id", currentSessionUser.id);
      } catch (_) {}
    }

    if (typeof applyRolePermissions === "function") {
      applyRolePermissions();
    }
    renderAnalyticsAndUniv();
    if (typeof showToast === "function") {
      showToast("تم حفظ البيانات الأكاديمية");
    }
  };

  window.openAnalyticsUniv = function () {
    ensureAnalyticsModal();
    if (typeof closeBox === "function") closeBox("drawerBackdrop");
    const modal = document.getElementById("analyticsUnivModal");
    if (!modal) return;
    modal.classList.add("open");
    renderAnalyticsAndUniv();
  };

  window.addEventListener("DOMContentLoaded", ensureAnalyticsModal);
})();
