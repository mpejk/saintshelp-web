#!/usr/bin/env python3
"""Pack the model that understands Croatian (see pack_model.py for the format)   →  data/hr/model.bin, data/hr/vocab.txt

    python3 pipeline/hr_model.py MODEL_FOLDER RAW_FOLDER

MODEL_FOLDER holds model.onnx, tokenizer.json and embed.json {"name": "e5-small", "pool": "mean", "query": "query: ", "passage": "passage: ", "max": 384}.
The model is intfloat/multilingual-e5-small (MIT; its onnx/model.onnx): 12 layers, 384 numbers, 250,000 word pieces of a hundred languages.
Only the pieces that Croatian needs are kept: those in the books, in the word list of the spelling dictionary, in the everyday questions,
and every single letter, so that any word can still be spelled out.

vocab.txt   first line "unigram"; then one piece per line, the likeliest first, each followed by a space and how much its score
            (in thousandths) lies below the line before. The position in the list is the number of the piece in the model.
"mean" in model.bin: all vectors of this model point much the same way. Most (0.8) of what the everyday questions have in common is taken off
every question here, and what the passages have in common off every passage in hr_embed.py: better answers, and nonsense stays well below real questions."""
import collections, glob, json, os, re, struct, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); OUT = os.path.join(HERE, "../data/hr")
SPECIAL = ["<s>", "</s>", "<unk>"]                       # the first three lines
EVERYDAY = """Bok, ćao, zdravo! Hvala, molim, oprosti. Mobitel, internet, facebook, instagram, tiktok, youtube, videoigrice, pornografija, masturbacija, kontracepcija, pobačaj, razvod, rastava,
depresija, anksioznost, panika, stres, burnout, psihijatar, psiholog, terapija, samoubojstvo, ovisnost, kocka, kladionica, alkohol, droga, cigarete, dečko, cura, seks, homoseksualac, gej, trudna, trudnoća, posao, šef, kolega, kolegica,
plaća, kredit, dug, otkaz, fakultet, ispit, škola, svekrva, punica, susjed, bivši, bivša, prevara, prevario, prevarila, varanje, svađa, svađamo, nasilje, zlostavljanje, bolnica, rak, operacija, sprovod, umro, umrla, izgubila, izgubio, vjernik, ateist, nevjernica,
spavati, teretana, vježbati, dijeta, kava, auto, vikend, godišnji, stan, brak, vjenčanje, krizma, pričest, misa, svećenik, župnik, papa, Biblija, krunica, zavist, ljubomora, usamljenost, dosada, lijenost, škrtost, ogovaranje, laž, psovka"""

def tokenizer(mdir, vocab=os.path.join(OUT, "vocab.txt")):
    """The model's tokenizer, limited to the pieces of vocab.txt, and the number each piece has in the full model."""
    from tokenizers import Tokenizer
    j = json.load(open(mdir + "/tokenizer.json", encoding="utf8")); full = {p: i for i, (p, _) in enumerate(j["model"]["vocab"])}; keep, s = [], 0
    for l in open(vocab, encoding="utf8").read().split("\n")[1:]:
        p, _, d = l.rpartition(" "); s -= int(d); keep.append([p, s / 1000])
    j["model"].update(vocab=keep, unk_id=2); j["padding"] = j["truncation"] = None
    j["added_tokens"] = [{**a, "id": SPECIAL.index(a["content"])} for a in j["added_tokens"] if a["content"] in SPECIAL]
    for k, v in j["post_processor"]["special_tokens"].items(): v["ids"] = [SPECIAL.index(k)]
    return Tokenizer.from_str(json.dumps(j)), np.array([full[p] for p, _ in keep])

def choose(mdir, raw):
    from tokenizers import Tokenizer
    from hr_words import expand
    T = Tokenizer.from_file(mdir + "/tokenizer.json"); T.no_padding(); T.no_truncation()
    def count(lines):
        c = collections.Counter()
        for i in range(0, len(lines), 5000):
            for e in T.encode_batch(lines[i:i + 5000]): c.update(e.ids)
        return c
    read = lambda *p: [l for f in sorted(x for q in p for x in glob.glob(q)) for l in open(f, encoding="utf8") if len(l) > 3]
    scans, books = count(read(raw + "/hr/txt/*.txt")), count(read(HERE + "/../library/hr/texts/*.txt"))
    asked = count([x for l in read(HERE + "/../site/situations*.txt") for x in l.split("|")[1:4]] + [EVERYDAY, EVERYDAY.upper(), EVERYDAY.title()])
    forms = count(sorted(expand(raw + "/hr/dictionary")))
    need = {i for c, n in ((scans, 20), (books, 2), (asked, 1), (forms, 5)) for i, k in c.items() if k >= n}
    V = json.load(open(mdir + "/tokenizer.json", encoding="utf8"))["model"]["vocab"]
    for i, (p, _) in enumerate(V):                        # single letters, digits and signs, also at the start of a word
        q = p.lstrip("▁")
        if p == "▁" or len(q) == 1 and re.match(r"[\u0021-\u017f\u2010-\u203a€…]", q): need.add(i)
    need -= {i for i, (p, _) in enumerate(V) if p in SPECIAL + ["<pad>", "<mask>"]}
    print({"scans": len(scans), "books": len(books), "questions": len(asked), "word forms": len(forms), "kept": len(need)})
    return [(p, s) for p, s in sorted((V[i] for i in need), key=lambda x: -x[1])]

def questions(): return [x.strip() for f in sorted(glob.glob(HERE + "/../site/situations*.txt")) for l in open(f, encoding="utf8") if l.count("|") > 2 for x in l.split("|")[1].split(" / ")]

def pack(mdir, out, ids, mean=None, bits=8, ebits=4):
    import onnx
    from onnx import numpy_helper as nh
    m = onnx.load(mdir + "/model.onnx"); init = {i.name: nh.to_array(i) for i in m.graph.initializer}; prod = {n.output[0]: n for n in m.graph.node}; W = {}
    for n in m.graph.node:                                # the weights have lost their names: they belong to the bias that is added right after
        if n.op_type == "Add":
            b = next((x for x in n.input if x in init and x.endswith(".bias")), None); a = next((x for x in n.input if x in prod), None)
            if b and a and prod[a].op_type == "MatMul": W[b[:-5]] = init[next(x for x in prod[a].input if x in init)]
    get = lambda s: next(v for k, v in init.items() if k.endswith(s)); layers = 1 + max(int(k.split("layer.")[1].split(".")[0]) for k in W if "layer." in k)
    tensors, blob = [], bytearray()
    def add(name, a, bits=0):
        a = np.asarray(a, np.float32)
        if bits:
            f = a.reshape(-1, 32); mx = 127 if bits == 8 else 7; s = np.abs(f).max(1, keepdims=True) / mx; s[s == 0] = 1e-9
            v = np.clip(np.round(f / s), -mx, mx).astype(np.int8)
            if bits == 4: v = ((v[:, ::2] + 8) | ((v[:, 1::2] + 8) << 4)).astype(np.uint8)
            d = s.astype(np.float16).tobytes() + v.tobytes()
        else: d = a.astype(np.float16).tobytes()
        tensors.append({"n": name, "s": list(a.shape), "q": bits, "o": len(blob)}); blob.extend(d + b"\0" * (-len(d) % 4))
    E = get("word_embeddings.weight"); P = get("position_embeddings.weight"); P = P[2:130] if len(P) == 514 else P[:128]      # this family counts places from 2
    add("emb", E[ids], ebits); add("pos", P + get("token_type_embeddings.weight")[0])
    add("ln.w", get("embeddings.LayerNorm.weight")); add("ln.b", get("embeddings.LayerNorm.bias"))
    for l in range(layers):
        p = next(k for k in W if f"layer.{l}." in k).split(f"layer.{l}.")[0] + f"layer.{l}."
        for short, long in (("q", "attention.self.query"), ("k", "attention.self.key"), ("v", "attention.self.value"), ("o", "attention.output.dense"), ("f1", "intermediate.dense"), ("f2", "output.dense")):
            add(f"{l}.{short}.w", W[p + long].T, bits); add(f"{l}.{short}.b", init[p + long + ".bias"])
        for short, long in (("n1", "attention.output.LayerNorm"), ("n2", "output.LayerNorm")):
            add(f"{l}.{short}.w", init[p + long + ".weight"]); add(f"{l}.{short}.b", init[p + long + ".bias"])
    if mean is not None: add("mean", mean)
    cfg = json.load(open(mdir + "/embed.json"))
    h = json.dumps({"layers": layers, "dim": E.shape[1], "heads": E.shape[1] // 32, "pool": cfg["pool"], "query": cfg["query"], "tensors": tensors}).encode(); h += b" " * (-(len(h) + 4) % 4)
    open(out + "/model.bin", "wb").write(struct.pack("<I", len(h)) + h + blob)
    print("layers", layers, "pieces", len(ids), "size MB", round((len(h) + len(blob)) / 1e6, 1))

if __name__ == "__main__":
    mdir, raw = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); last, lines = 0, ["unigram"] + [s + " 0" for s in SPECIAL]
    for p, s in choose(mdir, raw): k = round(-s * 1000); lines.append(f"{p} {k - last}"); last = k
    open(OUT + "/vocab.txt", "w", encoding="utf8").write("\n".join(lines))
    from hr_embed import Model
    pack(mdir, OUT, tokenizer(mdir)[1], 0.8 * Model(mdir).embed(questions(), "query").mean(0))
