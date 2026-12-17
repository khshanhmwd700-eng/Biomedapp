(function () {
  const BEST_SCORE_KEY = "biomedapp_quiz_best_v1";
  let currentQuestions = [];
  let userAnswers = {};

  function esc(str) {
    if (typeof escapeText === "function") return escapeText(str || "");
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function resolveDbSources() {
    const sources = [];
    if (window.db && typeof window.db === "object") sources.push(window.db);

    for (const k of Object.keys(window)) {
      try {
        const v = window[k];
        if (v && typeof v === "object" && v !== window.db && (v.departments || v.dictionary || v.items)) {
          sources.push(v);
        }
      } catch (_) {}
    }

    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        const raw = localStorage.getItem(key);
        if (!raw || raw.length > 2500000) continue;
        if (raw.includes('"departments"') || raw.includes('"items"')) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") sources.push(parsed);
        }
      }
    } catch (_) {}

    return sources;
  }

  function getDepartments() {
    const map = new Map();
    const sources = resolveDbSources();

    sources.forEach((src) => {
      // 1) store.items ككائن: { devices: [...], imaging: [...] }
      if (src.items && typeof src.items === "object" && !Array.isArray(src.items)) {
        const deptsArr = Array.isArray(src.departments) ? src.departments : [];
        const deptTitleByKey = {};
        deptsArr.forEach((d) => {
          if (d && d.key) deptTitleByKey[d.key] = d.title || d.key;
        });

        Object.keys(src.items).forEach((deptKey) => {
          const list = src.items[deptKey];
          if (!Array.isArray(list)) return;
          const title = deptTitleByKey[deptKey] || deptKey;
          if (!map.has(deptKey)) {
            map.set(deptKey, { key: deptKey, title, items: [] });
          }
          const entry = map.get(deptKey);
          const existingTitles = new Set(entry.items.map((x) => x.title || x.name || ""));
          list.forEach((it) => {
            if (!it || typeof it !== "object") return;
            const t = it.title || it.name || it.arTitle || it.enTitle || "";
            if (!existingTitles.has(t)) {
              existingTitles.add(t);
              entry.items.push(it);
            }
          });
        });
      }

      // 2) src.departments ككائن يحتوي items/devices (شكل قديم)
      const depts = src?.departments;
      if (depts && typeof depts === "object" && !Array.isArray(depts)) {
        Object.keys(depts).forEach((key) => {
          const dept = depts[key];
          const items = Array.isArray(dept?.items)
            ? dept.items
            : Array.isArray(dept?.devices)
            ? dept.devices
            : [];
          const title = dept?.title || dept?.name || dept?.label || key;
          if (!map.has(key)) {
            map.set(key, { key, title, items: [] });
          }
          const entry = map.get(key);
          const existingTitles = new Set(entry.items.map((x) => x.title || x.name || ""));
          items.forEach((it) => {
            if (!it || typeof it !== "object") return;
            const t = it.title || it.name || it.arTitle || it.enTitle || "";
            if (!existingTitles.has(t)) {
              existingTitles.add(t);
              entry.items.push(it);
            }
          });
        });
      }
    });

    return Array.from(map.values());
  }

  function buildQuestions(deptKey) {
    const depts = getDepartments();
    const targetDepts =
      deptKey && deptKey !== "ALL"
        ? depts.filter((d) => d.key === deptKey)
        : depts;

    const pool = [];

    targetDepts.forEach((d) => {
      d.items.forEach((it) => {
        const title = it.title || it.name || it.arTitle || it.enTitle || "جهاز طبي";
        const qText =
          it.quizQ ||
          it.question ||
          `ما مبدأ العمل أو الوظيفة الأساسية لـ (${title})؟`;
        const aText =
          it.quizA ||
          it.answer ||
          it.physics ||
          it.purpose ||
          it.desc ||
          it.description ||
          "يعتمد على قياس أو معالجة الإشارات والظواهر الطبية الحيوية بدقة وأمان.";

        pool.push({
          id: `db_${d.key}_${title}_${Math.random().toString(36).slice(2, 6)}`,
          deptTitle: d.title,
          question: qText,
          modelAnswer: aText,
          explanation: `المرجع داخل الموسوعة: قسم (${d.title}) — موضوع (${title}). ركّز في إجابتك على الفكرة الفيزيائية/الهندسية والوظيفة السريرية.`,
          keywords: [title, it.enTitle, it.acronym]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .split(/\s+/)
            .filter((w) => w.length >= 2)
        });
      });
    });

    const broadBank = [
      {
        id: "fb_ecg",
        deptTitle: "الأجهزة الطبية",
        question: "ما وظيفة المضخم التفاضلي (Differential Amplifier) في أجهزة قياس الإشارات الحيوية مثل ECG؟",
        modelAnswer: "تكبير فرق الجهد بين الأقطاب وتقليل الضوضاء المشتركة مثل تداخل شبكة الكهرباء.",
        explanation: "الإشارات الحيوية ضعيفة جداً وترافقها ضوضاء مشتركة، لذا يُعد المضخم التفاضلي أساسياً لتحسين نسبة الإشارة إلى الضوضاء.",
        keywords: ["مضخم", "تفاضلي", "ضوضاء", "differential", "noise", "cmrr"]
      },
      {
        id: "fb_us",
        deptTitle: "أجهزة التصوير الطبي",
        question: "كيف يؤثر رفع تردد الموجات فوق الصوتية (MHz) على الصورة الطبية؟",
        modelAnswer: "يزيد الدقة المكانية للتفاصيل السطحية ولكنه يقلل عمق الاختراق داخل الأنسجة.",
        explanation: "التردد الأعلى يعني طولاً موجياً أقصر (دقة أفضل) وامتصاصاً أعلى في الأنسجة (عمق أقل).",
        keywords: ["تردد", "دقة", "عمق", "frequency", "resolution", "depth"]
      },
      {
        id: "fb_cal",
        deptTitle: "السلامة والمعايرة",
        question: "لماذا تُعد المعايرة الدورية والسلامة الكهربائية ضروريتين في الأجهزة الطبية؟",
        modelAnswer: "لضمان دقة القراءات التشخيصية وحماية المريض والمشغل من المخاطر الكهربائية.",
        explanation: "انحراف المعايرة قد يؤدي لقراءة غير دقيقة، والسلامة الكهربائية تمنع تسرب التيار للمريض.",
        keywords: ["معايرة", "سلامة", "دقة", "تيار", "calibration", "safety"]
      },
      {
        id: "fb_eeg",
        deptTitle: "الإشارات الحيوية",
        question: "ما الفارق الأساسي في سعة وتردد إشارة تخطيط الدماغ (EEG) مقارنة بإشارة القلب (ECG)؟",
        modelAnswer: "إشارة EEG أصغر بكثير من حيث السعة (بالميكروفولت مقابل الميلي فولت) وذات نطاق ترددي منخفض غالباً.",
        explanation: "صغر سعة EEG يجعلها أكثر عرضة للتأثر بالضوضاء العضلية (EMG) والرمش وحركة الأقطاب.",
        keywords: ["دماغ", "قلب", "ميكروفولت", "تردد", "eeg", "ecg"]
      },
      {
        id: "fb_spo2",
        deptTitle: "الأجهزة الطبية",
        question: "على أي مبدأ بصري يعتمد مقياس التأكسج النبضي (Pulse Oximeter - SpO2)؟",
        modelAnswer: "قياس اختلاف امتصاص الهيموغلوبين المؤكسج وغير المؤكسج لطولين موجيين غالباً أحمر (660nm) وأشعة تحت حمراء (940nm).",
        explanation: "تغير نسبة الامتصاص مع النبض الشرياني يسمح بحساب تشبع الأكسجين في الدم دون سحب عينة.",
        keywords: ["أكسجين", "هيموغلوبين", "طول موجي", "نبض", "spo2", "oximeter"]
      },
      {
        id: "fb_xray",
        deptTitle: "أجهزة التصوير الطبي",
        question: "ما العلاقة بين جهد الأنبوب (kVp) والتيار (mAs) في جهاز الأشعة السينية (X-Ray)؟",
        modelAnswer: "kVp يتحكم في قدرة اختراق الأشعة وطاقتها، بينما mAs يتحكم في كمية الأشعة المنتجة.",
        explanation: "رفع kVp يزيد الاختراق ويقلل التباين، بينما رفع mAs يزيد كثافة التعريض على الكاشف.",
        keywords: ["أشعة", "اختراق", "كمية", "kvp", "mas", "xray"]
      },
      {
        id: "fb_vent",
        deptTitle: "أجهزة العناية والإنعاش",
        question: "ما المقصود بضغط نهاية الزفير الإيجابي (PEEP) في أجهزة التنفس الاصطناعي (Ventilator)؟",
        modelAnswer: "إبقاء ضغط إيجابي في المسالك والحويصلات الهوائية بنهاية الزفير لمنع انطباقها وتحسين التبادل الغازي.",
        explanation: "منع انغلاق الحويصلات يحافظ على مساحة التبادل الغازي ويقلل الجهد التنفسي.",
        keywords: ["تنفس", "زفير", "ضغط", "حويصلات", "peep", "ventilator"]
      },
      {
        id: "fb_sensor",
        deptTitle: "المتحسسات والقياسات",
        question: "ما الفرق العام بين المتحسس (Sensor) والمحول (Transducer) في القياسات الطبية؟",
        modelAnswer: "المتحسس يستشعر متغيراً فيزيائياً أو حيوياً، والمحول يحوّل الطاقة أو الإشارة من شكل إلى آخر.",
        explanation: "في كثير من التطبيقات الهندسية يُستخدم المصطلحان للدلالة على عنصر التحويل الأولي في منظومة القياس.",
        keywords: ["متحسس", "حساس", "محول", "إشارة", "sensor", "transducer"]
      }
    ];

    const shuffledPool = shuffleArray(pool);
    const shuffledFallback = shuffleArray(broadBank);

    const combined = [...shuffledPool];
    for (const fb of shuffledFallback) {
      if (combined.length >= 6) break;
      combined.push(fb);
    }

    return shuffleArray(combined).slice(0, 5);
  }

  function ensureQuizModal() {
    if (!document.getElementById("quizBankModal")) {
      const modal = document.createElement("div");
      modal.id = "quizBankModal";
      modal.className = "modal-backdrop";
      modal.innerHTML = `
        <div class="modal" style="max-width:760px;">
          <div class="modal-top">
            <h3>بنك الأسئلة والاختبارات التفاعلية</h3>
            <button type="button" class="themed-btn" style="padding:5px 10px;" onclick="closeBox('quizBankModal')">✕</button>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-bottom:12px;">
            <select id="quizDeptFilter" onchange="startQuizBankSession()" style="flex:1; min-width:180px; padding:8px 10px; border-radius:10px; border:1px solid var(--card-border);">
              <option value="ALL">كل الأقسام العلمية</option>
            </select>
            <button type="button" class="themed-btn" onclick="startQuizBankSession()">توليد أسئلة جديدة</button>
            <span id="quizBestBadge" class="pulse-pill">أعلى نتيجة: 0</span>
          </div>
          <div id="quizBankQuestionsBox" class="specs-list"></div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:12px;">
            <button type="button" class="themed-btn" onclick="gradeQuizBankSession()">تصحيح الاختبار وعرض التفسير</button>
          </div>
          <div id="quizBankResultBox" style="margin-top:12px;"></div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.addEventListener("click", (e) => {
        if (e.target.id === "quizBankModal" && typeof closeBox === "function") {
          closeBox("quizBankModal");
        }
      });
    }

    const select = document.getElementById("quizDeptFilter");
    if (select) {
      const prev = select.value || "ALL";
      const depts = getDepartments();
      select.innerHTML =
        `<option value="ALL">كل الأقسام العلمية</option>` +
        depts.map((d) => `<option value="${esc(d.key)}">${esc(d.title)}</option>`).join("");
      select.value = prev;
    }

    if (!document.getElementById("openQuizBankBtn")) {
      const welcomeActions = document.querySelector("#smartWelcomeBanner > div:last-child");
      if (welcomeActions) {
        const btn = document.createElement("button");
        btn.id = "openQuizBankBtn";
        btn.type = "button";
        btn.className = "themed-btn";
        btn.style.padding = "5px 10px";
        btn.style.fontSize = "0.77rem";
        btn.textContent = "بنك الأسئلة";
        btn.onclick = () => window.openQuizBank();
        welcomeActions.appendChild(btn);
      }
    }

    updateBestBadge();
  }

  function updateBestBadge() {
    const badge = document.getElementById("quizBestBadge");
    if (!badge) return;
    const best = localStorage.getItem(BEST_SCORE_KEY) || "0";
    badge.textContent = `أعلى نتيجة: ${best}`;
  }

  window.startQuizBankSession = function () {
    const deptKey = document.getElementById("quizDeptFilter")?.value || "ALL";
    currentQuestions = buildQuestions(deptKey);
    userAnswers = {};

    const resultBox = document.getElementById("quizBankResultBox");
    if (resultBox) resultBox.innerHTML = "";

    const box = document.getElementById("quizBankQuestionsBox");
    if (!box) return;

    box.innerHTML = currentQuestions
      .map((q, idx) => `
        <div class="spec-item">
          <strong>سؤال ${idx + 1} (${esc(q.deptTitle)}): ${esc(q.question)}</strong>
          <div class="field" style="margin-top:8px; margin-bottom:0;">
            <textarea
              rows="2"
              placeholder="اكتب إجابتك المختصرة هنا..."
              oninput="window.__setQuizAnswer('${esc(q.id)}', this.value)"
            ></textarea>
          </div>
          <div id="quiz_fb_${esc(q.id)}" style="margin-top:6px; font-size:0.82rem;"></div>
        </div>
      `)
      .join("");
  };

  window.__setQuizAnswer = function (qid, val) {
    userAnswers[qid] = val || "";
  };

  window.gradeQuizBankSession = function () {
    if (!currentQuestions.length) return;
    let score = 0;

    currentQuestions.forEach((q) => {
      const ans = (userAnswers[q.id] || "").trim();
      const ansLower = ans.toLowerCase();
      const matchedKw = q.keywords.filter((k) => ansLower.includes(k));
      const isGood = ans.length >= 12 && (matchedKw.length >= 1 || ans.length >= 30);
      if (isGood) score += 1;

      const fbEl = document.getElementById(`quiz_fb_${q.id}`);
      if (fbEl) {
        fbEl.innerHTML = `
          <div style="padding:8px; border-radius:8px; background:rgba(25,184,176,0.08);">
            <strong>${isGood ? "إجابة جيدة ✓" : "تحتاج توضيحاً أو ربطاً بالمصطلحات العلمية"}</strong><br/>
            <span>الإجابة النموذجية: ${esc(q.modelAnswer)}</span><br/>
            <em>التفسير: ${esc(q.explanation)}</em>
          </div>
        `;
      }
    });

    const prevBest = parseInt(localStorage.getItem(BEST_SCORE_KEY) || "0", 10);
    if (score > prevBest) {
      localStorage.setItem(BEST_SCORE_KEY, String(score));
      updateBestBadge();
    }

    const resultBox = document.getElementById("quizBankResultBox");
    if (resultBox) {
      resultBox.innerHTML = `
        <div class="spec-item">
          <strong>نتيجة الاختبار: ${score} من ${currentQuestions.length}</strong>
          <p>تم عرض الإجابات النموذجية والتفسيرات أسفل كل سؤال للمراجعة.</p>
        </div>
      `;
    }
  };

  window.openQuizBank = function () {
    ensureQuizModal();
    if (typeof closeBox === "function") closeBox("drawerBackdrop");
    const modal = document.getElementById("quizBankModal");
    if (!modal) return;
    modal.classList.add("open");
    startQuizBankSession();
  };

  window.addEventListener("DOMContentLoaded", ensureQuizModal);
})();
