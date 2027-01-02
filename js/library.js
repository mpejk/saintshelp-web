import { $, $$, BASE, HR, resume, store, carry, T } from "./app.js?b99b4096da";
import { fold as old } from "./croatian.js?b99b4096da";
resume($("#resume"));
const find = $("#find"), fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// "Filoteja" finds "Filotea", "Krista" finds "Hrista", "evanđelje" finds "evangjelje" and "evandjelja"
const spelt = (w) => old(w).replace(/hrist|krst(?=[au]?$)/g, "krist").replace(/([eio])j(?=a)/g, "$1").replace(/(.{4,})[aeiou]$/, "$1");
find?.addEventListener("input", () => {
  const q = find.value.split(/\s+/).filter(Boolean).map((w) => [fold(w), HR ? spelt(w) : ""]); let any = false;
  const first = $(".first"); if (first) first.hidden = q.length > 0;
  for (const s of $$(".shelf:not(.first)")) { let n = 0; for (const d of $$("[data-find]", s)) { const a = fold(d.dataset.find), b = HR ? (d.spelt ||= d.dataset.find.split(/[^\p{L}]+/u).map(spelt).join(" ")) : "", ok = q.every(([w, s]) => a.includes(w) || (s.length > 2 && b.includes(s))); d.hidden = !ok; n += ok; } s.hidden = !n; any ||= n > 0; }
  $("#none").hidden = any; $(".jump").hidden = q.length > 0;
});
const start = $("#start"), slug = start?.getAttribute("href").match(/read\/([^/]+)/)[1], at = slug && store.get("place." + slug);
if (at) { start.href = at; start.innerHTML = T("Continue reading", "Nastavi čitati"); }
// The search inside one book: the question goes to the front page in the memory of this tab, not in the address.
$(".inside")?.addEventListener("submit", (e) => { e.preventDefault(); const q = $("input", e.target).value.trim(); if (!q) return; carry({ q, in: e.target.dataset.in }); location.href = BASE; });
