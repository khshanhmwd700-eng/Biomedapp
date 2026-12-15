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

  let arabUniversitiesCache = [];
  let domainLookupTimer = null;

  function getSupabaseClientSafe() {
    if (typeof sbClient !== "undefined" && sbClient) return sbClient;
    if (window.sbClient) return window.sbClient;
    if (window.supabaseClient) return window.supabaseClient;
    return null;
  }

  function isSuperAdminSafe() {
    return true;
  }

  function getActiveSessionUserSafe() {
    if (typeof currentSessionUser !== "undefined" && currentSessionUser) return currentSessionUser;
    if (window.currentSessionUser) return window.currentSessionUser;
    return null;
  }

  function getActiveProfileSafe() {
    if (typeof currentProfile !== "undefined" && currentProfile) return currentProfile;
    if (window.currentProfile) return window.currentProfile;
    return null;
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

  window.submitStudentUniversityLink = async function () {
    const sb = getSupabaseClientSafe();
    const user = getActiveSessionUserSafe();
    const country = (document.getElementById("uniCountrySelect")?.value || "").trim();
    const gov = (document.getElementById("uniGovernorateSelect")?.value || "").trim();
    const email = (document.getElementById("uniAcademicEmailInput")?.value || "").trim().toLowerCase();
    const univName = (document.getElementById("uniNameInput")?.value || "").trim();

    if (!country || !gov || !email || !univName) {
      if (typeof showToast === "function") showToast("يرجى إكمال الدولة والمحافظة والإيميل الجامعي واسم الجامعة.");
      return;
    }

    const domain = extractEmailDomain(email);
    if (!domain || isGenericEmailDomain(domain)) {
      if (typeof showToast === "function") showToast("يرجى إدخال إيميل جامعي صحيح وليس بريداً شخصياً.");
      return;
    }

    if (!sb) {
      if (typeof showToast === "function") showToast("تعذر الاتصال بقاعدة بيانات Supabase.");
      return;
    }

    if (!user) {
      if (typeof showToast === "function") showToast("يرجى تسجيل الدخول أولاً لربط الجامعة بحسابك.");
      if (typeof openAccountModal === "function") openAccountModal("login");
      return;
    }

    const btn = document.getElementById("saveStudentUniBtn");
    if (btn) btn.disabled = true;

    try {
      const data = await syncProfileWithArabUniversityRpc({
        academic_email: email,
        university_name_ar: univName,
        country_ar: country,
        governorate_ar: gov
      });

      if (typeof showToast === "function") {
        showToast(`تم ربط حسابك بـ ${data?.name_ar || univName} وإضافتها للجامعات المشاركة.`);
      }

      await window.loadArabUniversitiesHub(true);
    } catch (err) {
      if (typeof showToast === "function") {
        showToast(err?.message || "حدث خطأ أثناء حفظ بيانات الجامعة.");
      }
    } finally {
      if (btn) btn.disabled = false;
    }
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

    updateArabStatsPills();
    window.onArabFilterCountryChange();
  };

  function updateArabStatsPills() {
    const totalUnivsEl = document.getElementById("arabTotalUnivsPill");
    const totalCountriesEl = document.getElementById("arabTotalCountriesPill");
    const totalStudentsEl = document.getElementById("arabTotalStudentsPill");

    const uniqueCountries = new Set(arabUniversitiesCache.map((u) => u.country_ar).filter(Boolean));
    const totalStudents = arabUniversitiesCache.reduce((sum, u) => sum + Number(u.members_count || 0), 0);

    if (totalUnivsEl) totalUnivsEl.textContent = `الجامعات المشاركة: ${arabUniversitiesCache.length}`;
    if (totalCountriesEl) totalCountriesEl.textContent = `الدول العربية: ${uniqueCountries.size}`;
    if (totalStudentsEl) totalStudentsEl.textContent = `الطلبة المرتبطون: ${totalStudents}`;
  }

  window.renderArabUniversitiesGrid = function () {
    const listBox = document.getElementById("arabUniversitiesListBox");
    if (!listBox) return;

    const isSuper = isSuperAdminSafe();
    const query = (document.getElementById("arabUnivSearchInput")?.value || "").trim().toLowerCase();
    const selectedCountry = document.getElementById("arabUnivCountryFilter")?.value || "ALL";
    const selectedGov = document.getElementById("arabUnivGovFilter")?.value || "ALL";

    const filtered = arabUniversitiesCache.filter((u) => {
      const matchesCountry = selectedCountry === "ALL" || u.country_ar === selectedCountry;
      const matchesGov = selectedGov === "ALL" || u.governorate_ar === selectedGov;
      const hay = `${u.name_ar || ""} ${u.name_en || ""} ${u.email_domain || ""} ${u.country_ar || ""} ${u.governorate_ar || ""}`.toLowerCase();
      const matchesQuery = !query || hay.includes(query);
      return matchesCountry && matchesGov && matchesQuery;
    });

    if (filtered.length === 0) {
      listBox.innerHTML = `<div class="spec-item"><strong>لا توجد جامعات مطابقة</strong><p>يمكنك إضافة جامعتك عبر إدخال إيميلك الجامعي والدولة والمحافظة في النموذج بالأعلى.</p></div>`;
      return;
    }

    listBox.innerHTML = filtered
      .map(
        (u) => `
        <div class="spec-item">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <strong>${escapeHtmlSafe(u.name_ar)}</strong>
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span class="pulse-pill">${escapeHtmlSafe(u.country_ar)} — ${escapeHtmlSafe(u.governorate_ar)}</span>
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
            المساهمات: <strong>${Number(u.contributions_count || 0)}</strong>
          </p>
        </div>
      `
      )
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
      "arabUniversitiesSection"
    ];
    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.style.display = id === "arabUniversitiesSection" ? "block" : "none";
    });
    if (typeof closeBox === "function") closeBox("drawerBackdrop");
    window.prefillFromCurrentUserProfile();
    await window.loadArabUniversitiesHub(true);
  };

  setInterval(() => {
    const sec = document.getElementById("arabUniversitiesSection");
    const box = document.getElementById("arabUniversitiesListBox");
    if (sec && sec.style.display !== "none" && box && arabUniversitiesCache.length > 0 && !box.innerHTML.includes("editParticipatingUniversityById")) {
      window.renderArabUniversitiesGrid();
    }
  }, 1000);
})();
