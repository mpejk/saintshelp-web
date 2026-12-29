#!/usr/bin/env python3
"""Misreadings that need no second look, because nothing else can be meant; run on the finished texts of library/hr/texts/ (twice does no harm).

  python3 pipeline/hr_tidy.py RAW [slug …] [--write]

"ne če" is "ne će", "nc" is "ne", "Ijudi" is "ljudi", "oteu" is "otcu" where the book itself prints "otcu" (else "ocu"); a space after a comma, none before it;
one sign where the scan has two. Everything old in spelling stays."""
import collections, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hr_words import Words
from hr_second import ABBR
L = "a-zčćžšđàâêîôûèěáéíóú"; U = "A-ZČĆŽŠĐ"
def rules(T, W):
    count = collections.Counter(re.findall(r"[^\W\d_]+", T.lower())); n = collections.Counter()
    def sub(name, rx, new, t):
        def one(m):
            r = new(m) if callable(new) else m.expand(new)
            if r != m.group(): n[name] += 1
            return r
        return re.sub(rx, one, t)
    def whole(a, b): w = (a + b).lower(); k = W.cf.get(w, 0); return (k >= 3 or w in W.dict) and (not (W.known(a) and W.known(b)) or k > 40)
    cap = lambda src, w: w[0].upper() + w[1:] if src[0].isupper() else w
    T = sub("če", r"\b(ne|Ne|da|Da|i|što|Što|koji|koja|koje|on|ona|ono|oni|to|tko|se|ti|me|mi|ga|mu|im|ih|vas|vam|nas|nam|Bog|kako|kad|kada|tada|gdje|sve|biti|bit) če\b", r"\1 će", T)
    T = sub("če", r"\bče (biti|imati|se|ga|mu|ti|te|me|mi|im|ih|nas|nam|vas|vam|li|ju|je|doći|dati|moći|Bog|Gospodin|\w{3,}(?:ti|ći))\b", r"će \1", T)
    for a, b in (("čemo", "ćemo"), ("češ", "ćeš")): T = sub("če", rf"(?<![\w’'])({a}|{a.capitalize()})(?![\w’'])", lambda m: cap(m.group(), b), T)
    T = sub("če", r"\b(ne|Ne|vi|Vi|ako|Ako|kad|što|li) čete\b", r"\1 ćete", T); T = sub("če", r"\bčete (biti|imati|li|vi|\w{3,}(?:ti|ći)|(?:se|me|ga|ih|mu|im|je|ju|si|nam|to) \w{3,}(?:ti|ći))\b", r"ćete \1", T)      # but "čete" are also bands of soldiers
    T = sub("če", r"\b(ne|Ne|ja|Ja|da|što|Što|i|to) ču\b(?! (?:se|glas|kako|gdje|da)\b| [A-ZČĆŽŠĐ][a-zčćžšđ]{3})", r"\1 ću", T); T = sub("če", r"\bču (\w{3,}(?:ti|ći))\b", r"ću \1", T)
    T = sub("nc", rf"(?<![\w.])nc(?= [{L}])", "ne", T); T = sub("nc", rf"(?<![\w.])Nc(?= [{L}])", "Ne", T); T = sub("jo", rf"(?<=[{L},] )(?:jo|ie|jc)(?= [{L}]{{2}})", "je", T)
    otc = sum(count[w] for w in ("otca", "otcu", "otcem", "otce", "otci")); oc = sum(count[w] for w in ("oca", "ocu", "ocem", "oče"))
    for a, b in (("otea", "otca"), ("oteu", "otcu"), ("oteem", "otcem"), ("otee", "otce"), ("sree", "srce"), ("sreu", "srcu"), ("srea", "srca"), ("sreem", "srcem"), ("srdee", "srdce"), ("srdea", "srdca"), ("srdeu", "srdcu"), ("srdeem", "srdcem"), ("sunee", "sunce"), ("suneu", "suncu")):
        if a.startswith("ote") and oc > otc: b = b.replace("tc", "c")
        T = sub("tc", rf"\b({a}|{a.capitalize()})\b", lambda m: cap(m.group(), b), T)
    def ell(m):
        w = "l" + m.group()[1:]; return w if W.known(w) else m.group()
    T = sub("Ij", rf"\bI(?=[{L}])[{L}]{{2,}}\b", lambda m: ell(m) if not W.known(m.group()) or m.group()[1] == "j" else m.group(), T)
    T = sub("space", rf"(?<=[{L}]{{2}}),(?=[{L}{U}])", ", ", T); T = sub("space", rf"(?<=[{L}]{{2}})([;!?])(?=[{L}{U}]{{2}})", r"\1 ", T); T = sub("space", rf"([{L}]{{3,}})([.:])(?=[{U}][{L}])", r"\1\2 ", T); T = sub("space", rf"(?<=[{L}{U}]) ([,;:!?])(?=\s|$)", r"\1", T)
    T = sub("signs", r",[ ]?,(?=\s)", ",", T); T = sub("signs", rf"([^\W\d_]+)([.;:]),(?=\s)", lambda m: m.group() if m.group(1).lower() in ABBR or len(m.group(1)) < 4 or m.group(2) == "." else m.group(1) + ",", T); T = sub("signs", r"([;:!?]) ?\.(?=\s|$)", r"\1", T); T = sub("signs", r"(?<=\w)\.;\.", ".", T)
    T = sub("signs", r"(?<=\w)\.:(?= [A-ZČĆŽŠĐ])", ".", T); T = sub("dash", r"(?<=[.!?»“”]) --? (?=[A-ZČĆŽŠĐ„»])", " — ", T); T = sub("dash", r"(?<=\w) -- (?=\w)", " — ", T)
    if T.count("„") > 30: T = sub("quote", rf"(?<![^\s(—-]),(?=[{U}][{L}]+ [{L}{U}])", "„", T)
    T = sub("quote", r"„ (?=\w)", "„", T); T = sub("quote", r"(?<=[:.,] )» (?=[A-ZČĆŽŠĐ])", "»", T); T = sub("quote", r"„[\"“”](?=\w)", "„", T)
    T = sub("reference", rf"(?<=\()((?:[1-4I]{{1,3}}\.? )?[{U}][{L}]{{1,6}}), ?(?=\d{{1,3}}[,.] ?\d)", r"\1. ", T)
    T = sub("hyphen", r"\b([Dd]a|[Kk]ako|[Kk]oji|[Kk]oja|[Kk]oje|[Šš]to|ga|će|[Jj]e)- (se|sam|je|će|ga|ne|su|mu|li)\b", r"\1 \2", T)      # two words, never one
    T = sub("hyphen", rf"\b([{L}{U}][{L}]+)- ([{L}]{{2,}})\b", lambda m: m.group(1) + m.group(2) if whole(m.group(1), m.group(2)) else m.group(), T)
    return T, n

if __name__ == "__main__":
    from hr_import import LIB, settings
    root = sys.argv[1]; want = [a for a in sys.argv[2:] if a != "--write"]; W = Words(root); S = settings(); all_ = collections.Counter()
    for slug in want or [f[:-4] for f in sorted(os.listdir(LIB + "/texts"))]:
        if slug.startswith("sveto-pismo"): continue
        f = f"{LIB}/texts/{slug}.txt"; T = open(f, encoding="utf8").read(); W.extra = {x.lower() for x in S.get(slug, {}).get("names", [])}; W.memo.clear()
        t, n = rules(T, W); all_ += n
        if n and "--write" not in sys.argv and want: print(slug, dict(n))
        if os.environ.get("SHOW"):
            import difflib
            a, b = T.split("\n"), t.split("\n")
            for x, y in zip(a, b):
                if x != y:
                    for op, i, j, k, l in difflib.SequenceMatcher(None, x, y, autojunk=False).get_opcodes() if len(x) < 3000 else ():
                        if op != "equal": print(f"  …{x[max(0, i - 18):i]}[{x[i:j]}→{y[k:l]}]{x[j:j + 18]}…")
        if "--write" in sys.argv: open(f, "w", encoding="utf8").write(t)
    print(dict(all_))
