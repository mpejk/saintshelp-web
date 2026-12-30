#!/usr/bin/env python3
"""python3 pipeline/pack_vectors.py VECTORS.npy passages.jsonl [bits] [dim]   →  data/vectors.bin, data/prior.bin, data/search.json

vectors.bin  every passage vector, a few bits per number (the question keeps full precision in the browser)
prior.bin    one byte per passage: how much it reads like counsel (high) rather than chronicle, polemic or lists (low).
             Learned from whole books whose character is known; it only nudges the order of results."""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import scans
from sources import BOOKS
COUNSEL = """imitation-of-christ quadrupani-light-and-peace caussade-abandonment brother-lawrence camus-spirit-de-sales chantal-letters catherine-letters rolle-perfect-living
cassian-conferences five-minute-sermons-1 five-minute-sermons-2 baker-sermons hammer-thoughts-saints desales-devout-life scupoli-spiritual-combat
desales-love-of-god teresa-way-of-perfection vianney-spirit grou-manual-interior-souls valuy-fraternal-charity loyola-before-most-holy""".split()
OTHER = """butler-lives-1 butler-lives-7 bede-history irenaeus-against-heresies augustine-city-of-god damascene-orthodox-faith damascene-holy-images basil-hexaemeron cyprian-letters
life-of-campion life-of-francis life-of-ignatius-spencer life-of-frances-of-rome sulpicius-martin gibbons-faith-of-our-fathers justin-apology vincent-commonitory gregory-dialogues athanasius-incarnation""".split()

def learn(X, y, w, steps=400, lr=4.0, reg=2e-4):
    b = np.zeros(X.shape[1], np.float32); c = 0.0
    for _ in range(steps):
        p = 1 / (1 + np.exp(-(X @ b + c))); g = (p - y) * w
        b -= lr * (X.T @ g + reg * b); c -= lr * g.sum()
    return b, c

def doubtful(t, words):
    bad, n = scans.unknown(t, words)
    return bool(bad) or bool(re.search(r"[A-Za-z][0-9<>|{}_=*^~\\]|[|{}<>=^~\\_■•¢§£]|\b[b-hj-np-zB-HJ-NP-Z]\b(?![.'’])|[a-z][A-Z]|€|['\"] ['\"]|\b(99|66)\b|\[[A-Z]{3}|\b(?!st\b|mr\b|dr\b|ss\b|th\b|nd\b|rd\b|v?i+\b|xv?i*\b|vv\b|pp?\b|ff\b|lxx|cxx?)[b-df-hj-np-tv-xz]{2,3}\b", t))

def pack(V, out, bits=2):                               # normalised vectors → vectors.bin, and what the browser must know to read it
    dim = V.shape[1]; os.makedirs(out, exist_ok=True)
    lv = 1 << bits; step = {1: 0, 2: 0.98, 4: 0.335, 8: 0.03}[bits] / np.sqrt(dim)          # step for a roughly normal spread
    q = (V > 0).astype(np.uint8) if bits == 1 else np.clip(np.floor(V / step + lv / 2), 0, lv - 1).astype(np.uint8)
    r = (q - (lv - 1) / 2).astype(np.float32); scale = float(((r * V).sum(1) / (r * r).sum(1))[(V != 0).any(1)].mean())      # rows of zeros are passages that are never shown
    per = 8 // bits; packed = np.zeros((len(V), dim // per), np.uint8)
    for k in range(per): packed |= q[:, k::per] << (k * bits)
    packed.tofile(os.path.join(out, "vectors.bin"))
    return {"dim": dim, "bits": bits, "scale": scale}

if __name__ == "__main__":
    V = np.load(sys.argv[1]).astype(np.float32); rows = [json.loads(l) for l in open(sys.argv[2], encoding="utf8")]
    bits = int(sys.argv[3]) if len(sys.argv) > 3 else 2; dim = int(sys.argv[4]) if len(sys.argv) > 4 else V.shape[1]
    V = V[:, :dim]; V /= np.linalg.norm(V, axis=1, keepdims=True)
    out = os.path.join(os.path.dirname(__file__), "../data"); os.makedirs(out, exist_ok=True)
    info = pack(V, out, bits)
    book = np.array([x["b"] for x in rows]); pos, neg = np.isin(book, COUNSEL), np.isin(book, OTHER); m = pos | neg
    y = pos[m].astype(np.float32); w = np.where(y > 0, .5 / pos.sum(), .5 / neg.sum()).astype(np.float32)
    b, c = learn(V[m], y, w); p = 1 / (1 + np.exp(-(V @ b + c)))
    n = np.array([len(x["t"].split()) for x in rows]); p = p * np.clip(n / 45, .3, 1)          # very short scraps rarely stand alone
    known = {k for k, v in BOOKS.items() if v[6][0] == "ia"}; words = scans.vocab(known)
    bad = np.array([x["b"] in known and doubtful(x["t"], words) for x in rows]); rough = [k for k in dict.fromkeys(book.tolist()) if k in known and bad[book == k].mean() > .45]      # poor scans, said on the page of the book
    np.clip(p * 255, 1, 255).astype(np.uint8).tofile(os.path.join(out, "prior.bin"))      # no passage is kept out of the results
    json.dump({"total": len(V), **info, "rough": rough}, open(os.path.join(out, "search.json"), "w"))
    print(len(V), "passages", os.path.getsize(os.path.join(out, "vectors.bin")) / 1e6, "MB; counsel mean", p[pos].mean().round(2), "other mean", p[neg].mean().round(2))
