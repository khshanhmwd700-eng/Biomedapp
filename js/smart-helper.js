(function () {
  function esc(str) {
    if (typeof escapeText === "function") return escapeText(str || "");
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getAllItems() {
    const out = [];
    const depts = window.db?.departments || {};
    Object.keys(depts).forEach((key) => {
      const dept = depts[key];
      (dept?.items || []).forEach((item) => {
        out.push({
          deptKey: key,
          deptTitle: dept.title || key,
          item
        });
      });
    });
    return out;
  }

  function getAllTerms() {
    return Array.isArray(window.db?.dictionary) ? window.db.dictionary : [];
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
            يبحث داخل محتوى الموسوعة المعتمد ويعرض المصدر العلمي لكل نتيجة.
          </p>
          <div class="field">
            <label for="smartHelperInput">اكتب سؤالك أو اسم الجهاز أو المصطلح الإنجليزي</label>
            <input type="text" id="smartHelperInput" placeholder="مثال: تخطيط القلب، transducer، أو أسئلة مراجعة..." />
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
      const terms = getAllTerms().filter((t) => {
        if (!q) return true;
        return (
          (t.en || "").toLowerCase().includes(q) ||
          (t.ar || "").toLowerCase().includes(q) ||
          (t.def || "").toLowerCase().includes(q)
        );
      }).slice(0, 5);

      if (!terms.length) {
        box.innerHTML = `<div class="spec-item"><strong>لا يوجد مصطلح مطابق</strong><p>جرّب كلمة أخرى أو أضف المصطلح في قاموس المصطلحات.</p></div>`;
        return;
      }

      box.innerHTML = terms.map((t) => `
        <div class="spec-item">
          <strong>${esc(t.en || "")} — ${esc(t.ar || "")}${t.pron ? ` (${esc(t.pron)})` : ""}</strong>
          <p>${esc(t.def || "مصطلح مسجل في قاموس الموسوعة.")}${t.example ? `<br/>مثال: ${esc(t.example)}` : ""}<br/><em>المصدر: قاموس الموسوعة</em></p>
        </div>
      `).join("");
      return;
    }

    if (mode === "quiz") {
      const items = getAllItems().filter((entry) => {
        if (!q) return true;
        const text = `${entry.item.title || ""} ${entry.item.enTitle || ""} ${entry.deptTitle || ""}`.toLowerCase();
        return text.includes(q);
      }).slice(0, 5);

      if (!items.length) {
        box.innerHTML = `<div class="spec-item"><strong>لا توجد أجهزة مطابقة لتوليد الأسئلة</strong><p>أضف أجهزة في الأقسام العلمية أولاً أو امسح كلمة البحث.</p></div>`;
        return;
      }

      box.innerHTML = items.map((entry, i) => {
        const it = entry.item;
        const question = it.quizQ || `ما الفكرة العلمية والوظيفة الأساسية لـ (${it.title})؟`;
        const answer = it.quizA || it.physics || it.purpose || it.desc || "راجع تفاصيل الملف العلمي للجهاز.";
        return `
          <div class="spec-item">
            <strong>سؤال ${i + 1}: ${esc(question)}</strong>
            <p>الإجابة: ${esc(answer)}<br/><em>المصدر: ${esc(entry.deptTitle)} — ${esc(it.title)}</em></p>
          </div>
        `;
      }).join("");
      return;
    }

    const words = q.split(/\s+/).filter(Boolean);
    const matches = getAllItems().filter((entry) => {
      if (!words.length) return true;
      const it = entry.item;
      const blob = `${it.title || ""} ${it.enTitle || ""} ${it.acronym || ""} ${it.desc || ""} ${it.physics || ""} ${it.purpose || ""} ${it.faults || ""} ${entry.deptTitle || ""}`.toLowerCase();
      return words.some((w) => blob.includes(w));
    }).slice(0, 5);

    if (!matches.length) {
      box.innerHTML = `<div class="spec-item"><strong>لم يتم العثور على نتيجة مباشرة</strong><p>جرّب كلمات أبسط أو أضف الجهاز في قسمه العلمي لتوثيقه في الموسوعة.</p></div>`;
      return;
    }

    box.innerHTML = matches.map((entry) => {
      const it = entry.item;
      const body = it.desc || it.physics || it.purpose || "موضوع علمي مسجل في الموسوعة.";
      return `
        <div class="spec-item">
          <strong>${esc(it.title || "")}${it.enTitle ? ` (${esc(it.enTitle)})` : ""}</strong>
          <p>${esc(body)}${it.faults ? `<br/>السلامة والأعطال: ${esc(it.faults)}` : ""}<br/><em>المصدر: قسم ${esc(entry.deptTitle)}${it.source ? ` — ${esc(it.source)}` : ""}</em></p>
        </div>
      `;
    }).join("");
  };

  window.addEventListener("DOMContentLoaded", ensureHelperButtonAndModal);
})();
