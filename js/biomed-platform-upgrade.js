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
    const requestedRole = String(roleSelect?.value || "contributor").toLowerCase();
    const note = (noteInput?.value || "").trim().slice(0, 600);
    const allowedRoles = ["contributor", "reviewer", "editor", "content_manager"];
    if (!allowedRoles.includes(requestedRole)) { if (typeof showToast === "function") showToast("الرتبة المختارة غير صالحة."); return false; }
    if (!note) { if (typeof showToast === "function") showToast("يرجى كتابة سبب الطلب أو التخصص الأكاديمي"); return false; }
    if (typeof sbClient === "undefined" || !sbClient) { if (typeof showToast === "function") showToast("الخادم غير متاح؛ لم يُرسل الطلب."); return false; }
    try {
      const { data: authData, error: authError } = await sbClient.auth.getUser();
      const user = authData?.user;
      if (authError || !user?.id) { if (typeof showToast === "function") showToast("يرجى تسجيل الدخول مجدداً قبل إرسال الطلب."); return false; }
      const { data: profile, error: profileError } = await sbClient.from("profiles").select("id, full_name, university_name, university, email").eq("id", user.id).maybeSingle();
      if (profileError) throw profileError;
      const email = String(user.email || profile?.email || "").trim().toLowerCase();
      if (!email) throw new Error("لم يُعثر على بريد حسابك.");
      const payload = { full_name: profile?.full_name || user.user_metadata?.full_name || email, email: email, university: profile?.university_name || profile?.university || "", requested_role: requestedRole, note: note, status: "pending" };
      const { data: inserted, error: insertError } = await sbClient.from("rank_requests").insert(payload).select("id").single();
      if (insertError) throw insertError;
      if (!inserted?.id) throw new Error("لم يؤكد الخادم تسجيل الطلب.");
      if (typeof recordCloudActivity === "function") { try { await recordCloudActivity("طلب رتبة جامعية: " + requestedRole + " (" + payload.full_name + ")"); } catch (logError) { console.warn("Rank request activity log failed:", logError); } }
      if (typeof closeBox === "function") closeBox("rankRequestModal");
      if (noteInput) noteInput.value = "";
      if (typeof showToast === "function") showToast("تم إرسال طلب الرتبة للمراجعة من قِبل المالك");
      return true;
    } catch (error) {
      console.error("Rank request insert failed:", error);
      if (typeof showToast === "function") showToast("تعذر إرسال طلب الرتبة: " + (error?.message || "خطأ غير معروف."));
      return false;
    }
  };

  async function requireVerifiedOwner() {
    if (typeof sbClient === "undefined" || !sbClient) { if (typeof showToast === "function") showToast("تعذر الاتصال بخادم الصلاحيات."); return null; }
    try {
      const { data: authData, error: authError } = await sbClient.auth.getUser();
      const user = authData?.user;
      if (authError || !user?.id || typeof isOwnerAccount !== "function" || !isOwnerAccount(user.email || "")) { if (typeof showToast === "function") showToast("هذه العملية متاحة للمالك فقط."); return null; }
      const { data: profile, error: profileError } = await sbClient.from("profiles").select("role, is_active, is_suspended").eq("id", user.id).maybeSingle();
      if (profileError || !profile || profile.role !== "owner" || profile.is_active === false || profile.is_suspended === true) { if (typeof showToast === "function") showToast("تعذر التحقق من صلاحية المالك الفعالة."); return null; }
      return user;
    } catch (error) { console.error("Owner verification failed:", error); if (typeof showToast === "function") showToast("تعذر التحقق من صلاحية المالك."); return null; }
  }

  window.renderAdminRankRequests = async function (containerId) {
    const box = document.getElementById(containerId || "adminRankRequestsBox");
    if (!box) return;
    box.innerHTML = '<div class="spec-item"><p>جارٍ تحميل طلبات الرتب…</p></div>';
    if (!await requireVerifiedOwner()) { box.innerHTML = '<div class="spec-item"><p>طلبات الرتب متاحة للمالك فقط.</p></div>'; return; }
    let requests;
    try {
      const { data, error } = await sbClient.from("rank_requests").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      requests = Array.isArray(data) ? data : [];
    } catch (error) {
      console.error("Rank request fetch failed:", error);
      box.innerHTML = '<div class="spec-item"><p>تعذر تحميل طلبات الرتب من الخادم. تحقق من الاتصال والصلاحيات ثم أعد المحاولة.</p></div>';
      return;
    }
    const pending = requests.filter((r) => (r.status || "pending") === "pending");
    if (!pending.length) { box.innerHTML = '<div class="spec-item"><p>لا توجد طلبات رتب بانتظار المراجعة حالياً.</p></div>'; return; }
    box.innerHTML = pending.map((r) => {
      const safeId = typeof escapeJsAttr === "function" ? escapeJsAttr(r.id) : String(r.id || "");
      const safe = (v) => typeof safeAppEscapeText === "function" ? safeAppEscapeText(v || "—") : String(v || "—");
      return '<div class="spec-item"><strong>' + safe(r.full_name || r.personName || "عضو") + '</strong>' +
        '<p>الرتبة المطلوبة: <strong>' + safe(r.requested_role || r.role) + '</strong> • الجامعة: ' + safe(r.university) + '</p>' +
        '<p style="font-size:0.82rem;color:var(--text-muted);">الغرض: ' + safe(r.note || r.purpose) + '</p>' +
        '<div style="font-size:0.74rem;color:var(--text-muted);margin-top:4px;">' + safe(r.created_at || r.createdAt || "") + '</div>' +
        '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">' +
        '<button type="button" class="themed-btn" onclick="approveRankRequest(\'' + safeId + '\')">موافقة وترقية</button>' +
        '<button type="button" class="danger-btn" onclick="rejectRankRequest(\'' + safeId + '\')">رفض</button></div></div>';
    }).join("");
  };

  window.approveRankRequest = async function (requestId) {
    const user = await requireVerifiedOwner();
    if (!user) return false;
    try {
      const { data: request, error: requestError } = await sbClient.from("rank_requests").select("*").eq("id", requestId).maybeSingle();
      if (requestError || !request) throw requestError || new Error("لم يُعثر على الطلب.");
      const newRole = String(request.requested_role || "").toLowerCase().replace(/\s+/g, "_");
      if (!["contributor", "reviewer", "editor", "content_manager"].includes(newRole)) throw new Error("الرتبة المطلوبة غير مسموحة.");
      const email = String(request.email || "").trim().toLowerCase();
      if (!email) throw new Error("الطلب لا يحتوي على بريد العضو.");
      const { data: target, error: targetError } = await sbClient.from("profiles").select("id, email, role").eq("email", email).maybeSingle();
      if (targetError || !target || target.role === "owner" || (typeof isOwnerAccount === "function" && isOwnerAccount(target))) throw targetError || new Error("تعذر تحديد حساب العضو أو أن الحساب يملك رتبة المالك.");
      const { data: changedProfile, error: profileError } = await sbClient.from("profiles").update({ role: newRole }).eq("id", target.id).select("id, role").maybeSingle();
      if (profileError || !changedProfile || changedProfile.role !== newRole || (typeof isOwnerAccount === "function" && isOwnerAccount(changedProfile))) throw profileError || new Error("لم يؤكد الخادم تحديث الرتبة.");
      const { data: changedRequest, error: statusError } = await sbClient.from("rank_requests").update({ status: "approved" }).eq("id", requestId).eq("status", "pending").select("id").maybeSingle();
      if (statusError || !changedRequest) { if (typeof showToast === "function") showToast("تغيرت رتبة العضو، لكن تعذر إغلاق الطلب؛ راجع الطلب قبل إعادة المحاولة."); return false; }
      if (typeof recordCloudActivity === "function") { try { await recordCloudActivity("الموافقة على طلب رتبة: " + newRole + " (" + (request.full_name || email) + ")"); } catch (logError) { console.warn("Activity log failed:", logError); } }
      if (typeof syncCloudNow === "function") { try { await syncCloudNow(); } catch (syncError) { console.warn("Rank request refresh failed:", syncError); } }
      if (typeof showToast === "function") showToast("تم اعتماد الطلب وتحديث رتبة العضو.");
      await window.renderAdminRankRequests();
      return true;
    } catch (error) { console.error("Rank approval failed:", error); if (typeof showToast === "function") showToast("تعذر اعتماد طلب الرتبة: " + (error?.message || "خطأ غير معروف.")); return false; }
  };

  window.rejectRankRequest = async function (requestId) {
    if (!await requireVerifiedOwner()) return false;
    try {
      const { data, error } = await sbClient.from("rank_requests").update({ status: "rejected" }).eq("id", requestId).eq("status", "pending").select("id").maybeSingle();
      if (error || !data) throw error || new Error("لم يؤكد الخادم رفض الطلب أو أن الطلب لم يعد معلقاً.");
      if (typeof recordCloudActivity === "function") { try { await recordCloudActivity("رفض طلب رتبة (" + requestId + ")"); } catch (logError) { console.warn("Activity log failed:", logError); } }
      if (typeof syncCloudNow === "function") { try { await syncCloudNow(); } catch (syncError) { console.warn("Rank request refresh failed:", syncError); } }
      if (typeof showToast === "function") showToast("تم رفض طلب الرتبة.");
      await window.renderAdminRankRequests();
      return true;
    } catch (error) { console.error("Rank rejection failed:", error); if (typeof showToast === "function") showToast("تعذر رفض طلب الرتبة: " + (error?.message || "خطأ غير معروف.")); return false; }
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
