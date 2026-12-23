/* Działanie bez internetu. Po każdej zmianie plików aplikacji podnieś numer. */
const PAMIEC = "trening-1";
const PLIKI = ["./", "index.html", "styl.css", "logika.js", "aplikacja.js", "manifest.webmanifest", "ikona-180.png", "ikona-192.png", "ikona-512.png"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAMIEC).then((c) => c.addAll(PLIKI.map((p) => new Request(p, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("trening-") && n !== PAMIEC).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(PAMIEC).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
