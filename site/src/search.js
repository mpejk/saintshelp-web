// The search itself. Runs in the visitor's browser (in a worker) and in the tests, with the same code.
//   words    – which passages contain the words of the question (BM25), ready at once
//   meaning  – which passages are about the same thing (vectors), once the model has been loaded
import { terms, shardOf } from "./text.js";
import { expand } from "./vocabulary.js";

const K = 1.2;
// answer: if nothing in the whole library comes this close, the question gets the honest empty result (real questions reach 0.44 and more, nonsense stays below)
// spread: weaker than the best by more than this is not shown
export const WEIGHT = { lex: 0.14, prior: 0.05, answer: 0.4375, spread: 0.12 };

// Not five passages by the same author, and neighbours in a book count as one.
function pick(list, perAuthor, max) {
  const out = [], seen = new Map();
  for (const x of list) {
    if (out.length >= max) break;
    if (out.some((y) => y[2] === x[2] && Math.abs(y[1] - x[1]) < 2)) continue;
    const n = seen.get(x[2].author) || 0; if (n >= perAuthor * Math.ceil((out.length + 1) / 5)) continue;
    seen.set(x[2].author, n + 1); out.push(x);
  }
  return out;
}

export class Search {
  // load(path) → Promise<ArrayBuffer>; meta = { books:[{slug,author,shelf,o,count}], total, bits, dim }
  constructor(meta, load) { this.meta = meta; this.load = load; this.shards = new Map(); this.total = meta.total; }

  async shard(k) {
    if (!this.shards.has(k)) this.shards.set(k, this.load(`w/${k}.bin`).then(parseShard));
    try { return await this.shards.get(k); } catch (e) { this.shards.delete(k); throw e; }
  }

  async words(weights) {
    const score = new Float32Array(this.total);
    const list = [...weights];
    const shards = await Promise.all(list.map(([t]) => this.shard(shardOf(t))));
    list.forEach(([t, w], i) => {
      const e = shards[i].terms.get(t);
      if (!e) return;
      const idf = Math.log(1 + (this.total - e.df + 0.5) / (e.df + 0.5)), b = shards[i].buf;
      let p = e.at, id = 0;
      for (let k = 0; k < e.df; k++) {
        let v = 0, s = 0, c; do { c = b[p++]; v |= (c & 127) << s; s += 7; } while (c > 127);
        id += v >> 1; const tf = v & 1 ? 2.4 : 1;
        score[id] += w * idf * (tf * (K + 1)) / (tf + K);
      }
    });
    return score;
  }

  // first: hand-chosen passages of the theme the question is about (see topics.js); the three closest lead the list
  // q: the question; scope: "" | shelf | book slug; embed: text → vector (left out while the model is loading)
  async search(q, { scope = "", hint = false, embed = null, max = 25, first = [], W = WEIGHT } = {}) {
    let only = null, ask = q;
    if (!scope) for (const [re, who] of NAMES) if (re.test(q)) {
      const hit = this.meta.books.filter((b) => who.test(b.author) || who.test(b.title)), rest = q.replace(re, " ").replace(/\b(what (did|does|do)|says?|said|on|about|by|according to|in the|teach(es)?)\b/gi, " ").trim();
      if (hit.length && terms(rest).length) { only = new Set(hit); ask = q.replace(re, " "); }
      break;
    }
    const inScope = (b) => (only ? only.has(b) : !scope || b.shelf === scope || b.slug === scope);
    const e = expand(ask, hint), lex = await this.words(e.weights);
    let top = 1; for (const b of this.meta.books) if (inScope(b)) for (let i = b.o, z = b.o + b.c; i < z; i++) if (lex[i] > top) top = lex[i];
    let sem = null; if (embed) sem = this.meaning(embed(e.text));
    const best = [];                                         // the strongest few hundred, kept sorted lazily
    let floor = -Infinity;
    for (const b of this.meta.books) if (inScope(b)) for (let i = b.o, z = b.o + b.c; i < z; i++) {
      if (!sem && !lex[i] || this.prior && !this.prior[i]) continue;      // 0: never shown (see pipeline/pack_vectors.py)
      const s = (sem ? sem[i] : 0) + (W.lex * lex[i]) / top + (this.prior ? W.prior * (this.prior[i] / 255) : 0);
      if (s > floor) { best.push([s, i, b]); if (best.length > 1200) { best.sort((x, y) => y[0] - x[0]); best.length = 400; floor = best[399][0]; } }
    }
    best.sort((x, y) => y[0] - x[0]);
    let cut = best;
    if (sem) {                                                // Croatian questions arrive as a row of English words, which compares a little lower
      let near = 0; for (let i = 0; i < sem.length; i++) if (sem[i] > near && (!this.prior || this.prior[i])) near = sem[i];
      const own = best.reduce((m, x) => Math.max(m, sem[x[1]]), 0);
      cut = near < (e.sure ? W.answer - 0.07 : W.answer) && !first.length ? [] : best.filter((x) => sem[x[1]] >= Math.max(own - W.spread, 0.3));
    }
    const lead = scope || only ? [] : first.map((i, k) => [(sem ? sem[i] : 0) - k * 0.01, i]).sort((x, y) => y[0] - x[0]).slice(0, 3).map((x) => x[1]);
    const rest = pick(cut, scope || only ? 99 : 2, max).map((x) => x[1]).filter((i) => !lead.some((j) => Math.abs(i - j) < 2));
    return { ids: [...lead, ...rest].slice(0, max), scores: null, text: e.text, hr: e.hr, sem, best };
  }

  setVectors(buf) { this.vec = new Uint8Array(buf); }
  setPrior(buf) { this.prior = new Uint8Array(buf); }

  // Vectors are stored with a few bits per number; the question keeps full precision.
  meaning(q) {
    const { dim, bits, total, scale } = this.meta, per = 8 / bits, bytes = dim / per, levels = 1 << bits, mask = levels - 1;
    const tab = new Float32Array(bytes * 256), mid = (levels - 1) / 2;
    for (let j = 0; j < bytes; j++) for (let v = 0; v < 256; v++) {
      let s = 0; for (let k = 0; k < per; k++) s += (((v >> (k * bits)) & mask) - mid) * q[j * per + k] * scale;
      tab[j * 256 + v] = s;
    }
    const out = new Float32Array(total), V = this.vec;
    for (let i = 0, p = 0; i < total; i++) { let s = 0; for (let j = 0, t = 0; j < bytes; j++, t += 256) s += tab[t + V[p++]]; out[i] = s; }
    return out;
  }
}

// Naming an author or a famous book in the question narrows the search to it: "Augustine on friendship".
const NAMES = [[/\b(st\.? )?augustine('s)?\b/i, /Augustine/], [/\bchrysostom('s)?\b/i, /Chrysostom/], [/\bdesert (fathers|mothers|monks)\b/i, /Desert|Cassian|Palladius/], [/\b(st\.? )?jerome('s)?\b/i, /Jerome/], [/\b(st\.? )?ambrose('s)?\b/i, /Ambrose/],
  [/\baquinas\b/i, /Aquinas/], [/\bteresa of (avila|ávila|jesus)\b/i, /Teresa/], [/\b(th[eé]r[eè]se|little flower)\b/i, /Thérèse/], [/\b(francis )?de sales\b/i, /de Sales/], [/\bliguori\b|\balphonsus\b/i, /Liguori/], [/\bcatherine of siena\b/i, /Catherine of Siena/],
  [/\bjohn of the cross\b/i, /John of the Cross/], [/\bignatius of loyola\b|\bloyola\b/i, /Loyola/], [/\bjulian of norwich\b/i, /Julian/], [/\bnewman\b/i, /Newman/], [/\bimitation of christ\b|\b(thomas )?[aà] kempis\b/i, /Kempis/], [/\bbrother lawrence\b/i, /Lawrence/], [/\bcassian\b/i, /Cassian/],
  [/\bcaussade\b/i, /Caussade/], [/\bcyprian\b/i, /Cyprian/], [/\bathanasius\b/i, /Athanasius/], [/\b(st\.? )?basil\b/i, /Basil/], [/\bbernard of clairvaux\b|\bst\.? bernard\b/i, /Bernard/], [/\bmontfort\b/i, /Montfort/], [/\bscupoli\b/i, /Scupoli/], [/\bst\.? benedict\b/i, /Benedict/], [/\b(the )?bible\b|\bscripture\b|\bgospels?\b/i, /Sacred Scripture/]];

export function parseShard(ab) {
  const buf = new Uint8Array(ab), terms = new Map(), dec = new TextDecoder(); let p = 0;
  const vi = () => { let v = 0, s = 0, c; do { c = buf[p++]; v |= (c & 127) << s; s += 7; } while (c > 127); return v; };
  const n = vi(), rows = [];
  for (let i = 0; i < n; i++) { const l = vi(), w = dec.decode(buf.subarray(p, p + l)); p += l; rows.push([w, vi(), vi()]); }
  for (const [w, df, len] of rows) { terms.set(w, { df, at: p }); p += len; }
  return { buf, terms };
}
export { terms, expand };
