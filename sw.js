/* Shortlist service worker.

   Network-first for same-origin GETs, own cache as the fallback.

   The subtlety that matters: GitHub Pages serves everything with
   Cache-Control: max-age=600, and a plain fetch() inside a service worker
   still goes through the browser HTTP cache. So "network-first" silently
   means "ten-minute-old-copy-first" unless the shell is fetched with
   cache: "no-store". Without this, a deploy can take 10 minutes to reach an
   already-open home-screen app - the classic iOS PWA staleness trap.
   Images are left on the normal cache path; they are versioned by CACHE. */
var VERSION = "m0-3";
var CACHE = "shortlist-" + VERSION;
var SHELL = [
  "./",
  "index.html",
  "app.js",
  "manifest.json",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png"
];

// Shell files must never be served from a stale HTTP cache.
function isShell(url) {
  var p = url.pathname;
  return p === "/" || /\.(html|js|json)$/.test(p);
}

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      // Fetch each one bypassing the HTTP cache, so a fresh install can't
      // bake in the copy the browser happens to be holding.
      return Promise.all(SHELL.map(function (path) {
        return fetch(path, { cache: "no-store", credentials: "same-origin" })
          .then(function (res) { if (res && res.ok) return c.put(path, res); })
          .catch(function () { /* one bad asset must not fail the install */ });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;               // POSTs to the backend: not ours
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // cross-origin: not ours

  var live = (req.mode === "navigate" || isShell(url))
    ? fetch(req.url, { cache: "no-store", credentials: "same-origin" })
    : fetch(req);

  e.respondWith(
    live.then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        return hit || caches.match("index.html");
      });
    })
  );
});
