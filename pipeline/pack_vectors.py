#!/usr/bin/env python3
"""python3 pipeline/pack_vectors.py VECTORS.npy passages.jsonl [bits] [dim]   →  data/vectors.bin, data/prior.bin, data/search.json

vectors.bin  every passage vector, a few bits per number (the question keeps full precision in the browser)
prior.bin    one byte per passage: how much it reads like counsel (high) rather than chronicle, polemic or lists (low).
             0 means never shown as a result: misread words in a scanned book, or an objection St. Thomas goes on to answer.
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

# Passages that could wound someone who asks in trouble (blame for the bereaved, "leave off remedies", harsh words on wives or children)
# stay readable in their books but are not given as answers. Known by book and by words that occur in them.
NOT_AN_ANSWER = {"jerome-letters": ["as often as I render her due to my wife"], "baker-sermons": ["(Peroration"], "augustine-tractates-john": ["Moses ate manna, Aaron ate manna"],
"kinkead-baltimore-catechism": ["in case the person should die without the Sacraments", "It would be terrible to let such persons die"],
"julian-revelations": ["But in God there may be no wrath", "our Lord was never wroth", "suffereth Him not to be wroth", "God rejoiceth that He is our Mother", "which is our Mother as anent the Substance"],
"hermas-shepherd": ["there is but one repentance to the servants of God", "he has opportunity to repent but once"], "damascene-orthodox-faith": ["we do not speak of the Spirit as from the Son"], "brother-lawrence": ["leave off human remedies"], "chrysostom-ephesians": ["be she drunkard, or railer", "so advantageous for moulding a wife"], "stapleton-catholic-morals": ["the evil of its birth"],
"gibbons-faith-of-our-fathers": ["frightful death of Maria Monk"], "five-minute-sermons-1": ["eternal woe to you guilty", "revolting spectacles to men and angels"], "desales-devout-life": ["I would sooner see you die than"],
"ambrose-repentance-virgins": ["God is not offended by a remedy against evil"], "albert-union-with-god": ["mere nothing"], "desales-letters-world": ["the shortest is the best"]}

# Kept out of the answers by their headings: what the Church did not receive, or what misleads when read alone. The books keep them.
NOT_IN_ANSWERS = {"cyprian-letters": r"^Epistle (69|7[0-5]),",                        # against Pope St. Stephen, on the baptism of heretics
 "cassian-conferences": r"^Conference 13\.",                                           # grace and free will: answered by St. Prosper
 "irenaeus-against-heresies": r"^Book 5, Chapter XXX(II|III|IV|V|VI)\.",               # an earthly kingdom of a thousand years
 "gregory-nyssa-works": r"^On the Soul and the Resurrection",                          # leans to the restoration of all
 "gibbons-faith-of-our-fathers": r"^Chapter XVII\."}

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
    hide = np.array([x["b"] in known and doubtful(x["t"], words) or bool(re.match(r"(Objection 1|Obj\. \d|On the contrary, It (seems|would seem))", x["t"]))
                     or x["b"].startswith("aquinas") and x["t"].startswith("On the contrary") and "I answer that" not in x["t"]      # one side of the question; his own answer comes after it
                     or "[...]" in x["t"]                                             # a line lost in the scan
                     or x["b"] == "aquinas-prayer" and bool(re.match(r"\d\. |But some |Some, however", x["t"]))      # objections, set out with their answers
                     or bool(re.search(NOT_IN_ANSWERS.get(x["b"], r"(?!)"), x["h"]))
                     or any(w in x["t"] for w in NOT_AN_ANSWER.get(x["b"], [])) for x in rows])
    for k, v in NOT_AN_ANSWER.items():
        for w in v: assert any(x["b"] == k and w in x["t"] for x in rows), (k, w)
    for k, v in NOT_IN_ANSWERS.items(): assert any(x["b"] == k and re.search(v, x["h"]) for x in rows), k
    print(int(hide.sum()), "passages kept out of the results")
    np.where(hide, 0, np.clip(p * 255, 1, 255)).astype(np.uint8).tofile(os.path.join(out, "prior.bin"))
    json.dump({"total": len(V), **info}, open(os.path.join(out, "search.json"), "w"))
    print(len(V), "passages", os.path.getsize(os.path.join(out, "vectors.bin")) / 1e6, "MB; counsel mean", p[pos].mean().round(2), "other mean", p[neg].mean().round(2))
