(function () {
  function esc(str) {
    if (typeof escapeText === "function") return escapeText(str || "");
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function flattenStrings(obj, depth) {
    if (!obj || depth > 5) return "";
    if (typeof obj === "string" || typeof obj === "number") return String(obj);
    if (Array.isArray(obj)) {
      return obj.map((v) => flattenStrings(v, depth + 1)).join(" ");
    }
    if (typeof obj === "object") {
      return Object.values(obj).map((v) => flattenStrings(v, depth + 1)).join(" ");
    }
    return "";
  }

  function pickFirstText(obj, keys, fallback) {
    if (!obj || typeof obj !== "object") return fallback || "";
    for (const k of keys) {
      if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== "") {
        return String(obj[k]).trim();
      }
    }
    return fallback || "";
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
        if (raw.includes('"departments"') || raw.includes('"dictionary"') || raw.includes('"items"')) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") sources.push(parsed);
        }
      }
    } catch (_) {}

    return sources;
  }

  function getAllItems() {
    const out = [];
    const seen = new Set();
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
          list.forEach((item) => {
            if (!item || typeof item !== "object") return;
            const sig = item.id || `${deptKey}::${pickFirstText(item, ["title", "name", "enTitle"], "")}`;
            if (seen.has(sig)) return;
            seen.add(sig);
            out.push({
              deptKey,
              deptTitle: deptTitleByKey[deptKey] || deptKey,
              item
            });
          });
        });
      }

      // 2) src.departments ككائن يحتوي items/devices (شكل قديم)
      const depts = src?.departments;
      if (depts && typeof depts === "object" && !Array.isArray(depts)) {
        Object.keys(depts).forEach((key) => {
          const dept = depts[key];
          const list = Array.isArray(dept?.items)
            ? dept.items
            : Array.isArray(dept?.devices)
            ? dept.devices
            : [];
          list.forEach((item) => {
            if (!item || typeof item !== "object") return;
            const sig = item.id || `${key}::${pickFirstText(item, ["title", "name", "enTitle"], "")}`;
            if (seen.has(sig)) return;
            seen.add(sig);
            out.push({
              deptKey: key,
              deptTitle: pickFirstText(dept, ["title", "name", "label"], key),
              item
            });
          });
        });
      }

      // 3) src.items كمصفوفة (شكل قديم)
      if (Array.isArray(src?.items)) {
        src.items.forEach((item) => {
          if (!item || typeof item !== "object") return;
          const sig = item.id || `root::${pickFirstText(item, ["title", "name", "enTitle"], "")}`;
          if (seen.has(sig)) return;
          seen.add(sig);
          out.push({
            deptKey: item.deptKey || "general",
            deptTitle: item.deptTitle || "الموسوعة",
            item
          });
        });
      }
    });

    return out;
  }

  function getAllTerms() {
    const out = [];
    const seen = new Set();
    const sources = resolveDbSources();

    sources.forEach((src) => {
      const list = Array.isArray(src?.dictionary)
        ? src.dictionary
        : Array.isArray(src?.terms)
        ? src.terms
        : Array.isArray(src?.glossary)
        ? src.glossary
        : [];
      list.forEach((t) => {
        if (!t || typeof t !== "object") return;
        const sig = t.id || `${pickFirstText(t, ["en", "term", "title"], "")}::${pickFirstText(t, ["ar", "arabic"], "")}`;
        if (seen.has(sig)) return;
        seen.add(sig);
        out.push(t);
      });
    });

    return out;
  }

  function normalizeTokens(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[()[\]{}.,،؛:!?/\\\-_+="']/g, " ")
      .split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 1);
  }

  function buildEducationalExplanation(queryText, mode) {
    const clean = (queryText || "").trim() || "الأجهزة والمفاهيم الطبية الحيوية";
    const lower = clean.toLowerCase();

    if (lower.includes("ecg") || lower.includes("electrocardiograph") || clean.includes("تخطيط القلب")) {
      return {
        heading: "شرح علمي: جهاز تخطيط القلب الكهربائي (Electrocardiograph - ECG)",
        body:
          "• الفكرة العلمية: يلتقط الفروق الجهدية الكهربائية الدقيقة الناتجة عن إزالة استقطاب عضلة القلب وإعادة استقطابها عبر أقطاب موضوعة على الجلد.\n" +
          "• آلية العمل: تمر الإشارة الضعيفة (بحدود الميلي فولت) عبر مضخم تفاضلي عالي الدقة، ثم تُرشّح من الضوضاء وتُعرض أو تُطبع كموجات (P, QRS, T).\n" +
          "• الاستخدام والانتباه: يُستخدم لتقييم النظم القلبية ونقص التروية؛ ويجب الانتباه لجودة تماس الأقطاب، وتقليل تداخل الشبكة الكهربائية، والالتزام بمعايير السلامة الكهربائية للمريض."
      };
    }

    if (lower.includes("ultrasound") || clean.includes("فوق الصوتية") || clean.includes("سونار")) {
      return {
        heading: "شرح علمي: التصوير بالأمواج فوق الصوتية (Ultrasound)",
        body:
          "• الفكرة العلمية: يعتمد على إرسال نبضات صوتية بترددات أعلى من السمع البشري واستقبال صداها المنعكس من الحدود الفاصلة بين الأنسجة المختلفة.\n" +
          "• العلاقة الهندسية: زيادة التردد (MHz) تحسّن دقة التفاصيل السطحية وتقلل العمق، بينما خفض التردد يزيد الاختراق للأنسجة الأعمق.\n" +
          "• الاستخدام والانتباه: آمن لعدم استخدامه للإشعاع المؤين، ويتطلب استخدام جل الاقتران لتقليل انعكاس الموجات عند سطح الجلد وضبط الكسب (Gain) والعمق بدقة."
      };
    }

    if (lower.includes("sensor") || lower.includes("transducer") || clean.includes("حساس") || clean.includes("متحسس")) {
      return {
        heading: `شرح علمي: المتحسس / الحساس (${clean})`,
        body:
          "• الفكرة العلمية: يحوّل متغيراً فيزيائياً أو حيوياً (مثل الضغط، الحرارة، التدفق، أو الإشارة الحيوية) إلى إشارة كهربائية قابلة للقياس والمعالجة.\n" +
          "• دورها في الهندسة الطبية: تمثل الخطوة الأولى في سلسلة القياس الطبي قبل التكبير والترشيح والتحويل الرقمي.\n" +
          "• الانتباه: تعتمد دقة القياس على المعايرة الدورية، وتجنب التشبع أو الضوضاء، وضمان عزل المريض كهربائياً."
      };
    }

    if (lower.includes("ventilator") || clean.includes("التنفس الاصطناعي") || clean.includes("تنفس")) {
      return {
        heading: "شرح علمي: جهاز التنفس الاصطناعي (Mechanical Ventilator)",
        body:
          "• الفكرة العلمية: يدعم أو يعوّض التنفس عبر دفع مزيج محكوم من الهواء والأكسجين إلى الرئتين وفق أنماط حجم أو ضغط.\n" +
          "• آلية العمل: حساسات تدفق وضغط + صمامات تحكم + دائرة تنفسية + وحدة تحكم.\n" +
          "• الانتباه: فحص التسرب في الدائرة، معايرة الحساسات، وضبط PEEP وأنماط التهوية حسب حالة المريض."
      };
    }

    if (lower.includes("spo2") || lower.includes("oximeter") || clean.includes("أكسجين") || clean.includes("تأكسج")) {
      return {
        heading: "شرح علمي: مقياس التأكسج النبضي (Pulse Oximeter - SpO2)",
        body:
          "• الفكرة العلمية: قياس اختلاف امتصاص الهيموغلوبين المؤكسج وغير المؤكسج لطولين موجيين (أحمر 660nm وأشعة تحت حمراء 940nm).\n" +
          "• آلية العمل: مصدرا ضوء + كاشف ضوئي + معالجة الإشارة النبضية.\n" +
          "• الانتباه: تنظيف الحساس، تجنب الحركة، ومعايرة الجهاز دورياً."
      };
    }

    if (mode === "quiz") {
      return {
        heading: `سؤال مراجعة تدريبي حول: ${clean}`,
        body:
          `• السؤال: اشرح مبدأ عمل (${clean}) وأهم عامل يؤثر في دقة قياسه أو أمانه السريري.\n` +
          "• محاور الإجابة النموذجية: حدد نوع الإشارة أو الظاهرة الفيزيائية المقاسة، مسار تحويل/معالجة الإشارة، وأهم إجراء للمعايرة أو السلامة."
      };
    }

    return {
      heading: `شرح مبسّط لـ: ${clean}`,
      body:
        `• التعريف والوظيفة: (${clean}) يرتبط بقياس أو تحليل أو دعم وظيفة حيوية ضمن الأنظمة الطبية الحيوية.\n` +
        "• كيف تفهمه هندسياً: قسّمه إلى أربع مراحل: (1) استشعار الإشارة أو الظاهرة، (2) تكييف الإشارة وتكبيرها، (3) المعالجة أو العرض، و(4) المعايرة والسلامة.\n" +
        "• ملاحظة: يمكنك توثيق التفاصيل الكاملة لهذا الموضوع داخل قسمه العلمي في الموسوعة ليصبح مرجعاً محفوظاً لزملائك."
    };
  }

  function ensureHelperButtonAndModal() {
    if (!document.getElementById("smartHelperModal")) {
      const modal = document.createElement("div");
      modal.id = "smartHelperModal";
      modal.className = "modal-backdrop";
      modal.innerHTML = `
        <div class="modal" style="max-width:740px;">
          <div class="modal-top">
            <h3>المساعد العلمي للموسوعة</h3>
            <button type="button" class="themed-btn" style="padding:5px 10px;" onclick="closeBox('smartHelperModal')">✕</button>
          </div>
          <p style="margin:0 0 10px; font-size:0.82rem; color:var(--text-muted);">
            يبحث في محتوى الموسوعة ويقدم شرحاً مبسّطاً وأسئلة مراجعة مع توضيح المصدر.
          </p>
          <div class="field">
            <label for="smartHelperInput">اكتب اسم الجهاز أو المصطلح أو سؤالك العلمي</label>
            <input type="text" id="smartHelperInput" placeholder="مثال: Electrocardiograph، ECG، sensor..." />
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
            <button type="button" class="themed-btn" onclick="runSmartHelper('search')">شرح وبحث</button>
            <button type="button" class="themed-btn" onclick="runSmartHelper('term')">تبسيط مصطلح</button>
            <button type="button" class="themed-btn" onclick="runSmartHelper('quiz')">أسئلة مراجعة</button>
          </div>
          <div id="smartHelperResults" class="specs-list"></div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.addEventListener("click", (e) => {
        if (e.target.id === "smartHelperModal" && typeof closeBox === "function") {
          closeBox("smartHelperModal");
        }
      });
    }

    if (!document.getElementById("smartHelperQuickBtn")) {
      const welcomeActions = document.querySelector("#smartWelcomeBanner > div:last-child");
      if (welcomeActions) {
        const btn = document.createElement("button");
        btn.id = "smartHelperQuickBtn";
        btn.type = "button";
        btn.className = "themed-btn";
        btn.style.padding = "5px 10px";
        btn.style.fontSize = "0.77rem";
        btn.textContent = "المساعد العلمي";
        btn.onclick = () => window.openSmartHelper("search");
        welcomeActions.appendChild(btn);
      }
    }
  }

  window.openSmartHelper = function (mode) {
    ensureHelperButtonAndModal();
    if (typeof closeBox === "function") closeBox("drawerBackdrop");
    const modal = document.getElementById("smartHelperModal");
    if (!modal) return;
    modal.classList.add("open");
    runSmartHelper(mode || "search");
  };

  window.runSmartHelper = function (mode) {
    const box = document.getElementById("smartHelperResults");
    if (!box) return;
    const rawQ = (document.getElementById("smartHelperInput")?.value || "").trim();
    const tokens = normalizeTokens(rawQ);

    if (mode === "term") {
      const terms = getAllTerms();
      const matched = terms.filter((t) => {
        if (!tokens.length) return true;
        const hay = flattenStrings(t, 0).toLowerCase();
        return tokens.some((tok) => hay.includes(tok));
      }).slice(0, 5);

      if (matched.length) {
        box.innerHTML = matched.map((t) => {
          const en = pickFirstText(t, ["en", "term", "english", "title", "name"], "مصطلح");
          const ar = pickFirstText(t, ["ar", "arabic", "translation", "meaning"], "");
          const pron = pickFirstText(t, ["pron", "pronunciation", "ipa"], "");
          const def = pickFirstText(t, ["def", "definition", "desc", "description", "notes"], "مصطلح مسجل في قاموس الموسوعة.");
          const ex = pickFirstText(t, ["example", "ex", "usage"], "");
          return `
            <div class="spec-item">
              <strong>${esc(en)}${ar ? ` — ${esc(ar)}` : ""}${pron ? ` (${esc(pron)})` : ""}</strong>
              <p>${esc(def)}${ex ? `<br/>مثال: ${esc(ex)}` : ""}<br/><em>المصدر: قاموس الموسوعة (سجل معتمد)</em></p>
            </div>
          `;
        }).join("");
        return;
      }

      const exp = buildEducationalExplanation(rawQ || "المصطلحات الطبية الحيوية", "term");
      box.innerHTML = `
        <div class="spec-item">
          <strong>${esc(exp.heading)}</strong>
          <p style="white-space:pre-line;">${esc(exp.body)}<br/><em>المصدر: شرح عام مساعد — غير مسجل بعد في قاموس الموسوعة (المصطلحات المسجلة: ${terms.length})</em></p>
        </div>
      `;
      return;
    }

    const items = getAllItems();
    const matches = items.filter((entry) => {
      if (!tokens.length) return true;
      const fullText = (entry.deptTitle + " " + flattenStrings(entry.item, 0)).toLowerCase();
      return tokens.some((tok) => fullText.includes(tok));
    }).slice(0, 5);

    if (mode === "quiz") {
      if (matches.length && rawQ) {
        box.innerHTML = matches.map((entry, idx) => {
          const it = entry.item;
          const title = pickFirstText(it, ["title", "name", "arTitle", "enTitle"], "موضوع علمي");
          const question = pickFirstText(it, ["quizQ", "question"], `ما الفكرة العلمية والوظيفة الأساسية لـ (${title})؟`);
          const answer = pickFirstText(it, ["quizA", "answer", "physics", "purpose", "desc", "description"], "راجع تفاصيل الملف العلمي للجهاز.");
          return `
            <div class="spec-item">
              <strong>سؤال ${idx + 1}: ${esc(question)}</strong>
              <p>الإجابة: ${esc(answer)}<br/><em>المصدر: قسم ${esc(entry.deptTitle)} — ${esc(title)} (سجل معتمد)</em></p>
            </div>
          `;
        }).join("");
        return;
      }

      const expQuiz = buildEducationalExplanation(rawQ, "quiz");
      box.innerHTML = `
        <div class="spec-item">
          <strong>${esc(expQuiz.heading)}</strong>
          <p style="white-space:pre-line;">${esc(expQuiz.body)}<br/><em>المصدر: سؤال تدريبي عام — غير مرتبط بسجل محفوظ (العناصر المسجلة: ${items.length})</em></p>
        </div>
      `;
      return;
    }

    if (matches.length && rawQ) {
      box.innerHTML = matches.map((entry) => {
        const it = entry.item;
        const title = pickFirstText(it, ["title", "name", "arTitle"], "موضوع علمي");
        const enTitle = pickFirstText(it, ["enTitle", "en", "english", "acronym"], "");
        const body = pickFirstText(it, ["desc", "description", "physics", "purpose", "summary"], "موضوع علمي مسجل في الموسوعة.");
        const faults = pickFirstText(it, ["faults", "safety", "issues"], "");
        const source = pickFirstText(it, ["source", "reference", "ref"], "");
        return `
          <div class="spec-item">
            <strong>${esc(title)}${enTitle ? ` (${esc(enTitle)})` : ""}</strong>
            <p>${esc(body)}${faults ? `<br/>السلامة والأعطال: ${esc(faults)}` : ""}<br/><em>المصدر: قسم ${esc(entry.deptTitle)}${source ? ` — ${esc(source)}` : ""} (سجل معتمد)</em></p>
          </div>
        `;
      }).join("");
      return;
    }

    const expSearch = buildEducationalExplanation(rawQ, "search");
    box.innerHTML = `
      <div class="spec-item">
        <strong>${esc(expSearch.heading)}</strong>
        <p style="white-space:pre-line;">${esc(expSearch.body)}<br/><em>المصدر: شرح عام مساعد — غير مسجل بعد في قاعدة الموسوعة (العناصر المسجلة: ${items.length})</em></p>
      </div>
    `;
  };

  window.addEventListener("DOMContentLoaded", ensureHelperButtonAndModal);
})();
