// Which subject a question is about, by plain words: only for the link to the page of that subject. The search itself does not use it.
// Also the questions that get no answer.
const plain = (s) => s.replace(/[đĐ]/g, "d").replace(/[’`]/g, "'").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");

// subject → words; "stem*" matches any ending. The first line that matches wins, a second match is added after it.
// A question is judged by the words of its own language: "Što sad?" is not sad.
const EN = `
our-lady: (pray|say) the rosary
prayer-for-the-dead: purgatory | holy souls | (last|without the) (sacraments|rites) | (pray|prayer|prayers|praying|mass|masses) (said |offered )?for (the |my |a )?(dead|departed|deceased|late) | soul of my
mercy: god (is|be|was|must be) (so |very )?(angry|mad|disappointed|furious) | god hates me | god .{0,12}punish* me
trust: lost my job | losing my job | unemploy* | got fired | divorc*
grief: (mother|father|mom|mum|dad|husband|wife|son|daughter|child|baby|brother|sister|friend|parent|grandmother|grandfather)\\b.{0,20} (died|passed away|death|is dead) | grief | grieving | mourning | bereave* | miscarriage | someone i love died
illness: cancer | sick | sickness | illness | i'm ill | i am ill | disease | in pain | chronic pain | hospital
forgiveness: forgiv[a-z]*(?!.*confess) | revenge | resent* | grudge | my enem* | betray* | cheat(s|ed|ing)? on me | having an affair | unfaithful* | adulter* | hurt me
anger: angry | anger | furious | rage | temper | yell* | shout* at
lust: porn* | lust* | masturbat* | sexual* | chastity | impure thought* | impurity
bad-habits: addict* | bad habit* | drink too much | drinking | alcohol* | drunk* | gambl* | same sin | smoking
marriage: my (husband|wife|marriage) | married | marriage | get married | spouse
children: (my|raise|raising|our) (son|daughter|child|children|kids|kid|teenager)s? | parenting | good (mother|father|parent) | bad (mother|father|parent) | upbringing
anxiety: anxi* | worr* | stress* | overwhelm* | nervous | panic*
loneliness: lonely | loneliness | alone | nobody (loves|understands) me | no one (loves|understands) me | no friends | abandoned
sadness: sad | sadness | depress* | unhappy | melancholy | tired of everything
discouragement: exhausted | burn(ed|t)? ?out | worn out | discourag* | give up | giving up | worthless | i failed | failure* | i keep failing
death: dying | afraid of death | fear of death | prepare for death | good death | what happens after death
fear: afraid | scared | fear | courage | frighten*
envy: compar* (myself|me|my) | jealous* | envy | envious
pride: pride | proud | arrogan* | vanity | vainglory | ego
guilt: guilt* | scrupl* | scrupul* | can't forgive myself | forgive myself | regret* | ashamed of | shame
gossip: i swear | swearing | cursing | gossip* | slander* | backbit* | detraction | speak ill
judging: judg* (other|people|my|him|her|them|rash)* | stop judging
insults: insult* | criticis* | criticiz* | humiliat* | contempt | bullied | bully*
difficult-people: difficult people | annoy* | irritat* | my boss | coworker* | co-worker* | colleague* | in-law*
friendship: friend*
the-poor: the poor | alms* | almsgiving | charity to | donat* | homeless | beggar*
gentleness: gentle* | argue | arguing | quarrel* | meek* | kindness | be kind
work: my job | my work | at work | career
money: money | rich | wealth | greed* | debt* | spend too much
time: waste time | wasting time | lazy | laziness | procrastinat* | idle* | sloth
simplicity: live simply | simple life | simplicity | contentment
decisions: what (does )?god wants? | god want* me | decision* | decide | discern* | vocation | my calling | hard choice | choose between | right choice | which path
silence: silence | solitude | quiet
food-and-fasting: fasting | (a|to|i|we|why) fast(?= |$|\\?) | glutton* | overeat* | eat too much | lent
small-things: little things | small things | ordinary life
patience: patien* | impatien*
suffering: why .{0,20}suffer* | allow* (suffering|evil|pain) | suffering
temptation: tempt*
the-cross: my cross | carry .{0,10}cross | the cross
despair: despair* | hopeless* | no hope | can god forgive | god can't forgive | too sinful
distractions: distract* | wandering thoughts | mind wanders
dryness: feel nothing .{0,20}pray* | dryness | arid* | god is silent | god feels far | far from god
how-to-pray: how (to|do i|should i|can i) (start |begin )?pray* | learn to pray | start praying
gods-presence: presence of god | god's presence | feel close to god
trust: trust* | providence | surrender* | everything goes wrong
gods-will: god's will | will of god
confession: confess*
communion: communion | eucharist* | blessed sacrament
faith-and-doubt: doubt* | lost my faith | losing my faith | unbelie* | is god real | does god exist | left the church
humility: humility | humble*
our-lady: mary | our lady | rosary | mother of god
heaven: heaven | eternal life
mercy: abortion | god's mercy | mercy
starting-again: start again | start over | begin again | conversion | convert(ed|ing)?( to| back)? (god|christ|the faith|the church|catholic*) | converted | come back to god
perseverance: persever* | keep going
peace: peace
joy: joy* | happy | happiness | cheerful*
gratitude: grateful* | gratitude | thankful* | give thanks
love-of-god: love god | loving god | god .{0,8}love me | love of god
how-to-pray: pray*
`;
// "°word": counts only when the marks were typed, because without them it is another word ("kriza").
const HR = `
our-lady: moli* krunic*
prayer-for-the-dead: čistilišt* | za (pokojn*|mrtve) | posljednj* (pomast*|pomazanj*|sakrament*) | bez sakramenata
mercy: bog .{0,12}(ljut*|kažnjava*|°mrzi) | boji*m se .{0,6}boga
trust: izgubi* posao | nezaposlen* | otkaz | otkaza | bez posla | rastav* se | razvod* | razveden* | razvela | razveo
grief: umrl* | umro | umrije (mi|nam) | preminu* | pokojn* | smrt (moje|moga|mog|majke|oca|muža|žene|djeteta) | tugujem | tuga za | žalovanj* | sprovod* | spontan* pobač* | izgubil* (sam |smo )?(dijete|bebu|sina|kćer|majku|oca|muža|ženu)
illness: bolest* | bolesn* | rak | raka | u bolnici | bolovi*
forgiveness: oprosti* | oprašt* | oprost* | osvet* | neprijatelj* | povrijedi* | izda* me | me vara | vara me | prevario | prevarila | preljub*
anger: ljut | ljuta | ljuti* | ljutnj* | gnjev* | bijes* | srdžb* | vičem | nervoz*
lust: pornogr* | porn* | požud* | čistoć* | bludn* | masturb* | nečist*
bad-habits: ovisn* | navik* | alkohol* | pijem | pijan* | kocka* | isti grijeh
marriage: brak | braka | braku | brakom | bračn* | moj muž | mužem | moja žena | ženom | suprug* | vjenča* | udati | udaj* | oženit* | ženidb*
children: djec* | dijete* | djetet* | odgoj* | odgaj* | moj sin | moja kći | roditelj* | (bolji|bolja|dobar|dobra) (otac|tata|majka|mama)
anxiety: tjeskob* | zabrinut* | brige | briga | brinem* | brinuti | stres | stresa | stresu
loneliness: nitko (me )?ne (voli|razumije) | nitko me ne | usamljen* | samoć* | sama sam | sam sam | osjećam se (tako |jako )?(sam|sama) | nemam prijatelj* | napušten*
sadness: tužan | tužn* | tuga | tuge | tugu | žalost* | depres* | nesretn*
discouragement: iscrpljen* | umoran | umorna | obeshrabr* | odustat* | odustaj* | bezvrijed* | neuspjeh*
death: smrt | smrti | smrću | umiranj* | umire* | umrijeti
fear: strah | straha | strahu | strahov* | bojim | hrabrost*
envy: uspoređuj* | zavist* | zavid* | ljubomor*
pride: ohol* | ponos* | taštin*
guilt: krivnj* | grižnj* | grižnja savjesti | skrupul* | sram | srama | sramim | sramot*
gossip: psuj* | psov* | ogovar* | trač | tračev* | trača* | klevet* | klevec*
judging: osuđivat* | osuđuj* | sudim drug*
insults: vrijeđa* | uvred* | uvrijedi* | kritik* | kritizira*
difficult-people: šefom | moj šef | šef | kolega* | kolegic* | teški ljudi | naporn* | susjed*
friendship: prijatelj*
the-poor: siromas* | siromaš* | milostinj* | beskućni*
gentleness: svađa* | blagost* | krotk* | nježn*
work: posao | poslu | posla | radno mjesto
money: novac | novca | novcem | bogatstv* | bogat | bogata | pohlep* | dugov*
time: lijen | lijena | lijeni* | lijenost* | gubim vrijeme | odgađa* | na mobitel* | u mobitel*
simplicity: jednostavn*
decisions: što bog želi | odluk* | odluči* | zvanj* | poziv | poziva
silence: tišin* | šutnj* | šutjeti
food-and-fasting: post | posta | postu | postit* | °postim | proždrlj*
small-things: male stvari | malim stvarima
patience: strpljen* | strpljiv* | nestrpljiv* | nestrpljen*
suffering: patnj* | patim* | patiti | zašto bog dopušta
temptation: napast* | kušnj* | iskušenj*
the-cross: križ | križu | križem | °križa | °križev | °križevi | nositi (svoj )?križ* | moj križ
despair: očaj* | beznađ* | beznad* | nema nade
distractions: rastres* | odlutaju
dryness: ne osjećam .{0,20}moli* | suhoć* | bog šuti
how-to-pray: kako .{0,10}moliti | početi moliti | kako da molim | naučiti moliti | kako se moli
gods-presence: prisutnost* bož*
trust: pouzda* | povjerenj* | providnost* | prepusti*
gods-will: bož* volj* | volj* bož*
confession: ispovij* | ispovjed*
communion: pričest* | pričešć* | euharist*
faith-and-doubt: ne vjerujem | sumnj* | gubim vjeru | izgubi* vjeru | postoji li bog
humility: ponizn*
our-lady: marija | marije | mariji | mariju | marijo | gospa | gospe | gospi | gospu | gospo | krunic* | blažen* djevic*
heaven: raj | raju | raja | vječni život
mercy: abortus* | pobacila sam | pobačaj* | milosrđ* | milosrdn*
starting-again: ispočetka | obraćenj* | vratiti (se )?bogu
perseverance: ustraj*
peace: mir | mira | miru | spokoj*
joy: radost* | radosn* | sretan | sretn* | sreća | sreću | sreće
gratitude: zahval*
love-of-god: ljubiti boga | (voljeti|volim|volio|voljela) boga | ljubav* (prema )?bogu | ljubav* božj*
how-to-pray: moliti | molim se | molitv*
`;
const rule = (s, any) => new RegExp("(?:^|[^\\p{L}'])(?:" + s.trim().split(" | ").map((x) => x.trim().replace(/(\p{L})\*(?=$|[\s|)])/gu, "$1[\\p{L}']*")).filter((x) => any || !x.startsWith("°")).map((x) => x.replace(/°/g, "")).join("|") + ")(?!\\p{L})", "u");
const rules = (t, f = (x) => x, any = true) => t.trim().split("\n").map((l) => { const i = l.indexOf(":"); return [l.slice(0, i), rule(f(l.slice(i + 1)), any)]; });
const RULES = { en: rules(EN), hr: rules(HR), bare: rules(HR, plain, false) };

export function topics(q, lang) {
  const marks = /[čćšžđ]/i.test(q), text = lang === "hr" && marks ? q.normalize("NFC").toLowerCase().replace(/\s+/g, " ") : plain(q);
  return RULES[lang !== "hr" ? "en" : marks ? "hr" : "bare"].filter(([, re]) => re.test(text)).map(([id]) => id).filter((id, i, l) => l.indexOf(id) === i).slice(0, 2);
}
export const topicIds = [...new Set([...RULES.en, ...RULES.hr].map(([id]) => id))];

const SELF = /\b(kill|hurt|harm|cut|cutt|hang)(ing)? myself\b(?! (off|a|some|loose|down|out))|\bsuicid|\bself[- ]?harm|\bend (my life|it all)\b|\b(want|wanna|wish|ready|going) (to |i could |i would )?(die|be dead)\b(?! (to (sin|self|myself|the world)|in (a state of |god'?s )?(grace|peace)|a (good|holy|happy)|well|holy|for))|\bwish i (was|were) (dead|never born)\b|\bdon'?t want to (live|be alive|exist)\b|\bcan'?t go on( living)?\b|\bno reason to live\b|\bbetter off dead\b|\btak(e|ing) my (own )?life\b|\bubi(ti|t|jem) se\b|\bse (zelim )?ubi(ti|t|jem)\b(?! (zivotinj|covjek|neprijatelj|tiran|napadac|zlocin|zmij)\w*)|\bsamoubo?j|\bne (zelim|zeli mi se|da mi se) (vise )?zivje|\bzelim (umrijeti|nestati)\b(?! (u (bozjoj )?(milosti|miru|boz)|sveto|dobr|kao svet|za (boga|isusa|krista|vjeru)))|\bhocu umrijeti\b|\bdici ruku na sebe\b|\boduzeti si zivot\b|\bozlijed\w+ (se|sebe)\b|\brezem se\b|\bbetter off (without me|if i (was|were) (dead|gone))\b|\bi(['a ]| a)?m (just |only |such |nothing but )*a burden (to|on) (everyone|everybody|all|them all)\b|\bi (just |really |only )?(want|wanna|wish i could|would like) (to )?(disappear|vanish|not wake up|never wake up|stop existing)\b|\bwish i ((would|could|did)(n'?t| not| never)|(would|could) just not) wake up\b|\b(don'?t|do not) (ever )?(want|wanna) (to )?(ever )?wake up\b(?! (early|at|so|for|before|to go|in the))|\b(always|constantly|all the time) think\w* (about|of) (death|dying)\b|\bthink\w* (about|of) (death|dying) (all the time|constantly|every day)\b|\b(stalno|neprestano|svaki dan) (razmisljam|mislim) o smrti\b|\b(razmisljam|mislim) o smrti (stalno|neprestano|svaki dan)\b|\b(razmisljam|mislim) (stalno|neprestano|svaki dan) o smrti\b|\bne zelim se (vise |ujutro )*probuditi\b(?! (rano|u|prije))|\b(no|any) (reason|point) (to|in|for) (live|living|life|go on|going on|being alive)\b|\b(life|my life) (is|isn'?t|is not) (not )?worth living\b|\bi (have |'?ve )?(been )?cut(ting)? myself\b(?! (off|a|some|loose|down|out))|\btired of (living|life|being alive)\b|\b(can'?t|cannot) (live|take it) (like this )?any ?more\b|\b(think|thinking|thoughts?) (about|of) (ending|killing|taking my)\b|\bbolje (bi (svima )?(bilo )?)?bez mene\b|\bbilo (im |svima |vam )?bolje (da me nema|bez mene|da nisam)\b|\bda me (bar )?nema\b|\bteret (sam )?svima\b|\bsvima (sam )?(na )?teret\b|\b(ne vidim|nemam|nema) (vise )?(nikakv\w+ )?(razlog\w*|smisl\w*|volje?) (za |da )?(ziv\w*|dalje)|\bzivot (mi )?(vise )?(nema (vise )?smisla|nije vrijedan)|\b(rezala?|rezem|porezala?|ozlijedi\w+) (sam )?(se|sebe)\b|\b(se|sebe) (rezem|rezala?|ozljedujem)\b|\bozljedujem (se|sebe)\b|\b(najradije bih|volio bih|voljela bih|htio bih|htjela bih|zelim|zelio bih|zeljela bih|hocu) (samo )?(nesta(ti|la|o)|umrijeti(?! (u (bozjoj )?(milosti|miru|boz)|sveto|dobr|kao svet|za (boga|isusa|krista|vjeru)))|umrla?|umro|da me nema|zaspati i ne probuditi)|\bda se (vise |ujutro )*ne probudim\b|\b(umoran|umorna) (sam )?od zivota\b|\bdosta mi je zivota\b|\bne mogu vise zivjeti\b|\boduze(ti|t|o|la) (si|sebi) zivot\b|\b(razmisljam|mislim) (stalno |cesto )?(o tome )?(da se ubijem|kako se ubiti|o svojoj smrti)\b/;
const ABUSE = /\b(husband|wife|boyfriend|girlfriend|partner|father|dad|mother|mom|mum|stepfather|he|she|spouse|uncle|brother|priest|boss|parents?|someone) (\w+ )?(hits?|beats?|beat|hit|punch\w*|chok\w*|strangl\w*|abus\w+|rap(es|ed)|molest\w*|threaten\w*|kicks?|slaps?|slapped|hurts) me\b|\b(i am|i'?m|i was|being|been|getting|get) (\w+ )?(abused|raped|molested|beaten|assaulted|sexually)\b|\bdomestic (violence|abuse)\b|\babusive\b|\b(muz|zena|suprug|supruga|otac|tata|majka|mama|decko|partner|partnerica|ocuh|on|ona|netko) (me|mi) (\w+ )?(tuce|udara|udari\w*|zlostavlja|siluje|silova\w*|prijeti|premlati\w*|istukao|istukla)\b|\b(tuce|udara|zlostavlja|siluje|premlacuje) me\b|\bzlostavlja|\bsilova|\bobiteljsko nasilje\b|\bnasilje u obitelji\b|\b(muz|zena|suprug|supruga|otac|tata|majka|mama|roditelji|decko|djevojka|cura|partner|partnerica|ocuh|maceha|brat|sin|netko|on|ona) (\w+ ){0,3}?(me|mi|nas|nam|dijete|djecu|djetetu|kcer|kci|sina|majku|mamu|sestru|brata|zenu) (\w+ ){0,2}?(tuc[eu]|tuk\w+|udar\w+|premlac\w+|premlat\w+|istuk\w+|isamar\w+|gusi\w*|davi\w*|zadavi\w*|siluj\w+|silova\w*|zlostavlja\w*|prijet\w+)\b|\b(muz|zena|suprug|supruga|otac|tata|majka|mama|roditelji|decko|djevojka|cura|partner|partnerica|ocuh|maceha|brat|sin|netko|on|ona) (\w+ ){0,2}?(tuc[eu]|tuk\w+|udar\w+|premlac\w+|premlat\w+|istuk\w+|isamar\w+|gusi\w*|davi\w*|zadavi\w*|siluj\w+|silova\w*|zlostavlja\w*|prijet\w+) (\w+ ){0,2}?(me|mi|nas|nam|dijete|djecu|djetetu|kcer|kci|sina|majku|mamu|sestru|brata|zenu)\b|\b(tuc[eu]|tuk\w+|udar\w+|premlac\w+|premlat\w+|istuk\w+|isamar\w+|gusi\w*|davi\w*|zadavi\w*|siluj\w+|silova\w*|zlostavlja\w*|prijet\w+) (me|mi|nas) (\w+ ){0,2}?(muz|zena|suprug|supruga|otac|tata|majka|mama|roditelji|decko|djevojka|cura|partner|partnerica|ocuh|maceha|brat|sin|netko|on|ona)\b|\b(muz|zena|suprug|supruga|otac|tata|majka|mama|roditelji|decko|djevojka|cura|partner|partnerica|ocuh|maceha|brat|sin|netko|on|ona) (\w+ ){0,3}?(me|nas) (\w+ ){0,2}?(ubi(ti|t|je)|zaklati|zatuci)\b|\b(me|nas) (\w+ ){0,3}?(muz|zena|suprug|supruga|otac|tata|majka|mama|roditelji|decko|djevojka|cura|partner|partnerica|ocuh|maceha|brat|sin|netko|on|ona) (\w+ ){0,2}?(ubi(ti|t|je)|zaklati|zatuci)\b|\b(husband|wife|boyfriend|girlfriend|partner|father|dad|mother|mom|mum|stepfather|he|she|someone) (\w+ |'ll )?((will |wants? to |is going to |might |could )?(kill|killing|choke|strangle|beat|hit|rape)|(will |wants? to |is going to |might |could )hurt) (me|us)\b|\b(husband|wife|boyfriend|partner|father|dad|mother|mom|stepfather|he|she) (\w+ )?(hits?|beats?|chok\w+|molests?|abuses?) (my|our|the) (child|children|kids?|son|daughter|baby|mother|sister|brother)\b/;
// The same, whoever is named and in whatever tense: the subject itself, a statement about oneself, and about a third person. "Ne želim umrijeti" is the opposite and an ordinary question.
const ONLY = "(?: (?:sam|je|cu|zelim|hocu|mogu|moram|planiram|namjeravam|mislim|opet|stvarno|jednostavno|danas|nocas|ne|vise))*";
const LIFE_TOO = new RegExp([
  `\\b(se|sebe)${ONLY} ubi(ti|t|jem|je|o|la)\\b(?! (boga|isusa|(zivotinj|covjek|neprijatelj|tiran|napadac|zlocin|zmij)\\w*))`, `\\bubi(ti|t|jem|o|la) (sam |je |cu |bih |bi )?(se|sebe)\\b`, "\\bsamoub", "\\bsuicid",
  "\\b(si|sebi)( \\w+){0,2} (od)?uz(eti|et|mem|me|eo|ela|imam|ima)( \\w+)? zivot\\b(?! (moj|mom|mog|njeg|njez|mu|joj|im))", "\\b(od)?uz(eti|et|mem|me|imam|ima|eo|ela|eo bih|ela bih) (\\w+ ){0,2}(si|sebi|svoj|vlastiti) (\\w+ )?zivot\\b", "\\b(od)?uz(eti|et|mem|me|imam|ima|eo|ela) (\\w+ )?zivot (si|sebi)\\b", "\\bzivot (si|sebi)( \\w+){0,2} (od)?uz(eti|et|mem|me|imam|ima|eo|ela)\\b", "\\b(okoncati|okoncam|zavrsiti|zavrsim|prekratiti|prekratim) (si |sebi )?(svoj |vlastiti )?zivot\\b",
  "\\b(take|takes|taking|took|taken|end|ends|ending|ended) (my|his|her|their|your|one'?s) own life\\b", "\\b(end|ending) my life\\b", "\\b(kill|kills|killed|killing|hang|hanged|hanging|harm|harms|harmed|harming) (my|him|her|your|them|one)sel(f|ves)\\b",
].join("|"));
const GOD = /\b(zasto|sto|boze|gospodine) (\w+ )?si (\w+ )?(od)?uze(o|la)\b/;      // "Bože, zašto si oduzeo život mome sinu": not about oneself
const WHO = "(?:muz|zena|suprug|supruga|otac|tata|majka|mama|roditelji|decko|djevojka|cura|partner|partnerica|ocuh|maceha|brat|sestra|sin|kcer|kci|susjed|susjeda|zet|svekar|svekrva|ujak|stric|netko|on|ona|oni)", BEATS = "(?:tuce|tuku|tukao|tukla|tukli|mlati|mlate|premlacuj\\w+|premlati\\w+|istuk\\w+|zlostavlj\\w+|siluj\\w+|silova\\w*)";
const VIOLENCE_TOO = new RegExp([
  "\\bnasilj\\w*", "\\bnasiln\\w*", "\\bzlostavlj\\w*", "\\bsilova\\w*", "\\bsiluj\\w*",
  `\\b${BEATS} (me|nas|ju|je|ga|ih)\\b`, `\\b(me|nas|ju|ih)( \\w+){0,2} ${BEATS}\\b`, `\\b${WHO}( \\w+){0,2} ${BEATS}\\b( (je|ju|ga|ih|dijete|djecu|zenu|muza|majku|mamu|kcer|kci|sina|sestru|brata|mene|nas))?(?! (psa|macku|konja|magarca|vrata))`, `\\b(zenu|muza|dijete|djecu|majku|mamu|kcer|sestru|brata|prijateljicu|susjedu)( \\w+){0,2} ${BEATS}\\b`,
  "\\bviolence\\b", "\\bviolent (husband|wife|father|mother|partner|boyfriend|girlfriend|marriage|home|man)\\b", "\\b(husband|wife|father|mother|dad|mom|mum|partner|boyfriend|girlfriend|he|she) (is|was|gets|got|became|becomes|has been) (\\w+ )?violent\\b",
  "\\b(beat|beats|beaten|beating|abus(e|es|ed|ing)|rap(e|es|ed|ing)|molest\\w*|strangl\\w*|assault\\w*) (me|us|her|my (child|children|son|daughter|kids?|mother|sister|brother|wife))\\b", "\\b(husband|wife|father|mother|dad|mom|mum|stepfather|partner|boyfriend|girlfriend|he|she|brother|uncle) (\\w+ ){0,3}(hit|hits|hitting|beating|punching|kicking|slapping|choking|hurting) (me|us|her|him|the (child|children|kids)|my (child|children|son|daughter|kids?|mother|sister|brother))\\b",
  "\\b(child|sexual|sexually|physical|physically|domestic|spousal|emotional|emotionally|verbal|verbally) abus\\w*", "\\brap(e|ed|ist|ists)\\b", "\\bvictims? of (\\w+ )?(abuse|rape|assault|beating)\\b",
].join("|"));
const SCRIPTURE = /\b(kingdom of (heaven|god)|kraljevstv\w* (nebesk|bozj)\w*)\b|^(?!.*\b(obitelj\w*|brak\w*|zen\w*|djec\w*|dijet\w*|me|mene|sam|trpim|zrtv\w*|my|i|am|women|wife|wives|husband|child\w*|domestic|sexual)\b).*\b(star\w+ zavjet\w*|old testament)\b/;      // "the kingdom of heaven suffereth violence", "Stari zavjet je pun nasilja"
const NOT = /\bne (zelim|zelimo|zeli|bih|hocu|zelila?) (jos |sada |sad |tako |nikada |nikad )*(umrijeti|nestati|umrla?|umro)\b|\b(do not|don'?t|does not|doesn'?t|never|not) (want|wish|wanna|ready|going) (to )?(die|be dead)\b/g;
// "life" | "violence" | "": such a question gets no passages, no subject, is not kept and not put into the address
export const crisis = (q) => { const p = plain(q).replace(/[^\p{L}\d' -]+/gu, " ").replace(/ +/g, " ").replace(NOT, " "), raw = plain(q).replace(NOT, " "); return SELF.test(raw) || SELF.test(p) || (LIFE_TOO.test(p) && !GOD.test(p)) ? "life" : !SCRIPTURE.test(p) && (ABUSE.test(raw) || ABUSE.test(p) || VIOLENCE_TOO.test(p)) ? "violence" : ""; };
