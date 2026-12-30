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

// The book is given by its Douay name in both languages; d/…/bible.json knows where it stands and what the edition calls it.
export function bibleRef(t, lang = "en") {
  const m = t.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/\./g, " ").match(/^([123]?\s*[a-z ]+?)\s*(\d{1,3})(?:\s*[:,]\s*(\d{1,3})(?:\s*[-–]\s*\d{1,3})?)?$/); if (!m) return null;
  const name = m[1].replace(/\s+/g, "").replace(/^(evandelje|poslanica)(po)?/, ""), book = lang === "hr" ? HR[name] || N[name] : N[name] || HR[name]; if (!book) return null;
  let chapter = +m[2], note = null;
  if (book === "Psalms" && chapter >= 10 && chapter <= 147) {         // the Douay follows the Vulgate numbering
    const c = chapter, to = c <= 10 ? 9 : c <= 113 ? c - 1 : c <= 115 ? 113 : c === 116 ? 114 : c - 1;
    note = [`Psalm ${c} in modern Bibles is Psalm ${to} in this one.`, `Psalam ${c} u današnjim Biblijama ovdje je Psalam ${to}.`]; chapter = to;
  }
  return { book, chapter, verse: +m[3] || null, note };
}

// The verses a passage really holds: [15, 16, 18, 19] → "15–16, 18–19", in Croatian "15–16.18–19". A verse that is missing is never covered up.
export function verseSpan(list, hr) {
  const runs = []; for (const v of list.map(Number)) { const r = runs.at(-1); if (r && v === r[1] + 1) r[1] = v; else if (!r || v !== r[1]) runs.push([v, v]); }
  return runs.map(([a, z]) => (z > a ? `${a}–${z}` : a)).join(hr ? "." : ", ");
}
