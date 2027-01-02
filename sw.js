// Keeps what you have used available: search data and model for good, pages and scripts refreshed when online.
const V = "b99b4096da", BASE = "/", KEEP = "saintshelp-data", PAGES = "saintshelp-" + V, NOW = "d/a1c0ac16ed/ m/81b9cb1f35/ d/2c1176d36e/ m/00b96cd96e/ m/w0efab2dab5/".split(" ");
const SHELL = [...["", "hr/"].flatMap((h) => ["", "themes/", "library/", "saved/", "about/"].map((p) => h + p)), "emblem.svg", "style.css?" + V, ..."app.js bible.js croatian.js embedder.js exact.js home.js library.js people.js question-hr.js reader.js saved.js search.js spelling.js text.js topics.js vocabulary.js worker.js parts.js".split(" ").map((f) => `js/${f}?${V}`)];
// All or nothing, and past the browser's own cache: half a shell, or one of two releases, would not work offline.
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(PAGES).then((c) => c.addAll(SHELL.map((p) => new Request(BASE + p, { cache: "reload" }))))); });
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  let renewed = false;
  for (const k of await caches.keys()) if (k.startsWith("saintshelp-") && k !== KEEP && k !== PAGES) renewed = (await caches.delete(k)) || renewed;
  const c = await caches.open(KEEP);                                          // and the search data of older releases
  for (const r of await c.keys()) { const p = new URL(r.url).pathname.slice(BASE.length); if (/^[dm]\//.test(p) && !NOW.some((x) => p.startsWith(x))) await c.delete(r); }
  await self.clients.claim();
  if (renewed) for (const w of await self.clients.matchAll({ type: "window" })) w.postMessage("renewed");      // an empty front page loads itself again (home.js)
})()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin || !u.pathname.startsWith(BASE)) return;
  const p = u.pathname.slice(BASE.length);
  if (/^(d|m|fonts)\//.test(p)) return e.respondWith((async () => {            // these addresses change whenever their content does
    const c = await caches.open(KEEP), hit = await c.match(u.pathname); if (hit) return hit;
    const r = await fetch(e.request); if (r.ok) e.waitUntil(c.put(u.pathname, r.clone()).catch(() => {}));
    return r;
  })());
  e.respondWith((async () => {
    const c = await caches.open(PAGES), page = e.request.mode === "navigate" || u.pathname.endsWith("/"), key = page ? u.pathname : u.pathname + u.search;      // never the question itself
    try { const r = await fetch(e.request, page ? { cache: "no-cache" } : undefined);      // a new release shows at the next visit, not ten minutes later
      if (r.ok) e.waitUntil(c.put(key, r.clone()).catch(() => {})); return r; }
    catch (err) { const hit = await c.match(key); if (hit) return hit; if (e.request.mode === "navigate") { const h = await c.match(BASE + (p.startsWith("hr/") ? "hr/" : "")); if (h) return h; } throw err; }
  })());
});
