// Recognises "John 3:16", "Psalm 23", "Mt 5" and maps modern names to the Douay-Rheims ones.
const N = Object.fromEntries(`Genesis gen genesis postanak|Exodus ex exod exodus izlazak|Leviticus lev leviticus|Numbers num numbers|Deuteronomy deut dt deuteronomy|Josue josh joshua josue|Judges judg judges|Ruth ruth
1 Kings 1sam 1samuel|2 Kings 2sam 2samuel|3 Kings 1kings 1kgs|4 Kings 2kings 2kgs|1 Paralipomenon 1chronicles 1chron 1chr|2 Paralipomenon 2chronicles 2chron 2chr|1 Esdras ezra|2 Esdras nehemiah neh|Tobias tobit tobias tob|Judith judith|Esther esther
Job job|Psalms ps psalm psalms psalam|Proverbs prov proverbs|Ecclesiastes eccl ecclesiastes qoheleth|Canticle_of_Canticles song songofsongs songofsolomon canticle|Wisdom wisdom wis|Ecclesiasticus sirach sir ecclesiasticus|Isaias isaiah isa is isaias izaija|Jeremias jeremiah jer jeremias|Lamentations lam lamentations|Baruch baruch|Ezechiel ezekiel ezek ezechiel|Daniel daniel dan
Osee hosea hos osee|Joel joel|Amos amos|Abdias obadiah|Jonas jonah jonas|Micheas micah|Nahum nahum|Habacuc habakkuk|Sophonias zephaniah|Aggeus haggai|Zacharias zechariah zech|Malachias malachi mal|1 Machabees 1maccabees 1macc|2 Machabees 2maccabees 2macc
Matthew matthew matt mt matej|Mark mark mk marko|Luke luke lk luka|John john jn ivan|Acts acts djela|Romans romans rom rimljanima|1 Corinthians 1corinthians 1cor|2 Corinthians 2corinthians 2cor|Galatians galatians gal|Ephesians ephesians eph|Philippians philippians phil|Colossians colossians col|1 Thessalonians 1thessalonians 1thess|2 Thessalonians 2thessalonians 2thess|1 Timothy 1timothy 1tim|2 Timothy 2timothy 2tim|Titus titus|Philemon philemon|Hebrews hebrews heb|James james jas jakov|1 Peter 1peter 1pet|2 Peter 2peter 2pet|1 John 1john 1jn|2 John 2john 2jn|3 John 3john 3jn|Jude jude|Apocalypse revelation rev apocalypse otkrivenje`
  .split(/[|\n]/).flatMap((l) => { const m = l.match(/^((?:\d )?[A-Z]\w+) (.+)$/); return m[2].split(" ").map((a) => [a, m[1].replace(/_/g, " ")]); }));

export function bibleRef(t) {
  const m = t.trim().toLowerCase().replace(/\./g, " ").match(/^([123]?\s*[a-z ]+?)\s*(\d{1,3})(?:\s*[:,]\s*(\d{1,3})(?:\s*[-–]\s*\d{1,3})?)?$/); if (!m) return null;
  const book = N[m[1].replace(/\s+/g, "")]; if (!book) return null;
  let chapter = +m[2], note = null;
  if (book === "Psalms" && chapter >= 10 && chapter <= 147) {         // the Douay follows the Vulgate numbering
    const c = chapter, to = c <= 10 ? 9 : c <= 113 ? c - 1 : c <= 115 ? 113 : c === 116 ? 114 : c - 1;
    note = [`Psalm ${c} in modern Bibles is Psalm ${to} in this one.`, `Psalam ${c} u današnjim Biblijama ovdje je Psalam ${to}.`]; chapter = to;
  }
  return { book, chapter, verse: +m[3] || null, note };
}
