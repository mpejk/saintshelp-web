import { $, $$, resume, store, T } from "./app.js";
resume($("#resume"));
const find = $("#find"), fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
find?.addEventListener("input", () => {
  const q = fold(find.value).split(/\s+/).filter(Boolean); let any = false;
  const first = $(".first"); if (first) first.hidden = q.length > 0;
  for (const s of $$(".shelf:not(.first)")) { let n = 0; for (const d of $$("[data-find]", s)) { const ok = q.every((w) => fold(d.dataset.find).includes(w)); d.hidden = !ok; n += ok; } s.hidden = !n; any ||= n > 0; }
  $("#none").hidden = any; $(".jump").hidden = q.length > 0;
});
const start = $("#start"), slug = start?.getAttribute("href").match(/read\/([^/]+)/)[1], at = slug && store.get("place." + slug);
if (at) { start.href = at; start.innerHTML = T("Continue reading", "Nastavi čitati"); }
