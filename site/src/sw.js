// Keeps what you have used available: search data and model for good, pages and scripts refreshed when online.
const V = "__SITE__", BASE = "__BASE__", KEEP = "saintshelp-data", PAGES = "saintshelp-" + V;
const SHELL = ["", "themes/", "library/", "saved/", "about/", "style.css?" + V, "js/app.js?" + V, "js/home.js?" + V, "logo.svg"].map((p) => BASE + p);
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(PAGES).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))); });
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("saintshelp-") && k !== KEEP && k !== PAGES) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin || !u.pathname.startsWith(BASE)) return;
  const p = u.pathname.slice(BASE.length);
  if (/^(d|m|fonts)\//.test(p)) return e.respondWith((async () => {            // these addresses change whenever their content does
    const c = await caches.open(KEEP), hit = await c.match(u.pathname); if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok) { const copy = r.clone(); e.waitUntil((async () => { const [kind, v] = p.split("/"); if (kind !== "fonts") for (const k of await c.keys()) { const q = new URL(k.url).pathname.slice(BASE.length).split("/"); if (q[0] === kind && q[1] !== v) await c.delete(k); } await c.put(u.pathname, copy); })().catch(() => {})); }
    return r;
  })());
  e.respondWith((async () => {
    const c = await caches.open(PAGES), key = e.request.mode === "navigate" ? u.pathname : u.pathname + u.search;
    try { const r = await fetch(e.request); if (r.ok) e.waitUntil(c.put(key, r.clone()).catch(() => {})); return r; }
    catch (err) { const hit = await c.match(key); if (hit) return hit; if (e.request.mode === "navigate") { const h = await c.match(BASE); if (h) return h; } throw err; }
  })());
});
