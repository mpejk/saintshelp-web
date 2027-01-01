"""Corrections to the e-texts (not scans): faults of the transcription, and editors' matter that is not the author's.

Nothing here may change a word of the printed edition. A correction belongs here only if the source file itself or the plain sense
leaves one possible reading; doubtful places stay as they are.

respace.json   words the source file has run together, book by book ("ofthe": "of the")
FIX            (pattern, replacement) for the paragraphs of one book; the importer reports a pattern that matches nothing
romans_notes.json   the translator's notes inside the Romans homilies, exactly as printed there
GREEK          Greek typed in an old keyboard code (a9reth/), written out in Greek letters
"""
import json, os, re

RESPACE = json.load(open(os.path.join(os.path.dirname(__file__), "respace.json"), encoding="utf8"))

GREEK = [
 ("a9reth", "ἀρετή"), ("ltreli/a", "λατρεία"), ("latrei/a", "λατρεία"), ("Latrei/a", "λατρεία"), ("mu=qoj", "μῦθος"), ("qeo/thj", "θεότης"), ("ko/smoj", "κόσμος"),
 ("palateou0rano/j", "palate οὐρανός"), ("9Ermh=j", "Ἑρμῆς"), ("e9rmhnei/a", "ἑρμηνεία"), ("nekromantei/an", "νεκρομαντείαν"), ("h0qikh/", "ἠθική"), ("pa/qoj", "πάθος"),
 ("eu0dai/monej", "εὐδαίμονες"), ("qrhskei/a", "θρησκεία"), ("eu0se/beiais", "εὐσέβεια is"), ("eu0se/beia", "εὐσέβεια"), ("eu0sebei=n", "εὐσεβεῖν"), ("eise/beia", "εὐσέβεια"),
 ("qeose/beia", "θεοσέβεια"), ("patriko\\j nou=j", "πατρικὸς νοῦς"), ("e1laqon", "ἔλαθον"), ("ti/ mempto/n", "τί μεμπτόν"), ("kata\\ skopo\\n diw/kw", "κατὰ σκοπὸν διώκω"), ("skopo/j", "σκοπός"),
 ("a0kro/thtej i0so/thtej", "ἀκρότητες ἰσότητες"), ("ku/rioj sofoi/ tuflou/j", "κύριος σοφοῖ τυφλούς"), ("e\\#wj sfo/dra", "ἕως σφόδρα"), ("qumo/j", "θυμός"), ("o0rgh/", "ὀργή"), ("mh=nij", "μῆνις"),
 ("a0mfoterode/cion", "ἀμφοτεροδέξιον"), ("a0eiki/nhtoj kai\\ poluki/nhioj", "ἀεικίνητος καὶ πολυκίνητος"), ("kai\\ gew=dej skh=noj bri/qei nou=n polufro/ntida", "καὶ γεῶδες σκῆνος βρίθει νοῦν πολυφρόντιδα"),
 ("i0a/j eu0ka/j mou tw= kuriw= a0podw/sw", "τὰς εὐχάς μου τῷ κυρίῳ ἀποδώσω"), ("e0a/n eu0ch/ e0uxh\\n tw= kuri/w=", "ἐὰν εὔξῃ εὐχὴν τῷ κυρίῳ"), ("eu0kh/", "εὐχή"), ("e0piou/sion", "ἐπιούσιον"),
 ("merikh/", "μερική"), ("merikh=", "μερική"), ("yusiognw/mwn", "φυσιογνώμων"), ("o!mmata paid e0rastou=", "ὄμματα παιδεραστοῦ"), ("pau/sasqe, e9tai=roi: ei0mi\\ ga\\r, e0pe/kw de/", "παύσασθε, ἑταῖροι· εἰμὶ γὰρ, ἐπέχω δέ"),
 ("to\\ dwrea\\n pwlou/menon qana/tw mh\\ a0go/raze", "τὸ δωρεὰν πωλούμενον θανάτῳ μὴ ἀγόραζε"), ("praktikh/", "πρακτική"), ("qewrhtikh/", "θεωρητική"), ("ta/j a0ntiqe/seij yeudwnu/mou gnw/sewj", "τὰς ἀντιθέσεις ψευδωνύμου γνώσεως"),
 ("yeudw/numon", "ψευδώνυμον"), ("a9plou/j", "ἁπλοῦς"), ("a0ga/ph", "ἀγάπη"), ("dia/qesij", "διάθεσις"), ("oi0konomi/aj", "οἰκονομίας"), ("a0kthmosu/nhn", "ἀκτημοσύνην"), ("a0kthmosu/nh", "ἀκτημοσύνη"), ("seira/", "σειρά"),
 ("u9likh\\ kih=sij", "ὑλικὴ κτῆσις"), ("logiko/n", "λογικόν"), ("e0pi qumhtiko/n", "ἐπιθυμητικόν"), ("qumiko/n", "θυμικόν"), ("a0na/laboi", "ἀνάλαβοι"), ("kenodoci/a", "κενοδοξία"), ("filarguri/a", "φιλαργυρία"),
 ("a0nqrwpopaqw=j", "ἀνθρωποπαθῶς"), ("a0khdi/a", "ἀκηδία"), ("nou=j", "νοῦς"), ("Swth/r", "Σωτήρ"), ("ge/noito", "γένοιτο"), ("Eu0xaristi/a", "Εὐχαριστία"), ("'Ihsou=j", "Ἰησοῦς"), ("ui9o\\ j Xreisto/j", "υἱὸς Χρειστός"),
 ("ui9o\\ j", "υἱός"), ("stoa\\ )", "στοά)"), ("Oi9 de\\ qeoi\\ pu\\ r Zeni\\ kaqh=menoi h0goro/wnto", "Οἱ δὲ θεοὶ πὰρ Ζηνὶ καθήμενοι ἠγορόωντο"), ("Xruse/w| e0n dape/dw|", "Χρυσέῳ ἐν δαπέδῳ"), ("kaqolikai/", "καθολικαί"),
 ("ai0w=ni", "αἰῶνι"), ("suntetagme/na", "συντεταγμένα"), ("u9posta/sei", "ὑποστάσει"), ("gunai=kaj", "γυναῖκας"), ("gunai=ka", "γυναῖκα"), ("qhlei/aj", "θηλείας"), ("e0comolo/ghsij", "ἐξομολόγησις"), ("diamastu/gwsij", "διαμαστίγωσις"),
]
GREEKRE = re.compile(r"[a-zA-Z][)(]?[/=\\]|[a-z][01289][a-z]|\b9E")

# line-end hyphens that were left in the middle of a word
HYPHEN = {"cassian-conferences", "cassian-institutes", "vincent-commonitory", "sulpicius-martin", "chrysostom-romans", "chrysostom-philippians-colossians", "ephrem-homilies-hymns", "irenaeus-against-heresies", "cyprian-treatises"}

# not part of any work
COLOPHON = re.compile(r"^(THE END\.?|END OF (VOLUME ONE|PART I+|THE FIRST PART)\.?|FOOTNOTES?:|TURNBULL AND SPEARS, PRINTERS.*|ABERDEEN: THE UNIVERSITY PRESS\.|Printed in (England|Great Britain)\b.*|PRINTED IN GREAT BRITAIN.*|THE END\\n.*PRINTERS.*|R\. & ?T\. WASHBOURNE, 4.*|Cox And Wyman.*|BOKSTEL.*DRUKKERIJ.*|\{\d+ blank page\}.*)$")

FIX = {
 "imitation-of-christ": [(r"\bremainis\b", "remains"), (r"\beventh subtlety", "even the subtlety"), (r"such has have been", "such as have been")],
 "julian-revelations": [(r"thou shah not", "thou shalt not")],
 "jerome-letters": [(r"\bI shah be\b", "I shall be")],
 "cyprian-treatises": [(r"our Mother6 the", "our Mother the"), (r"\bin in reality", "in reality"), (r"but it you are not able", "but if you are not able"), (r"\banti matter\b", "and matter"), (r"\bthat l He\b", "that He")],
 "cyril-catechetical-lectures": [(r"\bso an earth", "so on earth")],
 "gregory-nyssa-works": [(r"knowledge450of", "knowledge of")],
 "didache": [(r"\b6for out", "for out"), (r"thou3canst", "thou canst"), (r"the4baptizer", "the baptizer")],
 "palladius-lausiac-history": [(r"\bGod1 and", "God and")],
 "forbes-athanasius": [(r"\bfaithfu1\b", "faithful")],
 "damascene-holy-images": [(r"[⁰¹²³⁴-⁹]+", "")],
 "five-minute-sermons-1": [(r"\bFaster Sunday\b", "Easter Sunday"), (r"\bmast suffer\b", "must suffer"), (r"\\n—usccb\.org/bible:[^\\]*$", "")],
 "five-minute-sermons-2": [(r"\bdaring it\b", "during it"), (r"^\[Page 46 missing\].*$", "")],
 "rolle-fire-of-love": [(r"\s*</div\d?>?\s*$", "")],
 "catherine-dialogue": [(r"‰ge Žnorme et dŽlicat", "âge énorme et délicat"), (r"\bna•ve\b", "naïve"), (r"\bin vi‰", "in viâ")],
 "gregory-nyssa-macrina": [(r"\s?\[\d{3,4} ?[A-D]\]", "")],
 "lady-poverty": [(r"\s*♦[^♦]*♦\s*", " ")],
 "butler-lives-1": [(r"\[oe\]", "œ")],
 "bede-history": [(r"(?<=\S)\(\d{1,4}\)", "")],
 "gibbons-faith-of-our-fathers": [(r"(?<=\S)\(\d{1,3}\)", "")],
 "aquinas-summa-virtues": [(r"\s*\[\*[^\[\]]*(\[[^\[\]]*\][^\[\]]*)*\]", ""), (r"\s*\[(Douay|Vulg)\b[^\]]*\]", ""), (r"(?<=[a-z])\.\. (?=[A-Z])", ". ")],
 "irenaeus-against-heresies": [(r"\bsome/declare\b", "some declare"), (r"\s*\(peri\\ au0ta/&Eaxute\\\)", "")],
 "sulpicius-martin": [],
 "therese-thoughts": [(r"(?<=[a-z])- (?=[a-z])", "-"), (r"\bTTHERE\b", "There"), (r"\bJJESUS\b", "JESUS")],
}

# misprints of the source file in headings
HEAD = {
 "anselm-devotions": [("Argument of the Poslogion", "Argument of the Proslogion")],
 "sulpicius-martin": [("converts a Rubber", "converts a Robber"), ("destroys/Heathen", "destroys Heathen")],
 "cassian-conferences": [("through Jack of", "through lack of"), ("whose lands lsrael", "whose lands Israel"), ("the devil i and", "the devil and"), ("value of the lost of the flesh", "value of the lust of the flesh")],
 "gregory-nyssa-macrina": [("To the Monk Olympius] [960A. Introduction", "Introduction"), (" [988C", ""), ("Body Maeks of", "Body Marks of"), ("Burial. Service", "Burial Service")],
 "ephrem-homilies-hymns": [("Hymn 14 plus", "Hymn 14")],
 "jerome-letters": [("Tomagnus", "To Magnus"), ("From the Ophilus", "From Theophilus")],
}
# headings that stand in the middle of a paragraph: (pattern, heading of the new section)
SPLIT = {
 "ephrem-homilies-hymns": (r"(?:(?<=[.!])|^)(?:\s|\\n)*(XV|XVI|XVII|XVIII|XIX)\.(?:\s|\\n)*(?=\(?Resp\b)", lambda path, m: [f"Hymn {dict(XV=15, XVI=16, XVII=17, XVIII=18, XIX=19)[m.group(1)]}"]),
 "vincent-commonitory": (r"\s*Chapter XlII\. ?The Catholic Doctrine of the Trinity and the Incarnation ?explained\.", lambda path, m: ["Chapter XIII. The Catholic Doctrine of the Trinity and the Incarnation explained"]),
}
def split(slug, secs):
    rx, head = SPLIT[slug]; out = []
    for path, paras in secs:
        if slug == "ephrem-homilies-hymns":       # a number at the end of one paragraph, its response at the head of the next
            j = "\0".join(paras); j = re.sub(r"\b(XV)\0(?=Resp)|\b(XV)\.\0(?=Resp)", "XV. ", j); paras = j.split("\0")
        cur = [path, []]; out.append(cur)
        for p in paras:
            i = 0
            for m in re.finditer(rx, p):
                if p[i:m.start()].strip(): cur[1].append(p[i:m.start()].strip())
                cur = [head(path, m), []]; out.append(cur); i = m.end()
            if p[i:].strip(): cur[1].append(p[i:].strip())
    return [x for x in out if x[1]]

def spaced(s):
    """A space the source file has lost after a stop, comma or colon."""
    s = re.sub(r"(?<=[a-z]{2})([,;:?!])(?=[A-Za-zͰ-Ͽἀ-῿]{2})", r"\1 ", s)
    return re.sub(r"(?<=[a-z]{3})\.(?=[A-Z][a-z])", ". ", s)

def unhyphen(s):
    leave = {"com- rounds", "medi- rated", "ph- esus"}           # misread as well: the word is not certain
    s = re.sub(r"\bpre- (?=eminen)", "pre-", s)
    return re.sub(r"\b([a-z]+)- ([a-z]+)\b", lambda m: m.group() if m.group(2) in ("and", "or", "to", "nor") or m.group() in leave else m.group(1) + m.group(2), s)

def words(slug, s, hcf):
    if GREEKRE.search(s):
        for a, b in GREEK: s = s.replace(a, b)
    if hcf: s = spaced(s)
    t = RESPACE.get(slug)
    if t: s = re.sub(r"[^\W\d_]+", lambda m: t.get(m.group(), m.group()), s)
    if slug in HYPHEN: s = unhyphen(s)
    return s

ROMANS = set(json.load(open(os.path.join(os.path.dirname(__file__), "romans_notes.json"), encoding="utf8")))
def drop_romans_notes(paras):
    """The translator's notes printed in the text of the Romans homilies: manuscript readings, Greek words, references."""
    def f(m): return "\0" if m.group(1) in ROMANS else m.group()
    out = []
    for p in paras:
        p = p.replace(" (flegmainwn, by his riches.", ", by his riches.")
        for _ in range(2): p = re.sub(r"\(([^()]{1,200})\)", f, p)
        p = re.sub(r"\s*\0(?=[,;:.!?)\"”’'])", "", p); p = re.sub(r"\s*\0\s*", " ", p).strip()
        out.append(re.sub(r"\( ", "(", p))
    return out

SOURCE = re.compile(r"^(HIST(OIRE)?\.? D'UNE AME, .*|COUNSELS AND REMINISCENCES|([IVX]+ )?LETTER TO .*)$")
SCRIPTREF = re.compile(r"^(Cf\. )?(I{1,3} |IV )?(Matt|Marc|Mark|Luke|John|Ps|Prov|Cant|Isa?|Isaias|Jer|Job|Apoc|Cor|Rom|Ephes|Titus|Tobias|Wisdom|Ecclus|Eccles|Judith|Kings|Esdras|Zach|Gen|Imit|Office of St)\b[^a-z]{0,3}[^\n]{0,110}$")
def sayings(secs):
    """The Thoughts of St. Therese: each saying is followed by a line naming its source. Give every saying its own section, with the source in the heading."""
    out = []
    for path, paras in secs:
        theme = path[0]; cur = []
        for p in paras:
            if re.fullmatch(r"\[Signed\]|Trans\. D\. Lewis, M\. A\.|\(Spiritual Canticle, Trans\. D\. Lewis\.\)", p): continue
            if SOURCE.match(p):
                n = re.sub(r"\s*\((Her sister .*)\)", "", p)
                small = lambda m: m.group().capitalize()
                n = re.sub(r"HIST(OIRE)?\.? D'UNE AME, ", "Histoire d'une Ame, ", n)
                n = n.replace("CH. ", "ch. ").replace("APPENDIX", "Appendix").replace("COUNSELS AND REMINISCENCES", "Counsels and Reminiscences")
                m = re.match(r"([IVX]+ )?LETTER TO (.*)$", n)
                if m:
                    who = re.sub(r"[^\W\d_]{2,}", small, m.group(2)); who = re.sub(r"\b(Her|Sister|Cousin|Missionary)\b", lambda k: k.group().lower() if k.group() in ("Her",) else k.group(), who)
                    who = who.replace(" De ", " de ").replace(" Du ", " du ").replace("her Sister", "her sister").replace("her Cousin", "her cousin").replace("her Missionary", "her missionary")
                    n = (m.group(1) or "") + "Letter to " + who
                if cur: out.append([[theme, n], cur]); cur = []
                continue
            if SCRIPTREF.match(p) and not re.search(r"[a-z]{4,} [a-z]{3,} [a-z]{2,}", p): continue
            cur.append(p)
        if cur: out.append([[theme], cur])
    return out

def reprint(secs):
    import kinkead
    used = set()
    for sec in secs:
        new = []
        for p in sec[1]:
            for i, (a, b) in enumerate(kinkead.R):
                q = re.sub(a, b, p)
                if q != p: used.add(i); p = q
            if p.strip(): new.append(p.strip())
            new += [x for a, x in kinkead.AFTER if re.search(a, p)]
        sec[1] = new
        sec[0] = [h.replace("Basic Catholic Prayers", "Prayers") for h in sec[0]]
    # word for word against the pictures of the print (archive.org, explanationofbal00kink)
    for old, new in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "kinkead-print.json"), encoding="utf8")):
        hit = 0
        for sec in secs:
            for k, p in enumerate(sec[1]):
                if old in p: sec[1][k] = p.replace(old, new); hit += 1
        if hit != 1: print("!! kinkead-print: found", hit, "times:", old)
    for i, (a, _) in enumerate(kinkead.R):
        if i not in used: print("!! kinkead: correction matches nothing:", a)
    return [x for x in secs if x[1]]

# The source file lacks pages 46 and 47 of this book: read from another copy of the same printing (archive.org, fiveminutesermon02paul, pictures 51 and 52)
P46 = ["And they received the gentle answer, \"Do nothing more than that which is appointed you.\"",
 "And the profligate Roman soldiers asked him, saying: \"What shall we do?\" And he said to them: \"Do violence to no man; neither calumniate any man, and be content with your pay.\"",
 "We see from these answers how penance and salvation are within the reach of all. With the people—i.e., those who were of the House of Israel—St. John was more strict, saying: \"He that hath two coats let him give to him that hath none, and he that hath meat let him do in like manner.\"",
 "Now, to every one of us penance consists in banishing from our hearts every grievous sin. This can be done by a good confession and faithful performance of what is enjoined by the confessor.",
 "After such a preparation we cannot fail to make a worthy Christmas Communion."]
P47 = ["Thou shalt call his name Jesus. For he shall save his people from their sins.",
 "There is no day, my dear brethren, in the whole year which is so joyfully looked forward to as that which is now almost dawning on us. Old and young, rich and poor, good and bad, all have some happy memories of Christmas, some bright hopes attached to it, and a warm place in the heart for it. To many, it is true, this joy is only worldly; it is that, perhaps, of having a good dinner, of receiving nice presents, of meeting pleasant friends. Still, even these joys are not displeasing to our Lord; he is not angry if we are happy now, even if it is not altogether for his sake. The only pleasures which he would deny us are those which come from the breaking of his laws; specially from drunkenness and impurity, which are too apt to prevail in these holiday times.",
 "Still, though he does not grudge us innocent pleasures, he would fain have us think more of the real joy, far above all others, which this beautiful day ought to bring us. This real and lasting joy is that on this day he, the Saviour of the world, first appeared in it; that he came on this day to free us from sin, to open the way for us to that pure happiness which alone can for ever satisfy our souls. And not only to enable us to have a claim by a late repentance to that happiness when we die, but to give us a foretaste of it now; not only to free us from sin in the next world, but to do it now and here.",
 "What is the reason, then, my brethren, that we do not make this the first joy of our hearts on Christmas day, as our Lord wishes that we should, instead of thinking so much of those others, which should be only reminders of it? There is only one reason possible, and that is, that we do not feel the weight and burden and misery of sin as it really is; that we wish indeed to escape from its punishment, but not from itself; it is because we do not really hate our sins as they should be hated that it does not fill us with joy to remember that the divine Child was this day born to save us from them.",
 "Yes, this is the reason why we do not feel the joy, "]
def pages46(secs):
    out = []
    for path, ps in secs:
        i = next((i for i, p in enumerate(ps) if p == "[46]" or p.endswith("received the gentle …")), None)
        if i is None: out.append([path, ps]); continue
        a = ps[i]; j = next(j for j, p in enumerate(ps) if p.startswith("… which should be our chief one"))
        out += [[path, ps[:i] + [a.replace("And they received the gentle …", P46[0])] + P46[1:]], [path[:-1] + ["Sermon XII. Christmas Eve"], P47[:-1] + [P47[-1] + ps[j][2:]] + ps[j + 1:]]]
    assert len(out) == len(secs) + 1, "pages 46 and 47"; return out

def correct(slug, secs, src):
    """Called by the importer for every book that does not come from a scan."""
    hcf = src == "hcf"; used = set()
    if slug == "therese-thoughts": secs = sayings(secs)
    out = []
    for path, paras in secs:
        if slug == "chrysostom-romans": paras = drop_romans_notes(paras)
        new = []
        for p in paras:
            if COLOPHON.match(p): continue
            p = re.sub(r"(\\n|\s)*\[USCCB:[^\]]*\]", "", p)
            for i, (a, b) in enumerate(FIX.get(slug, ())):
                q = re.sub(a, b, p)
                if q != p: used.add(i); p = q
            p = words(slug, p, hcf).strip()
            if re.search(r"[A-Za-z]{2}", p): new.append(p)
        path = [words(slug, x, hcf) for x in path]
        for a, b in HEAD.get(slug, ()): path = [x.replace(a, b) for x in path]
        if slug == "aquinas-summa-virtues": path = [re.sub(r"\s*\[\*.*$", "", x) for x in path]
        if new: out.append([path, new])
    if slug in SPLIT: out = split(slug, out)
    if slug == "five-minute-sermons-2": out = pages46(out)
    if slug == "kinkead-baltimore-catechism": out = reprint(out)
    for i, (a, _) in enumerate(FIX.get(slug, ())):
        if i not in used: print(f"!! {slug}: correction matches nothing: {a}")
    return out
