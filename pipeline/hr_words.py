"""Croatian words, for reading the scans: which words are real, how old spellings relate to new ones, and which misreadings are certain.

The list is the hunspell dictionary of Croatian (npm package dictionary-hr, unpacked into RAW/hr/dictionary) with every ending,
and the words that many of the old books share. It only judges words; it never changes the spelling of a book."""
import collections, glob, os, pickle, re

WORD = re.compile(r"[^\W\d_]+(?:['’][^\W\d_]+)?")

def expand(folder):
    aff = open(folder + "/index.aff", encoding="utf8").read().split("\n"); R = collections.defaultdict(list); seen = {}
    AF = [l.split()[1].split("#")[0] for l in aff if l.startswith("AF ")][1:]
    for l in aff:
        p = l.split()
        if len(p) < 4 or p[0] not in ("SFX", "PFX") or len(p) == 4 and p[2] in "YN" and p[3].isdigit(): continue
        a, _, cont = p[3].partition("/"); R[p[1]].append((p[0], "" if p[2] == "0" else p[2], "" if a == "0" else a, p[4] if len(p) > 4 else ".", cont))
    flags = lambda s: [s[i:i + 2] for i in range(0, len(s), 2)]; out = set()
    def fits(kind, cond, w):
        c = seen.get((kind, cond)) or seen.setdefault((kind, cond), re.compile(cond + "$" if kind == "SFX" else "^" + cond)); return c.search(w)
    def app(w, fs, depth=0):
        for f in fs:
            for kind, strip, add, cond, cont in R.get(f, ()):
                if kind == "SFX":
                    if strip and not w.endswith(strip) or not fits(kind, cond, w): continue
                    n = (w[:-len(strip)] if strip else w) + add
                else:
                    if strip and not w.startswith(strip) or not fits(kind, cond, w): continue
                    n = add + w[len(strip):]
                out.add(n.lower())
                if not depth and cont: app(n, flags(cont), 1)
                if kind == "PFX" and not depth: app(n, [x for x in fs if x != f and R.get(x) and R[x][0][0] == "SFX"], 1)
    for l in open(folder + "/index.dic", encoding="utf8").read().split("\n")[1:]:
        w, _, f = l.split("\t")[0].strip().partition("/")
        if w: out.add(w.lower()); app(w, flags(AF[int(f) - 1]) if f.isdigit() else flags(f) if f else [])
    return out

# old spelling → new spelling; every step may or may not apply
OLD = [("medju", "među"), ("gj", "đ"), ("dj", "đ"), ("ie", "ije"), ("ie", "je"), ("je", "ije"), ("rje", "re"), ("ije", "je"), ("srdc", "src"), ("srdč", "srč"), ("tje", "će"), ("dc", "c"), ("tc", "c"), ("dk", "tk"), ("zk", "sk"), ("bk", "pk"), ("žk", "šk"), ("dč", "č"), ("zt", "st"), ("bč", "pč"), ("bć", "pć"), ("žb", "žb"), ("vs", "sv"),
       ("izs", "is"), ("izk", "isk"), ("izp", "isp"), ("izt", "ist"), ("razs", "ras"), ("razp", "rasp"), ("razk", "rask"), ("razt", "rast"), ("razc", "rasc"), ("bezk", "besk"), ("bezp", "besp"), ("uzk", "usk"), ("uzp", "usp"), ("uzt", "ust"), ("odp", "otp"), ("odk", "otk"), ("odt", "ot"), ("odh", "oth"), ("podp", "potp"), ("podk", "potk"), ("obć", "opć"), ("nadk", "natk"), ("nadp", "natp"), ("sb", "zb"), ("sg", "zg"), ("sd", "zd"),
       ("jerus", "jeruz"), ("izrael", "izrael"), ("israel", "izrael"), ("krst", "kršć"), ("krist", "krist"), ("hrist", "krist"), ("evangj", "evanđ"), ("evang", "evanđ"), ("angj", "anđ"), ("anj", "anđ"), ("er", "r"), ("eti", "jeti"), ("iti", "jeti"), ("i", "ije"), ("i", "je"), ("ćah", "ća"), ("krjep", "krep"), ("grješ", "greš"), ("naž", "naž"), ("sakramenat", "sakrament"), ("proti", "protiv"), ("prama", "prema")]
ENDS = [("ah", "a"), ("ih", "a"), ("ijuh", "i"), ("om", "em"), ("em", "om"), ("i", "ima"), ("imi", "im"), ("ami", "ama"), ("am", "ama"), ("im", "ima"), ("jeh", "ih"), ("ijeh", "ih"), ("ijem", "im"), ("iem", "im"), ("ieh", "ih"), ("ijemi", "im"), ("oj", "om"), ("dne", "dana"), ("še", "h"), ("aše", "ao"), ("jaše", "io"), ("jahu", "ili"), ("ahu", "ali"), ("avši", "ati"), ("ivši", "iti"), ("av", "ati"), ("iv", "iti"), ("uć", "u"), ("eć", "e"), ("ći", "ti"), ("e", "a"), ("u", "a"), ("ju", "đu"), ("a", ""), ("nost", "an"), ("nosti", "an"), ("nošću", "an"), ("telj", "ti"), ("ost", "")]
PRE = ("ne", "naj", "pre", "u", "po", "pri", "iz", "za", "na", "od", "o", "s", "do", "raz", "pred", "nad", "sve", "polu", "pro", "ob", "bez", "is", "ras", "uz", "nada", "blago", "bogo")

PLAIN = str.maketrans("àáâèéêȅȁȉȍȕìíîòóôùúû", "aaaeeeeaiouiiiooouuu")
class Words:
    """known(w): a real word, in old or new spelling.   fix(w): the certain correction of a misreading, or the word itself."""
    def __init__(self, raw):
        f = raw + "/hr/words.pkl"
        if not os.path.exists(f):
            D = expand(raw + "/hr/dictionary"); df = collections.Counter(); cf = collections.Counter()
            for p in sorted(glob.glob(raw + "/hr/txt/*.txt")):
                c = collections.Counter(w.lower() for w in WORD.findall(re.sub(r"[-¬]\s*\n\s*", "", open(p, encoding="utf8").read()))); cf.update(c); df.update(c.keys())
            pickle.dump((D, {w: n for w, n in df.items() if n > 1}, {w: n for w, n in cf.items() if n > 1}), open(f, "wb"))
        self.dict, self.df, self.cf = pickle.load(open(f, "rb")); self.memo = {}; self.fixes = {}; self.extra = set()

    def modern(self, w):                                  # the spellings this word may have today
        out = {w}
        for a, b in OLD:
            for x in list(out):
                if a in x and a != b:
                    out.add(x.replace(a, b, 1)); out.add(x.replace(a, b))
            if len(out) > 60: break
        for x in list(out):
            for a, b in ENDS:
                if x.endswith(a) and len(x) - len(a) > 2: out.add(x[:-len(a)] + b)
        return out

    def known(self, w):
        w = w.lower().replace("’", "'")
        if w in self.memo: return self.memo[w]
        if re.search("[àáâèéêȅȁȉȍȕìíîòóôùúû]", w): x = w.translate(PLAIN); return self.known(x)                 # accents some prints set (sâm, farisejâ)
        k = w not in SURE and (len(w) < 3 or w in self.dict or w in self.extra)
        if w in SURE: self.memo[w] = False; return False
        if not k and self.df.get(w, 0) >= 3: k = not self.slip(w)
        if not k: k = any(x in self.dict for x in self.modern(w))
        if not k:
            for p in PRE:
                if w.startswith(p) and len(w) - len(p) > 3 and any(x in self.dict for x in self.modern(w[len(p):])): k = True; break
        self.memo[w] = k; return k

    def cands(self, w):
        out = {}
        for a, b in SLIPS:
            i = w.find(a)
            while i >= 0:
                c = w[:i] + b + w[i + len(a):]; n = self.cf.get(c, 0)
                if n >= 25 and (c in self.dict or self.df.get(c, 0) >= 8): out[c] = n
                i = w.find(a, i + 1)
        return out
    def slip(self, w):                                    # a misreading that several scans share: far rarer than the word it stands for
        return w not in self.dict and any(n > 20 * self.cf.get(w, 0) for n in self.cands(w).values())
    def fix(self, w):
        if not re.search(r"[^\W\d_]", w): return w
        l = w.lower()
        if l not in self.fixes:
            r = SURE.get(l, l)
            if r == l and len(l) > 2 and not (self.known(l) if not re.search(r"\d", l) else False):
                c = sorted(self.cands(l).items(), key=lambda x: -x[1])
                if c and (len(c) == 1 or c[0][1] > 8 * c[1][1]): r = c[0][0]
            self.fixes[l] = r
        r = self.fixes[l]
        if r == l: return w
        if w[0].isupper() and not w.isupper() and self.cf.get(r, 0) < 150: return w      # may be a name
        return r.upper() if w.isupper() else r[0].upper() + r[1:] if w[0].isupper() else r
SURE = {"sree": "srce", "sreu": "srcu", "srea": "srca", "sreo": "srce", "sreem": "srcem", "sreima": "srcima", "sreca": "sreća", "ijudi": "ljudi", "ijubav": "ljubav", "ijubavi": "ljubavi", "buduč": "buduć", "koii": "koji", "svoie": "svoje", "niegova": "njegova"}
# what the scanner takes for what
SLIPS = [("ij", "lj"), ("lj", "ij"), ("1j", "lj"), ("tj", "lj"), ("Ij", "lj"), ("č", "ć"), ("ć", "č"), ("c", "č"), ("c", "ć"), ("ė", "č"), ("é", "č"), ("é", "ć"), ("è", "č"), ("ê", "č"), ("e", "c"), ("c", "e"), ("ce", "će"), ("ee", "će"), ("ee", "če"), ("eč", "če"), ("s", "š"), ("š", "s"), ("ś", "š"), ("z", "ž"), ("ž", "z"), ("ż", "ž"), ("ź", "ž"), ("g", "š"), ("5", "š"), ("5", "s"), ("8", "š"), ("6", "č"), ("6", "ć"), ("6", "o"), ("0", "o"), ("1", "l"), ("1", "i"),
         ("d", "đ"), ("đ", "d"), ("gi", "gj"), ("gI", "gj"), ("i", "j"), ("j", "i"), ("l", "i"), ("i", "l"), ("t", "l"), ("l", "t"), ("i", "t"), ("t", "i"), ("f", "t"), ("t", "f"), ("ii", "n"), ("ii", "u"), ("n", "u"), ("u", "n"), ("u", "ti"), ("ti", "u"), ("ni", "m"), ("m", "ni"), ("in", "m"), ("m", "in"), ("rn", "m"), ("m", "rn"), ("nj", "uj"), ("uj", "nj"), ("iij", "nj"), ("vv", "v"), ("v", "r"), ("r", "v"), ("h", "b"), ("b", "h"), ("k", "h"), ("o", "e"), ("e", "o"), ("a", "o"), ("o", "a"), ("a", "e"), ("e", "a"), ("p", "o"), ("d", "cl"), ("cl", "d"), ("li", "h"), ("h", "li"), ("ll", "li"), ("y", "v"), ("w", "v"), ("ü", "u"), ("ö", "o"), ("ä", "a"), ("ó", "o"), ("à", "a"), ("á", "a"), ("â", "a"), ("í", "i"), ("ì", "i"), ("î", "i"), ("ú", "u"), ("ù", "u")]
