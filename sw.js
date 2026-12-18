/* ============================================================================
   موسوعة الطب الحياتي — Service Worker (تخزين مؤقت، مزامنة، وإشعارات Push)
   File: sw.js  (مُحدَّث — CACHE_NAME v32)
   ============================================================================ */

const CACHE_NAME = "biomed-encyclopedia-v32";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./lab3d.html",
  "./prosthetics-factory.html",
  "./manifest.json",
  "./data.json",
  "./seed.json",
  "./css/theme-colors.css",
  "./style.css",
  "./responsive.css",
  "./icon-192.png",
  "./icon-512.png",
  "./js/config.js",
  "./js/database.js",
  "./js/auth.js",
  "./js/arab-universities.js",
  "./js/sections.js",
  "./js/app.js",
  "./js/ultrasound-lab.js",
  "./js/smart-helper.js",
  "./js/ux-enhancements.js",
  "./js/quiz-bank.js",
  "./js/lab-extensions.js",
  "./js/learning-hub.js",
  "./js/analytics-univ.js",
  "./js/biomed-platform-upgrade.js"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        CORE_ASSETS.map((asset) => cache.add(asset).catch(() => null))
      );
    })
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.protocol.startsWith("http")) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const clone = res.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(event.request, clone))
            .catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached =
          (await caches.match(event.request)) ||
          (await caches.match(event.request, { ignoreSearch: true }));
        if (cached) return cached;
        if (event.request.mode === "navigate") {
          return (
            (await caches.match("./index.html", { ignoreSearch: true })) ||
            Response.error()
          );
        }
        return Response.error();
      })
  );
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "موسوعة الطب الحياتي",
    body: "يوجد تحديث جديد في الموسوعة.",
    url: "./",
    tag: "biomedapp-notification"
  };
  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch (_) {
      const text = String(event.data.text() || "").trim();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      dir: "rtl",
      lang: "ar",
      tag: payload.tag || "biomedapp-notification",
      renotify: true,
      icon: "./icon-192.png",
      badge: "./icon-192.png",
      data: { url: payload.url || "./" }
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = event.notification?.data?.url || "./";
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          if ("navigate" in client && client.url !== targetUrl) {
            try { client.navigate(targetUrl); } catch (_) {}
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return null;
    })
  );
});
