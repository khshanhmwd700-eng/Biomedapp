(function () {
  function buildUltrasoundWidget() {
    const labSection = document.getElementById("virtualLabsSection");
    if (!labSection || document.getElementById("ultrasoundSimCard")) return;

    const card = document.createElement("div");
    card.id = "ultrasoundSimCard";
    card.className = "panel-card";
    card.style.marginTop = "14px";
    card.innerHTML = `
      <h3>محاكاة الأمواج فوق الصوتية (Ultrasound)</h3>
      <p class="section-sub">جرّب تغيير التردد والعمق والكسب لملاحظة العلاقة بين الاختراق والدقة في التصوير الطبي.</p>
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
      <canvas id="usSimCanvas" class="lab-sim-canvas" width="700" height="160"></canvas>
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

      document.getElementById("usMHzVal").textContent = String(freq);
      document.getElementById("usDepthVal").textContent = String(depth);
      document.getElementById("usGainVal").textContent = String(gain);

      const canvas = document.getElementById("usSimCanvas");
      const summary = document.getElementById("usSimSummary");
      if (!canvas) return;

      const ctx = canvas.getContext("2d");
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const amp = (gain / 100) * 48 + 8;
      const depthFactor = Math.max(0.25, 1 - depth / 30);

      ctx.strokeStyle = "#3453b4";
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

    freqEl?.addEventListener("input", renderSim);
    depthEl?.addEventListener("input", renderSim);
    gainEl?.addEventListener("input", renderSim);
    renderSim();
  }

  window.addEventListener("DOMContentLoaded", () => {
    buildUltrasoundWidget();
    document.addEventListener("click", () => {
      setTimeout(buildUltrasoundWidget, 60);
    });
  });
})();
