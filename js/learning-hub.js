(function () {
  // Leave the old shared key untouched: its records have no verified owner.
  const TRACKS_KEY_PREFIX = "biomedapp_tracks_progress_v2:";
  let renderedProgressKey = null;
  const REVIEW_META_KEY = "biomedapp_review_meta_v1";

  const TRACKS_DATA = [
    {
      id: "track_devices",
      title: "مسار الأجهزة الطبية (Medical Instrumentation)",
      lessons: [
        "أساسيات الاستشعار الحيوي والمحولات (Sensors & Transducers)",
        "المضخمات الحيوية والمرشحات (Biopotential Amplifiers)",
        "جهاز تخطيط القلب (ECG) وتخطيط الدماغ (EEG)",
        "أجهزة التنفس الاصطناعي ومراقبة المريض (ICU Monitors)",
        "السلامة الكهربائية والمعايرة الدورية في المستشفيات"
      ]
    },
    {
      id: "track_imaging",
      title: "مسار التصوير الطبي (Medical Imaging)",
      lessons: [
        "فيزياء الأشعة السينية (X-Ray) وتكوين الصورة",
        "التصوير المقطعي المحوسب (CT Scan) وإعادة البناء",
        "الأمواج فوق الصوتية (Ultrasound) والدوبلر",
        "الرنين المغناطيسي (MRI) والمجالات المغناطيسية",
        "الحماية الإشعاعية وضبط الجودة (QA/QC)"
      ]
    },
    {
      id: "track_electronics",
      title: "مسار الإلكترونيات الطبية (Biomedical Electronics)",
      lessons: [
        "الدوائر التناظرية والمرشحات الفعالة (Active Filters)",
        "التحويل التناظري الرقمي (ADC) ومعالجة الإشارة",
        "المتحكمات الدقيقة (Arduino / Embedded) في النماذج الطبية",
        "العزل الكهربائي (Optical & Transformer Isolation)",
        "تصميم وتنفيذ مشروع تخرج طبي متكامل"
      ]
    }
  ];

  function esc(str) {
    if (typeof escapeText === "function") return escapeText(str || "");
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeResourceUrl(value) {
    const raw = String(value || "").trim();
    if (!raw || /[\u0000-\u0020\\]/.test(raw)) return "";
    try {
      const parsed = new URL(raw, typeof location !== "undefined" ? location.href : "https://biomedapp.invalid/");
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
    } catch (_) { return ""; }
  }

  function trackProgressKey() {
    const user = typeof getSessionUserSafe === "function" ? getSessionUserSafe() : null;
    return TRACKS_KEY_PREFIX + (typeof user?.id === "string" && user.id
      ? "account:" + encodeURIComponent(user.id)
      : "guest");
  }

  function loadProgress(storageKey) {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey) || "{}");
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch (_) {
      return {};
    }
  }

  function saveProgress(storageKey, data) {
    try {
      const encoded = JSON.stringify(data);
      localStorage.setItem(storageKey, encoded);
      return localStorage.getItem(storageKey) === encoded;
    } catch (_) {
      return false;
    }
  }

  function loadReviewMeta() {
    try {
      return JSON.parse(localStorage.getItem(REVIEW_META_KEY) || "[]");
    } catch (_) {
      return [];
    }
  }

  function saveReviewMeta(list) {
    localStorage.setItem(REVIEW_META_KEY, JSON.stringify(list));
  }

  function ensureLearningModal() {
    if (!document.getElementById("learningHubModal")) {
      const modal = document.createElement("div");
      modal.id = "learningHubModal";
      modal.className = "modal-backdrop";
      modal.innerHTML = `
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="learningHubTitle" style="max-width:780px;">
          <div class="modal-top">
            <h3 id="learningHubTitle">المسارات التعليمية، المكتبة المتقدمة، والتوثيق العلمي</h3>
            <button type="button" class="themed-btn" style="padding:5px 10px;" onclick="closeBox('learningHubModal')">✕</button>
          </div>
          <div class="filter-chips" style="margin-top:0; margin-bottom:12px;">
            <button type="button" class="chip-btn active" data-learning-tracks onclick="switchLearningTab('tracks', this)">المسارات التعليمية</button>
            <button type="button" class="chip-btn" onclick="switchLearningTab('library', this)">المكتبة حسب المرحلة والتصنيف</button>
            <button type="button" class="chip-btn" onclick="switchLearningTab('review', this)">سجل التوثيق والمراجعة العلمية</button>
          </div>
          <div id="learningTabTracks"><p id="academyLocalContext" role="status"></p><div id="learningTrackList"></div></div>
          <div id="learningTabLibrary" style="display:none;"></div>
          <div id="learningTabReview" style="display:none;"></div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.addEventListener("click", (e) => {
        if (e.target.id === "learningHubModal" && typeof closeBox === "function") {
          closeBox("learningHubModal");
        }
      });
    }
  }

  window.switchLearningTab = function (tab, btn) {
    document.querySelectorAll("#learningHubModal .chip-btn").forEach((b) => b.classList.remove("active"));
    if (btn) btn.classList.add("active");

    document.getElementById("learningTabTracks").style.display = tab === "tracks" ? "block" : "none";
    document.getElementById("learningTabLibrary").style.display = tab === "library" ? "block" : "none";
    document.getElementById("learningTabReview").style.display = tab === "review" ? "block" : "none";

    if (tab === "tracks") renderTracks();
    if (tab === "library") renderAdvancedLibrary();
    if (tab === "review") renderReviewRecords();
  };

  function academyStatus(message) {
    const status = document.getElementById("academyLocalContext");
    if (status) status.textContent = message;
  }

  function focusLesson(box, key) {
    [...box.querySelectorAll("[data-track-lesson]")].find(item => item.dataset.trackLesson === key)?.focus();
  }

  function renderTracks(focusKey = null) {
    const box = document.getElementById("learningTrackList");
    if (!box) return;
    const storageKey = trackProgressKey();
    renderedProgressKey = storageKey;
    const prog = loadProgress(storageKey);
    academyStatus("تقدّم دراسي شخصي محفوظ في هذا المتصفح فقط، وليس درجة أو شهادة ولا يُزامن للخادم.");

    box.innerHTML = TRACKS_DATA.map((track) => {
      const doneCount = track.lessons.filter((_, i) => prog[`${track.id}_${i}`] === true).length;
      const pct = Math.round((doneCount / track.lessons.length) * 100);
      const next = track.lessons.findIndex((_, i) => prog[track.id + "_" + i] !== true);
      const nextKey = track.id + "_" + next;
      return `
        <div class="spec-item" style="margin-bottom:10px;">
          <strong>${esc(track.title)} — التقدم: ${pct}% (${doneCount}/${track.lessons.length})</strong>
          <progress value="${doneCount}" max="${track.lessons.length}" aria-label="${esc(track.title)}" style="display:block; width:100%; margin-block:6px; accent-color:#08796f;"></progress>
          ${next < 0 ? "<p>أتممت علامات هذا المسار على هذا الجهاز.</p>" : '<button type="button" class="themed-btn" data-next-lesson="' + nextKey + '">تابع الدرس التالي</button>'}
          <div style="margin-top:8px; display:flex; flex-direction:column; gap:6px;">
            ${track.lessons
              .map((lesson, idx) => {
                const key = `${track.id}_${idx}`;
                const checked = prog[key] === true ? "checked" : "";
                return `
                  <label style="display:flex; align-items:center; gap:8px; font-size:0.84rem; cursor:pointer;">
                    <input type="checkbox" data-track-lesson="${key}" ${checked} onchange="window.__toggleTrackLesson('${key}', this.checked)" />
                    <span>${esc(lesson)}</span>
                  </label>
                `;
              })
              .join("")}
          </div>
        </div>
      `;
    }).join("");
    for (const next of box.querySelectorAll("[data-next-lesson]")) next.addEventListener("click", () => {
      if (renderedProgressKey !== trackProgressKey()) { renderTracks(); return; }
      focusLesson(box, next.dataset.nextLesson);
    });
    if (focusKey) focusLesson(box, focusKey);
  }

  window.__toggleTrackLesson = function (key, state) {
    const storageKey = trackProgressKey();
    if (renderedProgressKey !== storageKey) {
      renderTracks();
      return;
    }
    if (!TRACKS_DATA.some((track) => track.lessons.some((_, i) => key === `${track.id}_${i}`))) return;
    const prog = loadProgress(storageKey);
    prog[key] = state === true;
    const holdFocus = document.activeElement?.dataset.trackLesson === key;
    const saved = saveProgress(storageKey, prog);
    renderTracks(holdFocus ? key : null);
    academyStatus(saved ? "حُفظ التقدّم في هذا المتصفح فقط." : "تعذّر تأكيد حفظ التقدّم في هذا المتصفح.");
  };

  function renderAdvancedLibrary() {
    const box = document.getElementById("learningTabLibrary");
    if (!box) return;

    const store = typeof loadStore === "function" ? loadStore() : null;
    const metadata = (...values) => {
      for (const value of values) {
        if (typeof value === "string" && value.trim()) return value.trim();
        if (typeof value === "number" && Number.isFinite(value)) return String(value);
      }
      return "";
    };
    const resources = (Array.isArray(store?.library) ? store.library : [])
      .filter((r) => r && typeof r === "object" && !Array.isArray(r))
      .map((r) => ({
        title: r.title || "مصدر علمي",
        stage: metadata(r.stage, r.academicStage, r.academic_stage),
        category: metadata(r.category, r.cat),
        description: r.desc || r.description || "",
        url: safeResourceUrl(r.url)
      }));
    const tagsByField = Object.fromEntries(["stage", "category"].map((field) => [
      field,
      [...new Set(resources.map((r) => r[field]).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, "ar", { numeric: true }))
    ]));
    const options = (field, all, unknown) => {
      const tags = tagsByField[field];
      return `<option value="all">${all}</option>`
        + tags.map((tag, index) => `<option value="v${index}">${esc(tag)}</option>`).join("")
        + (resources.some((r) => !r[field]) ? `<option value="missing">${unknown}</option>` : "");
    };
    box.innerHTML = `
      <div class="spec-item" style="margin-bottom:10px;">
        <strong>المكتبة العلمية المصنفة</strong>
        <p>يعتمد الفرز على بيانات المصدر. المصادر التي لا تحمل مرحلة أو تصنيفاً تبقى ظاهرة ضمن «الكل».</p>
        <div style="display:flex; flex-wrap:wrap; gap:8px;">
          <label>المرحلة الدراسية
            <select data-library-stage>${options("stage", "كل المراحل", "المرحلة غير محددة")}</select>
          </label>
          <label>التصنيف
            <select data-library-category>${options("category", "كل التصنيفات", "التصنيف غير محدد")}</select>
          </label>
        </div>
        <p role="status" data-library-status></p>
      </div>
      <div class="specs-list" data-library-results></div>`;

    const stage = box.querySelector("[data-library-stage]");
    const category = box.querySelector("[data-library-category]");
    const status = box.querySelector("[data-library-status]");
    const results = box.querySelector("[data-library-results]");
    const matches = (field, select, value) => {
      if (select.value === "all") return true;
      if (select.value === "missing") return !value;
      return /^v\d+$/.test(select.value) && value === tagsByField[field][Number(select.value.slice(1))];
    };
    const render = () => {
      const visible = resources.filter((r) => matches("stage", stage, r.stage) && matches("category", category, r.category));
      status.textContent = `المصادر المعروضة: ${visible.length} من ${resources.length}`;
      results.innerHTML = visible.length
        ? visible.map((r) => `
          <div class="spec-item">
            <strong>${esc(r.title)}</strong>
            <p>المرحلة: ${esc(r.stage || "غير محددة")} • التصنيف: ${esc(r.category || "غير محدد")}</p>
            <p>${esc(r.description)}${r.url ? `<br/><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">فتح المصدر / الملف ↗</a>` : ""}</p>
          </div>`).join("")
        : `<div class="spec-item"><strong>${resources.length ? "لا توجد مصادر تطابق اختيارك." : "لا توجد مصادر مضافة في المكتبة بعد."}</strong></div>`;
    };
    stage.addEventListener("change", render);
    category.addEventListener("change", render);
    render();
  }

  function renderReviewRecords() {
    const box = document.getElementById("learningTabReview");
    if (!box) return;
    const list = loadReviewMeta();

    box.innerHTML = `
      <div class="info-box" style="margin-bottom:10px;">
        <h4 style="margin:0 0 8px;">توثيق حالة مراجعة مادة علمية</h4>
        <div class="field"><label>اسم الجهاز أو الموضوع *</label><input type="text" id="revItemNameInput" placeholder="مثال: جهاز تخطيط القلب ECG" /></div>
        <div class="field"><label>اسم الكاتب / المراجع العلمي *</label><input type="text" id="revAuthorInput" placeholder="اسم الطالب أو المشرف..." /></div>
        <div class="field">
          <label>حالة الاعتماد العلمي</label>
          <select id="revStatusSelect">
            <option value="معتمد علمياً">معتمد علمياً ✓</option>
            <option value="قيد المراجعة">قيد المراجعة</option>
            <option value="مسودة أولية">مسودة أولية</option>
            <option value="يحتاج تحديثاً">يحتاج تحديثاً</option>
          </select>
        </div>
        <div class="field"><label>المرجع العلمي الموثق</label><input type="text" id="revRefInput" placeholder="اسم الكتاب أو الدليل القياسي..." /></div>
        <button type="button" class="themed-btn" onclick="window.__addReviewRecord()">حفظ بطاقة التوثيق</button>
      </div>
      <div class="specs-list">
        ${
          list.length
            ? list
                .map(
                  (item) => `
                  <div class="spec-item">
                    <strong>${esc(item.title)} — [${esc(item.status)}]</strong>
                    <p>الكاتب/المراجع: ${esc(item.author)} • التاريخ: ${esc(item.date)}<br/>المرجع: ${esc(item.ref || "مرجع أكاديمي")}</p>
                  </div>
                `
                )
                .join("")
            : `<div class="spec-item"><strong>لا توجد بطاقات توثيق مسجلة بعد</strong><p>سجّل أول بطاقة مراجعة وتوثيق أعلاه.</p></div>`
        }
      </div>
    `;
  }

  window.__addReviewRecord = function () {
    const title = (document.getElementById("revItemNameInput")?.value || "").trim();
    const author = (document.getElementById("revAuthorInput")?.value || "").trim();
    const status = document.getElementById("revStatusSelect")?.value || "قيد المراجعة";
    const ref = (document.getElementById("revRefInput")?.value || "").trim();
    if (!title || !author) return;

    const list = loadReviewMeta();
    list.unshift({
      title,
      author,
      status,
      ref,
      date: new Date().toLocaleDateString("ar-IQ")
    });
    saveReviewMeta(list);
    renderReviewRecords();
  };

  window.openLearningHub = function () {
    ensureLearningModal();
    if (typeof closeBox === "function") closeBox("drawerBackdrop");
    const modal = document.getElementById("learningHubModal");
    if (!modal) return;
    modal.classList.add("open");
    const tab = modal.querySelector("[data-learning-tracks]");
    window.switchLearningTab("tracks", tab);
    tab.focus();
  };

  window.addEventListener("DOMContentLoaded", () => {
    ensureLearningModal();
    if (typeof sbClient !== "undefined") {
      sbClient?.auth?.onAuthStateChange?.(() => {
        setTimeout(() => {
          if (document.getElementById("learningHubModal")?.classList.contains("open")) renderTracks();
        }, 0);
      });
    }
  });
})();
