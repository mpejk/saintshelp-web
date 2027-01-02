// Who is meant when a question names someone. Every person has one mark (id), so that St. Augustine is never Augustin Ilg, and St. Thérèse never St. Teresa.
//   by     – how this person's own words are signed, in either edition (exactly)
//   about  – books about this person
//   word   – the name as it stands in the text of other books, [English, Croatian]: used when there is nothing by or about the person
// The first person that matches is taken, so the longer names come first.
const L = "(^|[^\\p{L}])", R = "(?!\\p{L})", SV = "(?:st|saint|sv|svet\\p{L}*)\\.? ", ST = "(?:(?:st|ss|saint|bl|blessed|ven|sv|svet\\p{L}*|bla[zž]en\\p{L}*)\\.? )*";
const P = (id, name, re, by = "", about = "", word = "") => ({ id, name: name.split(" | "), re: new RegExp(L + "(" + ST + "(?:" + re.replaceAll("{SV}", SV) + "))" + R, "iu"), by: by.split(" | ").filter(Boolean), about: about.split(" ").filter(Boolean), word: word.split(" | ") });

export const PEOPLE = [
  P("mother-teresa", "Mother Teresa | Majka Terezija", "mother teresa|(teresa|terezij\\p{L}*) (of calcutta|(od|iz) (kalkut|calcut)\\p{L}*)|majk\\p{L}* terezij\\p{L}*"),
  P("therese", "St. Thérèse of Lisieux | Sv. Terezija od Djeteta Isusa", "th[eé]r[eèé]se( (of lisieux|of the child jesus|martin))?|(the )?little flower|teresa of (lisieux|the child jesus)|mal\\p{L}* (sv\\p{L}*\\.? )?terezij\\p{L}*|terezij\\p{L}* (iz )?(lisieux|lizje|lisje)\\p{L}*|terezij\\p{L}* (od )?(malog(a)? isus\\p{L}*|(djeteta|diteta|deteta) isusa)|terezij\\p{L}* martin|mal\\p{L}* cvijet\\p{L}*", "St. Thérèse of Lisieux | Sv. Terezija od Djeteta Isusa", "mali-put-svete-terezije kita-ruza-svete-terezije kisa-ruza-svete-terezije"),
  P("teresa", "St. Teresa of Ávila | Sv. Terezija Avilska", "teresa( (of|de) ([aá]vila|jesus))?|terezij\\p{L}* (avilsk\\p{L}*|(iz )?avil\\p{L}*|od isusa|velik\\p{L}*)|velik\\p{L}* terezij\\p{L}*", "St. Teresa of Ávila | Sv. Terezija Avilska"),
  P("teresas", "St. Teresa | Sv. Terezija", "terezij(a|e|i|u|o|om)", "St. Teresa of Ávila | Sv. Terezija Avilska | St. Thérèse of Lisieux | Sv. Terezija od Djeteta Isusa"),
  P("joan-of-arc", "St. Joan of Arc | Sv. Ivana Arška", "joan of arc|jeanne d.arc\\p{L}*|ivan(a|e|i|u|o|om) (ar[sš]k(a|e|oj|u|om)|(d.)?orlean\\p{L}*|d.arc)|orlean\\p{L}* djevic\\p{L}*", "", "jeanne-d-arc", "Joan of Arc | Ivana Orleanska"),
  P("vianney", "St. John Vianney | Sv. Ivan Vianney", "((john|jean)([- ](baptist\\p{L}*|marie|mary))? )?vianney\\p{L}*|cur[eé] (of|d.) ?ars|(ivan\\p{L}* )(krstitelj\\p{L}* )?(marij\\p{L}* )?(vianney\\p{L}*|vianej\\p{L}*|ar[sš]k(i|og|oga|om|ome|omu|im))|ar[sš]k\\p{L}* [zž]upnik\\p{L}*|[zž]upnik\\p{L}* ((iz )?ars|ar[sš]k)\\p{L}*", "St. John Vianney | Sv. Ivan Vianney", "vianney-life", "Vianney | Vianney"),
  P("of-the-cross", "St. John of the Cross | Sv. Ivan od Križa", "john of the cross|ivan\\p{L}* od (sv\\p{L}*\\.? )?kri[zž]a", "St. John of the Cross"),
  P("chrysostom", "St. John Chrysostom | Sv. Ivan Zlatousti", "(john )?chrysostom|((ivan\\p{L}*|krizostom\\p{L}*) )?(zlatoust\\p{L}*|krizostom\\p{L}*|hrizostom\\p{L}*)", "St. John Chrysostom", "", "Chrysostom | Zlatousti Krizostom"),
  P("damascene", "St. John Damascene | Sv. Ivan Damaščanski", "(john )?(damascene|of damascus)|(ivan\\p{L}* )?dama[sš][cčk]\\p{L}*", "St. John Damascene", "", "Damascene | Damaščanski"),
  P("john-paul", "St. John Paul II | Sv. Ivan Pavao II.", "john paul( (ii|2|the second|the great))?|ivan\\p{L}* pav(ao|l\\p{L}*)( (ii|2|drug\\p{L}*))?\\.?|wojtyl\\p{L}*"),
  P("bosco", "St. John Bosco | Sv. Ivan Bosco", "(john |don |ivan\\p{L}* )bosco?\\p{L}{0,2}|don bosk\\p{L}*", "", "", "Bosco | Bosco"),
  P("newman", "St. John Henry Newman | Sv. John Henry Newman", "(john )?(henry )?(cardinal )?newman\\p{L}{0,3}", "St. John Henry Newman"),
  P("merz", "Bl. Ivan Merz | Bl. Ivan Merz", "(ivan\\p{L}* )?merz\\p{L}{0,3}", "Bl. Ivan Merz"),
  P("xavier", "St. Francis Xavier | Sv. Franjo Ksaverski", "(francis )?xavier|(franj\\p{L}* )?(ksaver\\p{L}*|xaver\\p{L}*)", "", "osvajac-istoka-sv-franjo-ksaver", "Xavier | Ksaver"),
  P("de-sales", "St. Francis de Sales | Sv. Franjo Saleški", "(francis )?de sales|(franj\\p{L}* )?sale[sšz][kc]?\\p{L}*", "St. Francis de Sales | Sv. Franjo Saleški"),
  P("assisi", "St. Francis of Assisi | Sv. Franjo Asiški", "francis( of assisi)?|franj\\p{L}* (asi[sšz]\\p{L}*|iz asiza)|{SV}franj(o|e|i|u|om|in\\p{L}*)", "St. Francis of Assisi | Sv. Franjo Asiški", "life-of-francis lady-poverty povijest-sv-franje-asiskoga-1 povijest-sv-franje-asiskoga-2 miomirisni-cvjetici vjencic-svetog-franje"),
  P("frances-of-rome", "St. Frances of Rome | Sv. Franciska Rimska", "frances of rome|franci[sš]k\\p{L}* rimsk\\p{L}*", "", "life-of-frances-of-rome"),
  P("augustine", "St. Augustine | Sv. Augustin", "augustine('?s)?(?! (ilg|baker))|(aurelij\\p{L}* )?august?in(a|u|om|ov\\p{L}*)?(?! (marij|ilg|kažot))", "St. Augustine | Sv. Augustin", "bertrand-saint-augustin", "Augustine | Augustin"),
  P("jerome", "St. Jerome | Sv. Jeronim", "jerome('?s)?|{SV}jeronim\\p{L}{0,4}|jeronim(a|u|e|om)?(?! filip)", "St. Jerome | Sv. Jeronim"),
  P("ambrose", "St. Ambrose | Sv. Ambrozije", "ambrose('?s)?|ambro[zž]ij\\p{L}*|ambrosij\\p{L}*", "St. Ambrose", "", "Ambrose | Ambrozije Ambrosije"),
  P("gregory-nazianzen", "St. Gregory Nazianzen | Sv. Grgur Nazijanski", "gregory (of )?nazian\\p{L}*|(grgur\\p{L}* )?naz[ij]\\p{L}*jan\\p{L}*|grgur\\p{L}* nazijan\\p{L}*", "St. Gregory Nazianzen | Sv. Grgur Nazijanski"),
  P("gregory-nyssa", "St. Gregory of Nyssa | Sv. Grgur Niški", "gregory of nyssa|grgur\\p{L}* (ni[sš]k|ni[sš]en|nis\\p{L}*)\\p{L}*", "St. Gregory of Nyssa"),
  P("gregory-great", "St. Gregory the Great | Sv. Grgur Veliki", "(pope )?gregory( the great)?|(papa\\p{L}* |pape )?grgur\\p{L}*( velik\\p{L}*)?", "St. Gregory the Great", "", "Gregory | Grgur"),
  P("basil", "St. Basil the Great | Sv. Bazilije Veliki", "basil( the great)?|bazilij\\p{L}*( velik\\p{L}*)?", "St. Basil the Great", "", "Basil | Bazilije"),
  P("athanasius", "St. Athanasius | Sv. Atanazije", "athanasius|atana[zs]ij\\p{L}*", "St. Athanasius", "forbes-athanasius", "Athanasius | Atanazije Atanasije"),
  P("cyprian", "St. Cyprian | Sv. Ciprijan", "cyprian|cipr[ij]\\p{L}*an\\p{L}*", "St. Cyprian", "", "Cyprian | Ciprijan"),
  P("cyril-methodius", "Sts. Cyril and Methodius | Sv. Ćiril i Metod", "cyril and methodius|[cćč]iril\\p{L}* i metod\\p{L}*|solunsk\\p{L}* bra[ćc]\\p{L}*", "", "sveti-ciril-i-metod-bartolini sv-ciril-i-metod-tkalcic sveta-prica-o-solunskoj-braci", "Cyril Methodius | Ćiril Metod"),
  P("cyril", "St. Cyril of Jerusalem | Sv. Ćiril Jeruzalemski", "cyril( of jerusalem)?|[cćč]iril\\p{L}* jeru[zs]\\p{L}*", "St. Cyril of Jerusalem"),
  P("ephrem", "St. Ephrem the Syrian | Sv. Efrem", "ephr[ea]e?m( the syrian)?|(j)?efrem\\p{L}*( siri\\p{L}*)?", "St. Ephrem the Syrian", "", "Ephrem | Efrem Jefrem"),
  P("irenaeus", "St. Irenaeus | Sv. Irenej", "iren(a)?eus|irenej\\p{L}*", "St. Irenaeus", "", "Irenaeus | Irenej"),
  P("justin", "St. Justin Martyr | Sv. Justin", "justin( martyr)?|justin\\p{L}{0,2}( mu[cč]enik\\p{L}*)?", "St. Justin Martyr", "", "Justin | Justin"),
  P("polycarp", "St. Polycarp | Sv. Polikarp", "polycarp|polikarp\\p{L}*", "St. Polycarp", "", "Polycarp | Polikarp"),
  P("mary-loyola", "Mother Mary Loyola | Mother Mary Loyola", "mother (mary )?loyola", "Mother Mary Loyola"),
  P("ignatius-antioch", "St. Ignatius of Antioch | Sv. Ignacije Antiohijski", "ignatius of antioch|ignacij\\p{L}* antio\\p{L}*", "St. Ignatius of Antioch"),
  P("ignatius", "St. Ignatius of Loyola | Sv. Ignacije Loyolski", "ignatius( of loyola| loyola)?|loyola|ignacij\\p{L}*( (lo[yj]ol\\p{L}*))?", "St. Ignatius of Loyola | Sv. Ignacije Loyolski", "sveti-ignacije-lojolski"),
  P("albert", "St. Albert the Great | Sv. Albert Veliki", "albert(us)? (the great|magnus)|albert\\p{L}* velik\\p{L}*", "Attributed to St. Albert the Great", "", "Albert | Albert"),
  P("aquinas", "St. Thomas Aquinas | Sv. Toma Akvinski", "(thomas )?(of )?aquinas|(tom(a|e|i|u|om) )?akvinsk\\p{L}*|{SV}tom(a|e|i|u|om)(?! (mor|apost))", "St. Thomas Aquinas", "", "Thomas Aquinas | Akvinski"),
  P("kempis", "Thomas à Kempis | Toma Kempenac", "imitation of christ|(thomas )?([aà] )?kempis|(tom(a|e|i|u|om) )?kempe\\p{L}*|nasljeduj\\p{L}* (hrist|krist)\\p{L}*", "Thomas à Kempis | Toma Kempenac"),
  P("alphonsus", "St. Alphonsus Liguori | Sv. Alfonz Liguori", "(alphonsus )?(de )?ligu?ori\\p{L}{0,2}|alphonsus|alfon[zs]\\p{L}*( mari\\p{L}*)?( (de )?ligu?ori\\p{L}{0,2})?(?! rodri)", "St. Alphonsus Liguori | Sv. Alfonz Marija Liguori"),
  P("scupoli", "Lorenzo Scupoli | Lorenzo Scupoli", "(lorenzo |lovr\\p{L}* )?s[ck]upoli\\p{L}{0,2}|spiritual combat|duhovn\\p{L}* boj(a|u)?", "Dom Lorenzo Scupoli | Lorenzo Scupoli"),
  P("rodriguez", "Fr. Alphonsus Rodriguez | O. Alfonz Rodriguez", "(alphonsus |alfon[zs]\\p{L}* )?rodrigue[zs]\\p{L}{0,2}", "Fr. Alphonsus Rodriguez, S.J. | O. Alfonz Rodriguez D. I."),
  P("bernard", "St. Bernard of Clairvaux | Sv. Bernard", "bernard( of clairvaux)?('?s)?|bernard(o|a|u|om|e)?( (iz )?(clairvaux|klervo)\\p{L}*)?", "St. Bernard of Clairvaux | Sv. Bernard", "", "Bernard | Bernard"),
  P("bernadette", "St. Bernadette | Sv. Bernardica", "bernadette?\\p{L}{0,2}( soubirous)?|bernardic\\p{L}*( subir\\p{L}*)?", "", "sveta-bernardica-subiru lurdska-prikazanja-i-ozdravljenja majka-bozja-lurdska", "Bernadette | Bernardica"),
  P("montfort", "St. Louis de Montfort | Sv. Ljudevit Montfortski", "(louis (marie )?)?(de )?montfort|(ljudevit\\p{L}* )?(mari\\p{L}* )?(grignon\\p{L}* )?(de )?montfort\\p{L}*|grignon\\p{L}*", "St. Louis-Marie de Montfort | Sv. Ljudevit Marija Grignon Montfortski"),
  P("benedict-pope", "Benedict XVI | Benedikt XVI.", "benedict (xvi|16)|benedikt\\p{L}* (xvi|16|[sš]esnaest\\p{L}*)|ratzinger\\p{L}{0,2}"),
  P("benedict", "St. Benedict | Sv. Benedikt", "benedict|benedikt\\p{L}*", "", "", "Benedict | Benedikt"),
  P("dominic", "St. Dominic | Sv. Dominik", "dominic|dominik(a|u|om)?(?! (gudek|bartol|savi|mandi))", "", "sveti-dominik", "Dominic | Dominik"),
  P("aloysius", "St. Aloysius Gonzaga | Sv. Alojzije Gonzaga", "aloysius( gonzaga)?|(alojzij\\p{L}* )?gonzag\\p{L}*|alojzij\\p{L}*(?! step)", "", "sveti-alojzije-gonzaga sveti-alojzije-zastitnik-mladezi", "Aloysius | Alojzije"),
  P("stepinac", "Bl. Alojzije Stepinac | Bl. Alojzije Stepinac", "((alojzij|aloysi)\\p{L}* )?stepin\\p{L}*"),
  P("bellarmine", "St. Robert Bellarmine | Sv. Robert Bellarmin", "(robert\\p{L}* )?bell?armin\\p{L}*", "", "bl-robert-bellarmin", "Bellarmine | Bellarmin"),
  P("krizevcanin", "St. Marko Križevčanin | Sv. Marko Križevčanin", "(mark\\p{L}* )?(kri[zž]ev[cč]an\\p{L}*|k[oö]r[oö]si)|mar(k|c) of kri[zž]evci", "", "blazeni-marko-krizevcanin", "Križevčanin | Križevčanin"),
  P("rosalia", "St. Rosalia | Sv. Rozalija", "rosalia|ro[zž]alij\\p{L}*", "", "sveta-rozalija", "Rosalia | Rozalija Rožalija"),
  P("blaise", "St. Blaise | Sv. Vlaho", "blaise|vlah(o|a|u|om)|bla[zž]\\p{L}{0,2}(?= biskup)", "", "sveti-vlaho", "Blaise | Vlaho Blaž"),
  P("anthony", "St. Anthony of Padua | Sv. Antun Padovanski", "anthony of padua|(ant(un|e|on)\\p{L}* )?padovansk\\p{L}*|{SV}ant(un|on|e)(a|u|om|i|o)?", "St. Anthony of Padua | Sv. Antun Padovanski", "sveti-antun-padovanski biserje-svetog-ante cvjetnjak-svetog-antuna", "Anthony Padua | Antun Padovanski"),
  P("antony", "St. Antony of Egypt | Sv. Antun Pustinjak", "ant(h)?ony( of egypt| the great| the abbot)?|ant(un|on)\\p{L}* (pustinj\\p{L}*|opat\\p{L}*|velik\\p{L}*)", "", "athanasius-life-of-antony", "Antony | Antun"),
  P("leonard", "St. Leonard of Port Maurice | Sv. Leonard Portomauricijski", "leonard( of port maurice)?|leonard\\p{L}* (porto|iz porto)\\p{L}*", "Sv. Leonard Portomauricijski"),
  P("catherine", "St. Catherine of Siena | Sv. Katarina Sijenska", "catherine( of siena)?|katarin\\p{L}* (s\\p{L}*nsk\\p{L}*|iz s\\p{L}*)|{SV}katarin\\p{L}*", "St. Catherine of Siena", "", "Catherine | Katarina"),
  P("chantal", "St. Jane Frances de Chantal | Sv. Ivana Franciska de Chantal", "(jane )?(frances )?(de )?chantal\\p{L}{0,3}|ivan\\p{L}* franci[sš]k\\p{L}*( (de )?([sš]antal|chantal)\\p{L}*)?", "St. Jane Frances de Chantal", "", "Chantal | Chantal"),
  P("anselm", "St. Anselm | Sv. Anzelmo", "anselm('?s)?|an[sz]elm\\p{L}{0,3}", "St. Anselm", "", "Anselm | Anzelmo Anselmo"),
  P("leo", "St. Leo the Great | Sv. Leon Veliki", "(pope )?leo the great|leon\\p{L}* velik\\p{L}*|lav\\p{L}* velik\\p{L}*", "St. Leo the Great"),
  P("bonaventure", "St. Bonaventure | Sv. Bonaventura", "bonaventure|bonaventur\\p{L}*", "", "costelloe-bonaventure", "Bonaventure | Bonaventura"),
  P("vincent", "St. Vincent de Paul | Sv. Vinko Paulski", "vincent( de paul)?|vin(ko|ka|ku|kom) paul\\p{L}*|vincenc\\p{L}* paul\\p{L}*", "", "forbes-vincent-de-paul", "Vincent | Vinko Vincencije"),
  P("monica", "St. Monica | Sv. Monika", "monica|moni[kc]\\p{L}{0,3}", "", "forbes-monica", "Monica | Monika"),
  P("rita", "St. Rita | Sv. Rita", "rita( of cascia)?|rit(a|e|i|u|om)( (iz )?(cascia|kaš|kas)\\p{L}*)?", "", "life-of-rita", "Rita | Rita"),
  P("campion", "St. Edmund Campion | Sv. Edmund Campion", "(edmund )?campion\\p{L}{0,2}", "St. Edmund Campion", "life-of-campion"),
  P("malachy", "St. Malachy | Sv. Malahija", "malachy", "", "bernard-life-of-malachy"),
  P("macrina", "St. Macrina | Sv. Makrina", "macrina|makrin\\p{L}*", "", "gregory-nyssa-macrina"),
  P("martin", "St. Martin of Tours | Sv. Martin", "martin of tours|{SV}martin|martin\\p{L}{0,2} (iz )?tour\\p{L}*|{SV}martin(a|u|om)?", "", "sulpicius-martin", "Martin | Martin"),
  P("perpetua", "Sts. Perpetua and Felicity | Sv. Perpetua i Felicita", "perpetu\\p{L}*( (and|i) felici\\p{L}*)?", "", "perpetua-felicity", "Perpetua | Perpetua"),
  P("desert-fathers", "The Desert Fathers | Pustinjski oci", "desert (fathers|mothers|monks)|pustinjsk\\p{L}* (oc\\p{L}*|ot\\p{L}*)|oc\\p{L}* pustinj\\p{L}*", "The Desert Fathers | John Cassian | Palladius of Galatia"),
  P("cassian", "John Cassian | Ivan Kasijan", "(john )?cassian|(ivan\\p{L}* )?kasijan\\p{L}*", "John Cassian"),
  P("julian", "Julian of Norwich | Julijana iz Norwicha", "julian( of norwich)?|julijan\\p{L}* (iz )?nor\\p{L}*", "Julian of Norwich"),
  P("lawrence", "Brother Lawrence | Brat Lovro", "brother lawrence|brat\\p{L}* lovr\\p{L}*", "Brother Lawrence"),
  P("caussade", "Jean-Pierre de Caussade | Jean-Pierre de Caussade", "(de )?caussade\\p{L}{0,2}", "Jean-Pierre de Caussade"),
  P("emmerich", "Bl. Anne Catherine Emmerich | Bl. Ana Katarina Emmerich", "(anne |an\\p{L}{1,2} )?(catherine |katarin\\p{L}* )?em(m)?erich\\p{L}{0,2}", "Bl. Anne Catherine Emmerich"),
  P("faber", "Fr. Frederick William Faber | O. Frederick William Faber", "(frederick )?(william )?faber\\p{L}{0,2}", "Fr. Frederick William Faber"),
  P("slomsek", "Bl. Anton Martin Slomšek | Bl. Anton Martin Slomšek", "(ant\\p{L}* )?(martin\\p{L}* )?slom[sš]\\p{L}*", "Bl. Anton Martin Slomšek"),
  P("padre-pio", "Padre Pio | Sv. Pio iz Pietrelcine", "padre pi\\p{L}*|(otac |oca |ocu |ocem )?pi(o|a|u|jo\\p{L}*) (iz |of )pietrel\\p{L}*|pater pi\\p{L}{1,3}"),
  P("faustina", "St. Faustina Kowalska | Sv. Faustina Kowalska", "(sister |sestr\\p{L}* )?faustin\\p{L}*( kowalsk\\p{L}*)?"),
  P("kolbe", "St. Maximilian Kolbe | Sv. Maksimilijan Kolbe", "(maximilian |maksimilijan\\p{L}* )?kolb(e|ea|eu|eom)"),
  P("mandic", "St. Leopold Mandić | Sv. Leopold Mandić", "leopold\\p{L}*( bogdan\\p{L}*)?( mandi[cć]\\p{L}*)?"),
  P("escriva", "St. Josemaría Escrivá | Sv. Josemaría Escrivá", "(josemar[ií]\\p{L}* )?escriv[aá]\\p{L}{0,2}"),
  P("neri", "St. Philip Neri | Sv. Filip Neri", "philip neri|filip\\p{L}* neri\\p{L}*", "", "", "Philip Neri | Filip Neri"),
  P("bible", "Holy Scripture | Sveto pismo", "(what|where|how) (does|do|did|in) (the )?(holy |sacred )?(bible|scriptures?|gospels?)|(the )?(bible|scripture|gospels?) (says?|teach(es)?|verses?|quotes?|passages?|about|on)|in the (bible|scriptures?|gospels?)$|biblij\\p{L}*|svet\\p{L}* pism\\p{L}*|evan[dđ]elj\\p{L}*", "Sacred Scripture | Sveto pismo"),
];

// Words that only say that someone is asked about, not what about: "What does St. X say about …", "Što kaže sv. X o …"
const FILL = /^(what|where|how|does|did|do|says?|said|teach(es)?|taught|writes?|wrote|think|on|about|by|according|to|in|the|quotes?|words?|of|from|što|sto|šta|sta|je|kaže|kaze|kazuje|govori|govorio|govorila|veli|piše|pise|pisao|pisala|uči|uci|naučava|naucava|misli|rekao|rekla|citat\p{L}*|riječi|rijeci|izrek\p{L}*|o|po|prema|u|za|od|kod|sv|svet\p{L}*|st|saint)$/iu;
const SAYS = /(^|[^\p{L}])(says?|said|teach(es)?|taught|writes?|wrote|think|quotes?|words|according to|kaže|kaze|kazuje|govori\p{L}*|veli|piše|pise|pisa\p{L}*|uči|uci|naučava|naucava|misli|rekao|rekla|citat\p{L}*|riječi|rijeci|izrek\p{L}*|prema)(?!\p{L})/iu, ON = /^\s*(on|about|o)\s/iu;
const LIFE = /^\s*(who (is|was|were)|tell me about|(the )?life of|tko (je|su)( bi[ol]\p{L}*)?|život\p{L}*|zivot\p{L}*)(?!\p{L})/iu;
const MINE = /(^|[^\p{L}])(my|our|moj\p{L}*|mog\p{L}?|mom\p{L}?|na[sš]\p{L}*|susjed\p{L}*|kolega|kolegic\p{L}*)(?!\p{L})/iu;

// → { who: person, rest: the question without the name, bare: what is asked about, says: whether the person's own words are asked for, life: whether the person is asked about }
// "What did St. Augustine write to St. Jerome?": the second one is who the letter went to. In Croatian the ending tells: "piše Jeronimu".
const WRITE = /(^|[^\p{L}])(writes?|wrote|written|writing|letters?|epistles?|replie[sd]|reply|answers?|answered|pi[sš]\p{L}*|na?pisa\p{L}*|pism\p{L}*|poslanic\p{L}*|odgov\p{L}*|poru[cč]\p{L}*)(?!\p{L})/iu;
export function receiver(q) {
  if (!WRITE.test(q)) return null;
  for (const who of PEOPLE) { const m = q.match(who.re); if (!m) continue; const at = m.index + m[1].length, name = m[2], before = q.slice(0, at);
    if (/(^|\s)to\s+(pope |bishop )?$/i.test(before) || (/(u|i|om[eu]?)$/i.test(name.trim()) && /\p{L}{4,}[ui]$/iu.test(name.trim()) && !/(^|\s)(o|po|u|na|pri)\s+(sv\.?\s+)?$/iu.test(before) && /[čćšžđ]|(^|\s)(sto|sta|kako|je|pise|pisao|pisma|pismo|poslanica|poslanice)(\s|$)/iu.test(q))) return { who, q: (before.replace(/(^|\s)to\s+(pope |bishop )?$/i, " ") + " " + q.slice(at + name.length)).replace(/\s+([?!.,])/g, "$1").replace(/\s+/g, " ").trim() };
  }
  return null;
}
export function person(q) {
  const to = receiver(q), from = to && named(to.q); return from && from.who !== to.who ? { ...from, says: true, to: to.who } : named(q);
}
function named(q) {
  for (const who of PEOPLE) {
    const m = q.match(who.re); if (!m) continue; const at = m.index + m[1].length, name = m[2], after = q.slice(at + name.length), rest = (q.slice(0, at) + " " + after).replace(/\s+/g, " ").trim(), says = SAYS.test(rest) || ON.test(after);
    if (who.id === "bible" && !says && at && !/(^|\s)(u|iz|in|from)\s+(the\s+)?$/iu.test(q.slice(0, at)) && !/^(what|where|how) /i.test(name)) return null;      // "how should I read the Bible" asks about it, not what it says
    if (/^\p{L}+$/u.test(name) && MINE.test(q) && !says) return null;      // "my son Dominic is ill"
    return { who, rest, bare: rest.replace(LIFE, " ").split(/[^\p{L}\d’']+/u).filter((w) => w && !FILL.test(w)).join(" "), says, life: LIFE.test(q) };
  }
  return null;
}
