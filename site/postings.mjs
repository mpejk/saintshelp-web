import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
// Builds the word index: for every term, the list of passages that contain it, split over 256 small files.
import { terms as enTerms, shardOf, SHARDS } from "./src/text.js";
import { terms as hrTerms, words } from "./src/croatian.js";

const varint = (out, v) => { while (v > 127) { out.push((v & 127) | 128); v >>>= 7; } out.push(v); };

// Kept in the temporary folder, by a hash of the texts and of the code: tests and trials start in seconds.
export function buildPostings(texts, lang) {
  const h = crypto.createHash("sha256"); for (const f of ["postings.mjs", "src/text.js", "src/croatian.js"]) h.update(fs.readFileSync(new URL("./" + f, import.meta.url))); for (const t of texts) h.update(t).update("\0");
  const f = path.join(os.tmpdir(), `saintshelp-index-${lang}-${h.digest("hex").slice(0, 16)}.json`);
  try { return JSON.parse(fs.readFileSync(f, "utf8")).map((x) => Buffer.from(x, "base64")); } catch { /* not built yet */ }
  const shards = index(texts, lang);
  try { fs.writeFileSync(f + process.pid, JSON.stringify(shards.map((x) => x.toString("base64")))); fs.renameSync(f + process.pid, f); } catch { /* no room: only slower */ }
  return shards;
}
function index(texts, lang) {
  const map = new Map(), terms = lang === "hr" ? hrTerms : enTerms;
  texts.forEach((t, id) => {
    const tf = new Map();
    for (const w of terms(t)) tf.set(w, (tf.get(w) || 0) + 1);
    for (const [w, n] of tf) { let l = map.get(w); if (!l) map.set(w, (l = [])); l.push(id * 2 + (n > 1 ? 1 : 0)); }
  });
  const shards = Array.from({ length: SHARDS }, () => []);
  for (const [w, list] of map) shards[shardOf(w)].push([w, list]);
  return shards.map((entries) => {
    const head = [], body = [];
    varint(head, entries.length);
    for (const [w, list] of entries.sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const at = body.length; let prev = 0;
      for (const v of list) { varint(body, ((v >> 1) - prev) * 2 + (v & 1)); prev = v >> 1; }
      const b = Buffer.from(w); varint(head, b.length); head.push(...b); varint(head, list.length); varint(head, body.length - at);
    }
    const out = Buffer.alloc(head.length + body.length);
    out.set(head, 0); out.set(body, head.length);
    return out;
  });
}

// The Croatian words that are written with č, ć, š, ž or đ, most frequent first: they put the marks back when a question is typed without them.
export function letters(texts, most = 14000) {
  const n = new Map(), bare = (w) => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d"), best = new Map();
  for (const t of texts) for (const w of words(t)) n.set(w, (n.get(w) || 0) + 1);
  for (const [w, c] of n) { const k = bare(w), b = best.get(k); if (!b || c > b[1]) best.set(k, [w, c]); }
  return [...best].filter(([k, [w, c]]) => w !== k && c > 3 && c > 3 * (n.get(k) || 0)).sort((a, b) => b[1][1] - a[1][1]).slice(0, most).map((x) => x[1][0]).join("\n");
}
