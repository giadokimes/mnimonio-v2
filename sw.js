/* Μνημόνιο Τσέπης v2 — sw.js
   Cache namespace: mnim2- (πλήρως απομονωμένο από το v1 mnim- cache).
   Precache: μόνο ελαφρύ κέλυφος + ελαφρύ ευρετήριο (χωρίς τα 197 KB verbatim chunks).
   Τα verbatim chunks φορτώνονται on-demand και αποθηκεύονται δυναμικά στο RUNTIME cache. */

const CACHE_SHELL = "mnim2-shell-v2.1.0";
const CACHE_CHUNKS = "mnim2-chunks-v2.1.0";

const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/app.css",
  "./icons/favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./data/core.js",
  "./data/comparisons.js",
  "./data/topics.js",
  "./data/scenarios-core.js",
  "./data/scenarios-animals.js",
  "./data/penalties.js",
  "./data/quick-checks.js",
  "./data/legal-index.js",
  "./js/settings.js",
  "./js/search.js",
  "./js/app.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_SHELL).then((cache) => cache.addAll(SHELL_ASSETS))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith("mnim2-") && k !== CACHE_SHELL && k !== CACHE_CHUNKS)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Lazy-loaded verbatim ΦΕΚ JSON chunks: cache-first στο CACHE_CHUNKS
  if (url.pathname.includes("/data/legal-chunks/")) {
    event.respondWith(
      caches.open(CACHE_CHUNKS).then((cache) =>
        cache.match(req).then((hit) => {
          if (hit) return hit;
          return fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          });
        })
      )
    );
    return;
  }

  // Πλοήγηση HTML: network-first με άμεση offline πτώση στο cache
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_SHELL).then((c) => c.put("./index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Υπόλοιπα στατικά αρχεία κελύφους: cache-first + σιωπηλή ενημέρωση στο παρασκήνιο
  event.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_SHELL).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});
