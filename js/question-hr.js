// A question put to the Croatian books.
//   OLD     – today's words → the words the old books use
//             ("!": the word asked means something else there, so the other words stand in its place)
//   ENGLISH – an English question is looked up by its Croatian words (the quotations are never translated, only the question's words are)
//   letters – people often type without č, ć, š, ž, đ: the library's own words tell where they belong
import { terms, words, stem, fold, isStop } from "./croatian.js?b99b4096da";
import { isStop as englishStop, rawWords, stem as englishStem } from "./text.js?b99b4096da";

const table = (s) => s.trim().split(/[\n|]/).map((x) => x.trim()).filter(Boolean).map((x) => x.split(":").map((y) => y.trim()));

const OLD = new Map(table(`
promijeniti:!obraćenje popravak život pokajanje|promijenim:!obraćenje popravak život pokajanje|djeca:dijete čedo roditelji|dijete:djeca čedo roditelji|brak:ženidba bračni supružnici|vara:!preljub nevjera vjernost ženidba|prevario:preljub nevjera ženidba|prevarila:preljub nevjera ženidba|prevara:!preljub nevjera lagati|ljubavnica:preljub bludnost|ljubavnik:preljub bludnost|nevjera:preljub bračna|nevjeran:preljub nevjera
gubitak:!smrt izgubiti žalost pokojnik|izgubiti:izgubljen gubitak smrt|izgubio:gubitak smrt žalost|izgubila:gubitak smrt žalost|bezvrijedan:vrijednost duša malodušnost malen|bezvrijedno:vrijednost duša malodušnost malen|vrijedim:vrijednost duša|nevoljen:ljubav božja samoća|odbačen:zapušten ostavljen utjeha
zadužen:dug vjerovnik siromaštvo|kredit:dug vjerovnik|nasljedstvo:baština ostavština oporuka parnica|nasljedstva:baština ostavština oporuka parnica|oporuka:baština nasljedstvo|nasljedstvu:baština ostavština oporuka parnica
izdržati:strpljivost ustrpljivost trpjeti podnositi|podnijeti:strpljivost ustrpljivost trpjeti|podnositi:trpjeti strpljivost|zlo:zla nevolja patnja trpljenje|alkoholičar:pijanac pijanstvo|piti:piće pijanstvo|pijan:pijanstvo|kladiti:igra lakomost|ukrasti:krađa krasti tuđe|krađa:krasti tuđe
depresiju:žalost potištenost tuga|samoubojstvo:ubiti život očaj samoubojica|ubiti:ubojstvo život|abortus:nerođeno dijete ubojstvo|pobačaj:nerođeno dijete ubojstvo|kontracepcija:ženidba djeca porod|homoseksualnost:bludnost sodomski
tjeskoba:briga zabrinutost nemir skrb|zabrinut:briga skrb|brinuti:briga skrb|stres:briga nemir muka|panika:strah nemir|depresija:žalost potištenost tuga|depresivan:žalost potištenost|tuga:žalost|tužan:žalost žalostan|nesretan:žalost nesreća|usamljen:samoća osamljen ostavljen|usamljenost:samoća|sam:samoća
ljut:srdžba gnjev|ljutnja:srdžba gnjev|bijes:srdžba gnjev|bijesan:srdžba gnjev|nervozan:nestrpljivost srdžba|živčan:nestrpljivost srdžba|vičem:srdžba blagost|svađa:prepirka mir|svađati:prepirka mir
oprostiti:oproštenje uvrjeda neprijatelj|oprost:oproštenje uvrjeda|osveta:neprijatelj uvrjeda|povrijediti:uvrjeda nepravda|izdati:uvrjeda nepravda|prevariti:nevjera brak|vrijeđati:uvrjeda pogrda
pornografija:bludnost nečistoća požuda|porno:bludnost nečistoća požuda|masturbacija:nečistoća bludnost|seks:bludnost čistoća|požuda:pohota bludnost nečistoća|predbračni:čistoća brak bludnost
ovisnost:navika zla strast|ovisan:navika strast|alkohol:pijanstvo piće|alkoholizam:pijanstvo|pijem:pijanstvo piće|pušenje:navika|kockanje:igra navika|kocka:igra|mobitel:rastresenost dokolica vrijeme|internet:radoznalost dokolica
ogovaranje:kleveta jezik govor|ogovarati:kleveta jezik|tračanje:ogovaranje kleveta jezik|trač:ogovaranje kleveta|psovanje:psovka kletva|psujem:psovka kletva|laž:lagati istina|lažem:laž istina
ljubomora:zavist|ljubomoran:zavist|zavidan:zavist nenavist|ohol:oholost ponos taština|ego:samoljublje oholost|sebičan:samoljublje|sebičnost:samoljublje|taština:slava oholost|pohlepa:lakomost škrtost|škrt:škrtost lakomost|novac:bogatstvo blago|dug:vjerovnik zajam siromaštvo|dugovi:vjerovnik zajam siromaštvo
lijen:lijenost dokolica|lijenost:nemar dokolica|odgađati:odgoda sutra vrijeme|motivacija:revnost gorljivost|volja:volja|koncentracija:sabranost pažnja|rastresen:rastresenost misli pažnja|rastresenost:misli sabranost
susjed:bližnji|susjeda:bližnji|susjedi:bližnji|živce:strpljivost srdžba ustrpljivost|živcira:strpljivost srdžba ustrpljivost|smeta:strpljivost ustrpljivost|tvrdoglav:tvrdoglavost poslušnost|sluša:poslušnost posluh|slušati:poslušnost posluh|gledam:pogled radoznalost|spavati:san počinak
posao:rad zvanje služba|otkaz:siromaštvo providnost nevolja|nezaposlen:siromaštvo providnost|šef:gospodar poglavar|kolega:bližnji|karijera:zvanje rad
muž:brak supruga ženidba|žena:brak suprug ženidba|suprug:brak žena|supruga:brak muž|razvod:brak rastava|rastava:brak|nedjelja:svetkovina posao raditi|cura:čistoća djevojka|vjenčanje:ženidba brak|obitelj:roditelji djeca kuća
odgoj:odgajati djeca roditelji uzgoj|odgajati:odgoj uzgoj djeca|tinejdžer:mladić mladež|klinci:djeca|beba:dijete
umro:smrt pokojnik|umrla:smrt pokojnik|preminuo:smrt pokojnik|žalovanje:smrt žalost pokojnik|sprovod:smrt grob|pobačaj:dijete nevino smrt|sahrana:grob smrt
bolest:bolesnik bol trpljenje|bolestan:bolest bolesnik|rak:bolest trpljenje|bolnica:bolesnik|bol:trpljenje muka|patnja:trpljenje muka križ|patiti:trpljenje muka|trpjeti:trpljenje strpljivost
grižnja:savjest grijeh|krivnja:savjest grijeh kajanje|sram:stid|skrupule:savjest tjeskoba|savjest:savjest
ispovijed:ispovjednik pokora grijeh|ispovjediti:ispovijed grijeh|misa:žrtva oltar|pričest:sakramenat tijelo|euharistija:sakramenat pričest|krunica:ružarij marija|klanjanje:sakramenat|post:postiti|meditacija:razmatranje|razmišljanje:razmatranje
suhoća:suša bez utjehe pobožnost|dosadno:mlakost suhoća|dosada:mlakost lijenost|mlakost:mlak nemar
sumnja:vjera|ateist:nevjernik vjera|vjerovati:vjera|očaj:očajanje ufanje|beznadno:očajanje ufanje|nada:ufanje|nadati:ufanje|odustati:ustrajnost klonuti|obeshrabren:malodušnost ustrajnost|obeshrabrenost:malodušnost|neuspjeh:pad ustrajnost|umoran:klonuti malodušnost
povjerenje:ufanje pouzdanje|pouzdanje:ufanje|predanje:volja božja|providnost:promisao providnost|budućnost:briga sutra providnost|odluka:savjet izbor zvanje|odlučiti:savjet izbor|poziv:zvanje|zvanje:stalež
sreća:blaženstvo radost|sretan:blaženstvo radost|radost:veselje|zahvalnost:zahvaliti harnost|zahvalan:harnost|ljubaznost:blagost ljubav|mir:pokoj|strpljenje:strpljivost ustrpljivost|strpljiv:strpljivost ustrpljivost|nestrpljiv:nestrpljivost strpljivost
napast:kušnja iskušenje|iskušenje:napast kušnja|kušnja:napast|ponizan:poniznost|poniznost:poniženje|raj:nebo blaženstvo|nebo:raj|čistilište:duše|đavao:sotona napast|sotona:đavao
židov:žudije jevreji|židovi:žudije jevreji|židovima:žudije jevreji|židove:žudije jevreji|židova:žudije jevreji|musliman:muhamedanci turci|muslimani:muhamedanci turci|muslimanima:muhamedanci turci|muslimane:muhamedanci turci|islam:muhamedanci turci|jerihonski:jeriho jerihon jeriko|jerihon:jeriho jeriko|islamu:muhamedanci turci|pravoslavci:raskolnici grčki|pravoslavni:raskolnici grčki|pravoslavcima:raskolnici grčki|pravoslavnima:raskolnici grčki|masoni:slobodni zidari framasuni|mason:slobodni zidari framasuni|masonima:slobodni zidari framasuni|komunizam:socijalizam|komunizmu:socijalizam|komunisti:socijalizam|komunistima:socijalizam|ateisti:bezbožnici bezvjerci|ateistima:bezbožnici bezvjerci|hereza:krivovjerje|herezi:krivovjerje|heretici:krivovjerci|hereticima:krivovjerci|protestanti:krivovjerci luterani|protestantima:krivovjerci luterani
`));

const ENGLISH = new Map(table(`
forgive:oprostiti neprijatelju|forgiving:oprostiti|forgiveness:oproštenje|angry:srdžba gnjev|anger:srdžba gnjev|mad:srdžba|temper:srdžba blagost|yell:srdžba|worry:briga tjeskoba|worried:briga tjeskoba|worrying:briga tjeskoba|anxiety:briga tjeskoba nemir|anxious:briga tjeskoba nemir|stress:briga nemir|afraid:strah bojati se|fear:strah|scared:strah
death:smrt|die:umrijeti smrt|died:umro smrt pokojnik|dying:umiranje smrt|dead:pokojni mrtvi|grief:žalost za pokojnikom|grieving:žalost za pokojnikom|funeral:smrt grob|mother:majka|father:otac|husband:muž suprug|wife:žena supruga|son:sin|daughter:kći|child:dijete|children:djeca|kids:djeca|parents:roditelji|parent:roditelji|family:obitelj|brother:brat|sister:sestra|baby:dijete|raise:odgojiti|bring:odgojiti|friend:prijatelj|friends:prijatelji|friendship:prijateljstvo|neighbor:bližnji|neighbour:bližnji|enemy:neprijatelj|enemies:neprijatelji|people:ljudi|someone:bližnji
marriage:brak ženidba|married:brak|divorce:brak rastava|love:ljubav|lonely:samoća|loneliness:samoća|alone:samoća|sad:žalost tuga|sadness:žalost tuga|depressed:žalost potištenost|depression:žalost potištenost|unhappy:žalost|discouraged:malodušnost klonuti|despair:očajanje|hopeless:očajanje|hope:ufanje nada|tired:umoran klonuti|failure:pad ustrajnost|suffering:trpljenje patnja|suffer:trpjeti|pain:bol trpljenje|sick:bolest bolesnik|sickness:bolest|illness:bolest|cancer:bolest|cross:križ
prayer:molitva|pray:moliti molitva|praying:moliti molitva|distracted:rastresenost u molitvi|distractions:rastresenost u molitvi|distraction:rastresenost|dryness:suhoća u molitvi|dry:suhoća|nothing:suhoća|meditation:razmatranje|rosary:krunica|mary:Marija|lady:Gospa Marija|mass:sveta misa|communion:sveta pričest|eucharist:presveti oltarski sakramenat|confession:ispovijed|confess:ispovjediti grijehe|priest:svećenik|church:crkva|bible:Sveto pismo|fasting:post|fast:post
sin:grijeh|sins:grijesi|sinner:grešnik|temptation:napast|temptations:napasti|tempted:napast|lust:bludnost požuda|porn:bludnost nečistoća|pornography:bludnost nečistoća|masturbation:nečistoća|chastity:čistoća|impure:nečistoća|sex:bludnost čistoća|habit:navika|habits:navike|addiction:zla navika|addicted:zla navika|drinking:pijanstvo|alcohol:pijanstvo|drunk:pijanstvo|gambling:igra navika|conscience:savjest|guilt:savjest krivnja|guilty:savjest krivnja|shame:stid|scruples:tjeskobna savjest|repent:kajanje pokora|repentance:pokora kajanje|conversion:obraćenje|start:početi
pride:oholost|proud:ohol oholost|humility:poniznost|humble:ponizan poniznost|vanity:taština|envy:zavist|jealous:zavist|jealousy:zavist|greed:lakomost|money:novac bogatstvo|rich:bogatstvo|poor:siromasi|alms:milostinja|charity:ljubav milosrđe|gossip:ogovaranje|lying:laž|lie:laž|swearing:psovka|judge:suditi bližnjega|judging:suditi bližnjega|insult:uvrjeda|insulted:uvrjeda|hurt:uvrjeda|criticism:prijekor|patience:strpljivost|patient:strpljivost|gentle:blagost|gentleness:blagost|kind:blagost|kindness:blagost|work:rad posao|job:posao rad|lazy:lijenost|laziness:lijenost|time:vrijeme|wasting:gubiti|waste:gubiti|silence:šutnja|simple:jednostavnost|obedience:posluh|eating:jelo umjerenost|gluttony:neumjerenost u jelu
god:Bog|god's:Božji|lord:Gospodin|jesus:Isus|christ:Krist|spirit:Duh Sveti|will:volja|trust:pouzdanje ufanje|providence:providnost|faith:vjera|believe:vjerovati|doubt:sumnja vjera|doubts:sumnja vjera|mercy:milosrđe|grace:milost|soul:duša|heart:srce|life:život|live:živjeti|heaven:nebo raj|hell:pakao|purgatory:čistilište|judgment:sud|devil:đavao|angel:anđeo|angels:anđeli|saint:svetac|saints:sveci|holy:svet|holiness:svetost|peace:mir|joy:radost|happy:sreća radost|happiness:sreća blaženstvo|gratitude:zahvalnost|thankful:zahvalnost|decision:odluka savjet|decide:odluka savjet|vocation:zvanje|calling:zvanje|purpose:svrha|future:budućnost|world:svijet|truth:istina|perseverance:ustrajnost|resurrection:uskrsnuće|passion:muka Isusova|angry:srdžba`));

// č, š, ž… mean Croatian; words that exist in both languages decide nothing. hint: the visitor comes from the English books.
const BOTH = new Set("a i o u do on to me ti bi he so us od no as im in up it at an am or mi sin sad son mad time post most more tu ne da ni si".split(" "));
export function isEnglish(q, hint = false) {
  if (/[čćšžđ]/i.test(q)) return false;
  const w = rawWords(q), own = w.filter((x) => !BOTH.has(x)); if (!own.length) return hint && w.some((x) => ENGLISH.has(x));
  const known = own.filter((x) => ENGLISH.has(x) || englishStop(x)).length;
  return known > 0 && !own.some((x) => !ENGLISH.has(x) && isStop(x)) && known >= own.length / 3;
}

let letters = new Map();                                      // "cistoca" → "čistoća", from the words of the library
export const setLetters = (list) => { letters = new Map(list.filter(Boolean).map((w) => [bare(w), w])); for (const k of OLD.keys()) if (bare(k) !== k && !letters.has(bare(k))) letters.set(bare(k), k); for (const x of ["i", "a", "e", "ima", "ka", "ke"]) letters.set("zidov" + x, "židov" + x); };      // typed without marks, "zidovi" is seldom about walls: both words are looked for (TWO)
const TWO = /(?:^|[^\p{L}])zidov(i|a|e|ima)(?!\p{L})/giu;
const bare = (w) => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
const spell = (q) => (/[čćšžđ]/i.test(q) ? q : q.replace(/[a-z]+/gi, (w) => { const x = letters.get(w.toLowerCase()) || letters.get(w.toLowerCase().replace(/dj/g, "d")); return x ? (w[0] !== w[0].toLowerCase() ? x[0].toUpperCase() + x.slice(1) : x) : w; }));

const PHRASE = [[/\bdečk/, "mladić čistoća ženidba"], [/(id|ić|iš|dolaz|hod)\S*.*\bcrkvu\b/, "misa nedjelja vjera"], [/(gubit|izgubi|umr)\S*.*(djetet|sin|kćer|beb)/, "smrt djeteta roditelji utjeha"], [/zašto.*(zl[oa]|patnj|nevolj)|(dopušta|dozvoljava|pušta).*(zl[oa]|patnj)/, "Bog dopušta nevolje providnost"], [/ne (mogu|spavam).*spava|nesanic/, "san počinak briga"], [/(sve|drug)\S* vjer|izvan crkve/, "krivovjerci spasenje prava Crkva"], [/(ne slaž|svađ|posvađ)\S*/, "sloga nesloga"]];      // words that mean something together
// words that carry a sentence but say nothing of what is asked: they count little, and a passage need not hold them
const LIGHT = new Set("nositi nosim nosi idem idu idi išao išla ići prestati prestanem prestane postoji postojati postoje događa događati dogodi dogoditi početi početak počnem mogu trebati ponašati ponašam postupiti postupati uspjeti uspijevam raditi radim napraviti pokušati pokušavam znam znati saznati riješiti riješim shvatiti reći pitanje pomoći pomozi pomoć daje dati dobiti dobijem postati postanem popraviti pobijediti prevladati prepoznati naći nađem naučiti izbjeći svladati".split(" ").map(stem));
const BY_STEM = new Map([...OLD].map(([k, v]) => [stem(k), v]));
export function expand(q, hint = false) {
  const weights = new Map(), add = (w, x) => { for (const t of terms(w)) if (!(weights.get(t) >= x)) weights.set(t, x); };
  const foreign = isEnglish(q, hint); let text = q.trim(), sure = false;
  if (foreign) {
    const w = rawWords(q), hit = w.map((x) => ENGLISH.get(x) || (englishStop(x) ? "" : [...ENGLISH].find(([k]) => k.length > 3 && englishStem(k) === englishStem(x))?.[1] || "")).filter(Boolean);
    sure = hit.length > 1; text = [...new Set(hit)].join(", "); if (!hit.length) { text = q.trim(); }
  } else text = spell(text);
  add(text.replace(/(^|\s)misl(im|imo|iš|ite|iti|e)(?=\s+o\s)/giu, " "), 1);      // "što da mislimo o …" asks about the thing, not about thinking
  if (!weights.size && !foreign) for (const w of text.toLowerCase().match(/\p{L}+/gu) || []) if (OLD.has(w)) add(OLD.get(w), 1);      // "Nada" alone is hope, not the small word of "nada mnom"
  if (!foreign && !/[čćšžđ]/i.test(q)) for (const m of q.matchAll(TWO)) add(m[0], 0.7);
  for (const [re, w] of PHRASE) if (!foreign && re.test(text.toLowerCase())) add(w, 0.6);
  for (const t of [...weights.keys()]) if (BY_STEM.get(t)?.startsWith("!")) { add(BY_STEM.get(t), 0.9); weights.set(t, 0.2); }
  const said = [...weights.keys()].filter((t) => weights.get(t) === 1 || weights.get(t) === 0.2), heavy = said.filter((t) => !LIGHT.has(t)); if (heavy.length) for (const t of said) if (LIGHT.has(t)) weights.set(t, 0.3);
  const groups = (heavy.length ? heavy : said).map((t) => [t, ...terms(BY_STEM.get(t) || "")]);      // each word asked, with the words that may stand for it
  for (const t of [...weights.keys()]) { const m = BY_STEM.get(t); if (m) add(m, 0.45); }
  return { weights, text, foreign, sure, groups };
}
export { terms, fold };
