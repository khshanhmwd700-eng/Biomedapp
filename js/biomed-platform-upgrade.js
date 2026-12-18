/* ============================================================================
   موسوعة الطب الحياتي — ترقية المنصة (دوال مساعدة)
   File: js/biomed-platform-upgrade.js
   ============================================================================ */

(function () {
  /* ============================================================================
     طلب رتبة جامعية (openRankRequestModal + submitRankRequest)
     ============================================================================ */
  window.openRankRequestModal = function () {
    if (typeof closeBox === "function") closeBox("drawerBackdrop");
    const modal = document.getElementById("rankRequestModal");
    if (!modal) return;

    // استخراج الجامعة من الإيميل الجامعي
    const state = typeof getEffectiveUserState === "function" ? getEffectiveUserState() : null;
    const email = state?.user?.email || state?.profile?.email || "";
    const uniDisplay = document.getElementById("rankRequestUniDisplay");
    if (uniDisplay) {
      const uniName = typeof extractUniversityFromEmail === "function"
        ? extractUniversityFromEmail(email)
        : "";
      uniDisplay.textContent = uniName
        ? `الجامعة المستخرجة: ${uniName}`
        : "الجامعة المستخرجة: — (أدخل إيميلك الجامعي أولاً)";
    }

    modal.classList.add("open");
  };

  window.submitRankRequest = async function () {
    const roleSelect = document.getElementById("rankRoleSelect");
    const noteInput = document.getElementById("rankNoteInput");
    const requestedRole = roleSelect?.value || "contributor";
    const note = (noteInput?.value || "").trim().slice(0, 600);

    if (!note) {
      if (typeof showToast === "function") showToast("يرجى كتابة سبب الطلب أو التخصص الأكاديمي");
      else alert("يرجى كتابة سبب الطلب أو التخصص الأكاديمي");
      return;
    }

    const state = typeof getEffectiveUserState === "function" ? getEffectiveUserState() : null;
    const user = state?.user || (typeof currentSessionUser !== "undefined" ? currentSessionUser : null);
    const profile = state?.profile || (typeof currentProfile !== "undefined" ? currentProfile : null);

    if (!user) {
      if (typeof showToast === "function") showToast("يرجى تسجيل الدخول أولاً");
      else alert("يرجى تسجيل الدخول أولاً");
      return;
    }

    const email = user.email || profile?.email || "";
    const fullName = profile?.full_name || profile?.fullName || user.user_metadata?.full_name || email;
    const university = profile?.university_name || profile?.university || "";

    const record = {
      id: "rankreq-" + Date.now(),
      full_name: fullName,
      email,
      university,
      requested_role: requestedRole,
      note: note,
      status: "pending"
    };

    // إرسال إلى Supabase
    if (typeof sbClient !== "undefined" && sbClient) {
      try {
        await sbClient.from("rank_requests").insert({
          id: record.id,
          full_name: record.full_name,
          email: record.email,
          university: record.university,
          requested_role: record.requested_role,
          note: record.note,
          status: "pending"
        }).throwOnError();
      } catch (error) { console.error("Rank request insert failed:", error?.message || error); if (typeof showToast === "function") showToast("تعذر إرسال طلب الرتبة إلى الخادم؛ لم يُسجل الطلب."); else alert("تعذر إرسال طلب الرتبة إلى الخادم؛ لم يُسجل الطلب."); return false; }
    }

    // تسجيل النشاط
    if (typeof recordCloudActivity === "function") {
      try {
        await recordCloudActivity(`طلب رتبة جامعية: ${requestedRole} (${fullName})`);
      } catch (_) {}
    }

    // إغلاق النافذة
    if (typeof closeBox === "function") closeBox("rankRequestModal");

    // إعادة تعيين الحقول
    if (noteInput) noteInput.value = "";

    if (typeof showToast === "function") {
      showToast("تم إرسال طلب الرتبة للمراجعة من قِبل المالك");
    } else {
      alert("تم إرسال طلب الرتبة للمراجعة من قِبل المالك");
    }
  };

  /* ============================================================================
     عرض طلبات الرتب للمالك (renderAdminRankRequests)
     ============================================================================ */
  window.renderAdminRankRequests = function (containerId) {
    const box = document.getElementById(containerId || "adminRankRequestsBox");
    if (!box) return;

    const isSuper = typeof canSuperAdmin === "function" ? canSuperAdmin() : false;
    if (!isSuper) {
      box.innerHTML = `<div class="spec-item"><p style="color:var(--text-muted);">طلبات الرتب تظهر للمالك (Owner) فقط.</p></div>`;
      return;
    }

    const store = typeof loadStore === "function" ? loadStore() : null;
    const requests = Array.isArray(store?.developerRankRequests) ? store.developerRankRequests : [];

    if (!requests.length) {
      box.innerHTML = `<div class="spec-item"><p style="color:var(--text-muted);">لا توجد طلبات رتب بانتظار المراجعة حالياً.</p></div>`;
      return;
    }

    box.innerHTML = requests
      .map((r) => {
        const safeId = typeof escapeJsAttr === "function" ? escapeJsAttr(r.id) : r.id;
        return `
          <div class="spec-item">
            <strong>${typeof safeAppEscapeText === "function" ? safeAppEscapeText(r.personName || r.full_name || "عضو") : (r.personName || r.full_name || "عضو")}</strong>
            <p>الرتبة المطلوبة: <strong>${r.role || r.requested_role || "—"}</strong>${r.university ? ` • الجامعة: ${r.university}` : ""}</p>
            <p style="font-size:0.82rem; color:var(--text-muted);">الغرض: ${r.purpose || r.note || "—"}</p>
            <div style="font-size:0.74rem; color:var(--text-muted); margin-top:4px;">${r.createdAt || r.created_at || ""}</div>
            <div style="display:flex; gap:6px; margin-top:8px; flex-wrap:wrap;">
              <button type="button" class="themed-btn" style="padding:4px 9px; font-size:0.76rem;" onclick="approveRankRequest('${safeId}')">موافقة وترقية</button>
              <button type="button" class="danger-btn" style="padding:4px 9px; font-size:0.76rem;" onclick="rejectRankRequest('${safeId}')">رفض</button>
            </div>
          </div>
        `;
      })
      .join("");
  };

  window.approveRankRequest = async function (requestId) {
    if (typeof guardAction === "function" ? !await guardAction("canSuperAdmin") : (typeof canSuperAdmin !== "function" || !canSuperAdmin())) return;
    if (typeof sbClient === "undefined" || !sbClient) return;

    const store = typeof loadStore === "function" ? loadStore() : null;
    const req = (store?.developerRankRequests || []).find((r) => String(r.id) === String(requestId));
    if (!req) return;

    const newRole = req.role || req.requested_role || "contributor";
    const email = req.email || "";

    if (email) {
      try {
        await sbClient.from("profiles").update({ role: newRole }).eq("email", email);
      } catch (_) {}
    }

    try {
      await sbClient.from("rank_requests").update({ status: "approved" }).eq("id", requestId);
    } catch (_) {}

    if (typeof recordCloudActivity === "function") {
      await recordCloudActivity(`الموافقة على طلب رتبة: ${newRole} (${req.personName || req.full_name || email})`);
    }

    if (typeof syncCloudNow === "function") await syncCloudNow();
    if (typeof showToast === "function") showToast("تمت الموافقة على طلب الرتبة وترقية العضو");
  };

  window.rejectRankRequest = async function (requestId) {
    if (typeof guardAction === "function" ? !await guardAction("canSuperAdmin") : (typeof canSuperAdmin !== "function" || !canSuperAdmin())) return;
    if (typeof sbClient === "undefined" || !sbClient) return;

    try {
      await sbClient.from("rank_requests").update({ status: "rejected" }).eq("id", requestId);
    } catch (_) {}

    if (typeof recordCloudActivity === "function") {
      await recordCloudActivity(`رفض طلب رتبة (${requestId})`);
    }

    if (typeof syncCloudNow === "function") await syncCloudNow();
    if (typeof showToast === "function") showToast("تم رفض طلب الرتبة");
  };

  /* ============================================================================
     الدليل السريع للطلبة (openStudentGuideModal) — إذا لم تكن معرّفة
     ============================================================================ */
  if (typeof window.openStudentGuideModal !== "function") {
    window.openStudentGuideModal = function () {
      const modal = document.getElementById("studentGuideModal");
      if (modal) modal.classList.add("open");
    };
  }

  /* ============================================================================
     تحديث واجهة الحساب والترحيب (refreshAccountAndWelcomeUi)
     ============================================================================ */
  if (typeof window.refreshAccountAndWelcomeUi !== "function") {
    window.refreshAccountAndWelcomeUi = function () {
      if (typeof applyRolePermissions === "function") {
        try { applyRolePermissions(); } catch (_) {}
      }
      if (typeof renderSmartWelcome === "function") {
        try { renderSmartWelcome(); } catch (_) {}
      }
      if (typeof renderProfileTab === "function") {
        try { renderProfileTab(); } catch (_) {}
      }
    };
  }

  /* ============================================================================
     إرسال إشعار للأعضاء (sendBroadcastNotificationToMembers) — إذا لم تكن معرّفة
     ============================================================================ */
  if (typeof window.sendBroadcastNotificationToMembers !== "function") {
    window.sendBroadcastNotificationToMembers = async function (title, message, maxViews) {
      if (typeof window.sendBroadcastNotification === "function") {
        return await window.sendBroadcastNotification(title, message, maxViews);
      }
      throw new Error("دالة الإشعار غير متاحة حالياً.");
    };
  }

  /* ============================================================================
     فتح نافذة الإشعار العام (openBroadcastNotificationModal) — إذا لم تكن معرّفة
     ============================================================================ */
  if (typeof window.openBroadcastNotificationModal !== "function") {
    window.openBroadcastNotificationModal = function () {
      if (typeof closeBox === "function") closeBox("drawerBackdrop");
      const modal = document.getElementById("broadcastNotificationModal");
      if (modal) modal.classList.add("open");
    };
  }

  /* ============================================================================
     إرسال الإشعار من النافذة (submitBroadcastFromModal) — إذا لم تكن معرّفة
     ============================================================================ */
  if (typeof window.submitBroadcastFromModal !== "function") {
    window.submitBroadcastFromModal = async function () {
      const title = document.getElementById("broadcastTitleInput")?.value || "";
      const message = document.getElementById("broadcastMessageInput")?.value || "";
      const maxViews = Number(document.getElementById("broadcastMaxViewsSelect")?.value || 3);
      if (typeof window.sendBroadcastNotificationToMembers === "function") {
        await window.sendBroadcastNotificationToMembers(title, message, maxViews);
        if (typeof closeBox === "function") closeBox("broadcastNotificationModal");
      } else {
        alert("دالة إرسال الإشعار غير محمّلة بعد.");
      }
    };
  }

  /* ============================================================================
     فتح قسم الدعم والتواصل (openSupportRightsSection) — إذا لم تكن معرّفة
     ============================================================================ */
  if (typeof window.openSupportRightsSection !== "function") {
    window.openSupportRightsSection = function () {
      const sectionIds = [
        "homeSection",
        "devicesTechLimbsSection",
        "universityChallengesSection",
        "branchSection",
        "itemDetailSection",
        "dictionarySection",
        "projectsSection",
        "librarySection",
        "virtualLabsSection",
        "overviewSection",
        "teamHubSection",
        "arabUniversitiesSection",
        "supportRightsSection"
      ];
      sectionIds.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.style.display = id === "supportRightsSection" ? "block" : "none";
      });
      if (typeof closeBox === "function") closeBox("drawerBackdrop");
    };
  }

  console.log("✅ biomed-platform-upgrade.js loaded");
})();
