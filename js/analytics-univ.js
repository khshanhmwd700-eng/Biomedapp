(function () {
  const UNIV_PROFILE_KEY = "biomedapp_univ_profile_v1";

  function esc(str) {
    if (typeof escapeText === "function") return escapeText(str || "");
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadUnivData() {
    try {
      return JSON.parse(
        localStorage.getItem(UNIV_PROFILE_KEY) ||
          '{"university":"جامعة الشطرة","college":"كلية الهندسة","department":"هندسة الطب الحياتي","stage":"المرحلة الثانية","universities":["جامعة الشطرة","جامعة بغداد","جامعة النهرين","الجامعة التكنولوجية"]}'
      );
    } catch (_) {
      return {
        university: "جامعة الشطرة",
        college: "كلية الهندسة",
        department: "هندسة الطب الحياتي",
        stage: "المرحلة الثانية",
        universities: ["جامعة الشطرة", "جامعة بغداد", "جامعة النهرين", "الجامعة التكنولوجية"]
      };
    }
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
            <h3 class="info-box-title">الهوية الأكاديمية ونظام الجامعات العربية</h3>
            <div class="field"><label>الجامعة</label><input type="text" id="univNameInput" placeholder="مثال: جامعة الشطرة" /></div>
            <div class="field"><label>الكلية</label><input type="text" id="collegeNameInput" placeholder="مثال: كلية الهندسة" /></div>
            <div class="field"><label>القسم العلمي</label><input type="text" id="deptNameInput" placeholder="مثال: هندسة الطب الحياتي" /></div>
            <div class="field"><label>المرحلة الدراسية</label><input type="text" id="stageNameInput" placeholder="مثال: المرحلة الثانية" /></div>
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
          <strong>الجامعات المشاركة في الشبكة الأكاديمية (${list.length})</strong>
          <p>${list.map((name) => `• ${esc(name)}`).join("<br/>")}</p>
        </div>
      `;
    }
  }

  window.saveUnivSettings = function () {
    const u = loadUnivData();
    const uni = (document.getElementById("univNameInput")?.value || "").trim() || "جامعة الشطرة";
    const col = (document.getElementById("collegeNameInput")?.value || "").trim() || "كلية الهندسة";
    const dep = (document.getElementById("deptNameInput")?.value || "").trim() || "هندسة الطب الحياتي";
    const stg = (document.getElementById("stageNameInput")?.value || "").trim() || "المرحلة الثانية";

    u.university = uni;
    u.college = col;
    u.department = dep;
    u.stage = stg;
    if (!Array.isArray(u.universities)) u.universities = [];
    if (!u.universities.includes(uni)) u.universities.push(uni);

    saveUnivData(u);
    renderAnalyticsAndUniv();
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
