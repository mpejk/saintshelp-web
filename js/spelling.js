import { stem } from "./croatian.js?b99b4096da";
// A wrong letter must not cost anyone an answer: a word that no list knows is read as the nearest word that one knows.
// Only the question is corrected, never a quotation, and the visitor is told what was searched for.
// Only a slip of the pen is corrected. Where the nearest word is another word or a name ("hereza", "Tereza"), the question is searched as it stands and the other word is offered (maybe).
//   known words: site/words/*.txt, the most usual first (made by pipeline/words.mjs)
const plain = (w) => w.toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’'`]/g, "");
const KEYS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"], NEAR = new Set();
KEYS.forEach((r, y) => [...r].forEach((c, x) => { for (const [dy, dx] of [[0, 1], [0, -1], [1, 0], [1, -1], [-1, 0], [-1, 1]]) { const d = KEYS[y + dy]?.[x + dx]; if (d) NEAR.add(c + d); } }));
for (const p of ["yz", "zy", "ae", "ea", "ie", "ei", "ou", "uo", "ck", "kc", "sz", "zs", "sc", "cs"]) NEAR.add(p);

// How far apart two words are: a letter too many, missing, wrong, or two in the wrong order.
const letters = (w) => { let b = 0; for (let i = 0; i < w.length; i++) b |= 1 << (w.charCodeAt(i) - 97); return b; };
const row = [new Float32Array(40), new Float32Array(40), new Float32Array(40)];
function apart(a, b, max) {
  const n = a.length, m = b.length; let [pp, p, c] = row;
  for (let j = 0; j <= m; j++) p[j] = j;
  for (let i = 1; i <= n; i++) {
    c[0] = i; let low = i;
    for (let j = 1; j <= m; j++) {
      const x = a[i - 1], y = b[j - 1]; let v;
      if (x === y) v = p[j - 1];
      else {
        v = Math.min(p[j - 1] + (NEAR.has(x + y) ? 0.8 : 1), p[j] + (x === a[i - 2] ? 0.6 : 0.9), c[j - 1] + (y === b[j - 2] ? 0.6 : 0.8));
        if (i > 1 && j > 1 && x === b[j - 2] && y === a[i - 2]) v = Math.min(v, pp[j - 2] + 0.7);
      }
      c[j] = v; if (v < low) low = v;
    }
    if (low > max) return 9;
    [pp, p, c] = [p, c, pp];
  }
  return p[m] + (a[0] !== b[0] ? 0.4 : 0);                  // the first letter is seldom the wrong one
}

const SMALL = { hr: new Set("ne da se na za u s sa i a od do ni o po pri bi je me te ga mi ti bez kad što kako".split(" ")), en: new Set("a i to of in on at is my me the and be am do for it so no not".split(" ")) };

// for write(): short forms typed without the apostrophe, words with a capital, and how a question begins
const SHORT = Object.fromEntries("i'm i've don't can't won't didn't doesn't isn't aren't wasn't weren't couldn't shouldn't wouldn't haven't hasn't hadn't that's what's who's how's there's let's you're they're".split(" ").map((w) => [w.replace("'", ""), w.replace("'", "’")]).concat([["i", "I"]]));
const HOLY = { en: /^(i|i[’'](m|ve|ll|d)|god([’']s)?|jesus|christ([’']s)?|christmas|easter|mary|joseph|bible|catholics?|christians?|satan|(sun|mon|tues|wednes|thurs|fri|satur)days?)$/, hr: /^(bog(a|u|om)?|bož(e|j(i|a|e|u|oj|om|eg|ega|em|emu|im|ih|ima)|ić(a|u|em)?)|isus(e|a|u|om|ov\p{L}*)?|krist(e|a|u|om|ov\p{L}*)?|marij(a|e|i|u|o|om|in\p{L}*)|josip(a|u|e|om|ov\p{L}*)?|gosp(a|e|i|u|om|in\p{L}*)|uskrs(a|u|om)?|biblij(a|e|i|u|om))$/u };
const ASKS = { en: /^(how|what|why|who|whom|whose|which|where|(when|if .*,) (do|does|did|is|are|am|was|should|can|could|will|would|must|may)|is|are|am|do(?! not)|does|did|can|could|should|will|would|must|may|have i|has)\b/i, hr: /^(kako|što|šta|zašto|zbog čega|čemu|tko|gdje|kamo|odakle|koliko|koj[aei]|kojim?|čij[aei]|zar|smijem|smije|(kad|kada) (treba|trebam|da|je|smijem|mogu|bih|bi|se treba)|da li|je li|\p{L}+ li)(?!\p{L})/iu };

export class Speller {
  constructor(text, lang) {
    this.lang = lang; this.list = text.trim().split("\n"); this.key = this.list.map(plain); this.rank = new Map(); this.of = new Map();
    this.has = this.key.map(letters);
    this.list.forEach((w, i) => { this.rank.set(w, i); if (!this.of.has(this.key[i])) this.of.set(this.key[i], i); });
    if (lang === "hr") this.key.forEach((k, i) => { if (/đ/.test(this.list[i])) { const d = plain(this.list[i].replace(/đ/g, "dj")); if (!this.of.has(d)) this.of.set(d, i); } });      // "andjeo" is written rightly enough
  }
  // another case or number of a word on the list is no mistake: inteligencija, inteligenciji
  bends(w) { if (this.lang !== "hr" || w.length < 7) return false; this.stems ||= new Set(this.list.filter((x) => x.length > 5).map((x) => stem(x.normalize("NFC")))); return this.stems.has(stem(w)); }
  knows(w) { return this.of.has(plain(w)); }
  // The nearest known words, the likeliest first, as [word, cost].
  nearest(w, many = 3) {
    const a = plain(w), n = a.length, best = [], mine = letters(a); if (n < 3 || n > 24) return [];
    const max = 0.01 + (n < 4 ? 0.8 : n < 6 ? 1 : n < 9 ? 1.6 : 2);
    const put = (word, cost, d) => { if (!best.some((x) => x[0] === word)) best.push([word, cost, d]); };
    for (let i = 0; i < this.key.length; i++) {
      const k = this.key[i]; if (Math.abs(k.length - n) > 2 || k.length < 2 || (n < 5 && i > 9000)) continue;
      let x = mine ^ this.has[i], c = 0; while (x) { x &= x - 1; if (++c > 4) break; } if (c > 4 || (c > 2 && n < 6)) continue;      // too many other letters
      const d = apart(a, k, max); if (d <= max) put(this.list[this.of.get(k)], 3.2 * d + Math.log(i + 30) * 0.55, k[0] === a[0] ? d : 9);
    }
    for (let i = 1; i < n - 1; i++) {                        // "nemogu", "alot": the space is missing
      const x = this.of.get(a.slice(0, i)), y = this.of.get(a.slice(i)); if (x === undefined || y === undefined) continue;
      const l = this.list[x], r = this.list[y], small = SMALL[this.lang]; if (!small.has(l) && !small.has(r) && (x > 900 || y > 900 || i < 3 || n - i < 3)) continue;
      if ((i === 1 && !small.has(l)) || (n - i === 1 && !small.has(r))) continue;
      put(`${l} ${r}`, (this.lang === "hr" && l === "ne" ? 1.2 : 3.6) + Math.log(Math.max(x, y) + 30) * 0.55, small.has(l) && y < 2500 ? 0.9 : 9);
    }
    return best.sort((p, q) => p[1] - q[1]).slice(0, many);
  }
  // A slip of the pen: one letter, or two in a long word, and no other word as near.
  slip(w, [a, b]) { const n = plain(w).length; return a[2] <= 1.05 || (n > 7 && a[2] <= 1.7 && !(b && b[1] < a[1] + 1)) || (n > 11 && a[2] <= 2.1); }
  // → { text, changed, words, known, others: the question with the second and third guess, maybe: what else may have been meant }
  read(q) {
    const marks = this.lang === "hr" && /[čćšžđ]/i.test(q), all = [...q.matchAll(/[\p{L}\p{M}]+(?:[’'`][\p{L}\p{M}]+)*/gu)], shout = q === q.toUpperCase(), guess = [], unsure = []; let known = 0;
    all.forEach((m, k) => {
      const w = m[0].normalize("NFC"), low = w.toLowerCase(); if (low.length < 2) { known += this.rank.has(low) ? 1 : 0; return; }
      if (marks && /^zidov(i|a|e|ima)$/.test(low)) { known++; unsure.push([m.index, m[0], [["ž" + low.slice(1)]]]); return; }      // walls or Jews: both are words
      if (this.rank.has(low)) { known++; return; }
      const same = this.of.get(plain(low)) ?? this.of.get(plain(low).replace(/s$/, "")); if (same !== undefined && (this.of.has(plain(low)) || /[’'`]s$/.test(low))) { known++; if (marks && this.of.has(plain(low))) guess.push([m.index, m[0], [[this.list[same], 0]], true]); return; }
      if (/[’'`]/.test(low) && this.lang === "en" && low.split(/[’'`]/).every((x) => x.length < 3 || this.knows(x))) { known++; return; }
      if (this.bends(low)) { known++; return; }
      const cap = (x) => x && /^\p{Lu}/u.test(x[0]); if (!shout && cap(m) && (cap(all[k + 1]) || (k && cap(all[k - 1])))) return;      // two words with capitals are a name: Padre Pio
      const near = this.nearest(low); if (k && !shout && /^\p{Lu}/u.test(w) && !(near.length && w.length > 4 && this.of.get(plain(near[0][0])) < 4000)) return;      // a name
      if (near.length) (this.slip(low, near) ? guess : unsure).push([m.index, m[0], near, false]);
    });
    const write = (pick, guess = this.guess) => { let out = "", at = 0; guess.forEach(([i, w, near], k) => { let x = (near[pick(k)] || near[0])[0]; if (this.lang === "hr" && !marks) x = x.replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, ""); if (w[0] !== w[0].toLowerCase()) x = x[0].toUpperCase() + x.slice(1); out += q.slice(at, i) + x; at = i + w.length; }); return out + q.slice(at); };
    this.guess = guess; const wrong = guess.filter((g) => !g[3]), text = write(() => 0), others = [];
    guess.forEach((g, k) => { if (!g[3]) for (let j = 1; j < g[2].length; j++) if (g[2][j][1] < g[2][0][1] + 2.2) others.push(write((i) => (i === k ? j : 0))); });
    const maybe = unsure.length ? [0, 1].map((j) => write((i) => j, [...guess.map((g) => [g[0], g[1], [g[2][0]]]), ...unsure.map((u) => [u[0], u[1], u[2][0][1] + 2 > u[2][1]?.[1] ? u[2] : [u[2][0]]])].sort((a, b) => a[0] - b[0]))) : [];
    return { text, changed: wrong.length > 0, words: all.length, known, others, maybe: [...new Set(maybe)], lang: this.lang };
  }
  // The question as it should be written, for the list of questions: "sto da jedem" → "Što da jedem?" The words are not changed, only č, ć, š, ž, đ, apostrophes, capitals and the mark at the end.
  write(q) {
    const hr = this.lang === "hr", marks = hr && /[čćšžđ]/i.test(q); let t = q.replace(/\s+/g, " ").trim(); if (!t) return t;
    if (t.length > 3 && t === t.toUpperCase()) t = t.toLowerCase();
    t = t.replace(/[\p{L}\p{M}]+(?:[’'`][\p{L}\p{M}]+)*/gu, (w, at) => {
      const low = w.normalize("NFC").toLowerCase(), up = w[0] !== w[0].toLowerCase(); let x = low;
      if (!hr) x = SHORT[low] || low;
      else if (!marks && (low !== "reci" || at)) { const i = this.of.get(plain(low)), own = this.rank.get(low); if (i !== undefined && (own === undefined || i * 4 < own)) x = this.list[i]; }      // "sto" is a hundred, but seldom
      return x === low && !HOLY[this.lang].test(low) ? w : up || HOLY[this.lang].test(x) ? x[0].toUpperCase() + x.slice(1) : x;
    });
    if (!hr) t = t.replace(/\b(st\.?|saint) (\p{Ll})/giu, (_, a, b) => `${a[0].toUpperCase()}${a.slice(1)} ${b.toUpperCase()}`);
    t = t[0].toUpperCase() + t.slice(1);
    return /[\p{L}\p{N}]$/u.test(t) && ASKS[this.lang].test(t) ? t + "?" : t;
  }
}

// Reads the question in the language it is written in. first: the language of the books
export function reading(q, spellers, first) {
  const all = [first, first === "hr" ? "en" : "hr"].map((l) => spellers[l]?.read(q)).filter(Boolean); if (!all.length) return { text: q, changed: false, others: [], maybe: [] };
  return all[1] && all[1].known > all[0].known ? all[1] : all[0];
}
// The same question written properly, for the list on the front page and in the notebook. exact: typed so on purpose
export function title(q, spellers, first, exact) { const r = reading(q, spellers, first), s = spellers[r.lang]; return s ? s.write(exact ? q : r.text) : null; }
// The language a question is written in; what could be either ("Padre Pio") belongs to the language of the books.
export function tongue(q, spellers, first) {
  if (/[čćšžđ]/i.test(q)) return "hr"; const { hr, en } = spellers; if (!hr || !en) return first;
  const all = q.match(/\p{L}+/gu) || [], shout = q === q.toUpperCase(), usual = (s, w) => (s.of.has(plain(w)) ? 1 : 0) - Math.log((s.of.get(plain(w)) ?? 4e4) + 30);
  if (!shout && all.length > 1 && all.every((w) => /^\p{Lu}/u.test(w))) return first;      // only a name
  let more = 0; all.forEach((w, k) => { if (!k || shout || !/^\p{Lu}./u.test(w)) more += usual(hr, w) - usual(en, w); });      // names decide nothing; "I am sad" has words of both languages, but in which are they the usual ones?
  return more > 2.4 ? "hr" : more < -2.4 ? "en" : first;
}
// Between two guesses that are equally near ("deth": death, depth) the one that makes sense as a question wins.
export function likeliest(r, search, embed) {
  if (!r.changed || !r.others.length) return r.text;
  const sense = (t) => search.situations(embed(search.lang.expand(t).text), { near: 0.3, sure: 1 })[0]?.sim || 0; let best = r.text, top = sense(r.text) + 0.03;
  for (const t of r.others.slice(0, 4)) { const s = sense(t); if (s > top) { top = s; best = t; } } return best;
}
