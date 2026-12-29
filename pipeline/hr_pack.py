#!/usr/bin/env python3
"""python3 pipeline/hr_pack.py RAW VECTORS.npy passages.jsonl   →  data/hr/vectors.bin, prior.bin, search.json   (see pack_vectors.py)

prior 0, never shown as an answer (the passage stays in its book): a word the scan may have misread, a foreign quotation,
politics and polemics, or words that could wound someone in trouble."""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hr_words import Words, WORD
from hr_import import settings
from pack_vectors import learn, pack
COUNSEL = "nasljeduj-hrista duhovni-boj filotea kako-da-uzljubimo-isusa-krista duhovni-dnevnik lijek-dusevnim-bolima".split()
OTHER = "isus-krist povijest-sv-franje-1 povijest-sv-franje-2 krscanska-apologetika".split()
# In any book but the Scriptures: suicide, beatings, other faiths and peoples, politics, cures by relics told as if they were promised, cremation.
NEVER = re.compile(r"samoub[oi]|samoumor|ubi(o|la|ti|je) (se|sam[aeu]? sebe)|\b(i[sz]?)?[šs]ib(a|u|e|om|ama|aj|ati|anje|an|ali?)\b|batin(a|e|u|om|ama|ati)|bičeva(ti|o) (djec|žen)|[žŽ]idov|[čČ]ifut|\bTur(ci|ak|čin|aka|ke|cima)\b|[mM]uslim|[mM]uhamed|krivovjer|protestan|[lL]uter|[kK]alvin|raskolni|šizmati|framazu|slobodn\w* zida|[mM]asoni|socijali|komunis|liberal|[cC]rnac|[cC]rnci|divljac|[cC]igan|spaljiva\w+ (mrtv|leš)|\brat(a|u|ni\w*)?\b.{0,60}\b(kazn|pravedn)")
# Known by book and by words that occur in the passage.
NOT_AN_ANSWER = {
    "duhovna-razmatranja": ["a ja snimati"],                                          # John 3:30, misread
}
# Known by the heading.
NOT_IN_ANSWERS = {
    "pucki-katekizam-3": r"Dužnosti ženidbenih drugova|Ponovni pad u grijeh",
    "kateheticke-propovijedi-8": r"^(XLIII|XLIV|XLVI)\. ",                    # a wife must bear everything: not for someone who is mistreated
}

def doubtful(t, W, names):
    if re.search(r"[^\W\d_][0-9]|(?<![\d:])[0-9][^\W\d_]{2}|[|{}<>=^~\\_■•¢§£€©®™$+*]|\b[b-hjl-np-rt-tv-zč-žB-HJ-NP-RT-TV-ZČ-Ž]\b(?![.'’)])|[a-zčćšžđ][A-ZČĆŠŽĐ]|\[…\]|[a-z]\.[a-z]{3}|[,;:]{2}|(?<!\.)\.\.(?!\.)|[.,][a-zčćšžđ]{3}|\s[;:!?]\s?[;:!?,.]", t): return True
    return any(len(x) > 2 and x[0].islower() and x.lower() not in names and not W.known(x) for x in WORD.findall(t))

def hidden(rows, root):                                # which passages are never shown; they need no vector either (hr_embed.py)
    W = Words(root); S = settings(); names = {k: {n.lower() for n in o.get("names", [])} for k, o in S.items()}; holy = {k for k, o in S.items() if o.get("shelf") == "scripture"}
    never = np.array([x["b"] not in holy and bool(NEVER.search(x["t"])) for x in rows])
    for k, v in NOT_AN_ANSWER.items():
        for w in v:
            if not any(x["b"] == k and w in x["t"] for x in rows): print("NOT FOUND, the text has changed:", k, w)
    for k, v in NOT_IN_ANSWERS.items():
        if not any(x["b"] == k and re.search(v, x["h"]) for x in rows): print("NOT FOUND, the text has changed:", k, v)
    return never | np.array([doubtful(x["t"], W, names[x["b"]]) or bool(re.search(NOT_IN_ANSWERS.get(x["b"], r"(?!)"), x["h"])) or any(w in x["t"] for w in NOT_AN_ANSWER.get(x["b"], [])) for x in rows]), never

if __name__ == "__main__":
    root, vec, rows = sys.argv[1:4]; V = np.load(vec).astype(np.float32); rows = [json.loads(l) for l in open(rows, encoding="utf8")]; assert len(V) == len(rows)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../data/hr"); hide, never = hidden(rows, root); info = pack(V, out)
    book = np.array([x["b"] for x in rows]); pos, neg = np.isin(book, COUNSEL) & ~hide, np.isin(book, OTHER) & ~hide; m = pos | neg; y = pos[m].astype(np.float32)
    b, c = learn(V[m], y, np.where(y > 0, .5 / pos.sum(), .5 / neg.sum()).astype(np.float32)); p = 1 / (1 + np.exp(-(V @ b + c)))
    p = p * np.clip(np.array([len(x["t"].split()) for x in rows]) / 45, .3, 1)
    np.where(hide, 0, np.clip(p * 255, 1, 255)).astype(np.uint8).tofile(out + "/prior.bin")
    old = json.load(open(out + "/search.json")) if os.path.exists(out + "/search.json") else {}
    json.dump({**old, "total": len(V), **info}, open(out + "/search.json", "w"))
    for k in dict.fromkeys(book): print(f"{k}: {(book == k).sum()} passages, {100 * hide[book == k].mean():.0f}% kept out of the results")
    print(int(never.sum()), "by a word in NEVER"); print(len(V), "passages,", int(hide.sum()), "kept out; counsel mean", p[pos].mean().round(2), "other mean", p[neg].mean().round(2))
