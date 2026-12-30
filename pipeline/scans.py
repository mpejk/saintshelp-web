"""Reads books that exist only as scans (Internet Archive full text) and the structured files of the CCEL.

A scanned page brings running heads, page numbers, footnotes and words cut at the line end. This removes the first three and rejoins
the fourth. A misread word is corrected only when the misreading is a known one ("tlie", "objecl:") and the result is a common word in the
proofread books of this library. Everything else is left as it is; passages that still hold misread words are kept out of the search
(see pack_vectors.py) but stay in the reader, whose pages link to the scan."""
import difflib, collections, glob, html, os, re
from bs4 import BeautifulSoup

LIB = os.path.join(os.path.dirname(__file__), "../library/texts")
WORD = re.compile(r"[A-Za-zÀ-ÿœæŒÆ]+(?:['’][a-z]+)?")
_v = None
def vocab(scans=()):                                   # words of the proofread books, with how often they occur
    global _v
    if _v is None:
        _v = collections.Counter()
        for f in glob.glob(LIB + "/*.txt"):
            if os.path.basename(f)[:-4] in scans: continue
            _v.update(w.lower() for w in WORD.findall(open(f, encoding="utf8").read()))
    return _v

SUBS = [("cl", "ct"), ("dl", "ct"), ("dt", "ct"), ("d", "ct"), ("ed", "ect"), ("fe", "fect"), ("ft", "ct"), ("tli", "th"), ("li", "h"), ("ii", "n"), ("rn", "m"), ("vv", "w"), ("1", "l"), ("1", "i"), ("0", "o"), ("fl", "st"), ("f", "s"), ("ll", "li"), ("u", "n"), ("n", "u"), ("c", "e"), ("e", "c"), ("h", "b"), ("b", "h"), ("i", "l"), ("l", "i"), ("tb", "th"), ("rr", "n"), ("m", "in"), ("nn", "un")]
def fix_word(w, V):
    lw = w.lower()
    if re.search(r"[a-z]U$", w) and V[lw[:-1] + "ll"] >= 2: return w[:-1] + "ll"      # "heU", "wiU"
    if w == "Ber": return w                                                      # St. Bernard, as cited
    if V[lw] >= 2 or len(w) < 3 or (w[0].isupper() and V[lw] == 0 and len(w) > 3 and w[1:].islower() and False): return w
    best = None
    for a, b in SUBS:
        i = lw.find(a)
        while i >= 0:
            c = lw[:i] + b + lw[i + len(a):]
            if V[c] >= 40 and (best is None or V[c] > V[best]): best = c
            i = lw.find(a, i + 1)
    if not best or w[0].isupper() and V[best] < 400: return w
    return best.capitalize() if w[0].isupper() else best

def fix_line(s, V):
    s = re.sub(r"([A-Za-z]{2,})c?l:", lambda m: (m.group(1) + "ct") if V[(m.group(1) + "ct").lower()] >= 20 and V[(m.group(1) + "cl").lower()] < 2 else m.group(), s)
    s = re.sub(r"([A-Za-z]+)c[T7]([a-z]*)", lambda m: m.group(1) + "ct" + m.group(2) if V[(m.group(1) + "ct" + m.group(2)).lower()] else m.group(), s)
    s = re.sub(r"(?<![\w.])1(?= (?:am|have|was|do|did|will|shall|should|would|may|must|can|could|think|know|say|said|had|feel|see|mean|speak)\b)", "I", s)
    s = re.sub(r"(?<![\w.,:£$])(?<!\d )0(?= [A-Za-z])", "O", s)      # "0 Lord"
    return re.sub(r"[A-Za-z01]*[A-Za-z][A-Za-z01]*", lambda m: fix_word(m.group(), V), s)

def ends(s): return bool(re.search(r"[.!?:][\"”’')\]]*$", s))

def join(lines, V):
    out = lines[0]
    for n in lines[1:]:
        a, b = re.search(r"([A-Za-z]+)(-?)$", out), re.match(r"([a-z]+)", n)
        if a and b:
            w = (a.group(1) + b.group(1)).lower()
            if a.group(2): out = out[:-1] + n if V[w] >= 1 or V[b.group(1)] < 5 or V[a.group(1).lower()] < 5 and V[b.group(1)] < 30 else out + n; continue
            if V[w] >= 3 and (V[a.group(1).lower()] < 30 or V[b.group(1)] < 30) and V[w] > 3 * min(V[a.group(1).lower()], V[b.group(1)]): out += n; continue
        out += " " + n
    return out

def scan_blocks(path, o, scans=()):
    """o: head = regex of chapter headings; run = regex of running heads; notes = regex of footnotes; numbered = paragraphs carry numbers"""
    V = vocab(scans)
    t = open(path, encoding="utf8", errors="replace").read(); t = html.unescape(re.search(r"<pre>(.*?)</pre>", t, re.S).group(1))
    lines = [re.sub(r"^#+ ?", "* ", re.sub(r"\s+", " ", l).strip()) for l in t.split("\n")]
    if o.get("top"):                                       # the first line after "Digitized by Google" is the running head of the next page
        for i, l in enumerate(lines):
            if re.search(r"Digitized by", l):
                j = next((j for j in range(i + 1, min(i + 9, len(lines))) if lines[j]), None)
                if j and len(lines[j].split()) <= 14 and re.search(r"^\W*\d{1,3} |[\d ]*\d\W*$", lines[j]): lines[j] = "¤"
    lines = ["" if re.fullmatch(r"(Digitized|igitized)? ?by|(Digitized )?by .{0,12}(Google|oogle|\^)\W*|Google|Digitized by.*", l) else l for l in lines]
    for a, b in o.get("linesub", []): lines = [re.sub(a, b, l) for l in lines]
    front = re.sub(r"[^a-z]", "", "".join(lines[:o.get("summary", 0)]).lower())
    if o.get("heads"):                                     # running heads, also misread ones, wherever they stand: "¤" ends the page
        low = o.get("heads_low", .8); want = [(re.sub(r"[^a-z]", "", h.lower()), h.isupper()) for h in o["heads"]]
        for i, l in enumerate(lines):
            k = re.sub(r"[^a-z]", "", l.lower())
            if 5 <= len(k) and len(l.split()) <= 12 and l[:1] != "#" and not re.match(r"[a-z]", l) or o.get("heads_low") and 5 <= len(k):
                U = sum(c.isupper() for c in l) > .6 * len(k)
                if any(abs(len(w) - len(k)) <= .25 * len(w) and (U == up or o.get("heads_low")) and (w == k or len(w) > 7 and difflib.SequenceMatcher(None, w, k).ratio() >= low) for w, up in want): lines[i] = "¤"
    for i in o.get("blank", []): lines[i] = ""             # footnotes and scraps the rules below would miss
    for i, p in o.get("line", {}).items():                 # one line only: (what the scan reads, what is printed), or the whole line
        if isinstance(p, str): lines[i] = p
        elif p[0] in lines[i]: lines[i] = lines[i].replace(p[0], p[1], 1).strip()
        else: print(f"!! line {i}: {p[0]!r} not found")
    for i, h, k in o.get("marks", []):
        if isinstance(k, str): i = next(j for j in range(i, i + 400) if "observe the" in lines[j] or "without" in lines[j]) if False else next(j for j in range(i, i + 40) if not lines[j]); k = 0
        for j in range(i, i + max(k, 1)): lines[j] = ""
        lines[i] = "§§" + h
    if o.get("verse"):                                     # poems: the lines of a stanza stay lines ("¶" becomes a verse break at the end)
        a, b = o["verse"]; group = []
        def close():
            if group: lines[group[0]] = "¶".join(x for _, x in texts); lines[group[0] - 1] = lines[group[0] - 1] if lines[group[0] - 1].startswith("§§") else ""
            group.clear(); texts.clear()
        texts = []; lines0 = list(lines); note = False
        for i in range(a, b):
            l = lines[i]
            if not l: continue
            if l.startswith("§§"): close(); continue
            lines[i] = ""
            if l.startswith("*") or i and note and lines0[i - 1]: note = True; continue      # a footnote and its next lines
            note = False
            if re.fullmatch(r"\W*[ivxlnmIVXL0-9]{1,6}\W*|.{0,5} ?POEMS.{0,5}", l): close() if "POEMS" not in l and not re.search(r"\d{2}", l) else None; continue
            if re.fullmatch(r"THE (BRIDE|BRIDEGROOM|CREATURES ANSWER)", l) or re.match(r"\d{1,2} [A-Z]", l) and not l.startswith("1 "): close()
            group.append(i); texts.append((i, re.sub(r"^\d{1,2} (?=[A-Z])", "", l)))
            if len(group) >= 8 and re.search(r"[.!?]\W*$", l): close()
        close()
    if o.get("lines"): lines = lines[o["lines"][0]:o["lines"][1]]
    toc = {}
    if o.get("toc"):                                       # chapter titles from the printed table of contents
        a, b = (next(i for i, l in enumerate(lines) if re.search(x, l)) for x in o["toc"]) if isinstance(o["toc"], tuple) else (0, 0); part = 0; cur = None; last = 0
        for l in lines[a:b]:
            if re.match(r"(CHAP|Chap|PAGE|Digitized|Contents|CONTENTS|[ivxlcIVXLC]+$)", l) or not l: continue
            m = re.match(r"([IVXLCl1]+)[.,] ?(.{4,}|$)", l)
            if m:
                k = unroman(m.group(1).replace("l", "I").replace("1", "I"))
                if k == 1 and last > 3: part += 1
                cur = (part, k); last = k; toc[cur] = m.group(2)
            elif cur: toc[cur] = join([toc[cur], l], V) if toc[cur] else l
        for k in toc: toc[k] = re.sub(r"[,.]? +(\d|[IVXl]+$).*$", "", toc[k]) if len(toc[k]) > 12 else toc[k]
        for k in toc: toc[k] = fix_line(re.sub(r"[\s.,•*■^_]*\b[\divxlrIO]{0,4}\W*$", "", re.sub(r"(\s[.,•■*]){2,}.*$", "", toc[k])), V).strip()
    if o.get("start"):
        k = [i for i, l in enumerate(lines) if re.search(o["start"], l)]; lines = lines[(k[min(o.get("nth", 0), len(k) - 1)] if k else print("start not found") or 0):]
    if o.get("stop"):
        k = next((i for i, l in enumerate(lines) if i > 200 and re.search(o["stop"], l)), None); lines = lines[:k]
    raw = []; cur = []
    for l in lines + [""]:
        if l.startswith("§§") and cur: raw.append(cur); cur = []
        if l == "¤":
            if cur: raw.append(cur); cur = []
            raw.append([l])
        elif l: cur.append(l)
        elif cur: raw.append(cur); cur = []
    if o.get("quoted"):                                    # the old way of opening every line of a speech with a quotation mark
        raw = [[re.sub(r"^(['\"“” 1Ii]{1,5}(?=['\"“” ])['\"“” ]*|[\"“”']+)(?=[A-Za-z])", "", l) if i and (not re.search(r"[,:]$", b[i - 1]) or re.match(r"[^A-Za-z]*[a-z]", l)) else re.sub(r"^\"\s+", '"', l) for i, l in enumerate(b)] for b in raw]
    key = lambda l: re.sub(r"[^A-Z]", "", l.upper())[:14]
    solo = collections.Counter(key(b[0]) for b in raw if len(b[0].split()) <= 9 and len(key(b[0])) >= 5)
    HEAD = re.compile(o.get("head", "§§") + "|^§§"); RUN = re.compile(o["run"]) if o.get("run") else None
    PARTS = re.compile(o["part"]) if o.get("part") else None
    NOTE = re.compile(o.get("notes") or (r"^(\d{1,3} ?[A-Z(\"“'‘]|[*†‡§^]|\d{1,2} [a-z])" if o.get("numbered") else r"^(\d{1,3}[ .)]? ?[A-Z(\"“'‘]|[*†‡§^]|\([\da-z]\))"))
    def note(ls):                                         # "2. The fruit of His Passion ..." is a numbered paragraph of the text, not a footnote
        return NOTE.search(ls[0]) and not (re.match(r"\d{1,2}[.)] \W?[A-Za-z]", ls[0]) and sum(len(l.split()) for l in ls) >= 5)
    def running(l):
        if l.startswith("§§"): return False
        n = len(l.split()); L = [c for c in l if c.isalpha()]; up = sum(c.isupper() for c in L) / max(1, len(L))
        if re.fullmatch(r"[\W_]*[\divxlcIVXLC]{0,6}[\W_]*\w?", l) and not HEAD.search(l): return True
        if RUN and RUN.search(l): return True
        if HEAD.search(l) or PARTS and PARTS.search(l): return False
        num = re.search(r"^\W*[\dIl]{1,3}\b|\b[\dIlOS]{1,3}\W*$", l)
        if re.match(r"\d{1,3}[^\w\s]{1,2} ?\W?[A-Z]", l) and up < .4 and n >= 5: return False      # "77. They used to say that ..."
        return n <= 10 and (up > .6 and (num or solo[key(l)] >= 3) or num and solo[key(l)] >= 3)
    blocks = []                                           # ("page",) | ("head", text) | ("p", lines)
    for b in raw:
        while b and running(b[0]): blocks.append(("page",)); b = b[1:]
        tail = False
        while b and running(b[-1]) and len(b) > 1: b = b[:-1]; tail = True
        if b and (HEAD.search(b[0]) or PARTS and PARTS.search(b[0])): blocks.append(("head", b[0])); b = b[1:]
        if b: blocks.append(("p", b))
        if tail: blocks.append(("page",))
    out = []; i = 0
    while i < len(blocks):
        b = blocks[i]
        if b[0] == "p" and note(b[1]):          # footnote: a marked block with only marked blocks (or its own tail) before the page ends
            j = i
            while j < len(blocks) and blocks[j][0] == "p" and (j == i or note(blocks[j][1]) or j - i < 3 and len(blocks[j][1]) < 4): j += 1
            if j == len(blocks) or blocks[j][0] in ("page", "head"): i = j; continue
        out.append(b); i += 1
    PART = re.compile(o["part"]) if o.get("part") else None
    if o.get("first"): out.insert(0, ("head", "I."))
    res = []; page = False; n = 0; part = 0; title = False
    def argument(s):
        if len(res) > 2 and res[-1][0] == "up" and res[-3] == (8, "Summary"): res[-2] = ("p", res[-2][1] + " " + s)
        else: res.extend([(8, "Summary"), ("p", s), ("up", "")])
    upper = lambda x: sum(c.isupper() for c in x) / max(1, sum(c.isalpha() for c in x))
    for b in out:
        if b[0] == "page": page = True; continue
        if b[0] == "head" and b[1].startswith("§§"):
            q = b[1][2:].split(" > "); 
            if len(q) > 1 and q[0] != part: part = q[0]; res.append((1, part))
            res.append((2, q[-1])); title = False; page = False
            k = re.match(r"(?:[A-Z][a-z]+ )?([IVXLC]+)\.", q[-1]); n = unroman(k.group(1)) if k else n; continue
        if b[0] == "head":
            if o.get("headx") and re.search(o["headx"], b[1]): res.append((1, b[1])); title = False; page = False; continue
            if PART and PART.search(b[1]):
                part += 1; n = 0 if not o.get("run_on") else n
                res.append((1, o["parts"][part - 1] if o.get("parts") and part <= len(o["parts"]) else b[1])); title = False
            else:
                k = re.search(r"\b([IVXLClHJj1 ]+)[.,'’\d*]*\W*$", b[1]); k = k and re.sub(r"[^IVXLC]", "", k.group(1).replace("H", "II").replace("l", "I").replace("1", "I").replace("J", "I"))
                k = unroman(k) if k else 0
                if o.get("name") and n + 1 < k <= n + 4 and roman(k) == re.sub(r".*[^IVXLC]([IVXLC]+)\W*$", r"\1", " " + b[1]): print("   heading not found before", b[1], "(expected", str(n + 1) + ")"); n = k - 1
                n += 1; h = o["name"].format(n=n, r=roman(n)) if o.get("name") else b[1]
                tt = toc.get((max(part - 1, 0) if isinstance(part, int) else 0, n)) or (o["titles"][n - 1] if o.get("titles") and n <= len(o["titles"]) else None); res.append((2, h + ". " + tt if tt else h)); title = "skip" if o.get("titled") == "skip" else 0 if tt or o.get("titled") == "no" else True
            page = False; continue
        s = join([re.sub(r"\s*\^", "", x) for x in b[1]], V)
        s = re.sub(r"(?<=[A-Za-z][.,;:!?])\d{1,2}(?=\s|$)|(?<=[a-z])\d{1,2}(?=[\s,.;:])|(?<=[a-z.,;:!?\"”])\s?[*†‡§]+", "", s)
        u, k = unknown(s, V); low = sum(c.islower() for c in s)
        if title == "skip":
            if len(s.split()) < 45 and (upper(s) > .55 or k and len(u) / k > .22 or not k or not ends(s) and len(s.split()) < 14): continue
            title = False if not o.get("dropcap") else "cap"
        if (k and len(u) / k > o.get("foreign", .45) or not k and len(s) < 25 and not re.search(r"[A-Za-z]{3}", s)) and not (o.get("real") and re.search(o["real"], s)):
            if os.environ.get("DROPPED"): print("   DROPPED", s[:200])
            page = True; continue    # Latin, or an ornament read as letters
        s = fix_line(re.sub(r"\s+([,;:.!?])", r"\1", s), V); s = re.sub(r"\s?—\s?", "—", s)
        s = re.sub(r"(?<=\w)' (?=s\b)", "'", s)
        if o.get("summary") and len(res) > 2 and res[-1][0] == "up" and re.search(r"[A-Za-z,]$", res[-2][1]) and len(s.split()) < 15: argument(s); continue      # its last line
        if o.get("summary") and title != True and res and res[-1][0] == 2 and len(s.split()) < 60 and upper(s) < .55:      # the editor's summary under the heading, known from the table of contents
            k = re.sub(r"[^a-z]", "", s.lower())
            if len(k) > 11 and all(any(x[i:i + 12] in front for i in range(max(1, len(x) - 11))) for x in (k[:26], k[-22:])): res += [(8, "Summary"), ("p", s), ("up", "")]; continue
        if title or o.get("dropcap") and res and res[-1][0] == 2:                                       # the chapter's title follows its number
            if title != "cap" and upper(s) > .55 and len(s.split()) < 60 or o.get("titled") == "p" and title == True and len(s.split()) < 45:
                j = max(j for j, b in enumerate(res) if b[0] == 2); res[j] = (2, res[j][1] + (" " if title == 2 else ". ") + re.sub(r"\W*\d*\W*$", "", s)); title = 2; continue
            if o.get("arg") and re.match(r"\S{1,2}[.,] ", s) and re.search(r" 2[.,] ", s) and len(s.split()) < 140 and not re.search(r"[.?!'] [i1Il][.,]\s[A-Z' ]*[A-Z]{2,}", s): argument(s); continue
            if o.get("arg"):                               # an editor's summary, set small before the first words, stands by itself below the chapter
                m = re.search(r"(?:^|\s)[i1Il][.,]\s(?=[A-Z]+[ '’][A-Z]*[A-Z]{2,})", s)
                if m:
                    if m.start() > 0: argument(s[:m.start()])
                    s = s[m.end():]
            s = re.sub(r"^((?:[A-Z]['’]?)+)(?: ([A-Z]{2,}))?(?=[ ,])", lambda m: (m.group(1)[0] + m.group(1)[1:].lower() if len(m.group(1)) > 1 else m.group(1)) + (" " + m.group(2).lower() if m.group(2) else ""), s) if not o.get("dropcap") and re.match(r"[A-Z'’]{3,}|[A-Z] [A-Z]{2,}", s) else s
            if o.get("dropcap"): s = dropcap(s, V)
            title = False
        prev = res[-1] if res and res[-1][0] == "p" else None
        if prev and (not ends(prev[1]) or re.match(r"[a-z]", s)) and (page or re.match(r"[a-z]", s)) and len(prev[1].split()) > 7: res[-1] = ("p", join([prev[1], s], V))
        else: res.append(("p", s))
        page = False
    res = [(k, quotes(x) if k == "p" else x) for k, x in res]
    res = [(k, x.replace("¶", "\\n") if k == "p" else x) for k, x in res]
    for a, b in FAULTS: res = [(k, re.sub(a, b, x) if k == "p" else x) for k, x in res]
    for a, b in o.get("fix", []):                         # checked by hand against the page
        res = [(k, re.sub(a, b, x)) for k, x in res]
    return res

FAULTS = [                                                 # misreadings that recur in every scan and can mean nothing else
    (r"\bill\.(?= ?\d)", "iii."), (r"\bseternam\b", "aeternam"), (r"\beritics\b", "critics"), (r"\bsnb-?tracts\b", "subtracts"), (r"\bby-the\b", "by the"), (r"\bdemons—who-are\b", "demons—who are"), (r"\b([Ii]n|no more) hen(?=[;.,])", r"\1 hell"),
    (r"(?<=[a-z,;:.] )[|_~■^»«](?= [\w\"'])", ""), (r"  +", " "), (r" [|_~■•^]+$", ""),
    (r"(?<=[.,;:!?\"”]) ?[*†‡§](?=\s|$)", ""), (r"(?<=['’]) [*†‡§](?=\s|$)", ""), (r"(?<=[a-z]) \* (?=[a-z])", " "),
    (r"\bot (?=(the|God|his|His|our|a|all|this|that|these|those|itself|their|it|sin|Christ|Him|him)\b)", "of "), (r"\biu\b", "in"), (r"\bihe\b|\btlie\b", "the"), (r"\boi (?=[a-zA-Z])", "of "),
    (r"\bWTien\b", "When"), (r"\bOGod\b", "O God"), (r"(?<=[a-z]) aud (?=[a-z])", " and "), (r"(?<=[.!?] )Tn (?=[a-z])|^Tn (?=[a-z])", "In "), (r"(?<=[.!?] )Lt (?=[a-z])|^Lt (?=[a-z])", "It "),
    (r"(?<=[a-z]) 1(?=[\"'”’]|$|\.\.)", "!"),
    (r"(?<!\bas)(?<!\bthan)(?<!\bwhom)(?<!\bthat)(?<!\bwhich)(?<!\bbut)(?<!\band)(?<!\bnot)(?<!\bam)(?<!\bdo)(?<!\bdid)(?<!\bwhen)(?<!\bif)(?<!\bhow)(?<!\bcan)(?<!\bwhat)(?<!\bis)(?<!\bis it)(?<=[a-z]) I(?=[\"'”’]|$|\.\.)", "!"),
]

def dropcap(s, V):
    """An ornamental first letter that the scan set apart or lost: "ROM Easter" is "From Easter", "D istrust" is "Distrust"."""
    s = re.sub(r"^\W+(?=[A-Z])", "", s)
    for a, b in (("T is", "It is"), ("F we", "If we"), ("F you", "If you"), ("T has", "It has")):
        if s.startswith(a + " "): return b + s[len(a):]
    m = re.match(r"([A-Z]) ([a-z]+|[A-Z]+)(?![A-Za-z])", s)
    if m:
        w = (m.group(1) + m.group(2)).lower()
        if m.group(1) not in "AIO" or V[w] > 5 * V[m.group(2).lower()]: return m.group(1) + m.group(2).lower() + s[m.end():]
    m = re.match(r"([A-Z]{2,12})(?=[ ,'])", s)
    if not m: return s
    w = m.group(1).lower()
    if V[w] > 200 and w not in ("he", "hen", "et", "ow", "is", "ho", "here", "en"): return s[0] + w[1:] + s[m.end():]
    c = max("abcdefghijklmnopqrstuvwxyz", key=lambda x: V[x + w])
    if V[c + w] > 20 and V[c + w] > V[w]: return c.upper() + w + s[m.end():]
    return s

def unroman(r):
    v = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100}; t = 0
    for a, b in zip(r, r[1:] + "I"): t += -v[a] if v[a] < v[b] and b else v[a]
    return t

def roman(n):
    out = ""
    for v, d in ((100, "C"), (90, "XC"), (50, "L"), (40, "XL"), (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")):
        while n >= v: out += d; n -= v
    return out

def quotes(s):                                          # the scans put a space inside quotation marks
    s = re.sub(r"(?<=[a-z.,;!?]) ?\b99\b(?=[\s.,;]|$)", '"', s); s = re.sub(r"([“‘]) +", r"\1", s); s = re.sub(r" +([”])", r"\1", s)
    out = ""; k = 0
    for i, c in enumerate(s):
        if c == '"': k += 1
        elif c == " " and i and s[i - 1] == '"' and k % 2 and (i == 1 or s[i - 2] in " (—"): continue
        out += c
    return out

def unknown(s, V):                                       # share of words no proofread book knows; names are left out
    w = [x for x in WORD.findall(s) if len(x) > 2 and not x[0].isupper()]
    return [x for x in w if V[x.lower()] < 2], len(w)

def ccel_blocks(path, tidy, norm):
    soup = BeautifulSoup(open(path, "rb").read(), "lxml-xml")
    for el in soup.find_all(["note", "pb", "ThML.head", "index", "table", "img", "style"]): el.decompose()
    out = []
    def text(el):
        for br in el.find_all("br"): br.replace_with("\u2028")
        ls = [norm(re.sub(r"\s+", " ", x)) for x in el.get_text().split("\u2028")]; return [x for x in ls if x]
    def walk(el, lv, titled):
        for c in el.find_all(True, recursive=False):
            m = re.fullmatch(r"div(\d)", c.name)
            if m:
                h = tidy(c.get("title") or "")
                if h: out.append((int(m.group(1)), h))
                walk(c, int(m.group(1)), bool(h))
            elif re.fullmatch(r"h[1-6]", c.name):
                h = tidy(" ".join(text(c)))
                if h and not titled: out.append((lv + .5, h))
            elif c.name in ("p", "l", "argument", "attr"):
                ls = text(c)
                if ls and c.get("class") == "def" and out and out[-1][0] == "p": out[-1] = ("p", out[-1][1] + ": " + " ".join(ls)); continue
                if ls: out.append(("p", ("\\n" if len(ls) > 2 and sum(map(len, ls)) / len(ls) < 62 else " ").join(ls)))
            elif c.name == "glossary":
                for q in c.find_all("term"):
                    d = q.find_next_sibling(True)
                    if d is not None and d.name == "def": out.append(("p", " ".join(text(q)) + ": " + " ".join(text(d)).rstrip(" .") + "."))
            elif c.name in ("verse", "lg"):
                ls = [" ".join(text(x)) for x in c.find_all("l")] or text(c)
                if ls: out.append(("p", "\\n".join(x for x in ls if x)))
            else: walk(c, lv, titled)
    b = soup.find("ThML.body") or soup; walk(b, 0, False)
    return out
