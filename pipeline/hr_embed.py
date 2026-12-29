#!/usr/bin/env python3
"""Compute one vector per Croatian passage with the full model (see embed.py). Vectors are cached by text, so only new or changed passages are computed.

    EDITION=hr node site/dump.mjs > passages.jsonl
    python3 pipeline/hr_embed.py MODEL_FOLDER passages.jsonl CACHE.npz OUT.npy RAW

Passages that are never shown (hr_pack.py) are not computed: their row is zero.

The words are cut with data/hr/vocab.txt, exactly as in the browser (run hr_model.py first). THREADS=n limits the processor cores, half of them by default."""
import hashlib, json, os, re, sys, time
import numpy as np, onnxruntime as ort
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hr_model import OUT, tokenizer

def heading(h):                                     # "Glava IV. O poniznosti" → "O poniznosti"; only the last heading that says something
    for x in reversed(re.split(r" > |, (?=[A-ZČĆŠŽĐ]|\d+\. )", h)):
        x = re.sub(r"\b(knjiga|dio|diel|glava|poglav[lj]+e|članak|svezak|razmišljanje|propovijed|pouka|dan|točka|odsjek|psalam|broj)\b\.?\s*([ivxlcdm\d]+\b\.?|(prv|drug|treć|četvrt|pet|šest|sedm|osm|devet|deset)\w*\.?)?", " ", x, flags=re.I)
        x = re.sub(r"^[\s.,:;–—-]*([IVXLCDM]+|\d+)\b\.?", " ", x); x = " ".join(re.sub(r"[\s,.:;]+", " ", x).split()[:14])
        if len(x) > 3: return x + ": "
    return ""

def mean():                                         # what all questions have in common, from data/hr/model.bin
    b = open(OUT + "/model.bin", "rb").read(); n = int.from_bytes(b[:4], "little"); t = next(t for t in json.loads(b[4:4 + n])["tensors"] if t["n"] == "mean")
    return np.frombuffer(b, np.float16, t["s"][0], 4 + n + t["o"]).astype(np.float32)

class Model:
    def __init__(s, mdir, threads=0):
        threads = threads or int(os.environ.get("THREADS", max(1, (os.cpu_count() or 2) // 2)))
        s.cfg = json.load(open(mdir + "/embed.json")); s.tok, s.num = tokenizer(mdir); s.tok.enable_truncation(s.cfg.get("max", 384))
        so = ort.SessionOptions(); so.intra_op_num_threads = threads
        s.run = ort.InferenceSession(mdir + "/model.onnx", so, providers=["CPUExecutionProvider"]); s.names = {i.name for i in s.run.get_inputs()}
    def embed(s, texts, before="passage", B=16):          # "query" or "passage": the word this model wants in front
        o = sorted(range(len(texts)), key=lambda i: len(texts[i])); v = np.concatenate([s.batch([texts[j] for j in o[i:i + B]], before) for i in range(0, len(o), B)])
        out = np.empty_like(v); out[o] = v; return out
    def question(s, texts):                              # the same vectors as embed() in site/src/embedder.js
        v = s.embed(texts, "query") - mean(); return v / np.linalg.norm(v, axis=1, keepdims=True)
    def batch(s, texts, before):
        e = [s.num[x.ids] for x in s.tok.encode_batch([s.cfg[before] + " ".join(t.split()) for t in texts])]
        if before == "query": e = [x if len(x) < 65 else [*x[:63], x[-1]] for x in e]      # the browser reads no more
        L = max(map(len, e))
        ids = np.zeros((len(e), L), np.int64); m = np.zeros_like(ids)
        for i, x in enumerate(e): ids[i, :len(x)] = x; m[i, :len(x)] = 1
        f = {"input_ids": ids, "attention_mask": m}
        if "token_type_ids" in s.names: f["token_type_ids"] = np.zeros_like(ids)
        h = s.run.run(None, f)[0]; v = h[:, 0] if s.cfg["pool"] == "cls" else (h * m[..., None]).sum(1) / m.sum(1, keepdims=True)
        return v / np.linalg.norm(v, axis=1, keepdims=True)

if __name__ == "__main__":
    mdir, inp, cache, out, raw = sys.argv[1:6]; M = Model(mdir)
    rows = [json.loads(l) for l in open(inp, encoding="utf8")]; txt = [heading(r["h"]) + r["t"] for r in rows]
    key = [hashlib.sha1((M.cfg["name"] + t).encode()).hexdigest()[:20] for t in txt]
    try: z = np.load(cache); have = dict(zip(z["k"].tolist(), z["v"]))
    except FileNotFoundError: have = {}
    from hr_pack import hidden; hide, _ = hidden(rows, raw)
    todo = sorted({k: t for k, t, x in zip(key, txt, hide) if not x and k not in have}.items(), key=lambda x: len(x[1])); B = 16
    print(len(rows), "passages,", len(todo), "to embed", flush=True); t0 = last = time.time()
    def save(): np.savez(cache + ".new.npz", k=np.array(list(have)), v=np.array(list(have.values()), np.float16)); os.replace(cache + ".new.npz", cache)
    for i in range(0, len(todo), B):
        b = todo[i:i + B]
        for (k, _), v in zip(b, M.embed([x[1] for x in b])): have[k] = v.astype(np.float16)
        if time.time() - last > 120: save(); last = time.time(); print(i + len(b), "of", len(todo), round((i + len(b)) / (last - t0), 1), "per second", flush=True)
    save(); V = np.stack([have[k] if not x else np.zeros(384) for k, x in zip(key, hide)]).astype(np.float32); V -= V[~hide].mean(0); V[hide] = 0      # what all passages have in common (see hr_model.py)
    np.save(out, V / np.maximum(np.linalg.norm(V, axis=1, keepdims=True), 1e-9)); s = time.time() - t0; print("done", round(s), "s,", round(len(todo) / max(s, .1), 1), "passages per second")
