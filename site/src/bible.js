// Recognises "John 3:16", "Psalm 23", "Mt 5" and maps modern names to the Douay-Rheims ones.
const N = Object.fromEntries(`Genesis gen genesis postanak|Exodus ex exod exodus izlazak|Leviticus lev leviticus|Numbers num numbers|Deuteronomy deut dt deuteronomy|Josue josh joshua josue|Judges judg judges|Ruth ruth
1 Kings 1sam 1samuel|2 Kings 2sam 2samuel|3 Kings 1kings 1kgs|4 Kings 2kings 2kgs|1 Paralipomenon 1chronicles 1chron 1chr|2 Paralipomenon 2chronicles 2chron 2chr|1 Esdras ezra|2 Esdras nehemiah neh|Tobias tobit tobias tob|Judith judith|Esther esther
Job job|Psalms ps psalm psalms psalam|Proverbs prov proverbs|Ecclesiastes eccl ecclesiastes qoheleth|Canticle_of_Canticles song songofsongs songofsolomon canticle|Wisdom wisdom wis|Ecclesiasticus sirach sir ecclesiasticus|Isaias isaiah isa is isaias izaija|Jeremias jeremiah jer jeremias|Lamentations lam lamentations|Baruch baruch|Ezechiel ezekiel ezek ezechiel|Daniel daniel dan
Osee hosea hos osee|Joel joel|Amos amos|Abdias obadiah|Jonas jonah jonas|Micheas micah|Nahum nahum|Habacuc habakkuk|Sophonias zephaniah|Aggeus haggai|Zacharias zechariah zech|Malachias malachi mal|1 Machabees 1maccabees 1macc|2 Machabees 2maccabees 2macc
Matthew matthew matt mt matej|Mark mark mk marko|Luke luke lk luka|John john jn ivan|Acts acts djela|Romans romans rom rimljanima|1 Corinthians 1corinthians 1cor|2 Corinthians 2corinthians 2cor|Galatians galatians gal|Ephesians ephesians eph|Philippians philippians phil|Colossians colossians col|1 Thessalonians 1thessalonians 1thess|2 Thessalonians 2thessalonians 2thess|1 Timothy 1timothy 1tim|2 Timothy 2timothy 2tim|Titus titus|Philemon philemon|Hebrews hebrews heb|James james jas jakov|1 Peter 1peter 1pet|2 Peter 2peter 2pet|1 John 1john 1jn|2 John 2john 2jn|3 John 3john 3jn|Jude jude|Apocalypse revelation rev apocalypse otkrivenje`
  .split(/[|\n]/).flatMap((l) => { const m = l.match(/^((?:\d )?[A-Z]\w+) (.+)$/); return m[2].split(" ").map((a) => [a, m[1].replace(/_/g, " ")]); }));

// The usual Croatian names and abbreviations, without accents: "Iv 3,16", "Psalam 23", "Izreke 3".
const HR = Object.fromEntries(`Genesis post postanak|Exodus izl izlazak|Leviticus lev levitski|Numbers br brojevi|Deuteronomy pnz ponovljenizakon|Josue js josua|Judges suci sud|Ruth rut ruta|1 Kings 1sam 1samuelova|2 Kings 2sam 2samuelova|3 Kings 1kr 1kraljevima|4 Kings 2kr 2kraljevima
1 Paralipomenon 1ljet 1ljetopisa|2 Paralipomenon 2ljet 2ljetopisa|1 Esdras ezr ezra|2 Esdras neh nehemija|Tobias tob tobija|Judith jdt judita|Esther est estera|Job job|Psalms ps psalam psalmi|Proverbs izr izreke mudreizreke|Ecclesiastes prop propovjednik|Canticle_of_Canticles pj pjesmanadpjesmama|Wisdom mudr mudrost knjigamudrosti|Ecclesiasticus sir sirah siracida
Isaias iz izaija|Jeremias jr jeremija|Lamentations tuz tuzaljke|Baruch bar baruh|Ezechiel ez ezekiel ezekijel|Daniel dn daniel|Osee hos hosea|Joel jl joel|Amos am amos|Abdias ob obadija|Jonas jon jona|Micheas mih mihej|Nahum nah nahum|Habacuc hab habakuk|Sophonias sef sefanija|Aggeus hag hagaj|Zacharias zah zaharija|Malachias mal malahija|1 Machabees 1mak 1makabejaca|2 Machabees 2mak 2makabejaca
Matthew mt mat matej mateju|Mark mk mar marko marku|Luke lk luka luki|John iv ivan ivanu|Acts dj djela djelaapostolska|Romans rim rimljanima|1 Corinthians 1kor 1korincanima|2 Corinthians 2kor 2korincanima|Galatians gal galacanima|Ephesians ef efezanima|Philippians fil filipljanima|Colossians kol kolosanima|1 Thessalonians 1sol 1solunjanima|2 Thessalonians 2sol 2solunjanima
1 Timothy 1tim 1timoteju|2 Timothy 2tim 2timoteju|Titus tit titu|Philemon flm filemonu|Hebrews heb hebrejima|James jak jakov jakovljeva|1 Peter 1pt 1petrova|2 Peter 2pt 2petrova|1 John 1iv 1ivanova|2 John 2iv 2ivanova|3 John 3iv 3ivanova|Jude jd judina|Apocalypse otk otkrivenje`
  .split(/[|\n]/).flatMap((l) => { const m = l.match(/^((?:\d )?[A-Z]\w+) (.+)$/); return m[2].split(" ").map((a) => [a, m[1].replace(/_/g, " ")]); }));

// A psalm of today's Bibles in the numbering of the Vulgate, verse by verse: 116,1–9 is 114 and 116,10–19 is 115; 147,1–11 is 146 and from 12 on it is 147.
const vulgate = (c, v) => (c === 10 ? [9, v + 21] : c === 114 ? [113, v] : c === 115 ? [113, v + 8] : c === 116 ? [v < 10 ? 114 : 115, v] : c === 147 ? [v < 12 ? 146 : 147, v] : c > 10 && c < 147 ? [c - 1, v] : [c, v]);
const PARTS = { 10: [[9, 22, null]], 114: [[113, 1, 8]], 115: [[113, 9, null]], 116: [[114, 1, null], [115, 1, null]], 147: [[146, 1, null], [147, 1, null]] };      // the whole psalm
// psalms whose title English Bibles do not count, while the Douay counts it as the first verse or two
const TITLED = new Set("3 4 5 6 7 8 9 12 13 18 19 20 21 22 30 31 34 36 38 39 40 41 42 44 45 46 47 48 49 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 67 68 69 70 75 76 77 80 81 83 84 85 88 89 92 102 108 140 142".split(" ").map(Number));

// The book is given by its Douay name in both languages; d/…/bible.json knows where it stands and what the edition calls it.
// refs: [{ chapter, from, to }], from and to are null when the whole chapter is meant. other: the same number read as the Vulgate counts.
export function bibleRef(t, lang = "en") {
  const m = t.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[.?!;]+/g, " ").trim().match(/^([123]?\s*[a-z ]+?)\s*(\d{1,3})(?:\s*[:,]\s*(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?)?$/); if (!m) return null;
  const name = m[1].replace(/\s+/g, "").replace(/^(evandelje|poslanica)(po)?/, ""), book = lang === "hr" ? HR[name] || N[name] : N[name] || HR[name]; if (!book) return null;
  const c = +m[2], sep = lang === "hr" ? "," : ":";
  // a place that cannot be: said openly, never guessed
  if (!c || m[3] === "0" || (m[3] && !+m[3]) || (m[4] && !+m[4])) return { book, refs: [], bad: !c ? ["There is no chapter 0. Chapters are counted from 1.", "Poglavlje 0 ne postoji. Poglavlja se broje od 1."] : [`There is no verse 0. Verses are counted from 1.`, `Redak 0 ne postoji. Redci se broje od 1.`], chapter: c };
  if (m[4] && +m[4] < +m[3]) return { book, refs: [], bad: [`The range ${c}${sep}${+m[3]}–${+m[4]} runs backwards. Write the smaller verse first: ${c}${sep}${+m[4]}–${+m[3]}.`, `Raspon ${c}${sep}${+m[3]}–${+m[4]} ide unatrag. Napišite najprije manji redak: ${c}${sep}${+m[4]}–${+m[3]}.`], chapter: c };
  const from = m[3] ? +m[3] : null, to = from && (+m[4] || from), own = { chapter: c, from, to }; let refs = [own], note = null, other = null;
  if (book === "Psalms") {
    if (from) { refs = []; for (let v = from; v <= to; v++) { const [k, w] = vulgate(c, v), r = refs.at(-1); if (r?.chapter === k) r.to = w; else refs.push({ chapter: k, from: w, to: w }); } }
    else refs = (PARTS[c] || [[vulgate(c, 1)[0], null, null]]).map(([chapter, a, z]) => ({ chapter, from: a === 1 && !z ? null : a, to: z }));
    if (refs.length > 1 || refs[0].chapter !== c) {
      const l = refs.map((r) => r.chapter + (from ? "|" + (r.to > r.from ? `${r.from}–${r.to}` : r.from) : r.from ? `|${r.from}${r.to ? "–" + r.to : " ff."}` : "")), asked = from ? c + "|" + (to > from ? `${from}–${to}` : from) : String(c), say = (x, s) => x.replace("|", s), many = l.length > 1;
      note = [`Psalm ${say(asked, ":")} in modern Bibles is ${many ? "Psalms" : "Psalm"} ${l.map((x) => say(x, ":")).join(" and ")} in this one, which counts the psalms as the Vulgate does.`, `Psalam ${say(asked, ",")} u današnjim Biblijama ovdje ${many ? "su Psalmi" : "je Psalam"} ${l.map((x) => say(x, ",")).join(" i ").replace(/ ff\./g, " i dalje")}, jer ova Biblija broji psalme po Vulgati.`];
      if (lang === "en" && c === 10) note = [`Psalm ${say(asked, ":")} in modern Bibles is the second part of Psalm 9 in this one, which counts the psalms as the Vulgate does. Its verses are counted from 1 again.`, ""];
      if (lang === "en" && c === 115) note = [`Psalm ${say(asked, ":")} in modern Bibles is the second part of Psalm 113 in this one, which counts the psalms as the Vulgate does. Its verses are counted from 1 again.`, ""];
    }
    if (c > 8 && c < 148 && !(refs.length === 1 && refs[0].chapter === c)) other = own;
    if (from && lang === "en" && TITLED.has(c)) { refs.at(-1).more = 2; note = [`${refs[0].chapter !== c ? `Psalm ${c} in modern Bibles is Psalm ${refs[0].chapter} in this one, which counts the psalms as the Vulgate does. ` : ""}Its title is counted here as the first verse or two, so verse ${from} of many modern Bibles can stand one or two numbers further on.`, ""]; }
  }
  return { book, chapter: refs[0].chapter, verse: refs[0].from, refs, note, other };
}
const held = (s) => s.split(",").flatMap((x) => { const [a, z] = x.split("-").map(Number); return Array.from({ length: (z || a) - a + 1 }, (_, i) => a + i); });
// What the edition holds of the place asked for. b: d/…/bible.json, where a chapter is [page, number of its first passage, the verses of each passage] and last[book] has the last verse of each chapter.
export function lookUp(b, { book, refs }) {
  if (!b.last[book]) return null; const ids = [], say = [], open = [], marks = [];
  for (const { chapter: c, from, to, more = 0 } of refs) {
    const x = b[book]?.[c], end = b.last[book][c];
    if (!end) { say.push({ kind: "chapter", c, end: b.last[book].length - 1 }); continue; }
    if (!x) { say.push({ kind: "lost", c }); continue; }
    open.push([c, x[0]]); if (!from) { ids.push(...x[2].map((_, i) => x[1] + i)); continue; }
    if (from > end || to > end) say.push({ kind: "verse", c, end, v: to > Math.max(from, end + 1) ? `${Math.max(from, end + 1)}–${to}` : to });
    const lost = []; for (let v = from; v <= Math.min((to || end) + more, end); v++) { const at = x[2].findIndex((s) => held(s).includes(v)); if (at < 0) { if (v <= (to || end)) lost.push(v); continue; } let i = ids.indexOf(x[1] + at); if (i < 0) { i = ids.push(x[1] + at) - 1; marks[i] = []; } if (!more) held(x[2][at]).forEach((w, k) => { if (w === v) marks[i].push(k); }); }
    if (lost.length) say.push({ kind: "gone", c, v: lost });
  }
  return { ids, say, open, marks };      // marks: which verses of each passage were asked for, by their place in it
}

// The verses a passage really holds: [15, 16, 18, 19] → "15–16, 18–19", in Croatian "15–16.18–19". A verse that is missing is never covered up.
export function verseSpan(list, hr) {
  const runs = []; for (const v of list.map(Number)) { const r = runs.at(-1); if (r && v === r[1] + 1) r[1] = v; else if (!r || v !== r[1]) runs.push([v, v]); }
  return runs.map(([a, z]) => (z > a ? `${a}–${z}` : a)).join(hr ? "." : ", ");
}
