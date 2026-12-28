// node site/serve.mjs  → http://localhost:3000 : a plain file server for dist/, behaving like GitHub Pages.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { ROOT } from "./passages.mjs";
const BASE = (process.env.BASE || "/").replace(/\/*$/, "/"), DIR = path.join(ROOT, process.env.OUT || "dist"), PORT = +(process.env.PORT || 3000);
const TYPE = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", svg: "image/svg+xml", json: "application/json", webmanifest: "application/manifest+json", txt: "text/plain; charset=utf-8", png: "image/png", woff2: "font/woff2" };
http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, "http://x").pathname);
  const send = (code, f) => { const ext = f.split(".").pop(), h = { "content-type": TYPE[ext] || "application/octet-stream" }; let b = fs.readFileSync(f); if (/html|js|css|svg|json|txt/.test(ext) && /gzip/.test(q.headers["accept-encoding"] || "")) { b = zlib.gzipSync(b, { level: 4 }); h["content-encoding"] = "gzip"; } h["content-length"] = b.length; r.writeHead(code, h); r.end(b); };
  if (!p.startsWith(BASE)) return send(404, path.join(DIR, "404.html"));
  const f = path.join(DIR, p.slice(BASE.length)); if (!f.startsWith(DIR)) return send(404, path.join(DIR, "404.html"));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) { if (!p.endsWith("/")) { r.writeHead(301, { location: p + "/" }); return r.end(); } const i = path.join(f, "index.html"); return fs.existsSync(i) ? send(200, i) : send(404, path.join(DIR, "404.html")); }
  return fs.existsSync(f) ? send(200, f) : send(404, path.join(DIR, "404.html"));
}).listen(PORT, () => console.log(`http://localhost:${PORT}${BASE}`));
