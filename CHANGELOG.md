# سجل إصدارات Biomedapp

## دفعة تقوية أمنية إضافية — 2026-12-19
- تقييد قراءة ملفات الأعضاء إلى الملف الشخصي نفسه أو دليل الأعضاء للمخولين، ومنع حذف ملفات الحساب عبر عميل المستخدم.
- فرض رتبة الطالب عند إنشاء ملف جديد من جلسة عميل، ومنع حقن رتبة إدارية أو حالة إيقاف عبر بيانات التسجيل.
- تصفية روابط المصادر والفيديو لقبول HTTP/HTTPS فقط، ورفض روابط HTML النشطة ومصادر الصور غير المدعومة.
- توثيق متطلبات التوافق مع نظام الصلاحيات الديناميكي المستقبلي في `supabase/INTEGRATION_NOTES.md`.

## Security repair batch — 2026-12-19 (`fix/biomedapp-complete-repair`)

- ربط طلبات الرتب بإجراءات RPC تتحقق من الجلسة الحية وهوية المالك المثبتة، وتنفذ اعتماد الرتبة وإغلاق الطلب في معاملة واحدة.
- إضافة قيود RLS ومنع تغييرات الدور أو حالة الحساب خارج المالك القانوني، وحصر تعديلات المحتوى ودليل الجامعات والإشعارات العامة في أدوار الخادم المحددة.
- ربط الجامعة وتقديم طلبات المراجعة وسجل النشاط ونشر المشاريع بإجراءات RPC مؤكدة؛ لا تُحدّث الواجهة النسخة المحلية قبل تأكيد الحفظ البعيد للعناصر العلمية.
- إيقاف الربط الاحتياطي المباشر للجامعة، ومعالجة فشل مزامنة الملف الشخصي أثناء الدخول وإنشاء الحساب.
- الترحيلات الجديدة: `20261219000100` إلى `20261219000500`؛ إرشادات التجهيز في `supabase/TESTING.md`.
- التحقق المحلي: اختبارات العقد الأمنية عبر `node --test tests/security-contract.test.cjs` وفحوص `node --check` لكل ملفات JavaScript. لم تُطبق الترحيلات على قاعدة إنتاج أو مشروع Supabase؛ تعذر تشغيل PostgreSQL تجريبي في هذه البيئة.

## v2.0.0 - 2026-12-16

### 🎨 الهوية البصرية الجديدة (Navy & Turquoise)
- تحديث `style.css` بالكامل: استبدال الألوان البنفسجية بالهوية الجديدة:
  - الكحلي العميق `#10243A` (الأساسي)
  - الفيروزي الطبي `#19B8B0` (الأزرار والتفاعلات)
  - الأبيض الرمادي `#F4F7FA` (خلفية الصفحات)
  - الأزرق الرمادي `#243B53` (البطاقات والعناوين)
  - الذهبي الهادئ `#D6A84B` (الرتب والإنجازات)
- تحديث `css/theme-colors.css` لتوحيد الألوان مع الهوية الجديدة.
- تحديث `manifest.json`: `theme_color` = `#10243A`، `background_color` = `#F4F7FA`.
- تحديث `prosthetics-factory.html` بالهوية الجديدة.
- تحديث ألوان اللوحة الترحيبية في `index.html`.

### 🔧 إصلاحات حرجة
- **إزالة `setInterval` من `js/arab-universities.js`** — كان يعيد رسم الشبكة كل ثانية ويفقد event listeners.
- **إزالة `setInterval` من `js/auth.js`** — كان يعيد رسم الصورة الرمزية كل 1.2 ثانية.
- **إصلاح `syncCloudNow` في `js/database.js`** — لم يعد يمسح `store.users` / `pendingRequests` / `auditLog` لغير المسجلين.
- **إصلاح `sendBroadcastNotification` في `js/app.js`** — يقرأ `broadcastMessageInput` و`broadcastMaxViewsSelect` (بدلاً من `broadcastBodyInput` و`broadcastRepeatSelect`).
- **إصلاح `openBroadcastModal` في `js/app.js`** — يفتح `broadcastNotificationModal` (بدلاً من `broadcastModal`).
- **إضافة `toggleThemeMode` إلى `js/ux-enhancements.js`** — زر "تبديل الوضع الليلي / النهاري" في `index.html` يعمل الآن.
- **توحيد نظام الوضع الليلي** — استخدام `data-theme="dark"` من `theme-colors.css` بدلاً من حقن CSS خاص.

### 👑 نظام الصلاحيات
- **إضافة `owner` إلى `ROLE_META`** في `js/config.js` — كان مفقوداً.
- **إضافة `canOwner: true`** إلى `super_admin` و`owner`.
- **نظام 3 مستويات موافقة + المالك** في `approveRequest` (`js/app.js`):
  - الموافقة تحتاج 3 رتب عليا (`reviewer`, `editor`, `content_manager`).
  - ثم موافقة المالك (`owner`) للنشر النهائي.

### 📢 الإشعارات الخارجية
- **إضافة `renderExternalNotifications`** في `js/app.js` — Banner إشعارات خارجية أعلى الصفحة.
- **إضافة `dismissExternalNotification`** — إخفاء الإشعار.
- **جدول `notifications`** في Supabase — `sendBroadcastNotification` يحفظ فيه.
- **`fetchNotificationsFromCloud`** في `js/database.js` — جلب الإشعارات من السحابة.
- **`syncCloudNow`** — يجلب `notifications` + `rank_requests` (للمالك).

### 🔧 إصلاحات المساعد العلمي وبنك الأسئلة
- **إصلاح `getAllItems` في `js/smart-helper.js`** — يقرأ من `store.items` ككائن (بدلاً من مصفوفة).
- **إصلاح `getDepartments` في `js/quiz-bank.js`** — يقرأ من `store.items` ككائن.
- **إصلاح `renderAdvancedLibrary` في `js/learning-hub.js`** — يستخدم `loadStore().library` بدلاً من `window.db.library`.
- **إصلاح `computeStats` في `js/analytics-univ.js`** — يستخدم `loadStore()` بدلاً من `window.db` + `store.users` بدلاً من `teamMembers`.
- **إصلاح `saveUnivSettings` في `js/analytics-univ.js`** — يستخدم `sbClient` بدلاً من `sb` + يحدّث `university_name` + `saveLastProfilePatch`.

### 🧪 المختبرات
- **تحديث `js/lab-extensions.js`**:
  - `requestAnimationFrame` بدلاً من `setInterval` (أداء أفضل).
  - `stopBioSignalLoop()` — إيقاف المؤشر عند إخفاء القسم.
  - `MutationObserver` — مراقبة `virtualLabsSection`.
  - ألوان الهوية الجديدة (`#19B8B0` + `#D6A84B` + `#0B1726`).
- **تحديث `js/ultrasound-lab.js`**:
  - `info-box` بدلاً من `panel-card` (تنسيق صحيح).
  - `#19B8B0` (Turquoise) بدلاً من `#3453b4`.
  - إزالة `document.addEventListener("click", ...)` — أداء أفضل.
  - `cleanupUltrasound()` — إزالة event listeners.
  - `MutationObserver` — مراقبة إخفاء القسم.

### 📱 التنسيقات المتجاوبة
- **تحديث `responsive.css`**:
  - `@media (max-width: 680px)` — تنسيقات للـ header, buttons, cards, modals, drawer, welcome, search, team-pulse.
  - `@media (max-width: 480px)` — تنسيقات إضافية للشاشات الصغيرة.
  - `@media (max-width: 420px)` — `.grid-cards` عمود واحد + `.bottom-overview-bar` عمود واحد + إخفاء `.header-left`.

### 🗂️ Service Worker
- **تحديث `sw.js`**: `CACHE_NAME = "biomed-encyclopedia-v30"` (بدلاً من `v29`).

### 📝 ملاحظات
- **`js/sections.js`** — لا يحتاج تحديثاً (يعمل بشكل صحيح مع كل التعديلات).
- **`lab3d.html`** — صفحة مستقلة (لا تحتاج تحديثاً).
- **`seed.json`** و**`data.json`** — بيانات أولية (لا تحتاج تحديثاً).
- **`icon-192.png`** و**`icon-512.png`** — **مفقودان** — يجب رفعهما.
- **`js/biomed-platform-upgrade.js`** — **مفقود** — يجب إنشاؤه.

---

## v1.0.0 - 2026-12-15
- تفعيل الحسابات والصلاحيات وربطها بـ Supabase.
- استخراج اسم الجامعة من الإيميل الجامعي وإرسال طلبات الرتب.
- تحسين المزامنة السحابية وتنظيف بيانات الكاش القديمة.
- إضافة زر «الدليل السريع للطلبة» أسفل الأقسام العلمية الرئيسية ونافذة تعريفية توضح التصفح، البحث، أدوات الدراسة، والحسابات والرتب الجامعية.
- إزالة ملف `firebase-config.js` غير المستخدم بعد اعتماد Supabase كمنصة للحسابات والمزامنة.
