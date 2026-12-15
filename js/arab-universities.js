(function () {
  const ARAB_COUNTRIES_AND_GOVS = {
    "العراق": ["بغداد", "البصرة", "نينوى", "أربيل", "النجف", "كربلاء", "ذي قار", "الأنبار", "بابل", "ديالى", "كركوك", "صلاح الدين", "واسط", "الديوانية", "المثنى", "ميسان", "دهوك", "السليمانية"],
    "السعودية": ["الرياض", "مكة المكرمة", "المدينة المنورة", "المنطقة الشرقية", "القصيم", "عسير", "تبوك", "حائل", "الحدود الشمالية", "جازان", "نجران", "الباحة", "الجوف"],
    "مصر": ["القاهرة", "الجيزة", "الإسكندرية", "الدقهلية", "الشرقية", "المنوفية", "الغربية", "القليوبية", "البحيرة", "كفر الشيخ", "المنيا", "أسيوط", "سوهاج", "قنا", "الأقصر", "أسوان", "بورسعيد", "السويس", "الإسماعيلية", "دمياط", "الفيوم", "بني سويف", "البحر الأحمر", "الوادي الجديد", "مطروح", "شمال سيناء", "جنوب سيناء"],
    "الأردن": ["عمان", "إربد", "الزرقاء", "البلقاء", "الكرك", "معان", "مأدبا", "جرش", "عجلون", "المفرق", "العقبة", "الطفيلة"],
    "الإمارات": ["أبوظبي", "دبي", "الشارقة", "عجمان", "أم القيوين", "رأس الخيمة", "الفجيرة"],
    "فلسطين": ["القدس", "رام الله والبيرة", "نابلس", "الخليل", "جنين", "طولكرم", "قلقيلية", "سلفيت", "بيت لحم", "أريحا", "غزة", "خان يونس", "رفح"],
    "لبنان": ["بيروت", "جبل لبنان", "الشمال", "البقاع", "الجنوب", "النبطية", "بعلبك الهرمل", "عكار"],
    "سوريا": ["دمشق", "ريف دمشق", "حلب", "حمص", "حماة", "اللاذقية", "طرطوس", "دير الزور", "الرقة", "الحسكة", "درعا", "السويداء", "القنيطرة"],
    "الكويت": ["العاصمة", "حولي", "الفروانية", "الأحمدي", "الجهراء", "مبارك الكبير"],
    "قطر": ["الدوحة", "الريان", "الوكرة", "الخور", "الشمال", "الظعاين", "أم صلال", "الشحانية"],
    "البحرين": ["العاصمة", "المحرق", "الشمالية", "الجنوبية"],
    "عُمان": ["مسقط", "ظفار", "الداخلية", "الباطنة شمال", "الباطنة جنوب", "الشرقية شمال", "الشرقية جنوب", "الظاهرة", "البريمي", "الوسطى", "مسندم"],
    "اليمن": ["صنعاء", "أمانة العاصمة", "عدن", "تعز", "حضرموت", "إب", "الحديدة", "ذمار", "المكلا", "مأرب", "شبوة", "لحج", "أبين"],
    "تونس": ["تونس", "أريانة", "بن عروس", "منوبة", "صفاقس", "سوسة", "القيروان", "المنستير", "المهدية", "نابل", "بنزرت", "قابس", "قفصة"],
    "الجزائر": ["الجزائر", "وهران", "قسنطينة", "عنابة", "سطيف", "تلمسان", "باتنة", "بجاية", "البليدة", "ورقلة", "سكيكدة", "سيدي بلعباس"],
    "المغرب": ["الرباط سلا القنيطرة", "الدار البيضاء سطات", "فاس مكناس", "مراكش آسفي", "طنجة تطوان الحسيمة", "الشرق", "سوس ماسة", "بني ملال خنيفرة", "درعة تافيلالت"],
    "السودان": ["الخرطوم", "الجزيرة", "البحر الأحمر", "نهر النيل", "الشمالية", "كسلا", "القضارف", "النيل الأبيض", "كردفان", "دارفور"],
    "ليبيا": ["طرابلس", "بنغازي", "مصراتة", "الزاوية", "سبها", "البيضاء", "غريان", "درنة", "طبرق"],
    "موريتانيا": ["نواكشوط", "نواذيبو", "لعصابة", "غورغول", "لبراكنة", "ترارزة", "أدرار"],
    "الصومال": ["مقديشو (بنادر)", "هرجيسا", "بوصاصو", "كيسمايو", "بيدوا", "غالكعيو"],
    "جيبوتي": ["جيبوتي", "علي صبيح", "دخيل", "تاجورة", "أوبوك"],
    "جزر القمر": ["موروني", "موتسامودو", "فومبوني"]
  };

  const UNI_REPS_KEY = "biomedapp_uni_representatives_v1";

  let arabUniversitiesCache = [];
  let domainLookupTimer = null;

  function notifyUniAction(msg, isAlert = false) {
    if (typeof showToast === "function") {
      showToast(msg);
    }
    if (isAlert || typeof showToast !== "function") {
      alert(msg);
    }
    const msgEl = document.getElementById("uniDomainLookupMsg");
    if (msgEl) {
      msgEl.style.color = isAlert ? "#b91c1c" : "#047857";
      msgEl.textContent = msg;
    }
  }

  function getSupabaseClientSafe() {
    if (typeof sbClient !== "undefined" && sbClient) return sbClient;
    if (window.sbClient) return window.sbClient;
    if (window.supabaseClient) return window.supabaseClient;
    return null;
  }

  function isSuperAdminSafe() {
    if (typeof hasPermission === "function") return Boolean(hasPermission("canSuperAdmin"));
    if (typeof canSuperAdmin === "function") return Boolean(canSuperAdmin());
    const prof = getActiveProfileSafe();
    return prof?.role === "super_admin";
  }

  function getActiveSessionUserSafe() {
    if (typeof getSessionUserSafe === "function") {
      const u = getSessionUserSafe();
      if (u) return u;
    }
    if (typeof currentSessionUser !== "undefined" && currentSessionUser) return currentSessionUser;
    if (window.currentSessionUser) return window.currentSessionUser;
    return null;
  }

  function getActiveProfileSafe() {
    if (typeof resolveEffectiveProfileData === "function") {
      const { profile } = resolveEffectiveProfileData();
      if (profile) return profile;
    }
    if (typeof currentProfile !== "undefined" && currentProfile) return currentProfile;
    if (window.currentProfile) return window.currentProfile;
    return null;
  }

  function normalizeUniKey(name) {
    return String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
  }

  function loadUniRepsStore() {
    try {
      const raw = localStorage.getItem(UNI_REPS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveUniRepsStore(store) {
    try {
      localStorage.setItem(UNI_REPS_KEY, JSON.stringify(store));
    } catch (_) {}
  }

  function getRepsForUni(uniName) {
    const store = loadUniRepsStore();
    const key = normalizeUniKey(uniName);
    const rec = store[key];
    return {
      supervisors: Array.isArray(rec?.supervisors) ? rec.supervisors : [],
      studentReps: Array.isArray(rec?.studentReps) ? rec.studentReps : []
    };
  }

  function countPublishedItemsForUni(uniName) {
    const targetKey = normalizeUniKey(uniName);
    if (!targetKey || typeof loadStore !== "function") return 0;
    const store = loadStore();
    let count = 0;
    (store.departments || []).forEach((d) => {
      ((store.items && store.items[d.key]) || []).forEach((item) => {
        if (normalizeUniKey(item?.publishedByUni) === targetKey) count += 1;
      });
    });
    (store.projects || []).forEach((p) => {
      if (normalizeUniKey(p?.publishedByUni || p?.uni) === targetKey) count += 1;
    });
    return count;
  }

  function syncUniversityDatalist() {
    const dl = document.getElementById("arabUnivNamesDatalist");
    if (!dl) return;
    const names = new Set(arabUniversitiesCache.map((u) => u.name_ar).filter(Boolean));
    Object.values(loadUniRepsStore()).forEach((rec) => {
      if (rec?.universityName) names.add(rec.universityName);
    });
    dl.innerHTML = Array.from(names)
      .map((n) => `<option value="${escapeHtmlSafe(n)}"></option>`)
      .join("");
  }

  function extractEmailDomain(email) {
    const clean = String(email || "").trim().toLowerCase();
    const atIdx = clean.indexOf("@");
    if (atIdx <= 0 || atIdx === clean.length - 1) return "";
    return clean.slice(atIdx + 1).trim();
  }

  function isGenericEmailDomain(domain) {
    return ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com", "live.com", "me.com", "aol.com"].includes(domain);
  }

  function populateCountryDropdowns() {
    const countrySelect = document.getElementById("uniCountrySelect");
    const filterCountrySelect = document.getElementById("arabUnivCountryFilter");
    const countries = Object.keys(ARAB_COUNTRIES_AND_GOVS);

    if (countrySelect && countrySelect.options.length <= 1) {
      countries.forEach((country) => {
        const opt = document.createElement("option");
        opt.value = country;
        opt.textContent = country;
        countrySelect.appendChild(opt);
      });
    }

    if (filterCountrySelect && filterCountrySelect.options.length <= 1) {
      countries.forEach((country) => {
        const opt = document.createElement("option");
        opt.value = country;
        opt.textContent = country;
        filterCountrySelect.appendChild(opt);
      });
    }
  }

  window.onArabCountryChange = function (selectedGov = "") {
    const countrySelect = document.getElementById("uniCountrySelect");
    const govSelect = document.getElementById("uniGovernorateSelect");
    if (!countrySelect || !govSelect) return;

    const country = countrySelect.value;
    const govs = ARAB_COUNTRIES_AND_GOVS[country] || [];
    govSelect.innerHTML = '<option value="">اختر المحافظة...</option>';

    govs.forEach((gov) => {
      const opt = document.createElement("option");
      opt.value = gov;
      opt.textContent = gov;
      if (selectedGov && selectedGov === gov) opt.selected = true;
      govSelect.appendChild(opt);
    });
  };

  window.onArabFilterCountryChange = function () {
    const countryFilter = document.getElementById("arabUnivCountryFilter");
    const govFilter = document.getElementById("arabUnivGovFilter");
    if (!countryFilter || !govFilter) return;

    const selectedCountry = countryFilter.value;
    govFilter.innerHTML = '<option value="ALL">كل المحافظات</option>';

    if (selectedCountry !== "ALL" && ARAB_COUNTRIES_AND_GOVS[selectedCountry]) {
      ARAB_COUNTRIES_AND_GOVS[selectedCountry].forEach((gov) => {
        const opt = document.createElement("option");
        opt.value = gov;
        opt.textContent = gov;
        govFilter.appendChild(opt);
      });
    } else {
      const uniqueGovs = [...new Set(arabUniversitiesCache.map((u) => u.governorate_ar).filter(Boolean))];
      uniqueGovs.forEach((gov) => {
        const opt = document.createElement("option");
        opt.value = gov;
        opt.textContent = gov;
        govFilter.appendChild(opt);
      });
    }

    renderArabUniversitiesGrid();
  };

  window.handleAcademicEmailLookup = function () {
    clearTimeout(domainLookupTimer);
    domainLookupTimer = setTimeout(async () => {
      const emailInput = document.getElementById("uniAcademicEmailInput");
      const nameInput = document.getElementById("uniNameInput");
      const countrySelect = document.getElementById("uniCountrySelect");
      const msgEl = document.getElementById("uniDomainLookupMsg");
      if (!emailInput || !nameInput || !msgEl) return;

      const domain = extractEmailDomain(emailInput.value);
      if (!domain) {
        msgEl.textContent = "";
        nameInput.readOnly = false;
        return;
      }

      if (isGenericEmailDomain(domain)) {
        msgEl.style.color = "#b91c1c";
        msgEl.textContent = "هذا بريد شخصي عام؛ يُفضل إدخال إيميل جامعي رسمي.";
        nameInput.readOnly = false;
        return;
      }

      const matchedLocal = arabUniversitiesCache.find(
        (u) => String(u.email_domain || "").toLowerCase() === domain
      );

      if (matchedLocal) {
        nameInput.value = matchedLocal.name_ar || "";
        nameInput.readOnly = true;
        if (countrySelect && matchedLocal.country_ar) {
          countrySelect.value = matchedLocal.country_ar;
          window.onArabCountryChange(matchedLocal.governorate_ar || "");
        }
        msgEl.style.color = "#047857";
        msgEl.textContent = `تم التعرف على الجامعة مسبقاً (${matchedLocal.name_ar}) — تم تثبيت الاسم لمنع التكرار.`;
        return;
      }

      const sb = getSupabaseClientSafe();
      if (sb) {
        const { data } = await sb
          .from("arab_universities")
          .select("*")
          .eq("email_domain", domain)
          .maybeSingle();

        if (data) {
          nameInput.value = data.name_ar || "";
          nameInput.readOnly = true;
          if (countrySelect && data.country_ar) {
            countrySelect.value = data.country_ar;
            window.onArabCountryChange(data.governorate_ar || "");
          }
          msgEl.style.color = "#047857";
          msgEl.textContent = `تم التعرف على الجامعة مسبقاً (${data.name_ar}) — تم تثبيت الاسم لمنع التكرار.`;
          return;
        }
      }

      if (!nameInput.value.trim() && typeof extractUniversityFromEmail === "function") {
        const guessed = extractUniversityFromEmail(emailInput.value);
        if (guessed) nameInput.value = guessed;
      }

      nameInput.readOnly = false;
      msgEl.style.color = "var(--accent-dark)";
      msgEl.textContent = `نطاق جديد (${domain}) — اكتب اسم الجامعة وسيتم إضافتها ضمن الجامعات المشاركة للجميع.`;
    }, 220);
  };

  window.prefillFromCurrentUserProfile = function () {
    const user = getActiveSessionUserSafe();
    const profile = getActiveProfileSafe();
    if (!user && !profile) return;

    const emailInput = document.getElementById("uniAcademicEmailInput");
    const nameInput = document.getElementById("uniNameInput");
    const countrySelect = document.getElementById("uniCountrySelect");

    if (emailInput && (profile?.academic_email || user?.email)) {
      emailInput.value = profile?.academic_email || user?.email;
    }
    if (nameInput && (profile?.university_name || profile?.university)) {
      nameInput.value = profile.university_name || profile.university;
    }
    if (countrySelect && profile?.country_ar) {
      countrySelect.value = profile.country_ar;
      window.onArabCountryChange(profile.governorate_ar || "");
    }
    window.handleAcademicEmailLookup();
  };

  async function fallbackLinkUniversityDirectly(sb, user, payload) {
    const { cleanEmail, domain, uniNameInput, countryAr, governorateAr } = payload;
    let uniRow = null;

    const { data: existingUni } = await sb
      .from("arab_universities")
      .select("*")
      .eq("email_domain", domain)
      .maybeSingle();

    if (existingUni) {
      const nextCount = Number(existingUni.members_count || 0) + 1;
      const { data: updatedUni } = await sb
        .from("arab_universities")
        .update({
          name_ar: existingUni.name_ar || uniNameInput,
          country_ar: countryAr || existingUni.country_ar,
          governorate_ar: governorateAr || existingUni.governorate_ar,
          members_count: nextCount
        })
        .eq("id", existingUni.id)
        .select()
        .maybeSingle();
      uniRow = updatedUni || { ...existingUni, name_ar: existingUni.name_ar || uniNameInput };
    } else {
      const { data: insertedUni, error: insErr } = await sb
        .from("arab_universities")
        .insert({
          name_ar: uniNameInput,
          email_domain: domain,
          country_ar: countryAr,
          governorate_ar: governorateAr,
          members_count: 1
        })
        .select()
        .maybeSingle();

      if (insErr) {
        throw new Error(insErr.message);
      }
      uniRow = insertedUni || {
        name_ar: uniNameInput,
        email_domain: domain,
        country_ar: countryAr,
        governorate_ar: governorateAr
      };
    }

    const finalUniName = uniRow?.name_ar || uniNameInput;
    await sb
      .from("profiles")
      .update({
        university: finalUniName,
        university_name: finalUniName,
        university_id: uniRow?.id || null,
        academic_email: cleanEmail,
        country_ar: countryAr,
        governorate_ar: governorateAr
      })
      .eq("id", user.id);

    if (typeof saveLastProfilePatch === "function") {
      saveLastProfilePatch({
        id: user.id,
        university: finalUniName,
        university_name: finalUniName,
        university_id: uniRow?.id || null,
        academic_email: cleanEmail,
        country_ar: countryAr,
        governorate_ar: governorateAr
      });
    }

    if (typeof setProfileSafe === "function") {
      setProfileSafe({
        ...(getActiveProfileSafe() || {}),
        id: user.id,
        university: finalUniName,
        university_name: finalUniName,
        university_id: uniRow?.id || null,
        academic_email: cleanEmail,
        country_ar: countryAr,
        governorate_ar: governorateAr
      });
    }

    if (typeof syncMemberInLocalStores === "function") {
      syncMemberInLocalStores(user.id, {
        university: finalUniName,
        university_name: finalUniName,
        university_id: uniRow?.id || null,
        academic_email: cleanEmail,
        country_ar: countryAr,
        governorate_ar: governorateAr
      });
    }

    if (typeof applyRolePermissions === "function") applyRolePermissions();
    if (typeof renderProfileTab === "function") renderProfileTab();
    return uniRow;
  }

  window.submitStudentUniversityLink = async function (ev) {
    if (ev && typeof ev.preventDefault === "function") ev.preventDefault();

    const sb = getSupabaseClientSafe();
    const user = getActiveSessionUserSafe();
    const country = (document.getElementById("uniCountrySelect")?.value || "").trim();
    const gov = (document.getElementById("uniGovernorateSelect")?.value || "").trim();
    const email = (document.getElementById("uniAcademicEmailInput")?.value || "").trim().toLowerCase();
    const univName = (document.getElementById("uniNameInput")?.value || "").trim();

    if (!country || !gov || !email || !univName) {
      notifyUniAction("يرجى إكمال الدولة والمحافظة والإيميل الجامعي واسم الجامعة.", true);
      return;
    }

    const domain = extractEmailDomain(email);
    if (!domain || isGenericEmailDomain(domain)) {
      notifyUniAction("يرجى إدخال إيميل جامعي صحيح وليس بريداً شخصياً.", true);
      return;
    }

    if (!sb) {
      notifyUniAction("تعذر الاتصال بقاعدة بيانات Supabase.", true);
      return;
    }

    if (!user) {
      notifyUniAction("يرجى تسجيل الدخول أولاً لربط الجامعة بحسابك.", true);
      if (typeof openAccountModal === "function") openAccountModal("login");
      return;
    }

    const btn = document.getElementById("saveStudentUniBtn");
    if (btn) {
      btn.disabled = true;
      btn.dataset.origText = btn.textContent;
      btn.textContent = "جاري الربط والحفظ...";
    }

    try {
      let data = null;
      if (typeof syncProfileWithArabUniversityRpc === "function") {
        data = await syncProfileWithArabUniversityRpc({
          academic_email: email,
          university_name_ar: univName,
          country_ar: country,
          governorate_ar: gov
        });
      } else {
        data = await fallbackLinkUniversityDirectly(sb, user, {
          cleanEmail: email,
          domain,
          uniNameInput: univName,
          countryAr: country,
          governorateAr: gov
        });
      }

      notifyUniAction(`تم ربط حسابك بـ ${data?.name_ar || univName} وإضافتها للجامعات المشاركة.`);
      await window.loadArabUniversitiesHub(true);
    } catch (err) {
      notifyUniAction(err?.message || "حدث خطأ أثناء حفظ بيانات الجامعة.", true);
    } finally {
      if (btn) {
        btn.disabled = false;
        if (btn.dataset.origText) btn.textContent = btn.dataset.origText;
      }
    }
  };

  window.clearUniversityRepForm = function () {
    ["repPersonNameInput", "repRoleDetailInput", "repContactNoteInput"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
  };

  window.saveUniversityRepresentative = function () {
    const uniName = (document.getElementById("repTargetUniInput")?.value || "").trim();
    const kind = document.getElementById("repKindSelect")?.value === "supervisor" ? "supervisor" : "student_rep";
    const personName = (document.getElementById("repPersonNameInput")?.value || "").trim();
    const roleDetail = (document.getElementById("repRoleDetailInput")?.value || "").trim();
    const note = (document.getElementById("repContactNoteInput")?.value || "").trim();

    if (!uniName || !personName) {
      alert("يرجى إدخال اسم الجامعة واسم المشرف أو الطالب الممثل.");
      return;
    }

    const store = loadUniRepsStore();
    const key = normalizeUniKey(uniName);
    if (!store[key]) {
      store[key] = { universityName: uniName, supervisors: [], studentReps: [] };
    } else if (!store[key].universityName) {
      store[key].universityName = uniName;
    }

    const entry = {
      id: "rep_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      name: personName,
      detail: roleDetail,
      note
    };

    if (kind === "supervisor") store[key].supervisors.push(entry);
    else store[key].studentReps.push(entry);

    saveUniRepsStore(store);
    window.clearUniversityRepForm();
    syncUniversityDatalist();
    updateArabStatsPills();
    window.renderArabUniversitiesGrid();

    const inspector = document.getElementById("universityProfileInspector");
    if (inspector && inspector.style.display !== "none") {
      window.openUniversityInspector(uniName);
    }

    if (typeof showToast === "function") {
      showToast(kind === "supervisor" ? "تم حفظ المشرف الأكاديمي للجامعة." : "تم حفظ الطالب الممثل للجامعة.");
    }
  };

  window.removeUniversityRepresentative = function (uniName, kind, entryId) {
    const store = loadUniRepsStore();
    const key = normalizeUniKey(uniName);
    if (!store[key]) return;
    if (kind === "supervisor") {
      store[key].supervisors = (store[key].supervisors || []).filter((x) => x.id !== entryId);
    } else {
      store[key].studentReps = (store[key].studentReps || []).filter((x) => x.id !== entryId);
    }
    saveUniRepsStore(store);
    updateArabStatsPills();
    window.renderArabUniversitiesGrid();
    window.openUniversityInspector(uniName);
  };

  window.closeUniversityInspector = function () {
    const inspector = document.getElementById("universityProfileInspector");
    if (inspector) inspector.style.display = "none";
  };

  window.openUniversityInspector = function (uniName) {
    const cleanName = String(uniName || "").trim();
    if (!cleanName) return;
    const inspector = document.getElementById("universityProfileInspector");
    const titleEl = document.getElementById("uniInspectorTitle");
    const bodyEl = document.getElementById("uniInspectorBody");
    if (!inspector || !titleEl || !bodyEl) return;

    const reps = getRepsForUni(cleanName);
    const publishedCount = countPublishedItemsForUni(cleanName);
    const safeUniJs = escapeHtmlSafe(cleanName).replace(/'/g, "\\'");

    titleEl.textContent = `ملف الجامعة: ${cleanName}`;

    const supHtml = reps.supervisors.length
      ? reps.supervisors
          .map(
            (s) => `
              <div class="spec-item">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                  <strong>مشرف / مراجع: ${escapeHtmlSafe(s.name)}</strong>
                  <button type="button" class="danger-btn" style="padding:3px 8px; font-size:0.74rem;" onclick="removeUniversityRepresentative('${safeUniJs}', 'supervisor', '${escapeHtmlSafe(s.id)}')">حذف</button>
                </div>
                <p>${escapeHtmlSafe(s.detail || "مشرف أكاديمي")}${s.note ? " — " + escapeHtmlSafe(s.note) : ""}</p>
              </div>`
          )
          .join("")
      : `<div class="spec-item"><strong>المشرفون والمراجعون الجامعيون</strong><p>لم يُضاف مشرف محدد لهذه الجامعة بعد.</p></div>`;

    const repHtml = reps.studentReps.length
      ? reps.studentReps
          .map(
            (r) => `
              <div class="spec-item">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                  <strong>طالب ممثل: ${escapeHtmlSafe(r.name)}</strong>
                  <button type="button" class="danger-btn" style="padding:3px 8px; font-size:0.74rem;" onclick="removeUniversityRepresentative('${safeUniJs}', 'student_rep', '${escapeHtmlSafe(r.id)}')">حذف</button>
                </div>
                <p>${escapeHtmlSafe(r.detail || "ممثل طلابي للجامعة")}${r.note ? " — " + escapeHtmlSafe(r.note) : ""}</p>
              </div>`
          )
          .join("")
      : `<div class="spec-item"><strong>الطلاب الممثلون عن الجامعة</strong><p>لم يُعيّن طالب ممثل لهذه الجامعة بعد.</p></div>`;

    bodyEl.innerHTML = `
      <div class="spec-item">
        <strong>المحتوى والمشاريع المرتبطة بالجامعة</strong>
        <p>تم النشر من قبل الجامعة: <strong>${publishedCount}</strong> عنصر/مشروع موثّق</p>
      </div>
      ${supHtml}
      ${repHtml}
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:4px;">
        <button type="button" class="themed-btn" style="padding:5px 10px; font-size:0.78rem;" onclick="document.getElementById('repTargetUniInput').value='${safeUniJs}'; document.getElementById('repPersonNameInput').focus();">إضافة ممثل / مشرف لهذه الجامعة</button>
        <button type="button" class="chip-btn" onclick="openProjectsSection()">استعراض المشاريع</button>
      </div>
    `;
    inspector.style.display = "block";
  };

  window.editParticipatingUniversityById = async function (uniIdOrIndex) {
    if (!isSuperAdminSafe()) return;
    const sb = getSupabaseClientSafe();
    if (!sb) {
      alert("تعذر الاتصال بقاعدة بيانات Supabase.");
      return;
    }

    const target =
      arabUniversitiesCache.find((u) => String(u.id) === String(uniIdOrIndex)) ||
      arabUniversitiesCache[Number(uniIdOrIndex)];
    if (!target) {
      alert("لم يتم العثور على بيانات الجامعة.");
      return;
    }

    const nextNameAr = prompt("الاسم الجديد للجامعة (بالعربية):", target.name_ar || "");
    if (!nextNameAr || !nextNameAr.trim()) return;

    const nextCountryAr = prompt("الدولة العربية:", target.country_ar || "العراق");
    if (nextCountryAr === null) return;

    const nextGovAr = prompt("المحافظة:", target.governorate_ar || "");
    if (nextGovAr === null) return;

    const nextDomain = prompt("النطاق الجامعي (بدون @):", target.email_domain || "");
    if (nextDomain === null) return;

    const payload = {
      name_ar: nextNameAr.trim().slice(0, 180),
      country_ar: String(nextCountryAr).trim().slice(0, 100),
      governorate_ar: String(nextGovAr).trim().slice(0, 100),
      email_domain: String(nextDomain).trim().toLowerCase().replace(/^@+/, "").slice(0, 120)
    };

    const { data: updatedRow, error } = await sb
      .from("arab_universities")
      .update(payload)
      .eq("id", target.id)
      .select()
      .maybeSingle();

    if (error) {
      alert("فشل حفظ التعديل في قاعدة البيانات: " + error.message);
      return;
    }

    if (!updatedRow) {
      alert(
        "لم يتم تحديث أي سجل في جدول arab_universities. تحقق من سياسة UPDATE (RLS) في Supabase على جدول arab_universities."
      );
      return;
    }

    arabUniversitiesCache = arabUniversitiesCache.map((u) =>
      String(u.id) === String(target.id) ? { ...u, ...updatedRow } : u
    );

    if (typeof recordCloudActivity === "function") {
      await recordCloudActivity(`تعديل بيانات الجامعة المشاركة: ${payload.name_ar}`);
    }

    syncUniversityDatalist();
    updateArabStatsPills();
    window.renderArabUniversitiesGrid();
    if (typeof showToast === "function") showToast("تم حفظ تعديل الجامعة وتحديثها");
  };

  window.loadArabUniversitiesHub = async function (forceRefresh = false) {
    populateCountryDropdowns();
    const sb = getSupabaseClientSafe();

    if (sb && (forceRefresh || arabUniversitiesCache.length === 0)) {
      const { data, error } = await sb
        .from("arab_universities")
        .select("*")
        .order("members_count", { ascending: false })
        .order("name_ar", { ascending: true });

      if (!error && Array.isArray(data)) {
        arabUniversitiesCache = data;
      }
    }

    syncUniversityDatalist();
    updateArabStatsPills();
    window.onArabFilterCountryChange();
  };

  function updateArabStatsPills() {
    const totalUnivsEl = document.getElementById("arabTotalUnivsPill");
    const totalCountriesEl = document.getElementById("arabTotalCountriesPill");
    const totalStudentsEl = document.getElementById("arabTotalStudentsPill");
    const totalRepsEl = document.getElementById("arabTotalRepsPill");

    const uniqueCountries = new Set(arabUniversitiesCache.map((u) => u.country_ar).filter(Boolean));
    const totalStudents = arabUniversitiesCache.reduce((sum, u) => sum + Number(u.members_count || 0), 0);
    const totalReps = Object.values(loadUniRepsStore()).reduce(
      (sum, rec) => sum + (rec.supervisors?.length || 0) + (rec.studentReps?.length || 0),
      0
    );

    if (totalUnivsEl) totalUnivsEl.textContent = `الجامعات المشاركة: ${arabUniversitiesCache.length}`;
    if (totalCountriesEl) totalCountriesEl.textContent = `الدول العربية: ${uniqueCountries.size}`;
    if (totalStudentsEl) totalStudentsEl.textContent = `الطلبة المرتبطون: ${totalStudents}`;
    if (totalRepsEl) totalRepsEl.textContent = `الممثلون والمشرفون: ${totalReps}`;
  }

  window.renderArabUniversitiesGrid = function () {
    const listBox = document.getElementById("arabUniversitiesListBox");
    if (!listBox) return;

    const isSuper = isSuperAdminSafe();
    const query = (document.getElementById("arabUnivSearchInput")?.value || "").trim().toLowerCase();
    const selectedCountry = document.getElementById("arabUnivCountryFilter")?.value || "ALL";
    const selectedGov = document.getElementById("arabUnivGovFilter")?.value || "ALL";

    const filtered = arabUniversitiesCache.filter((u) => {
      const reps = getRepsForUni(u.name_ar);
      const repsText = [...reps.supervisors, ...reps.studentReps].map((r) => `${r.name} ${r.detail || ""}`).join(" ");
      const matchesCountry = selectedCountry === "ALL" || u.country_ar === selectedCountry;
      const matchesGov = selectedGov === "ALL" || u.governorate_ar === selectedGov;
      const hay = `${u.name_ar || ""} ${u.name_en || ""} ${u.email_domain || ""} ${u.country_ar || ""} ${u.governorate_ar || ""} ${repsText}`.toLowerCase();
      const matchesQuery = !query || hay.includes(query);
      return matchesCountry && matchesGov && matchesQuery;
    });

    if (filtered.length === 0) {
      listBox.innerHTML = `<div class="spec-item"><strong>لا توجد جامعات مطابقة</strong><p>يمكنك إضافة جامعتك عبر إدخال إيميلك الجامعي والدولة والمحافظة في النموذج بالأعلى.</p></div>`;
      return;
    }

    listBox.innerHTML = filtered
      .map((u) => {
        const reps = getRepsForUni(u.name_ar);
        const supNames = reps.supervisors.map((s) => s.name).join("، ") || "غير محدد بعد";
        const repNames = reps.studentReps.map((r) => r.name).join("، ") || "غير محدد بعد";
        const pubCount = countPublishedItemsForUni(u.name_ar);
        const safeUniJs = escapeHtmlSafe(u.name_ar).replace(/'/g, "\\'");

        return `
          <div class="spec-item">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong>${escapeHtmlSafe(u.name_ar)}</strong>
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                <span class="pulse-pill">${escapeHtmlSafe(u.country_ar)} — ${escapeHtmlSafe(u.governorate_ar)}</span>
                <button type="button" class="chip-btn" style="padding:4px 10px; font-size:0.76rem;" onclick="openUniversityInspector('${safeUniJs}')">ملف الجامعة والممثلون</button>
                ${
                  isSuper
                    ? `<button type="button" class="themed-btn" style="padding:4px 10px; font-size:0.76rem;" onclick="editParticipatingUniversityById('${escapeHtmlSafe(u.id)}')">تعديل</button>`
                    : ""
                }
              </div>
            </div>
            <p style="margin-top:6px;">
              النطاق الجامعي: <code>@${escapeHtmlSafe(u.email_domain)}</code> •
              الطلبة المشاركون: <strong>${Number(u.members_count || 0)}</strong> •
              تم النشر من قبل الجامعة: <strong>${pubCount}</strong>
            </p>
            <div style="margin-top:4px; font-size:0.79rem; color:var(--text-muted);">
              <div><strong>المشرفون:</strong> ${escapeHtmlSafe(supNames)}</div>
              <div><strong>الطلاب الممثلون:</strong> ${escapeHtmlSafe(repNames)}</div>
            </div>
          </div>
        `;
      })
      .join("");
  };

  function escapeHtmlSafe(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  window.openArabUniversitiesSection = async function () {
    ["accountModal", "drawerBackdrop"].forEach((id) => {
      if (typeof closeBox === "function") {
        closeBox(id);
      } else {
        const box = document.getElementById(id);
        if (box) {
          box.classList.remove("open");
          if (id === "drawerBackdrop") box.style.display = "";
        }
      }
    });

    const sectionIds = [
      "homeSection",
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
      el.style.display = id === "arabUniversitiesSection" ? "block" : "none";
    });

    window.prefillFromCurrentUserProfile();
    await window.loadArabUniversitiesHub(true);
    document.getElementById("arabUniversitiesSection")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  window.openUniversitiesHub = window.openArabUniversitiesSection;
  window.openArabUniversities = window.openArabUniversitiesSection;

  document.addEventListener("click", function (ev) {
    const targetBtn = ev.target?.closest?.("#saveStudentUniBtn");
    if (targetBtn && typeof window.submitStudentUniversityLink === "function") {
      ev.preventDefault();
      window.submitStudentUniversityLink(ev);
      return;
    }

    const actionEl = ev.target?.closest?.("button, a");
    if (actionEl) {
      const btnText = (actionEl.textContent || "").trim();
      const onClickAttr = actionEl.getAttribute("onclick") || "";
      if (
        btnText.includes("ربط الجامعة والدولة") ||
        btnText.includes("ربط الجامعة") ||
        onClickAttr.includes("ArabUniversities") ||
        onClickAttr.includes("UniversitiesHub")
      ) {
        ev.preventDefault();
        window.openArabUniversitiesSection();
      }
    }
  });

  setInterval(() => {
    const sec = document.getElementById("arabUniversitiesSection");
    const box = document.getElementById("arabUniversitiesListBox");
    if (sec && sec.style.display !== "none" && box && arabUniversitiesCache.length > 0 && !box.innerHTML.includes("editParticipatingUniversityById")) {
      window.renderArabUniversitiesGrid();
    }
  }, 1000);
})();
