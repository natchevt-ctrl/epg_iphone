const CACHE = "epg-pwa-v2";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.json"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);

  // Network-first for API calls
  if (url.href.includes("/functions/v1/")) {
    e.respondWith(
      fetch(req).then(res => res).catch(() => caches.match(req))
    );
    return;
  }

  // Cache-first for static
  e.respondWith(
    caches.match(req).then(cached => cached || fetch(req))
  );
});
