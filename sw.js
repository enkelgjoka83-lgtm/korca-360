/*
 * KORÇA 360 service worker: makes the game installable (Android, PC) and quick to open again.
 * It keeps the game's own files (page, code, data, pictures, sounds) in this device's cache.
 * Google's views are never cached: they always come from Google's own player, live.
 */
const VERSION = "korca360-v1";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // only this game's own files (never Google, OSM or any other site), and only plain GETs
  if (req.method !== "GET" || url.origin !== self.location.origin || req.headers.has("range")) return;
  // the page and the data: the newest when online, the kept copy when offline
  if (req.mode === "navigate" || url.pathname.includes("/data/")) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("./index.html"))),
    );
    return;
  }
  // code, pictures, sounds (their names change with each build): kept once loaded
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && res.status === 200) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
