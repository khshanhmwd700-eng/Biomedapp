(function () {
  let simTimer = null;
  let rafId = null;
  let phase = 0;
  let isBioLabRunning = false;

  function esc(str) {
    if (typeof escapeText === "function") return escapeText(str || "");
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function injectBioLabPanel() {
    const labSection = document.getElementById("virtualLabsSection");
    if (!labSection || document.getElementById("bioSignalLabBox")) return;

    const box = document.createElement("div");
    box.id = "bioSignalLabBox";
    box.className = "info-box";
    box.innerHTML = `
      <h3 class="info-box-title">تجربة متقدمة: تكييف وترشيح الإشارة القلبية (ECG Signal Conditioning)</h3>
      <p style="margin:0 0 10px; font-size:0.83rem; color:var(--text-muted);">
        غيّر المدخلات لمشاهدة تأثير الضوضاء ومرشح الترددات (Filter) على شكل موجة ECG وتوليد تقرير مختبري.
      </p>
      <canvas id="bioSignalCanvas" width="760" height="190" style="width:100%; max-height:190px; border-radius:10px; border:1px solid var(--card-border); background:#0B1726;"></canvas>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:10px; margin-top:10px;">
        <div class="field" style="margin:0;">
          <label for="simHrInput">معدل النبض (BPM): <span id="simHrVal">75</span></label>
          <input type="range" id="simHrInput" min="45" max="150" value="75" oninput="document.getElementById('simHrVal').textContent=this.value" />
        </div>
        <div class="field" style="margin:0;">
          <label for="simNoiseInput">مستوى الضوضاء (%): <span id="simNoiseVal">25</span></label>
          <input type="range" id="simNoiseInput" min="0" max="100" value="25" oninput="document.getElementById('simNoiseVal').textContent=this.value" />
        </div>
        <div class="field" style="margin:0;">
          <label for="simFilterSelect">حالة المرشح (Bandpass + Notch 50Hz)</label>
          <select id="simFilterSelect">
            <option value="on">مفعّل (تنقية الإشارة)</option>
            <option value="off">مطفأ (إشارة خام مع ضوضاء)</option>
          </select>
        </div>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
        <button type="button" class="themed-btn" onclick="generateBioLabReport()">توليد تقرير التجربة</button>
        <button type="button" class="themed-btn" onclick="if(typeof openSmartHelper==='function'){openSmartHelper('search');}">ربط بالشرح النظري</button>
      </div>
      <div id="bioLabReportBox" style="margin-top:10px;"></div>
    `;
    labSection.appendChild(box);

    startBioSignalLoop();
  }

  function ecgSample(t) {
    const x = t % 1;
    let y = 0;
    y += 0.14 * Math.exp(-Math.pow((x - 0.18) / 0.03, 2));
    y -= 0.16 * Math.exp(-Math.pow((x - 0.36) / 0.012, 2));
    y += 1.0 * Math.exp(-Math.pow((x - 0.4) / 0.015, 2));
    y -= 0.25 * Math.exp(-Math.pow((x - 0.44) / 0.014, 2));
    y += 0.28 * Math.exp(-Math.pow((x - 0.68) / 0.05, 2));
    return y;
  }

  function drawFrame() {
    const canvas = document.getElementById("bioSignalCanvas");
    if (!canvas) {
      stopBioSignalLoop();
      return;
    }

    // إذا كان القسم مخفياً، أوقف الرسم مؤقتاً
    const labSection = document.getElementById("virtualLabsSection");
    if (labSection && labSection.style.display === "none") {
      stopBioSignalLoop();
      return;
    }

    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;

    const hr = parseFloat(document.getElementById("simHrInput")?.value || "75");
    const noisePct = parseFloat(document.getElementById("simNoiseInput")?.value || "25");
    const filterOn = (document.getElementById("simFilterSelect")?.value || "on") === "on";

    ctx.fillStyle = "#0B1726";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(148,163,184,0.14)";
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 25) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 0; gy < h; gy += 25) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // ألوان الهوية الجديدة: Turquoise للمرشح المفعّل، Gold للمطفأ
    ctx.strokeStyle = filterOn ? "#19B8B0" : "#D6A84B";
    ctx.lineWidth = 2.2;
    ctx.beginPath();

    const cycles = (hr / 60) * 2.5;
    const effectiveNoise = (noisePct / 100) * (filterOn ? 0.08 : 0.42);

    for (let px = 0; px < w; px++) {
      const norm = (px / w) * cycles + phase;
      const base = ecgSample(norm);
      const hum50 = Math.sin(px * 0.45 + phase * 15) * effectiveNoise * 0.6;
      const rand = (Math.random() - 0.5) * effectiveNoise;
      const py = h * 0.62 - (base + hum50 + rand) * (h * 0.44);
      if (px === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    phase += 0.018;

    if (isBioLabRunning) {
      rafId = requestAnimationFrame(drawFrame);
    }
  }

  function startBioSignalLoop() {
    stopBioSignalLoop();
    isBioLabRunning = true;
    rafId = requestAnimationFrame(drawFrame);
  }

  function stopBioSignalLoop() {
    isBioLabRunning = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (simTimer) {
      clearInterval(simTimer);
      simTimer = null;
    }
  }

  // إيقاف الرسم عند إخفاء قسم المختبر
  function observeLabVisibility() {
    const labSection = document.getElementById("virtualLabsSection");
    if (!labSection || typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(() => {
      if (labSection.style.display === "none") {
        stopBioSignalLoop();
      } else if (!isBioLabRunning && document.getElementById("bioSignalCanvas")) {
        startBioSignalLoop();
      }
    });
    observer.observe(labSection, { attributes: true, attributeFilter: ["style"] });
  }

  window.generateBioLabReport = function () {
    const hr = document.getElementById("simHrInput")?.value || "75";
    const noise = document.getElementById("simNoiseInput")?.value || "25";
    const filterOn = (document.getElementById("simFilterSelect")?.value || "on") === "on";
    const box = document.getElementById("bioLabReportBox");
    if (!box) return;

    box.innerHTML = `
      <div class="spec-item">
        <strong>تقرير التجربة المختبرية — تكييف إشارة ECG</strong>
        <p style="white-space:pre-line;">• معدل النبض المضبوط: ${esc(hr)} نبضة/دقيقة (BPM)
• مستوى الضوضاء المدخلة: ${esc(noise)}%
• حالة المرشح: ${filterOn ? "مفعّل (Bandpass + Notch 50Hz) — وضوح عالٍ لمركب QRS" : "مطفأ — تداخل واضح من الشبكة الكهربائية"}
• الاستنتاج الهندسي: ترشيح الترددات غير المرغوبة وتضخيم فرق الجهد التفاضلي شرط أساسي قبل عرض أو تحليل الإشارة الحيوية.</p>
      </div>
    `;
  };

  // تصدير دالة الإيقاف للاستخدام من hideAllSections
  window.stopBioSignalLoop = stopBioSignalLoop;

  window.addEventListener("DOMContentLoaded", () => {
    injectBioLabPanel();
    observeLabVisibility();
  });
})();
