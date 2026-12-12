// غيّر رقم الإصدار عند كل تحديث حتى يتجدد الكاش عند المستخدمين
const CACHE_NAME = "biomed-encyclopedia-v14";
const CORE_ASSETS = ["./", "./index.html", "./manifest.json", "./firebase-config.js", "./seed.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((c) => Promise.all(CORE_ASSETS.map((a) => c.add(a).catch(() => {})))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // مكتبات Firebase: كاش أولاً حتى يشتغل التطبيق بدون نت
  if (url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/")) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {}); }
        return res;
      }))
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // ملفات الموقع: الشبكة أولاً ثم الكاش
  event.respondWith(
    fetch(req).then((res) => {
      if (res && res.status === 200) { const copy = res.clone(); caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {}); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
