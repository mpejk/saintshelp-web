#!/usr/bin/env python3
"""After corrections in the texts: everything that points at a passage by its opening words gets the corrected words.

  python3 pipeline/hr_follow.py OLD_TEXTS          OLD_TEXTS: a copy of library/hr/texts/ from before (the same paragraphs, line by line)

Follows pipeline/hr-out.json, site/answers.hr.json, site/themes.hr.json and the sayings of library/hr/days.txt."""
import difflib, json, os, re, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); OLD = sys.argv[1] if len(sys.argv) > 1 else ""; NEW = R + "/library/hr/texts"
flat = lambda l: re.sub(r"\s+", " ", l.replace("\\n", " ")).strip()
def keys(lines):
    """[(chapter, verse) or None, line]"""
    c = None
    for l in lines:
        if l.startswith("# "): c = l
        m = re.match(r"\[(\d+)\] ", l); yield (c, m[1]) if m else None, l
class Book:
    def __init__(self, slug):
        r = lambda d: [flat(l) for l in open(f"{d}/{slug}.txt", encoding="utf8").read().split("\n")]
        self.a, self.b = r(OLD), r(NEW)
        if len(self.a) != len(self.b):                                                                # Scripture with verses put back: the same verse of the same chapter
            b = {k: l for k, l in keys(self.b) if k}; self.b = [b.get(k, l) for k, l in keys(self.a)]
        assert len(self.a) == len(self.b), slug + ": not the same paragraphs"; self.changed = [i for i, (x, y) in enumerate(zip(self.a, self.b)) if x != y]
    def follow(self, w, whole=False):
        w = flat(w)
        for i in self.changed:
            at = self.a[i].find(w)
            if at < 0 or at and self.a[i][at - 1] != " ": continue
            x, y = self.a[i].split(" "), self.b[i].split(" "); k = self.a[i][:at].count(" "); n = w.count(" ") + 1; place = {}
            for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, x, y, autojunk=False).get_opcodes():
                for q in range(i1, i2 + 1): place.setdefault(q, min(j2, j1 + q - i1) if op != "equal" else j1 + q - i1)
                if op == "equal":
                    for q in range(i1, i2): place[q] = j1 + q - i1
            s, e = place.get(k, k), place.get(k + n, len(y)) if k + n < len(x) else len(y); new = " ".join(y[s:e]); cut = len(x[k + n - 1]) - len(w.split(" ")[-1]) if k + n <= len(x) else 0
            return (new if whole or not cut else new[:-cut]) or None
if __name__ == "__main__":
    books = {}; count = {}
    def go(slug, w, whole=False):
        if slug not in books: books[slug] = Book(slug) if os.path.exists(f"{OLD}/{slug}.txt") and os.path.exists(f"{NEW}/{slug}.txt") else None
        return books[slug].follow(w, whole) if books[slug] else None
    def points(o, f):                                                                             # [slug, number, "opening words"] anywhere inside
        if isinstance(o, list) and len(o) == 3 and isinstance(o[1], int) and isinstance(o[2], str):
            n = go(o[0], o[2])
            if n and n != o[2]: count[f] = count.get(f, 0) + 1; return [o[0], o[1], n]
            return o
        return [points(x, f) for x in o] if isinstance(o, list) else {k: points(v, f) for k, v in o.items()} if isinstance(o, dict) else o
    for f in ("site/answers.hr.json", "site/themes.hr.json"):
        p = f"{R}/{f}"; o = json.load(open(p, encoding="utf8")); json.dump(points(o, f), open(p, "w", encoding="utf8"), ensure_ascii=False, indent=1)      # site/rethread.mjs writes them in their own form
    p = R + "/pipeline/hr-out.json"; o = json.load(open(p, encoding="utf8"))
    for k, l in o.items():
        for i, w in enumerate(l):
            n = go(k, w)
            if n and n != w: l[i] = n; count["hr-out"] = count.get("hr-out", 0) + 1
    json.dump(o, open(p, "w", encoding="utf8"), ensure_ascii=False, indent=1); open(p, "a").write("\n")
    p = R + "/library/hr/days.txt"; L = open(p, encoding="utf8").read().split("\n"); slug = L[0].strip()
    for i, l in enumerate(L):
        if l.count("|") == 2:
            d, w, a = l.split("|"); n = go(slug, w)
            if n and n != w: L[i] = f"{d}|{n}|{a}"; count["days"] = count.get("days", 0) + 1
    open(p, "w", encoding="utf8").write("\n".join(L)); print("followed:", count)
