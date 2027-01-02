// Bridges between how people ask today and how these books speak.
//   MODERN – today's English words → the words the old translations use
//   HR     – Croatian word stems → English search words (used for the question only; quotations are never translated)
import { terms, isStop, stem, rawWords } from "./text.js?b99b4096da";

const table = (s) => s.trim().split("\n").flatMap((l) => l.split("|")).map((x) => x.trim()).filter(Boolean).map((x) => x.split(":").map((y) => y.trim()));

const MODERN = new Map(table(`
kid:child|kids:children|teenager:youth children|teenagers:youth children|mom:mother|mum:mother|dad:father|parenting:children parents bring up
job:work labour employment|boss:master superior|career:employment calling|workplace:labour work|coworker:neighbour|coworkers:neighbour|colleague:neighbour|colleagues:neighbour|unemployed:poverty want providence
stress:trouble anxiety cares|stressed:troubled anxious cares|overwhelmed:troubled burdened cares|burnout:weary weariness labour|exhausted:weary weariness|tired:weary weariness|busy:occupations business
depressed:sadness dejection sorrow|depression:sadness dejection sorrow|depressing:sadness sorrow|sad:sadness sorrow|sadness:sorrow|unhappy:sadness sorrow|lonely:solitude alone forsaken|loneliness:solitude alone forsaken
anxiety:anxious solicitude cares|anxious:anxiety solicitude|worry:anxiety solicitude|worried:anxious solicitude|worries:anxiety solicitude cares|worrying:anxiety solicitude|panic:fear trouble|scared:fear afraid|afraid:fear
grief:mourning death sorrow|grieving:mourning death sorrow|loss:mourning|bereavement:mourning death|died:death departed|funeral:burial death departed|miscarriage:infants death children
angry:anger wrath|anger:wrath|mad:anger|furious:anger wrath|rage:anger wrath|irritated:anger impatience|annoying:patience bear faults|annoyed:patience impatience|temper:anger meekness
porn:lust impurity chastity|pornography:lust impurity chastity|masturbation:impurity chastity lust|sex:chastity lust flesh|sexual:chastity lust flesh|lust:concupiscence impurity
addiction:evil habit custom|addicted:evil habit slave|alcohol:drunkenness wine|alcoholic:drunkenness|drinking:drunkenness wine|drunk:drunkenness|gambling:dice gaming|phone:idleness distractions time|internet:curiosity distractions|social media:vainglory curiosity
gossip:detraction backbiting slander tongue|gossiping:detraction backbiting|slander:detraction calumny|lying:lies falsehood|liar:lie lying
jealous:envy jealousy|jealousy:envy|envious:envy|proud:pride|arrogant:pride|ego:pride self-love|selfish:self-love|narcissist:pride|humble:humility|greedy:avarice covetousness|greed:avarice covetousness|money:riches wealth|rich:riches|debt:poverty riches|poor:poverty
lazy:sloth idleness|laziness:sloth idleness|procrastination:sloth delay|procrastinate:sloth delay|discipline:mortification|motivation:zeal fervour|focus:recollection attention|distracted:distractions attention|distraction:distractions wandering thoughts
marriage:husband wife matrimony|married:husband wife|spouse:husband wife|divorce:husband wife separation|relationship:friendship love|dating:chastity marriage|girlfriend:chastity marriage|boyfriend:chastity marriage|friend:friendship|friends:friendship|breakup:love affliction
forgive:pardon injuries enemies|forgiveness:pardon mercy|forgiving:pardon injuries|betrayed:injuries betrayal friend|bullied:insults injuries|insulted:insults injuries contempt|criticism:reproof censure contempt|criticized:reproof censure|revenge:vengeance injuries|enemy:enemies
sick:sickness infirmity|illness:sickness infirmity|ill:sickness infirmity|cancer:sickness suffering|disease:sickness|pain:suffering|suffer:suffering affliction|old:aged|aging:aged
confession:penance absolution sins|confess:confession penance|mass:sacrifice altar|communion:eucharist sacrament|eucharist:sacrament body blood|rosary:hail mary|adoration:blessed sacrament|fasting:fast abstinence|pray:prayer|praying:prayer|meditate:meditation|meditation:mental prayer
dryness:aridity desolation|boring:weariness tepidity|bored:weariness|lukewarm:tepidity tepid|scruples:scrupulous conscience|scrupulosity:scruples scrupulous|guilt:remorse conscience|guilty:remorse conscience|ashamed:shame|shame:confusion
god's will:divine will|calling:vocation|vocation:state of life calling|discernment:discern counsel|decision:counsel deliberation choose|decide:counsel choose|purpose:end created|meaning:end created|future:providence morrow|trust:confidence|control:resignation providence|surrender:abandonment resignation
doubt:faith doubts|doubts:faith|atheist:unbeliever faith|believe:faith|suicide:despair|suicidal:despair hope|hopeless:despair hope|despair:hope|failure:falls courage|failed:falls courage|discouraged:discouragement courage|give up:perseverance discouragement|perseverance:persevere
happy:happiness joy|happiness:beatitude joy|gratitude:thanksgiving|grateful:thanksgiving gratitude|thankful:thanksgiving|kindness:charity meekness|kind:charity meekness|gentle:meekness gentleness|racism:neighbour hatred|justice:just|abortion:infants murder|war:peace enemies|politics:rulers kings
muslim:mahometans mussulmans mohammedans|muslims:mahometans mussulmans mohammedans|islam:mahometans mohammedans mahometanism|freemason:freemasonry|freemasons:freemasonry
swearing:oaths swear blaspheme cursing profane|swear:oaths blaspheme cursing profane|cursing:blaspheme profane oaths|impure:impurity chastity lust temptations|worthless:dignity precious value|cheating:adultery unfaithful|cheated:adultery unfaithful|affair:adultery|adultery:unfaithful husband wife|drugs:drunkenness habit prodigal|gay:sodom chastity lust|inheritance:covetousness divide|honour:devotion veneration|honor:devotion veneration
afterlife:eternal life|heaven:paradise eternal|hell:eternal punishment|purgatory:departed prayers|devil:demons satan|demon:demons devil|demons:devil|angel:angels|temptation:tempted|tempted:temptation|habit:custom|clothes:apparel dress|makeup:adornment|makeup:adorning|food:gluttony meats|overeating:gluttony|eating:gluttony|sleep:sleep
`));

const HR = table(`
ljut:angry anger|gnjev:anger wrath|srdzb:anger|bijes:anger wrath|zivc:anger impatience|nerv:anger impatience|strpljen:patience|strpljiv:patience|nestrplj:impatience patience|krotk:meekness|blag:gentle meekness|njezn:gentle
tjesk:anxiety fear|zabrin:anxious cares|brig:cares anxiety|brin:anxious cares|stres:trouble anxiety|strah:fear|boji:fear|bojim:fear afraid|plas:fear|nemir:trouble unrest|mir:peace|spoko:peace tranquillity|sigurn:security confidence|preoptere:burdened weary|umor:weary weariness|iscrplj:weary weariness
tug:sadness sorrow|tuz:sadness sorrow|zalos:sorrow sadness|zaljen:mourning sorrow|zalov:mourning death|depres:sadness dejection|ocaj:despair|ocaja:despair|beznad:despair hope|nad:hope|ufanj:hope confidence|utjeh:consolation comfort|utjes:consolation comfort|plac:weeping tears|suz:tears weeping|samoc:loneliness solitude|usaml:lonely solitude forsaken|napust:forsaken abandoned|ostavlj:forsaken
smrtn:mortal|smrt:death|umrl:died death departed|umr:die death|umir:dying death|pokoj:departed dead|sprovod:burial death|vjecn:eternal|raj:heaven paradise|neb:heaven|pak:hell|cistilis:purgatory|sud:judgment|usudi:dare|uskrs:resurrection easter|uskrsn:resurrection|bozic:nativity christmas|korizm:lent fasting|dosasc:advent
bolj:better|najbolj:best|bolest:sickness suffering|bolesn:sick sickness|boles:sickness|bol:pain suffering|patnj:suffering|pati:suffering|patim:suffering|trplj:suffering patience|kriz:cross|zdrav:health|star:old age|starost:old age|rak:sickness suffering|ozdrav:healing|lijec:healing physician
molitv:prayer|moli:pray prayer|molim:pray prayer|krunic:rosary mary|rozarij:rosary mary|meditac:meditation prayer|razmatr:meditation|sabran:recollection|rastres:distractions prayer|suho:dryness aridity|suhoc:dryness aridity|tisin:silence|sutnj:silence|sut:silence|klanj:adoration worship|slav:glory praise|hval:thanksgiving praise|zahval:gratitude thanksgiving|blagoslov:blessing
grijeh:sin|grijes:sin|gresn:sinner|grjes:sin|ispovij:confession|ispovjed:confession|ispovje:confession|pokor:penance|pokaj:repentance contrition|kaj:repentance contrition|obrac:conversion|obrat:conversion|oprost:forgiveness pardon|oprast:forgive pardon|oprosti:forgive|milosrd:mercy|milost:grace|kriv:guilt fault|krivn:guilt remorse|savjest:conscience|skrupul:scruples conscience|sram:shame|stid:shame
napas:temptation|kusnj:temptation trial|isku:temptation|djav:devil demons|vrag:devil|sotona:satan devil|demon:demons devil|zlo:evil|zla:evil|zlob:malice|navik:habit custom|ovisn:evil habit slave|alkohol:drunkenness wine|pij:drunkenness|pijan:drunkenness|kock:gaming dice|pornogr:lust impurity|pozud:lust concupiscence|bludn:lust fornication|necis:impurity|cistoc:chastity purity|cist:pure purity|seks:chastity lust|tijel:body
ponos:pride|ohol:pride|bahat:pride arrogance|tast:vainglory vanity|umislj:pride|poniz:humility humble|skrom:modesty humility|sebic:self-love selfish|zavis:envy|zavid:envy|ljubomor:jealousy envy|usporedj:envy compare|skrt:avarice|pohlep:avarice covetousness|nova:money riches|bogatas:rich riches|bogatst:riches wealth|bogat:rich riches|siromas:poor poverty|siromast:poverty|dug:debt|milostinj:almsgiving alms|dijel:share|dar:gift|darez:generosity alms
lijen:sloth laziness idleness|odgad:delay sloth|vrijem:time|vreme:time|posao:work labour|posl:work labour|radit:work labour|rad:work labour|radim:work labour|sef:master superior|kolege:neighbour|kolega:neighbour|nezaposl:poverty providence|skol:learning study|ispit:study trial|uci:study learning|uceni:study learning
ljubav:love charity|ljubi:love|ljubit:love|volje:will|volja:will|volju:will|voljet:love|volim:love|voli:love|bliznj:neighbour|prijatelj:friend friendship|neprijatelj:enemies|susjed:neighbour|mrzi:hatred|mrznj:hatred|osvet:revenge vengeance|uvrij:insults injuries|uvred:insults injuries|povrij:injuries wronged offended|povred:injuries wronged|nepravd:injustice injuries|pravd:justice|pravedn:just righteous|izda:betrayal friend|posvad:quarrel strife|svad:quarrel strife|svaj:quarrel strife|ogovar:detraction backbiting slander|tracev:detraction gossip|klevet:slander calumny|jezik:tongue|govor:speech tongue|laz:lies lying|istin:truth
brak:marriage husband wife|bracn:marriage husband wife|muz:husband|zena:wife woman|zeni:wife|zenom:wife|suprug:husband wife|razvod:husband wife separation|obitelj:family household|djec:children|dijete:child|djetet:child|kcer:daughter|kci:daughter|roditelj:parents|majk:mother|mam:mother|otac:father|oca:father|ocem:father|tata:father|odgoj:bring up children education|odgaj:bring up children|brat:brother|sestr:sister|trudn:mother child|pobac:infants murder|djevic:virginity virgin|mladost:youth|mlad:youth young
vjer:faith|vjeru:faith believe|nevjer:unbelief faith|sumnj:doubt faith|povjer:trust confidence|pouzd:trust confidence|uzda:trust confidence|predan:abandonment surrender|predat:abandonment surrender|prepust:abandonment surrender|providnost:providence|buducn:future providence|sutra:morrow|odluk:decision counsel|odluc:decision counsel|izbor:choice|zvanj:vocation calling|poziv:vocation calling|poslanj:mission vocation|smisao:end purpose created|smisl:end purpose created|svrh:end purpose|razluc:discernment|razbor:prudence|mudr:wisdom|savjet:counsel
bog:god|boz:god divine|isus:jesus|krist:christ|gospodin:lord|marij:mary|gosp:mary our lady|duh sveti:holy ghost|duh:spirit|duhov:spiritual|dus:soul|srce:heart|srca:heart|srcu:heart|andel:angels|andjel:angels|svet:holy saints|svec:saints|svetost:holiness perfection|savrsen:perfection|krepost:virtue|vrlin:virtue|euharist:eucharist sacrament|pricest:communion sacrament|pricesc:communion|misl:thoughts|misao:thoughts|mis:mass sacrifice|misa:mass sacrifice|crkv:church|svecen:priest|krsten:baptism|krst:baptism|sakrament:sacrament|pism:scripture|bibli:scripture
boriti:fight resist|borim:fight resist|borb:combat fight|dovolj:enough|pobozn:devout devotion|prisustv:assist|necist:impurity unclean|rados:joy|radost:joy|sretn:happiness joy|sreca:happiness|srecu:happiness|srece:happiness|zadovolj:contentment|jednostavn:simplicity|post:fasting abstinence|postim:fasting|proze:gluttony|hran:food gluttony|jed:eating gluttony|odric:self-denial detachment|zrtv:sacrifice|mrtvlj:mortification|navezan:attachment detachment|odvoj:detachment|slobod:freedom liberty
obeshrab:discouragement courage|hrabr:courage|snag:strength|slab:weakness infirmity|slabost:weakness|neuspj:failure falls courage|uspjeh:success prosperity|uspje:success|pad:fall falls|padam:fall falls|pada:falls|odusta:perseverance discouragement|ustraj:perseverance|ustraja:perseverance|zapoc:begin|ispocetk:begin again|pocet:begin|revn:zeal fervour|zar:zeal fervour|mlak:tepidity lukewarm|mlitav:tepidity|dosad:weariness tepidity
kritik:reproof censure|osudi:judging condemn|osudj:judging condemn neighbour|sudi:judging|prosud:judge|ispravlj:correct reproof|poslus:obedience|rat:war peace|vlast:rulers authority|zakon:law|svijet:world|svijeta:world|zivot:life|zivje:live life|zivi:live life|priroda:creation nature|stvor:creation created|san:sleep|spava:sleep|noc:night|jutr:morning|vecer:evening|dan:day
`).map(([k, v]) => [k, v]).sort((a, b) => b[0].length - a[0].length);

const HR_STOP = new Set(("i a u o s sa na za od do iz po ne ni li se si sam smo ste su je bi bih bio bila biti ja ti on ona mi vi oni me mene meni mnom te tebe tebi ga mu joj ih im nam nas vas vam moj moja moje mojeg mojem mojim mojoj moji  jedan jedna jedno jednog jednu dobro " +
  "moju mojih svoj svoja svoje svojim svoju svojeg tvoj tvoja nas nasa kako sto sta zasto kad kada gdje koji koja koje tko da ili ali jer ako dok vec jos samo sve svi sav sva mogu moze mogla mogao moram mora trebam treba zelim zelis hocu necu " +
  "imam imas onome onima onoga  ima nemam nema osjecam osjecati osjecaj reci rekli kazu kaze pred kroz prema nakon prije bez uz protiv tijekom vise previse jako puno malo ovo to taj ta tu ovaj ova ono onaj sta nista nesto netko nekoga nekome covjek ljudi ljude ljudima mi").split(" "));

const HR_ONLY = new Set("da li je sam se su mi ne za kako zasto sto kada kad gdje tko koji koja koje moj moja moje moze mogu mogao smijem trebam treba trebao imam nemam ima nema biti bio bila smo jesam jesi nisam nije nego ili ako vise uvijek nikad sve svoj svoje svoga nam vam mu joj ih od do pri kod bez prema zbog bitno dobro lose".split(" "));
const plain = (s) => s.replace(/[đĐ]/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function croatian(q) {
  const ws = plain(q).match(/[a-z]+/g) || [], out = [], other = []; let known = 0, stop = 0;
  for (const w of ws) {
    if (HR_STOP.has(w)) { stop++; continue; }
    const hit = HR.find(([k]) => (k.length <= 3 ? w.startsWith(k) && w.length <= k.length + 3 : w.startsWith(k)));
    if (hit) { known++; out.push(...hit[1].split(" ")); } else other.push(w);
  }
  return { ws, out, other, known, stop };
}

// hint: the visitor reads the site in Croatian, so a single word such as "mir" can be taken as Croatian.
export function isCroatian(q, hint = false) {
  if (/[čćšžđ]/i.test(q)) return true;
  const c = croatian(q), en = (q.toLowerCase().match(/[a-z]+/g) || []).filter((w) => isStop(w) && !["i", "a", "me", "do", "on", "to", "o", "so", "bi"].includes(w)).length;
  if (en === 0 && c.ws.filter((w) => HR_ONLY.has(w)).length > (hint ? 0 : 1)) return true;
  return c.known > 0 && (hint || c.stop > 0) && en === 0 && (c.stop + c.known) / c.ws.length > 0.6 && !c.ws.some((w) => MODERN.has(w));
}

// words that carry a sentence but say nothing of what is asked: they count little, and a passage need not hold them
const LIGHT = new Set("cope coping deal dealing handle handling stop start quit find finding know need keep keeps get getting going go goes try trying make happen happens feel feeling want help tell exist exists improve overcome learn become manage".split(" ").map(stem));

// Question → { weights: term → weight for the word index, text: English wording for the meaning search }
export function expand(q, hint = false) {
  const weights = new Map(), add = (w, x) => { for (const t of terms(w)) if (!(weights.get(t) >= x)) weights.set(t, x); };
  let text = q.trim(); const hr = isCroatian(q, hint);
  let sure = false; if (hr) { const c = croatian(q); sure = c.known > 1; add(c.other.join(" "), 1); text = [...new Set(c.known ? c.out : c.other)].join(" "); }      // an unknown word may be a name
  add(text, 1);
  const extra = [], groups = new Map([...weights.keys()].map((t) => [t, []]));      // each word asked, with the words that may stand for it
  for (const w of new Set(rawWords(text))) { const m = MODERN.get(w); if (m) { const own = terms(w)[0]; if (groups.has(own)) groups.get(own).push(...terms(m)); add(m, 0.45); extra.push(m); } }
  if ([...groups.keys()].some((t) => !LIGHT.has(t))) for (const t of [...groups.keys()]) if (LIGHT.has(t)) { groups.delete(t); weights.set(t, 0.4); }
  return { weights, text, extra: extra.join(" "), foreign: hr, sure, groups: [...groups].map(([t, l]) => [t, ...l]) };
}
export { stem };
