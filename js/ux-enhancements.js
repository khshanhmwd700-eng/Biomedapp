(function () {
  const THEME_KEY = "biomedapp_theme_mode_v1";

  function applyTheme(mode) {
    const isDark = mode === "dark";
    document.documentElement.setAttribute("data-biomed-theme", isDark ? "dark" : "light");

    let styleTag = document.getElementById("biomedUxThemeStyle");
    if (!styleTag) {
      styleTag = document.createElement("style");
      styleTag.id = "biomedUxThemeStyle";
      document.head.appendChild(styleTag);
    }

    if (isDark) {
      styleTag.textContent = `
        html[data-biomed-theme="dark"] body {
          background-color: #0f172a !important;
          color: #e2e8f0 !important;
        }
        html[data-biomed-theme="dark"] .screen-frame,
        html[data-biomed-theme="dark"] .info-box,
        html[data-biomed-theme="dark"] .modal,
        html[data-biomed-theme="dark"] .drawer,
        html[data-biomed-theme="dark"] .welcome-banner,
        html[data-biomed-theme="dark"] .team-pulse-card,
        html[data-biomed-theme="dark"] .spec-item,
        html[data-biomed-theme="dark"] .card,
        html[data-biomed-theme="dark"] .dept-card,
        html[data-biomed-theme="dark"] .global-search-box {
          background-color: #1e293b !important;
          color: #f1f5f9 !important;
          border-color: #334155 !important;
        }
        html[data-biomed-theme="dark"] .top-header {
          background-color: #111827 !important;
          border-bottom-color: #334155 !important;
        }
        html[data-biomed-theme="dark"] p,
        html[data-biomed-theme="dark"] span,
        html[data-biomed-theme="dark"] div,
        html[data-biomed-theme="dark"] label,
        html[data-biomed-theme="dark"] strong,
        html[data-biomed-theme="dark"] h1,
        html[data-biomed-theme="dark"] h2,
        html[data-biomed-theme="dark"] h3 {
          color: inherit;
        }
        html[data-biomed-theme="dark"] .sync-status-line,
        html[data-biomed-theme="dark"] #recentViewedLine,
        html[data-biomed-theme="dark"] #studentProgressLine,
        html[data-biomed-theme="dark"] #teamTopContributorText,
        html[data-biomed-theme="dark"] #payloadSizeLabel,
        html[data-biomed-theme="dark"] #lastSyncedLabel {
          color: #cbd5e1 !important;
        }
        html[data-biomed-theme="dark"] input,
        html[data-biomed-theme="dark"] textarea,
        html[data-biomed-theme="dark"] select {
          background-color: #0f172a !important;
          color: #f8fafc !important;
          border-color: #475569 !important;
        }
        html[data-biomed-theme="dark"] input::placeholder,
        html[data-biomed-theme="dark"] textarea::placeholder {
          color: #94a3b8 !important;
        }
        html[data-biomed-theme="dark"] .app-footer {
          background-color: #111827 !important;
          color: #cbd5e1 !important;
          border-top-color: #334155 !important;
        }
        @media (max-width: 600px) {
          html[data-biomed-theme="dark"] .themed-btn,
          html[data-biomed-theme="dark"] .chip-btn {
            font-size: 0.78rem !important;
            padding: 6px 9px !important;
          }
        }
      `;
    } else {
      styleTag.textContent = `
        @media (max-width: 600px) {
          .welcome-banner > div:last-child {
            gap: 5px !important;
          }
          .themed-btn,
          .chip-btn {
            font-size: 0.78rem !important;
            padding: 6px 9px !important;
          }
        }
      `;
    }

    const btn = document.getElementById("biomedThemeToggleBtn");
    if (btn) {
      btn.textContent = isDark ? "الوضع النهاري ☀️" : "الوضع الليلي 🌙";
    }
  }

  function initUxControls() {
    const saved = localStorage.getItem(THEME_KEY) || "light";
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
        btn.onclick = function () {
          const current = localStorage.getItem(THEME_KEY) || "light";
          const next = current === "dark" ? "light" : "dark";
          localStorage.setItem(THEME_KEY, next);
          applyTheme(next);
        };
        welcomeActions.appendChild(btn);
        applyTheme(saved);
      }
    }
  }

  window.addEventListener("DOMContentLoaded", initUxControls);
})();
