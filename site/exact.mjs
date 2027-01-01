// The index for "Exact words" (site/src/exact.js): every written form, the passages that have it, and its places in each.
import { PARTS, partOf, tokens } from "./src/exact.js";
const put = (a, v) => { while (v > 127) { a.push((v & 127) | 128); v >>>= 7; } a.push(v); };
export function buildExact(texts) {
  const map = new Map();                                     // form → { n, last, bytes }
  texts.forEach((t, id) => {
    const here = new Map(); tokens(t).forEach((w, i) => { const l = here.get(w); if (l) l.push(i); else here.set(w, [i]); });
    for (const [w, l] of here) { let e = map.get(w); if (!e) map.set(w, (e = { n: 0, last: 0, b: [] })); put(e.b, id - e.last); e.last = id; e.n++; put(e.b, l.length); let at = 0; for (const i of l) { put(e.b, i - at); at = i; } }
  });
  const parts = Array.from({ length: PARTS }, () => []); for (const [w, e] of map) parts[partOf(w)].push([w, e]);
  return parts.map((l) => {
    const head = []; put(head, l.length); l.sort((a, b) => (a[0] < b[0] ? -1 : 1));
    for (const [w, e] of l) { const b = Buffer.from(w); put(head, b.length); head.push(...b); put(head, e.n); put(head, e.b.length); }
    return Buffer.concat([Buffer.from(head), ...l.map(([, e]) => Buffer.from(e.b))]);
  });
}
