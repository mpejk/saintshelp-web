#!/usr/bin/env python3
"""Turn public-domain source files into the plain, readable texts in library/texts/.

    python3 pipeline/import_books.py RAW_DIR [slug ...]

RAW_DIR/pg/<id>.htm|.txt        Project Gutenberg files
RAW_DIR/ia/<id>.html            Internet Archive full text of a scanned book (see scans.py)
RAW_DIR/ccelx/<author>_<work>.xml  Christian Classics Ethereal Library
RAW_DIR/hcf/                    clone of HistoricalChristianFaith/Writings-Database

Only layout is changed: hard line wraps, page numbers, footnotes and editors' notes go; words are never altered,
except the transcription faults listed one by one in corrections.py.
Output format: "# Heading > Sub-heading" starts a section; each following line is one paragraph;
" / " is never used - a line break inside verse is written as the two characters backslash-n.
"""
import html, json, os, re, sys, unicodedata
from bs4 import BeautifulSoup, NavigableString, Comment
sys.path.insert(0, os.path.dirname(__file__))
from sources import BOOKS
from overrides import OV
import scans, corrections

ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT = os.path.join(ROOT, "library", "texts")
HEADINGS = json.load(open(os.path.join(os.path.dirname(__file__), "headings.json"), encoding="utf8"))    # misread headings, corrected by hand against the scan

# A file carrying any of these is a modern or machine-made text, not a public-domain edition.
REJECT = re.compile(r"chat\s?gpt|gpt-\d|the below translation|(latin|greek|syriac|coptic|armenian) source:|no public-domain english|\bAI translation", re.I)
JUNK = re.compile(r"^(table of )?contents?\b|^(general )?index\b|transcriber|^foot-?notes?:?$|^notes?:?\.?$|errata|corrigenda|list of (the )?illustrations|^illustrations|publisher|advertisement|project gutenberg|full license|imprimatur|approbation|^dedication|^bibliograph|by the same author|e-text prepared|^introduct|^preface|translator.s (note|preface)|editor.s (note|preface)|^prefatory|^glossary|^declaration", re.I)

def norm(s):
    s = re.sub(r"</?(i|b|em|sup|a)\b[^>]*>", "", html.unescape(s)).replace("&eumlaut;", "e").replace("elo-eumlaut;", "eloe").replace("&oelig;", "œ")
    s = re.sub(r"(?<=[a-z])Ã(?=[a-z])", "", s)
    s = unicodedata.normalize("NFC", s).replace("\u00ad", "").replace("\ufeff", "").replace("\u200b", "")
    s = s.replace("\xa0", " ").replace("ﬁ", "fi").replace("ﬂ", "fl")
    s = re.sub(r"\[(pg|page)\.? ?[ivxlc\d]+\]|\{\d+\}|\{[ivxlc]+\}", " ", s, flags=re.I)
    s = re.sub(r"\[(footnote|sidenote|illustration)[^\]]*\]", " ", s, flags=re.I)
    s = re.sub(r"\s*[\[{]transcriber'?s'? note[^\]}]*[\]}]", "", s, flags=re.I)
    s = re.sub(r"\s?\[\s?(\d{1,4}|[A-Z]|\*|†|‡)\s?\]", "", s)
    s = re.sub(r"\[\d{1,3}\.\]\s*", "", s).replace("{}", "").replace("[]", "")
    s = re.sub(r"-{2,}", "—", s)
    s = re.sub(r"[ \t\r\f]+", " ", s)
    s = re.sub(r" +([,;:.!?])", r"\1", s)
    return s.strip()

def unmark(s):                      # plain-text italics/bold markers
    s = re.sub(r"(?<![A-Za-z0-9])_([^_]+?)_(?![A-Za-z0-9])", r"\1", s)
    s = re.sub(r"(?<!\w)=([^=]+?)=(?!\w)", r"\1", s)
    return s.replace("_", "").replace("~", "")

def tidy_heading(s):
    s = re.sub(r"\s+", " ", unmark(norm(s))).strip(" .*—-:[]")
    s = re.sub(r"\s*\bArgument\s?[.:]?[—-].*$", "", s) if len(s) > 60 else s     # editor's summaries in the ANF series
    s = re.sub(r"\.\s?[-—]\s?", ". ", s); s = re.sub(r"\ba\.d\b\.?", "A.D.", s)
    letters = [c for c in s if c.isalpha()]
    if letters and sum(c.isupper() for c in letters) / len(letters) > .8:
        small = {"of","the","and","in","to","a","on","for","with","by","from","at","an","or","is","that","his","her","as","be","we","are","not"}
        rom = re.compile(r"^[ivxlcdm]+[.,:;]?$", re.I)
        def w(i, x):
            core = x.strip(".,:;!?\"'“”‘’()")
            if rom.match(core) and core.lower() not in {"i","mild","dim","mix","civil","did","di","mi","vim"} or core in {"I", "O"} or re.fullmatch(r"([A-Za-z]\.)+[A-Za-z]", core): return x.upper()
            if i and core.lower() in small: return x.lower()
            return re.sub(r"[A-Za-zÀ-ÿ]", lambda m: m.group().upper(), x.lower(), count=1)
        ws = s.split(" "); s = " ".join(w(i and not re.search(r"[.:]$", ws[i - 1]), x) for i, x in enumerate(ws))
    return s

# ---------------------------------------------------------------- block streams
NOTECLS = re.compile(r"page(num|no|number)|^pb$|pagebreak|foot|^fn|note(?!d)|sidenote|caption|fig|illus|toc|^tn|linenum|lineno|covernote|tnote|transnote", re.I)

def html_blocks(path):
    raw = open(path, "rb").read()
    try: t = raw.decode("utf8")
    except UnicodeDecodeError: t = raw.decode("cp1252", "replace")
    m = re.search(r"\*\*\* ?START OF[^*]*\*\*\*", t); n = re.search(r"\*\*\* ?END OF|End of (the )?Project Gutenberg", t, re.I)
    if n: t = t[:n.start()]
    soup = BeautifulSoup(t, "lxml")
    if m:
        for el in soup.find_all(["pre", "section"]):
            if "START OF" in el.get_text() and len(el.get_text()) < 6000: el.decompose()
    for c in soup.find_all(string=lambda x: isinstance(x, Comment)): c.extract()
    for el in soup.find_all(["style", "script", "head", "table", "img", "hr"]): el.decompose()
    for el in soup.find_all(True):
        if el.decomposed or el.name in ("html", "body"): continue
        cl = " ".join(el.get("class") or [])
        if cl and any(NOTECLS.search(c) for c in cl.split()) and el.name not in ("h1", "h2", "h3", "h4"):
            if len(el.get_text()) < 4000: el.decompose()
    for a in soup.find_all("a", attrs={"name": True}):
        if a.decomposed: continue
        if re.fullmatch(r"\w*note\d+", a["name"]) and re.fullmatch(r"\d+", a.get_text().strip()):      # the footnote itself
            p = a.find_parent("p"); p.decompose() if p and p.get_text().strip().startswith(a.get_text().strip()) else None
        elif re.fullmatch(r"\w*\d+\.\d+", a["name"]): a.unwrap()                                          # the author's paragraph number
    for a in soup.find_all(["a", "sup"]):
        if not a.decomposed and re.fullmatch(r"\s*[\[(]?\s*(\d{1,4}|[a-z*†‡§]|note \d+)\s*[\])]?\s*", a.get_text() or "", re.I) and a.get_text().strip().upper() not in ("I","A","O"): a.decompose()
    for br in soup.find_all("br"): br.replace_with("\u2028")
    out = []
    BLOCK = {"p","div","blockquote","ul","ol","li","pre","section","article","center","dl","dd","dt","h1","h2","h3","h4","h5","h6"}
    def leaf(el): return not any(getattr(c, "name", None) in BLOCK for c in el.descendants)
    def stanza(el):
        cl = " ".join(el.get("class") or [])
        return el.name == "div" and re.search(r"stanza|poem|poetry|verse", cl, re.I) and all((getattr(c,"name",None) not in BLOCK) or len(c.get_text()) < 160 for c in el.children)
    def emit(txt):
        lines = [norm(re.sub(r"\s+", " ", x)) for x in txt.split("\u2028")]; lines = [x for x in lines if x]
        if not lines: return
        verse = len(lines) > 2 and sum(map(len, lines)) / len(lines) < 62
        out.append(("p", ("\\n" if verse else " ").join(lines)))
    def walk(el):
        buf = ""
        for c in list(el.children):
            if isinstance(c, NavigableString): buf += str(c); continue
            if c.name in BLOCK:
                if buf.strip(): emit(buf)
                buf = ""
                if re.fullmatch(r"h[1-6]", c.name):
                    out.append((int(c.name[1]), tidy_heading(c.get_text(" ").replace("\u2028", " "))))
                elif c.name == "p" and re.search(r"chapter|heading", " ".join(c.get("class") or []), re.I): out.append((3, tidy_heading(c.get_text(" ").replace("\u2028", " "))))
                elif leaf(c): emit(c.get_text())
                elif stanza(c):
                    ls = [norm(re.sub(r"\s+", " ", x.get_text())) for x in c.find_all(["div","p","span"]) if not x.find(["div","p"])]
                    ls = [x for x in ls if x]
                    if ls: out.append(("p", "\\n".join(ls)))
                else: walk(c)
            else: buf += c.get_text()
        if buf.strip(): emit(buf)
    walk(soup.body or soup)
    return out

HEADRE = re.compile(r"^(book|part|chapter|chap\.?|sermon|letter|lesson|section|meditation|conference|treatise|[ivxlc]+\.?$|§)", re.I)
def text_blocks(path):
    raw = open(path, "rb").read()
    try: t = raw.decode("utf8")
    except UnicodeDecodeError: t = raw.decode("cp1252", "replace")
    t = t.replace("\r", "")
    m = re.search(r"\*\*\* ?START OF.*?\*\*\*", t, re.S); n = re.search(r"\*\*\* ?END OF|^End of (the )?(Project )?Gutenberg", t, re.I | re.M)
    if m and n: t = t[m.end():n.start()]
    out = []
    for m in re.finditer(r"(\n*)((?:[^\n]+\n?)+)", t):
        gap, blk = len(m.group(1)), m.group(2).rstrip("\n")
        lines = blk.split("\n"); flat = " ".join(x.strip() for x in lines).strip()
        if not flat or re.fullmatch(r"[\s*_.\-–—]+", flat): continue
        if re.match(r"\s*\[?(footnote|\d{1,3}\]|\*)", flat, re.I) and re.match(r"\s*(\[|footnote)", flat, re.I): continue
        up = sum(c.isupper() for c in flat) / max(1, sum(c.isalpha() for c in flat))
        head = (len(lines) <= 4 and len(flat) < 200 and re.match(r"(CHAPTER|LESSON) [IVXLC\d]+\b", flat)) or len(lines) <= 4 and len(flat) < 200 and ((gap >= 2 and (up > .75 or HEADRE.match(flat))) or (gap >= 3 and len(flat) < 110 and not re.search(r"[,;]$", flat)))
        if head:
            lvl = 2 if re.match(r"\W*(book|part)\b", flat, re.I) else 3
            out.append((lvl, tidy_heading(flat))); continue
        ind = [len(x) - len(x.lstrip()) for x in lines]
        verse = len(lines) > 2 and max(len(x.strip()) for x in lines) < 60 and (min(ind) >= 2 or len(set(ind)) > 2)
        txt = unmark(norm("\\n".join(x.strip() for x in lines) if verse else flat))
        if txt: out.append(("p", txt))
    return out

def natural(s): return [int(x) if x.isdigit() else x.lower() for x in re.split(r"(\d+)", s)]

def hcf_files(raw, paths, o):
    for p in paths:
        q = os.path.join(raw, "hcf", p)
        if os.path.isfile(q): yield p, q; continue
        fs = []
        for d, sub, ff in os.walk(q):
            if "Pseudo" in d or (o.get("recursive") == 0 and d != q): continue
            fs += [os.path.join(d, f) for f in ff if f.endswith((".html", ".htm")) and "_v2" not in f]
        fs.sort(key=lambda f: natural(os.path.relpath(f, q)))
        for f in fs: yield p, f

LEAD = re.compile(r"^(?:\s|<br\s*/?>|</?p[^>]*>)*<i>(.*?)</i>", re.S)
def lead(body, i, how):
    """The editor's line in italics between a chapter number and the text: the chapter's title ("title") or a summary ("drop")."""
    k, s = body[i]
    after = body[i + 1] if k != "t" and i + 1 < len(body) else None; before = body[i - 1] if k == "t" and i else None
    m = LEAD.match(after[1]) if after else None
    if m and how == "title":
        x = norm(re.sub(r"\s+", " ", re.sub("<[^>]+>", " ", m.group(1))))
        if 3 < len(x) < 220 and not x.endswith((" his", " the", " of")): return [(k, s.rstrip(" .") + ". " + corrections.words("", x, True))]
    m = LEAD.match(s) if before and before[0] != "t" else None
    if m and re.search(r"translat|public domain", m.group(1), re.I): m = None         # the source's credit line, dropped below
    return [(k, s[m.end():])] if m else [(k, s)]

def hcf_blocks(raw, paths, o, log):
    out = []; last = None
    for p, f in hcf_files(raw, paths, o):
        name = os.path.basename(f)
        if o.get("skip") and re.search(o["skip"], name, re.I): continue
        if o.get("only") and not re.search(o["only"], name): continue
        t = open(f, encoding="utf8", errors="replace").read()
        if REJECT.search(t): log.append(f"rejected {name}"); continue
        t = re.split(r'<section class="notes"|<section class=.notes', t)[0]
        t = re.sub(r"<sup>\s*<a[^>]*>.*?</a>\s*</sup>|<sup>.*?</sup>", "", t, flags=re.S)
        if o.get("dirpart") and p != last:
            out.append((1, tidy_heading(re.sub(r"\.html?$", "", p.split("/")[-1])))); last = p
        t = re.sub(r"Alternative Sources?:.*?(?=<h\d|<br|$)", "", t, flags=re.S)
        i = 0; body = []
        for m in re.finditer(r"<h([1-6])[^>]*>(.*?)</h\1>", t, re.S):
            body.append(("t", t[i:m.start()])); body.append((int(m.group(1)), m.group(2))); i = m.end()
        body.append(("t", t[i:]))
        if o.get("lead"): body = [x for i, x in enumerate(body) for x in lead(body, i, o["lead"])]
        for k, s in body:
            if k != "t":
                s = tidy_heading(re.sub("<[^>]+>", " ", s))
                if k == 1 and not o.get("h1part") and o.get("dirpart"): k = 2
                if len(s) > 260: s = ""          # a long editorial "Argument"
                s = re.sub(r"^Homily,?\s", "Homily ", s)
                if s: out.append((k, s))
                continue
            for para in re.split(r"(?:<br\s*/?>\s*){2,}|</?p[^>]*>|</?div[^>]*>|</?blockquote[^>]*>", s):
                lines = [norm(re.sub(r"\s+", " ", re.sub("<[^>]+>", "", x))) for x in re.split(r"<br\s*/?>", para)]
                lines = [x for x in lines if x]
                if not lines: continue
                if re.fullmatch(r"\s*<i>.*</i>\s*", para, re.S) and re.search(r"translat|public domain|Other English", para): continue
                if re.match(r"(Date:|\[AD \d|Translated by|Historical Introductions)", lines[0]): continue
                verse = len(lines) > 2 and sum(map(len, lines)) / len(lines) < 62
                out.append(("p", ("\\n" if verse else " ").join(lines)))
    return out

# ---------------------------------------------------------------- sections
def sections(blocks, o):
    stack, secs, prevhead, cur = {}, [], None, None
    for k, s in blocks:
        if k == "p":
            if stack and prevhead is not None:
                cur = [[stack[l] for l in sorted(stack)], []]; secs.append(cur)
            elif cur is None: cur = [["Opening"], []]; secs.append(cur)
            prevhead = None
            cur[1].append(s)
        else:
            if not s: continue
            if o.get("maxlevel") and k > o["maxlevel"]:
                if cur is not None and prevhead is None: cur[1].append(s)
                continue
            if prevhead == k and k in stack: stack[k] = stack[k] + ". " + s
            else:
                stack = {l: v for l, v in stack.items() if l < k}; stack[k] = s
            prevhead = k
    return secs

def clean(secs, o, title):
    out = []; started = not o.get("from")
    # a heading repeated above nearly every section is the book's own title: leave it out
    for _ in range(3):
        firsts = [p[0] for p, _ in secs if len(p) > 1]
        top = max(set(firsts), key=firsts.count) if firsts else None
        if top and firsts.count(top) >= .8 * len(secs): secs = [[p[1:] if len(p) > 1 and p[0] == top else p, x] for p, x in secs]
    if o.get("days"):
        new = []
        for path, paras in secs:
            for x in paras:
                if re.fullmatch(r"\d{1,2}", x): new.append([[path[-1] + " " + x], []])
                elif new: new[-1][1].append(x)
        secs = new
    for path, paras in secs:
        if o.get("sub"):
            for a, b in o["sub"]: path = [re.sub(a, b, x) for x in path]
            path = [x for x in path if x.strip()] or ["Text"]
        full = " > ".join(path)
        if path == ["Opening"] or re.match(r"(Produced|E-text prepared) by", full): continue
        if not started and re.search(o["from"], full): started = True
        if o.get("to") and started and re.search(o["to"], full): break
        if not started: continue
        keep = o.get("keep") and re.search(o["keep"], full)
        if not keep and any(JUNK.search(x) for x in path): continue
        if o.get("drop") and re.search(o["drop"], full): continue
        if o.get("catherine"):
            i = next((i for i, x in enumerate(paras) if x.startswith("In the Name of Jesus Christ")), None)
            if i is None: continue
            paras = paras[i:]
        if o.get("leadnote"):
            i = next((i for i, x in enumerate(paras[:6]) if re.match(r"1\. ", x)), None)
            if i is not None: paras = paras[i:]
            elif len(paras) > 1: paras = paras[1:]
            else: continue
        if o.get("firsthalf") and len(paras) > 1: paras = paras[:(len(paras) + 1) // 2]
        if o.get("titlepara") and len(paras) > 1 and len(paras[0]) < 140 and not re.match(r"\d+\.", paras[0]):
            path = path[:-1] + [path[-1] + ". " + tidy_heading(paras[0])]; paras = paras[1:]
        same = lambda a, b: re.sub(r"\W", "", a).lower() == re.sub(r"\W", "", b).lower()
        if len(paras) > 1 and any(same(paras[0], y) for y in (path[-1], re.sub(r"^(Chapter|Chap\.)? ?[\dIVXLC]+[.:]? ", "", path[-1]))): paras = paras[1:]    # the title, printed again
        if paras: paras = [re.sub(r"^([\"“']?)([A-Z]{2,})(?=[ ,][a-zA-Z])", lambda m: m.group(1) + (m.group(2) if re.fullmatch(r"[IVXLC]+|A", m.group(2)) else m.group(2).capitalize()), paras[0]) if re.search(r"[a-z]{3}", paras[0]) else paras[0]] + paras[1:]
        if o.get("start"):                   # the editor's introduction, before the numbered text
            i = max((i for i, x in enumerate(paras[:14]) if re.match(o["start"], x)), default=0); paras = paras[i:]
        if o.get("dropp"): paras = [x for x in paras if not re.search(o["dropp"], x)]
        drop1 = o.get("path_from", 0)
        path = path[drop1:] or path[-1:]
        if o.get("joinfrag"):
            j = []
            for x in paras:
                if j and not re.search(r"[.!?][\"”’']?$", j[-1]): j[-1] += " " + x
                elif j and len(j[-1]) < 420: j[-1] += " " + x
                else: j.append(x)
            paras = j
        else:                                # re-join paragraphs split by a page break
            j = []
            for x in paras:
                if j and re.match(r"[a-z]", x) and re.search(r"[a-z,;—-]$", j[-1]) and "\\n" not in x: j[-1] += " " + x
                else: j.append(x)
            paras = j
        paras = [p for p in paras if re.search(r"[A-Za-z]{2}", p)]
        if sum(len(p.split()) for p in paras) < o.get("min", 12): continue
        path = [x for x in path if x.lower() != title.lower()] or path
        if out and out[-1][0] == path: out[-1][1].extend(paras)
        else: out.append([path, paras])
    return out

LETTERS = r"^(Aleph|Beth|Ghimel|Daleth|He|Vau|Zain|Heth|Teth|Jod|Caph|Lamed|Mem|Nun|Samech|Ain|Phe|Sade|Coph|Res|Sin|Thau)\. "
def bible(path):
    t = open(path, "rb").read().decode("utf8").replace("\r", "")
    out = []
    parts = re.split(r"\n([1-4]? ?[A-Z][A-Za-z ]+? Chapter \d+)\n", t)
    for h, body in zip(parts[1::2], parts[2::2]):
        vs = []
        for blk in re.split(r"\n\s*\n", body):
            m = re.match(r"\s*(\d+):(\d+)\.\s+(.*)", blk, re.S)
            if m: vs.append((int(m.group(2)), norm(re.sub(r"\s+", " ", m.group(3)))))
        if h.strip().startswith("Lamentations"): vs = [(n, re.sub(LETTERS, "", x)) for n, x in vs]        # the Hebrew letters that number the verses
        m = re.match(r"(.*) Chapter (\d+)$", h.strip())
        if vs: out.append([[m.group(1), ("Psalm " if m.group(1) == "Psalms" else "Chapter ") + m.group(2)], [f"[{n}] {x}" for n, x in vs]])
    return out

SCANS = {k for k, v in BOOKS.items() if v[6][0] == "ia"}
def build(raw, slug, log):
    title, author, tr, year, written, shelf, src, o = BOOKS[slug]
    o = {**o, **OV.get(slug, {})}
    if o.get("bible"): return bible(os.path.join(raw, "pg", "1581.txt"))
    if src[0] == "ia": bl = scans.scan_blocks(os.path.join(raw, "ia", src[1] + ".html"), o, SCANS); bl = [(k, x if k == "p" else tidy_heading(x)) for k, x in bl]
    elif src[0] == "ccel": bl = scans.ccel_blocks(os.path.join(raw, "ccelx", src[1].replace("/", "_") + ".xml"), tidy_heading, norm)
    elif src[0] == "hcf": bl = hcf_blocks(raw, src[1], o, log)
    else:
        f = os.path.join(raw, "pg", str(src[1]))
        if o.get("txt") or not os.path.exists(f + ".htm"): bl = text_blocks(f + ".txt")
        else: bl = html_blocks(f + ".htm")
    if o.get("summa"): return summa(bl)
    if o.get("phead"):                                     # headings the source file marks up as ordinary paragraphs
        out = []
        for k, x in bl:
            m = k == "p" and len(x) < 160 and re.match(o["phead"], x)
            out.append((o.get("plevel", 3), tidy_heading(x)) if m else (k, x))
        bl = out
    return clean(sections(bl, o), o, title)

def summa(bl):
    """St. Thomas states the case against him first. Objections, answer and replies become separate sections, so that nobody can take an
    objection for his teaching; the search leaves the objections out."""
    out = []; q = art = None; nart = 0; names = "FIRST SECOND THIRD FOURTH FIFTH SIXTH SEVENTH EIGHTH NINTH TENTH ELEVENTH TWELFTH THIRTEENTH FOURTEENTH FIFTEENTH SIXTEENTH SEVENTEENTH".split()
    texts = [(k, re.sub(r"\s*_{5,}\s*$", "", x if isinstance(x, str) else "")) for k, x in bl]; part = None; wait = None
    def sec(*p): out.append([list(p), []])
    for k, x in texts:
        m = re.fullmatch(r"(?i)question (\d+)", x.strip(" ."))
        if m: q = "Question " + m.group(1); wait = "q"; art = None; continue
        if not q or not x: continue
        if wait == "q":
            q += ". " + tidy_heading(re.sub(r"\s*\(In .*", "", x)); wait = None; sec(q); continue
        m = re.match(r"(?i)(\w+) ARTICLE\b", x)
        if m and m.group(1).upper() in names and len(x) < 60: nart = names.index(m.group(1).upper()) + 1; wait = "a"; continue
        if wait == "a": art = f"Article {nart}. " + tidy_heading(x); wait = None; part = None; continue
        if k != "p": continue
        if art:
            new = "Objections" if re.match(r"Objection 1|Obj\. ?\d", x) else "St. Thomas’s answer" if re.match(r"_?(On the contrary|I answer that)", x) else "Replies to the objections" if re.match(r"_?Reply (Obj|to)", x) else part or "St. Thomas’s answer"
            if new != part: part = new; sec(q, art, new)
        elif not out: continue
        out[-1][1].append(x.replace("_", ""))
    return [x for x in out if x[1]]

def main():
    raw = sys.argv[1]; want = sys.argv[2:] or list(BOOKS)
    os.makedirs(OUT, exist_ok=True); tot = 0
    for slug in want:
        log = []
        try:
            secs = build(raw, slug, log)
            if slug not in SCANS: secs = corrections.correct(slug, secs, BOOKS[slug][6][0])
        except FileNotFoundError as e: print(f"!! {slug}: missing {e.filename}"); continue
        if slug == "aquinas-prayer":      # after each article the translator adds extracts from others (Augustine, Cajetan), and each question opens with a contents list: neither is St. Thomas here
            for x in secs:
                i = next((i for i, p in enumerate(x[1]) if re.match(r"(Cajetan|S\. (Augustine|Gregory|Thomas)) ?:", p)), len(x[1]))
                x[1][:] = [p for p in x[1][:i] if not re.match(r"[IVX]+\. .{8,200}\?", p)]
            secs = [x for x in secs if x[1]]
        fixes = HEADINGS.get(slug, {}); unused = set(fixes) - {" > ".join(path) for path, _ in secs}
        secs = [[fixes.get(" > ".join(path), " > ".join(path)).split(" > "), ps] for path, ps in secs]
        for x in sorted(unused): print(f"!! {slug}: headings.json entry matches nothing: {x}")
        n = sum(len(p.split()) for _, ps in secs for p in ps); tot += n
        with open(os.path.join(OUT, slug + ".txt"), "w", encoding="utf8") as fh:
            for path, ps in secs: fh.write("# " + " > ".join(path) + "\n" + "\n".join(ps) + "\n\n")
        print(f"{slug:36} {len(secs):5} sections {n:8} words", "; ".join(log[:3]) + (f" (+{len(log)-3})" if len(log) > 3 else ""))
    print("total words", tot)
if __name__ == "__main__": main()
