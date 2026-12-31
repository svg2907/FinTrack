// Offline-first service worker: the app opens instantly from cache, then refreshes quietly in the background.
const C = "expense-v2", ASSETS = ["index.html", "manifest.json", "icon.svg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== C).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || !r.url.startsWith(self.location.origin)) return; // Google Sheet calls go straight to the network
  e.respondWith((async () => {
    const c = await caches.open(C);
    const nav = r.mode === "navigate";
    const hit = nav ? await c.match("index.html") : await c.match(r, { ignoreSearch: true });
    const net = fetch(r).then(res => {
      if (res && res.ok) c.put(nav ? "index.html" : r, res.clone());
      return res;
    }).catch(() => undefined);
    if (hit) { e.waitUntil(net); return hit; } // instant from cache, update in background
    return (await net) || Response.error();
  })());
});