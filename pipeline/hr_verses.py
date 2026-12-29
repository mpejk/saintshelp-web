#!/usr/bin/env python3
"""Verses of Holy Scripture that the first reading of a scan had to leave out (hr_bible.py), taken from a second reading of the same pages.

  python3 pipeline/hr_verses.py RAW slug READING [--write]       READING: RAW/hr/txt/<READING>.txt, pages parted by \\f

The verse before the gap and the verse after it are found in the second reading; what stands between them is the missing one. It is taken only
when nothing is left to guess: the number of parts fits the numbers, the length fits the Douay Bible, every word is known, no strange sign, a
sentence sign at the end. An "I" lost at the beginning of a verse comes back when the second reading shows it there. The rest stays out."""
import collections, difflib, itertools, math, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hr_words import Words, WORD
import hr_bible
from hr_second import tokens, align, accent, slip, TEXTS
from hr_import import settings
L = "A-Za-zČĆŽŠĐčćžšđ"; HEAD = re.compile(r"^.{0,8}(?:Sv\w*\W+ ?evan\w+|D[ji]ela ap\w+).{0,40}$|^\W*\d{1,3}\W*$", re.I); NOTE = re.compile(r"^\W*[RK]\. ?\d")
def page(t):
    ls = t.split("\n"); out = []; first = True
    for n, l in enumerate(ls):
        l = l.strip()
        if not l: out.append("¶"); continue
        if first and HEAD.match(l) or HEAD.match(l) and re.search("evan|apost", l, re.I): first = False; continue
        first = False
        if NOTE.match(l): break
        l = re.sub(rf"^\W{{0,2}}\d{{1,3}}[^\w\s]{{0,2}} ?(?=\S)|^[^\w\s„»(—\]\[|]{{1,3}} (?=\S)|^[S%][^\w\s]? (?=[a-zčćžšđ])|^[%&$€£]\w? ", "", l)            # the number in the margin
        out.append(l)
    return "\n".join(out)
def stream(t):
    t = "\n".join(page(p) for p in t.replace("\u00ad", "-").replace("¬", "-").replace("–", "—").split("\f"))
    t = re.sub(rf"([{L}])- ?\n(?:¶\n)*(?=[a-zčćžšđ])", r"\1", t); t = re.sub(r"¶(?:\n[A-ZČĆŽŠĐ][^\n¶]{2,60}\.?\n¶)+", "¶", t)                     # titles between empty lines
    t = re.sub(r"\n¶\n(?=[a-zčćžšđ])", " ", t); t = re.sub(r"\s*\n\s*", " ", t); t = re.sub(r"(^|[—¶.!?:;,] ?)[\]\[|1lJ!]{1,2} (?=[a-zčćžšđ])", r"\1 I ", t); return re.sub(r" +", " ", t)
def numbered(t):
    """Škarić: two narrow columns of numbered verses, under them notes in long lines; every verse becomes "¶ @number words" """
    out = []; last = 0
    for p in t.replace("\u00ad", "-").replace("¬", "-").split("\f"):
        ps = [[l.strip() for l in q.split("\n") if l.strip()] for q in re.split(r"\n\s*\n", p)]; k = 0
        for ls in ps:
            if not ls: continue
            k += 1; size = sorted(len(l) for l in ls[:-1] or ls)[len(ls[:-1] or ls) // 2]; q = "\n".join(ls)
            if re.search(r"Poglavje|Knjig[ae]|Poslanica", q) and len(ls) < 3 and k < 4: continue
            if "|" in q or size > 52 or re.fullmatch(r"\W*\d{0,3}\W*|Slog .*", q): out.append("%"); continue                       # notes, columns read across: never crossed
            for l in re.split(r"\n(?=[\dIlSOAZBGT&]{1,3}[.,] ?[A-ZČĆŽŠĐ„»(])", q):
                m = re.match(r"([\dIlSOAZBGT&]{1,3})[.,] ?(?=[A-ZČĆŽŠĐ„»(])|(\d{1,3})[.,] ?(?=\S)", l); v = m and (m.group(1) or m.group(2))
                if v and not v.isdigit(): v = v.translate(str.maketrans("IlSOAZBGT&", "1150428674")); v = str(last + 1) if last and (v == str(last + 1) or len(v) == len(str(last + 1)) and sum(x != y for x, y in zip(v, str(last + 1))) < 2) else "0"      # "A." is "4."
                if m: last = int(v)
                out.append(f"¶ @{v} " + l[m.end():] if m else l)
    t = "\n".join(out); t = re.sub(r"%(?:\n%)+", "%", t); t = re.sub(r"%\n(?=¶)", "", t)
    t = re.sub(rf"([{L}])- ?\n(?:%\n)?(?=(\w+))", lambda m: m.group(1) + ("-" if re.fullmatch(CLITIC, m.group(2)) else ""), t); t = re.sub(r"\s*\n\s*", " ", t)
    t = t.replace("čč", "če").replace("—", "-"); t = re.sub(rf"(?<=[{L}])-\.? (?=(?:{CLITIC})\b)|(?<=[{L}]) -(?=(?:{CLITIC})\b)", "-", t); return re.sub(r" +", " ", t)
CLITIC = hr_bible.CLITIC
def mend(s, W):
    """specks and broken words, where only one reading is possible"""
    two = lambda m: m.group(1) + m.group(2) if W.known(m.group(1) + m.group(2)) and not (W.known(m.group(1)) and W.known(m.group(2))) else m.group(1) + " " + m.group(2)
    s = re.sub(rf"([{L}]+)\. ([a-zčćžšđ]+)", two, s); s = re.sub(rf"([{L}]{{2,}})- ?([a-zčćžšđ]{{2,}})", lambda m: m.group(1) + m.group(2) if W.known(m.group(1) + m.group(2)) else m.group(), s)
    s = re.sub(r"\bi[56]\b", "i", s); s = re.sub(r"(?<=[;,:.!?])[a-z\d'’]$", "", s); s = re.sub(rf"(?<![\w'’])['‘’](?=[{L}])|(?<=[{L}])[_\"](?=[ ,;])", "", s); s = re.sub(r"(?<=[a-zčćžšđ]) [.,'’_](?= )", "", s); s = re.sub(r" ([,;:!?.])", r"\1", s)
    def word(m):
        w = m.group()
        if W.known(w): return w
        if len(w) > 4 and w[0] in "iI" and w[1:].islower() and w[1:] in W.dict: return w[0] + " " + w[1:]
        x = W.fix(w); return x if x != w and W.known(x) else w
    return re.sub(r"[^\W\d_]{2,}", word, s)
def group(parts, k, lens):
    """more dashes than verses: the one way of joining the parts that fits the lengths of the Douay Bible, and none other nearly as well"""
    if not all(lens) or len(parts) > 9: return None
    best = []
    for cut in itertools.combinations(range(1, len(parts)), k - 1):
        e = [0, *cut, len(parts)]; g = [" — ".join(parts[x:y]) for x, y in zip(e, e[1:])]; r = [(len(t) + 15) / (n + 15) / .87 for t, n in zip(g, lens)]; best.append((max(abs(math.log(x)) for x in r), g))
    best.sort(key=lambda x: x[0]); return best[0][1] if best[0][0] < .3 and (len(best) < 2 or best[1][0] > best[0][0] + .35) else None
def good(s, W, ln, seen, runs):
    """why this cannot be taken, or None"""
    if len(s) < 8 or not re.match(rf"[„»(]?[{L}]", s): return "beginning"
    if not re.search(r"[.!?:;,][\"”“»«)]*$", s) and not (runs and s[-1].isalpha()): return "end"          # runs: the next verse goes on with a small letter
    if re.search(r"[\d|_~*^°§<>=\\/+&£®©%$#@{}\[\]•■€]|\?[a-zčćžšđ]|(?<![\w'’])[b-hj-np-rtvxyzčćžšđ](?![\w'’])|[.,;:]{2}|\b[A-ZČĆŽŠĐ]{2,}\b|[a-zčćžšđ][A-ZČĆŽŠĐ]|[a-zčćžšđ]- |GLAVA| [.,;:]|\. [a-zčćžšđ]", s): return "sign"
    bad = [w for w in WORD.findall(s) if len(w) > 1 and w.lower() not in seen and not (W.known(w) and (w[0].isupper() or w in W.dict or W.cf.get(w, 0) > 1))]
    if bad: return "word " + " ".join(bad)
    if any(len(w) < 4 and w.islower() and w not in W.dict and w not in seen for w in WORD.findall(s)): return "short word"
    if ln and not .6 < (len(s) + 15) / (ln + 15) / .87 < 1.5: return f"length {len(s)}/{ln}"
def skaric(root, slug, reads, lines, back, W, LONG, write):
    V, T, key = [], [], None
    for n, l in enumerate(lines):
        if l.startswith("# "): k, c = l[2:].rsplit(" > ", 1); key = (back.get(k), int(re.search(r"\d+", c).group())); continue
        if m := re.match(r"\[(\d+)\] ", l): w = [x.lower() for x, _, _ in tokens(l[m.end():])]; V.append((n, *key, int(m.group(1)), len(T), len(w))); T += w
    count = collections.Counter(T); why = collections.Counter(); shown = []; new = {}; swap = {}; hy = collections.Counter(x.lower() for l in lines for x in re.findall(rf"[{L}]+-(?:{CLITIC})(?![{L}])", l))
    def print_(m):                                                                                # as this print has it elsewhere: "da-se", not "dase"; "njemu", not "nje-mu"; "ostadč" is "ostadè"
        w = m.group(); x = w.lower()
        if "-" in w:
            j = x.replace("-", ""); return w.replace("-", "") if x.count("-") == 1 and (count[j] > 2 * hy[x] + 3 or not hy[x] and (W.known(j) or count[j]) and count[x.split("-")[0]] < 20) else w
        if c := re.fullmatch(rf"([{L}]{{2,}}?)({CLITIC})", x):
            for k in range(2, len(x) - 1):
                if re.fullmatch(CLITIC, x[k:]) and hy[x[:k] + "-" + x[k:]] > count[x]: return w[:k] + "-" + w[k:]
            if count[x] < 3 and x not in W.dict and (y := re.fullmatch(rf"(da|što|kako|neka|oni|onjih|on|ja|ti|mi|vi|ako|jere|zašto|koj[iaeu]|koim|ovo|ono|to|tko|kad|gdi|ali|molim|sada?)({CLITIC})", x)): return w[:len(y.group(1))] + "-" + w[len(y.group(1)):]
            if not count[x] and not W.known(x):
                for k in range(2, len(x) - 1):
                    if re.fullmatch(CLITIC, x[k:]) and count[x[:k]] > 5: return w[:k] + "-" + w[k:]
        if count[x] < 2 and len(x) > 4 and (y := max((x[:i] + v + x[i + 1:] for i, c in enumerate(x) for v in {"c": "čć", "s": "š", "z": "ž"}.get(c, "")), key=lambda z: count[z], default="")) and count[y] > 5: k = next(i for i, c in enumerate(x) if y[i] != c); return w[:k] + (y[k].upper() if w[k].isupper() else y[k]) + w[k + 1:]      # "cinjeni": a hook the reader passed over
        if re.search(r"[bdghjklmnprstvzžš]č$", x) and not count[x] and (count[x[:-1] + "e"] or W.known(x[:-1] + "e")): return w[:-1] + "e"
        return w
    def slips(m):                                                                                 # one part of a word: "dadč" is "dade", "sakdpi" is "sakupi"
        w = m.group(); x = w.lower()
        if re.search(r"[bdghjklmnprstvzžš]č$", x) and not count[x]: return w[:-1] + "e"
        if len(x) > 3 and not count[x] or len(x) > 5 and count[x] < 2:
            for a, b in (("d", "u"), ("ii", "u"), ("č", "e"), ("é", "e"), ("0", "o"), ("tj", "ti"), ("l", "i"), ("i", "l"), ("e", "c"), ("c", "e"), ("n", "u"), ("u", "n"), ("j", "i")):
                z = {x[:i] + b + x[i + len(a):] for i in range(1, len(x)) if x.startswith(a, i)}; z = [y for y in z if count[y] > 5 and (count[y] > 25 or a in ("d", "č", "0", "ii"))]
                if len(z) == 1 and not W.known(x): return z[0].capitalize() if w[0].isupper() else z[0]
        return w
    def tidy(t): t = re.sub(r" ?\b(?:[Il1]{1,3}\. )?(?:Knjiga|Poslanica|Evanjelje) [A-ZČĆŽŠĐ]\w+(?=[ .]|$)(?! \d)", "", t) if not t.startswith("Knjiga") else t; t = re.sub(r"^T (?=[a-zčćžšđ])", "I ", t); t = re.sub(r"(?<=[a-zčćžšđ])-[.,] (?=[a-zčćžšđ])", "", t); t = re.sub(r" (?=[?!:;](?: |$))", "", t); t = re.sub(r"\b(o|O)teu\b", r"\1tcu", t); t = re.sub(rf"[{L}é0]+", slips, t); t = re.sub(r" ?Poglavje [IVXLC1l]+\.(?: ?\d{1,3}(?!\d))?", "", t); t = re.sub(r",(?=[a-zčćžšđ])", ", ", t); return re.sub(rf"[{L}]+(?:-[{L}]+)*", print_, t).strip()
    for rd in reads:
        B = numbered(open(f"{root}/hr/txt/{rd}.txt", encoding="utf8", errors="replace").read()); U = []; lb = []
        for m in re.finditer(r"¶ @(\d+) ([^¶]*)", B):                                                    # every numbered paragraph
            x = tidy(m.group(2).split("%")[0].strip()); w = [y.lower() for y, _, _ in tokens(x)]; U.append((int(m.group(1)), x, len(lb), len(w), "%" in m.group(2) and not re.search(r"[.!?:;]$", x))); lb += w
        P = align(T, lb); owner = {}
        for u, (_, _, a, k, _) in enumerate(U): owner.update((j, u) for j in range(a, a + k))
        both = {w for w in count if len(w) > 3} & set(lb); known = lambda w: W.known(w) or count[w.lower()] > 1 or w.lower() in both
        bad = lambda s: [w for w in WORD.findall(s) if len(w) > 1 and not known(w)]
        def odd(s): return re.search(r"\b[A-ZČĆŽŠĐ]{2,}\b|[\d|_~*^°§<>=\\/+&£®©%$#@{}\[\]•■€«»„“”\"]|\?[a-zčćžšđ]|[.,;:]{2}|[a-zčćžšđ][A-ZČĆŽŠĐ]|[a-zčćžšđ]- | -|\. [a-zčćžšđ]| [.,;:]|(?<![\w'’-])[b-hj-np-rtvxyzčćžšđ](?![\w'’-])|(?:Knjiga|Poglavje)|\w[ ,;]+(?:[A-ZŠŽČ]\w+ )?Proroka(?= [a-zčćžšđ]|[.,;:]?$)", s) or not re.match(r"[A-ZČĆŽŠĐ(]", s) or not re.search(r"[.!?:;,)]$", s)
        both2 = collections.Counter(lb) + count
        def lost(old, x):                                                                             # words that only one of the two has: a running head, a phrase gone
            a, b = [w for w in re.split(r"[\W_]+", old.lower()) if w], [w for w in re.split(r"[\W_]+", x.lower()) if w]
            for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
                u, v = "".join(a[i1:i2]), "".join(b[j1:j2])
                if op != "equal" and max(len(u), len(v)) > 3 and difflib.SequenceMatcher(None, u, v, autojunk=False).ratio() < .5: return True
            return False
        def merge(old, x):                                                                            # the new reading, but the old word where this print has that one far more often
            a, b = tokens(old), tokens(x); out = x
            for op, i1, i2, j1, j2 in reversed(difflib.SequenceMatcher(None, [w.lower() for w, _, _ in a], [w.lower() for w, _, _ in b], autojunk=False).get_opcodes()):
                if op == "replace" and i2 - i1 == j2 - j1:
                    for q in reversed(range(j2 - j1)):
                        u, v = a[i1 + q][0], b[j1 + q][0]
                        if both2[u.lower()] > 3 * both2[v.lower()] + 2 and abs(len(u) - len(v)) < 2: out = out[:b[j1 + q][1]] + u + out[b[j1 + q][2]:]
            return out
        def stands(x, v):                                                                             # the same words are already in the text, as this verse of another chapter
            w = {y.lower() for y, _, _ in tokens(x) if len(y) > 3}
            return any(len(w & s) > .6 * max(len(w), len(s)) for s in same.get(v, [])) if len(w) > 3 else False
        same = {}
        for ln, bk, c, v, a, k in V: same.setdefault(v, []).append({y for y in T[a:a + k] if len(y) > 3})
        place = {}                                                                                    # verse of the text → its paragraph
        for n, (ln, bk, c, v, a, k) in enumerate(V):
            o = collections.Counter(owner.get(P[i][0]) for i in range(a, a + k) if isinstance(P.get(i), tuple))
            if o and (u := o.most_common(1)[0])[0] is not None and u[1] > max(k, U[u[0]][3]) * .5: place[n] = u[0]
        for n, (ln, bk, c, v, a, k) in enumerate(V):
            u = place.get(n)
            if u is not None:
                num, x, _, _, cut = U[u]; old = lines[ln].split("] ", 1)[1]
                if num == v and not cut and not odd(x) and not [w for w in WORD.findall(x) if len(w) > 1 and not known(w)] and [w for w in WORD.findall(old) if len(w) > 1 and not (W.known(w) or count[w.lower()] > 2)] and .85 < len(x) / len(old) < 1.2: 
                    y = merge(old, x)
                    if odd(y) or lost(old, y): why["other words"] += 1
                    else: swap[ln] = y; why["cleaner"] += 1
            p = n - 1 if n and V[n - 1][1:3] == (bk, c) else None; before = V[p][3] if p is not None else 0
            if v - before < 2: continue
            hi = u; lo = place.get(p) if p is not None else None
            for miss in range(before + 1, v):
                z = [q for q in range((lo + 1) if lo is not None else (hi - v if hi is not None else 0), hi if hi is not None else (lo + v - before if lo is not None else 0)) if 0 <= q < len(U) and U[q][0] == miss] if hi is not None or lo is not None else []
                if hi is None and lo is None: continue
                if len(z) != 1 or abs((hi - z[0]) - (v - miss) if hi is not None else (z[0] - lo) - (miss - before)) > 1: why["not found"] += 1; continue
                _, x, _, _, cut = U[z[0]]; ll = LONG.get((bk, c, miss)); x = tidy(mend(x, W)) if odd(x) else x
                y = "cut" if cut else "sign" if odd(x) else "word " + " ".join(bad(x)) if bad(x) else "length" if ll and not .5 < (len(x) + 15) / (ll + 15) / .95 < 1.8 else "elsewhere" if stands(x, miss) else None
                shown.append((bk, c, miss, y, x)); why["taken" if not y else y.split(" ")[0]] += 1
                if not y: new.setdefault(ln, {})[miss] = x
    print(slug, dict(why)); return new, swap, shown
if __name__ == "__main__":
    root, slug, rd = [a for a in sys.argv[1:] if not a.startswith("--")][:3]; W = Words(root); o = settings()[slug] if slug in settings() else __import__("json").load(open(f"{hr_bible.HERE}/hr/{slug}.json", encoding="utf8")); W.extra = {n.lower() for n in o.get("names", [])}; W.memo.clear()
    hr_bible.douay(); LONG = hr_bible.LONG; f = f"{TEXTS}/{slug}.txt"; lines = open(f, encoding="utf8").read().split("\n"); back = {v: k for k, v in o["books"].items()}
    if o.get("layout") == "skaric":
        import json, random; new, swap, shown = skaric(root, slug, rd.split(","), lines, back, W, LONG, False); random.seed(int(os.environ.get("SEED", 1))); z = int(os.environ.get("SHOW", 12))
        for t in random.sample(shown, min(len(shown), z)): print(*t)
        for n in random.sample(sorted(swap), min(len(swap), z // 2)): print("  -", lines[n], "\n  +", swap[n])
        if "--write" in sys.argv:
            out = []
            for n, l in enumerate(lines): out += [f"[{v}] {x}" for v, x in sorted(new.get(n, {}).items())] + ([l.split("] ")[0] + "] " + swap[n]] if n in swap else [l])
            open(f, "w", encoding="utf8").write("\n".join(out))
        sys.exit()
    B = stream(open(f"{root}/hr/txt/{rd}.txt", encoding="utf8", errors="replace").read()); b = tokens(B); lb = [w.lower() for w, _, _ in b]
    V = []; T = []; key = None                                                                      # every verse: [line, book, chapter, number, first word, last word]
    for n, l in enumerate(lines):
        if l.startswith("# "): k, c = l[2:].rsplit(" > ", 1); key = (back.get(k), int(re.search(r"\d+", c).group())); continue
        if m := re.match(r"\[(\d+)\] ", l): w = [x.lower() for x, _, _ in tokens(l[m.end():])]; V.append([n, *key, int(m.group(1)), len(T), len(T) + len(w) - 1]); T += w
    P = align(T, lb); seen = {w for w, k in collections.Counter(T).items() if k > 2}; raw = f"{root}/hr/txt/{o['ia']}.txt"
    if os.path.exists(raw): seen |= {w for w in {x.lower() for x in WORD.findall(open(raw, encoding="utf8", errors="replace").read())} & set(lb) if len(w) > 4 and not accent(w, W) and not slip(w, W)}      # both readings have it
    def at(i, step):                                                                                # where word i stands in the second reading; a neighbour if that very word was misread
        for d in range(4):
            j = i - step * d
            if isinstance(P.get(j), tuple): return P[j][0] + step * d
    new = {}; why = collections.Counter(); shown = []; first = {}; caps = {}
    for x, y in zip([None] + V, V):
        n, bk, c, v, i, _ = y; j = at(i, -1); p = x[3] if x and x[1:3] == [bk, c] else 0
        if j is not None and lines[n].split("] ", 1)[1][:1].islower() and lb[j] == T[i] and b[j - 1][0] == "I" and re.search(r"[—¶.!?:;,] $", B[:b[j - 1][1]][-3:]) and B[b[j - 1][2]:b[j][1]] == " ": caps[n] = 1
        k = v - p - 1
        if k <= 0: continue
        if j is None: why["place not found"] += k; continue
        if p: s = at(x[5], 1); s = s and b[s][2] if s is not None else None
        else: g = [m.end() for m in re.finditer(r"GLAVA ?[\dIVXlS]+\W{1,4}(?:— ?)?", B[max(0, b[j][1] - 1500):b[j][1]])]; s = max(0, b[j][1] - 1500) + g[-1] if g else None
        if s is None or not 0 < b[j][1] - s < 420 * k + 60: why["place not found"] += k; continue
        mid = B[s:b[j][1]]; mid = re.sub(r"^[^\w„»(—¶]+", "", mid) if p else mid; tail = re.search(r"[—¶ ]*(I )?$", mid); mid = mid[:tail.start()]
        parts = [re.sub(r"\s+([,;:!?.])", r"\1", q.strip()) for q in re.split(r"—|¶", mid) if len(re.sub(r"\W", "", q)) > 1]
        if k == 1 and len(parts) > 1: parts = [" ".join(parts)] if not re.search(r"¶", mid) else parts
        if len(parts) > k: parts = group(parts, k, [LONG.get((bk, c, p + 1 + q)) for q in range(k)]) or parts
        if len(parts) != k: why["number of parts"] += k; continue
        parts = [re.sub(r"(?: \S{0,2}\d\S{0,2}| [^\w\s—])+$", "", re.sub(r"^\d{1,2}(?=[A-ZČĆŽŠĐ])", "", re.sub(r"\bIon\b", "I on", q))) for q in parts]; parts = [mend(q, W) for q in parts]
        for q, s in enumerate(parts):
            after = parts[q + 1] if q + 1 < k else lines[n].split("] ", 1)[1]
            r = good(s, W, LONG.get((bk, c, p + 1 + q)), seen, after[:1].islower()); shown.append((bk, c, p + 1 + q, r, s))
            if r: why[r.split(" ")[0]] += 1
            else: new.setdefault(n, []).append(f"[{p + 1 + q}] {s}"); why["taken"] += 1
    print(slug, dict(why), "I at the beginning:", len(caps))
    if "--write" in sys.argv:
        out = []
        for n, l in enumerate(lines): out += new.get(n, []) + [re.sub(r"^(\[\d+\]) ", r"\1 I ", l) if n in caps else l]
        open(f, "w", encoding="utf8").write("\n".join(out))
    import random; random.seed(int(os.environ.get("SEED", 1))); z = int(os.environ.get("SHOW", 12))
    for t in random.sample(shown, min(len(shown), z)): print(*t)
    for n in random.sample(sorted(caps), min(len(caps), z // 2)): print("  I +", lines[n][:90])
