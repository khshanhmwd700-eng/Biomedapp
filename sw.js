/* ============================================================================
   موسوعة الطب الحياتي — Service Worker (تخزين مؤقت، مزامنة، وإشعارات Push)
   File: sw.js  (مُحدَّث — CACHE_NAME v65)
   ============================================================================ */

const CACHE_NAME = "biomed-encyclopedia-v65";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./assets/biomed-hero.svg",
  "./assets/biomed-drawer-banner.png",
  "./js/catalogue-photos.js",
  "./js/research-library.js?v=31",
  "./js/dictionary-terms-v31.js?v=31",
  "./js/branch-practice.js?v=31",
  "./js/atlas.js?v=31",
  "./photo-credits.html",
  "./assets/research/moving-average.pdf",
  "./assets/research/repeat-measurement.pdf",
  "./assets/photos/device-01.webp",
  "./assets/photos/device-02.webp",
  "./assets/photos/device-03.webp",
  "./assets/photos/device-04.webp",
  "./assets/photos/device-05.webp",
  "./assets/photos/device-06.webp",
  "./assets/photos/device-08.webp",
  "./assets/photos/device-27.webp",
  "./assets/photos/device-09.webp",
  "./assets/photos/device-10.webp",
  "./assets/photos/device-11.webp",
  "./assets/photos/device-12.webp",
  "./assets/photos/device-13.webp",
  "./assets/photos/device-14.webp",
  "./assets/photos/device-15.webp",
  "./assets/photos/device-16.webp",
  "./assets/photos/device-17.webp",
  "./assets/photos/device-18.webp",
  "./assets/photos/device-19.webp",
  "./assets/photos/device-20.webp",
  "./assets/photos/device-21.webp",
  "./assets/photos/device-22.webp",
  "./assets/photos/device-23.webp",
  "./assets/photos/device-24.webp",
  "./assets/photos/device-25.webp",
  "./assets/photos/device-26.webp",
  "./assets/photos/device-28.webp",
  "./assets/photos/device-29.webp",
  "./assets/photos/section-academic-community.webp",
  "./assets/photos/section-engineering-labs.webp",
  "./assets/photos/section-medical-devices.webp",
  "./assets/photos/section-scientific-library.webp",
  "./assets/photos/section-student-bag.webp",
  "./assets/photos/section-university-network.webp",
  ...Array.from({length:29},(_,i)=>"./assets/devices/device-"+String(i+1).padStart(2,"0")+".svg"),
  ...["engineering-labs","scientific-library","academy","student-bag","university-network","project-workshop","career-center","academic-community","administration","classroom","medical-devices","prosthetics-factory","biomedical-topics","archive-robotics","archive-orthotics","archive-rehab","archive-metals","archive-data","archive-imaging-analysis"].map(slug=>"./assets/sections/"+slug+".svg"),
  "./lab3d.html",
  "./hospital3d.html",
  "./signal-transients-lab.html",
  "./sampling-twins-lab.html",
  "./quantizer-range-lab.html",
  "./sensor-calibration-lab.html",
  "./common-mode-noise-lab.html",
  "./vendor/three/three.module.min.js",
  "./vendor/three/LICENSE.txt",
  "./science-preview.html",
  "./prosthetics-factory.html",
  "./prosthetics-joint-lab.html",
  "./prosthetics-load-balance-lab.html",
  "./prosthetics-fixture-check.html",
  "./project-evidence-lab.html",
  "./workshop-equipment-intake.html",
  "./manifest.json",
  "./data.json",
  "./seed.json",
  "./css/theme-colors.css",
  "./css/biomed-identity.css",
  "./css/hospital3d.css",
  "./style.css",
  "./responsive.css",
  "./icon-32.png",
  "./icon-64.png",
  "./icon-192.png",
  "./icon-512.png",
  "./js/atlas.js",
  "./js/hospital3d.js",
  "./js/hospital3d-controls.js",
  "./js/hospital-training-device.js",
  "./js/hospital-monitor-station.js",
  "./js/hospital3d-reception.js",
  "./js/hospital3d-workshop.js",
  "./js/hospital-workshop-signal.js",
  "./js/hospital-kit-stations.js",
  "./js/hospital-emergency-doctor.js",
  "./js/hospital-ward-bed.js",
  "./js/hospital-icu-room.js",
  "./js/prosthetics-workbench.js",
  "./js/hospital-radiology-bay.js",
  "./js/hospital-engineering-wing.js",
  "./js/hospital-layout-core.js",
  "./js/hospital-layout-scene.js",
  "./js/hospital3d-layout-ui.js",
  "./css/hospital3d-layout-ui.css",
  "./js/hospital-training-mannequin.js",
  "./js/science-preview.js",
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
        CORE_ASSETS.map(async asset=>{
          const url=new URL(asset,self.registration.scope).href;
          const response=await fetch(url,{cache:"reload",credentials:"omit"});
          if(response.ok && !response.redirected && !/private|no-store/i.test(response.headers.get("cache-control")||""))await cache.put(url,response);
        })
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
            .filter((k) => k.startsWith("biomed-encyclopedia-") && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Cache only the explicitly listed, public shell. Never cache API responses or signed URLs.
const publicFiles = new Set(CORE_ASSETS.map(path => new URL(path,self.registration.scope).href));
self.addEventListener("fetch", event => {
  const req=event.request;
  if(req.method!=="GET" || req.headers.has("authorization") || req.headers.has("range"))return;
  const url=new URL(req.url);
  if(url.search && !/^\?v=[\w.-]+$/.test(url.search))return;
  url.search="";
  if(!publicFiles.has(url.href))return;
  event.respondWith((async()=>{
    try {
      const res=await fetch(req);
      if(res.status===200 && res.type==="basic" && !res.redirected &&
        !/no-store|private/i.test(res.headers.get("cache-control")||"")){
        try {await (await caches.open(CACHE_NAME)).put(url.href,res.clone())} catch {}
      }
      return res;
    }catch{
      return (await (await caches.open(CACHE_NAME)).match(url.href))||Response.error();
    }
  })());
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
  let targetUrl=self.registration.scope;
  try {
    const target=new URL(rawUrl,self.registration.scope);
    if(publicFiles.has(target.href))targetUrl=target.href;
  }catch{}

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
