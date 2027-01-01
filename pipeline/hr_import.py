#!/usr/bin/env python3
"""The Croatian library: reads scans of old Croatian books (Internet Archive full text) into library/hr/texts/.

  python3 pipeline/hr_import.py RAW [slug …]            writes the texts, prints what was found
  python3 pipeline/hr_import.py RAW slug --look 120     shows the raw lines around the start, for writing the settings of a book
  python3 pipeline/hr_import.py RAW slug --check        headings, lengths, doubtful words and samples of the finished text

Each book has one settings file, pipeline/hr/<slug>.json:
  title, author, dates, about, translator, edition, written, shelf, order        as printed in the book; never guessed
  ia: identifier, file: which text of the item (0 = the first), evidence: the title page as read, rights: why it is in the public domain
  text_file: name of the raw text when it is not the archive's own but our reading of the same page scans (tesseract, hrv, 300 dpi)
  second: name of a second reading of the same scans; the finished text is held against it word by word (hr_second.py)
  twin: slug of the same work in the English library
  start, stop     regular expressions: first line to keep, first line after the text (nth, stopnth: which match, from 0)
  cuts            [[from, to]] parts to leave out (indexes, notices, lists of subscribers); "to" is kept
  heads           [[level, regex]] lines that are headings; level 1 is a part, 2 a chapter, 3 a section
  titled          true: the short lines after a heading belong to it when they look like a title; "p": the first short paragraph after a heading is its title; false: never
  untitled        regex: headings that have no title after them, whatever "titled" says (prayers: "Na Prikazanje")
  alike           by default a line counts as a running head only when nearly the same whole line recurs. false: the first 16 letters decide;
                  that also drops the first line of paragraphs that begin alike ("Pripovieda se u životima …"), so use it only where no text is lost
  number          [[level, "Glava {r}"]]: headings of this level are numbered by counting ({n} 1, {r} I), starting again under each higher heading;
                  a number in the scan that disagrees is reported, because a heading may have been missed
  run             regex of running heads the rules below would miss
  keep            regex of lines that are never a running head, though they recur ("2. Moli mu se, da te nadahne.")
  notes           regex of footnotes (whole blocks); default: "1) …", "*) …"
  text            [[regex, replacement]] on the whole raw text (lines joined by \\n, spaces at line ends removed), before everything else: for a place the line
                  rules cannot reach, such as a heading that must stand on a line of its own; every rule that finds nothing is reported
  sub, fix        [[regex, replacement]] on lines before, on paragraphs after joining; only certain misreadings, checked by hand (a \\n in a "sub" replacement makes two lines)
  words           {"svčt": "svět"}: whole misread words (small letters) and what is printed, applied to paragraphs and headings before every other correction;
                  for the books of the 1850s, whose "ě" the scanner cannot read
  rename          {"heading as found": "heading as printed"}; "" removes the heading and keeps its text
  skip            regex: sections with this heading are left out
  names           words this book uses and no list knows (proper names, rare words), checked against the page
  whole           true: a paragraph that does not end like a sentence always goes on in the next one (scans with empty lines inside paragraphs)
  verse           true for the Bible: paragraphs are verses "[3] …"
  poems           40: four or more lines in a row of at most so many letters, most of them with a capital, are a poem or a litany: one paragraph with verse breaks
A scan is never rewritten: a misread word is corrected only when nothing else can be meant (hr_words.py)."""
import collections, difflib, json, os, re, sys, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hr_words import Words, WORD
HERE = os.path.dirname(os.path.abspath(__file__)); LIB = os.path.join(HERE, "../library/hr")

def settings(): return {os.path.basename(f)[:-5]: json.load(open(f, encoding="utf8")) for f in sorted(glob.glob(HERE + "/hr/*.json"))}
def raw(root, o):
    f = f"{root}/hr/txt/{o.get('text_file') or o['ia']}" + (f"__{o['file']}" if o.get("file") else "") + ".txt"
    t = open(f, encoding="utf8", errors="replace").read()
    return [re.sub(r"\s+", " ", l).strip() for l in t.replace("¬", "-").replace("\u00ad", "-").split("\n")]

ENDS = re.compile(r"[.!?:…][\"”“»«’')\]]*$")
letters = lambda s: re.sub(r"[^\W\d_]", "", s) != s and re.sub(r"[\W\d_]", "", s) or ""
key = lambda s: re.sub(r"[\W\d_]", "", s).lower()[:16]
upper = lambda s: (lambda L: sum(c.isupper() for c in L) / max(1, len(L)))([c for c in s if c.isalpha()])

PREFIX = "rimo duhovno vjersko bez do iz na nad ne o ob od po pod pre pred pri raz s su u uz za".split()
def dash(out, a, n, W):                                   # what stands at the end of the line? "" a hyphen: the word goes on; " —" a dash; " " a speck behind a whole word
    b = re.match(r"[^\W\d_]+", n); b = b.group() if b else ""; w = b and W.known(a + b); both = b and W.known(a) and W.known(b)
    if out.endswith(" —"): return " —" if not w or both and a.lower() not in PREFIX else ""        # "svećeniku — odgagjali"; but "krunis — ana"
    if not out.endswith(" -") or not b or w or a.lower() in PREFIX or b[0].isupper() and not a.isupper(): return ""
    return " " if all(x.lower() in SMALL if len(x) < 3 else x.lower() in W.dict and W.cf.get(x.lower(), 0) >= 9 for x in (a, b)) else ""        # "padne - ničice": two common words that make no word together
SMALL = "a i u o s k da ga je ju mu mi ti si se su sa za ne ni li na no te pa po od do iz ih im ni ja on".split()

def join(ls, W):                                          # lines of one paragraph, with the words cut at line ends made whole
    out = ls[0]
    for n in ls[1:]:
        a = re.search(r"([^\W\d_]+) ?[-—=]$", out)
        d = a and dash(out, a.group(1), n, W)
        if d: out = out[:a.end(1)] + d.rstrip(); a = None
        if a and not a.group(1).isupper():                 # after a hyphen a capital is a misread small letter: "boga- Ijubno", "umje- Štine"
            n = re.sub(r"^[I1](?=j)", "l", n); m = re.match(r"[^\W\d_]+", n)
            if m and m.group()[0].isupper() and not m.group().isupper() and W.known(a.group(1) + m.group()): n = n[0].lower() + n[1:]
        b = re.match(r"([^\W\d_]+)", n)
        if a and b and not (b.group(1)[0].isupper() and not a.group(1).isupper()):
            w = a.group(1) + b.group(1); stem = out[:a.end(1)]
            out = stem + "-" + n if W.known(a.group(1)) and W.known(b.group(1)) and not W.known(w) and a.group(1).lower() in ("rimo", "duhovno", "vjersko") else stem + n
        else: out += " " + n
    return out

LETTER = "A-Za-zÀ-ÿĀ-ž"
def swap(s, o):                                           # see "words" above
    d = o.get("words")
    if not d: return s
    def one(m):
        w = m.group(); n = d.get(w.lower())
        return w if n is None else n.upper() if w.isupper() and len(w) > 1 else n[0].upper() + n[1:] if w[0].isupper() else n
    return re.sub(r"[^\W_]+(?:[&€£^*][^\W_]+)*", one, s)
def tidy(s, W):
    s = re.sub(r"\s+([,;:.!?])(?=\s|$|[\"”“»«])", r"\1", s)
    s = re.sub(r"(?<=[a-zà-ÿčćđšž])[*†‡§°¹²³]+(?=[\s,.;:]|$)|(?<=[a-zà-ÿčćđšž.,;:!?\"”“»«])\s?(?:[*†‡§¹²³⁴⁵]+\)?|\d{1,2}\))(?=[\s,.;:]|$)", lambda m: m.group() if m.group()[-1] == ")" and s.rfind("(", 0, m.start()) > s.rfind(")", 0, m.start()) else "", s)      # marks of footnotes, not "(Mat. 10, 36)"
    s = re.sub(r"(?<=[a-zà-ÿčćđšž,;:.] )[|_~■^•§°](?= )", "", s); s = re.sub(r" [|_~■•^]+$|^[|_~■•^'`´.,]+ ?(?=[" + LETTER + r"])", "", s)
    s = re.sub(r"(?<![\w.])[l1I](?= [a-zà-ÿčćđšž]{2})", lambda m: "I" if m.start() == 0 or s[:m.start()].rstrip()[-1:] in ".!?:»«\"⏎" else "i", s)      # "1 on reče" is "I on reče"
    s = re.sub(r"(?<![\w.])0'(?= )", "O", s); s = re.sub(r"(^|[.!?:»„«\"] ?)Sto(?= (?:je|ćeš|ću|će|se|god|više|koristi|hoćeš|bi|ti|nam|su|si|sam|smo|ste|mi|vam|da|dakle|se|ima|znači|može|čini|treba|radiš|ću)\b)", r"\1Što", s); s = re.sub(r"(^|[.!?:] )Cesto(?= )", r"\1Često", s)
    s = re.sub(r"(?<![\w.,])0(?= [" + LETTER + "])", "O", s)
    s = re.sub(r"(?<=[\s(„»«\"])[,‚]{2} ?(?=[" + LETTER + "])|^[,‚]{2} ?(?=[" + LETTER + "])", "„", s)
    s = re.sub(r"[" + LETTER + r"0-9]*[" + LETTER + r"][" + LETTER + r"0-9]*", lambda m: W.fix(m.group()), s)
    s = re.sub(r"(?<=[a-zà-ÿčćđšž]) 1(?=[\"”“«]|$)", "!", s)
    return re.sub(r"  +", " ", s).strip()

ROM = r"[IVXLCl1]+"
def blocks(o, W, lines):
    for x, y in o.get("text", []):
        t, n = re.subn(x, y, "\n".join(lines), flags=re.M); lines = t.split("\n")
        if not n: print("   text rule not found:", x)
    if o.get("sub"): lines = [x for l in lines for x in _sub(o["sub"], l).split("\n")]
    def at(rx, nth, lo=0):
        k = [i for i in range(lo, len(lines)) if re.search(rx, lines[i])]
        if len(k) <= nth: print("   not found:", rx, "(match", nth, "of", len(k), ")"); return None
        return k[nth]
    a = at(o["start"], o.get("nth", 0)) or 0 if o.get("start") else 0
    b = at(o["stop"], o.get("stopnth", 0), a + 50) if o.get("stop") else None
    lines = lines[a:b]
    for x, y in o.get("cuts", []):
        i = next((i for i, l in enumerate(lines) if re.search(x, l)), None)
        if i is None: print("   cut not found:", x); continue
        j = next((j for j in range(i + 1, len(lines)) if re.search(y, lines[j])), len(lines)) if y else len(lines); del lines[i:j]
    HEADS = [(n, re.compile(r)) for n, r in o.get("heads", [])]; RUN = re.compile(o["run"]) if o.get("run") else None
    NOTE = re.compile(o.get("notes") or r"^(\d{1,2} ?\)|\*+ ?\)|\*{1,3} [A-ZČĆŠŽĐ]|[¹²³†‡])"); head = lambda l: next((n for n, r in HEADS if r.search(l)), 0)
    if o.get("poems"): lines = poems(lines, o["poems"], head)
    raw = []; cur = []
    for l in lines + [""]:
        if l and head(l) and cur: raw.append(cur); cur = []
        if l: cur.append(l)
        elif cur: raw.append(cur); cur = []
    ends = [x for b in raw for x in {b[0], b[-1]} if len(x.split()) <= 9 and len(key(x)) >= 4]
    often = collections.Counter(key(x) for x in ends); whole = lambda s: re.sub(r"[\W\d_]", "", s).lower()
    same = collections.defaultdict(list); [same[key(x)].append(whole(x)) for x in ends]
    many = lambda l: sum(difflib.SequenceMatcher(None, whole(l), x).ratio() > .87 for x in same.get(key(l), ())) if o.get("alike", True) and often[key(l)] >= 4 else often[key(l)]
    def running(l):
        if head(l) or o.get("keep") and re.search(o["keep"], l): return False
        if re.fullmatch(r"[\W_]*[\divxlcIVXLCO]{0,6}[\W_]*.?", l) or RUN and RUN.search(l): return True
        n = len(l.split()); num = re.search(r"^\W*\d{1,4}\b|\b\d{1,4}\W*$", l)
        return n <= 10 and (many(l) >= 4 and (num or upper(l) > .6 or not ENDS.search(l)) or num and upper(l) > .7)
    out = []; page = False; title = 0
    for b in raw:
        while b and running(b[0]): b = b[1:]; page = True
        tail = False
        while len(b) > 1 and running(b[-1]): b = b[:-1]; tail = True
        if not b: continue
        n = head(b[0])
        if n:
            out.append([n, b[0]]); b = b[1:]; title = 1; page = False
            if not b: continue
        if NOTE.search(b[0]) and not o.get("verse"): page = page or tail; continue
        if "⏎" in b[0]: out.append(["p", b[0]]); page = title = 0; continue
        s = join(b, W); w = [x for x in WORD.findall(s) if len(x) > 2]; low = [x for x in w if x[0].islower()]
        if title and o.get("untitled") and re.search(o["untitled"], out[-1][1]): title = 0
        if title and o.get("titled", True) and len(s.split()) < 30 and (o.get("titled") == "p" and title == 1 and not re.match(r"\W*\d", s) or upper(s) > .7 or not ENDS.search(s) and not re.match(r"[a-zà-ÿčćđšž]", s) and len(s.split()) < 16):
            out[-1][1] = re.sub(r"[.\s]*$", "", out[-1][1]) + ". " + s; title = 2; page = page or tail; continue
        title = 0
        if low and sum(not W.known(x) for x in low) / len(low) > o.get("foreign", .5) and len(low) > 2 or not low and len(s) < 25 and not (len(w) > 1 and re.search(r"[.?!]\W*$", s) and all(W.known(x) for x in w)) and not (o.get("verse") and re.match(r"\W*\d", s)): page = page or tail; continue      # Latin, or an ornament read as letters
        prev = out[-1] if out and out[-1][0] == "p" else None
        if prev and o.get("whole") and re.match(r"[a-zčćđšž]{2}|[aiuosk] ", s) and not re.match(r"[a-z]\)", s) and not re.search(r"[!?:…]\W*$", prev[1]): prev[1] = re.sub(r"(?<=[a-zčćđšž]{4})[.,]+$", "", prev[1]) if "." in prev[1][-2:] else prev[1]; prev[1] = join([prev[1], s], W); page = tail; continue      # no sentence begins with a small letter; the full stop before it is a speck
        if prev and "⏎" not in prev[1] and not (o.get("verse") and re.match(r"\W{0,2}\d+", s)) and (re.match(r"[a-zà-ÿčćđšž,;]", s) and not re.search(r"[.!?][\"”“»]*$", prev[1]) or re.search(r"[^\W\d_]-$", prev[1]) or not ENDS.search(prev[1]) and (page or o.get("whole") and not re.match(r"\W{0,3}(\d{1,2}|[a-z])[.)] ", s) or re.match(r"[a-zà-ÿčćđšž]", s))): prev[1] = join([prev[1], s], W)
        else: out.append(["p", s])
        page = tail
    return out
def poems(lines, most, head):                             # see "poems" above; a page number inside the poem is left out
    out = []; i = 0; page = re.compile(r"\W*\d{1,3}\W*"); ok = lambda l: len(l) <= most and not head(l)
    while i < len(lines):
        run = []; j = k = i
        while lines[i].lstrip("„»«—-–'0123456789. ")[:1].isupper() and not (out and out[-1]) and j < len(lines) and ok(lines[j]):
            if lines[j] and not page.fullmatch(lines[j]): run.append(lines[j]); k = j
            j += 1
        if run and j < len(lines) and lines[j] and k == j - 1 and not head(lines[j]):                              # the run ends inside a paragraph of prose: its short first lines are no verses
            while run and lines[k]: run.pop(); k -= 1
        if len(run) >= 4 and sum(l.lstrip("„»«—-–'0123456789. ")[:1].isupper() for l in run) > .6 * len(run): out += ["", " ⏎ ".join(run), ""]; i = k + 1
        else: out.append(lines[i]); i += 1
    return out
_rx = {}
def _sub(rules, s):                                       # compiled once: re forgets patterns after 512, and some books have more rules
    for a, b in rules:
        if a not in _rx: _rx[a] = re.compile(a)
        s = _rx[a].sub(b, s)
    return s

def book(root, slug, o, W):
    W.extra = {x.lower() for x in o.get("names", [])}; W.memo.clear(); W.fixes.clear()
    path = {}; out = []; count = collections.Counter(); names = dict(o.get("number", [])); skip = re.compile(o["skip"]) if o.get("skip") else None; hide = False
    for k, s in blocks(o, W, raw(root, o)):
        s = swap(s, o)
        if k != "p":
            h = o.get("rename", {}).get(s)
            if h is None: h = heading(s, W); h = o.get("rename", {}).get(h, h)
            if not h: continue
            for i in list(count):
                if i > k: count[i] = 0
            if k in names:
                count[k] += 1; m = re.match(r"\W*(?:[^\W\d_]{3,}\W+)?([\dIVXLCl]+)\b[.\s]*(.*)$", s); said = m and (int(m.group(1)) if m.group(1).isdigit() else unroman(re.sub("l", "I", m.group(1))))
                if said and said != count[k]: print(f"   {names[k].format(n=count[k], r=roman(count[k]))} is printed as “{s[:60]}”")
                if said and count[k] < said <= count[k] + 3: count[k] = said
                rest = re.split(r"[.,] ", s, maxsplit=1); h = names[k].format(n=count[k], r=roman(count[k])) + (". " + heading(rest[1], W) if len(rest) > 1 else "")
                h = o.get("rename", {}).get(h, h)
            path = {i: x for i, x in path.items() if i < k}; path[k] = h; hide = bool(skip and skip.search(" > ".join(path.values()))); 
            if not hide: out.append("# " + " > ".join(path[i] for i in sorted(path)))
        elif not hide:
            s = _sub(o.get("fix", []), tidy(s, W))
            if len(s) > 1: out.append(re.sub(r"\s*⏎\s*", r"\\n", s))
    res = []; 
    if out and not out[0].startswith("# "): out.insert(0, "# " + o.get("first", o["title"]))
    for i, l in enumerate(out):                            # a heading without text of its own is dropped; its name stays in the path of the next
        if l.startswith("# ") and (i + 1 == len(out) or out[i + 1].startswith("# ")): continue
        if l.startswith("# ") and res: res.append("")
        res.append(l)
    return res
def roman(n):
    out = ""
    for v, d in ((100, "C"), (90, "XC"), (50, "L"), (40, "XL"), (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")):
        while n >= v: out += d; n -= v
    return out
def unroman(r):
    v = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100}; t = 0
    for a, b in zip(r, r[1:] + "I"): t += -v[a] if v[a] < v[b] else v[a]
    return t + (0 if not r else 0)
def heading(s, W):
    s = re.sub(r"\s+", " ", s).strip(" -—_*•|.,"); s = tidy(s, W)
    if upper(s) > .7: s = " ".join(x if re.fullmatch(ROM + r"[.,]?", x) or re.fullmatch(r"\W*[IVXLC]+\W*", x) else x.lower() for x in s.split()); s = re.sub(r"(^\W*|[.!?:] )([a-zà-ÿčćđšž])", lambda m: m.group(1) + m.group(2).upper(), s); s = _sub(CAPS, s)
    return s[:150]
CAPS = [(r"\b(isus|krist|hrist|bog|bož|mari[jo]|gospod|sveti duh|duh[au]? sve|izrael|jeruzal|josip|petar|petr|pav[al]|ivan|franj|ignacij|alojzij|antun|dominik|rim)(\w*)", lambda m: m.group(1)[0].upper() + m.group(1)[1:] + m.group(2))]

def doubtful(s, W): return [x for x in WORD.findall(s.replace("\\n", " ")) if len(x) > 2 and x[0].islower() and not W.known(x)] + re.findall(r"[\^~■•♦►\\}{|_<>§=#*¥£€©®]+[^\W\d_]*", s.replace("\\n", " "))      # and stray signs of the scan

if __name__ == "__main__":
    root, *args = sys.argv[1:]; opts = [a for a in args if a.startswith("--") or a.isdigit()]; want = [a for a in args if a not in opts]; S = settings(); W = Words(root)
    os.makedirs(LIB + "/texts", exist_ok=True)
    for slug in want or S:
        o = S[slug]
        if "--look" in opts:
            L = raw(root, o); n = int(opts[-1]) if opts[-1].isdigit() else 80; k = next((i for i, l in enumerate(L) if o.get("start") and re.search(o["start"], l)), 0)
            for i in range(max(0, k - 10), min(len(L), k + n)): print(i, L[i])
            continue
        t = book(root, slug, o, W)
        if o.get("second"):
            import hr_second; t, seen, log, _ = hr_second.second(t, hr_second.reading(f"{root}/hr/txt/{o['second']}.txt"), W, o.get("names", []), hr_second.Pairs(root)); hr_second.remember(slug, seen); print("   second reading:", dict(log))
        import hr_proof, hr_tidy; T = hr_proof.apply(slug, "\n".join(t) + "\n", json.load(open(hr_proof.FILE, encoding="utf8")).get(slug, []))[0]
        if not slug.startswith("sveto-pismo"): T = hr_tidy.rules(T, W)[0]
        import hr_restored; T, lost = hr_restored.apply(slug, T); f = f"{LIB}/texts/{slug}.txt"
        for x in lost: print("!! restored text has lost its place:", x)
        if os.path.exists(f): hr_restored.report(slug, open(f, encoding="utf8").read(), T)
        t = T.rstrip("\n").split("\n")
        open(f, "w", encoding="utf8").write(T)
        ps = [l for l in t if l and not l.startswith("# ")]; bad = [doubtful(p, W) for p in ps]; n = sum(len(p.split()) for p in ps)
        print(f"{slug}: {n} words, {sum(l.startswith('# ') for l in t)} sections, {len(ps)} paragraphs, {sum(not b for b in bad) * 100 // max(1, len(ps))}% without a doubtful word")
        if "--check" in opts:
            c = None; m = 0
            for l in t + ["# "]:
                if l.startswith("# "):
                    if c: print(f"   {m:6d}  {c}")
                    c, m = l, 0
                else: m += len(l.split())
            print("doubtful:", collections.Counter(x for b in bad for x in b).most_common(90))
            print("odd paragraphs:"); [print("   ", p[:150]) for p in [p for p in ps if not ENDS.search(p) or re.match(r"[a-zà-ÿčćđšž]", p) or len(p.split()) < 4][:40]]
            for k in range(1, 7): p = ps[len(ps) * k // 7]; print("SAMPLE", p[:700])
