/* ============================================================================
   موسوعة الطب الحياتي — إعدادات Supabase، الأدوار، البيانات الأولية، والحالة
   File: js/config.js  (مُحدَّث — كامل، مع owner + canOwner + escapeText + showToast + logo لكل قسم)
   ============================================================================ */

const SUPABASE_URL = "https://lbgpibtvmvvssrnqwnow.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_NsoMbuJ2sdVdBIXRFaAKkQ_UAqHwSQ4";
const OWNER_EMAIL = "khshanhmwd700@gmail.com";
const TELEGRAM_CHANNEL_URL = "https://t.me/Biomedapp";
const TELEGRAM_ACCOUNT_HANDLE = "ti_cxl";
const TELEGRAM_ACCOUNT_URL = "https://t.me/ti_cxl";

const sbClient = (window.supabase && SUPABASE_URL && SUPABASE_ANON_KEY)
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const ROLE_META = {
  student: {
    label: "الطالب",
    desc: "قراءة الموسوعة، استخدام المختبر الافتراضي، حل الاختبارات، وحفظ المفضلة.",
    canEditContent: false,
    canManageDepts: false,
    canReview: false,
    canSuperAdmin: false,
    canOwner: false
  },
  contributor: {
    label: "المساهم",
    desc: "اقتراح مواضيع جديدة وإرسال معلومات ومصادر للمراجعة العلمية قبل النشر.",
    canEditContent: false,
    canManageDepts: false,
    canReview: false,
    canSuperAdmin: false,
    canOwner: false
  },
  reviewer: {
    label: "المراجع العلمي",
    desc: "تدقيق المعلومات العلمية والمصادر والموافقة على المحتوى أو إعادته للتعديل قبل النشر.",
    canEditContent: false,
    canManageDepts: false,
    canReview: true,
    canSuperAdmin: false,
    canOwner: false
  },
  editor: {
    label: "المحرر العلمي",
    desc: "إضافة وتعديل المحتوى العلمي والمصادر والمراجع.",
    canEditContent: true,
    canManageDepts: false,
    canReview: false,
    canSuperAdmin: false,
    canOwner: false
  },
  content_manager: {
    label: "مدير المحتوى",
    desc: "إدارة الأقسام والأجهزة، قبول أو رفض التعديلات والمقترحات، ومتابعة نشاط الفريق.",
    canEditContent: true,
    canManageDepts: true,
    canReview: true,
    canSuperAdmin: false,
    canOwner: false
  },
  super_admin: {
    label: "المدير الرئيسي",
    desc: "التحكم الكامل بالتطبيق، توزيع الصلاحيات، إيقاف الحسابات، وإدارة المحتوى.",
    canEditContent: true,
    canManageDepts: true,
    canReview: true,
    canSuperAdmin: true,
    canOwner: true
  },
  owner: {
    label: "المالك (Owner)",
    desc: "التحكم الكامل بالموسوعة والصلاحيات والمستخدمين والإشعارات العامة.",
    canEditContent: true,
    canManageDepts: true,
    canReview: true,
    canSuperAdmin: true,
    canOwner: true
  }
};

const STORAGE_KEY = "biomed_encyclopedia_v25";
const GH_KEY = "biomed_gh_cfg_v25";
const FAV_KEY = "biomed_favorites_v25";
const RECENT_KEY = "biomed_recent_v25";
const NOTES_KEY = "biomed_student_notes_v25";
const SEEN_KEY = "biomed_seen_v25";
const COMPLETED_TOPICS_KEY = "biomedapp_completed_topics_v1";
const NEW_USER_BANNER_DISMISSED_KEY = "biomedapp_new_user_red_alert_dismissed_v1";
const WELCOME_SEEN_COUNT_KEY = "biomed_welcome_seen_count_v1";
const NOTICE_DISMISSED_KEY = "biomed_top_notice_dismissed_v1";

const DEFAULT_DEPARTMENTS = [
  {
    key: "devices",
    title: "الأجهزة الطبية",
    note: "ECG, EEG, EMG, Ventilator, Defibrillator",
    overview: "دراسة الأجهزة السريرية والتشخيصية والعلاجية ومكوناتها ومبادئ عملها وصيانتها.",
    icon: "device",
    logo: "./icons/dept-devices.svg"
  },
  {
    key: "imaging",
    title: "أجهزة التصوير الطبي",
    note: "X-Ray, CT, MRI, Ultrasound, PET, Endoscopy",
    overview: "تقنيات التصوير الطبي التشخيصي ومبادئ تكوين الصورة والمكونات الرئيسية والقيود.",
    icon: "scan",
    logo: "./icons/dept-imaging.svg"
  },
  {
    key: "prosthetics",
    title: "الأطراف الصناعية",
    note: "علوية، سفلية، ذكية، EMG",
    overview: "تصميم وتصنيع الأطراف التعويضية وآليات الحركة والحساسات ومبادئ التحكم.",
    icon: "limb",
    logo: "./icons/dept-prosthetics.svg"
  },
  {
    key: "electronics",
    title: "الهندسة الإلكترونية الطبية",
    note: "Bio-amplifiers, Filters, Sensors, DAQ",
    overview: "الدوائر التناظرية والرقمية والمضخمات الحيوية والمرشحات وأنظمة جمع البيانات.",
    icon: "wave",
    logo: "./icons/dept-electronics.svg"
  },
  {
    key: "biosignals",
    title: "الإشارات الحيوية",
    note: "ECG, EEG, EMG, ضغط الدم والتنفس",
    overview: "مصادر الإشارات الحيوية وخصائصها وطرق تسجيلها وتنقيتها ومعالجتها.",
    icon: "wave",
    logo: "./icons/dept-biosignals.svg"
  },
  {
    key: "imgproc",
    title: "معالجة الصور الطبية",
    note: "تحسين، إزالة ضوضاء، Segmentation, AI",
    overview: "خوارزميات تحليل الصور الطبية وتحديد الحواف والتقسيم والتشخيص بمساعدة الذكاء الاصطناعي.",
    icon: "scan",
    logo: "./icons/dept-imgproc.svg"
  },
  {
    key: "labequip",
    title: "الأجهزة المختبرية",
    note: "Centrifuge, Microscopes, Spectrophotometer, pH",
    overview: "الأجهزة المختبرية لتحليل العينات والدم والكيمياء السريرية والحاضنات.",
    icon: "device",
    logo: "./icons/dept-labequip.svg"
  },
  {
    key: "clinical",
    title: "الهندسة السريرية",
    note: "إدارة الأجهزة، المعايرة، السلامة، الصيانة",
    overview: "إدارة دورة حياة الجهاز الطبي والجرد والتوثيق الفني وتقييم المخاطر والمعايرة.",
    icon: "brace",
    logo: "./icons/dept-clinical.svg"
  },
  {
    key: "biomaterials",
    title: "المواد الحيوية",
    note: "معادن، بوليمرات، سيراميك، توافق حيوي",
    overview: "المواد المتوافقة حيوياً مع أنسجة الجسم وتطبيقاتها في الزراعة والترميم.",
    icon: "mat",
    logo: "./icons/dept-biomaterials.svg"
  },
  {
    key: "biomechanics",
    title: "الميكانيكا الحيوية",
    note: "القوى والعزوم، الإجهاد، ميكانيكا المشي",
    overview: "تحليل حركة الجسم والمفاصل والقوى الميكانيكية وتصميم الأطراف والمساند.",
    icon: "rehab",
    logo: "./icons/dept-biomechanics.svg"
  },
  {
    key: "informatics",
    title: "المعلوماتية الطبية",
    note: "EMR، قواعد البيانات، أمن المعلومات، AI",
    overview: "أنظمة المستشفيات الرقمية والسجلات الطبية الإلكترونية وتحليل البيانات الصحية.",
    icon: "robot",
    logo: "./icons/dept-informatics.svg"
  }
];

const SEED_DATA = {
  departments: DEFAULT_DEPARTMENTS,
  items: {
    devices: [
      {
        id: "dev-ecg-1",
        title: "جهاز تخطيط القلب الكهربائي",
        enTitle: "Electrocardiograph",
        acronym: "ECG",
        subBranch: "أجهزة التشخيص القلبي",
        publishedByUni: "",
        createdBy: "اسماعيل الدليمي",
        createdAt: "الإصدار الأولي",
        updatedBy: "اسماعيل الدليمي",
        updatedAt: "الإصدار الأولي",
        approvedBy: "اسماعيل الدليمي",
        essential: true,
        clinicalRole: "تشخيص وفحص",
        description: "جهاز طبي يسجل النشاط الكهربائي لعضلة القلب خلال كل نبضة عبر أقطاب توضع على سطح الجلد لتقييم نظم القلب وكشف الاضطرابات القلبية.",
        history: "تطور تخطيط القلب العملي على يد العالم الهولندي ويليم أينتهوفن في مطلع القرن العشرين باستخدام الجلفانومتر الخيطي، وتطور لاحقاً إلى أجهزة رقمية متعددة القنوات.",
        physics: "يقيس فروق الجهد الكهربائي الدقيقة (بحدود 0.5 إلى 4 ملي فولت) الناتجة عن إزالة واستقطاب خلايا عضلة القلب عبر أقطاب سطحية.",
        purpose: "تشخيص اضطرابات نظم القلب، نقص التروية القلبية، تضخم حجرات القلب، ومتابعة تأثير الأدوية.",
        parts: [
          { id: "p1", name: "الأقطاب الكهربائية (Electrodes)", role: "تحويل التيار الأيوني على سطح الجلد إلى تيار إلكتروني عبر طبقة جل موصلة لتقليل المقاومة." },
          { id: "p2", name: "دائرة الحماية ومحدد الجهد (Protection Circuit)", role: "حماية الدوائر الإلكترونية الحساسة والمريض من التيارات العالية أو نبضات جهاز الصدمات." },
          { id: "p3", name: "المضخم الحيوي التفاضلي (Instrumentation Amplifier)", role: "تكبير الإشارة القلبية الضعيفة بمقدار يقارب 1000 مرة مع رفض الضجيج المشترك (High CMRR)." },
          { id: "p4", name: "المرشحات (Filters)", role: "إزالة تداخل تردد الشبكة الكهربائية (50/60 Hz) وتمرير الترددات القلبية المفيدة (0.05 – 150 Hz)." },
          { id: "p5", name: "المحول التناظري الرقمي والمعالج (ADC & MCU)", role: "تحويل الإشارة التناظرية إلى بيانات رقمية لحساب معدل النبض واكتشاف موجة QRS." },
          { id: "p6", name: "الشاشة والطابعة الحرارية", role: "عرض الموجات القلبية (P, QRS, T) بشكل فوري أو طباعتها على ورق تخطيط قياسي." }
        ],
        signalFlow: "استقبال الإشارة من الأقطاب ← دائرة الحماية ← المضخم التفاضلي ← مرشح تمرير النطاق ومرشح 50Hz ← ADC ← المعالجة والعرض.",
        versions: "جهاز 3 قنوات، جهاز 12 قناة قياسي، جهاز هولتر المحمول (Holter Monitor)، وأجهزة مراقبة الجهد.",
        prosCons: "المميزات: غير باضع، سريع، منخفض التكلفة، ودقيق في كشف اضطراب النظم. المحددات: حساس لتشويش حركة المريض وضعف تماس الأقطاب.",
        faults: "أبرز الأخطاء: تداخل 50Hz بسبب ضعف التأريض أو جفاف جل الأقطاب، وانجراف خط الأساس بسبب التنفس والحركة. السلامة: التأكد من سلامة العزل الكهربائي (CF Type).",
        companies: "GE HealthCare, Philips, Schiller, Nihon Kohden, Mindray",
        relatedTerms: "Electrode, Bio-amplifier, Sensor, Calibration",
        image: "",
        attachmentName: "",
        attachmentData: "",
        videoUrl: "",
        quizQ: "لماذا يشترط وجود نسبة رفض وضع مشترك عالية (CMRR) في مضخم جهاز ECG؟",
        quizA: "للتخلص من التشويش الكهربائي المشترك القادم من الشبكة المحيطة بالجسم وتكبير فرق الجهد القلبي الدقيق فقط.",
        source: "Webster, J. G. — Medical Instrumentation: Application and Design (Ch. 7)"
      }
    ],
    imaging: [],
    prosthetics: [],
    electronics: [],
    biosignals: [],
    imgproc: [],
    labequip: [],
    clinical: [],
    biomaterials: [],
    biomechanics: [],
    informatics: []
  },
  dictionary: [
    { id: "t1", en: "Sensor", ar: "حساس", pron: "سنسور", def: "عنصر يستجيب لمؤثر فيزيائي أو كيميائي أو حيوي مثل الحرارة أو الضغط ويحوله إلى إشارة قابلة للقياس.", example: "حساس درجة الحرارة في الحاضنة الطبية." },
    { id: "t2", en: "Transducer", ar: "محول طاقة", pron: "ترانسديوسر", def: "أداة تحول الطاقة من شكل إلى آخر، مثل تحويل الطاقة الصوتية إلى كهربائية في مسبار السونار.", example: "مسبار الموجات فوق الصوتية." },
    { id: "t3", en: "Bio-amplifier", ar: "مضخم حيوي", pron: "بايو أمبليفاير", def: "مضخم إلكتروني عالي الممانعة الداخلية مصمم لتكبير الإشارات الحيوية الضعيفة جداً وعزل الضوضاء.", example: "مرحلة التكبير الأولى في جهاز ECG وEEG." },
    { id: "t4", en: "Electrode", ar: "قطب كهربائي", pron: "إلكترود", def: "موصل ينقل الإشارة الكهربائية بين الأنسجة الحيوية والدائرة الإلكترونية.", example: "أقطاب الفضة/كلوريد الفضة Ag/AgCl." },
    { id: "t5", en: "Calibration", ar: "معايرة", pron: "كاليبريشن", def: "مقارنة قراءات الجهاز الطبي بمعيار مرجعي معروف وضبطه لضمان دقة القياس.", example: "معايرة حساس الأكسجين وحساس التدفق في جهاز التنفس." }
  ],
  projects: [
    {
      id: "pr1",
      title: "نظام إنذار مبكر لعدم انتظام نبض القلب ومراقبة SpO2",
      author: "طلبة هندسة الطب الحياتي",
      uni: "",
      publishedByUni: "",
      status: "قيد التنفيذ",
      problem: "الحاجة إلى وحدة محمولة منخفضة التكلفة لمراقبة النبض وتشبع الأكسجين وتنبيه المريض عند القيم الحرجة.",
      tools: "Arduino Nano, MAX30102 Sensor, OLED Display, Buzzer"
    }
  ],
  library: [
    {
      id: "lib1",
      title: "Medical Instrumentation: Application and Design — John G. Webster",
      cat: "كتاب مرجعي",
      desc: "المرجع الأساسي في مبادئ تصميم الأجهزة الطبية والحساسات والمضخمات الحيوية وأنظمة القياس السريري.",
      url: ""
    }
  ],
  virtualLabs: [
    {
      id: "lab-ecg",
      simType: "ecg",
      title: "مختبر إشارة ECG والمرشحات",
      goal: "مراقبة موجة تخطيط القلب ودراسة تأثير تداخل تردد الشبكة (50Hz) ومعدل النبض على وضوح الإشارة.",
      steps: "1. غيّر معدل النبض (HR) ولاحظ تقارب النبضات.\n2. ارفع تشويش 50Hz لملاحظة تشوه الإشارة.\n3. خفّض التشويش لمحاكاة عمل مرشح Notch Filter.",
      safety: "في المختبر الحقيقي: تأكد من العزل الكهربائي وسلامة كوابل الأقطاب قبل التوصيل."
    },
    {
      id: "lab-us",
      simType: "ultrasound",
      title: "مختبر الموجات فوق الصوتية (Ultrasound)",
      goal: "فهم العلاقة بين عمق الفحص (Depth) وكسب الإشارة (Gain) في وضوح الصدى المرتد.",
      steps: "1. غيّر العمق لمشاهدة تغير زمن وصول الصدى.\n2. ارفع الكسب (Gain) تدريجياً ولاحظ زيادة سطوع الصدى.",
      safety: "استخدام الجل الصوتي ضروري لمنع انعكاس الموجات عند سطح الجلد."
    }
  ],
  users: [],
  auditLog: [],
  pendingRequests: [],
  teamIdeas: [
    { id: "ti1", author: "اسماعيل الدليمي", text: "مرحباً بالفريق! النظام الآن متصل بقاعدة بيانات Supabase السحابية لحسابات الفريق والمراجعة وسجل النشاط." }
  ]
};

let currentSessionUser = null;
let currentProfile = null;
let activeDeptKey = null;
let activeItemId = null;
let editingItemId = null;
let activeOverviewKey = "devices";
let activePartIdx = 0;
let activeLabId = "lab-ecg";
let labParamA = 70;
let labParamB = 20;
let filterMode = "all";
let activeClinicalFilter = "";
let activeSubBranchFilter = "";
let sortEssentialFirst = false;
let dictLetterFilter = "ALL";
let currentPhotoBase64 = "";
let currentAttachmentName = "";
let currentAttachmentData = "";
let regAvatarBase64 = "";
let profAvatarBase64 = "";
let hasUnsyncedChanges = false;
let isSyncingNow = false;
let revealedQuizIds = new Set();
let quizIndex = 0;
let quizScore = 0;
let quizAnswered = false;
let toastTimer = null;

/* ============================================================================
   دالة escapeText — للتهريب الآمن للنصوص
   ============================================================================ */
function escapeText(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* ============================================================================
   دالة showToast — لإظهار الإشعارات
   ============================================================================ */
function showToast(msg) {
  const el = document.getElementById("toastBanner");
  if (!el) {
    console.log(msg);
    return;
  }
  el.textContent = String(msg || "");
  el.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    el.classList.remove("show");
  }, 3000);
}
