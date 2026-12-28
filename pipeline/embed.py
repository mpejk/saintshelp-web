#!/usr/bin/env python3
"""Compute one vector per passage. Vectors are cached by text, so adding a book only embeds that book.

    node site/dump.mjs > passages.jsonl
    python3 pipeline/embed.py MODEL_DIR passages.jsonl CACHE.npz OUT.npy
"""
import hashlib, json, re, sys, time, numpy as np, onnxruntime as ort
from tokenizers import Tokenizer
mdir, inp, cache, out = sys.argv[1:5]
cfg = json.load(open(mdir + "/embed.json"))        # {"pool": "mean"|"cls", "query": "...", "max": 256}
tok = Tokenizer.from_file(mdir + "/tokenizer.json"); tok.no_padding(); tok.enable_truncation(cfg.get("max", 256))
so = ort.SessionOptions(); so.intra_op_num_threads = 4
s = ort.InferenceSession(mdir + "/model.onnx", so, providers=["CPUExecutionProvider"]); names = {i.name for i in s.get_inputs()}

def embed(texts):
    e = tok.encode_batch(texts); e = [[t for t, a in zip(x.ids, x.attention_mask) if a] for x in e]; L = max(map(len, e))
    ids = np.zeros((len(e), L), np.int64); m = np.zeros_like(ids)
    for i, x in enumerate(e): ids[i, :len(x)] = x; m[i, :len(x)] = 1
    f = {"input_ids": ids, "attention_mask": m}
    if "token_type_ids" in names: f["token_type_ids"] = np.zeros_like(ids)
    h = s.run(None, f)[0]
    v = h[:, 0] if cfg["pool"] == "cls" else (h * m[..., None]).sum(1) / m.sum(1, keepdims=True)
    return v / np.linalg.norm(v, axis=1, keepdims=True)

def heading(h):                                     # headings carry meaning ("Of Patience"); bare numbers do not
    h = re.sub(r"\b(book|chapter|chap|homily|sermon|letter|epistle|lecture|part|lesson|section|psalm|discourse|tractate)\b\.?\s*[ivxlcdm\d]*\b\.?", " ", h, flags=re.I)
    return " ".join(re.sub(r"[\s,.:]+", " ", h).split()[:14])

if __name__ == "__main__":
    rows = [json.loads(l) for l in open(inp, encoding="utf8")]
    txt = [(heading(r["h"]) + ": " if len(heading(r["h"])) > 3 else "") + r["t"] for r in rows]
    key = [hashlib.sha1(t.encode()).hexdigest()[:20] for t in txt]
    try: z = np.load(cache); have = dict(zip(z["k"].tolist(), z["v"]))
    except FileNotFoundError: have = {}
    todo = sorted({k: t for k, t in zip(key, txt) if k not in have}.items(), key=lambda x: len(x[1]))
    print(len(rows), "passages,", len(todo), "to embed", flush=True); t0 = time.time(); B = 32
    def save(): np.savez(cache, k=np.array(list(have)), v=np.array(list(have.values()), np.float16))
    for i in range(0, len(todo), B):
        b = todo[i:i + B]
        for (k, _), v in zip(b, embed([x[1] for x in b])): have[k] = v.astype(np.float16)
        if i // B % 400 == 0: print(i, round(time.time() - t0), "s", flush=True)
        if i // B % 1200 == 1199: save()
    save(); np.save(out, np.stack([have[k] for k in key])); print("done", round(time.time() - t0), "s")
