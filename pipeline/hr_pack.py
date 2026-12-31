#!/usr/bin/env python3
"""python3 pipeline/hr_pack.py RAW VECTORS.npy passages.jsonl   →  data/hr/vectors.bin, prior.bin, search.json   (see pack_vectors.py)

Every passage of every book can be a result. Nothing is kept out: neither for what it says nor for a misread word (the owner's order, December 2026)."""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hr_words import Words, WORD
from hr_import import settings
from pack_vectors import learn, pack
COUNSEL = "nasljeduj-hrista duhovni-boj filotea ljubav-isusova duhovni-dnevnik lijek-dusevnim-bolima covjecje-duznosti pomoc-u-bolesti nasi-svakdasnji-griesi".split()
OTHER = "isus-krist zivot-katolicke-crkve sveti-dominik sveti-ignacije-lojolski gospa-sinjska".split()

def doubtful(t, W, names):
    if re.search(r"[^\W\d_][0-9]|(?<![\d:])[0-9][^\W\d_]{2}|[|{}<>=^~\\_■•¢§£€©®™$+*]|\b[b-hjl-np-rt-tv-zč-žB-HJL-NP-RT-TV-ZČ-Ž]\b(?![.'’)])|[a-zčćšžđ][A-ZČĆŠŽĐ]|\[…\]|[a-z]\.[a-z]{3}|[,;:]{2}|(?<!\.)\.\.(?!\.)|[.,][a-zčćšžđ]{3}|\s[;:!?]\s?[;:!?,.]", t): return True
    return any(len(x) > 2 and x[0].islower() and x.lower() not in names and not W.known(x) for x in WORD.findall(t))

def misread(rows, root):                               # passages with a word the scan may have misread: only counted, for the note on the page of a poor scan
    W = Words(root); S = settings(); seen = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "hr-seen.json"), encoding="utf8")); names = {k: {n.lower() for n in o.get("names", [])} | set(seen.get(k, "").split()) for k, o in S.items()}
    return np.array([doubtful(re.sub(r" (?:" + "|".join(S.get(x["b"], {}).get("words", ["(?!)"])) + r") (?=[^\W\d_])", " ", x["t"]), W, names[x["b"]]) for x in rows])

def garbled(rows, root):                               # the share of a passage's words that are no words: what cannot be read stands behind what can, but is never left out
    W = Words(root); out = []
    for x in rows:
        w = WORD.findall(x["t"]); out.append(sum(1 for y in w if (len(y) == 1 and y.lower() not in "aeiouksz") or (len(y) > 2 and y[0].islower() and not W.known(y))) / max(8, len(w)))
    return np.array(out)

if __name__ == "__main__":
    root, vec, rows = sys.argv[1:4]; V = np.load(vec).astype(np.float32); rows = [json.loads(l) for l in open(rows, encoding="utf8")]; assert len(V) == len(rows)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../data/hr"); bad = misread(rows, root); info = pack(V, out)
    book = np.array([x["b"] for x in rows]); pos, neg = np.isin(book, COUNSEL), np.isin(book, OTHER); m = pos | neg; y = pos[m].astype(np.float32)
    b, c = learn(V[m], y, np.where(y > 0, .5 / pos.sum(), .5 / neg.sum()).astype(np.float32)); p = 1 / (1 + np.exp(-(V @ b + c)))
    p = p * np.clip(np.array([len(x["t"].split()) for x in rows]) / 45, .3, 1)
    p = p * np.clip((.3 - garbled(rows, root)) * 8, 0, 1)
    np.clip(p * 255, 1, 255).astype(np.uint8).tofile(out + "/prior.bin")
    old = json.load(open(out + "/search.json")) if os.path.exists(out + "/search.json") else {}
    rough = [k for k in dict.fromkeys(book.tolist()) if bad[book == k].mean() > .45 and settings()[k].get("shelf") != "scripture"]      # poor scans, said on the page of the book
    json.dump({**old, "total": len(V), **info, "rough": rough}, open(out + "/search.json", "w"))
    for k in dict.fromkeys(book): print(f"{k}: {(book == k).sum()} passages, {100 * bad[book == k].mean():.0f}% with a doubtful word")
    print(len(V), "passages, none kept out; counsel mean", p[pos].mean().round(2), "other mean", p[neg].mean().round(2))
