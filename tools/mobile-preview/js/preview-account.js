(() => {
  "use strict";
  if (typeof window !== "undefined" && window.top !== window.self) return;

  const origins = Object.freeze({
    api: "https://rmbdcngpkpytlkegwnpr.supabase.co"
  });
  const fixtures = Object.freeze({
    student: Object.freeze({ email: "dot-student@university.invalid", role: "student" }),
    owner: Object.freeze({ email: "dot-owner@example.invalid", role: "owner" })
  });
  const form = document.getElementById("preview-account-form");
  const choice = document.getElementById("preview-account-choice");
  const keyInput = document.getElementById("preview-account-key");
  const passInput = document.getElementById("preview-account-password");
  const button = document.getElementById("preview-account-run");
  const status = document.getElementById("preview-account-status");
  const results = document.getElementById("preview-account-results");
  let running = false;

  const paths = Object.freeze({
    login: "/auth/v1/token",
    auth: "/auth/v1/user",
    profile: "/rest/v1/profiles",
    owner: "/rest/v1/rpc/biomedapp_is_current_user_owner",
    logout: "/auth/v1/logout"
  });
  const labels = Object.freeze({
    login: "تسجيل الدخول",
    auth: "التحقق من جلسة الاختبار",
    profile: "قراءة الملف الشخصي",
    owner: "التحقق من صلاحية المالك من الخادم",
    logout: "إنهاء جلسة الفحص"
  });
  const safeCodes = Object.freeze({
    invalid_credentials: "بيانات الدخول غير صحيحة (invalid_credentials).",
    email_not_confirmed: "البريد الوهمي غير مؤكّد (email_not_confirmed).",
    user_banned: "الحساب الوهمي موقوف (user_banned).",
    over_request_rate_limit: "أُرسلت طلبات أكثر من المسموح. جرّب لاحقاً.",
    PGRST202: "الدالة المطلوبة غير متوفّرة في مخطط الاختبار (PGRST202).",
    PGRST204: "الحقول المطلوبة غير متوفّرة في مخطط الاختبار (PGRST204).",
    "42501": "الخادم لم يسمح بهذه القراءة."
  });
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const publishable = /^sb_publishable_[A-Za-z0-9_-]{8,200}$/;

  function mark(label, detail) {
    const line = document.createElement("li");
    line.textContent = label + ": " + detail;
    results.appendChild(line);
  }

  function endpoint(step, userId) {
    if (!Object.hasOwn(paths, step)) throw new Error("خطوة غير معروفة.");
    const url = new URL(paths[step], origins.api);
    if (url.origin !== origins.api || url.protocol !== "https:") throw new Error("رفض عنوان خارج مشروع الاختبار.");
    if (step === "login") url.searchParams.set("grant_type", "password");
    if (step === "logout") url.searchParams.set("scope", "local");
    if (step === "profile") {
      if (!uuid.test(userId)) throw new Error("معرّف الحساب غير صالح.");
      url.searchParams.set("select", "id,role,is_active,is_suspended");
      url.searchParams.set("id", "eq." + userId);
    }
    return url;
  }

  async function request(step, key, { token, body, userId } = {}) {
    const url = endpoint(step, userId);
    const headers = { apikey: key, Accept: "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      let response;
      try {
        response = await fetch(url, {
          method: step === "auth" || step === "profile" ? "GET" : "POST",
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          redirect: "error",
          credentials: "omit",
          cache: "no-store",
          referrerPolicy: "no-referrer",
          signal: controller.signal
        });
      } catch (_) {
        throw new Error("تعذّر الاتصال بمشروع الاختبار أو حُظر تحويل الطلب.");
      }
      if (!response.ok) {
        const parsed = await response.json().catch(() => null);
        const code = parsed?.code || parsed?.error_code;
        throw new Error(Object.hasOwn(safeCodes, code) ? safeCodes[code] : "أوقف الخادم هذه الخطوة (HTTP " + response.status + ").");
      }
      if (step === "logout") return null;
      return await response.json().catch(() => { throw new Error("ردّ الخادم مو بصيغة متوقعة."); });
    } finally {
      clearTimeout(timeout);
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (running) return;
    results.replaceChildren();
    const mode = choice.value;
    let key = keyInput.value;
    let password = passInput.value;
    keyInput.value = "";
    passInput.value = "";
    if (!Object.hasOwn(fixtures, mode) || !publishable.test(key) || !password) {
      status.textContent = "اختَر حساباً وهمياً وأدخل مفتاح Publishable وكلمة مرور الاختبار فقط.";
      return;
    }
    const expected = fixtures[mode];
    running = true;
    button.disabled = true;
    choice.disabled = true;
    status.textContent = "جاري فحص الحساب الوهمي…";
    let token = null;
    let step = "login";
    let completed = false;
    let logoutConfirmed = false;
    try {
      const login = await request("login", key, { body: { email: expected.email, password } });
      password = "";
      if (typeof login?.access_token !== "string" || !login.access_token) throw new Error("ردّ تسجيل الدخول لم يتضمن جلسة فعّالة.");
      // Keep only the temporary token needed to validate and revoke this session.
      token = login.access_token;
      delete login.access_token;
      delete login.refresh_token;
      if (!uuid.test(login.user?.id) || login.user?.email !== expected.email) throw new Error("الحساب المرجع ما يطابق حساب الاختبار المختار.");
      const userId = login.user.id;
      mark(labels.login, "نجح للحساب الوهمي");

      step = "auth";
      const live = await request("auth", key, { token });
      if (live?.id !== userId || live.email !== expected.email) throw new Error("الجلسة المؤكدة لا تطابق الحساب الوهمي.");
      mark(labels.auth, "الجلسة مطابقة");

      step = "profile";
      const profiles = await request("profile", key, { token, userId });
      if (!Array.isArray(profiles) || profiles.length !== 1 || profiles[0].id !== userId ||
          profiles[0].role !== expected.role || profiles[0].is_active !== true || profiles[0].is_suspended !== false) {
        throw new Error("الملف الشخصي غير مطابق أو الحساب غير فعّال.");
      }
      mark(labels.profile, "ملف الحساب مطابق وفعّال");

      step = "owner";
      const flag = await request("owner", key, { token, body: {} });
      if (flag !== (expected.role === "owner")) throw new Error("صلاحية المالك من الخادم لا تطابق الحساب المختار.");
      mark(labels.owner, expected.role === "owner" ? "الخادم أكّد أنه المالك التجريبي" : "الخادم أكّد أنه ليس المالك");
      completed = true;
    } catch (error) {
      // Never echo arbitrary fetch, header, parsing, or server exceptions.
      const message = error instanceof Error && /^(بيانات الدخول|البريد الوهمي|الحساب الوهمي|أُرسلت طلبات|الدالة المطلوبة|الحقول المطلوبة|الخادم لم يسمح|أوقف الخادم|تعذّر الاتصال|ردّ الخادم|ردّ تسجيل الدخول|الحساب المرجع|الجلسة المؤكدة|الملف الشخصي|صلاحية المالك)/.test(error.message)
        ? error.message
        : "تعذّر تأكيد هذه الخطوة.";
      mark(labels[step], message);
    } finally {
      password = "";
      if (token) {
        try {
          await request("logout", key, { token });
          logoutConfirmed = true;
          mark(labels.logout, "الخادم أكّد إنهاء جلسة هذا الفحص فقط");
        } catch (_) {
          mark(labels.logout, "ما تأكّد إنهاء الجلسة من الخادم. لم تُحفظ بيانات الجلسة في الصفحة.");
        }
      }
      token = null;
      key = "";
      running = false;
      choice.disabled = false;
      button.disabled = false;
      status.textContent = completed && logoutConfirmed
        ? "نجح الفحص للقراءة فقط. حتى الآن ما اختبرنا الحفظ أو المزايا الثانية."
        : "انتهى الفحص بدون نجاح كامل. راجع الخطوة الموضحة أعلاه.";
    }
  });
  button.disabled = false;
  status.textContent = "جاهز لفحص حساب وهمي.";
})();
