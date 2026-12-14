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
        if (v && typeof v === "object" && v !== window.db && v.departments) {
          sources.push(v);
        }
      } catch (_) {}
    }

    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        const raw = localStorage.getItem(key);
        if (!raw || raw.length > 2000000) continue;
        if (raw.includes('"departments"') || raw.includes('"dictionary"')) {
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
      const depts = src?.departments || {};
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
            يبحث في بيانات الموسوعة المحملة ويعرض المصدر لكل نتيجة.
          </p>
          <div class="field">
            <label for="smartHelperInput">اكتب سؤالك أو اسم الجهاز أو المصطلح الإنجليزي</label>
            <input type="text" id="smartHelperInput" placeholder="مثال: Electrocardiograph، أو اتركه فارغاً..." />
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
    const q = rawQ.toLowerCase();

    if (mode === "term") {
      const terms = getAllTerms();
      const matched = terms.filter((t) => {
        if (!q) return true;
        return flattenStrings(t, 0).toLowerCase().includes(q);
      }).slice(0, 6);

      if (!matched.length) {
        box.innerHTML = `<div class="spec-item"><strong>لم يُعثر على مصطلح مطابق لـ "${esc(rawQ)}"</strong><p>المصطلحات التي تم الوصول إليها: ${terms.length}. جرّب مسح حقل البحث والضغط على «تبسيط مصطلح».</p></div>`;
        return;
      }

      box.innerHTML = matched.map((t) => {
        const en = pickFirstText(t, ["en", "term", "english", "title", "name"], "مصطلح");
        const ar = pickFirstText(t, ["ar", "arabic", "translation", "meaning"], "");
        const pron = pickFirstText(t, ["pron", "pronunciation", "ipa"], "");
        const def = pickFirstText(t, ["def", "definition", "desc", "description", "notes"], "مصطلح مسجل في الموسوعة.");
        const ex = pickFirstText(t, ["example", "ex", "usage"], "");
        return `
          <div class="spec-item">
            <strong>${esc(en)}${ar ? ` — ${esc(ar)}` : ""}${pron ? ` (${esc(pron)})` : ""}</strong>
            <p>${esc(def)}${ex ? `<br/>مثال: ${esc(ex)}` : ""}<br/><em>المصدر: قاموس المصطلحات</em></p>
          </div>
        `;
      }).join("");
      return;
    }

    if (mode === "quiz") {
      const items = getAllItems();
      const pool = items.filter((entry) => {
        if (!q) return true;
        return flattenStrings(entry.item, 0).toLowerCase().includes(q) || entry.deptTitle.toLowerCase().includes(q);
      }).slice(0, 5);

      if (!pool.length) {
        box.innerHTML = `<div class="spec-item"><strong>لا توجد مواضيع مطابقة للأسئلة</strong><p>العناصر التي تم الوصول إليها: ${items.length}. جرّب مسح حقل البحث والضغط على «أسئلة مراجعة».</p></div>`;
        return;
      }

      box.innerHTML = pool.map((entry, idx) => {
        const it = entry.item;
        const title = pickFirstText(it, ["title", "name", "arTitle", "enTitle"], "موضوع علمي");
        const question = pickFirstText(it, ["quizQ", "question"], `ما الوظيفة الأساسية ومبدأ عمل (${title})؟`);
        const answer = pickFirstText(it, ["quizA", "answer", "physics", "purpose", "desc", "description"], "راجع تفاصيل الملف العلمي.");
        return `
          <div class="spec-item">
            <strong>سؤال ${idx + 1}: ${esc(question)}</strong>
            <p>الإجابة: ${esc(answer)}<br/><em>المصدر: ${esc(entry.deptTitle)} — ${esc(title)}</em></p>
          </div>
        `;
      }).join("");
      return;
    }

    const items = getAllItems();
    const words = q.split(/\s+/).filter(Boolean);
    const matches = items.filter((entry) => {
      if (!words.length) return true;
      const fullText = (entry.deptTitle + " " + flattenStrings(entry.item, 0)).toLowerCase();
      return words.some((w) => fullText.includes(w));
    }).slice(0, 5);

    if (!matches.length) {
      box.innerHTML = `<div class="spec-item"><strong>لم يتم العثور على نتيجة لـ "${esc(rawQ)}"</strong><p>العناصر التي تم الوصول إليها: ${items.length}. جرّب مسح حقل البحث والضغط على «شرح وبحث» لعرض المتاح.</p></div>`;
      return;
    }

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
          <p>${esc(body)}${faults ? `<br/>السلامة والأعطال: ${esc(faults)}` : ""}<br/><em>المصدر: قسم ${esc(entry.deptTitle)}${source ? ` — ${esc(source)}` : ""}</em></p>
        </div>
      `;
    }).join("");
  };

  window.addEventListener("DOMContentLoaded", ensureHelperButtonAndModal);
})();
