(function () {
  let usFreqListener = null;
  let usDepthListener = null;
  let usGainListener = null;

  function buildUltrasoundWidget() {
    const labSection = document.getElementById("virtualLabsSection");
    if (!labSection || document.getElementById("ultrasoundSimCard")) return;

    const card = document.createElement("div");
    card.id = "ultrasoundSimCard";
    card.className = "info-box";
    card.style.marginTop = "14px";
    card.innerHTML = `
      <h3 class="info-box-title">محاكاة الأمواج فوق الصوتية (Ultrasound)</h3>
      <p style="margin:0 0 10px; font-size:0.83rem; color:var(--text-muted);">
        جرّب تغيير التردد والعمق والكسب لملاحظة العلاقة بين الاختراق والدقة في التصوير الطبي.
      </p>
      <div class="field">
        <label>التردد (MHz): <strong id="usMHzVal">5</strong></label>
        <input type="range" id="usMHzSlider" min="2" max="12" value="5" />
      </div>
      <div class="field">
        <label>العمق (cm): <strong id="usDepthVal">12</strong></label>
        <input type="range" id="usDepthSlider" min="4" max="24" value="12" />
      </div>
      <div class="field">
        <label>الكسب (Gain): <strong id="usGainVal">60</strong>%</label>
        <input type="range" id="usGainSlider" min="10" max="100" value="60" />
      </div>
      <canvas id="usSimCanvas" class="lab-sim-canvas" width="700" height="200"></canvas>
      <div id="usSimSummary" class="spec-item" style="margin-top:8px;"></div>
    `;

    labSection.appendChild(card);

    const freqEl = document.getElementById("usMHzSlider");
    const depthEl = document.getElementById("usDepthSlider");
    const gainEl = document.getElementById("usGainSlider");

    function renderSim() {
      const freq = Number(freqEl?.value || 5);
      const depth = Number(depthEl?.value || 12);
      const gain = Number(gainEl?.value || 60);

      const mhzValEl = document.getElementById("usMHzVal");
      const depthValEl = document.getElementById("usDepthVal");
      const gainValEl = document.getElementById("usGainVal");
      if (mhzValEl) mhzValEl.textContent = String(freq);
      if (depthValEl) depthValEl.textContent = String(depth);
      if (gainValEl) gainValEl.textContent = String(gain);

      const canvas = document.getElementById("usSimCanvas");
      const summary = document.getElementById("usSimSummary");
      if (!canvas) return;

      const ctx = canvas.getContext("2d");
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const amp = (gain / 100) * 48 + 8;
      const depthFactor = Math.max(0.25, 1 - depth / 30);

      // ✅ لون الهوية الجديدة: Turquoise
      ctx.strokeStyle = "#19B8B0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x < w; x++) {
        const attenuation = 1 - (x / w) * (1 - depthFactor);
        const y = h / 2 + Math.sin(x * 0.035 * (freq / 4)) * amp * Math.max(0.15, attenuation);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (summary) {
        const resText = freq >= 7
          ? "دقة تفاصيل عالية ومناسب للأنسجة القريبة من السطح."
          : "اختراق أعمق للأنسجة مع تفاصيل أوضح للعمق.";
        summary.innerHTML = `<strong>القراءة المباشرة:</strong><p>${resText} (التردد: ${freq} MHz، العمق: ${depth} cm، الكسب: ${gain}%).</p>`;
      }
    }

    // ✅ إزالة المستمعين القدامى قبل الإضافة (لتجنب التكرار)
    if (usFreqListener) freqEl?.removeEventListener("input", usFreqListener);
    if (usDepthListener) depthEl?.removeEventListener("input", usDepthListener);
    if (usGainListener) gainEl?.removeEventListener("input", usGainListener);

    usFreqListener = renderSim;
    usDepthListener = renderSim;
    usGainListener = renderSim;

    freqEl?.addEventListener("input", usFreqListener);
    depthEl?.addEventListener("input", usDepthListener);
    gainEl?.addEventListener("input", usGainListener);
    renderSim();
  }

  // ✅ إيقاف المراقبة عند إخفاء القسم
  function cleanupUltrasound() {
    const freqEl = document.getElementById("usMHzSlider");
    const depthEl = document.getElementById("usDepthSlider");
    const gainEl = document.getElementById("usGainSlider");
    if (usFreqListener && freqEl) freqEl.removeEventListener("input", usFreqListener);
    if (usDepthListener && depthEl) depthEl.removeEventListener("input", usDepthListener);
    if (usGainListener && gainEl) gainEl.removeEventListener("input", usGainListener);
    usFreqListener = null;
    usDepthListener = null;
    usGainListener = null;
  }

  window.stopUltrasoundLab = cleanupUltrasound;

  window.addEventListener("DOMContentLoaded", () => {
    buildUltrasoundWidget();

    // ✅ مراقبة إخفاء القسم بدلاً من كل نقرة
    const labSection = document.getElementById("virtualLabsSection");
    if (labSection && typeof MutationObserver !== "undefined") {
      const observer = new MutationObserver(() => {
        if (labSection.style.display === "none") {
          cleanupUltrasound();
        } else if (!document.getElementById("ultrasoundSimCard")) {
          buildUltrasoundWidget();
        }
      });
      observer.observe(labSection, { attributes: true, attributeFilter: ["style"] });
    }
  });
})();
