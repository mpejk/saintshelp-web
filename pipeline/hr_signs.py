"""Signs that no old print has (^ _ | < > £ € { } ■ ♦ © ® ™ ► ~ $): a letter the scan could not read, or dirt on the page.
The sign goes if the word is whole without it; a letter takes its place if one word clearly fits; anything else stays.
python3 pipeline/hr_signs.py RAW [--write]"""
import collections, glob, random, re, sys
from hr_words import Words
S = r"[\^_|<>£€{}■♦©®™►~$]"
W = Words(sys.argv[1]); T = {f: open(f, encoding="utf8").read() for f in sorted(glob.glob("library/hr/texts/*.txt"))}
C = collections.Counter(w.lower() for t in T.values() for w in re.findall(r"[^\W\d_]+", t)); A = "abcčćdđefghijklmnoprsštuvzž"; memo = {}
usual = lambda w: C[w.lower()] > (300 if len(w) < 4 else 3) and (len(w) < 2 or W.known(w))

def word(m):
    w = m.group(); a, z = re.match(r"\W*", w.replace("_", "\0")).end(), len(w)
    if w in memo: return memo[w]
    memo[w] = w; core = re.sub(S + "+", "", w); L = re.findall(r"[^\W\d_]+", core)
    if not L: r = "" if re.fullmatch(S + "+", w) else core if re.fullmatch(rf"{S}*[.,;:!?»«“”„)(—-]+{S}*", w) else w
    elif re.search(r"\d", w) or len(re.findall(S + "+", w)) > 2: r = w
    else:
        r = w; inside = re.search(rf"[^\W\d_]{S}+[^\W\d_]", w); letter = re.search(r"[€£]", w); put = lambda l: re.sub(S + "+", l, w)
        fit = lambda v: [x for x in re.findall(r"[^\W\d_]+", v)]; whole = all(usual(x) for x in L)
        c = sorted({(min(C[x.lower()] for x in fit(put(l))), put(l)) for l in A if all(usual(x) for x in fit(put(l)))}, reverse=True) if len(re.findall(S + "+", w)) == 1 else []
        if len(core) < 4: c = []
        clear = c and (len(c) < 2 or c[0][0] > (8 if len(core) > 3 else 40) * c[1][0]) and c[0][0] > 4
        if set(re.findall(S, w)) == {"_"} and inside and len(L) == 2 and all(usual(x) and x != "s" for x in L): r = w.replace("_", " ")
        elif letter and c and all(usual(x) for x in fit(put("e"))) and 3 * min(C[x.lower()] for x in fit(put("e"))) >= c[0][0] and re.search(r"[^\W\d_][€£]", w): r = put("e")
        elif "|>" in w and all(usual(x) for x in fit(put("p"))) and not whole: r = put("p")
        elif inside: r = c[0][1] if clear and (not whole or c[0][0] > 8 * min(C[x.lower()] for x in L)) else core if whole and len(core) > 5 and "-" not in w else w
        elif whole and not letter: r = core
        elif clear: r = c[0][1]
    memo[w] = r; return r

n = collections.Counter(); ex = []
for f, t in T.items():
    out = []
    for l in t.split("\n"):
        w = [x for x in re.findall(r"[^\W\d_]+", l) if len(x) > 1]
        if l.startswith("# ") or not re.search(S, l) or sum(not W.known(x) for x in w) > .3 * len(w): out.append(l); continue
        k = re.sub(rf"(?:(?!\\n)\S)*{S}(?:(?!\\n)\S)*", word, l); k = re.sub(r"(?<=\S)  +(?=\S)", " ", k).rstrip() if k != l else k
        out.append(k)
    new = "\n".join(out)
    if new != t:
        n["books"] += 1
        if "--write" in sys.argv: open(f, "w", encoding="utf8").write(new)
ch = [(a, b) for a, b in memo.items() if a != b]; n["changed kinds"] = len(ch); n["left"] = len(memo) - len(ch); random.seed(5)
print(dict(n)); print(" | ".join(f"{a} → {b}" for a, b in random.sample(ch, min(110, len(ch))))); print("LEFT", " | ".join(random.sample([a for a, b in memo.items() if a == b], 40)))
