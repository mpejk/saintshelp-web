#!/usr/bin/env python3
"""Pack a small BERT-type embedding model (ONNX) into one compact file that site/src/embedder.js can run without any library.

    python3 pipeline/pack_model.py MODEL_DIR OUT_DIR [bits] [bits for the word table]

Weights become signed 8- or 4-bit integers with one scale per group of 32 values. Format: JSON header length (uint32), header, data.
"""
import json, re, struct, sys, os, numpy as np, onnx
from onnx import numpy_helper as nh
mdir, out, bits = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 8
ebits = int(sys.argv[4]) if len(sys.argv) > 4 else 4
m = onnx.load(mdir + "/model.onnx"); init = {i.name: nh.to_array(i) for i in m.graph.initializer}
# MatMul weights lose their names when exported: recover them from the bias that is added right after.
W = {}
prod = {n.output[0]: n for n in m.graph.node}
for n in m.graph.node:
    if n.op_type == "Add":
        b = next((x for x in n.input if x in init and x.endswith(".bias")), None); a = next((x for x in n.input if x in prod), None)
        if b and a and prod[a].op_type == "MatMul":
            w = next(x for x in prod[a].input if x in init); W[b[:-5]] = init[w]          # shape (in, out)
def get(sfx): return next(v for k, v in init.items() if k.endswith(sfx))
v = json.load(open(mdir + "/tokenizer.json"))["model"]["vocab"]; v = sorted(v.items(), key=lambda x: x[1])
keep = [(k, i) for k, i in v if k in ("[UNK]", "[CLS]", "[SEP]") or re.fullmatch(r"(##)?([a-z0-9]+|[^\w\s])", k)]       # letters this site can meet after accents are removed
E = get("word_embeddings.weight")[[i for _, i in keep]]; P = get("position_embeddings.weight")[:128]; T = get("token_type_embeddings.weight")[0]
layers = 1 + max(int(k.split("layer.")[1].split(".")[0]) for k in W if "layer." in k)
tensors, blob = [], b""
def add(name, a, q, bits=bits):
    global blob
    a = np.asarray(a, np.float32)
    if q:
        G = 32; f = a.reshape(-1, G); mx = 127 if bits == 8 else 7
        s = np.abs(f).max(1, keepdims=True) / mx; s[s == 0] = 1e-9
        v = np.clip(np.round(f / s), -mx, mx).astype(np.int8)
        if bits == 4: v = ((v[:, ::2] + 8) | ((v[:, 1::2] + 8) << 4)).astype(np.uint8)
        d = s.astype(np.float16).tobytes() + v.tobytes()
    else: d = a.astype(np.float16).tobytes()
    tensors.append({"n": name, "s": list(a.shape), "q": bits if q else 0, "o": len(blob)}); blob += d + b"\0" * (-len(d) % 4)
add("emb", E, True, ebits); add("pos", P + T, False)
add("ln.w", get("embeddings.LayerNorm.weight"), False); add("ln.b", get("embeddings.LayerNorm.bias"), False)
for l in range(layers):
    p = next(k for k in W if f"layer.{l}." in k).split(f"layer.{l}.")[0] + f"layer.{l}."
    for short, long in (("q", "attention.self.query"), ("k", "attention.self.key"), ("v", "attention.self.value"), ("o", "attention.output.dense"), ("f1", "intermediate.dense"), ("f2", "output.dense")):
        add(f"{l}.{short}.w", W[p + long].T, True); add(f"{l}.{short}.b", init[p + long + ".bias"], False)      # stored (out, in)
    for short, long in (("n1", "attention.output.LayerNorm"), ("n2", "output.LayerNorm")):
        add(f"{l}.{short}.w", init[p + long + ".weight"], False); add(f"{l}.{short}.b", init[p + long + ".bias"], False)
cfg = json.load(open(mdir + "/embed.json"))
h = json.dumps({"layers": layers, "dim": E.shape[1], "heads": E.shape[1] // 32, "pool": cfg["pool"], "query": cfg["query"], "tensors": tensors}).encode(); h += b" " * (-(len(h) + 4) % 4)
os.makedirs(out, exist_ok=True)
open(out + "/model.bin", "wb").write(struct.pack("<I", len(h)) + h + blob)
open(out + "/vocab.txt", "w", encoding="utf8").write("\n".join(k for k, _ in keep))
print("layers", layers, "words", len(keep), "size MB", round((len(h) + len(blob)) / 1e6, 1))
