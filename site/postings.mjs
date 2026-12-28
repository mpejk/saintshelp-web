// Builds the word index: for every term, the list of passages that contain it, split over 256 small files.
import { terms, shardOf, SHARDS } from "./src/text.js";

const varint = (out, v) => { while (v > 127) { out.push((v & 127) | 128); v >>>= 7; } out.push(v); };

export function buildPostings(texts) {
  const map = new Map();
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
