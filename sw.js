/* ═══════════════════════════════════════════════
   SERVICE WORKER — Coach Minceur ✈
   Cache-first : l'app fonctionne 100% hors ligne
═══════════════════════════════════════════════ */
const CACHE_NAME = "coach-avion-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./app.js",
  "./react.min.js",
  "./react-dom.min.js",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
];

/* Installation : mise en cache de tous les assets */
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(ASSETS.filter(Boolean));
    }).then(() => self.skipWaiting())
  );
});

/* Activation : suppression des anciens caches */
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

/* Fetch : cache-first, réseau en fallback */
self.addEventListener("fetch", event => {
  /* Les appels API Claude passent toujours par le réseau */
  if (event.request.url.includes("api.anthropic.com")) return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        /* On met en cache les nouvelles ressources */
        if (response && response.status === 200 && response.type !== "opaque") {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => {
        /* Hors ligne et pas en cache → page principale */
        return caches.match("./index.html");
      });
    })
  );
});
