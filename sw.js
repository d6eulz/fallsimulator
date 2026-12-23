/* Service Worker: App-Gerüst offline verfügbar, Fälle und Kataloge immer zuerst frisch aus dem Netz. */
const VERSION = "fs-1.0.0";
const SHELL = [
  "./",
  "index.html",
  "css/style.css?v=1",
  "js/pruefung.js?v=1",
  "js/logik.js?v=1",
  "js/app.js?v=1",
  "manifest.webmanifest",
  "icons/icon-192.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // JSON-Daten: Netz zuerst, bei Offline der letzte Stand (ohne Zeitstempel-Parameter gespeichert)
  if (url.pathname.endsWith(".json")) {
    const key = url.origin + url.pathname;
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(key, copy));
          }
          return res;
        })
        .catch(() => caches.match(key))
    );
    return;
  }

  // Seite selbst: Netz zuerst, damit neue Versionen sofort ankommen
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match("index.html")));
    return;
  }

  // Gerüst: Cache zuerst
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
