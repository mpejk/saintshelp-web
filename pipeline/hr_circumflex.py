"""The reading program saw the old genitive plural "â" ("od angjelâ", "oproštenje grijehâ") as the digit 4. This puts the letter back.
Words in which the digit is something else (a note mark, a verse number, another letter) are left as they are.   usage: python3 pipeline/hr_circumflex.py [text ...]"""
import glob, os, re, sys
NOT = set("da tk božji njeg zn sj gr vjerovati izbrisati dimu čeka prašta ib m it vžk apoštol antikrist tv nevinog".split())
RE = re.compile(r"(?<!\w)([A-Za-zČĆŠŽĐčćšžđ]{2,})4(?=[\s,.;:!?)»«“])")
def mend(t): return RE.sub(lambda m: m.group() if m.group(1).lower() in NOT else (m.group(1)[:-1] if m.group(1)[-1] == "a" else m.group(1)) + "â", t)
if __name__ == "__main__":
    n = 0
    for f in sys.argv[1:] or sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "library", "hr", "texts", "*.txt"))):
        t = open(f, encoding="utf8").read(); u = mend(t); k = sum(a != b for a, b in zip(t, u)) if len(t) == len(u) else len(RE.findall(t))
        if u != t: n += len(RE.findall(t)) - len(RE.findall(u)); open(f, "w", encoding="utf8").write(u)
    print(n, "put back")
