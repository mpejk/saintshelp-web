#!/usr/bin/env python3
"""Holy Scripture in Croatian: reads scans of old Catholic Bibles (Internet Archive full text) into library/hr/texts/, one verse per line.

  python3 pipeline/hr_bible.py RAW [slug …]             writes the texts, prints the coverage of every book
  python3 pipeline/hr_bible.py RAW slug --gaps          also names every verse and chapter left out, and why
  python3 pipeline/hr_bible.py RAW slug --out FOLDER    writes there instead (settings may lie in FOLDER/slug.json)

Settings: pipeline/hr/<slug>.json with "importer": "bible", the catalogue fields of hr_import.py, and
  layout     how the edition is printed: "skaric", "cebusnik", "stadler", "zagoda" (see the functions of that name)
  volumes    [[file number, [books]]]: which books stand in which file of the item, in the order of the print (English names of the Douay Bible)
  books      {"Douay name": "Croatian name"}: what the headings say; only these books are written
  vulgate    true: psalms are headed by their Vulgate number, though the edition also gives the Hebrew one
  starts     {"Job 3:12": "opening words"} (layout stadler: the first words are enough; or "rS'A. |Kad čuše": the misread number, a stroke, the words): a verse whose number the scan lost or misread, found by hand; the words must stand in the scan
  across     {file: {line: [end of the left column, start of the right one]}}: lines the scanner read across two columns, cut by hand; top: {file: [lines whose right part stands first]}
  heads      {file: {line: "Psalms 10" or "Psalms 114/116"}}: the line where the first verse of a chapter stands whose heading the scan lost (the number as printed)
  counts     {"Psalms 9": 21}: the edition divides this chapter otherwise than the Douay Bible, checked by hand
  leave      ["Job 3:12", "Job 4"]: verses or chapters left out by hand, because the scan spoilt them
  fix        {"Job 3:12": [["misread", "as printed"]]}: single certain misreadings; sub: [[regex, replacement]] for all verses
  titles     headings between the verses which the scan joined to the verse before: cut off at its end
  strict     true: a verse with a word that no list and no other scan knows is left out
  lines      [first, last]: where in the file the text stands (layout stadler)
  accents    true: the edition prints accented vowels (rečè, nè, pùt) that the scanner did not know: the plain vowel is put back
  parted     {"gaibaci": "ga i baci"}: words the scanner ran together, parted by hand (layout stadler)
  text       [lines]: a line or two standing alone under the notes that belong to the verses (layout zagoda)
  mend       {line: text}: a chapter heading the scan garbled, put right by hand (layout zagoda); drop: [[first, last]]: lines of notes standing in the text
  pages      [["2-9", "12-15L", "20-28", "12-15R"]]: columns that the scanner put in a wrong order, named in the right one (L, R: the left or right part of lines read across)
  names      words no list knows

A verse is kept only when its own number and the start of the next one were found, so that no verse can hold a part of another;
everything else is left out and listed. The verse counts to compare with are those of library/texts/douay-rheims-bible.txt."""
import collections, difflib, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hr_words import Words, WORD, SLIPS
HERE = os.path.dirname(os.path.abspath(__file__)); LIB = os.path.join(HERE, "../library")

LONG = {}                                                 # how long every verse is in the Douay Bible
def douay():
    n = collections.OrderedDict(); k = None
    for l in open(LIB + "/texts/douay-rheims-bible.txt", encoding="utf8"):
        if l.startswith("# "): b, c = l[2:].strip().rsplit(" > ", 1); k = (b, int(re.search(r"\d+", c).group()))
        elif (m := re.match(r"\[(\d+)\]", l)): n[k] = max(n.get(k, 0), int(m.group(1))); LONG[k + (int(m.group(1)),)] = len(l) - len(m.group())
    n["Psalms", 9] = 39; n["Psalms", 113] = 26            # that file ends the first after the Hebrew division and counts the second anew
    return n

def read(root, ia, file):
    t = open(f"{root}/hr/txt/{ia}" + (f"__{file}" if file else "") + ".txt", encoding="utf8", errors="replace").read()
    return [re.sub(r"\s+", " ", l).strip() for l in t.replace("\u00ad", "¬").split("\n")]

# ---------------------------------------------------------------- numbers as the scanner reads them
DIG = str.maketrans({"l": "1", "I": "1", "i": "1", "|": "1", "!": "1", "T": "1", "J": "1", "O": "0", "o": "0", "Q": "0", "S": "5", "s": "5", "B": "8", "Z": "2", "z": "2", "G": "6", "b": "6", "g": "9", "q": "9", "t": "1", "f": "1", "L": "1", "A": "4", "&": "8", "?": "7", "D": "0"})
def number(s):                                            # "1L" → 11, "II" → 11, "S4" → 34 or 54: all numbers the marks may stand for
    s = re.sub(r"[\s.,]", "", s)
    if s.isdigit(): return [int(s)]
    if not s or len(s) > 3: return []
    out = [s.translate(DIG)]
    if "S" in s: out.append(s.replace("S", "3").translate(DIG))
    if "H" in s or "U" in s or "n" in s: out.append(re.sub("[HUn]", "11", s).translate(DIG))
    return [int(x) for x in out if x.isdigit() and int(x) < 180]
MARK = re.compile(r"^[^\w(]{0,3}((?:\d ?[\dlIiO|SB]{0,2} ?[\dlI]?|[\dlIiOSBTLJZ|&?HUnt]{1,3}))\s?[.,:;][.,\s]*1?(?=[^\W\d_(„\"»“]|[(„\"»“]| [A-Za-zČĆŽŠčćžš]|0(?=[a-zčćžš ]))(.*)$")
SURE = re.compile(r"^\W{0,3}(\d{1,3})\s?[-—*'‘’+«•^\"&]+\.?\s*(?=[A-ZČĆŠŽĐ„])")           # “17+ Oni”, “9‘ Bi-li-se”: the figures are clear, the point is not
LOOSE = re.compile(r"^[^\w(]{0,3}(?:\d (?=\d\d))?([\w?&§•*$©®£]{1,4}(?: ?[\dlIi]{1,2})?)(?:\s?[.,•«*:;^)\"]+ ?\W{0,2}1?(?=[^\W_]|[„»(])| (?=[A-ZČĆŠŽĐ]))")      # a verse number read as something else
STRAY = re.compile(r"^[\W_]*(?:[vV^'`´*•■|/\\]|IV|U|\W)(?: ?(?:[vV^'`´*•■|/\\]|IV|\W))*$")                                      # hooks of Š, Č standing alone

SCRAP = re.compile(r"^\W?\d{1,3}[A-Z*]?$|^(?![^\W\d_]{1,3}(?:[- ][^\W\d_]{1,3})* ?[.,;:?!]$)(?!\d+\.)(?=.{1,6}$)\W*(?:\w{1,2}\W+)*\w{0,2}\W*$|^\W?S[lI]og [IVXL]+\.? ?\d*\W*$|^\W{0,3}[a-zčćž](?: [a-zčćž])*\W*$")      # sheet marks and dust

def chain(cands, n):
    """cands: [(position, {numbers it may be}, sure)] in reading order → {verse: position}: the longest rising row, plain digits before guesses."""
    best = []                                             # best[i] = (score, verse, previous)
    items = [(i, v, 3 if sure else 1) for i, (p, vs, sure) in enumerate(cands) for v in vs if 0 < v <= n]
    for j, (i, v, w) in enumerate(items):
        s, prev = w, None
        for h in range(j):
            a, b, _ = items[h]
            if a < i and b < v:
                x = best[h][0] + w - .02 * min(20, v - b - 1)
                if x > s: s, prev = x, h
        best.append((s - (.02 * min(20, v - 1) if prev is None else 0), v, prev))
    if not best: return {}
    j = max(range(len(best)), key=lambda x: best[x][0]); out = {}
    while j is not None: out[items[j][1]] = cands[items[j][0]][0]; j = best[j][2]
    return out

# ---------------------------------------------------------------- lines into verses
CLITIC = set("je se mi ti ga ih im ju sam si su ste smo ću ćeš će ćemo ćete bi bih biste bismo bo li mu nas vas nam vam me te joj jih no još".split())
class Joiner:
    """Puts the halves of words cut at a line end together. Old editions write “da-je”, “koj-se”: whether the hyphen belongs to the word is asked of the edition itself."""
    def __init__(self, lines, W):
        self.W = W; self.one = collections.Counter(); self.two = collections.Counter()
        for l in lines:
            l = l.lower(); self.one.update(re.findall(r"[^\W\d_]+", l)); self.two.update(re.findall(r"(?=(?<![^\W\d_])([^\W\d_]+-[^\W\d_]+))", l))
        self.clitics = sum(self.two[x] for x in ("da-je", "da-se", "koj-je")) > 20
    def __call__(self, ls):
        out = ls[0]
        for n in ls[1:]:
            a = re.search(r"([^\W\d_]+) ?[-—=¬]$", out); b = re.match(r"[^\W\d_]+", n)
            if a and b:
                x, y = a.group(1).lower(), b.group().lower(); keep = self.clitics and y in CLITIC and self.two[x + "-" + y] > self.one[x + y]
                if y[0] != b.group()[0] and not a.group(1).isupper() and not keep and (self.W.known(x + y) or self.one[x + y]): n = n[0].lower() + n[1:]
                out = out[:a.end(1)] + ("-" if keep else "") + n
            elif not self.clitics and b and b.group().islower() and (d := re.search(r"([^\W\d_]{2,}) ?[.»'*]$", out)) and (d.group(1).lower() + b.group()) in self.W.dict: out = out[:d.end(1)] + n        # the hyphen read as a point
            elif self.clitics and b and b.group().lower() in CLITIC and re.search(r"-$", out): out += n
            else: out = re.sub(r"¬$", "-", out) + " " + n
        return out

DEBUG = {}
def verses(stream, n, J, key, o, log, low=1):
    """stream: the lines of one chapter, without notes. n: verses expected. → {number: text}"""
    stream = [re.sub(r"(?<=[-¬]) ?[|\\!*•■^~]$", "", l) for l in stream]; stream = [re.sub(r"(?<=[\w.,;:!?-])[ ’'‘]+[jltfJ|\\*•■«»'’‘^~]$", "", l) if len(l) > 8 else l for l in stream]        # dust in the margin
    stream = [re.sub(r"^(?:[|\\•■«»*~^_]+ ?|[jltfJ] (?=[^\W\d_]{2}))", "", l) for l in stream]
    text = [l for l in stream if l and (l == "\0" or not STRAY.match(l) and not SCRAP.match(l))]; cands = []
    for i, l in enumerate(text):
        m = MARK.match(l)
        if (z := SURE.match(l)): cands.append((i, [int(z.group(1))], True))
        elif m and (vs := number(m.group(1))): cands.append((i, vs, m.group(1).replace(" ", "").isdigit()))
    if text and low == 1 and not any(1 in c[1] and c[0] < 3 for c in cands): cands.insert(0, (-1, [1], True))
    at = {v: (p, 0) for v, p in chain(cands, n + 6).items()}
    for v in range(low, n + 1):                           # “14. 16. 16. 17.” is 14, 15, 16, 17, and so is “14. 14. 16.” 14, 15, 16
        if v in at or v - 1 not in at and v > low: continue
        for w, z in ((v + 1, v + 2), (v - 1, v + 1)):
            if w in at and (z in at or z > n):
                same = [p for p, vs, sure in cands if sure and vs == [w] and at[w][0] < p < (at[z][0] if z in at else len(text))]
                if len(same) == 1: at[min(v, w)] = at[w]; at[max(v, w)] = (same[0], 0); break
    top = max([n] + [v for v in at]) if at else n
    for v in sorted(at):                                  # between 14 and 16 stands one paragraph with a spoilt number: that is 15
        w = next((u for u in sorted(at) if u > v), None)
        if w is None: w = n + 1
        if w - v < 2 or v > n: continue
        z = at[w][0] if w in at else len(text)
        for strict in (True, False):
            lost = []
            for i in range(at[v][0] + 1, z):
                m = LOOSE.match(text[i]); t = m and m.group(1).replace(" ", ""); up = m and re.search(r"[.,] ?\W*[A-ZČĆŠŽĐ]", text[i][:m.end() + 2])
                if strict and m and (re.search(r"\d", t) or not J.W.known(t) or t in ("I", "II", "l", "ll")) and (END.search(text[i - 1]) or re.search(r"\d", t) and up): lost.append(i)
                if not strict and m and len(t) < 4 and up and END.search(text[i - 1]) and re.search(r"[.!?]\W*$|[;:,]$", text[i - 1]): lost.append(i)
            if len(lost) == w - v - 1 and "\0" not in text[at[v][0]:z]:
                for j, i in enumerate(lost): at[v + 1 + j] = (i, 0)
                break
    for v in range(low + (low == 1), top + 1):                           # a number inside a line: "… noć. 5. I reče"; or lost, and found by hand
        if v in at: continue
        lo = max([at[u] for u in at if u < v], default=(0, 0)); hi = min([at[u] for u in at if u > v], default=(len(text), 0))
        hand = o.get("starts", {}).get(f"{key} {v}".replace(f"{key} ", f"{key}:")) if o.get("starts") else None
        for i in range(max(0, lo[0]), min(len(text), hi[0] + 1)):
            a = lo[1] if i == lo[0] else 0; b = hi[1] if i == hi[0] else len(text[i])
            if hand: k = text[i].find(hand, a); m = None; hit = k if k >= 0 and k <= b else None
            else: m = re.search(r"(?:^|(?<=[.,;:!?”“»] )|(?<=[.,;:!?”“»]))" + " ?".join(str(v)) + r"\s?[.,] ?(?=[A-ZČĆŠŽĐ„»(])", text[i][a:b]); hit = a + m.start() if m else None
            if hit is not None: at[v] = (i, hit); break
    DEBUG.update(at=at, text=text); DEBUG.setdefault("short", {})
    out = {}; order = sorted(at)
    if order and any(at[a] >= at[b] for a, b in zip(order, order[1:])): log.append((key, 0, "order")); return {}
    for k, v in enumerate(order):
        a = at[v]; b = at[order[k + 1]] if k + 1 < len(order) else (len(text), 0); a = (max(a[0], 0), a[1])
        if k + 1 < len(order) and order[k + 1] != v + 1 or k + 1 == len(order) and v < n: log.append((key, v, "next verse not found")); continue
        ls = [text[a[0]][a[1]:]] + text[a[0] + 1:b[0]] + ([text[b[0]][:b[1]]] if b[1] else []) if b[0] > a[0] else [text[a[0]][a[1]:b[1]]]
        odd = [i for i, x in enumerate(ls) if i and (m := MARK.match(x)) and m.group(1).isdigit() and int(m.group(1)) not in (v, v + 1)]
        if len(odd) == 1:                                 # a short note between two lines of the verse: the sentence breaks off before it and goes on after it
            i = odd[0]; e = next((x for x in range(i, min(i + 3, len(ls))) if re.search(r"[.;]$", ls[x])), None)
            if e is not None and e + 1 < len(ls) and re.search(r"[^\W\d][-¬,]?$", ls[i - 1]) and re.match(r"[a-zčćžšđ]", ls[e + 1]): del ls[i:e + 1]; odd = []
        if odd: log.append((key, v, "a strange number inside")); continue
        ls = [x.strip() for x in ls if x.strip()] or [""]
        if any(re.search(r"[^\W\d_] ?[-¬]$", x) and not re.match(r"[a-zà-ÿčćđšž„(]|I?j|I[jia]|\W?[a-zčćđšž]{2}", y) and not (re.search(r"[A-ZČĆŠŽ]\w+ ?-$", x) and re.match(r"[A-ZČĆŠŽ]\w", y)) and not J.W.known((re.search(r"([^\W\d_]+) ?[-¬]$", x).group(1) + (re.match(r"[^\W\d_]*", y).group())).lower()) for x, y in zip(ls, ls[1:])): log.append((key, v, "half of a word lost")); continue
        out[v] = J(ls); wide = max(map(len, ls)); DEBUG.setdefault("short", {})[key, v] = len(ls[-1].strip()) < .75 * wide and not re.search(r"[-—=¬]$", ls[-1].strip())
    for v in range(low, n + 1):
        if v not in at: log.append((key, v, "number not found"))
    return out

# ---------------------------------------------------------------- the editions
UNITS = "jedan prvo drugo treće četvrto peto šesto sedmo osmo deveto deseto jedanaesto dvanaesto trinaesto četrnaesto petnaesto šesnaesto sedamnaesto osamnaesto devetnaesto".split()
TENS = {2: "dvadeset", 3: "trideset", 4: "četrdeset", 5: "petdeset", 6: "šesdeset", 7: "sedamdeset", 8: "osamdeset", 9: "devetdeset"}
def ordinal(n):
    if n < 20: return UNITS[n]
    if n == 100: return "sto"
    if n > 100: return ("sto i " if n < 120 or n % 10 == 0 else "sto ") + ordinal(n - 100)
    return TENS[n // 10] + (" i " + UNITS[n % 10] if n % 10 else "o")
ORD = {ordinal(n): n for n in range(1, 151)} | {"jedino": 1, "stoto": 100}

# This Bible counts the psalms as the Hebrew does and gives the Vulgate number beside it: (name, Vulgate psalm, printed psalm, what to add to its verse numbers)
LOW = {("Psalms", 115): 10, ("Psalms", 147): 12}         # psalms that go on counting from the one before
PSALMS = [("Psalms", h if h < 10 or h > 147 else 9 if h == 10 else 113 if h in (114, 115) else 114 if h == 116 else h - 1, h, {10: 21, 115: 8}.get(h, 0)) for h in range(1, 117)]
PSALMS += [("Psalms", 115, 116, 0)] + [("Psalms", h - 1, h, 0) for h in range(117, 148)] + [("Psalms", 147, 147, 0)] + [("Psalms", h, h, 0) for h in range(148, 151)]

def gutter(lines, ls):                                    # lines that run through two columns: a verse number or a cut word in the middle of them
    return any(re.search(r"^\d.{8,40} \d{1,3}[.,] ?[A-ZČĆŠŽĐ]", lines[i]) for i in ls) or sum(bool(re.search(r"^.{18,42}[^\W\d]- [a-zčćžšđ]", lines[i])) for i in ls) * 4 > len(ls)

def groups(ks):
    out = []
    for k in sorted(ks): out[-1].append(k) if out and k - out[-1][-1] < 4 else out.append([k])
    return out
def skaric(lines, books, count, total, o, file):
    """Two narrow columns, each verse a paragraph of its own; under them, across the whole page, the commentary with the same verse numbers.
    The length of the lines tells them apart. A chapter begins with “Poglavje …”, a summary, and “Redak 1.”"""
    across = {int(k): v for k, v in o.get("across", {}).get(str(file), {}).items()}; top = o.get("top", {}).get(str(file), [])
    heads = {}
    for l, k in o.get("heads", {}).get(str(file), {}).items(): lines[int(l)] += "\1" + k
    for i, ls in sorted(((min(g), g) for g in groups(across)), reverse=True):      # pages whose two columns the scanner read across: cut by hand, left column first
        left = [lines[k][:across[k][0]] for k in ls]; right = [lines[k][across[k][1]:] for k in sorted(ls, key=lambda k: (k not in top, k))]
        lines[i:max(ls) + 1] = [""] + [x for x in left if x] + [""] + [x for x in right if x] + [""]
    HEAD = re.compile(r"^\W*(?:P[o0a]g\w{3,5}|S[pj][iv]\w{4,6}\S*|S[pP]iT\w+) +([^\W\d][^.(]{2,40})[.(]? ?(?:\(([^)]*)\)?)?\W{0,2}$"); FIRST = re.compile(r"^\W*(?:[RKBH][ec]d[a-z]{2,3}|[^\W\d]?[ec]d[ao]k)[ .,]{0,3}[1Iiltf!\\|]{1,2}(?: ?[.,:*^«'♦])+ ?(?:1 (?=[a-zčćžš]))?")
    for i, l in enumerate(lines):
        if "\1" in l: lines[i], k = l.split("\1"); heads[i] = k
    want = [k for b in books for k in (PSALMS if b == "Psalms" else [(b, c, c) for c in range(1, count[b] + 1)])]; at = {}
    ev = []                                               # [line, numbers the heading may give, line of “Redak 1.”]
    def nums(x): g = difflib.get_close_matches(x.lower().strip(" .)"), ORD, 1, .8); return {ORD[g[0]]} if g else set()
    for i, l in enumerate(lines):
        m = HEAD.match(l)
        if m and (v := nums(m.group(1)) | ({x + 1 for x in nums(m.group(2) or "")} if books == ["Psalms"] and m.group(2) else set())): ev.append([i, v, None])
        elif FIRST.match(l) or ev and i - ev[-1][0] < 40 and ev[-1][2] is None and re.match(r"\W?[^\W\d_]{4,6}\W{0,4}[1I]\W? ?[A-ZČĆŠŽĐ]", l) and len(l) < 46:
            if ev and ev[-1][2] is None and i - ev[-1][0] < 60: ev[-1][2] = i
            else: ev.append([i, set(), i])
    best = []                                             # the longest row of headings that rises with the chapters
    items = [(j, q) for j, (i, v, f) in enumerate(ev) for q, k in enumerate(want) if k[2] in v]
    for x, (j, q) in enumerate(items):
        t, prev = 1 + (ev[j][2] is not None) - .1 * min(q, 5), None
        for y in range(x):
            if items[y][0] < j and items[y][1] < q and (z := best[y][0] + 1 + (ev[j][2] is not None) - .1 * min(5, abs(q - items[y][1] - (j - items[y][0])) + q - items[y][1] - 1)) > t: t, prev = z, y
        best.append((t, prev))
    x = max(range(len(best)), key=lambda x: best[x][0]) if best else None; used = {}
    while x is not None: used[items[x][0]] = items[x][1]; x = best[x][1]
    for j, q in used.items(): at[want[q]] = (ev[j][0], ev[j][2])
    row = [(-1, -1)] + sorted(used.items()) + [(len(ev), len(want))]
    for (j, q), (j2, q2) in zip(row, row[1:]):            # chapters whose heading is unreadable: only if just as many “Redak 1.” stand there
        free = [ev[x] for x in range(j + 1, j2) if ev[x][2] is not None]
        if q2 - q - 1 == len(free): at.update({want[q + 1 + n]: (e[0], e[2]) for n, e in enumerate(free)})
    for l, k in heads.items(): at[next(w for w in want if k in (f"{w[0]} {w[2]}", f"{w[0]} {w[1]}/{w[2]}"))] = (int(l), int(l))
    globals()["AT"] = at
    end = sorted(v[0] for v in at.values()) + [len(lines)]; page = 0; keep = []
    out = collections.OrderedDict()
    RUN = re.compile(r"^.{0,45}\bPog[lI1]\w{2,4}\.? ?[IVXLCDUHMTYZnml(). \d]+\W*\d*\W*$|^.{0,3}(?:[SZ]godop\w+|I*\.? ?\(lat)\b.{0,50}$|^.{2,60}\. ?(?:Pog\w{3,5}|S[pj]i\w{4,6})\.? [\dIVXLCDUHMnml(). ]+\W*\d*\W*$|^\W*\d{0,3}\W*(?:[IUnHD1l]{1,3}\. ?)?(?:Knjiga|Pisma|Tu[žz]be|E[vr]an\w+|Mojses|Zgod\w+|Djela)\b.{0,60}(?:Pog|Spi|Pogl)|D.{0,2}g.{1,2}t.{0,2}z.{0,4} ?b|^Google$|^\W*\d{1,3}\W*$|^.?by ?[VLQU].{4,9}[eC]\.?$|^\W+$")
    HEAD2 = re.compile(r"^.{0,48}\b[PHFpBG][oueG0ac]\W?g[lI1ij!]?\w{2,5}\W{0,3}(?:(?=.*[IVXLCDUHMTYZnmlv1\d]\W*$)[IVXLCDUHMTYZnmliv1()!.,;:\\ \d]+|[ČčPpDdTtŠšSsOo][\w]{3,12}o)\W*$|^.{0,8}(?:Knjiga|Evan[jg]\w+|Poslan\w+|Pisma)\b.{0,40}\b[PHFpBG][oueG0a]g[lI1ij]?\w{2,5}\b.{0,12}$|^\W*S[pj][iíf][vrn]\w{4,6} [^\W\d]\w+ (?:i |\()?.{0,45}\)?\W*$")
    NOTE = re.compile(r"(?:^|(?<= ))(?:Mojses\. Knjiga|[IUnl1]{1,3}\. Knjiga [A-ZČŠŽ]\w+ \(lat).*$|(?:^|(?<=[\w.,;!?-] ))(?:[\dSIliOo]{1,3} ?[-—,.;]+ ?)*(?:[\dSIl]{1,3}[.,]? )?[Vv]id[il1] (?:gor[il]|dol[il]|[IVXLUH1li]+[.,] ?|kn[.j]|r[.e]|[Pp]og|[Pp]rid|tum|ev\w|[A-ZČŠŽ]\w{1,8}\.).*$|(?:^|(?<= ))(?:\S{1,4} )?(?:Knjiga [A-ZČŠŽ]\w+\.?|(?:Knjiga [A-ZČŠŽ]\w+[.,]? |[Pp]o [A-ZČŠŽ]\w+\. )?[PHF][oueaGvn0]g[lij]\w{3,4}[., ]+[IVXLCUHnml!1() ]+)\W*$|(?:^|(?<= ))(?:\S{1,3}\.? )?S[lI1][o0]g[.,]? [\w!]{1,5}[.,]? ?\w{0,3}\W*$")
    for i, l in enumerate(lines):
        if len(l) < 60 and HEAD2.match(l) and not HEAD.match(l) and not FIRST.match(l): lines[i] = ""
        elif len(l) < 60 and (m := NOTE.search(l)): lines[i] = l[:m.start()].rstrip()
    kind = {}
    pages = [0] + [i for i, l in enumerate(lines) if len(l) < 60 and RUN.search(l) and not re.fullmatch(r"[\W\d]+", l)] + [len(lines)]
    last = 0; flow = ""
    for a, b in zip(pages, pages[1:]):                    # one page: blocks between empty lines, narrow or wide
        blocks = []; cur = []
        for i in range(a, b):
            l = lines[i]
            if l and not RUN.search(l) and not HEAD.match(l): cur.append(i)
            elif cur and (not l or HEAD.match(l)): blocks.append(cur); cur = []
            if HEAD.match(l): blocks.append("H")
        if cur: blocks.append(cur)
        runs = []
        for bl in blocks:
            if bl == "H": runs.append(["H", []]); continue
            wide = [len(lines[i]) > 46 for i in bl]
            if any(wide):
                k = wide.index(True)
                if k >= 3: runs.append(["n", bl[:k]]); bl = bl[k:]; wide = wide[k:]
                k = len(wide) + 1 - wide[::-1].index(True)
                runs.append(["w", bl[:k]]); bl = bl[k:]
                if bl: runs.append(["n", bl])
            else: runs.append(["n", bl])
        seen = False
        for k, (t, ls) in enumerate(runs):
            if t == "H": seen = False
            elif t == "w":
                nxt = next((r for r in runs[k + 1:] if r[0] != "w"), None)
                if any(r[0] == "H" for r in runs[max(0, k - 3):k]) and nxt and nxt[0] == "n" and any(FIRST.match(lines[i]) for i in nxt[1]): continue    # the summary under a heading
                if not seen and gutter(lines, ls): kind[ls[0]] = "\0"; continue      # two columns read across: nothing can be taken from it with certainty
                seen = True
            elif t == "n":
                if any(FIRST.match(lines[i]) for i in ls): seen = False
                m = MARK.match(lines[ls[0]]); v = int(m.group(1)) if m and m.group(1).isdigit() else 0; txt = " ".join(lines[i] for i in ls)
                if v and len(ls) < 4 and SEE.search(txt): seen = True; continue                                     # “13. Vidi gori XXII. 13.”
                if seen and len(ls) < 3:                                                                            # a scrap after the notes began: a verse, or the last line of a note?
                    w = runs[k - 1]; over = not w[1] or END.search(lines[w[1][-1]]) or w[0] == "n"
                    if not (v and v == last + 1 or not v and over and flow and not re.search(r"[.!?;:]$", flow)): continue
                for i in ls:
                    kind[i] = 1; flow = lines[i]; m = MARK.match(flow)
                    if m and m.group(1).isdigit(): last = int(m.group(1))
                    elif FIRST.match(flow): last = 1
    for k, (h, first) in sorted(at.items(), key=lambda x: x[1][0]):
        e = next(x for x in end if x > h); s = first if first is not None else h + 1
        ls = [lines[i] if kind.get(i) != "\0" else "\0" for i in range(s, e) if i in kind or i == first]
        if first is not None: ls[0] = "1. " + re.sub(r"^\W*[^\W\d_]{4,6}\W{0,4}[1I]\W{0,3}", "", lines[first]) if not FIRST.match(lines[first]) and not MARK.match(lines[first]) else FIRST.sub("1. ", lines[first], count=1)
        if len(k) > 3: ls = [re.sub(r"^\W{0,2}(\S{1,4})[.,*]* ?\([^()]{1,5}\)[.,]?", lambda m: next((str(v + k[3]) for v in number(m.group(1))), m.group(1)) + "." if k[3] else m.group(1) + ".", l) for l in ls]
        b, c = k[:2]
        if c == count[b]:                                 # after the last verse of a book comes the preface of the next one
            z = [i for i, l in enumerate(ls) if (m := MARK.match(l)) and k[-1] + total[b, c] in number(m.group(1)) + [0] or (m and total[b, c] in number(m.group(1)))]
            idx = [i for i in range(s, e) if i in kind or i == first]
            if z: ls = ls[:next((i + 1 for i in range(z[-1], len(ls)) if re.search(r"[.!?][”“\"»)]*$", ls[i]) and (idx[i] + 1 >= len(lines) or not lines[idx[i] + 1])), len(ls))]
        out.setdefault((b, c), []).extend(ls)
    return out
def stadler(lines, books, count, total, o, file):
    """One column. The number of a verse stands in the margin of the line where it begins; the verses of a paragraph are parted by dashes.
    Notes in smaller type stand at the foot of the page (“R. 25 …”), titles between empty lines. Returns the pieces between the possible beginnings of verses."""
    W = Words.last; first, stop = o["lines"]; HEAD = re.compile(r"^(?:\W*\w{1,4}\W+)?(?:S[vy]\W* ?evan\w*|D[ji]ela ap\w*)\b.*$|^.{0,6}(?:evan\w{4,6}\W+po|D[ji]ela ap)\b.*g[l1I].*$|^SVETO EVAN.*$|^\W*DJELA APOS.*$", re.I); NOTE = re.compile(r"^\W{0,4}(?:\w\W{1,3})?R[.,]{1,2} ?\S")
    CHAP = re.compile(r"^\W*(?:GLAVA|Glava(?= 1\. —)) (\d+|[IVX]+)\.\W+(.*)$")
    def small(ls):                                        # the notes: longer lines, and a type in which the scanner takes j for i
        ws = [w.lower() for l in ls for w in WORD.findall(l) if len(w) > 2]; bad = sum(1 for w in ws if "i" in w and w not in W.dict and any(w[:i] + "j" + w[i + 1:] in W.dict for i, x in enumerate(w) if x == "i"))
        full = sorted(len(l) for l in ls[:-1]); wide = full[len(full) // 2] if full else 0
        return bad >= max(1, len(ls) / 4) and (wide > 40 or len(ls) == 1) or wide >= 45 and len(ls) > 2
    pages = []; cur = []
    for i in range(first, stop):
        if HEAD.match(lines[i]) and len(lines[i]) < 62 and not CHAP.match(lines[i]): pages.append(cur); cur = []
        else: cur.append(i)
    pages.append(cur); out = collections.OrderedDict(); b, c = 0, 0; TITLES.clear(); going = False; ended = True; flow = []
    todo = pages
    while todo:
        pg = todo.pop(0); blocks = []; gap = 9
        for i in pg:
            l = lines[i]
            if not l: gap += 1; continue
            if gap: blocks.append([gap, []])
            blocks[-1][1].append(i); gap = 0
        blocks = [x for x in blocks if not all(STRAY.match(lines[i]) or re.fullmatch(r"\W*\w{0,2}\W*", lines[i]) and not re.fullmatch(r"\W*\d+\W*", lines[i]) for i in x[1])]
        k = next((n for n, (g, ls) in enumerate(blocks) if NOTE.match(lines[ls[0]])), len(blocks))
        again = next((n for n in range(k + 1, len(blocks)) if any(CHAP.match(lines[i]) or re.match(r"\W?\d{1,2} .*(?: — |—$)", lines[i]) for i in blocks[n][1]) and not small([lines[i] for i in blocks[n][1]])), None)
        if again:                                         # text under the notes: the scan lost the head of a page between them
            note = max(n for n in range(k, again) if NOTE.match(lines[blocks[n][1][0]])); cut = next((n for n in range(note + 1, again + 1) if blocks[n][0] > 1 and not small([lines[i] for i in blocks[n][1]])), again)
            rest = [i for i in pg if i >= blocks[cut][1][0]]; todo.insert(0, rest); blocks = blocks[:cut]
        low = max([n + 1 for n, (g, ls) in enumerate(blocks[:k]) if any(CHAP.match(lines[i]) or re.match(r"\W?\d{1,2} .*(?: — |—$)", lines[i]) for i in ls)] or [0])
        while k > low and small([lines[i] for i in blocks[k - 1][1]]): k -= 1
        k = next((n for n, (g, ls) in enumerate(blocks[:k]) if n >= low and len(ls) > 2 and small([lines[i] for i in ls])), k)
        if going and k > low and len(blocks[k - 1][1]) < 3 and (k == len(blocks) or True) and blocks[k - 1][0] > 1 and re.match(r"[a-zčćžšđ]", lines[blocks[k - 1][1][0]]) and k > 1 and " — " not in lines[blocks[k - 1][1][0]]: k -= 1
        if k < len(blocks): going = not re.search(r"[.!?;][”“\"»«)]*$", lines[blocks[-1][1][-1]])
        else: going = False
        body = blocks[:k]
        n = 0
        while n < len(body):                              # a title that the scanner joined with the verse under it
            g, ls = body[n]; q = next((q for q in range(1, min(4, len(ls))) if CHAP.match(lines[ls[q]]) or g > 1 and re.match(r"\W*\d", lines[ls[q]]) and re.search(r"[.!?]$", lines[ls[q - 1]]) and len(" ".join(lines[i] for i in ls[:q])) < 70 and not re.match(r"\W*\d", lines[ls[0]])), None)
            if q: body[n:n + 1] = [[g, ls[:q]], [2, ls[q:]]]
            n += 1
        for n, (g, ls) in enumerate(body):
            t = " ".join(lines[i] for i in ls); nxt = body[n + 1] if n + 1 < len(body) else None
            if g > 1 and len(ls) < 5 and len(t) < 130 and not re.match(r"\W*\d", t) and not CHAP.match(t) and re.match(r"\W*[A-ZČĆŠŽĐ]", t) and (nxt is None or nxt[0] > 1) and (ended or n == 0) and (nxt is None or re.match(r"\W*(?:G[LI]AVA|\d|[A-ZČĆŠŽĐ|%])", lines[nxt[1][0]])) and nxt is not None and not re.match(r"\W*(?:I|A|Ali|On|Oni|Tada|Zire)\b(?! Ivan)|.*— [IA] ", t):
                TITLES.append((b, c, ls[0], t)); continue
            for q, i in enumerate(ls):
                m = CHAP.match(lines[i])
                if m:
                    c = int(m.group(1)) if m.group(1).isdigit() else ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"].index(m.group(1)) + 1; b += c == 1; flow = out.setdefault((books[b - 1], c), []); flow.append((i, "C", re.sub(r"^\W*[\dIiltT:«|][1lI]?(?=[A-ZČĆŠŽĐ„»(] |[A-ZČĆŠŽĐ„»(][^\W\d]|\s)\s?", "", re.sub(r"^\W*— ?", "", m.group(2)))))
                elif flow is not None: flow.append((i, "P" if q == 0 else "", lines[i]))
            ended = bool(re.search(r"[.!?:]\W{0,3}$", lines[ls[-1]]))
    return out
TITLES = []
def pieces(stream, n, J, key, o, log, low=1):
    """The verses of a chapter of that kind: every dash and paragraph may begin a verse; the numbers in the margin say which do."""
    W = J.W; NUM = re.compile(r"^\W{0,2}(\d{1,3}|[%&$£§#=\]|]{1,2}|\d?[%»*$&§]|[SZziltIo]{1,2}\d?|[a-z]?\d[a-zć]?)(?: ?[.,»*'’a4-](?= ))? ?(?=[^\W\d]|[„»(—-]|\W)")
    cands = []; text = []
    for i, kind, l in stream:                             # [text of the line, number in the margin]
        l = l.replace("–", "—")
        if SCRAP.match(l) and kind != "C": continue
        l = re.sub(r"_", "", re.sub(r" [%<>=+_\]]$", "", l))
        z = re.match(r"(?:[%\]=>+<]{1,2} ?[|\]=]? ?(?=[^\W\d])|[szoait]{1,2} ?= |[“”\"'‘’>*•=_^.«»,°]+ ?(?=[^\W_] ?)|[=>] )", l) if kind != "C" and not re.match(r"[„»«\"“”][^\W\d_]{2}", l) else None
        if z and not re.match(r"\W*\d", l): text.append([re.sub(r"^\| (?=[a-zčćžšđ])", "I ", l[z.end():]), {0}, kind, l]); continue
        m = NUM.match(l) if kind != "C" else None; num = None; rest = l
        if m:
            t = m.group(1); rest = l[m.end():]
            if t.isdigit(): num = {int(t)}; sure = True
            else:
                w = re.match(r"[^\W\d_]+", l); 
                if re.search(r"\d|[%&$£§#=\]|»*]", t) or not (w and W.known(w.group()) and len(w.group()) > 1) and t not in ("i", "o", "s", "I", "z") or t in ("I", "i") and re.match(r"[IA] ", rest): num = set(number(t)) or {0}
                else: rest = l
        if num and re.match(r"[a-zčćžšđ]", rest) and (z := re.match(r"\W{0,2}(\d{1,2})[.,]? ?[1|Il] ?$", l[:len(l) - len(rest)])): num = {int(z.group(1))} | (num if len(z.group(1)) < 2 else set()); rest = "I " + rest
        rest = re.sub(r"(^|— )\W?[|1\[\]](?:[\]|]| (?=[|\]1]))* ?(?=[a-zčćžšđ])", r"\1I ", rest); text.append([rest, num, kind, l])
    at = [(0, 0)]; marks = [{1}]; kinds = ["C"]
    for x, (l, num, kind, _) in enumerate(text):
        here = []
        if kind == "P" and re.match(r"\W*[A-ZČĆŠŽĐ]", l) and (x == 0 or re.search(r"[.!?:;,][”“\"»«)]*$|—$", text[x - 1][0])): here.append((x, 0, "P"))
        for m in re.finditer(r"(?:^|(?<=[ .,;:!?»“”\"])) ?—+(?: |$)", l):
            p = m.end()
            if m.start() == 0: here.clear()
            here.append((x, p, "D") if l[p:].strip() else (x + 1, 0, "E")) if x + 1 < len(text) or l[p:].strip() else None
        here = [h for h in here if h]
        for h in here:
            if h[2] == "E" and h[0] < len(text): num2 = text[h[0]][1]; h2 = (h[0], 0)
            else: num2 = num; h2 = h[:2]
            if h2 in at: k = at.index(h2); kinds[k] = "D"; continue
            at.append(h2); marks.append(num2 if num2 else None); kinds.append("D" if h[2] in "DE" else "P")
        if num and not here and x: at.append((x, 0)); marks.append(num); kinds.append("N")          # a number, but nothing seems to begin here
    order = sorted(range(len(at)), key=lambda k: at[k]); at = [at[k] for k in order]; marks = [marks[k] for k in order]; kinds = [kinds[k] for k in order]
    def fit(k, v):
        m = marks[k]
        if m is None: s = 0 if kinds[k] == "D" else -.6
        elif v in m: s = 3
        elif any(a and (str(a) in str(v) or len(str(a)) == len(str(v)) and sum(x == y for x, y in zip(str(a), str(v))) == len(str(v)) - 1 and len(str(v)) > 1) for a in m): s = 1
        else: s = .2 if 0 in m else -.8
        return s if kinds[k] != "N" else s - 1.5
    skip = {"D": -1.6, "P": 0, "N": 0, "C": -9}; K = len(at); best = {(0, 1): (0, None)}
    cost = [0] * (K + 1)
    for k in range(K): cost[k + 1] = cost[k] + skip[kinds[k]] - (1 if marks[k] and kinds[k] == "P" else 0)
    for k in range(1, K):
        for v in range(2, n + 3):
            t = None
            for j in range(max(0, k - 12), k):
                for u in range(max(1, v - 6), v):
                    if (j, u) in best:
                        s = best[j, u][0] + cost[k] - cost[j + 1] - 2.2 * (v - u - 1) + fit(k, v)
                        if t is None or s > t[0]: t = (s, (j, u))
            if t: best[k, v] = t
    end = max(best, key=lambda q: best[q][0] + cost[K] - cost[q[0] + 1] - 2.2 * abs(n - q[1])); row = []
    while end: row.append(end); end = best[end][1]
    row.reverse(); out = {}; got = {v: k for k, v in row}
    exact = {v for k, v in row if marks[k] and v in marks[k]} | {1}
    risky = set()
    for k, v in row:                                      # “s koji ide? — Rodite”: the number 8 read as a word; every verse has its number in the line where it begins
        x = at[k][0]; z = re.match(r"(s|o|a|z|i|io|iz|to|is|ii|ia|it)[.,]? (?=\S)", text[x][0]) if marks[k] is None and x < len(text) and text[x][2] != "C" else None
        if z and str(v) in {"s": "5 8 15 18 25 28 35 38 45 48", "o": "9 19 29 39 30 40", "a": "2 4 21 24 22 42", "z": "2 7 27 22", "i": "1 7 11 17 21", "io": "10", "to": "10 70", "iz": "12 17", "is": "15 18", "ii": "11 17", "ia": "14 12", "it": "17"}[z.group(1)].split():
            q = at[k][1]; text[x][0] = text[x][0][z.end():]; at = [(y, max(0, q - z.end())) if y == x else (y, q) for y, q in at]
        elif z or marks[k] is None and x < len(text) and text[x][2] != "C" and at[k][1] > 0 and re.match(r"(?:s|o|a|z|st|sa|ss|se|si|so|ae|sz|to|io|iz|is|ji|u|az|as|at|al)[ .]", text[x][0]): risky.add(v - 1)
    def fits(lo, hi):                                     # which paragraphs are verses: only if every verse then is about as long as in the Douay Bible
        b, c = key.rsplit(" ", 1); q = [at[got[u]] for u in range(lo, hi)] + [at[got[hi]] if hi in got else (len(text), 0)]; r = []
        for u, a, e in zip(range(lo, hi), q, q[1:]): r.append((sum(len(text[x][0]) + 1 for x in range(a[0], e[0])) - a[1] + e[1] + 15) / (LONG.get((b, int(c), u), 0) + 15) / .95)
        return all(.68 < x < 1.5 for x in r)
    for (k, v), nx in zip(row, row[1:] + [(K, None)]):
        z = nx[0]; w = nx[1]
        if w is None: w = n + 1 if v == n else None
        if w != v + 1: log.append((key, v, "next verse not found")); continue
        if v in risky: log.append((key, v, "a number may stand among the words")); continue
        lo = max(x for x in exact if x <= v); hi = min([x for x in exact if x > v] or [n + 1])          # between two numbers read clearly everything must fit
        seg = [k2 for k2 in range(got[lo] + 1, got[hi] if hi in got else K)]; used = set(got.values())
        loose = [k2 for k2 in seg if k2 not in used and kinds[k2] == "D"]; gone = [u for u in range(lo, hi) if u not in got]
        weak = [u for u in range(lo + 1, hi) if kinds[got[u]] != "D" and u not in exact] if not gone else []
        if gone or loose: log.append((key, v, "the numbers in the margin do not settle it" + f": {lo}-{hi} " + ("verses without a beginning " + str(gone) if gone else "") + "".join(" / " + text[at[k2][0]][0][at[k2][1]:][:30] for k2 in loose))); continue
        if weak and any(kinds[k2] == "P" and k2 not in used for k2 in seg) and not fits(lo, hi): log.append((key, v, f"the numbers in the margin do not settle it: {lo}-{hi} paragraphs")); continue
        a = at[k]; e = at[z] if z < K else (len(text), 0)
        ls = [text[a[0]][0][a[1]:]] + [t[0] for t in text[a[0] + 1:e[0]]] + ([text[e[0]][0][:e[1]]] if e[1] else []) if e[0] > a[0] else [text[a[0]][0][a[1]:e[1]]]
        ls = [re.sub(r" ?—+ ?$", "", x).strip() for x in ls]; out[v] = J([x for x in ls if x] or [""]); DEBUG.setdefault("short", {})[key, v] = False
    hand = {int(q.split(":")[1]): w for q, w in o.get("starts", {}).items() if q.startswith(key + ":")}; whole = "\n".join(t[0] for t in text); pos = {}
    if hand:                                              # beginnings read by hand; a verse counts only when the next one's beginning is sure too
        line = [0]
        for t in text: line.append(line[-1] + len(t[0]) + 1)
        for v, k in got.items(): pos[v] = line[at[k][0]] + at[k][1] if at[k][0] < len(text) else len(whole)
        pos[n + 1] = len(whole); sure = set(out) | {v + 1 for v in out}
        for v, w in hand.items():
            m = list(re.finditer(r"\s+".join("(?:-\\s+)?".join(re.escape(c) for c in x) for x in w.split()), whole))
            if len(m) > 1: m = [x for x in m if x.start() > max([pos[u] for u in hand if u < v and u in pos] or [0])][:1]
            if not m: print("   start not found:", key, v, w); pos.pop(v, None); continue
            pos[v] = m[0].start()
        cut = {v - 1 for v in hand if v in pos and v - 1 in out and v - 1 not in hand and v - 1 in pos}          # the verse before ends there
        for v in [*hand, *cut]:
            if v in pos and v + 1 in pos and (v + 1 in hand or v + 1 in sure or v == n) and pos[v] < pos[v + 1]:
                out[v] = J([x for x in (re.sub(r" ?—+ ?$", "", x).strip() for x in whole[pos[v]:pos[v + 1]].split("\n")) if x] or [""]); DEBUG.setdefault("short", {})[key, v] = False; log[:] = [x for x in log if x[:2] != (key, v)]
            else: print("   end not sure:", key, v); out.pop(v, None); log.append((key, v, "next verse not found"))
    for v in range(1, n + 1):
        if v not in got and v not in out: log.append((key, v, "number not found"))
    if row[-1][1] > n: log.append((key, row[-1][1], "more verses than expected"))
    DEBUG.update(at={v: at[k] for v, k in got.items()}, text=[t[0] for t in text], full=text)
    return out
def zagoda(lines, books, count, total, o, file):
    """Two narrow columns, the verses run on in paragraphs (“31. Ne brinite … 32. Jer …”). Notes in long lines at the foot of the page, their marks behind the words.
    A chapter begins with “GLAVA n.” and a summary; its first verse with “1.”"""
    first, stop = o["lines"]; heads = {int(l): k for l, k in o.get("heads", {}).get(str(file), {}).items()}; drop = {i for a, b in o.get("drop", []) for i in range(a, b + 1)}
    CHAP = re.compile(r"^(.*?)\W{0,3}\bGLAVA\s+([\dIl]{1,2})\b[.,]?(.*)$"); BOOK = re.compile(r"^(?:EVAN.ELJE PO|DJELA AP|POSLANICA|OTKRIVENJE|\W*(?:DRUGA|PRVA|TREĆA) POSL)")
    across = {int(k): v for k, v in o.get("across", {}).get(str(file), {}).items()}
    for l, t in o.get("mend", {}).items(): lines[int(l)] = t
    blocks = []; cur = []
    for i in range(first, stop):
        if i in heads or CHAP.match(lines[i]) and i not in across:
            if cur: blocks.append(cur); cur = []
        if lines[i] and i not in drop: cur.append(i)
        elif cur: blocks.append(cur); cur = []
    out = collections.OrderedDict(); want = [(b, c) for b in books for c in range(1, count[b] + 1)]; at = -1; flow = None; after = False; last = ""
    def put(x, i):
        nonlocal last
        if flow is not None: flow.append((i, "", x)); last = x
    def head(t, i):
        nonlocal at, flow
        m = CHAP.match(t); v = number(m.group(2)); q = next((q for q in range(at + 1, min(at + 4, len(want))) if want[q][1] in v), None)
        if q is None: print("   heading not placed:", i, t); return
        at = q; flow = out.setdefault(want[at], []); flow.append((i, "C", ""))
        if m.group(3).strip(" .,"): flow.append((i, "", m.group(3)))
    done = set(); order = {}
    for pg in o.get("pages", []):                         # columns the scanner put in a wrong order: named by hand in the right one
        ps = [tuple(int(x) for x in re.findall(r"\d+", p)) + (p[-1],) for p in pg]; order[min(p[0] for p in ps)] = ps
    inside = {i for ps in order.values() for p in ps for i in range(p[0], p[1] + 1)}
    blocks = sorted([b for b in ([i for i in bl if i not in inside] for bl in blocks) if b] + [[k] for k in order])
    for bl in blocks:
        if bl[0] in order:
            for a, z, side in order[bl[0]]:
                for i in (i for i in range(a, z + 1) if lines[i] and (side not in "LR" or i in across)):
                    x = lines[i][:across[i][0]] if side == "L" else lines[i][across[i][1]:] if side == "R" else lines[i]
                    if i in heads: b, c = heads[i].rsplit(" ", 1); at = want.index((b, int(c))); flow = out.setdefault(want[at], []); flow.append((i, "C", "")); x = ""
                    if CHAP.match(x): head(x, i)
                    elif x.strip(): put(x.strip(), i)
            done.update(i for p in order[bl[0]] for i in range(p[0], p[1] + 1)); after = False; continue
        if bl[0] in heads: b, c = heads[bl[0]].rsplit(" ", 1); at = want.index((b, int(c))); flow = out.setdefault(want[at], []); flow.append((bl[0], "C", ""))
        if bl[0] in heads and (m := CHAP.match(lines[bl[0]])): lines[bl[0]] = m.group(3).strip(" .,")
        if any(i in across for i in bl):                  # read across the two columns, cut by hand or by the words: left column first
            if bl[0] in done: continue
            page = [i for i in sorted(across) if bl[0] <= i and i not in inside and all(j in across or not lines[j] for j in range(bl[0], i))]; done.update(page)
            for side in (0, 1):
                for i in page:
                    a, z = across[i]; x = (lines[i][:a] if side == 0 else lines[i][z:]).strip()
                    if CHAP.match(x): head(x, i)
                    elif x: put(x, i)
            after = False; continue
        w = sorted(len(lines[i]) for i in bl); mid = w[len(w) // 2]; t = [lines[i] for i in bl]
        if any(CHAP.match(x) for x in t) and mid < 50:
            for i, x in zip(bl, t):
                if CHAP.match(x): head(x, i)
                else: put(x, i)
            after = False; continue
        if any(BOOK.match(x) for x in t): flow = None; continue
        if w[-1] > 44:
            if mid < 50 and len(bl) > 2 or gutter(lines, bl): put("\0", bl[0])
            after = True; continue
        if all(STRAY.match(x) or SCRAP.match(x) for x in t): continue
        if after and len(bl) < 3 and bl[0] not in o.get("text", []) and not re.search(r"(?:^| )\d{1,2}\. ", t[0]):    # a line under the notes: the end of them, or text?
            put("\0", bl[0]); DEBUG.setdefault("under", []).append((bl[0], last, " / ".join(t))); continue
        after = False
        for i in bl: put(lines[i], i)
    return out
def running(stream, n, J, key, o, log, low=1):
    """The verses of a chapter printed one after the other in paragraphs, each with its number before it."""
    ls = []; 
    for i, kind, l in stream:
        if kind == "C": continue
        l = re.sub(r"^[|\\■•*~^_]+ ?|(?<=[-¬]) ?[|\\!*•■^~]$|(?<=\w{2}) [|\\■~]$", "", l)
        if l and (l == "\0" or not STRAY.match(l) and (re.fullmatch(r"\d{1,2}[.,]", l) or not SCRAP.match(l) or re.search(r"\w{2}", l) and len(l) > 2)): ls.append(l)
    ls = [re.sub(r"(?<=[^\W\d_])[^\w\s,.;:!?()»«-]{1,4}(-|¬)$", r"\1", x) for x in ls]
    t = "";                                               # “1 1 .” is 11, “(37.” is 37
    if ls: t = re.sub(r"(?<= )([\dIl]) ([\dIl]) ?\.(?= )", r"\1\2.", " " + J(ls))
    NUM = re.compile(r"(?<=\s)[^\w\s]{0,2}(\d{1,2}|[\dIlSOTJ!i]{1,3})\s?[.,:;*]\W{0,2}(?=\s|[^\W\d_]|[»„])(?!\s\d{1,2},)")
    cands = [((m.start(), m.end()), set(number(m.group(1))), m.group(1).isdigit()) for m in NUM.finditer(t) if number(m.group(1)) and not (m.group(1) in ("I", "i", "J", "T", "O", "l") and max(number(m.group(1))) > 1)]
    f = next((k for k, c in enumerate(cands) if 1 in c[1]), None)
    at = chain(cands[f or 0:], n + 4)
    for v in sorted(at):                                  # “29. … 50. Ali … 31.”: the one spoilt number between them is 30
        w = next((u for u in sorted(at) if u > v), n + 1)
        if w - v < 2 or v > n: continue
        a = at[v][1]; e = at[w][0] if w in at else len(t)
        z = [(a + m.start(1), a + m.end()) for m in re.finditer(r"(?:^|\s)((?=\S{0,3}\d)\S{1,4}[.,:;]?|[^\w\s»«,.]\w?[.,:]|[\w]{1,2}[.])(?=\s[A-ZČĆŠŽĐ»„]|\s\w)", t[a:e]) if re.search(r"\d", m.group(1)) or not J.W.known(m.group(1).strip(".,:;"))]
        z = [x for x in z if re.search(r"\d", t[x[0]:x[1]])] if sum(bool(re.search(r"\d", t[x[0]:x[1]])) for x in z) == w - v - 1 else z
        if len(z) == w - v - 1: at.update({v + 1 + j: x for j, x in enumerate(z)})
    for v in range(1, n + 1):
        if v in at or v - 1 not in at or v + 1 not in at and v < n: continue        # “U.” or “n.” for 11, “Q.” for 9, “G.” for 6
        a = at[v - 1][1]; e = at[v + 1][0] if v + 1 in at else len(t)
        sign = {"6": "G", "9": "[QOg]", "10": "[Il1][Oo]", "11": "(?:[UnH]|II|ll|I[LI]|IL(?=I ))", "12": "I[LZ]", "19": "[I1l]Q", "16": "[I1l]G"}.get(str(v))
        z = sign and [m for m in re.finditer(r"\s[^\w\s]{0,2}" + sign + r"(?:[.,][^\w\s]{0,4}(?=\s)|(?=I )|(?<=I[LI])I(?=\s))", t[a:e])]
        if z and len(z) == 1: at[v] = (a + z[0].start(), a + z[0].end() - (z[0].group()[-3:] == "ILI"))
    for v in range(1, n + 1):
        hand = o.get("starts", {}).get(f"{key}:{v}")
        if hand and (k := t.find(hand.replace("|", ""))) >= 0: at[v] = (k, k + hand.find("|") if "|" in hand else k)
    DEBUG.update(at=at, text=t); DEBUG.setdefault("short", {}); out = {}; order = sorted(at)
    if any(at[a] >= at[b] for a, b in zip(order, order[1:])): log.append((key, 0, "order")); return {}
    for k, v in enumerate(order):
        if k + 1 < len(order) and order[k + 1] != v + 1 or k + 1 == len(order) and v < n: log.append((key, v, "next verse not found")); continue
        out[v] = t[at[v][1]:at[order[k + 1]][0] if k + 1 < len(order) else len(t)].strip(); DEBUG["short"][key, v] = False
    for v in range(1, n + 1):
        if v not in at: log.append((key, v, "number not found"))
    return out
LAYOUT = {"skaric": skaric, "stadler": stadler, "zagoda": zagoda}; VERSES = {"stadler": pieces, "zagoda": running}

# ---------------------------------------------------------------- cleaning
L_ = "A-Za-zÀ-ÿĀ-ž"
class Edition:
    """Certain misreadings, judged by the words of the edition itself: signs that no word can hold, and the accented vowels
    (rečè, nè, pùt) which the scanner did not know; the vowel is certain, the accent is not shown."""
    def __init__(self, lines, W, accents):
        self.W, self.accents = W, accents; self.narrow = False; self.n = collections.Counter(w.lower() for l in lines for w in re.findall(r"[^\W\d_]+", l)); self.memo = {}
    FOLD = str.maketrans("čćšžđ", "ccszd")
    def index(self):                                     # the words this print uses often, by their plain letters and with one letter left out
        self.memo2 = {}; self.plain = collections.defaultdict(list); self.less = collections.defaultdict(set)
        for w, n in self.n.items():
            if n > 2 and len(w) > 2 and "đ" not in w and self.W.known(w): self.plain[w.translate(self.FOLD)].append(w)
            if n > 4 and len(w) > 3 and self.W.known(w):
                for i in range(len(w) + 1): self.less[w[:i] + w[i + 1:]].add(w)
    def hooks(self, w):                                   # “reće”, “cetam”: only the hooks are misread, and this print knows one such word: reče, četam
        l = w.lower()
        if len(l) < 3 or self.W.known(l) and "đ" not in l: return w
        c = [x for x in self.plain.get(l.translate(self.FOLD), []) if x != l and self.n[x] > (2 if self.n[l] < 3 else 10 * self.n[l])]
        if len(c) > 1: c.sort(key=lambda x: -self.n[x]); c = c[:1] if self.n[c[0]] > 10 * self.n[c[1]] else []
        return (c[0][0].upper() + c[0][1:] if w[0].isupper() else c[0]) if c else w
    def pieces(self, a, b):
        j = a + b; K = self.W.known
        return len(j) > 4 and a not in ("ne", "ni", "po", "za", "od") and self.n[j] > 1 and K(j) and (not K(a) or not K(b) or a in ("pri", "raz", "uz", "pod") and self.n[j] > 2)
    def spoilt(self, w):                                  # no list knows it, no scan has it twice, and one letter away stands a word this print uses often
        if not w[0].islower(): return False
        if len(w) < 4: return self.n[w] < 4 and w not in self.W.dict
        if self.W.known(w) or self.n[w] > 2 or self.W.cf.get(w, 0) > 2: return False
        if not re.search("[aeiour]", w): return True
        for i in range(len(w) + 1):
            for x in self.less.get(w[:i] + w[i + 1:], ()):
                if x[:-2] != w[:len(x) - 2]: return True
        return any(x[:-2] != w[:len(x) - 2] for x in self.less.get(w, ()))
    LOOKS = {frozenset(x) for x in ("as", "au", "ec", "eć", "eč", "eo", "ao", "ae", "ln", "nu", "vr", "tl", "ti", "li", "ij", "jf", "bh", "kh", "tf", "rt", "sš", "zž", "cč", "cć", "čć", "co", "ćo", "čo", "dć", "dč", "de", "gš", "gs", "gp", "gq", "mn", "un", "pj", "yv", "fj", "sz", "žš", "až", "aš", "aó", "tr", "rn", "do", "da", "aé", "iž", "už", "uo", "zs", "ež", "ac", "sc", "ln", "hn", "bo", "bs", "bš", "tj")}
    def lone(self, w):                                    # an unknown word seen once, and one letter that looks alike away the only such word of this print: “dobroativi” is dobrostivi
        l = w.lower()
        if l in self.memo2: return self.memo2[l] if w[0].islower() else w
        r = l
        if len(l) > 5 and w[0].islower() and not self.W.known(l) and self.n[l] < 3 and self.W.cf.get(l, 0) < 3:
            c = {x for i in range(len(l) + 1) for x in self.less.get(l[:i] + l[i + 1:], ())} | set(self.less.get(l, ())) | {l[:i] + l[i + 1:] for i in range(len(l)) if self.n[l[:i] + l[i + 1:]] > 4}
            if len(c) == 1 and len(x := c.pop()) == len(l) and sum(a != b for a, b in zip(x, l)) == 1 and next(frozenset((a, b)) for a, b in zip(x, l) if a != b) in self.LOOKS and not (x[-1] != l[-1] and (x[-1] in "aeiou" and l[-1] in "aeiou" or x[-1] + l[-1] in "mnm")) and x[0] + l[0] not in ("pg", "gp", "rn", "nr"): r = x
        self.memo2[l] = r; return r if w[0].islower() else w
    def ok(self, w): return len(w) > 2 and (self.W.known(w) and (w in self.W.dict or self.n[w] > 1) or self.n[w] > 7)
    def one(self, c):
        c = [x for x in dict.fromkeys(c) if self.ok(x)]
        if len(c) > 1: c.sort(key=lambda x: -self.n[x]); c = c[:1] if self.n[c[0]] > 10 * self.n[c[1]] + 5 else []
        return c[0] if c else None
    def __call__(self, w):
        if w not in self.memo: self.memo[w] = self.mend(w)
        return self.memo[w]
    def mend(self, w):
        l = w.lower(); up = lambda x: x[0].upper() + x[1:] if w[0].isupper() else x
        if len(l) > 2 and l != w and re.search(r"[a-zčćžšđ][A-ZČĆŽŠĐ]|^[a-zčćžšđ][A-ZČĆŽŠĐ]", w):
            if "I" in w[1:]: l = self.one([w[0].lower() + w[1:].replace("I", a).lower() for a in "lij"]) or l
            w = up(l)
        if self.accents:
            if re.fullmatch(r"n[čćšžbdh&£]", l): return up("ne")
            if re.fullmatch(r"p[dađćčšžfbh&£](?:t|tt)(?:i|u|a|em|ih|ah|ovi|ove)?", l) and l != "pat": return up("put" + re.sub(r"^p.t+", "", l))
            if re.fullmatch(r"[nvp][&£dšžćčhkbS?4]s", l): return up(l[0] + "as")
            if re.fullmatch(r"s[&£šžćč4?]m", l): return up("sam")
            if re.match(r"bl[&£dh]g", l): l = "blag" + l[4:]; return up(l)
            if len(l) > 2 and re.search(r"[^aeiou][čćžš£&dkhlbđ]$", l) and not (self.W.known(l) and self.n[l] > 2 and l[-1] not in "čć" ) and not l in self.W.dict:
                v = "e" if l[-1] in "čć" else "ea" if l[-1] in "žš£&dđ" else "eai"
                if (x := self.one([l[:-1] + a for a in v])): return up(x)
        if re.search(r"[&£?\d]", l):
            c = [""]
            for ch in l: c = [x + y for x in c for y in {"8": ["s", "š", "b"], "5": ["š", "s"], "6": ["o", "č", "ć", "b"], "0": ["o"], "1": ["l", "i"], "9": ["s", "g"], "4": ["a"], "&": ["a", "e"], "£": ["e", "a"], "?": ["v", "r"]}.get(ch, [ch])][:64]
            return up(self.one(c) or l) if self.one(c) else w
        if len(l) > 3 and not self.W.known(l) and self.n[l] < 3 and w[0].islower():
            c = collections.Counter()
            for a, b in SLIPS + [("j", "f"), ("f", "j")]:
                i = l.find(a)
                while i >= 0:
                    x = l[:i] + b + l[i + len(a):]; c[x] = self.n[x] if self.n[x] >= 12 else 0; i = l.find(a, i + 1)
            c = [x for x in c.most_common(2) if x[1]]
            if c and (len(c) == 1 or c[0][1] > 8 * c[1][1]): return c[0][0]
            if self.narrow:                               # letters that this print runs together: “slabosd” is slabosti, “noćp” is noći and the mark of a note
                c = {l[:i] + b + l[i + len(a):] for a, b in (("d", "ti"), ("b", "ti"), ("h", "li"), ("ii", "n"), ("jj", "p"), ("c", "ć"), ("c", "č"), ("ć", "č"), ("č", "ć")) for i in range(1, len(l)) if l.startswith(a, i)} | ({l[:-1] + "i"} if l[-1] == "p" else set())
                c = [x for x in c if x in self.W.dict or self.n[x] > 2]
                if len(c) == 1: return c[0]
        return w
TINY = {"če": "će", "ce": "će", "de": "će", "đe": "će", "ćc": "će", "ču": "ću", "cu": "ću", "ćn": "ću", "eu": "ću", "češ": "ćeš", "ceš": "ćeš", "ćes": "ćeš", "čemo": "ćemo", "cemo": "ćemo", "čete": "ćete", "cete": "ćete", "sc": "se", "jc": "je", "ib": "ih", "sn": "su", "au": "su", "mn": "mu", "ii": "li", "ai": "si", "bl": "bi"}     # “ja-ču”, “biti-ce”: behind the stroke only these small words can stand
RUBBISH = set("oa ua aa ou om ii va ri oj oo oe gd cu eu ie em mn ćn ov ce ee še đe at ča vo os ć sc sn jj".split())
CLITIC = "se|mi|ti|mu|joj|jim|im|ga|ju|nas|vas|jih|ih|me|te|je|si|sam|smo|ste|su|ćeš|ću|će|ćemo|ćete|bi|bih|bismo|biste|li|bo|nam|vam|češ|ču|če|čemo|čete"
def tiny(s):                                              # after the corrections by hand; “ee” is će or se: only beside a word that tells
    s = re.sub(r"(?<=ti-|ći-|on-)ee(?![" + L_ + r"])|(?<=oganj-)ee(?= skončati)|(?<=Ovo-)ee(?=-ti oni učiniti)|(?<=-u-)ee", "će", s)
    s = re.sub(r"(?<=[" + L_ + r"]-)(" + "|".join(TINY) + r")(?![" + L_ + r"])", lambda m: TINY[m.group()], s)
    s = re.sub(r"(?<![" + L_ + r"])(če|đa|jc|ib|bl(?=-))(?![" + L_ + r"])", lambda m: {"če": "će", "đa": "da", "jc": "je", "ib": "ih", "bl": "bi"}[m.group()], s)
    return s

def clean(s, W, o, hand=False, E=None):
    s = s[SURE.match(s).end():] if SURE.match(s) and not hand else s[MARK.match(s).start(2):] if MARK.match(s) else s[LOOSE.match(s).end():] if LOOSE.match(s) and not hand else s
    s = re.sub(r"\s+([,;:.!?])(?=\s|$|[\"”“»«)])", r"\1", s); s = re.sub(r"[’']+(?=[^\w]|$)|(?<=[a-z])[’'](?=[a-zčćžš])", "", s); s = re.sub(r"(?<=[" + L_ + r"]) ?[*†‡§°•^]+\)?", "", s); s = re.sub(r"\( ?[*•^] ?\)", "", s)
    s = re.sub(r" [|_~■•^*]+(?= |$)", "", s); s = re.sub(r"(?<![\w.])[l1](?= [a-zà-ÿčćđšž]{2})", lambda m: "I" if m.start() == 0 or s[:m.start()].rstrip()[-1:] in ".!?:»«\"" else "i", s)
    s = re.sub(r"(?<![\w.,])0(?= ?[" + L_ + "])", "O", s) if not re.match("0[a-zčćžš]", s) else "O" + s[1:]
    if o.get("layout") in ("stadler", "skaric"): s = re.sub(r"(?<![\w.'’-])([bcdfghjlmnprtvzčćžšđ]) ([a-zčćžšđ]{2,})", lambda m: m.group(1) + m.group(2) if W.known(m.group(1) + m.group(2)) and not W.known(m.group(2)) else m.group(), s)      # “k m eni”: a letter that stands off from its word
    s = re.sub(r"[" + L_ + r"0-9]*[" + L_ + r"][" + L_ + r"0-9]*", lambda m: W.fix(m.group()), s)
    if o.get("layout") == "skaric": s = re.sub(r"(?<=[" + L_ + r"])—(?=[" + L_ + r"])", "-", s)
    if E:
        s = re.sub(r"(?<=[" + L_ + r",;:]) 8 (?=[" + L_ + r"])", " s ", s); s = re.sub(r"(?<=[" + L_ + r")])[-~—]8(e|i|u|am|mo|te|ve)\b", r"-s\1", s); s = re.sub(r"(?<=[" + L_ + r")])~(?=[" + L_ + r"])", "-", s)
        s = re.sub(r"(?<=[" + L_ + r")]) (?:f|»|9(?= [A-ZČŠŽ])) (?=[" + L_ + r"])", ", ", s); s = re.sub(r"(?<=[" + L_ + r",;])[<>\]](?=[ ,.;:]|$)", "", s) if "[" not in s else s; s = re.sub(r" n (?=[" + L_ + r"]{2})", " u ", s)
        s = re.sub(r"\((?:\d{1,3}|[a-zA-Z]|[^\w\s])\)[.•]? ?", "", s); s = re.sub(r"/$", "", s); s = re.sub(r"^A[HK] ", "Ali ", s); s = re.sub(r"^BI ", "Bi ", s)
        s = re.sub(r"([" + L_ + r"]{2,})([,;:])(?=[" + L_ + r"]{2})", lambda m: m.group(1) + m.group(2) + " " if W.known(m.group(1)) else m.group(), s)
        s = re.sub(r"([" + L_ + r"]{2,})! (?=[a-zčćžšđ])", lambda m: m.group(1) + "i " if not W.known(m.group(1)) and W.known(m.group(1) + "i") else m.group(), s)
        if not re.search(r"[«“”\"]", s): s = re.sub(r"»([" + L_ + r"]+)", lambda m: "s" + m.group(1) if W.known("s" + m.group(1)) else m.group(), s)
        s = re.sub(r"(?<=[a-zčćžšđ]) 9 (?=(?:i|a|ali|oli|ni|da|koj\w{0,2}|jer|neka|kako|pak|on|ona|oni|za|što|ako) )", ", ", s)
        s = re.sub(r"[" + L_ + r"\d&£?]*[" + L_ + r"][" + L_ + r"\d&£]*(?:\?(?=[a-zčćžšđ])[" + L_ + r"\d&£?]*)?", lambda m: E(m.group()), s)
        if o.get("layout") == "skaric": s = re.sub(r"[" + L_ + r"]+", lambda m: E.lone(E.hooks(m.group())), s)
        s = re.sub(r"(?<=[" + L_ + r"])[«»\"](?= [a-zčćžšđ])", ",", s); s = re.sub(r" [|■•^*~](?= )|\\", "", s); s = re.sub(r"\((?=srael)", "I", s)
    if o.get("layout") == "stadler":
        s = re.sub(r"(?:Sveto evang\w+ po \w+|Djela apostolska) gl\b[ .,]*(?:\d{1,2}[ .,]+)*(?=.{8})", "| ", s)      # the head of the next page inside a verse: only by hand
        s = re.sub(r"(?:^|(?<= ))\S{0,5} ?(?:Sveto evang\w+ po \w+|Djela apostolska) gl\b.*$", "", s); s = re.sub(r"(?<=[.!?] )[a-z]{1,2} (?=[A-ZČĆŠŽĐ])", "", s)
        s = re.sub(r"(?<=[a-zčćžšđ,;]) (?:I|[bcdfghjlmnprtvxyzčćžšđ]|\d|[|\[\]!<>*•■^~]+)(?= [a-zčćžšđ])", "", s)      # the line in the margin and other scraps: no word can be meant
        s = re.sub(r"([" + L_ + r"]+)- (?=([a-zčćžšđ]+))", lambda m: m.group(1) if W.known(m.group(1) + m.group(2)) and len(m.group(1) + m.group(2)) > 4 and not (W.known(m.group(2)) and len(m.group(1)) == 1 and m.group(1) in "iau") else m.group(), s)
        s = re.sub(r"^[^\w„»(]+", "", s); s = re.sub(r"^[1|\]\[] ?(?=[a-zčćžšđ])", "I ", s); s = re.sub(r"(?<=[.!?:;,] )[1|\]\[] (?=[a-zčćžšđ])", "I ", s); s = re.sub(r" [%<>=+|](?= )", "", s)
        if E:
            s = re.sub(r"\b([" + L_ + r"]+)[iI] ([a-zčćžšđ]+)", lambda m: m.group(1) + m.group(2) if not W.known(m.group(1) + "i") and W.known(m.group(1) + m.group(2)) and len(m.group(1) + m.group(2)) > 5 else m.group(), s)      # “pro| ročku”: the line in the margin between the halves of a word
            s = re.sub(r"[" + L_ + r"]{4,}", lambda m: o.get("parted", {}).get(m.group(), m.group()), s)
        s = re.sub(r"(?<=[a-zčćžšđ])\.(?=[a-zčćžšđ])", " ", s); s = re.sub(r"(?<=[a-zčćžšđ][,;:])(?=[A-Za-zčćžšđČĆŽŠĐ])", " ", s)      # a speck between two words (“da.ti”); no space after a comma
        s = re.sub(r"(?<= )[.:'’;,](?=[" + L_ + r"])", "", s); s = re.sub(r"([.!?])[.:;,]+$|([;,])[.:]+$", lambda m: m.group(1) or m.group(2), s)
    if o.get("layout") in ("stadler", "skaric") and E:    # “dvana est”, “pri vedoše”: one piece is no word, both together are a word this print uses
        s = re.sub(r"(?<![\w'’-])([" + L_ + r"]{2,}) (?=([a-zčćžšđ]{2,})(?![\w'’-]))", lambda m: m.group(1) if E.pieces(m.group(1).lower(), m.group(2)) else m.group(), s)
    if o.get("layout") == "skaric" and E:                 # specks round the words; the words themselves are not touched
        s = re.sub(r"(?<=[" + L_ + r"])(?: -|- | - )(?=(?:" + CLITIC + r")(?![" + L_ + r"]))", "-", s); s = re.sub(r"(?<=[a-zčćžšđ])\.(?=[a-zčćžšđ])", " ", s)
        s = re.sub(r"(?<=[" + L_ + r"][,;:])(?:-(?= )|(?=[" + L_ + r"]))|(?<= )[.,;:'‘](?=[" + L_ + r"])", lambda m: "" if m.group() or m.start() and s[m.start() - 1] == " " else " ", s)
        s = re.sub(r"([,;:])\.$|\.,$", ".", s); s = re.sub(r"([,;:])[.,;:](?= )", r"\1", s); s = re.sub(r"(?<=[" + L_ + r"]) -(?=[" + L_ + r"]{2})", " ", s)
        s = re.sub(r"([" + L_ + r"]{2,})-[.,]? ([a-zčćžšđ]{2,})", lambda m: m.group(1) + m.group(2) if W.known(m.group(1) + m.group(2)) and not W.known(m.group(2)) else m.group(1) + " | " + m.group(2), s)
    if o.get("layout") == "zagoda":                       # the marks of the notes behind the words
        Q = r"\w\s,.;:!?()»«\0\-"; K = W.known; C = "a-zčćžšđ"
        s = re.sub(r"[" + L_ + r"]+[|>][" + L_ + r"|>]+", lambda m: next((x for x in (m.group().replace("|", "j").replace(">", ""), m.group().replace("|", "l"), m.group().replace("|", "i")) if K(x)), m.group()), s)
        s = re.sub(r"([" + L_ + r"]*)(?:i-|'i|i')([" + C + r"]+)", lambda m: m.group(1) + "r" + m.group(2) if K(m.group(1) + "r" + m.group(2)) and not (K(m.group(1) + "i") and K(m.group(2))) else m.group(), s)
        s = re.sub(r"([" + C + r"]{3,}) ([eo])(?= )", lambda m: m.group(1) + m.group(2) if m.group(2) == "e" and K(m.group(1) + "e") else m.group(), s)
        s = re.sub(r"(?<=[" + L_ + r"!?.,;:»«)])[^" + Q + r"]+(?=[\s,.;:!?)«]|$)", "", s); s = re.sub(r"([" + L_ + r"]{2,})[^" + Q + r"]?\d{1,2}(?=[\s,.;:!?)«]|$)", r"\1", s)
        s = re.sub(r"([" + C + r"]{2,})[A-Z\d]{1,2}(?=[\s,.;:!?)«]|$)", lambda m: m.group(1) if K(m.group(1)) else m.group(), s)
        s = re.sub(r" [^" + Q + r"]+(?=[\s,.;:!?]|$)", "", s); s = re.sub(r" 1 (?=[A-ZČĆŠŽĐ])", "! ", s); s = re.sub(r"(?<![\w.])1(?= [" + C + r"])", lambda m: "I" if m.start() == 0 or s[:m.start()].rstrip()[-1:] in ".!?»" else "i", s)
        def bang(m):                                      # “Raspni gal” is “Raspni ga!”: l or i at the end of a sentence; before a stop it is the mark of a note
            w, e = m.group(1), m.group(3)
            return m.group() if K(w + m.group(2)) or not K(w) else w + ("" if e in tuple(",.;:!?)»") else "!") + e
        s = re.sub(r"(?<![" + L_ + r"])([" + L_ + r"]{2,})([liI])([,.;:!?)»]|$|(?= [A-ZČĆŠŽĐ»]))", bang, s)
        if "»" not in s: s = re.sub(r"(?<=[" + L_ + r"])«(?=[ ,;])", "", s)
        s = re.sub(r"\s+([,;:.!?])(?=\s|$)", r"\1", s); s = re.sub(r"([.!?;:,])\.(?=\s|$)", r"\1", s); s = re.sub(r"^[^\w»„(\0]+", "", s)
    for t in o.get("titles", []):
        if s.endswith(" " + t): s = s[:-len(t)].rstrip()
        if s.startswith(t + " "): s = s[len(t):].lstrip()
    for a, b in o.get("sub", []): s = re.sub(a, b, s)
    s = re.sub(r"(?<=[.;:!?,]) (?:\S?\d\S{0,2}|[A-ZČŠŽ]{1,3}|i[A-Z]|[b-hj-np-rtvxyz])$", "", s.strip())               # sheet marks at the foot of a page
    s = re.sub(r"(?<=[.!?])((?: \S{1,4}){1,9})$", lambda m: "" if not any(len(x) > 2 and W.known(x) for x in WORD.findall(m.group(1))) or re.search(r"[^\w\s.,]", m.group(1)) else m.group(), s)      # scraps of the note that stood below
    s = re.sub(r"(?<=[;:,])((?: \S{1,4}){1,9})$", lambda m: "" if not any(W.known(x) for x in WORD.findall(m.group(1))) else m.group(), s)
    s = re.sub(r"(?<=[" + L_ + r"])[«#*%^•■]$", "", s)
    for t in o.get("titles", []):
        if s.endswith(" " + t): s = s[:-len(t)].rstrip()
    return re.sub(r"  +", " ", s).strip()
SEE = re.compile(r"\b[Vv]idi (?:i )?(?:gori|doli|[rR]\.|r[ei]d|[IVXLUHD\d]+[. ]|kn|pogl?\.|[A-ZČŠŽ]\w*\.|Evanj|poslan|tumač)|Mat\. ?pis|\br\. ?\d|[Tt]ojest [IVXL]+\.")
END = re.compile(r"[.!?:;,][\"”“»«)’']*$")
ODD = re.compile(r"Poglavj|P\.glav|\(Priat|[a-zčćžšđ]\?[a-zčćžšđ]|[\d|_~■•^*°§†‡$%#@{}\[\]<>=\\/+&£®©™»▼□¥♦]|\b[A-ZČĆŠŽ]{2,}\. |(?<![\w'’-])[b-hjl-np-rtvxyzčćžšđ](?![\w'’-])|\bDigit|\b[PH]og[lj]\w{3,4}\b(?! [a-z])\.? ?[IVXL]|\bVidi (?:[IVXL]+\.|gl|Mat|Mar|Luk)|\bR\. ?\w{1,3}\b|Bilješk|\bgl\.|—|\.\.")
def near(b, c, v, got):                                   # the edition parts its verses otherwise: then the three together are as long as in the Douay Bible
    vs = [u for u in (v - 1, v, v + 1) if (b, c, u) in LONG]
    return len(vs) > 1 and len(got.get(v, "")) > 24 and all(u in got for u in vs) and any(all(u in got for u in x) and .84 < sum(len(got[u]) + 15 for u in x) / sum(LONG[b, c, u] + 15 for u in x) / .87 < 1.2 for x in ((v - 1, v), (v, v + 1), (v - 1, v, v + 1)) if all((b, c, u) in LONG for u in x))
MIXED = re.compile(r"[a-zčćžšđ]-|-[a-zčćžšđ]| [,.;:!?]|(?<= )[.;:!?]\w|\b(\w{1,2}) \1\b|(?<=[a-zčćžšđ,;] )[A-ZČĆŠŽĐ](?= )|[.!?:;,]{2}|\b\w+[A-ZČĆŠŽĐ]|(?<![\w.])[^\w\s„(«»]\w|\. [a-zčćžšđ]")      # pieces of the margin or of a note among the words (layout stadler)
LINK = set("i a ali da jer ako u na o od do iz sa s k ka za po pri pred nad pod koji koja koje kojega kojemu što kao kako ni niti ili li te pa se je su sam si smo ste ću ćeš će ćemo ćete ne nego gdje kad dok neka svoj svoju svoje svoga njegov njegova njegovu".split())
def doubtful(s, W): return [x for x in WORD.findall(s) if len(x) > 2 and x[0].islower() and not W.known(x)]

plain = lambda ls: [l if isinstance(l, str) else l[2] for l in ls]
def bible(root, o, W):
    n = douay(); count = collections.Counter(b for b, c in n); names = o["books"]; res = collections.OrderedDict(); log = []
    W.extra = {x.lower() for x in o.get("names", [])}; W.memo.clear(); W.fixes.clear()
    Words.last = W; leave = set(o.get("leave", [])); every = []
    for file, books in o["volumes"]:
        chapters = LAYOUT[o["layout"]](read(root, o["ia"], file), books, count, n, o, file); J = Joiner([l for ls in chapters.values() for l in plain(ls)], W)
        every.extend((file, books, chapters, J))
    E = Edition([l for ch in every[2::4] for ls in ch.values() for l in plain(ls)], W, o.get("accents")); E.narrow = o["layout"] == "zagoda"; E.index()
    for file, books, chapters, J in zip(*[iter(every)] * 4):
        for b in books:
            if b not in names: continue
            for c in range(1, count[b] + 1):
                key = f"{b} {c}"; want = o.get("counts", {}).get(key, n[b, c])
                if key in leave: log.append((key, 0, "left out by hand")); continue
                if (b, c) not in chapters: log.append((key, 0, "chapter heading not found")); continue
                low = LOW.get((b, c), 1); got = VERSES.get(o["layout"], verses)(chapters[b, c], want, J, key, o, log, low); keep = {}
                for v, s in got.items():
                    s = clean(s, W, o, f"{key}:{v}" in o.get("starts", {}), E)
                    for x, y in o.get("fix", {}).get(f"{key}:{v}", []):
                        if x not in s: print("   fix not found:", key, v, x)
                        s = s.replace(x, y)
                    if o["layout"] == "skaric": s = tiny(s)
                    if f"{key}:{v}" in leave: log.append((key, v, "left out by hand"))
                    elif "\0" in s: log.append((key, v, "columns read across"))
                    elif (m := ODD.search(re.sub(r"\bt\. ?j\.", "", re.sub(r"»([^»«]+)«", r"\1", s)) if o["layout"] == "stadler" else re.sub(r"[»«]|\bt\. ?j\.", "", s) if o["layout"] == "zagoda" else s)): log.append((key, v, "a strange sign inside: …" + s[max(0, m.start() - 25):m.end() + 25]))
                    elif o["layout"] != "skaric" and (b, c, v) in LONG and not .5 < (len(s) + 15) / (LONG[b, c, v] + 15) / .87 < 1.75 and not near(b, c, v, got): log.append((key, v, "far shorter or longer than in the Douay Bible: …" + s[:60]))
                    elif o["layout"] == "stadler" and (m := MIXED.search(s)): log.append((key, v, "a strange sign inside: …" + s[max(0, m.start() - 25):m.end() + 25]))
                    elif o["layout"] == "stadler" and (g := [w for w in WORD.findall(s) if len(w) < 4 and w[0].islower() and w not in W.dict and w not in W.extra and E.n[w] < 6] + [w for w in re.findall(r"(?<=[" + L_ + r",] )[A-ZČĆŠŽĐ][" + L_ + "]+|^[" + L_ + "]+", s) if w[:3] in ("Ion", "Aon", "Iis") or not W.known(w) and E.n[w.lower()] < 2 and W.cf.get(w.lower(), 0) < 3]): log.append((key, v, "a word the scan spoilt: …" + " ".join(g)))
                    elif o["layout"] == "stadler" and sum(W.known(w.replace("i", "j", 1)) or W.known(re.sub("i(?=[aeou])", "j", w)) for w in WORD.findall(s) if "i" in w and w not in W.dict and not W.known(w)) > 1: log.append((key, v, "a piece of a note inside: …" + s[:60]))
                    elif o.get("strict") and (g := [w for w in WORD.findall(s) if w[0].islower() and len(w) > 2 and not W.known(w) and W.cf.get(w, 0) < 3]): log.append((key, v, "a word the scan spoilt: …" + " ".join(g)))
                    elif o["layout"] == "skaric" and re.search(r"[a-zčćžšđ,;] I [a-zčćžšđ]", s): log.append((key, v, "a strange sign: a big I in the middle: " + s[:60]))
                    elif o["layout"] == "skaric" and (g := [w for w in re.findall(r"[" + L_ + r"]+", s) if E.spoilt(w)] + [w for w in re.findall(r"(?<![\w-])[" + L_ + r"]+(?!\w)", s) if w in RUBBISH] + [w for w in re.findall(r"(?<=\w-)[" + L_ + r"]+(?!\w)", s) if w in RUBBISH | {"ae"} and w not in ("ov", "em", "om")]): log.append((key, v, "a word the scan spoilt: …" + " ".join(g)))
                    elif v > want: log.append((key, v, "more verses than expected"))
                    elif o["layout"] == "stadler" and f"{key}:{v}" in o.get("starts", {}) and f"{key}:{v + 1}" in o["starts"] and (m := re.search(r"([" + L_ + r"]{3,})$", s)) and W.known(m.group(1)): keep[v] = s      # both beginnings are read by hand: only a stop is missing
                    elif o["layout"] == "zagoda" and (m := re.search(r"([" + L_ + r"]+)$", s)) and W.known(m.group(1)) and m.group(1).lower() not in LINK and len(s) > 9: keep[v] = s        # the next number stands right behind it: only a stop is missing
                    elif len(s) < 6 or not END.search(s) and not (DEBUG["short"].get((key, v)) and re.search(r"[" + L_ + r")]$", s)): log.append((key, v, "does not end: …" + s[-40:]))
                    else: keep[v] = s
                res[b, c] = (keep, want - low + 1)
    return res, log

if __name__ == "__main__":
    args = sys.argv[1:]; folder = None
    if "--out" in args: i = args.index("--out"); folder = args[i + 1]; del args[i:i + 2]
    root = args[0]; want = [a for a in args[1:] if not a.startswith("--")]; W = Words(root)
    S = {}
    for d in [HERE + "/hr"] + ([folder] if folder else []):
        for f in sorted(os.listdir(d)):
            if f.endswith(".json") and (f[:-5] in want or not want and not folder):
                s = json.load(open(f"{d}/{f}", encoding="utf8"))
                if isinstance(s, dict) and s.get("importer") == "bible": S[f[:-5]] = s
    for slug in want or S:
        o = S[slug]; res, log = bible(root, o, W); out = []; per = collections.OrderedDict(); bad = tot = 0; dw = collections.Counter()
        for (b, c), (vs, n) in res.items():
            t = per.setdefault(b, [0, 0, 0, 0]); t[1] += n; t[0] += len(vs); t[2] += bool(vs); t[3] += 1
            if not vs: continue
            out += ([""] if out else []) + [f"# {o['books'][b]} > " + (f"Psalam {c}" if b == "Psalms" else f"Glava {c}")] + [f"[{v}] {vs[v]}" for v in sorted(vs)]
            for s in vs.values(): d = doubtful(s, W); tot += 1; bad += bool(d); dw.update(d)
        to = (folder or LIB + "/hr/texts") + f"/{slug}.txt"; os.makedirs(os.path.dirname(to), exist_ok=True); open(to, "w", encoding="utf8").write("\n".join(out) + "\n")
        print(f"{slug}: {tot} verses of {sum(t[1] for t in per.values())}, {100 - bad * 100 // max(1, tot)}% without a doubtful word")
        for b, t in per.items(): print(f"   {o['books'][b]:32s} chapters {t[2]}/{t[3]}  verses {t[0]}/{t[1]}")
        print("   left out:", collections.Counter(re.sub("[…:].*", "", r) for _, _, r in log).most_common())
        if "--gaps" in args:
            for k, v, r in log: print(f"   {k}:{v} {r}" if v else f"   {k} {r}")
            print("   doubtful:", dw.most_common(150))
