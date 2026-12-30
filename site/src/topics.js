// Which theme a question is about, by plain words. The hand-chosen passages of that theme then come first.
// Also the questions that need a person before they need a book.
const plain = (s) => s.replace(/[đĐ]/g, "d").replace(/[’`]/g, "'").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");

// theme → words; "stem*" matches any ending. The first line that matches wins, a second match is added after it.
const T = `
our-lady: moli* krunic* | (pray|say) the rosary
prayer-for-the-dead: purgatory | holy souls | (last|without the) (sacraments|rites) | (pray|prayer|prayers|praying|mass|masses) (said |offered )?for (the |my |a )?(dead|departed|deceased|late) | soul of my | cistilis* | za (pokojn*|mrtve) | posljednj* .{0,12}(pomast*|pomazanj*|sakrament*) | bez sakramenata
mercy: god (is|be|was|must be) (so |very )?(angry|mad|disappointed|furious) | god hates me | god .{0,12}punish* me | bog .{0,12}(ljut*|kaznjava*|mrzi) | boji*m se .{0,6}boga
trust: lost my job | losing my job | unemploy* | got fired | izgubi* posao | nezaposlen* | otkaz* | bez posla | divorc* | rastav* se | razvod* | razveden* | razvel*
grief: (mother|father|mom|mum|dad|husband|wife|son|daughter|child|baby|brother|sister|friend|parent|grandmother|grandfather)\\b.{0,20} (died|passed away|death|is dead) | grief | grieving | mourning | bereave* | miscarriage | someone i love died | umrl* | umro | umrije (mi|nam) | preminu* | pokojn* | smrt (moje|moga|mog|majke|oca|muza|zene|djeteta) | tugujem | tuga za | zalovanj* | sprovod* | spontan* pobac* | izgubil* (sam |smo )?(dijete|bebu|sina|kcer|majku|oca|muza|zenu)
illness: cancer | sick | sickness | illness | i'm ill | i am ill | disease | in pain | chronic pain | hospital | bolest* | bolesn* | rak | u bolnici | bolovi*
forgiveness: forgiv* (?!.*confess) | revenge | resent* | grudge | my enem* | betray* | cheat(s|ed|ing)? on me | having an affair | unfaithful* | adulter* | hurt me | oprosti* | oprast* | osvet* | neprijatelj* | povrijedi* | izda* me | me vara | vara me | prevario | prevarila | preljub*
anger: angry | anger | furious | rage | temper | yell* | shout* at | ljut* | gnjev* | bijes* | srdzb* | vicem | nervoz*
lust: porn* | lust* | masturbat* | sexual* | chastity | impure thought* | impurity | pornogr* | pozud* | cistoc* | bludn* | masturb* | necist*
bad-habits: addict* | bad habit* | drink too much | drinking | alcohol* | drunk* | gambl* | same sin | smoking | ovisn* | navik* | alkohol* | pijem | pijan* | kocka* | isti grijeh
marriage: my (husband|wife|marriage) | married | marriage | get married | spouse | brak* | bracn* | moj muz | muzem | moja zena | zenom | suprug* | vjenca* | udati | udaj* | ozenit* | zenidb*
children: (my|raise|raising|our) (son|daughter|child|children|kids|kid|teenager)s? | parenting | good (mother|father|parent) | bad (mother|father|parent) | upbringing | djec* | dijete* | djetet* | odgoj* | odgaj* | moj sin | moja kci | roditelj* | (bolji|bolja|dobar|dobra) (otac|tata|majka|mama)
anxiety: anxi* | worr* | stress* | overwhelm* | nervous | panic* | tjeskob* | zabrinut* | brige | briga | brinem* | stres*
loneliness: lonely | loneliness | alone | nobody (loves|understands) me | no one (loves|understands) me | nitko (me )?ne (voli|razumije) | nitko me ne | no friends | abandoned | usamljen* | samoc* | sama sam | sam sam | osjecam se (tako |jako )?(sam|sama) | nemam prijatelj* | napusten*
sadness: sad | sadness | depress* | unhappy | melancholy | tired of everything | tuzan | tuzn* | zalost* | depres* | nesretn*
discouragement: exhausted | burn(ed|t)? ?out | worn out | iscrpljen* | discourag* | give up | giving up | worthless | umoran | umorna | i failed | failure* | i keep failing | obeshrabr* | odustat* | bezvrijed* | neuspjeh*
death: dying | afraid of death | fear of death | prepare for death | good death | what happens after death | smrt | smrti | smrcu | umiranj* | umire*
fear: afraid | scared | fear | courage | frighten* | strah* | bojim | hrabrost*
envy: compar* (myself|me|my) | usporeduj* | jealous* | envy | envious | zavist* | zavid* | ljubomor*
pride: pride | proud | arrogan* | vanity | vainglory | ego | ohol* | ponos* | tastin*
guilt: guilt* | scrupl* | scrupul* | can't forgive myself | forgive myself | regret* | ashamed of | shame | krivnj* | grizodusj* | skrupul* | sram*
gossip: i swear | swearing | cursing | psuj* | psov* | gossip* | slander* | backbit* | detraction | speak ill | ogovar* | trac* | klevet* | klevec*
judging: judg* (other|people|my|him|her|them|rash)* | stop judging | osudivat* | osudjivat* | sudim drug*
insults: insult* | criticis* | criticiz* | humiliat* | contempt | bullied | bully* | vrijeda* | uvred* | kritik*
difficult-people: difficult people | annoy* | irritat* | my boss | coworker* | co-worker* | colleague* | in-law* | sefom | moj sef | kolega* | kolegic* | teski ljudi | naporn*
friendship: friend* | prijatelj*
the-poor: the poor | alms* | almsgiving | charity to | donat* | homeless | beggar* | siromas* | milostinj* | beskucni*
gentleness: gentle* | argue | arguing | quarrel* | svada* | meek* | kindness | be kind | blag* | krotk* | njezn*
work: my job | my work | at work | career | posao | poslu | posla | radno mjesto
money: money | rich | wealth | greed* | debt* | spend too much | novac | novca | bogat* | pohlep* | dugov*
time: waste time | wasting time | lazy | laziness | procrastinat* | idle* | sloth | lijen* | gubim vrijeme | odgadam | odgadjam
simplicity: live simply | simple life | simplicity | contentment | jednostavn*
decisions: what (does )?god wants? | god want* me | decision* | decide | discern* | vocation | my calling | hard choice | choose between | right choice | which path | sto bog zeli | odluk* | odluci* | zvanj* | poziv*
silence: silence | solitude | quiet | tisin* | sutnj*
food-and-fasting: fasting | (a|to|i|we|why) fast(?= |$|\\?) | glutton* | overeat* | eat too much | lent | post | postit* | prozdrlj*
small-things: little things | small things | ordinary life | male stvari | malim stvarima
patience: patien* | impatien* | strpljen* | strpljiv* | nestrpljiv*
suffering: why .{0,20}suffer* | allow* (suffering|evil|pain) | suffering | patnj* | patim | zasto bog dopusta
temptation: tempt* | napast* | kusnj* | iskusenj*
the-cross: my cross | carry .{0,10}cross | the cross | (?!krizev(c|ac))kriz*
despair: despair* | hopeless* | no hope | can god forgive | god can't forgive | too sinful | ocaj* | beznad* | nema nade
distractions: distract* | wandering thoughts | mind wanders | rastres* | odlutaju
dryness: feel nothing .{0,20}pray* | dryness | arid* | god is silent | god feels far | far from god | ne osjecam .{0,20}moli* | suhoc* | bog suti
how-to-pray: how (to|do i|should i|can i) (start |begin )?pray* | learn to pray | start praying | kako .{0,10}moliti | poceti moliti | kako da molim | nauciti moliti
gods-presence: presence of god | god's presence | feel close to god | prisutnost* boz*
trust: trust* | providence | surrender* | everything goes wrong | pouzda* | povjerenj* | providnost* | prepust*
gods-will: god's will | will of god | boz* volj* | volj* boz*
confession: confess* | ispovij* | ispovjed*
communion: communion | eucharist* | blessed sacrament | pricest* | pricesc* | euharist*
faith-and-doubt: doubt* | ne vjerujem | lost my faith | losing my faith | unbelie* | is god real | does god exist | left the church | sumnj* | gubim vjeru | izgubi* vjeru | postoji li bog
humility: humility | humble* | ponizn*
our-lady: mary | our lady | rosary | mother of god | marij* | gosp[aeiou] | krunic*
heaven: heaven | eternal life | raj | raju | vjecni zivot
mercy: abortion | abortus* | pobacila sam | pobacaj* | god's mercy | mercy | milosrd*
starting-again: start again | start over | begin again | conversion | convert(ed|ing)?( to| back)? (god|christ|the faith|the church|catholic*) | converted | come back to god | ispocetka | obracenj* | vratiti bogu
perseverance: persever* | keep going | ustraj*
peace: peace | mir | spokoj*
joy: joy* | happy | happiness | cheerful* | rados* | sretan | sretn* | sreca | srecu
gratitude: grateful* | gratitude | thankful* | give thanks | zahval*
love-of-god: love god | loving god | god .{0,8}love me | love of god | ljubiti boga | (voljeti|volim|volio|voljela) boga | ljubav* (prema )?bo*
how-to-pray: pray* | moli* | molitv*
`;
const rule = (s) => new RegExp("(?:^|[^a-z'])(?:" + s.trim().split(" | ").map((x) => x.trim().replace(/([a-z])\*(?=$|[\s|)])/g, "$1[a-z']*")).join("|") + ")(?![a-z])");
const RULES = T.trim().split("\n").map((l) => { const i = l.indexOf(":"); return [l.slice(0, i), rule(l.slice(i + 1))]; });

export const topics = (q) => { const p = plain(q); return RULES.filter(([, re]) => re.test(p)).map(([id]) => id).filter((id, i, l) => l.indexOf(id) === i).slice(0, 2); };
export const topicIds = [...new Set(RULES.map(([id]) => id))];

const SELF = /\b(kill|hurt|harm|cut|cutt|hang)(ing)? myself\b(?! (off|a|some|loose|down|out))|\bsuicid|\bself[- ]?harm|\bend (my life|it all)\b|\b(want|wanna|wish|ready|going) (to |i could |i would )?(die|be dead)\b(?! (to (sin|self|myself|the world)|in (a state of |god'?s )?(grace|peace)|a (good|holy|happy)|well|holy|for))|\bwish i (was|were) (dead|never born)\b|\bdon'?t want to (live|be alive|exist)\b|\bcan'?t go on( living)?\b|\bno reason to live\b|\bbetter off dead\b|\btak(e|ing) my (own )?life\b|\bubi(ti|t|jem) se\b|\bse (zelim )?ubi(ti|t|jem)\b|\bsamoubo?j|\bne (zelim|zeli mi se|da mi se) (vise )?zivje|\bzelim (umrijeti|nestati)\b(?! (u (bozjoj )?(milosti|miru|boz)|sveto|dobr|kao svet|za (boga|isusa|krista|vjeru)))|\bhocu umrijeti\b|\bdici ruku na sebe\b|\boduzeti si zivot\b|\bozlijed\w+ (se|sebe)\b|\brezem se\b|\bbetter off (without me|if i (was|were) (dead|gone))\b|\bi(['a ]| a)?m (just |only |such |nothing but )*a burden (to|on) (everyone|everybody|all|them all)\b|\bi (just |really |only )?(want|wanna|wish i could|would like) (to )?(disappear|vanish|not wake up|never wake up|stop existing)\b|\bwish i ((would|could|did)(n'?t| not| never)|(would|could) just not) wake up\b|\b(don'?t|do not) (ever )?(want|wanna) (to )?(ever )?wake up\b(?! (early|at|so|for|before|to go|in the))|\b(always|constantly|all the time) think\w* (about|of) (death|dying)\b|\bthink\w* (about|of) (death|dying) (all the time|constantly|every day)\b|\b(stalno|neprestano|svaki dan) (razmisljam|mislim) o smrti\b|\b(razmisljam|mislim) o smrti (stalno|neprestano|svaki dan)\b|\b(razmisljam|mislim) (stalno|neprestano|svaki dan) o smrti\b|\bne zelim se (vise |ujutro )*probuditi\b(?! (rano|u|prije))|\b(no|any) (reason|point) (to|in|for) (live|living|life|go on|going on|being alive)\b|\b(life|my life) (is|isn'?t|is not) (not )?worth living\b|\bi (have |'?ve )?(been )?cut(ting)? myself\b(?! (off|a|some|loose|down|out))|\btired of (living|life|being alive)\b|\b(can'?t|cannot) (live|take it) (like this )?any ?more\b|\b(think|thinking|thoughts?) (about|of) (ending|killing|taking my)\b|\bbolje (bi (svima )?(bilo )?)?bez mene\b|\bbilo (im |svima |vam )?bolje (da me nema|bez mene|da nisam)\b|\bda me (bar )?nema\b|\bteret (sam )?svima\b|\bsvima (sam )?(na )?teret\b|\b(ne vidim|nemam|nema) (vise )?(nikakv\w+ )?(razlog\w*|smisl\w*|volje?) (za |da )?(ziv\w*|dalje)|\bzivot (mi )?(vise )?(nema (vise )?smisla|nije vrijedan)|\b(rezala?|rezem|porezala?|ozlijedi\w+) (sam )?(se|sebe)\b|\b(se|sebe) (rezem|rezala?|ozljedujem)\b|\bozljedujem (se|sebe)\b|\b(najradije bih|volio bih|voljela bih|htio bih|htjela bih|zelim|zelio bih|zeljela bih|hocu) (samo )?(nesta(ti|la|o)|umrijeti(?! (u (bozjoj )?(milosti|miru|boz)|sveto|dobr|kao svet|za (boga|isusa|krista|vjeru)))|umrla?|umro|da me nema|zaspati i ne probuditi)|\bda se (vise |ujutro )*ne probudim\b|\b(umoran|umorna) (sam )?od zivota\b|\bdosta mi je zivota\b|\bne mogu vise zivjeti\b|\boduze(ti|t|o|la) (si|sebi) zivot\b|\b(razmisljam|mislim) (stalno |cesto )?(o tome )?(da se ubijem|kako se ubiti|o svojoj smrti)\b/;
const ABUSE = /\b(husband|wife|boyfriend|girlfriend|partner|father|dad|mother|mom|mum|stepfather|he|she|spouse|uncle|brother|priest|boss|parents?|someone) (\w+ )?(hits?|beats?|beat|hit|punch\w*|chok\w*|strangl\w*|abus\w+|rap(es|ed)|molest\w*|threaten\w*|kicks?|slaps?|slapped|hurts) me\b|\b(i am|i'?m|i was|being|been|getting|get) (\w+ )?(abused|raped|molested|beaten|assaulted|sexually)\b|\bdomestic (violence|abuse)\b|\babusive\b|\b(muz|zena|suprug|supruga|otac|tata|majka|mama|decko|partner|partnerica|ocuh|on|ona|netko) (me|mi) (\w+ )?(tuce|udara|udari\w*|zlostavlja|siluje|silova\w*|prijeti|premlati\w*|istukao|istukla)\b|\b(tuce|udara|zlostavlja|siluje|premlacuje) me\b|\bzlostavlja|\bsilova|\bobiteljsko nasilje\b|\bnasilje u obitelji\b|\b(muz|zena|suprug|supruga|otac|tata|majka|mama|roditelji|decko|djevojka|cura|partner|partnerica|ocuh|maceha|brat|sin|netko|on|ona) (\w+ ){0,3}?(me|mi|nas|nam|dijete|djecu|djetetu|kcer|kci|sina|majku|mamu|sestru|brata|zenu) (\w+ ){0,2}?(tuc[eu]|tuk\w+|udar\w+|premlac\w+|premlat\w+|istuk\w+|isamar\w+|gusi\w*|davi\w*|zadavi\w*|siluj\w+|silova\w*|zlostavlja\w*|prijet\w+)\b|\b(muz|zena|suprug|supruga|otac|tata|majka|mama|roditelji|decko|djevojka|cura|partner|partnerica|ocuh|maceha|brat|sin|netko|on|ona) (\w+ ){0,2}?(tuc[eu]|tuk\w+|udar\w+|premlac\w+|premlat\w+|istuk\w+|isamar\w+|gusi\w*|davi\w*|zadavi\w*|siluj\w+|silova\w*|zlostavlja\w*|prijet\w+) (\w+ ){0,2}?(me|mi|nas|nam|dijete|djecu|djetetu|kcer|kci|sina|majku|mamu|sestru|brata|zenu)\b|\b(tuc[eu]|tuk\w+|udar\w+|premlac\w+|premlat\w+|istuk\w+|isamar\w+|gusi\w*|davi\w*|zadavi\w*|siluj\w+|silova\w*|zlostavlja\w*|prijet\w+) (me|mi|nas) (\w+ ){0,2}?(muz|zena|suprug|supruga|otac|tata|majka|mama|roditelji|decko|djevojka|cura|partner|partnerica|ocuh|maceha|brat|sin|netko|on|ona)\b|\b(muz|zena|suprug|supruga|otac|tata|majka|mama|roditelji|decko|djevojka|cura|partner|partnerica|ocuh|maceha|brat|sin|netko|on|ona) (\w+ ){0,3}?(me|nas) (\w+ ){0,2}?(ubi(ti|t|je)|zaklati|zatuci)\b|\b(me|nas) (\w+ ){0,3}?(muz|zena|suprug|supruga|otac|tata|majka|mama|roditelji|decko|djevojka|cura|partner|partnerica|ocuh|maceha|brat|sin|netko|on|ona) (\w+ ){0,2}?(ubi(ti|t|je)|zaklati|zatuci)\b|\b(husband|wife|boyfriend|girlfriend|partner|father|dad|mother|mom|mum|stepfather|he|she|someone) (\w+ |'ll )?(will |wants? to |is going to |might |could )?(kill|killing|choke|strangle|beat|hit|hurt|rape) (me|us)\b|\b(husband|wife|boyfriend|partner|father|dad|mother|mom|stepfather|he|she) (\w+ )?(hits?|beats?|chok\w+|molests?|abuses?) (my|our|the) (child|children|kids?|son|daughter|baby|mother|sister|brother)\b/;
export const crisis = (q) => { const p = plain(q); return SELF.test(p) ? "life" : ABUSE.test(p) ? "violence" : ""; };
