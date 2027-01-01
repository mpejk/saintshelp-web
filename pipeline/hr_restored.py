#!/usr/bin/env python3
"""Passages that were missing or misread in the digital copy and were put right from the pictures of the printed pages.
  pipeline/hr-restored/<book>.json   [[line before, [lines as the import reads them], [lines as they are printed]], …]
  hr_restored.py save OLD_TEXTS      writes those files: everything in which library/hr/texts differs from OLD_TEXTS (the texts as they were before the corrections)
  hr_restored.py report OLD_TEXTS    prints what was added, changed or has vanished since OLD_TEXTS, and what became of every […]
The importer calls apply() at the end, so that a new import does not bring a gap back, and report() for every book it has written."""
import difflib, glob, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); DIR = HERE + "/hr-restored"; TEXTS = os.path.join(HERE, "../library/hr/texts"); GAP = "[…]"
read = lambda p: open(p, encoding="utf8").read().split("\n")

def hunks(a, b): return [(i1, i2, j1, j2) for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes() if op != "equal"]

def save(old):
    os.makedirs(DIR, exist_ok=True)
    for p in sorted(glob.glob(TEXTS + "/*.txt")):
        name = os.path.basename(p)[:-4]; o = f"{old}/{name}.txt"
        if not os.path.exists(o): continue
        a, b = read(o), read(p); l = [[next((x for x in a[:i1][::-1] if x), ""), a[i1:i2], b[j1:j2]] for i1, i2, j1, j2 in hunks(a, b)]
        if l: json.dump(l, open(f"{DIR}/{name}.json", "w", encoding="utf8"), ensure_ascii=False, indent=0); print(name, len(l))

def apply(slug, text):
    """→ text, the corrections that no longer find their place (to be looked at: the import has changed there)"""
    p = f"{DIR}/{slug}.json"
    if not os.path.exists(p): return text, []
    t = text.split("\n"); lost = []; at = 0
    for before, old, new in json.load(open(p, encoding="utf8")):
        n = len(old); hits = [i for i in range(at, len(t) - n + 1) if t[i:i + n] == old and next((x for x in t[max(0, i - 4):i][::-1] if x), "") == before] if n else [i + 1 for i in range(max(0, at - 1), len(t)) if t[i] == before]
        if not hits and n: hits = [i for i in range(at, len(t) - n + 1) if t[i:i + n] == old]
        if not hits: lost.append((old or [before])[0][:120]); continue
        t[hits[0]:hits[0] + n] = new; at = hits[0] + len(new)
    return "\n".join(t), lost

def report(slug, old, new, say=print):
    a, b = old.split("\n"), new.split("\n"); add = gone = changed = 0
    for i1, i2, j1, j2 in hunks(a, b):
        x, y = [l for l in a[i1:i2] if l], [l for l in b[j1:j2] if l]; changed += min(len(x), len(y)); add += max(0, len(y) - len(x)); gone += max(0, len(x) - len(y))
        for l in x[len(y):]: say(f"   {slug} vanished: {l[:140]}")
        for l in x:
            for m in re.finditer(re.escape(GAP), l):
                left = l[max(0, m.start() - 30):m.start()].strip(); k = next((q for q in y if left and left in q), None)
                say(f"   {slug} {GAP} after “{left}”: " + ("no longer in the text, look" if k is None else "→ “" + k[k.index(left) + len(left):][:90].strip() + "”"))
    if add or gone or changed: say(f"   {slug}: {add} paragraphs added, {changed} changed, {gone} vanished; {GAP} {old.count(GAP)} → {new.count(GAP)}")
    return add, changed, gone

if __name__ == "__main__":
    what, old = sys.argv[1:3]
    if what == "save": save(old)
    else:
        for p in sorted(glob.glob(TEXTS + "/*.txt")):
            n = os.path.basename(p); o = f"{old}/{n}"
            if os.path.exists(o): report(n[:-4], open(o, encoding="utf8").read(), open(p, encoding="utf8").read())
