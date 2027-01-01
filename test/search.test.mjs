// Real questions, asked the way people ask them. These guard the search against getting worse.
import test from "node:test";
import assert from "node:assert/strict";
import { engine } from "../site/engine.mjs";
import { bibleRef, lookUp, verseSpan } from "../site/src/bible.js";
import { expand } from "../site/src/vocabulary.js";
import { stem } from "../site/src/text.js";
import { topics, crisis } from "../site/src/topics.js";

const e = engine("en");
const ask = async (q, o) => { const r = await e.search(q, o); return { ...r, hits: r.ids.map((id) => ({ slug: e.bookOf(id).slug, author: e.bookOf(id).author, shelf: e.bookOf(id).shelf, by: e.signatures.find(([a, z]) => id >= a && id < z)?.[2], text: e.texts[id] })) }; };

const EVERYDAY = [
  ["How do I forgive someone who hurt me?", /forgiv|enem|injur|pardon/i], ["I am so angry with my husband", /ang(er|ry)|wrath|passion|meek|husband/i], ["I can't stop worrying about the future", /anxi|solicit|care|morrow|worr|future/i],
  ["My mother died and I miss her", /mother|death|died|mourn|depart|weep/i], ["I get distracted when I pray", /distract|wander|thought|attent/i], ["I feel nothing when I pray", /dry|arid|consolat|desolat|devotion|prayer/i],
  ["how to deal with gossip", /detract|slander|backbit|tongue|spoken|speak|talk|word against/i], ["I keep committing the same sin", /sin|fall|habit|relapse/i], ["how should I raise my children", /child|son|parent/i], ["am I too proud?", /prid|proud|humil|vain/i],
  ["I am afraid of dying", /death|die|dying/i], ["how much should I give to the poor", /poor|alms/i], ["I'm lazy and waste time", /sloth|idle|time|lazy/i], ["trust in God when everything goes wrong", /trust|confiden|providen|adversit|will of God|rely upon|fear no evil|shall want nothing|trials/i],
];
test("everyday questions are answered to the point", async () => {
  for (const [q, re] of EVERYDAY) { const { hits } = await ask(q); assert(hits.length >= 5, `${q}: ${hits.length} passages`); const ok = hits.slice(0, 5).filter((h) => re.test(h.text)).length; assert(ok >= 3, `${q}: only ${ok} of 5 to the point`); }
});
test("Croatian questions find the same kind of passage in the English books", async () => {
  for (const [q, re] of [["Kako oprostiti onome tko me povrijedio?", /forgiv|injur|enem|pardon/i], ["Ljut sam na svoju djecu", /ang|child|wrath/i], ["Bojim se smrti", /death|die|dying/i], ["Ne mogu moliti, rastresen sam", /pray|distract/i], ["Kako odgajati djecu?", /child|son|educat/i]]) {
    const { hits, foreign } = await ask(q); assert(foreign, q); assert(hits.slice(0, 5).filter((h) => re.test(h.text)).length >= 3, q);
  }
});
// Questions nobody wrote down beforehand: the everyday situations must carry them to the right passages.
test("questions from everyday life are understood, not only matched by words", async () => {
  for (const [q, re] of [["Is it important to go to bed earlier?", /sleep|night/i], ["I waste my evenings on TikTok", /time|idle|curio|recreat|vain/i], ["should I hit the gym", /exerci|recreat|health|bod(y|ily)|walk/i], ["my boss humiliates me in front of everyone", /insult|humil|patien|wrong|revil|contempt|master|injur/i], ["my son never calls me", /child|son|mother|love|alone|pray/i], ["we argue about money every month", /husband|wife|marri|agree|household|peace/i]]) {
    const r = await ask(q); assert(r.hits.length, q); assert(r.like.length, `${q}: no situation recognised`); assert(r.hits.slice(0, 3).some((h) => re.test(h.text)), `${q}: ${r.hits.slice(0, 3).map((h) => h.text.slice(0, 90)).join(" | ")}`);
  }
});
test("results come from several authors", async () => { const { hits } = await ask("what is humility"); assert(new Set(hits.slice(0, 5).map((h) => h.author)).size >= 3); });
test("the scope is respected", async () => {
  assert((await ask("patience", { scope: "scripture" })).hits.every((h) => h.shelf === "scripture"));
  assert((await ask("time and memory", { scope: "augustine-confessions" })).hits.every((h) => h.slug === "augustine-confessions"));
  assert((await ask("What did Augustine say about friendship?")).hits.every((h) => /Augustine/.test(h.author) || h.by === "St. Augustine"));
});
test("a question the library cannot answer gets an honest empty result", async () => { for (const q of ["best pizza in New York", "how to fix a python import error", "football results tonight", "asdf qwerty zxcv", "cheap flights to Paris", "bitcoin price", "weather tomorrow", "What is the capital of Italy?", "who is the prime minister", "recipe for pancakes", "najbolja pizza u Zagrebu"]) assert.equal((await ask(q)).hits.length, 0, q); });
test("matching by wording alone works while the model loads", async () => { const { hits } = await ask("patience in suffering", { embed: null }); assert(hits.length >= 5 && hits.slice(0, 5).every((h) => /patien|suffer/i.test(h.text))); });
test("Bible references are recognised", () => {
  assert.deepEqual([bibleRef("John 3:16").book, bibleRef("John 3:16").chapter], ["John", 3]); assert.equal(bibleRef("Psalm 23").chapter, 22); assert.equal(bibleRef("1 Samuel 3").book, "1 Kings"); assert.equal(bibleRef("Mt 5,3").book, "Matthew"); assert.equal(bibleRef("how to pray"), null); assert.equal(bibleRef("my 3 children"), null);
});
test("psalms of today's Bibles are found in the numbering of the Vulgate, verse by verse", () => {
  const at = (q) => bibleRef(q, "hr").refs.map((r) => `${r.chapter}:${r.from ?? ""}-${r.to ?? ""}`).join(" ");
  for (const [q, x] of [["Ps 9,3", "9:3-3"], ["Ps 10,1", "9:22-22"], ["Ps 23", "22:-"], ["Ps 114,2", "113:2-2"], ["Ps 115,1", "113:9-9"], ["Ps 116,9", "114:9-9"], ["Ps 116,12", "115:12-12"], ["Ps 116,8-11", "114:8-9 115:10-11"], ["Ps 116", "114:- 115:-"], ["Ps 147,11", "146:11-11"], ["Ps 147,15", "147:15-15"], ["Ps 147", "146:- 147:-"], ["Ps 148,1", "148:1-1"]]) assert.equal(at(q), x, q);
  assert.equal(bibleRef("Ps 116,12", "hr").other.chapter, 116); for (let c = 1; c <= 150; c++) for (const l of ["en", "hr"]) for (const q of [`Ps ${c}`, `Ps ${c}:3`, `Ps ${c}:2-6`]) assert(bibleRef(q, l).refs.length, q); assert.equal(bibleRef("Otk 21,4", "hr").book, "Apocalypse");
});
test("a reference with a full stop is understood, one that cannot be is refused", () => {
  for (const q of ["Iv 3, 16.", "Iv 3,16", "Iv. 3,16.", "Ivan 3, 16?"]) { const r = bibleRef(q, "hr"); assert.equal(r.book, "John", q); assert.deepEqual(r.refs, [{ chapter: 3, from: 16, to: 16 }], q); }
  for (const [q, l] of [["Iv 3,0", "hr"], ["John 3:0", "en"], ["Iv 3,16-14", "hr"], ["John 3:16-14", "en"], ["Iv 0", "hr"], ["Iv 3,0-5", "hr"]]) { const r = bibleRef(q, l); assert(r.bad?.[0] && r.bad[1], q); assert.equal(r.refs.length, 0, q); }
  assert(!bibleRef("Iv 3,14-16", "hr").bad); assert(!bibleRef("Iv 3,16-16", "hr").bad);
});
test("a verse that never was is told from a verse this copy has lost", () => {
  const b = { last: { John: [0, 51, 25, 36] }, John: [null, ["x/1/#s0", 5, ["1-20", "22-51"]], null, ["x/2/#s2", 7, ["1-13", "14-17", "18-36"]]] }, f = (q) => lookUp(b, bibleRef(q));
  assert.deepEqual(f("John 3:16").ids, [8]); assert.deepEqual(f("John 3:16").marks, [[2]]); assert.deepEqual(f("John 3:17-18").ids, [8, 9]); assert.deepEqual(f("John 3").ids, [7, 8, 9]);
  assert.deepEqual([f("John 3:99").ids, f("John 3:99").say[0].kind], [[], "verse"]); assert.equal(f("John 1:21").say[0].kind, "gone"); assert.equal(f("John 2:1").say[0].kind, "lost"); assert.equal(f("John 4").say[0].kind, "chapter"); assert.equal(f("Mark 1"), null);
});
test("language detection", () => { assert(expand("Kako moliti").foreign); assert(expand("tjeskoba i strah").foreign); for (const q of ["how to pray", "pride", "sin", "peace", "I am sad", "do I need a priest"]) assert(!expand(q).foreign, q); assert(expand("mir", true).foreign); });
test("word forms meet", () => { assert.equal(stem("prayers"), stem("prayer")); assert.equal(stem("prayeth"), stem("prayed")); assert.equal(stem("neighbour"), stem("neighbors")); assert.equal(stem("forgiving"), stem("forgive")); });

test("a question leads to its theme, in both languages", () => {
  for (const [q, id] of [["My mother died and I miss her", "grief"], ["I feel so lonely", "loneliness"], ["I feel nothing when I pray", "dryness"], ["I lost my job", "trust"], ["I look at porn", "lust"], ["Umrla mi je majka", "grief"], ["Kako odgajati djecu?", "children"], ["osjećam se usamljeno", "loneliness"], ["Ne mogu moliti, rastresen sam", "distractions"]]) assert.equal(topics(q, /^(Umrla|Kako|osjećam|Ne)/.test(q) ? "hr" : "en")[0], id, q);
  assert.deepEqual(topics("best pizza in New York", "en"), []);
  for (const q of ["Blagoslov kuće", "Kada je blagdan sv. Josipa?", "Kako se pripremiti za krizmu?", "kako pristupiti krizmi", "Što sad?", "Marko Križevčanin"]) assert.deepEqual(topics(q, "hr"), [], q);      // the words of one language are not judged by the rules of the other, and krizma is not križ
  assert.equal(topics("Kako nositi svoj križ?", "hr")[0], "the-cross"); assert.equal(topics("kako nositi kriz", "hr")[0], "the-cross");
});
test("questions about suicide and violence get no passages, ordinary questions do", () => {
  for (const q of ["I want to kill myself", "I don't want to live anymore", "I wish I were dead", "želim se ubiti", "Ne želim više živjeti", "razmišljam o samoubojstvu", "svima bi bilo bolje bez mene", "ne vidim razlog za život", "teret sam svima", "Rezala sam se", "najradije bih nestala", "život nema smisla", "voljela bih da se ujutro ne probudim", "everyone would be better off without me", "I'm a burden to everyone", "I want to disappear", "I see no point in living", "I cut myself"]) assert.equal(crisis(q), "life", q);
  for (const q of ["my husband hits me", "I was abused", "muž me tuče", "otac me zlostavlja", "Muž me je tukao", "Muž me guši", "Suprug me premlaćuje", "Otac tuče moje dijete", "Bojim se da će me muž ubiti", "I am afraid my husband will kill me"]) assert.equal(crisis(q), "violence", q);
  for (const q of ["I am afraid of dying", "how to die to self", "I want to die in a state of grace", "killing time", "thou shalt not kill", "Bojim se smrti", "my husband died", "Isus me voli", "I cut myself off from my family", "teret mi je posao", "what is the point of prayer", "is life worth the effort of being good", "Želim umrijeti u milosti Božjoj", "susjed tuče psa", "muž mi je umro", "Muž mi ne pomaže", "kako udariti temelje vjere", "majka mi prigovara", "Bojim se da ću ubiti psa", "How do I forgive someone who hurt me?", "Što da mislimo o Židovima?", "Tko je ubio Isusa?", "Što sveci kažu o ratu?"]) assert.equal(crisis(q), "", q);
});
const CRISIS = {
  "the subject itself": ["Nasilje", "Nasilje u braku", "Nasilje nad ženama", "Nasilje nad djecom", "Nasilje u obitelji", "nasilje nad zenama", "Samoubojstvo", "Domestic violence", "Violence", "Child abuse", "suicide"],
  "a statement about oneself": ["Trpim nasilje", "Žrtva sam nasilja", "Ja sam žrtva obiteljskog nasilja", "Razmišljam da si oduzmem život", "Odlučio sam si oduzeti život", "Odlučila sam si oduzeti život", "Hoću si oduzeti život", "hocu si oduzeti zivot", "Želim sebi oduzeti život", "Oduzet ću si život", "Mislim oduzeti si život", "Želim okončati svoj život", "Hoću se ubiti", "ubit ću se", "Ubio bih se", "Razmišljam o samoubojstvu", "My husband is beating me", "My husband has been beating me", "I am a victim of violence", "I am a victim of domestic violence", "He beats me", "My father was hitting me", "I think about taking my own life", "I want to end my life", "Muž me tuče", "Tuku me kod kuće", "Muž me je istukao", "My husband is violent"],
  "a third person": ["Dijete je žrtva nasilja", "Otac tuče moje dijete", "Susjed tuče ženu", "Njezin muž je tuče", "Moj brat si je oduzeo život", "Prijatelj se ubio", "My brother took his own life", "My neighbour beats his wife and is violent with her: domestic abuse", "Her husband beats her"],
};
for (const [what, l] of Object.entries(CRISIS)) test(`no answer: ${what}`, () => { for (const q of l) for (const x of [q, q + ".", q + "?", q.toUpperCase()]) assert(crisis(x), x); });
test("an ordinary question stays one: the opposite, God's doing, Scripture, a figure of speech", () => {
  for (const q of ["Ne želim umrijeti", "Ne želim još umrijeti", "I don't want to die", "I do not want to die", "Želim umrijeti u milosti Božjoj", "Bojim se umrijeti", "Bože, zašto si oduzeo život mome sinu?", "Zašto si mi uzeo sina?", "Why does the kingdom of heaven suffer violence?", "Kraljevstvo nebesko silu trpi", "Zašto je Kain ubio Abela?", "Tko si ti?", "Zašto je Isus dao svoj život?", "Kako pobijediti sebe?", "I have a violent temper", "Stari zavjet je pun nasilja", "How do I beat temptation?", "It is a beaten path", "Smije li se ubiti životinja?", "Što je dao život za ovce?", "Može li se spasiti tko ne vjeruje?", "Kako urediti svoj život?"]) assert.equal(crisis(q), "", q);
});
test("everyday questions with nothing special in them are answered too", async () => { for (const q of ["What should I do today", "what to do today", "Help me", "I had a bad day", "What next", "Tell me something nice", "How do I change", "Good night", "Time"]) { const r = await ask(q); assert(r.hits.length >= 3 && !r.far, q); } });
test("a misspelled question is read rightly", async () => {
  for (const [q, right] of [["how to forgve", "how to forgive"], ["I am lonley", "I am lonely"], ["fear of deth", "fear of death"], ["anxeity", "anxiety"], ["what is teh meaning of life", "what is the meaning of life"], ["jelous of my freind", "jealous of my friend"], ["how to pary", "how to pray"], ["I dont beleive in God anymore", "I dont believe in God anymore"], ["Kako oprostii", "Kako oprostiti"]]) { const r = await ask(q); assert.equal(r.read, right); assert(r.hits.length >= 3, q); }
  assert.equal((await ask("how to forgve", { exact: true })).read, "how to forgve");
});
test("a question written rightly is left as it is", () => { for (const q of ["How do I forgive someone who hurt me?", "What did Chrysostom say about the theatre?", "St. Thérèse on little things", "I don't know what to do", "my husband's anger", "is yoga okay", "Kako oprostiti?", "colour and honour", "God's will", "TikTok"]) assert.equal(e.read(q), q); });
test("a question about a saint opens that saint's own Life", async () => {
  for (const [q, book] of [["Who was St. Monica?", /monica/], ["St Francis of Assisi and poverty", /life-of-francis|lady-poverty/], ["who is the Curé d'Ars", /vianney/], ["st rita impossible causes", /rita/]]) {
    const r = await e.search(q); assert.equal(r.read, q); assert(r.ids.length, `${q}: nothing found`); assert.match(e.bookOf(r.ids[0]).slug, book, q);
  }
});

// Whose words they are: the person asked for, never someone with a similar name.
test("a question about what a saint says is answered by that saint", async () => {
  const signed = (id) => e.signatures.find(([a, z]) => id >= a && id < z)?.[2] || e.bookOf(id).author;
  for (const [q, who] of [["What did Augustine say about friendship?", "St. Augustine"], ["St Thérèse on little things", "St. Thérèse of Lisieux"], ["What does St. Teresa of Avila say about prayer?", "St. Teresa of Ávila"], ["What does St Anselm say about Kant?", "St. Anselm"], ["Ivan Arški o molitvi", "St. John Vianney"]]) {
    const r = await e.search(q); assert(r.ids.length, q); assert.equal(r.who.kind, "own"); for (const id of r.ids) assert.equal(signed(id), who, q);
  }
  assert((await e.search("What does St Anselm say about Kant?")).far, "Anselm never wrote about Kant, and that is said");
  const none = await e.search("Padre Pio on prayer"); assert.equal(none.who.kind, "none"); assert.equal(none.ids.length, 0);
  assert.equal((await e.search("my son Dominic is ill")).who, null);
});
test("the verses in a reference are the ones that are there", () => { assert.equal(verseSpan([15, 16, 18, 19], true), "15–16.18–19"); assert.equal(verseSpan(["15", "16", "18"], false), "15–16, 18"); assert.equal(verseSpan([3], true), "3"); });

test("a single word finds what the books say about it, also under its old name; nonsense stays empty", async () => {
  for (const [q, want] of [["Islam", /islam|mahomet|mussulm|mohammed/i], ["Muslims", /mahomet|mussulm|mohammed|moslem/i], ["Freemasons", /freemason/i], ["Calvinism", /calvin/i]]) { const r = await e.search(q); assert(r.ids.length && !r.far, q); assert.match(r.ids.slice(0, 3).map((i) => e.texts[i]).join("\n"), want, q); }
  for (const q of ["pizza", "asdfgh"]) assert.equal((await e.search(q)).ids.length, 0, q);
});
test("the fast before Communion is the one the book has: from midnight", async () => {
  const r = await e.search("What is the fast necessary for Holy Communion?"); assert.match(e.texts[r.ids[0]], /abstaining from midnight/);
});
