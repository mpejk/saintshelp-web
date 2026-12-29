#!/usr/bin/env python3
"""Write library/hr/catalog.json from pipeline/hr/*.json, for the books whose text has been imported."""
import glob, json, os, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SHELVES = ["scripture", "saints", "fathers", "classics", "lives", "mary", "sermons"]
def books():
    out = {}
    for f in glob.glob(R + "/pipeline/hr/*.json"):
        s = os.path.basename(f)[:-5]
        if os.path.exists(f"{R}/library/hr/texts/{s}.txt"): out[s] = json.load(open(f, encoding="utf8"))
    return dict(sorted(out.items(), key=lambda x: (SHELVES.index(x[1]["shelf"]), x[1].get("order", 99), x[0])))
if __name__ == "__main__":
    out = []
    for slug, o in books().items():
        t = open(f"{R}/library/hr/texts/{slug}.txt", encoding="utf8").read(); miss = [k for k in ("title", "author", "about", "edition", "ia", "evidence", "rights") if not o.get(k)]
        if miss: print(slug, "lacks", miss)
        out.append({"slug": slug, **{k: o.get(k, "") for k in ("title", "author", "dates", "about", "translator", "edition", "written", "shelf")}, **{k: o[k] for k in ("short", "twin") if o.get(k)},
                    **({"books": {hr: en for en, hr in o["books"].items()}} if o["shelf"] == "scripture" and o.get("books") else {}),      # heading in the text → Douay name, so that “Iv 3,16” can be opened
                    "source": {"name": "Internet Archive, snimka tiskane knjige", "url": "https://archive.org/details/" + o["ia"], "scan": True},
                    "words": sum(len(l.split()) for l in t.split("\n") if not l.startswith("#"))})
    json.dump(out, open(R + "/library/hr/catalog.json", "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print(len(out), "books", sum(b["words"] for b in out), "words")
