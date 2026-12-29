#!/usr/bin/env python3
"""Write library/catalog.json from sources.py, keeping only books whose text has been imported."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from sources import BOOKS
from authors import AUTHORS
R = os.path.join(os.path.dirname(__file__), "..")
out = []
for slug, (title, author, tr, year, written, shelf, src, o) in BOOKS.items():
    f = os.path.join(R, "library/texts", slug + ".txt")
    if not os.path.exists(f) or os.path.getsize(f) < 500: print("no text:", slug); continue
    t = open(f, encoding="utf8").read()
    if author not in AUTHORS: print("author not described:", author)
    k, i = src[0], src[1]
    s = o.get("source") or ({"name": f"Project Gutenberg, eBook {i}", "url": f"https://www.gutenberg.org/ebooks/{i}"} if k == "pg" else
        {"name": o.get("ed", "Public-domain translation") + ", via the Historical Christian Faith writings database", "url": "https://github.com/HistoricalChristianFaith/Writings-Database"} if k == "hcf" else
        {"name": "Internet Archive, scan of the printed book", "url": f"https://archive.org/details/{i}", "scan": True} if k == "ia" else {"name": "Christian Classics Ethereal Library", "url": f"https://www.ccel.org/ccel/{i}.html"})
    out.append({"slug": slug, "title": title, "author": author, "dates": AUTHORS.get(author, ("", ""))[0], "about": AUTHORS.get(author, ("", ""))[1], "translator": tr, "edition": year, "written": written, "shelf": shelf, **({"short": o["short"]} if "short" in o else {}),
                "series": o.get("ed", ""), "source": s, "words": len([w for l in t.split("\n") if not l.startswith("#") for w in l.split()])})
json.dump(out, open(os.path.join(R, "library/catalog.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
print(len(out), "books", sum(b["words"] for b in out), "words")
