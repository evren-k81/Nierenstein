// Offline support. Caches only the app's own files and the font it uses; the diary itself lives
// encrypted in the browser's storage and never passes through here.
// Own files: network first (updates arrive as soon as there is a connection), cache when offline.
const VERSION = "v3";
const APP = "lindra-app-" + VERSION;
const FONTS = "lindra-fonts";
const FILES = [
  "./", "./index.html", "./manifest.webmanifest", "./css/app.css",
  "./js/app.js", "./js/state.js", "./js/store.js", "./js/crypto.js", "./js/conditions.js", "./js/domain.js",
  "./js/util.js", "./js/icons.js", "./js/ui.js", "./js/charts.js", "./js/pdf.js", "./js/demo.js",
  "./js/screens/onboarding.js", "./js/screens/login.js", "./js/screens/home.js", "./js/screens/live.js",
  "./js/screens/history.js", "./js/screens/insights.js", "./js/screens/settings.js", "./js/screens/emergency.js",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png", "./icons/favicon-32.png",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== APP && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(FONTS).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) c.put(req, res.clone());
      return res;
    }))));
    return;
  }

  if (url.origin !== self.location.origin) return;
  const key = req.mode === "navigate" ? "./index.html" : req;
  e.respondWith(fetch(req)
    .then(res => { if (res.ok) { const copy = res.clone(); caches.open(APP).then(c => c.put(key, copy)); } return res; })
    .catch(() => caches.match(key).then(hit => hit || caches.match("./index.html"))));
});
