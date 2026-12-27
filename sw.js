// Netz zuerst, ohne Empfang die zuletzt geladene App. Wetterdaten selbst merkt sich index.html.
const LAGER = "freeride-20";
self.addEventListener("install", e => e.waitUntil(caches.open(LAGER).then(c => c.addAll(["./", "stil.css", "rechnen.js", "szene.js", "app-extra.js", "karte.js", "berg-licht.js", "berg.js", "leben.js", "zeigen.js", "hang.js", "tagesfilm.js", "gruende.js", "schnee.js", "verlauf.js", "gepasst.js", "abend.js", "fahren.js", "figur.js", "wald.js", "berg/ast.webp", "berg/stein.webp", "berg/figur.bin", "berg/figur-klein.bin", "spiel.js", "spiel.css", "gebiet.js", "ski.webp", "berg/fichte.webp", "berg/serles-bild.webp", "berg/schlick-bild.webp", "berg/elfer-bild.webp", "berg/gletscher-bild.webp", "relief.webp", "app.js", "fraunces.woff2", "wolke-1.webp", "wolke-2.webp", "wolke-3.webp", "wolke-dunkel.webp", "symbol-hell.webp", "symbol-dunkel.webp", "lernwerte.json", "manifest.webmanifest", "icon-180.png", "icon-192.png"])).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("freeride-") && x !== LAGER).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(a => { if (a.ok) { const k = a.clone(); caches.open(LAGER).then(c => c.put(e.request, k)); } return a; })
    .catch(() => caches.match(e.request, {ignoreSearch: true}).then(a => a || caches.match("./"))));
});
