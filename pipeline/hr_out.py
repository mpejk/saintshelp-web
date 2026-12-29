#!/usr/bin/env python3
"""python3 pipeline/hr_out.py LIST.out.jsonl …   →  pipeline/hr-out.json: {book: [opening words]}, passages never shown as an answer (hr_pack.py)

A list holds one paragraph a line, {"slug", "head", "open", "why"}: severe, private or easily misunderstood places noted while a book was prepared.
Every opening is looked up in the finished text; one that is not there is reported and left out of the file."""
import glob, json, os, re, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); F = R + "/pipeline/hr-out.json"
def norm(s): return re.sub(r"\s+", " ", s).strip()
if __name__ == "__main__":
    have = json.load(open(F, encoding="utf8")) if os.path.exists(F) else {}; text = {}; lost = 0
    for f in sys.argv[1:]:
        for l in open(f, encoding="utf8"):
            if not l.strip(): continue
            o = json.loads(l); k, w = o["slug"], norm(o.get("open") or "")
            if k not in text:
                p = f"{R}/library/hr/texts/{k}.txt"; text[k] = norm(open(p, encoding="utf8").read()) if os.path.exists(p) else ""
            if not text[k]: continue
            while len(w) > 20 and w not in text[k]: w = w[:-1]                       # some lists broke the last word
            if len(w) < 12 or text[k].count(w) > 3: print("not found or not unique:", k, o.get("open")); lost += 1; continue
            if w not in have.setdefault(k, []): have[k].append(w)
    json.dump(dict(sorted(have.items())), open(F, "w", encoding="utf8"), ensure_ascii=False, indent=1); open(F, "a").write("\n")
    print(sum(map(len, have.values())), "openings,", lost, "lost")
