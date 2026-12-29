// The search itself. Runs in the visitor's browser (in a worker) and in the tests, with the same code.
//   words    – which passages contain the words of the question (BM25), ready at once
//   meaning  – which passages are about the same thing (vectors), once the model has been loaded
import * as en from "./text.js";
import { expand as enExpand } from "./vocabulary.js";
import { terms as hrTerms, expand as hrExpand, setLetters } from "./question-hr.js";

const { shardOf } = en, LANG = { en: { terms: en.terms, expand: enExpand }, hr: { terms: hrTerms, expand: hrExpand } };

const K = 1.2;
// These belong to the English model; the Croatian ones are in data/hr/search.json.
// floor: below this no passage is shown, whatever the others are; spread: how far behind the best one it may lie
// answer: if nothing in the whole library comes this close, the question gets the honest empty result (real questions reach 0.44 and more, nonsense stays below)
// spread: weaker than the best by more than this is not shown
// known, same: from here on a situation brings its own chosen passages if no theme was recognised, and even if one was
// near, sure: how alike a question and a known situation must be to count a little, and to count fully; steer: how much the situation then weighs against the question's own words
export const WEIGHT = { near: 0.5, sure: 0.75, steer: 0.6, known: 0.63, same: 0.7,  lex: 0.14, prior: 0.05, answer: 0.4375, far: 0.03, spread: 0.12, floor: 0.3 };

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
  async search(q, { scope = "", hint = false, embed = null, max = 25, first = [], W = { ...WEIGHT, ...this.meta.weight } } = {}) {
    let only = null, ask = q;
    if (!scope) for (const [re, who] of NAMES[this.meta.lang || "en"]) if (re.test(q)) {
      const hit = this.meta.books.filter((b) => who.test(b.author) || who.test(b.title)), rest = q.replace(re, " ").replace(/\b(what (did|does|do)|says?|said|on|about|by|according to|in the|teach(es)?)\b/gi, " ").replace(/(^|\s)(što|sto|kaže|kaze|govori|piše|pise|uči|uci|rekao|rekla|o|po|prema|u|sv\.?)(?=\s|$)/gi, " ").trim();
      if (hit.length && this.lang.terms(rest.replace(WHO, " ")).length) { only = new Set(hit); ask = q.replace(re, " "); }
      else { const life = hit.filter((b) => b.shelf === "lives" && who.test(b.title)); if (life.length) { only = new Set(life); if (WHO.test(q)) ask = `${q.match(re)[0]} ${BORN[this.meta.lang || "en"]}`; } }      // "Who was St. Monica?": her Life, from where she came
      break;
    }
    const inScope = (b) => (only ? only.has(b) : !scope || b.shelf === scope || b.slug === scope);
    const e = this.lang.expand(ask, hint);
    let sem = null, like = [];
    if (embed) {
      const v = embed(e.text); sem = this.meaning(v);
      like = e.foreign ? this.sameWords(q, W) : this.situations(v, W);                           // "should I exercise" → care of health, recreation with measure
      if (like[0]?.theme === "off" && like[0].sim > W.near + 0.06 && !first.length) return { ids: [], lead: 3, scores: null, text: e.text, foreign: e.foreign, theme: "", sem, best: [], like };      // the weather, recipes, machines
      like = like.filter((x) => x.theme !== "off");
      if (e.foreign && first.length) { const same = like.filter((x) => this.meta.themes?.[x.theme]?.p.some((i) => first.includes(i))); if (same.length) like = same; }      // matched by words only: the recognised theme decides between them
      if (like.length) {
        const other = new Float32Array(this.total);
        for (const { g, k } of like) for (const t of this.known.say[k]) { const s = this.meaning(t); for (let i = 0; i < s.length; i++) { const x = s[i] * g + sem[i] * (1 - g); if (x > other[i]) other[i] = x; } }
        const sure = like[0].g;                              // the words of the books count as well as the words of the question
        for (const [t, w] of e.weights) e.weights.set(t, w * (1 - 0.6 * sure));
        for (const { g, say } of like) for (const t of this.lang.terms(say.join(" "))) if (!(e.weights.get(t) >= 0.5 * g)) e.weights.set(t, 0.5 * g);
        for (let i = 0; i < sem.length; i++) sem[i] = Math.max(sem[i] * (1 - W.steer) + other[i] * W.steer, other[i] - 0.12);
      }
    }
    // A situation we know well enough has passages chosen for it. They go before those of the theme when the question is nearly the same, otherwise only when no theme was recognised.
    const near = like.find((x) => x.p?.length && x.sim >= W.known) || like[0], own = near?.p?.length && near.sim >= (!first.length ? W.known : e.foreign ? 0.9 : W.same);      // words alone say less than meaning
    const theme = !own && !first.length && near?.theme && near.sim >= W.known ? near.theme : ""; if (theme) first = this.meta.themes[theme].p;      // "I can't stand my mother-in-law" is about difficult people
    if (own) {                                               // the nearest situation first, then the others that are nearly as near, then the theme
      const chosen = new Set(near.p); for (const x of like) if (x.sim >= W.known && chosen.size < 3) for (const i of x.p || []) chosen.add(i);
      for (const i of first) if (chosen.size < 3) chosen.add(i);
      first = [...chosen];
    }
    const lex = await this.words(e.weights);
    let top = 1; for (const b of this.meta.books) if (inScope(b)) for (let i = b.o, z = b.o + b.c; i < z; i++) if (lex[i] > top) top = lex[i];
    const best = [];                                         // the strongest few hundred, kept sorted lazily
    let floor = -Infinity;
    for (const b of this.meta.books) if (inScope(b)) for (let i = b.o, z = b.o + b.c; i < z; i++) {
      if (!sem && !lex[i] || this.prior && !this.prior[i]) continue;      // 0: never shown (see pipeline/pack_vectors.py)
      const s = (sem ? sem[i] : 0) + (W.lex * lex[i]) / top + (this.prior ? W.prior * (this.prior[i] / 255) : 0);
      if (s > floor) { best.push([s, i, b]); if (best.length > 1200) { best.sort((x, y) => y[0] - x[0]); best.length = 400; floor = best[399][0]; } }
    }
    best.sort((x, y) => y[0] - x[0]);
    let cut = best, far = false;
    if (sem) {                                                // Croatian questions arrive as a row of English words, which compares a little lower
      let near = 0; for (let i = 0; i < sem.length; i++) if (sem[i] > near && (!this.prior || this.prior[i])) near = sem[i];
      const nearest = best.reduce((m, x) => Math.max(m, sem[x[1]]), 0);
      const enough = (e.sure ? W.answer - 0.07 : W.answer) + (like.length ? 0 : 0.02);
      far = near < enough && !first.length;                  // nothing answers it well: the closest are shown as such when the question is about life at all, otherwise nothing
      cut = far && !only && !(like.length && near >= enough - W.far) ? [] : best.filter((x) => sem[x[1]] >= Math.max(nearest - W.spread, only ? 0.05 : W.floor));
      if (only && nearest < W.floor) far = true;               // someone was named: the closest passages of their books, said to be only that
    }
    const lead = first.filter((i) => !(scope || only) || this.meta.books.some((b) => inScope(b) && i >= b.o && i < b.o + b.c)).map((i, k) => [own ? -k : (sem ? sem[i] : 0) - k * 0.01, i]).sort((x, y) => y[0] - x[0]).slice(0, 3).map((x) => x[1]);
    const rest = pick(cut, scope || only ? 99 : 2, max).map((x) => x[1]).filter((i) => !lead.some((j) => Math.abs(i - j) < 2));
    return { ids: [...lead, ...rest].slice(0, max), lead: own && lead.length ? lead.length : 3, scores: null, far, text: e.text, foreign: e.foreign, theme, sem, best, like };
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

const WHO = /^\s*(who (is|was|were)|tell me about|(the )?life of|tko (je|su)( bi[ol]\p{L}*)?|život\p{L}*|zivot\p{L}*)(?!\p{L})/iu;
const BORN = { en: "was born of pious parents, native of the town, childhood and youth", hr: "rodio se od pobožnih roditelja u gradu, djetinjstvo i mladost" };
// Naming an author or a famous book in the question narrows the search to it: "Augustine on friendship".
const NAMES = { en: [[/\b(st\.? )?francis of assisi\b/i, /Francis of Assisi/], [/\b(st\.? )?frances of rome\b/i, /Frances of Rome/], [/\b(st\.? )?rita\b/i, /St\. Rita/], [/\b(st\.? )?monica\b/i, /St\. Monica/], [/\b(st\.? )?vincent de paul\b/i, /Vincent de Paul/], [/\b(st\.? )?bonaventure\b/i, /Bonaventure/],
  [/\b(st\.? )?(john )?vianney\b|\bcur[eé] (of|d[’']) ?ars\b/i, /Vianney/], [/\b(edmund )?campion\b/i, /Campion/], [/\b(st\.? )?malachy\b/i, /Malachy/], [/\b(st\.? )?macrina\b/i, /Macrina/], [/\b(st\.? )?martin of tours\b/i, /St\. Martin/], [/\b(ss?t?s?\.? )?perpetua( and felicity)?\b/i, /Perpetua/],
  [/\b(st\.? )?augustine('s)?\b/i, /Augustine/], [/\bchrysostom('s)?\b/i, /Chrysostom/], [/\bdesert (fathers|mothers|monks)\b/i, /Desert|Cassian|Palladius/], [/\b(st\.? )?jerome('s)?\b/i, /Jerome/], [/\b(st\.? )?ambrose('s)?\b/i, /Ambrose/],
  [/\baquinas\b/i, /Aquinas/], [/\bteresa of (avila|ávila|jesus)\b/i, /Teresa/], [/\b(th[eé]r[eè]se|little flower)\b/i, /Thérèse/], [/\b(francis )?de sales\b/i, /de Sales/], [/\bliguori\b|\balphonsus\b/i, /Liguori/], [/\bcatherine of siena\b/i, /Catherine of Siena/],
  [/\bjohn of the cross\b/i, /John of the Cross/], [/\bignatius of loyola\b|\bloyola\b/i, /Loyola/], [/\bjulian of norwich\b/i, /Julian/], [/\bnewman\b/i, /Newman/], [/\bimitation of christ\b|\b(thomas )?[aà] kempis\b/i, /Kempis/], [/\bbrother lawrence\b/i, /Lawrence/], [/\bcassian\b/i, /Cassian/],
  [/\bcaussade\b/i, /Caussade/], [/\bcyprian\b/i, /Cyprian/], [/\bathanasius\b/i, /Athanasius/], [/\b(st\.? )?basil\b/i, /Basil/], [/\bbernard of clairvaux\b|\bst\.? bernard\b/i, /Bernard/], [/\bmontfort\b/i, /Montfort/], [/\bscupoli\b/i, /Scupoli/], [/\bst\.? benedict\b/i, /Benedict/], [/\b(what|where) (does|do|did|in) (the )?(holy |sacred )?(bible|scriptures?|gospels?)\b|\b(the )?(bible|scripture|gospels?) (says?|teach(es)?|verses?|quotes?|about|on)\b|\b(bible|scripture|gospel) (verses?|quotes?|passages?)\b|\bin the (bible|scriptures?|gospels?)$/i, /Sacred Scripture/]],
hr: [[/\b(sv(eti|etog|etoga|\.)? )?augustin(a|u|ov\w*)?\b/i, /Augustin/i], [/\b(sv(eta|ete|\.)? )?(mala )?terezij\w*\b/i, /Terezij/i], [/\balfonz\w*\b|\bliguori\w*\b/i, /Liguori/i], [/\bsale[sš]k\w*\b/i, /Saleški/i], [/\bkempen\w*\b|\bnasljeduj (hrista|krista)\b/i, /Kempen/i],
  [/\bskupol\w*\b|\bscupol\w*\b/i, /S[ck]upoli/i], [/\bignacij\w* (lojolsk\w*)?\b/i, /Ignacij/i], [/\bgrgur\w* nazijan\w*\b/i, /Nazijan/i], [/\bdominik\w*\b/i, /Dominik/i], [/\balojzij\w*\b/i, /Alojzij/i], [/\b(sv(et\w*|\.)? )?franj\w* ksaver\w*\b/i, /Ksaver/i], [/\bfranj\w* asi[sš]k\w*|\bsv(et\w*|\.)? franj\w*\b/i, /Franj\w* Asiš/i],
  [/\b((bla[zž]en\w*|sv(et\w*|\.)?) )?(mark\w* )?kri[zž]ev[cč]anin\w*\b/i, /Križevčanin/i], [/\b((bla[zž]en\w*|sv(et\w*|\.)?) )?(robert\w* )?bellarmin\w*\b/i, /Bellarmin/i], [/\b(sv(et\w*|\.)? )?bernardic\w*\b/i, /Bernardic/i], [/\b(sv(et\w*|\.)? )?ro[zž]alij\w*\b/i, /Rožalij/i],
  [/\b(sv(et\w*|\.)? )?vlah(o|a|u|om)\b/i, /Vlaho/i], [/\b(sv(et\w*|\.)? )?ivan\w* ar[sš]k\w*\b|\bjeanne d/i, /Jeanne/i], [/\b(biblij\w*|svet\w* pism\w*|evan[dđ]elj\w*)\b/i, /Sveto pismo/i]] };

export function parseShard(ab) {
  const buf = new Uint8Array(ab), terms = new Map(), dec = new TextDecoder(); let p = 0;
  const vi = () => { let v = 0, s = 0, c; do { c = buf[p++]; v |= (c & 127) << s; s += 7; } while (c > 127); return v; };
  const n = vi(), rows = [];
  for (let i = 0; i < n; i++) { const l = vi(), w = dec.decode(buf.subarray(p, p + l)); p += l; rows.push([w, vi(), vi()]); }
  for (const [w, df, len] of rows) { terms.set(w, { df, at: p }); p += len; }
  return { buf, terms };
}
