"""Words no list knows that differ from a word the same book has often only by a hook the scan lost or added
(sto → što, cudo → čudo, ćine → čine). Proper names, foreign lines and verse in the ikavian speech keep what they have.
python3 pipeline/hr_hooks.py RAW [--write]"""
import collections, glob, random, re, sys
from hr_words import Words
W = Words(sys.argv[1]); T = {f: open(f, encoding="utf8").read() for f in sorted(glob.glob("library/hr/texts/*.txt"))}
word = re.compile(r"(?<!\\)[^\W\d_]+|(?<=\\n)[^\W\d_]+"); C = collections.Counter(w.lower() for t in T.values() for w in word.findall(t.replace("\\n", " ")))
H = {"s": "š", "š": "s", "z": "ž", "ž": "z", "c": "čć", "č": "cć", "ć": "cč", "d": "đ"}; n = collections.Counter(); kinds = collections.Counter()

def forms(x):
    r = {""}
    for ch in x: r = {a + b for a in r for b in ch + H.get(ch, "")} if len(r) < 200 else {a + ch for a in r}
    return r - {x}

for f, t in T.items():
    c = collections.Counter(w.lower() for w in word.findall(t.replace("\\n", " "))); memo = {}
    def one(m):
        w = m.group(); x = w.lower()
        if x not in memo:
            memo[x] = None
            if not re.match("griesn|o?[čć]ut|tic[eu]$|vi[šs]in|bli[žz]in|sèr|radec|šel[ae]$", x) and len(x) > 3 and c[x] < 4 and C[x] < 12 and not W.known(x) and (x == w or C[x]):
                z = sorted(((c[y], C[y], y) for y in forms(x) if (c[y] > 2 and C[y] > 9 or C[y] > 60) and C[y] > 15 * C[x] and W.known(y)), reverse=True)
                if z and (len(z) < 2 or z[0][1] > 12 * max(v[1] for v in z[1:])): memo[x] = z[0][2]
        y = memo[x]
        if not y or w[1:] != w[1:].lower() or w[0].isupper() and re.search(r"[^\s.!?:»„“«]\s+$", t[max(0, m.start() - 6):m.start()]): return w
        kinds[x + " → " + y] += 1; n[f.split("/")[-1][:-4]] += 1; return y[0].upper() + y[1:] if w[0].isupper() else y
    new = "\n".join(l if l.startswith("# ") else l for l in word.sub(one, t).split("\n"))
    if "--write" in sys.argv and new != t: open(f, "w", encoding="utf8").write(new)
random.seed(4); print(sum(n.values()), "words,", len(kinds), "kinds,", len(n), "books", n.most_common(8)); print(" | ".join(random.sample(sorted(kinds), min(260, len(kinds)))))
