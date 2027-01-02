// The search itself. Runs in the visitor's browser (in a worker) and in the tests, with the same code.
//   words    – which passages contain the words of the question (BM25), ready at once
//   meaning  – which passages are about the same thing (vectors), once the model has been loaded
import * as en from "./text.js?b99b4096da";
import { expand as enExpand } from "./vocabulary.js?b99b4096da";
import { person } from "./people.js?b99b4096da";
import { terms as hrTerms, expand as hrExpand, setLetters } from "./question-hr.js?b99b4096da";

const { shardOf } = en, LANG = { en: { terms: en.terms, expand: enExpand }, hr: { terms: hrTerms, expand: hrExpand } };

const K = 1.2;
// These belong to the English model; the Croatian ones are in data/hr/search.json.
// floor: below this no passage is shown, whatever the others are; spread: how far behind the best one it may lie
// answer: if nothing in the whole library comes this close, the question gets the honest empty result (real questions reach 0.44 and more, nonsense stays below)
// spread: weaker than the best by more than this is not shown
// near, sure: how alike a question and a known situation must be to count a little, and to count fully; steer: how much the situation then weighs against the question's own words
export const WEIGHT = { near: 0.5, sure: 0.75, steer: 0.6, known: 0.9, lex: 0.14, prior: 0.05, answer: 0.4375, far: 0.03, spread: 0.12, floor: 0.3, cover: 0.06, whole: 0.42, clear: 0.11 };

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
  constructor(meta, load) { this.meta = meta; this.lang = LANG[meta.lang || "en"]; this.load = load; this.shards = new Map(); this.total = meta.total; }

  async shard(k) {
    if (!this.shards.has(k)) this.shards.set(k, this.load(`w/${k}.bin`).then(parseShard));
    try { return await this.shards.get(k); } catch (e) { this.shards.delete(k); throw e; }
  }

  // calls f(passage, 2.4 if the word stands in its heading, else 1) for every passage that has the word t; → how many there are
  each(shard, t, f) {
    const e = shard.terms.get(t), b = shard.buf; if (!e) return 0;
    let p = e.at, id = 0;
    for (let k = 0; k < e.df; k++) { let v = 0, s = 0, c; do { c = b[p++]; v |= (c & 127) << s; s += 7; } while (c > 127); id += v >> 1; f(id, v & 1 ? 2.4 : 1); }
    return e.df;
  }
  async words(weights) {
    const score = new Float32Array(this.total), list = [...weights], shards = await Promise.all(list.map(([t]) => this.shard(shardOf(t))));
    list.forEach(([t, w], i) => {
      const e = shards[i].terms.get(t); if (!e) return;
      const idf = Math.log(1 + (this.total - e.df + 0.5) / (e.df + 0.5));
      this.each(shards[i], t, (id, tf) => { score[id] += w * idf * (tf * (K + 1)) / (tf + K); });
    });
    return score;
  }

  // How much of the question a passage speaks of: 1 when every word asked, or a word that may stand for it, is in it. Rare words count for more, and most of all those that no book has.
  async cover(groups) {
    const out = new Float32Array(this.total), had = new Float32Array(this.total); let all = 0;      // had: what this word has given a passage already
    for (const words of groups) {
      const shards = await Promise.all(words.map((t) => this.shard(shardOf(t)))), w = Math.log(1 + this.total / ((shards[0].terms.get(words[0])?.df || 0) + 1)); had.fill(0); all += w;
      words.forEach((t, k) => this.each(shards[k], t, (id) => { const x = k ? 0.7 : 1; if (x > had[id]) { out[id] += w * (x - had[id]); had[id] = x; } }));
    }
    if (all) for (let i = 0; i < out.length; i++) out[i] /= all;
    return out;
  }

  // The question names someone (people.js). What may answer it: that person's own words, else the books about the person, else, said openly, passages that only mention the name.
  //   only: [[from, to], …] or a list of single passages; kind: own | life | some (a few pages of their own) | about | named | none; other: the books of the other language hold this person's own words
  async whose(q) {
    const p = person(q); if (!p) return null; const { who, bare, says, life, to } = p, { books, by = [], elsewhere = [] } = this.meta, lang = this.lang === LANG.hr ? 1 : 0;
    const cut = by.map(([a, z]) => [a, z]), own = by.filter((x) => who.by.includes(x[2])).map((x) => [x[0], x[1]]), about = books.filter((b) => who.about.includes(b.slug)).map((b) => [b.o, b.o + b.c]);
    for (const b of books) if (who.by.includes(b.author)) { let o = b.o; for (const [a, z] of cut) if (a >= b.o && a < b.o + b.c) { if (a > o) own.push([o, a]); o = z; } if (o < b.o + b.c) own.push([o, b.o + b.c]); }      // letters by others in the same book are not this person's
    if (to) {                                                // one person's letters to another
      const its = own.flatMap(([a, z]) => (this.meta.to || []).filter((x) => x[2] === to.id && x[0] < z && x[1] > a).map((x) => [Math.max(a, x[0]), Math.min(z, x[1])])), r = { id: who.id, name: who.name[lang], to: to.name[lang], other: elsewhere.includes(who.id) };
      const about = this.lang.terms(bare).length > 0; if (its.length) return { ...r, kind: "letters", all: !about, only: its, ask: about ? bare : q }; return own.length ? { ...r, kind: "noletters", only: own, ask: bare || q } : { ...r, kind: "none" };
    }
    const r = { id: who.id, name: who.name[lang], other: elsewhere.includes(who.id) }, topic = this.lang.terms(bare).length || this.lang.expand(bare).foreign;
    if (!topic) {
      if (!own.length && !about.length) return says ? { ...r, kind: "none" } : null;
      if (says && own.length) return { ...r, kind: "own", only: own, ask: q };
      return about.length ? { ...r, kind: "life", only: about, ask: life ? `${r.name} ${BORN[lang ? "hr" : "en"]}` : q } : { ...r, kind: "own", only: own, ask: q };      // "Who was St. Monica?": her Life, from where she came
    }
    if (!says && about.length) return { ...r, kind: "life", only: [...own, ...about], ask: p.rest };      // "St. Francis and poverty"
    const few = own.length && !books.some((b) => who.by.includes(b.author)) && own.reduce((n, [a, z]) => n + z - a, 0) < 60;      // a prayer or a letter in the books of others
    if (own.length && !few) return { ...r, kind: "own", only: own, ask: says ? bare : p.rest };
    if (about.length) return { ...r, kind: says ? (few ? "some" : "about") : "life", only: [...own, ...about], ask: says ? bare : p.rest };
    if (!says) return null;                                    // "a rosary to St. Joseph" is not a question about what someone said
    const hit = new Set(); for (const w of who.word[lang]?.split(" ").filter(Boolean) || []) { const s = await this.words(new Map(this.lang.terms(w).map((t) => [t, 1]))); s.forEach((x, i) => { if (x) hit.add(i); }); }
    const its = [...hit].filter((i) => !this.bookOf(i).author.includes(who.word[lang])).map((i) => [i, i + 1]); return its.length || few ? { ...r, kind: few ? "some" : "named", only: [...own, ...its], ask: says ? bare : p.rest } : { ...r, kind: "none" };
  }
  bookOf(id) { return this.meta.books.findLast((b) => b.o <= id); }
  mask(list) { const m = new Uint8Array(this.total); for (const [a, z] of list) m.fill(1, a, z); return m; }

  // q: the question; scope: "" | shelf | book slug; embed: text → vector (left out while the model is loading)
  async search(q, { scope = "", hint = false, embed = null, max = 25, always = false, W = { ...WEIGHT, ...this.meta.weight } } = {}) {
    q = q.replace(/^[\s„“”"»«]+|[\s„“”"»«.…]+$/g, "") || q;        // copied with its quotation marks or a full stop, it is the same question
    const named = scope ? null : await this.whose(q), { only, ...who } = named || {}, ask = named ? named.ask : q;
    if (named?.kind === "none") return { ids: [], who, text: q, foreign: false, sem: null, best: [], like: [] };
    const inScope = (b) => !scope || b.shelf === scope || b.slug === scope, mask = only && this.mask(only), may = (i) => !mask || mask[i];
    const e = this.lang.expand(ask, hint);
    let sem = null, like = []; const asks = new Map(e.weights);
    if (embed) {
      const v = embed(e.text); sem = this.meaning(v);
      like = e.foreign ? this.sameWords(q, W) : this.situations(v, W);                           // "should I exercise" → care of health, recreation with measure
      if (like[0]?.theme === "off" && like[0].sim > W.near + (W.off ?? 0.06)) return { ids: [], text: e.text, foreign: e.foreign, sem, best: [], like };      // the weather, recipes, machines
      like = like.filter((x) => x.theme !== "off");
      if (like.length) {
        const other = new Float32Array(this.total);
        for (const { g, k } of like) for (const t of this.known.say[k]) { const s = this.meaning(t); for (let i = 0; i < s.length; i++) { const x = s[i] * g + sem[i] * (1 - g); if (x > other[i]) other[i] = x; } }
        const steer = W.known && !e.foreign ? W.steer + (W.known - W.steer) * like[0].g ** 2 : W.steer;      // the better we know the question, the more its book words lead
        const sure = like[0].g;                              // the words of the books count as well as the words of the question
        for (const [t, w] of e.weights) e.weights.set(t, w * (1 - 0.6 * sure));
        for (const { g, say } of like) for (const t of this.lang.terms(say.join(" "))) if (!(e.weights.get(t) >= 0.5 * g)) e.weights.set(t, 0.5 * g);
        for (let i = 0; i < sem.length; i++) sem[i] = Math.max(sem[i] * (1 - steer) + other[i] * steer, other[i] - 0.12);
      }
    }
    const lex = await this.words(e.weights), cov = e.groups?.length ? await this.cover(e.groups) : null, asked = only && (await this.words(asks));
    let top = 1; for (const b of this.meta.books) if (inScope(b)) for (let i = b.o, z = b.o + b.c; i < z; i++) if (lex[i] > top && may(i)) top = lex[i];
    const best = [];                                         // the strongest few hundred, kept sorted lazily
    let floor = -Infinity;
    for (const b of this.meta.books) if (inScope(b)) for (let i = b.o, z = b.o + b.c; i < z; i++) {
      if ((!sem && !lex[i]) || !may(i)) continue;
      const s = (sem ? sem[i] : 0) + (W.lex * lex[i]) / top + (cov ? (W.cover || 0) * cov[i] ** 2 : 0) + (this.prior ? W.prior * (this.prior[i] / 255) : 0);
      if (s > floor) { best.push([s, i, b]); if (best.length > 1200) { best.sort((x, y) => y[0] - x[0]); best.length = 400; floor = best[399][0]; } }
    }
    best.sort((x, y) => y[0] - x[0]);
    let cut = best, far = false, near = 0;
    if (sem) {                                                // Croatian questions arrive as a row of English words, which compares a little lower
      // where the words of the question count much (Croatian), a passage that holds them all answers it although the small model sees little likeness
      const worth = (i) => sem[i] + (cov ? (W.held || 0) * cov[i] : 0); for (let i = 0; i < sem.length; i++) { const x = worth(i); if (x > near) near = x; }
      const nearest = best.reduce((m, x) => Math.max(m, worth(x[1])), 0);
      const enough = (e.sure ? W.answer - 0.07 : W.answer) + (like.length ? 0 : 0.02) - (like[0]?.sim > 0.8 ? 0.06 : 0);      // a question we know almost word for word
      far = near < enough;                  // nothing answers it well: the closest are shown as such when the question is about life at all, otherwise nothing
      cut = far && !only && !always && !(like.length && near >= enough - W.far) ? [] : best.filter((x) => worth(x[1]) >= Math.max(nearest - W.spread, only ? 0.05 : W.floor));
      // a word or two alone ("Islam", "Freemasons") give the model too little to compare: then the passages that hold the word, or its old name, are what was asked for
      if (far && !only && cov && !e.foreign && ask.trim().split(/\s+/).length < (cut.length ? 2 : 3)) { const hold = best.filter((x) => cov[x[1]] >= 0.69); if (hold.length) { cut = hold; far = false; } }
      if (only) far = nearest < W.answer + 0.08 && !who.all && !best.slice(0, 3).some((x) => asked[x[1]]);      // someone was named: the closest passages of their books, said to be only that when they do not even name the matter
    }
    const ids = pick(cut, scope || only ? 99 : 2, max).map((x) => x[1]), held = cov && !e.foreign ? Math.max(0, ...ids.slice(0, 3).map((i) => cov[i])) : 1;
    if (sem && !only && ids.length && !(like[0]?.sim > 0.8) && held < W.whole && near < W.answer + W.clear) far = true;      // the first passages speak of a part of the question only
    return { ids, far, who: named && who, text: e.text, foreign: e.foreign, near, held, sem, best, like };
  }

  // Everyday situations (site/situations.txt): sample questions as vectors, and how the old books speak about the matter. They steer the search and are never shown.
  setSituations(buf, list) {
    const df = new Map(), tongue = LANG[this.lang === LANG.hr ? "en" : "hr"].terms;
    const other = list.flatMap((x, i) => x.other.map((q) => { const t = new Set(tongue(q)); for (const w of t) df.set(w, (df.get(w) || 0) + 1); return [i, t]; }));
    const { dim } = this.meta, of = list.flatMap((x, i) => Array(x.n).fill(i)), half = new Uint8Array(buf, of.length * dim / 4); let at = 0;
    const say = list.map((x) => x.say.map(() => { const v = new Float32Array(dim), o = at++ * dim / 2; let n = 0; for (let k = 0; k < dim; k++) { v[k] = (k & 1 ? half[o + (k >> 1)] >> 4 : half[o + (k >> 1)] & 15) - 7.5; n += v[k] ** 2; } n = Math.sqrt(n); return v.map((x) => x / n); }));
    this.known = { vec: new Uint8Array(buf, 0, of.length * dim / 4), list, of, other, df, tongue, say };
  }
  // A question in the other language cannot be compared by meaning: it is matched to the sample questions of that language by their words.
  sameWords(q, W) {
    if (!this.known) return [];
    const { other, df, tongue, list } = this.known, idf = (w) => Math.log((other.length + 1) / ((df.get(w) || 0) + 1)), mine = new Set(tongue(q)), len = (t) => Math.sqrt([...t].reduce((a, w) => a + idf(w) ** 2, 0)) || 1, L = len(mine), best = new Map();
    for (const [i, t] of other) { let s = 0; for (const w of t) if (mine.has(w)) s += idf(w) ** 2; s /= L * len(t); if (s > 0.4 && s > (best.get(i) || 0)) best.set(i, s); }
    const top = [...best].sort((a, b) => b[1] - a[1]).slice(0, 2);
    return top.filter((x) => x[1] > top[0][1] - 0.15).map(([k, s]) => ({ ...list[k], k, sim: W.near + (s - 0.4) * (W.sure - W.near) / 0.3, g: Math.min(1, 0.4 + (s - 0.4) * 2) }));
  }
  situations(v, W) {
    if (!this.known) return [];
    const s = this.meaning(v, this.known.vec, this.known.of.length), best = new Map();
    s.forEach((x, i) => { const k = this.known.of[i]; if (x > W.near && x > (best.get(k) || 0)) best.set(k, x); });
    const top = [...best].sort((a, b) => b[1] - a[1]).slice(0, 2);
    return top.filter((x) => x[1] > top[0][1] - 0.06).map(([k, x]) => ({ ...this.known.list[k], k, sim: x, g: Math.min(1, (x - W.near) / (W.sure - W.near)) }));
  }

  setVectors(buf) { this.vec = new Uint8Array(buf); }
  setLetters(buf) { setLetters(new TextDecoder().decode(buf).split("\n")); }      // Croatian only
  setPrior(buf) { this.prior = new Uint8Array(buf); }

  // Vectors are stored with a few bits per number; the question keeps full precision.
  meaning(q, V = this.vec, total = this.total) {
    const { dim, bits, scale } = this.meta, per = 8 / bits, bytes = dim / per, levels = 1 << bits, mask = levels - 1;
    const tab = new Float32Array(bytes * 256), mid = (levels - 1) / 2;
    for (let j = 0; j < bytes; j++) for (let v = 0; v < 256; v++) {
      let s = 0; for (let k = 0; k < per; k++) s += (((v >> (k * bits)) & mask) - mid) * q[j * per + k] * scale;
      tab[j * 256 + v] = s;
    }
    const out = new Float32Array(total);
    for (let i = 0, p = 0; i < total; i++) { let s = 0; for (let j = 0, t = 0; j < bytes; j++, t += 256) s += tab[t + V[p++]]; out[i] = s; }
    return out;
  }
}

const BORN = { en: "was born of pious parents, native of the town, childhood and youth", hr: "rodio se od pobožnih roditelja u gradu, djetinjstvo i mladost" };

export function parseShard(ab) {
  const buf = new Uint8Array(ab), terms = new Map(), dec = new TextDecoder(); let p = 0;
  const vi = () => { let v = 0, s = 0, c; do { c = buf[p++]; v |= (c & 127) << s; s += 7; } while (c > 127); return v; };
  const n = vi(), rows = [];
  for (let i = 0; i < n; i++) { const l = vi(), w = dec.decode(buf.subarray(p, p + l)); p += l; rows.push([w, vi(), vi()]); }
  for (const [w, df, len] of rows) { terms.set(w, { df, at: p }); p += len; }
  return { buf, terms };
}
