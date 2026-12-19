(function () {
  const THEME_KEY = "biomedapp_theme_mode_v1";

  function applyTheme(mode) {
    const isDark = mode === "dark";

    // استخدام data-theme="dark" من theme-colors.css
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    document.body.classList.toggle("dark-mode", isDark);

    // تحديث نص الزر إذا كان موجوداً
    const btn = document.getElementById("biomedThemeToggleBtn");
    if (btn) {
      btn.textContent = isDark ? "الوضع النهاري ☀️" : "الوضع الليلي 🌙";
    }

    // تحديث meta theme-color
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute("content", isDark ? "#0B1B2B" : "#10243A");
    }
  }

  function toggleThemeMode() {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    const next = current === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (_) {}
    applyTheme(next);
  }

  function initUxControls() {
    let saved = "light";
    try {
      saved = localStorage.getItem(THEME_KEY) || "light";
    } catch (_) {}
    applyTheme(saved);

    if (!document.getElementById("biomedThemeToggleBtn")) {
      const welcomeActions = document.querySelector("#smartWelcomeBanner > div:last-child");
      if (welcomeActions) {
        const btn = document.createElement("button");
        btn.id = "biomedThemeToggleBtn";
        btn.type = "button";
        btn.className = "themed-btn";
        btn.style.padding = "5px 10px";
        btn.style.fontSize = "0.77rem";
        btn.onclick = toggleThemeMode;
        welcomeActions.appendChild(btn);
        applyTheme(saved);
      }
    }
  }

  // تصدير الدالة للاستخدام من index.html (زر "تبديل الوضع الليلي / النهاري")
  window.toggleThemeMode = toggleThemeMode;

  window.addEventListener("DOMContentLoaded", initUxControls);
})();
