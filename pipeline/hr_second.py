#!/usr/bin/env python3
"""A second reading of the same printed pages, held against the finished text of a book, word by word and sign by sign.

  python3 pipeline/hr_second.py RAW slug READING [--write]      READING: RAW/hr/txt/<READING>.txt, our own reading of the page scans (tesseract, hrv, 300 dpi)

Nothing is invented: every correction is what the other reading has at the same place of the same page.
- A word that is no word in the text, and a real one in the second reading, is taken from there.
- Two real words that differ ("če" and "će", "narodi" and "naredi"): the one that far better fits the words beside it (how often the library has these words next
  to each other). Never when the two are only an old and a new spelling: the second reader likes to modernise.
- A stretch that is mostly no words, and all real words in the second reading, is taken whole. A word printed once and read twice goes; one the first reading
  skipped in the middle of a line comes back.
- Signs: a full stop, colon or comma that stands where none can stand, and is not in the second reading; signs a scan leaves behind (" . ", "»«").
- A word no list knows, but which both readings have (and not at the end of a line, where half a word could stand), was printed so: it goes into
  pipeline/hr-seen.json and is no longer held for doubtful (hr_pack.py).
Headings stay as they are. Without --write it only counts and shows samples. hr_import.py applies it at the end of a book when its settings have "second"."""
import bisect, collections, difflib, glob, json, math, os, pickle, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hr_words import Words, WORD, PLAIN
HERE = os.path.dirname(os.path.abspath(__file__)); SEEN = HERE + "/hr-seen.json"; TEXTS = os.path.join(HERE, "../library/hr/texts")

def tokens(t): return [(m.group(), m.start(), m.end()) for m in WORD.finditer(t)]
def reading(f):
    t = open(f, encoding="utf8", errors="replace").read().replace("\u00ad", "-").replace("¬", "-")
    t = re.sub(r"\n[^\n]{0,60}\n*\f\n*|\f", "\n", t)                                             # what stands at the very foot of a page
    return re.sub(r"(\w)[-–—] ?\n+ ?(?=[a-zčćžšđ])", r"\1", t)
def align(a, b):
    """pairs (i, j) of places that belong together: runs of four words that occur once in both, in order; then difflib between them"""
    def grams(x):
        d = {}
        for i in range(len(x) - 3): k = tuple(x[i:i + 4]); d[k] = -1 if k in d else i
        return d
    A, B = grams(a), grams(b); m = sorted((i, B[k]) for k, i in A.items() if i >= 0 and B.get(k, -1) >= 0)
    tail, at, prev = [], [], [None] * len(m)                                                      # longest rising row
    for n, (_, j) in enumerate(m):
        p = bisect.bisect_left(tail, j)
        if p == len(tail): tail.append(j); at.append(n)
        else: tail[p] = j; at[p] = n
        prev[n] = at[p - 1] if p else None
    row, n = [], at[-1] if at else None
    while n is not None: row.append(m[n]); n = prev[n]
    pairs = {}; i0 = j0 = 0
    for i, j in row[::-1] + [(len(a), len(b))]:
        if i > i0 or j > j0:
            if 0 < i - i0 < 1500 and 0 < j - j0 < 1500:
                for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a[i0:i], b[j0:j], autojunk=False).get_opcodes():
                    if op == "equal": pairs.update((i0 + i1 + k, (j0 + j1 + k, j0 + j1 + k + 1)) for k in range(i2 - i1))
                    elif op == "replace": pairs[(i0 + i1, i0 + i2)] = (j0 + j1, j0 + j2)
        if i < len(a):
            for k in range(4): pairs[i + k] = (j + k, j + k + 1)
        i0, j0 = max(i0, i + 4), max(j0, j + 4)
    return pairs
def near(x, y, r=.67): return difflib.SequenceMatcher(None, x.lower(), y.lower(), autojunk=False).ratio() >= r and abs(len(x) - len(y)) <= 3

def accent(w, W):
    """a word that is known with another accent (cuvati, neznabožaćka): both readings may have missed the same small sign"""
    return any(x != w and W.known(x) for i, c in enumerate(w) for x in (w[:i] + y + w[i + 1:] for y in {"c": "čć", "č": "ć", "ć": "č", "s": "š", "z": "ž", "d": "đ"}.get(c, ""))) or any(W.known(x) for x in (w.replace("ć", "č"), w.replace("č", "ć")) if x != w)
LIKE = {"n": "uhrm", "u": "nao", "z": "gž", "g": "z", "i": "ltj", "l": "it", "t": "lir", "e": "cos", "c": "eo", "o": "ceag", "h": "bkn", "b": "h", "a": "uoes", "s": "ag", "r": "tng", "m": "n", "j": "i", "k": "h", "p": "v", "v": "py", "f": "t"}
def slip(w, W):
    """a word one worn letter away from a common one ("zospodar", "ngodio", "iizabran"): two readings of a broken letter may agree and still be wrong"""
    common = lambda x: x in W.dict or W.df.get(x, 0) >= 8
    return common(w[1:]) or common(w[:-1]) and w[-1] not in "aeiouhm" or any(common(w[:i] + y + w[i + 1:]) for i, c in enumerate(w) for y in LIKE.get(c, "")) or any(common(w[:i] + w[i + 1:]) for i in range(1, len(w)) if w[i] == w[i - 1])

SHORT = set("a i u o s k e da ga je ju mu mi ti si se su sa za ne ni li na no te ta tu to po od do iz ih im ja on bi ću će ko uz ob oh ah eh ej aj oj vi va ma pa jê pô k' s' sv bl dr br st gl pr tj sam sad ča ća št nj os up um zô zu ni ij už eno evo sâ kô do bo be ii iv vi ix xi xv xx iii".split())
class Pairs:
    """how often the library has a word, and two words next to each other"""
    def __init__(self, root):
        f = root + "/hr/pairs.pkl"
        if not os.path.exists(f):
            one, two, cap = collections.Counter(), collections.Counter(), collections.Counter()
            for p in sorted(glob.glob(TEXTS + "/*.txt")):
                for l in open(p, encoding="utf8"):
                    if l.startswith("#"): continue
                    cap.update(w.lower() for w in re.findall(r"(?<=[a-zčćžšđ,] )[A-ZČĆŽŠĐ][a-zčćžšđ]+", l))                  # names, in the middle of a sentence
                    for s in re.split(r"[^\w\s'’-]+|\\n", l.lower()):
                        w = WORD.findall(s); one.update(w); two.update(zip(w, w[1:]))
            pickle.dump((one, dict(two), cap), open(f, "wb"))
        self.one, self.two, self.cap = pickle.load(open(f, "rb")); self.N = sum(self.one.values())
    def fits(self, l, w, r, own=0):                                                              # log of the chance of w between l and r; own: this very place already counts once
        p = lambda x, o=0: (max(0, self.one.get(x, 0) - o) + .05) / self.N; K = 6
        s = math.log(p(w, own))
        if l: s = math.log((max(0, self.two.get((l, w), 0) - own) + K * p(w, own)) / (self.one.get(l, 0) + K))
        if r: s += math.log((max(0, self.two.get((w, r), 0) - own) + K * p(r)) / (max(0, self.one.get(w, 0) - own) + K))
        return s

ABBR = set("sv bl dr br gl str pr npr tj itd itj st kr presv god knj izr izl izv mat mark luk iv ivan djel dj rim kor gal ef fil kol sol tim tit jak petr jud otk ps psal prov prop pj sir izai iz jer ez dan os joel am mih zah mal gen exod lev num deut reg cor act apoc hebr joan matth marc luc ibid cit loc op cap lib serm hom epist aug tom ad conf pag sq sqq vol ser hier chrys greg bern thom amb nauč pogl čl toč sek red vidi isp usp o p m g d k t n s v j r i a b c l f h z e u q ul br min max tz zv tzv t.zv bož blaž pok čas rkp".split())
def tools(W, names):
    names = {n.lower() for n in names}; low1 = lambda w: w.lower().replace("’", "'")
    ok = lambda w: w.lower() in names or (low1(w) in SHORT if len(w) < 3 else W.known(w))
    sure = lambda w: low1(w) in SHORT if len(w) < 3 else w.lower() in names or W.df.get(w.lower(), 0) >= 5 or any(x in W.dict for x in W.modern(w.lower()))
    return low1, ok, sure
def damaged(T, other, W, names):
    """stretches of a worn page, where a third of the words are none: taken whole from the second reading, if that is clean there"""
    low1, ok, _ = tools(W, names); a, b = tokens(T), tokens(other); P = align([low1(w) for w, _, _ in a], [low1(w) for w, _, _ in b]); edits = []; shown = []
    at = [P[i][0] if isinstance(P.get(i), tuple) else None for i in range(len(a))]; firm = [at[i] is not None and (i + 1 < len(a) and at[i + 1] == at[i] + 1 or i and at[i - 1] == at[i] - 1) for i in range(len(a))]
    bad = [i for i, (w, _, _) in enumerate(a) if not ok(w)]; runs = []
    for i in bad:
        if runs and i - runs[-1][-1] <= 4: runs[-1].append(i)
        else: runs.append([i])
    last = 0
    for run in runs:
        i, k = run[0] - 1, run[-1] + 1
        while i > 0 and not (firm[i] and ok(a[i][0])): i -= 1
        while k < len(a) - 1 and not (firm[k] and ok(a[k][0])): k += 1
        if len(run) < 3 or i <= 0 or k >= len(a) - 1 or a[i][2] < last or at[i] is None or at[k] is None or not 0 < at[k] - at[i] <= 90 or len(run) < .3 * (k - i - 1): continue
        s, e = a[i][2], a[k][1]; old = T[s:e]; new = other[b[at[i]][2]:b[at[k]][1]]; words = [w for w, _, _ in b[at[i] + 1:at[k]]]
        if "\n" in old or "\u2028" in old or "\n\n" in new or not words or not .6 < len(new) / max(1, len(old)) < 1.7 or sum(not ok(w) for w in words) > min(.12 * len(words), .25 * len(run)): continue
        new = re.sub(r"\s+", " ", new)
        if re.search(r"[|_~\\^<>=*•{}\[\]§©®]|- (?=[A-ZČĆŽŠĐ])|[a-zčćžšđ][A-ZČĆŽŠĐ]|[A-ZČĆŽŠĐ]{3}|(?<!\d)\d{1,3} [a-zčćžšđ]", new): continue
        edits.append((s, e, new)); shown.append(("damaged stretch", T[max(0, s - 25):s], old, new, T[e:e + 25])); last = e
    for s, e, new in reversed(edits): T = T[:s] + new + T[e:]
    return T, shown
def second(lines, other, W, names=(), P2=None):
    low1, ok, sure = tools(W, names)
    BR = "\u2028"; lines = [l.replace("\\n", BR) for l in lines]
    body = [n for n, l in enumerate(lines) if l and not l.startswith("#")]; T, worn = damaged("\n".join(lines[n] for n in body), other, W, names); a, b = tokens(T), tokens(other)
    la, lb = [low1(w) for w, _, _ in a], [low1(w) for w, _, _ in b]; P = align(la, lb); edits, seen, log, shown = [], set(), collections.Counter({"damaged stretch": len(worn)}), worn; own = collections.Counter(la)
    def edge(i, left):                                                                            # the word before / after place i, if no sign stands between
        j = i - 1 if left else i + 1
        if not 0 <= j < len(a): return None
        g = T[a[j][2]:a[i][1]] if left else T[a[i][2]:a[j][1]]
        return la[j] if g == " " else None
    def put(s, e, new, kind):
        old = T[s:e]
        if "\n" in old or BR in old or old == new: return False
        edits.append((s, e, new)); log[kind] += 1; shown.append((kind, T[max(0, s - 25):s], old, new, T[e:e + 25])); return True
    def badcase(old, new, one): return one and old[0].isupper() != new[0].isupper() or re.search(r"[a-zčćžšđ][A-ZČĆŽŠĐ]|[A-ZČĆŽŠĐ]{2}[a-zčćžšđ]|\w- ", new) or one and " " in new and re.search(r" [A-ZČĆŽŠĐ]", new) and not re.search(r" [A-ZČĆŽŠĐ]", old)
    def text(s, t): return re.sub(r"\s+", " ", other[b[s][1]:b[t - 1][2]])
    def word(p, q):                                                                               # one word against one word
        u, v = a[p][0], b[q][0]; x, y = la[p], lb[q]
        if x.translate(PLAIN) != x and near(x.translate(PLAIN), y, .6): return                      # an accent that is printed (farisejâ) and that the second reader passed over
        if badcase(u, v, True) or P2 and any(z != y and P2.one.get(z, 0) > 8 * P2.one.get(y, 0) + 8 for z in (y.replace("ć", "č"), y.replace("č", "ć"), y.replace("š", "s", 1), y.replace("ž", "z", 1))): return        # "sušićave": misread there as well
        if not ok(u):
            if ok(v) and sure(v) and (min(len(u), len(v)) > 3 and near(u, v) or abs(len(u) - len(v)) <= 1 and near(u, v, .34 if len(u) > 2 else 0) and P2 and P2.fits(edge(p, True), y, edge(p, False)) > P2.fits(edge(p, True), x, edge(p, False), 1) + 3): put(a[p][1], a[p][2], v, "no word")
            elif not ok(v): log["both unknown"] += 1
        elif P2 and ok(v) and sure(v) and u[0].islower():
            if y in W.modern(x) or x in W.modern(y) or W.modern(x) & W.modern(y) & W.dict and not (sorted(x) != sorted(y) and len(x) == len(y) and re.sub("[čć]", "c", x) == re.sub("[čć]", "c", y)): return    # old and new spelling
            if not near(u, v, .5 if min(len(u), len(v)) < 5 else .7): return
            g = P2.fits(edge(p, True), y, edge(p, False)) - P2.fits(edge(p, True), x, edge(p, False), 1)
            if g > (7 if own[x] >= 5 and own[x] > own[y] else 5): put(a[p][1], a[p][2], v, "fits better")
            elif g > 0: log["left as it is"] += 1
    for k, (j1, j2) in P.items():
        if isinstance(k, int):
            w = a[k][0]; z = b[j1][0]
            if P2 and w[0] in "SŠCČĆZŽVOUPKJ" and z == w.lower() and k and T[a[k - 1][2]:a[k][1]] == " " and a[k - 1][0].lower() not in ("sv", "bl", "gosp", "dr") and "\n" not in other[max(0, b[j1][1] - 2):b[j1][1]] and P2.one.get(z, 0) > 40 and P2.cap.get(z, 0) < P2.one[z] * .3: put(a[k][1], a[k][2], z, "small letter")
            if len(w) > 4 and w[0].islower() and not ok(w) and not accent(w.lower(), W) and not slip(w.lower(), W) and "\n" not in other[max(0, b[j1][1] - 1):b[j1][2] + 1]: seen.add(w.lower()); log["confirmed"] += 1
            continue
        i1, i2 = k; n, m = i2 - i1, j2 - j1; mine = [ok(a[i][0]) for i in range(i1, i2)]; theirs = all(ok(b[j][0]) and sure(b[j][0]) for j in range(j1, j2))
        whole = 1 < n == m <= 6 and theirs and not all(mine) and near("".join(la[i1:i2]), "".join(lb[j1:j2]), .8) and not re.search(r"[^\w\s'’-]", text(j1, j2)) and not badcase(a[i1][0], text(j1, j2), True)
        if whole: put(a[i1][1], a[i2 - 1][2], text(j1, j2), "split or joined")
        elif n == m and (n <= 6 or not theirs):
            for q in range(n): word(i1 + q, j1 + q)
        elif theirs and not all(mine):
            inner = other[b[j1][1]:b[j2 - 1][2]]; new = text(j1, j2); same = near("".join(la[i1:i2]), "".join(lb[j1:j2]))
            if n <= 4 and m <= 4 and same and not re.search(r"[^\w\s'’-]", new):
                if not badcase(a[i1][0], new, True): put(a[i1][1], a[i2 - 1][2], new, "split or joined")
            elif 3 <= n <= 60 and 3 <= m <= 60 and mine.count(False) >= .4 * n and .6 < len(new) / max(1, a[i2 - 1][2] - a[i1][1]) < 1.6 and "\n\n" not in inner and not re.search(r"\d|[A-ZČĆŽŠĐ]{3}|[^\w\s.,;:!?„“”»«'’()—–-]", new) and not badcase("x", new, False): put(a[i1][1], a[i2 - 1][2], new, "whole stretch")
        elif n == m:
            for q in range(n): word(i1 + q, j1 + q)
    done = sorted((s, e) for s, e, _ in edits); starts = [s for s, _ in done]
    def free(s, e): i = bisect.bisect_right(starts, e); return not (i and done[i - 1][1] >= s)
    for k, v in P.items():
        if not isinstance(k, int) or k + 1 >= len(a): continue
        j = v[0]; x = P.get(k + 1); s, e = a[k][2], a[k + 1][1]; g = T[s:e]
        if isinstance(x, tuple) and x[0] == j + 1:                                                # the same two words side by side in both: the signs between them
            h = other[b[j][2]:b[j + 1][1]]; broke = "\n" in h; h = re.sub(r"\s+", " ", h)
            if "\n" in g or BR in g or g == h or not free(s, e): continue
            nxt = a[k + 1][0]; small = nxt[0].islower(); c = P2.two.get((la[k], la[k + 1]), 0) if P2 else 0
            if re.fullmatch(r"[\s.'`´‘’:;*•·°_|~\\^<>=\"“”«»,-]+", g) and h == " " and (len(g.strip()) > 1 or g.strip() not in ".,;:-") and re.search(r"[*•·°_|~\\^<>=]|\s[.,;:'`´‘’]+\s", g): put(s, e, " ", "signs")
            elif g == ". " and small and la[k] not in ABBR and len(la[k]) > 2 and h in (" ", ", ", "; ", ": ", "? ", "! "): put(s, e, h, "full stop inside")
            elif g in (": ", "; ", "! ", "? ", "' ", "‘ ", "’ ", "- ", " - ", ". ", ", ") and h == " " and small and c >= 3 and P2.one.get(la[k], 0) and (g != ", " or c >= 25): put(s, e, " ", "sign inside")
            elif re.fullmatch(r"\s?[.,;:]\s?[.,;:]+\s?|\s[.,;:!?] ?", g) and re.fullmatch(r"[.,;:!?] ", h): put(s, e, h, "signs")
            elif g in (" ", ", ") and h == ". " and not small and not broke and P2 and P2.one.get(la[k + 1], 0) > 60 and nxt[1:].islower() and T[max(0, s - 2):s].islower() and la[k] not in ABBR and len(la[k]) > 2 and la[k + 1] not in ("bog", "gospodin", "isus", "marija", "duh", "otac", "sin", "krist", "gospod", "spasitelj", "crkva", "boga", "bože", "djevica", "majka"): put(s, e, h, "full stop")
        elif isinstance(x, tuple) and j + 1 < x[0] <= j + 4 and P2:                               # words the first reading skipped
            h = other[b[j][1]:b[x[0]][2]]; w = [b[q] for q in range(j + 1, x[0])]
            if g == " " and "\n" not in h and not re.search(r"[^\w\s'’]|\d", h) and all(ok(z[0]) and sure(z[0]) and z[0].islower() for z in w) and (len(w) > 1 or len(w[0][0]) > 1 or w[0][0] in "aiou") and lb[j + 1] not in (la[k], la[k + 1]) and free(s, e):
                f = P2.fits(la[k], lb[j + 1], lb[x[0]] if len(w) == 1 else lb[j + 2])
                if P2.two.get((la[k], lb[j + 1]), 0) + P2.two.get((lb[x[0] - 1], la[k + 1]), 0) >= 3 and P2.two.get((la[k], la[k + 1]), 0) < 12: put(s, e, " " + " ".join(z[0] for z in w) + " ", "skipped word")
        elif x is None and k + 2 < len(a) and isinstance(P.get(k + 2), tuple) and P[k + 2][0] == j + 1:      # one word too many
            z = a[k + 1]; s, e = a[k][2], a[k + 2][1]; h = re.sub(r"\s+", " ", other[b[j][2]:b[j + 1][1]])
            if free(s, e) and re.fullmatch(r"[ ,.;:!?]{1,3}", h) and (la[k + 1] in (la[k], la[k + 2]) and T[s:e].count(" ") == 2 and not re.search(r"[^\w\s]", T[s:e]) or not ok(z[0]) and len(z[0]) < 4 and not re.search(r"\d", T[s:e])): put(s, e, h, "one too many")
    last = len(T) + 1
    for s, e, new in sorted(set(edits), reverse=True):
        if e <= last: T = T[:s] + new + T[e:]; last = s
    out = list(lines)
    for n, l in zip(body, T.split("\n")): out[n] = l
    log["aligned %"] = 100 * sum(isinstance(k, int) for k in P) // max(1, len(a)); return [l.replace(BR, "\\n") for l in out], seen, log, shown
def remember(slug, seen):
    d = json.load(open(SEEN, encoding="utf8")) if os.path.exists(SEEN) else {}; d[slug] = sorted(set(seen) | set(d.get(slug, "").split() if isinstance(d.get(slug), str) else d.get(slug, [])))
    with open(SEEN, "w", encoding="utf8") as f: f.write("{\n" + ",\n".join(json.dumps(k) + ": " + json.dumps(" ".join(d[k]), ensure_ascii=False) if not isinstance(d[k], str) else json.dumps(k) + ": " + json.dumps(d[k], ensure_ascii=False) for k in sorted(d)) + "\n}\n")

if __name__ == "__main__":
    from hr_import import settings, LIB
    root, slug, r = sys.argv[1:4]; f = f"{LIB}/texts/{slug}.txt"; L = open(f, encoding="utf8").read().split("\n"); W = Words(root); W.extra = {x.lower() for x in settings()[slug].get("names", [])}
    out, seen, log, shown = second(L, reading(f"{root}/hr/txt/{r}.txt"), W, settings()[slug].get("names", []), Pairs(root)); print(slug, dict(log))
    if "--write" in sys.argv: open(f, "w", encoding="utf8").write("\n".join(out)); remember(slug, seen)
    import random; random.seed(3); kinds = collections.defaultdict(list)
    for x in shown: kinds[x[0]].append(x[1:])
    for k, l in kinds.items():
        print(f"  == {k}: {len(l)}")
        for x in random.sample(l, min(int(os.environ.get("SHOW", 10)), len(l))): print("    …%s[%s → %s]%s…" % x)
    print("  confirmed:", ", ".join(random.sample(sorted(seen), min(25, len(seen)))))
