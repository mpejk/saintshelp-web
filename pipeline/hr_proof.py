#!/usr/bin/env python3
"""Corrections found by proofreading, one by one: pipeline/hr-proof.json, {"slug": [["text as it was read", "text as it is printed"], …]}.

  python3 pipeline/hr_proof.py          applies them to library/hr/texts/ (what is already right is passed over; the text must be found exactly once)

Only misreadings of the scan: never spelling, wording or signs that the book really has."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); FILE = HERE + "/hr-proof.json"; TEXTS = os.path.join(HERE, "../library/hr/texts")
def apply(slug, T, rules):
    done = left = 0
    for a, b in rules:
        if T.count(a) == 1 and not (a in b and b in T): T = T.replace(a, b); done += 1
        elif b not in T: left += 1; print(f"   {slug}: not found once ({T.count(a)}): {a}")
    return T, done, left
if __name__ == "__main__":
    n = 0
    for slug, rules in json.load(open(FILE, encoding="utf8")).items():
        f = f"{TEXTS}/{slug}.txt"; T = open(f, encoding="utf8").read(); t, d, _ = apply(slug, T, rules); n += d
        if t != T: open(f, "w", encoding="utf8").write(t)
    print(n, "corrections")
