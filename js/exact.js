// "Exact words": every passage in which the words stand just as they were typed, in the order of the books. No meaning, no spelling, no other forms.
// The index (site/exact.mjs) has each written form with the places where it stands in every passage, split over many small files.
export const PARTS = 1024;
export const bare = (w) => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
export const tokens = (s) => s.normalize("NFC").toLowerCase().replace(/\[\d+\]/g, " ").match(/[\p{L}\p{M}\p{N}]+/gu) || [];
export const partOf = (w) => { let h = 2166136261; for (const c of bare(w)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0 & (PARTS - 1); };

export function parse(ab) {
  const buf = new Uint8Array(ab), dec = new TextDecoder(), words = []; let p = 0;
  const vi = () => { let v = 0, s = 0, c; do { c = buf[p++]; v |= (c & 127) << s; s += 7; } while (c > 127); return v; };
  for (let n = vi(); n; n--) { const l = vi(), w = dec.decode(buf.subarray(p, p + l)); p += l; words.push([w, vi(), vi()]); }
  for (const x of words) { const len = x[2]; x[2] = p; p += len; }
  return { buf, words };                                     // [form, number of passages, where its list begins]
}
// form → Map(passage → [places])
function places({ buf, words }, fits) {
  const out = new Map();
  for (const [w, n, at] of words) if (fits(w)) {
    let p = at, id = 0; const vi = () => { let v = 0, s = 0, c; do { c = buf[p++]; v |= (c & 127) << s; s += 7; } while (c > 127); return v; };
    for (let k = 0; k < n; k++) { id += vi(); let c = vi(), at = 0; const l = out.get(id) || []; for (; c; c--) l.push((at += vi())); out.set(id, l); }
  }
  return out;
}
// load(part) → Promise<ArrayBuffer>; may(passage): is it in the books chosen
// → { kind: "phrase" | "apart" | "none", ids, hits } hits: how many times the words stand there
export async function exact(q, load, may = () => true) {
  const list = tokens(q); if (!list.length) return { kind: "none", ids: [], hits: 0 };
  const marked = list.some((w) => w !== bare(w)), parts = new Map();
  for (const w of new Set(list)) { const k = partOf(w); if (!parts.has(k)) parts.set(k, load(k).then(parse)); }
  const found = new Map(); for (const w of new Set(list)) { const p = await parts.get(partOf(w)), own = marked || p.words.some((x) => x[0] === w); found.set(w, places(p, (x) => (own ? x === w : bare(x) === w))); }      // "cistoca" stands in no book: then it is čistoća typed without its marks
  const all = list.map((w) => found.get(w)), least = all.reduce((a, b) => (b.size < a.size ? b : a)), both = [...least.keys()].filter((id) => may(id) && all.every((m) => m.has(id))).sort((a, b) => a - b);
  const ids = []; let hits = 0;
  for (const id of both) { const sets = all.map((m) => new Set(m.get(id))); let n = 0; for (const s of sets[0]) if (sets.every((x, k) => x.has(s + k))) n++; if (n) { ids.push(id); hits += n; } }
  return ids.length ? { kind: "phrase", ids, hits } : both.length ? { kind: "apart", ids: both, hits: 0 } : { kind: "none", ids: [], hits: 0 };
}
