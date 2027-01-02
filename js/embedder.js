// A tiny BERT encoder in plain JavaScript. It turns a question into a vector, on the visitor's own device.
// It understands text; it cannot write any.

const f16 = new Float32Array(65536);
for (let i = 0; i < 65536; i++) {
  const s = i & 0x8000 ? -1 : 1, e = (i >> 10) & 31, m = i & 1023;
  f16[i] = s * (e === 0 ? m * 2 ** -24 : e === 31 ? 0 : (1 + m / 1024) * 2 ** (e - 15));
}

export class Embedder {
  constructor(buf, vocab) {
    const n = new DataView(buf).getUint32(0, true);
    this.h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    this.buf = buf; this.base = 4 + n; this.t = {};
    for (const t of this.h.tensors) this.t[t.n] = t;
    if (vocab.startsWith("unigram\n")) this.pieces(vocab); else this.ids = new Map(vocab.split("\n").map((w, i) => [w, i]));
    this.w = {};
    for (const t of this.h.tensors) if (t.n !== "emb") this.w[t.n] = this.read(t);
  }
  read(t, row = null) {
    const cols = t.s.at(-1), total = row === null ? t.s.reduce((a, b) => a * b) : cols, from = row === null ? 0 : row * cols;
    const size = t.s.reduce((a, b) => a * b), out = new Float32Array(total), at = this.base + t.o;
    if (!t.q) { const v = new Uint16Array(this.buf, at, size); for (let i = 0; i < total; i++) out[i] = f16[v[from + i]]; return out; }
    const G = 32, sc = new Uint16Array(this.buf, at, size / G), d = at + (size / G) * 2;
    if (t.q === 8) { const v = new Int8Array(this.buf, d, size); for (let i = 0; i < total; i++) out[i] = v[from + i] * f16[sc[(from + i) >> 5]]; }
    else { const v = new Uint8Array(this.buf, d, size / 2); for (let i = 0; i < total; i++) { const k = from + i, b = v[k >> 1]; out[i] = ((k & 1 ? b >> 4 : b & 15) - 8) * f16[sc[k >> 5]]; } }
    return out;
  }
  // The Croatian model reads word pieces with a likelihood each; a word is cut where the pieces together are likeliest (see pipeline/hr_model.py).
  pieces(vocab) {
    this.ids = new Map(); this.score = []; this.long = 0; let s = 0;
    vocab.split("\n").slice(1).forEach((l, i) => { const k = l.lastIndexOf(" "), w = l.slice(0, k); this.ids.set(w, i); this.score.push((s -= l.slice(k + 1)) / 1000); if (i > 2) this.long = Math.max(this.long, w.length); });
    this.rare = this.score.at(-1) - 10;
  }
  cut(text, max) {
    const out = [0], clean = text.replace(/[\u0000-\u0008\u000b\u000e-\u001f\u007f\u008f\u009f]/g, "").replace(/[\u200b-\u200f\u2028\u2029\ufeff]/g, " ").normalize("NFKC");
    for (const w of clean.split(/\s+/)) if (w) {
      const c = Array.from("\u2581" + w), n = c.length, best = Array(n + 1).fill(-Infinity), from = Array(n + 1), id = Array(n + 1); best[0] = 0;
      for (let i = 0; i < n; i++) {
        let p = "", single = false;
        for (let j = i; j < n && p.length < this.long; j++) {
          p += c[j]; const k = this.ids.get(p); if (k === undefined || k < 3) continue;
          if (j === i) single = true;
          const s = best[i] + this.score[k]; if (s > best[j + 1]) { best[j + 1] = s; from[j + 1] = i; id[j + 1] = k; }
        }
        const s = best[i] + this.rare; if (!single && s > best[i + 1]) { best[i + 1] = s; from[i + 1] = i; id[i + 1] = 2; }
      }
      const sub = []; for (let i = n; i > 0; i = from[i]) if (id[i] !== 2 || sub.at(-1) !== 2) sub.push(id[i]);      // unknown signs in a row count as one
      out.push(...sub.reverse()); if (out.length >= max - 1) { out.length = max - 1; break; }
    }
    out.push(1); return out;
  }
  tokenize(text, max = 64) {
    if (this.score) return this.cut(text, max);
    const clean = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const out = [this.ids.get("[CLS]")];
    for (const w of clean.match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) || []) {
      let i = 0; const sub = [];
      while (i < w.length) {
        let j = w.length, id;
        for (; j > i; j--) { id = this.ids.get((i ? "##" : "") + w.slice(i, j)); if (id !== undefined) break; }
        if (j === i) { sub.length = 0; sub.push(this.ids.get("[UNK]")); break; }
        sub.push(id); i = j;
      }
      out.push(...sub);
      if (out.length >= max - 1) { out.length = max - 1; break; }
    }
    out.push(this.ids.get("[SEP]"));
    return out;
  }
  linear(x, L, name, inD, outD) {
    const W = this.w[name + ".w"], B = this.w[name + ".b"], y = new Float32Array(L * outD);
    for (let i = 0; i < L; i++) {
      const xo = i * inD, yo = i * outD;
      for (let o = 0; o < outD; o++) {
        let a = 0, b = 0, c = 0, d = 0; const w = o * inD;
        for (let k = 0; k < inD; k += 4) { a += x[xo + k] * W[w + k]; b += x[xo + k + 1] * W[w + k + 1]; c += x[xo + k + 2] * W[w + k + 2]; d += x[xo + k + 3] * W[w + k + 3]; }
        y[yo + o] = a + b + c + d + B[o];
      }
    }
    return y;
  }
  norm(x, L, D, name) {
    const W = this.w[name + ".w"], B = this.w[name + ".b"];
    for (let i = 0; i < L; i++) {
      let m = 0, v = 0; const o = i * D;
      for (let k = 0; k < D; k++) m += x[o + k]; m /= D;
      for (let k = 0; k < D; k++) v += (x[o + k] - m) ** 2; v = 1 / Math.sqrt(v / D + 1e-12);
      for (let k = 0; k < D; k++) x[o + k] = (x[o + k] - m) * v * W[k] + B[k];
    }
    return x;
  }
  embed(text) {
    const { dim: D, heads: H, layers, pool, query } = this.h, ids = this.tokenize(query + text), L = ids.length, hd = D / H;
    let x = new Float32Array(L * D); const pos = this.w.pos;
    ids.forEach((id, i) => { const e = this.read(this.t.emb, id); for (let k = 0; k < D; k++) x[i * D + k] = e[k] + pos[i * D + k]; });
    this.norm(x, L, D, "ln");
    const scale = 1 / Math.sqrt(hd), att = new Float32Array(L);
    for (let l = 0; l < layers; l++) {
      const q = this.linear(x, L, l + ".q", D, D), k = this.linear(x, L, l + ".k", D, D), v = this.linear(x, L, l + ".v", D, D), c = new Float32Array(L * D);
      for (let h = 0; h < H; h++) for (let i = 0; i < L; i++) {
        let mx = -Infinity, sum = 0;
        for (let j = 0; j < L; j++) { let s = 0; for (let d = h * hd; d < (h + 1) * hd; d++) s += q[i * D + d] * k[j * D + d]; att[j] = s * scale; if (att[j] > mx) mx = att[j]; }
        for (let j = 0; j < L; j++) sum += att[j] = Math.exp(att[j] - mx);
        for (let j = 0; j < L; j++) { const a = att[j] / sum; for (let d = h * hd; d < (h + 1) * hd; d++) c[i * D + d] += a * v[j * D + d]; }
      }
      const o = this.linear(c, L, l + ".o", D, D);
      for (let i = 0; i < x.length; i++) o[i] += x[i];
      this.norm(o, L, D, l + ".n1");
      const f = this.linear(o, L, l + ".f1", D, 4 * D);
      for (let i = 0; i < f.length; i++) f[i] = gelu(f[i]);
      x = this.linear(f, L, l + ".f2", 4 * D, D);
      for (let i = 0; i < x.length; i++) x[i] += o[i];
      this.norm(x, L, D, l + ".n2");
    }
    const out = new Float32Array(D), n = pool === "cls" ? 1 : L;
    for (let i = 0; i < n; i++) for (let k = 0; k < D; k++) out[k] += x[i * D + k];
    const unit = (v) => { let s = 0; for (const a of v) s += a * a; s = 1 / Math.sqrt(s); return v.map((a) => a * s); };
    return this.w.mean ? unit(unit(out).map((a, k) => a - this.w.mean[k])) : unit(out);      // what all questions have in common says nothing (Croatian model)
  }
}
function gelu(x) {                                 // exact form, via the error function
  const z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.3275911 * z);
  const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return 0.5 * x * (1 + (x < 0 ? -e : e));
}
