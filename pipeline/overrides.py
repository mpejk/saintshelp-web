"""Per-book corrections to the general importer: where the real text starts and ends, and tidier headings.
from/to  first section to keep / first section after the end      drop  sections to leave out      sub  heading clean-ups"""
OV = {
 "augustine-first-john": {"sub": [(r"^(Collatio|De Trinitate).*", "")], "dropp": r"^1 John \d"},
 "augustine-short-works": {"sub": [(r"^De [A-Z].*", "")]},
 "augustine-confessions": {}, 
 "chrysostom-lazarus": {"sub": [(r"^Discourse (I+V?)\. ?", ""), (r"^Discourse I+V?$", "")]},
 "chrysostom-short-works": {"sub": [(r"^Homily$", ""), (r"^Letter (\d)$", r"Exhortation to Theodore After His Fall, Letter \1"), (r"^Homily (\d)$", r"On the Power of Demons, Homily \1")]},
 "clement-corinthians": {"sub": [(r"^AD 96\].*", ""), (r"^Historical Introductions$", "")], "from": r"^Chapter I\b"},
 "diognetus": {"sub": [(r"^Spurious \] ", "")]},
 "didache": {"sub": [(r"^Didache$", "")]},
 "ignatius-letters": {"firsthalf": 1, "sub": [(r"^Shorter and Longer Versions$", "Greeting")]},
 "irenaeus-against-heresies": {"sub": [(r"^Irenaeus Against Heresies ", "")]},
 "leo-sermons": {"sub": [(r"^(Sermon \d+)\)? ", r"\1. "), (r"\)$", "")]},
 "cassian-conferences": {"sub": [(r"^(\d+)\. ", r"Conference \1. ")]},
 "gregory-dialogues": {"drop": r"First Book$"},
 "gregory-nyssa-macrina": {"sub": [(r"^English Translation$", "Life of St. Macrina")]},
 "palladius-lausiac-history": {"sub": [(r"^Text$", ""), (r"\. — ", ". ")], "from": r"^Chapter I\."},
 "hermas-shepherd": {},
 "cyril-catechetical-lectures": {"sub": [(r"^First Catechetical Lecture of.*", "To Those Who Are to Be Enlightened")]},
 "basil-letters": {"titlepara": 1},
 "basil-hexaemeron": {"sub": [(r"^(Homily \d)-", r"\1. "), (r"^ON THE SPIRIT$", "On the Spirit")]},
 "damascene-holy-images": {"from": r"^Part I\.", "sub": [(r"\.?[⁰¹²³⁴-⁹]+", ""), (r"^Part Iii", "Part III"), (r"^Part Ii\b", "Part II")], "drop": r"Authentic Te"},
 "augustine-enchiridion": {},
 "imitation-of-christ": {"sub": [(r"^The Following Of Christ\.? ?", "")], "from": r"^Book I > Chap\. I\b"},
 "catherine-letters": {"sub": [(r"^Letters\. ", ""), (r" DI ", " di ")]},
 "julian-revelations": {"from": r"Chapter I$", "sub": [(r"^Recorded by.*", "")], "drop": r"Postscript|Notes? "},
 "rolle-perfect-living": {"from": r"Chapter I$", "sub": [(r"^Richard Rolle\. ", "")]},
 "teresa-life": {"keep": r"Prologue", "sub": [(r"^The Life of the Ho.*", "")], "drop": r"Argument|Annals|Index"},
 "ignatius-autobiography": {"from": r"Chapter I\b", "drop": r"Appendix|Authors|Educational"},
 "aquinas-prayer": {"from": r"^Question LXXXI"},
 "camus-spirit-de-sales": {"from": r"^Upon", "keep": r"^Upon"},
 "chantal-letters": {"from": r"^I\. To St"},
 "brother-lawrence": {"from": r"First Conversation"},
 "caussade-abandonment": {"from": r"Book First", "keep": r"Book First", "sub": [(r"^Abandonment; OR.*", ""), (r"^Contents\. ?", "")]},
 "liguori-glories-of-mary": {"drop": r"^The Glories of Mary$|Protest|Footnotes|Index", "sub": [(r"^The Glories of Mary\. ", "")]},
 "emmerich-dolorous-passion": {"from": r"Meditation I$", "drop": r"^The End"},
 "therese-story-of-a-soul": {"from": r"^Chapter I\b", "sub": [(r"^End of the Autobiography\. ", "")]},
 "hammer-thoughts-saints": {"days": 1, "sub": [(r'^"Every day will I bless Thee.*\)\. ?', "")]},
 "gilli-month-of-mary": {"drop": r"Sister of the Institute|Books for the Month"},
 "newman-sermons-7": {"min": 150}, "newman-sermons-8": {"min": 150},
 "newman-gerontius": {"drop": r"John Henry Newman|Eternal Years|^The Dream of Gerontius$", "dropp": r"^(LONDON|LONGMANS|Copyright|BY$|All rights|First edition|FRATRI|JOANNI|ORATORII)"},
 "life-of-francis": {"from": r"> Book I$", "path_from": 1, "sub": [(r"^The Life and Legends of Saint.*", "Book I")]},
 "butler-lives-1": {"from": r"^January I\b"}, "bede-history": {"from": r"Book I >", "drop": r"^Bede.s Ecc"},
 "life-of-frances-of-rome": {"drop": r"^With$", "min": 150},
 "life-of-campion": {"from": r"^I Youth", "drop": r"St. Nicholas Series"},
 "life-of-rita": {"from": r"Chapter I\b"}, 
 "life-of-ignatius-spencer": {"from": r"CHAPTER I\b", "sub": [(r"^(BOOK [IV]+)\.? F\. Ignatius, (.*?)\. BOOK.*", r"\1. \2"), (r"^Life of Father Ignatius of St. Paul, Passionist\. BOOK I\. F\. Ignatius, ", "BOOK I. ")]},
 "baker-sermons": {"sub": [(r"^Sermons\. Sermons$", "")], "from": r"^Sermon I\b"},
 "paulist-sermons": {"sub": [(r"^Sermons By The Fathers.*", "")]},
 "stapleton-catholic-morals": {"from": r"Chapter I\b", "drop": r"Benziger"},
 "kinkead-baltimore-catechism": {"from": r"Lesson 1\b|^Lesson First|^Catechism$", "drop": r"^[A-Z]$|Censor"},
 "gibbons-faith-of-our-fathers": {"drop": r"^The Faith of Our Fathers$"},
 "boethius-consolation": {"from": r"SONG I\.", "drop": r"References to|Epilogue"},
 "perpetua-felicity": {"sub": [(r"\. ?Argument.*", "")]},
}
def book(parts=None, **k): return {**({"part": r"^(THE )?BOOK [IVTL1]+\b\.?", "parts": parts} if parts else {}), "name": "Chapter {r}", **k}
CH = r"^(CHAPTER|Chapter) ?[IVXLCHlJj1 ]+[.,\d'’*]*( \|)?$"
OV.update({
 "teresa-way-of-perfection": book(head=CH, start=r"^CHAPTER I$", nth=1, stop=r"^INDEX", arg=1, numbered=1),
 "john-cross-ascent": book(["Book I", "Book II", "Book III"], run=r"^\W*[\[(]?(CHAP[.,]|chap[.,]|BOOK [I ]+[.\]]|book \w+[.\]]).*[\])]|^\W*(\d+ )?(THE DARK NIGHT|THE ASCENT|OF MOUNT CARMEL|OF THE SOUL)\b.{0,14}$|[\[(](CHAP|BOOK|chap|book)[^\]]{1,9}[\]J)]", numbered=1, titled="p", head=CH, start=r"^BOOK I\.$", nth=1, stop=r"^INDEX"),
 "john-cross-dark-night": book(["Book I. The Night of Sense", "Book II. The Night of the Spirit"], run=r"^\W*[\[(]?(CHAP[.,]|chap[.,]|BOOK [I ]+[.\]]|book \w+[.\]]).*[\])]|^\W*(\d+ )?(THE DARK NIGHT|THE ASCENT|OF MOUNT CARMEL|OF THE SOUL)\b.{0,14}$|[\[(](CHAP|BOOK|chap|book)[^\]]{1,9}[\]J)]", numbered=1, titled="p", head=CH, start=r"^BOOK I\.$", nth=1, stop=r"^INDEX"),
 "john-cross-living-flame": {"head": r"^(STANZA [IVX]+|LETTER [IVXL]+\.?|PROLOGUE|EXPLANATION OF .*|PRAYER OF THE ENAMOURED.*|SPIRITUAL MAXIMS|INSTRUCTIONS AND PRECAUTIONS.*)$", "numbered": 1, "start": r"^PROLOGUE$", "stop": r"^INDEX", "titled": "no"},
 "desales-letters-world": {"part": r"^BOOK [IVTL]+\.?$", "parts": ["Letters to Young Ladies", "Letters to Married Women", "Letters to Widows", "Letters to Men of the World", "Various Letters", "Various Letters, continued", "Letters of the Saint about Himself"], "head": r"^LETTER ?[IVXLCTl1]+\.?$", "name": "Letter {r}", "titled": "p", "start": r"^BOOK I\.$", "nth": 1, "stop": r"^(INDEX|THE END)"},

 # marks: (line of the archive.org text, heading, lines taken by the printed heading), where the scan has garbled the heading itself
 "faber-all-for-jesus": {"dropcap": 1, "lines": (372, 16480), "marks": [(372, "Chapter I. The Interests of Jesus", 6), (1426, "Chapter II. Sympathy with Jesus", 6), (2512, "Chapter III. Love Wounded by Sin", 6), (4113, "Chapter IV. Intercessory Prayer", 6), (5559, "Chapter V. The Riches of Our Poverty", 3), (6825, "Chapter VI. Minting Money", 3), (8703, "Chapter VII. Thanksgiving", 3), (11367, "Chapter VIII. Praise and Desire", 9), (13994, "Chapter IX. Purgatory", 3)]},
 "faber-growth-in-holiness": book(head=CH, start=r"^CHAPTER I\.$", titled="skip", titles=["True Signs of Progress in the Spiritual Life", "Presumption and Discouragement", "How to Make the Most of Our Signs of Progress", "The Spirit in Which We Serve God", "What Holds Us Back", "External Conduct", "The Ruling Passion", "Our Normal State", "Patience", "Human Respect", "Mortification Our True Perseverance", "The Human Spirit", "The Human Spirit Defeated", "Spiritual Idleness", "Prayer", "Temptations", "Scruples", "The Office of Spiritual Director", "Abiding Sorrow for Sin", "The Right View of Our Faults", "The Irreligious and the Elect", "The True Idea of Devotion", "The Right Use of Spiritual Favours", "Distractions and Their Remedies", "Lukewarmness", "Fervour", "Discretion"]),
 "grou-manual-interior-souls": {"head": r"^[IVXL]+\.$", "name": "{r}", "start": r"^ON TRUE AND SOLID DEVOTION\.?$", "stop": r"^THE END", "titled": "skip", "first": 1, "titles": ["On True and Solid Devotion", "On What True Virtue Is", "On the Means of Attaining True and Solid Virtue", "On the New Life in Jesus Christ", "On the Violence We Must Use Towards Ourselves", "On the Cross", "On the True Liberty of the Children of God", "On the Strength We Have of Ourselves, and Our Strength in God", "On the Conduct of God Towards the Soul", "On the Fear of God", "On Holiness", "On Commerce, as a Figure of the Spiritual Life", "How God Is All, and the Creature Is Nothing", "On What God Asks of Us, and What We Must Ask of God", "On the Employment of Time", "On the Blindness of Man", "On the Weakness and Corruption of the Human Heart", "On the Three Words That Were Said to Saint Arsenius", "On Faithfulness in Little Things", "On the Profit We Ought to Derive from Our Faults", "On the Director", "On the Spirit of Faith", "On the Love of Our Neighbour", "On the World", "On the Dignity of Man", "On the Human Heart", "On Temptations", "On What Our Conduct Should Be with Regard to Temptations", "On the Human “I”", "On the Annihilation of Self", "On Generosity", "On Obedience", "On Humility", "On the Providence of God for His Children", "On the Price of a Soul", "On Purity of Intention", "Martha and Mary", "On the Words of Psalm LXXII", "On the Thought of Death", "On the Thought of Eternity", "God Alone", "On Continual Prayer", "On Trust in God", "On the Love of God", "On Rest in God", "On the Life of the Soul", "On the Peace of the Soul", "Fundamental Truths of the Interior Life", "On the Divine Light", "On Spiritual Childhood", "On the Jealousy of God", "On Pure Love", "The Interior of Mary", "The Crib of Bethlehem", "On Jesus Christ", "The Interior of Jesus Christ", "On the Effects of Holy Communion"]},
 "liguori-preparation-for-death": {"head": r"^([A-Z-]+ CONSIDERATION\W*|CONSIDERATION THE \w+\.?)$", "name": "Consideration {r}", "start": r"^FIRST CONSIDERATION\.$", "stop": r"^(THE END|INDEX|ACCEPTATION OF DEATH.*)$", "titled": "skip", "titles": ["Picture of a Man Who Is but a Short Time Gone to Eternity", "With Death All Ends", "Shortness of Life", "Certainty of Death", "Uncertainty of the Hour of Death", "Death of the Sinner", "Sentiments of a Dying Christian Who Has Been Careless", "Death of the Just", "Peace of the Just at the Hour of Death", "Means of Preparing for Death", "Value of Time", "On the Importance of Salvation", "Vanity of the World", "The Present Life Is a Journey to Eternity", "On the Malice of Mortal Sin", "On the Mercy of God", "Abuse of Divine Mercy", "On the Number of Sins", "On the Great Advantages of the Grace of God", "Folly of Sinners", "Unhappy Life of the Sinner, and Happy Life of the Christian", "On Evil Habits", "The Delusions Which the Devil Suggests to Sinners", "On the Particular Judgment", "On the General Judgment", "On the Pains of Hell", "On the Eternity of Hell", "Remorses of the Damned", "On Heaven", "On Prayer", "On Perseverance", "On Confidence in the Patronage of Mary", "On the Love of God", "On the Holy Communion", "On the Loving Dwelling of Jesus Christ on the Altars", "On Conformity to the Will of God"]},
 "scupoli-spiritual-combat": book(head=CH, start=r"^CHAPTER I\.$", stop=r"^SUPPLEMENT$", toc=(r"^Chap\. page$", r"^CHAPTER I\.$"), dropcap=1, titled="skip"),
 "rodriguez-perfection-1": {"part": r"^T[HE]E \w+ TREATISE\.?$", "parts": ["First Treatise. On the Esteem of Spiritual Things", "Second Treatise. On the Perfection of Our Ordinary Actions", "Third Treatise. On Purity of Intention", "Fourth Treatise. On Union and Fraternal Charity", "Fifth Treatise. On Prayer", "Sixth Treatise. On the Presence of God", "Seventh Treatise. On the Examen of Conscience", "Eighth Treatise. On Conformity to the Will of God"], "head": CH, "name": "Chapter {r}", "titled": "p", "toc": (r"^CHAP\. PAG", r"ALPHONSUS RODRIGUEZ TO THE"), "start": r"^THE FIRST TREATISE\.$", "nth": 1, "stop": r"^(END OF|INDEX)"},
 "vianney-spirit": {"lines": (356, 10560), "head": r"^((CATECHISM )?ON [A-Z ]{3,}[A-Z£.^ ]*|CATECHISM ON.*|PART (I|II|III|IV|n|m|lY)\.|Chapter [IVXL]+\.|HOMILY .*)$", "linesub": [(r"\b(Mt|Mr) (?=(children|brethren))", "My "), (r"^O MT ", "O my "), (r"^OuB ", "Our "), (r"^CATECHISM ON THE PSEBOG.*", "CATECHISM ON THE PREROGATIVES OF THE PURE SOUL"), (r"^SOUL\.$", ""), (r"^CATECHISM ON THE HOLT SP.*", "CATECHISM ON THE HOLY SPIRIT"), (r"^CATECHISM ON THE WOBD.*", "CATECHISM ON THE WORD OF GOD"), (r"^CATECHISM ON PRA.*", "CATECHISM ON PRAYER"), (r"^CATECHISM ON COMMUK.*", "CATECHISM ON COMMUNION"), (r"^CATECHISM ON SIN\..*", "CATECHISM ON SIN"), (r"^ON THE SAME SUBJECT.*", "CATECHISM ON SIN (CONTINUED)"), (r"^CATECHISM ON DIP.*", "CATECHISM ON IMPURITY"), (r"^CATECHISM ON SUFF.*", "CATECHISM ON SUFFERING"), (r"^ON QRAG.*", "ON GRACE"), (r"VIANNET", "VIANNEY"), (r"^THE CUR.? OF AR?[BS]S? IN HIS.*|^SEVENTEEK EXH.*", ""), (r"^PART I\.$", "PART I. HIS CATECHISMS"), (r"^PART n\.$", "PART II. HIS HOMILIES"), (r"^PART m\.$", "PART III. HIS CONVERSATION"), (r"^PART IV\.$", "PART IV. HIS EXHORTATIONS")], "headx": r"^PART I"},
 "vianney-life": {"head": r"^(His Home Education|His Training for the Priesthood|The Reform of the Parish of Ars|The Providence of Ars and the Saint's.*|The Inner Life of the Blessed Cure.*|His Death and the Process of.*|The Name of the Blessed Cure d'Ars)$", "titled": "no", "stop": r"^About This EBook$", "linesub": [(r"^The Providence of Ars and the Saint's$", "The Providence of Ars and the Saint's Heavy Trials"), (r"^Heavy Trials$", ""), (r"^The Inner Life of the Blessed Cure$", "The Inner Life of the Blessed Cure d'Ars"), (r"^d'Ars at the Time of the Pilgrimage$", ""), (r"^His Death and the Process of$", "His Death and the Process of Beatification"), (r"^Beatification$", "")]},
 "montfort-true-devotion": {"lines": (749, 10 ** 6), "stop": r"^(INDEX|THE END)", "marks": [(749, "Introduction", 1), (979, "Part I. Devotion to Our Blessed Lady in General > Excellence and Necessity of This Devotion", 12), (2144, "Part I. Devotion to Our Blessed Lady in General > Discernment of the True Devotion", 1), (3630, "Part II. The Most Excellent Devotion to Our Blessed Lady > Preliminary Observations", 3), (3812, "Part II. The Most Excellent Devotion to Our Blessed Lady > In What the Perfect Consecration Consists", 2), (4167, "Part II. The Most Excellent Devotion to Our Blessed Lady > Motives, Effects and Practices", 2)]},
 "sayings-desert-fathers": {"lines": (110, 14978), "quoted": 1, "numbered": 1, "run": r"[bB]Ooh|[ft]b[a-z]|an[fst&>]c?[\^&>]* |[©&£%]", "marks": [(110, "Of Flight from Men, and of Silent Contemplation", 7), (867, "Of Fasting and Abstinence", 3), (1340, "Of the Reading of the Scriptures", 3), (1749, "Of How It Is Meet for Us to Weep for Our Sins", 3), (1979, "Of Voluntary Poverty", 2), (2271, "Of Patient Endurance", 2), (2963, "Of Obedience Towards God", 3), (3181, "Of Scrupulous Watchfulness in Our Thoughts and Words", 3), (5013, "Of Love, and Charity, and of the Welcoming of Strangers", 3), (5871, "Of Humility", 3), (7174, "Of Fornication", 2), (7755, "Of the Acceptance of Repentance", 3), (8033, "Of the Fathers Who Wrought Wonderful Works", 3), (8322, "Of the Greatness of the Sublime Rule of the Solitary Life", 3), (8445, "Questions and Answers on the Ascetic Rule", 3)]},
})
CAPS = r"^[^a-z]{30,}$"
OV.update({
 "desales-devout-life": {"sub": [(r"^CHAPTER\b", "Chapter")], "drop": r"Title|Library of Spiritual"},
 "desales-love-of-god": {"drop": r"Latin Words|Index|Title Page|Cover|Frontis", "dropp": CAPS},
 "teresa-interior-castle": {"drop": r"Title Page|^Note$|Introductory Note", "dropp": CAPS + r"|^1\. [^.]{3,120}\. ?2\. [^.]{3,120}\."},
 "catherine-dialogue": {"drop": r"^Text$", "sub": [(r"^Title Page$", "")]},
 "hilton-ladder": {"drop": r"Title Page|An Essay on|Publishers", "sub": [(r"^(CHAPTER|SECTION|PART) ([IVXL]+):? ?", lambda m: m.group(1).capitalize() + " " + m.group(2) + ". ")]},
 "cloud-of-unknowing": {"drop": r"Title Page|Table of the Chapters", "sub": [(r"^(Chapter \d+): ", r"\1. ")]},
 "suso-eternal-wisdom": {"drop": r"^Title$|Foreword"},
 "tauler-inner-way": {"from": r"Sermon I$", "sub": [(r"^Inner Way Title(\. )?", "")]},
 "ruysbroeck-adornment": {"sub": [(r"^Title Page$", "")], "drop": r"Introduction"},
 "desales-maxims": {"from": r"^Maxim 1$", "sub": [(r"^(\d+)$", r"Maxim \1")], "min": 4},
 "therese-thoughts": {"from": r"Love of God"},
 "valuy-fraternal-charity": {"drop": r"Benziger|Translator"},
 "aquinas-summa-virtues": {"summa": 1},
 "newman-apologia": {"drop": r"^Text$", "sub": [(r"^By John Henry.*", "")]},
 "frings-rosary": {"phead": r"^[IVX]+\. [A-Z ]{8,}$", "from": r"(?i)I\. The Name", "sub": [(r"^The (Excellence of the )?Rosary$", "")]},
 "albert-union-with-god": {"phead": r"^(CHAPTER [IVX]+|[A-Z ,\u2014'’-]{12,})$", "from": r"Chapter I\b"},
 "hammer-mary-help": {"drop": r"Benziger|^Rules for|On the Manner"},
 "lady-poverty": {"from": r"(^|> )I\b", "to": r"(?i)spiritual significance"},
 "st-paul-ortus-christi": {"drop": r"^Mother St\. Paul$", "dropp": r"^(Works by the same|SPONSA|PASSIO|MATER|DONA) "},
 "campion-ten-reasons": {"from": r"First Reason"},
 "chrysostom-leaves": {"from": r"^Part I\b", "sub": [(r"\( ", "("), (r"Part (I+)\. the King", r"Part \1. The King")]},
 "ambrose-letters": {"from": r"Letter I\b", "leadnote": 1},
 "bernard-life-of-malachy": {"drop": r"Names of Irish|^St Bernard of Clairvaux's Life", "sub": [(r"^Here begins the life.*", "")]},
 "cell-of-self-knowledge": {"drop": r"1910$"},
 "loyola-before-most-holy": {"drop": r"^Coram Sanctissimo$"},
 "lull-lover-beloved": {"dropp": r"^TRANSLATED FROM"},
 "forbes-athanasius": {"drop": r"Father of Orthodoxy$|^Saint Athanasius$"},
 "costelloe-bonaventure": {"drop": r"^Foreword|Minister-general|^St\. Bonaventure$"},
})
for k in ("forbes-athanasius", "forbes-vincent-de-paul"): OV.setdefault(k, {}).update(drop=r"^Text$"); OV[k]["sub"] = [(r"^Chapter (\d+) ([A-Z '’-]+)$", lambda m: f"Chapter {m.group(1)}. {m.group(2).title()}"), (r"^(The Father of Orthodoxy|Saint Athanasius)$", "")]
OV["rolle-fire-of-love"] = {"from": r"Prologue of Richard Rolle"}
OV["john-cross-spiritual-canticle"] = {"head": r"^(PROLOGUE|SONG OF THE SOUL AND THE BRIDEGROOM|ARGUMENT|EXPLANATION OF THE STANZAS|STANZAS? [IVXLl, ]+?( i •)?)$", "numbered": 1, "start": r"^PROLOGUE$", "stop": r"^INDEX TO PASS", "titled": "no",
  "run": r"^\W*(\d+ )?A SPIRITUAL CANTICLE\b.{0,20}$|OF THE SOUL AND ITS BRIDEGROOM|^\W*[\[(]?STAN\b.{0,12}$"}
OV["john-cross-spiritual-canticle"].update(sub=[(r"XXXVILI|XXXVIlI", "XXXVIII"), (r"^(Stanza XVI) I •$", r"\1")], linesub=[(r"^0 (?=[a-z])", "O "), (r"\\is\b", "us")])

# ---- leftovers that are not part of the work: publishers' lists, indexes, modern notes, printed notes under the text ----
def more(slug, dropp=None, drop=None, sub=(), **k):
    o = OV.setdefault(slug, {}); o.update(k); o["sub"] = list(o.get("sub", [])) + list(sub)
    for key, v in (("dropp", dropp), ("drop", drop)):
        if v: o[key] = f"{o[key]}|{v}" if o.get(key) else v
more("catherine-dialogue", dropp=r"\b1970\b")
more("suso-eternal-wisdom", sub=[(r"^Little Book of Eternal Wisdom Title\. ", "")])
more("bernard-life-of-malachy", to=r"^Additional Notes", sub=[(r"^(Text|Here begins the life.*)?$", "Chapter I")], dropp=r"^The early life of Malachy\. Having")
more("anselm-devotions", to=r"^Indexes")
more("chrysostom-leaves", to=r"^Selection from Burns")
more("desales-love-of-god", drop=r"Other Books")
more("albert-union-with-god", to=r"^The First Seven")
more("desales-maxims", dropp=r"^(Live Jesus!|God be Praised|M\. H\. Gill|Transcriber|Blackletter|Maxim 398 is|The following table)")
more("rolle-fire-of-love", dropp=r"</div")
more("costelloe-bonaventure", dropp=r"Vatican\.\]|Assisi\)\]")
more("quadrupani-light-and-peace", dropp=r"^(NIHIL|IMPRIM|\*)")
more("forbes-athanasius", dropp=r"^\*"); more("forbes-vincent-de-paul", dropp=r"^\*")
more("teresa-interior-castle", drop=r"Subject Index")
more("faber-growth-in-holiness", dropp=r"^JAN ")
more("kinkead-baltimore-catechism", dropp=r"\[In 1966")
more("paulist-sermons", dropp=r"Page \d+$|^New York")
more("life-of-ignatius-spencer", dropp=r"^\[Transcriber")
more("ambrose-letters", dropp=r"^\[To complete")
more("teresa-life", dropp=r"^(Third Edition Enlarged|With additional Notes|MCMIV)")
for k in ("therese-story-of-a-soul", "paulist-sermons", "life-of-ignatius-spencer"):
    more(k, sub=[(r"^((?:Chapter|Book|Letter|Sermon) [IVXLC\d]+) ([A-Za-z])(?!n \d)", lambda m: f"{m.group(1)}. {m.group(2).upper()}")])

# ---- editors' matter inside the text, and headings the source file prints as paragraphs (see also corrections.py) ----
# lead: the line in italics under a chapter number is the chapter's title ("title") or the editor's summary ("drop")
for k in ("cassian-conferences", "cassian-institutes", "sulpicius-martin"): more(k, lead="title")
for k in ("ambrose-duties", "ambrose-repentance-virgins", "augustine-confessions", "augustine-city-of-god", "augustine-christian-doctrine", "augustine-enchiridion", "chrysostom-statues"): more(k, lead="drop")
for k in ("augustine-city-of-god", "augustine-christian-doctrine"): more(k, dropp=r"^—?Argument\s?[-—]")
CAPLINE = r"^[^a-z]*[A-Z]{3}[^a-z]*$"
# modern translations (Pearse 2026, Metlen 1937) and the editor's abstract of Letter 59
more("jerome-letters", skip=r"introduction|letter_(059|093|094|106|149|15[0-4])\.")
more("gregory-nazianzen-orations", start=r"[\"“]?(I|1)\. ", dropp=r"^Gregory Nazianzen, \" Julian|^(Delivered|Preached) at Constantinople")
more("chrysostom-short-works", dropp=r"^The date of the following letter")
more("chrysostom-lazarus", dropp=r"^CONCERNING [^a-z]{30,}")
more("chrysostom-lazarus", dropp=r"^CONCERNING DRUNKARDS")
more("augustine-short-works", dropp=r"^(Erasmus infers|An objection has been raised from its|ST\. Augustin speaks of his work|The Benedictine editors introduce|\[This treatise shows)")
more("vincent-commonitory", drop=r"^A Commonitory$")
more("cyprian-letters", dropp=r"^Argument\.")
more("basil-letters", dropp=r"^\[(A short letter in|Consolatory on|Commendatory on|Included among|Asking a friend|All short and)")
more("boethius-consolation", plevel=5, phead=r"^SUMMARY\.?$")
more("cell-of-self-knowledge", drop=r"^II\. Divers", plevel=5, phead=r"^HERE (AFTER )?(FOLLOWETH|BEGINNETH)")
more("aquinas-prayer", dropp=r"Cardinal Cajetan, [Oo]n")
more("damascene-holy-images", dropp=r"^[⁰¹²³⁴-⁹]")
more("brother-lawrence", dropp=r"^\[\d: ")
more("ambrose-letters", to=r"^Epistola V\b")
more("baker-sermons", to=r"^The End")
more("albert-union-with-god", dropp=r"^(R\. AND T\. WASHBOURNE|The Angelus Series|OF$|Authorized Translations)", plevel=5)
more("teresa-interior-castle", dropp=r"^HERE ENDS THE INTERIOR")
more("therese-story-of-a-soul", dropp=r"^NOTE\.—The above poems")
more("therese-thoughts", drop=r"^Prayer for the Beatification", sub=[(r"^(Suffering|Confidence)$", r"\1"), (r"^S(r\.|aint) Thérèse of the Child Jesus$", "")], min=2)
more("gilli-month-of-mary", dropp=r"^(Copies of this|R\. WASHBOURNE)", plevel=5, phead=r"^(?!'SIR)[^a-z]*[A-Z]{3}[^a-z]*$")
more("hammer-mary-help", dropp=r"\(p\. \d+\)|^Hail Mary, etc\.$|^Indulgence\. ", plevel=5, phead=r"(?i)^(MEDITATION|PRACTICE|PREPARATORY PRAYER|PRAYER OF THE CHURCH|PRAYER|EJACULATION|INDULGENCES)$")
more("valuy-fraternal-charity", phead=r"^CHARITABLE RELIGIOUS$")
more("st-paul-ortus-christi", plevel=5, phead=r"^Point [IVX]+\. ")
more("butler-lives-1", drop=r"^Contents", dropp=r"^(Only Complete and Unabridged|THE LIVES OF THE FATHERS, MARTYRS|VOL\. II|NEW YORK: P\. ?J\.|\d+\. .*\.{6})", phead=CAPLINE)
more("butler-lives-7", dropp=r"^SUPPLEMENT TO SADLIER", plevel=5, phead=CAPLINE)
for k in ("rolle-fire-of-love", "lady-poverty", "life-of-frances-of-rome", "ruysbroeck-adornment"): more(k, plevel=5, phead=CAPLINE)
OV["lady-poverty"]["phead"] = r"^(?!AMEN)[^a-z]*[A-Z]{3}[^a-z]*$"
OV["life-of-frances-of-rome"]["from"] = r"^Chapter I\b"
more("life-of-rita", plevel=5, phead=r"^NOTE TO CHAPTER")
OV["hammer-mary-help"]["min"] = 1
more("gregory-nyssa-macrina", plevel=5, phead=CAPLINE, dropp=r"^\[TO THE MONK")
more("quadrupani-light-and-peace", plevel=5, phead=r"^INSTRUCTIONS FOR DEVOUT")
OV["quadrupani-light-and-peace"]["dropp"] = r"^(NIHIL|IMPRIM)"          # the translator's additions, between asterisks: corrections.starred
more("five-minute-sermons-1", dropp=r"^Rev\. Algernon A\. Brown\.?$")
more("gibbons-faith-of-our-fathers", dropp=r"^Apostolic Church\. Catholic Church\. Protestant|^Name of Place Founder|^\d+\. .*(The Catholic Church (All|Women)|The Apostolic Church The|The Church prescribes|Every Catholic Bishop|The Catholic Church The Prot|The Bishops and Priests|One of the most No|Literally following|Like the Apostle and)")
OV["kinkead-baltimore-catechism"]["dropp"] = r"^\{T\.N\."
more("quadrupani-light-and-peace", **{"from": r"Part First"})
