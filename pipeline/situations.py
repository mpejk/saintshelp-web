#!/usr/bin/env python3
"""node site/situations.mjs --list | python3 pipeline/situations.py MODEL_DIR     (EDITION=hr for the Croatian edition)

The sample questions and book wordings of site/situations*.txt as vectors, all at once: the same files site/situations.mjs writes, for a new model."""
import json, os, sys
import numpy as np
def pack(V, bits):                                      # as in pack_vectors.py
    lv = 1 << bits; step = {2: .98, 4: .335}[bits] / np.sqrt(V.shape[1]); q = np.clip(np.floor(V / step + lv / 2), 0, lv - 1).astype(np.uint8)
    per = 8 // bits; out = np.zeros((len(V), V.shape[1] // per), np.uint8)
    for k in range(per): out |= q[:, k::per] << (k * bits)
    return out.tobytes()
def write(J, V):
    V = V / np.linalg.norm(V, axis=1, keepdims=True); n = sum(k == "q" for k, _ in J["texts"]); assert V.shape == (len(J["texts"]), J.get("dim") or V.shape[1])
    open(J["dir"] + "/situations.bin", "wb").write(pack(V[:n], 2) + pack(V[n:], 4)); json.dump({"of": J["of"], "questions": n, "keys": J["keys"]}, open(J["dir"] + "/situations.json", "w"), separators=(",", ":"))
    print(n, "questions,", len(V) - n, "wordings")
if __name__ == "__main__":
    J = json.load(sys.stdin); d = sys.argv[1]
    if os.environ.get("EDITION") == "hr":              # this model has a word list of its own and a mean to take off
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from hr_embed import Model
        write(J, Model(d).question([t for _, t in J["texts"]])); sys.exit()
    import onnxruntime as ort
    from tokenizers import Tokenizer
    c = json.load(open(d + "/embed.json")); tok = Tokenizer.from_file(d + "/tokenizer.json"); tok.no_padding(); s = ort.InferenceSession(d + "/model.onnx", providers=["CPUExecutionProvider"]); names = {i.name for i in s.get_inputs()}
    def one(t):                                         # as the browser does it: every text is a question
        ids = np.array([tok.encode(c.get("query", "") + t).ids[:64]], np.int64); f = {"input_ids": ids, "attention_mask": np.ones_like(ids), "token_type_ids": np.zeros_like(ids)}
        h = s.run(None, {k: v for k, v in f.items() if k in names})[0][0]; return h[0] if c["pool"] == "cls" else h.mean(0)
    write(J, np.array([one(t) for _, t in J["texts"]]))
