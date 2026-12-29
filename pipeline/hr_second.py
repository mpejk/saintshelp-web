#!/usr/bin/env python3
"""A second reading of the same printed pages, held against the finished text of a book, word by word.

  python3 pipeline/hr_second.py RAW slug READING [--write]      READING: RAW/hr/txt/<READING>.txt, our own reading of the page scans (tesseract, hrv, 300 dpi)

- A word that is no word in the text, and a real one at the same place in the second reading, is taken from there (never invented).
- A word no list knows, but which both readings have (and not at the end of a line, where half a word could stand), was printed so: it goes into pipeline/hr-seen.json and is no longer held for doubtful (hr_pack.py).
- Signs a scan leaves behind (" . ", "»«") go when the second reading has none between the same two words.
Headings stay as they are. Without --write it only counts and shows samples. hr_import.py applies it at the end of a book when its settings have "second"."""
import bisect, collections, difflib, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hr_words import Words, WORD
HERE = os.path.dirname(os.path.abspath(__file__)); SEEN = HERE + "/hr-seen.json"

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
def near(x, y): return difflib.SequenceMatcher(None, x.lower(), y.lower(), autojunk=False).ratio() >= .67 and abs(len(x) - len(y)) <= 3

def accent(w, W):
    """a word that is known with another accent (cuvati, neznabožaćka): both readings may have missed the same small sign"""
    return any(x != w and W.known(x) for i, c in enumerate(w) for x in (w[:i] + y + w[i + 1:] for y in {"c": "čć", "č": "ć", "ć": "č", "s": "š", "z": "ž", "d": "đ"}.get(c, ""))) or any(W.known(x) for x in (w.replace("ć", "č"), w.replace("č", "ć")) if x != w)
LIKE = {"n": "uhrm", "u": "nao", "z": "gž", "g": "z", "i": "ltj", "l": "it", "t": "lir", "e": "cos", "c": "eo", "o": "ceag", "h": "bkn", "b": "h", "a": "uoes", "s": "ag", "r": "tng", "m": "n", "j": "i", "k": "h", "p": "v", "v": "py", "f": "t"}
def slip(w, W):
    """a word one worn letter away from a common one ("zospodar", "ngodio", "iizabran"): two readings of a broken letter may agree and still be wrong"""
    common = lambda x: x in W.dict or W.df.get(x, 0) >= 8
    return common(w[1:]) or common(w[:-1]) and w[-1] not in "aeiouhm" or any(common(w[:i] + y + w[i + 1:]) for i, c in enumerate(w) for y in LIKE.get(c, "")) or any(common(w[:i] + w[i + 1:]) for i in range(1, len(w)) if w[i] == w[i - 1])
def second(lines, other, W, names=()):
    names = {n.lower() for n in names}; ok = lambda w: len(w) < 3 and w.lower() not in "sc fn lu" or w.lower() in names or W.known(w)
    sure = lambda w: len(w) < 3 or w.lower() in names or W.df.get(w.lower(), 0) >= 5 or any(x in W.dict for x in W.modern(w.lower()))
    body = [n for n, l in enumerate(lines) if l and not l.startswith("#")]; T = "\n".join(lines[n] for n in body); a, b = tokens(T), tokens(other)
    low = lambda x: [w.lower().replace("’", "'") for w, _, _ in x]; la, lb = low(a), low(b); P = align(la, lb); edits, seen, log = [], set(), collections.Counter(); shown = []
    for k, (j1, j2) in P.items():
        if isinstance(k, int):
            w = a[k][0]
            if not ok(w) and w[0].islower() and len(w) > 4 and not accent(w.lower(), W) and not slip(w.lower(), W) and "\n" not in other[max(0, b[j1][1] - 1):b[j1][2] + 1]: seen.add(w.lower()); log["confirmed"] += 1
            continue
        i1, i2 = k; x, y = T[a[i1][1]:a[i2 - 1][2]], other[b[j1][1]:b[j2 - 1][2]]
        def take(p, q, s, t):                                                                    # a[p:q] := b[s:t]
            old, new = T[a[p][1]:a[q - 1][2]], " ".join(w for w, _, _ in b[s:t]); inner = other[b[s][1]:b[t - 1][2]]
            if re.search(r"[^\w\s'’-]", re.sub(r"\n", " ", inner)) and t - s > 1: return                 # punctuation between the words: leave it
            if "\n" in old: return
            if a[p][0][0].isupper() != b[s][0][0].isupper() or re.search(r"[a-zčćžšđ][A-ZČĆŽŠĐ]|[A-ZČĆŽŠĐ]{2}[a-zčćžšđ]|(?<!\w)[^\W\daiouksAIOUKS](?!\w)", new): return
            edits.append((a[p][1], a[q - 1][2], new)); log["taken"] += 1; shown.append((old, new))
        n, m = i2 - i1, j2 - j1
        if n == m and n <= 6:
            for q in range(n):
                u, v = a[i1 + q][0], b[j1 + q][0]
                if not ok(u) and ok(v) and sure(v) and min(len(u), len(v)) > 3 and near(u, v): take(i1 + q, i1 + q + 1, j1 + q, j1 + q + 1)
                elif not ok(u) and not ok(v): log["both unknown"] += 1
        elif n <= 4 and m <= 4:                                                                  # split or run-together words
            if any(not ok(w) for w, _, _ in a[i1:i2]) and all(ok(w) and sure(w) for w, _, _ in b[j1:j2]) and near("".join(la[i1:i2]), "".join(lb[j1:j2])): take(i1, i2, j1, j2)
    # stray signs between two words both readings have next to each other
    done = {e[0] for e in edits}
    for k, v in P.items():
        if isinstance(k, int) and isinstance(P.get(k + 1), tuple) and P[k + 1][0] == v[0] + 1:
            g = T[a[k][2]:a[k + 1][1]]
            if "\n" not in g and re.fullmatch(r"[\s.'`´‘’:;*•·°_|~\\^<>=\"“”«»,-]+", g) and g.strip() and re.fullmatch(r"\s+", other[b[v[0]][2]:b[v[0] + 1][1]]) and (len(g.strip()) > 1 or g.strip() not in ".,;:-"):
                if a[k + 1][1] not in done and re.search(r"[*•·°_|~\\^<>=]|\s[.,;:'`´‘’]+\s", g): edits.append((a[k][2], a[k + 1][1], " ")); log["signs"] += 1
    for s, e, new in sorted(edits, reverse=True): T = T[:s] + new + T[e:]
    out = list(lines)
    for n, l in zip(body, T.split("\n")): out[n] = l
    log["aligned %"] = 100 * sum(isinstance(k, int) for k in P) // max(1, len(a)); return out, seen, log, shown
def remember(slug, seen):
    d = json.load(open(SEEN, encoding="utf8")) if os.path.exists(SEEN) else {}; d[slug] = sorted(seen)
    with open(SEEN, "w", encoding="utf8") as f: f.write("{\n" + ",\n".join(json.dumps(k) + ": " + json.dumps(" ".join(d[k]), ensure_ascii=False) if not isinstance(d[k], str) else json.dumps(k) + ": " + json.dumps(d[k], ensure_ascii=False) for k in sorted(d)) + "\n}\n")

if __name__ == "__main__":
    from hr_import import settings, LIB
    root, slug, r = sys.argv[1:4]; f = f"{LIB}/texts/{slug}.txt"; L = open(f, encoding="utf8").read().split("\n")
    out, seen, log, shown = second(L, reading(f"{root}/hr/txt/{r}.txt"), Words(root), settings()[slug].get("names", [])); print(slug, dict(log))
    import random; random.seed(3); print("  taken:", "; ".join(f"{x} → {y}" for x, y in random.sample(shown, min(45, len(shown))))); print("  confirmed:", ", ".join(random.sample(sorted(seen), min(40, len(seen)))))
    if "--write" in sys.argv: open(f, "w", encoding="utf8").write("\n".join(out)); remember(slug, seen)
