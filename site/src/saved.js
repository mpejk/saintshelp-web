// The notebook: questions with the passages each was given, and the passages saved by hand.
import { $, $$, saved, asked, home, esc, T, HR, LANG, plain, full, card, markSaved } from "./app.js";
import { icons } from "./parts.js";

const kept = $("#saved"), list = $("#questions");
const day = (t) => new Date(t).toLocaleDateString(HR ? "hr" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(/^./, (c) => c.toUpperCase());
const again = (x) => `${home(x.lang)}?${new URLSearchParams({ q: x.q, ...(x.in && { in: x.in }) })}`;
const writers = (x) => [x.lang !== LANG && T("in the Croatian books", "u engleskim knjigama"), ...new Set(x.a.map((p) => p.who))].filter(Boolean).join(" · ");

function counts() {
  const a = asked.all().length, k = saved.all().length;
  $("#tab-asked small").textContent = a || ""; $("#tab-kept small").textContent = k || "";
  $("#asked .empty").hidden = a > 0; $("#kept .empty").hidden = k > 0;
  $("#export").hidden = !(a + k); $("#clear").hidden = !a || $("#asked").hidden;
}
function draw() {
  let last = "", h = "";
  for (const x of asked.all()) {
    const d = day(x.at); if (d !== last) h += `<h2 class="day">${esc(d)}</h2>`; last = d;
    h += `<details class="q" data-at="${x.at}"><summary><b lang="${x.lang}">${esc(x.q)}</b><small>${esc(writers(x))}</small></summary><div class="a"></div></details>`;
  }
  list.innerHTML = h; kept.innerHTML = saved.all().map((q) => card(q, icons)).join(""); markSaved(kept); counts();
}
// The passages of a question are written out when it is opened.
function fill(d) {
  const x = asked.all().find((y) => y.at === +d.dataset.at), a = $(".a", d); if (!x || a.childElementCount) return;
  a.innerHTML = `${x.where ? `<p class="also">${T("Looked in", "Traženo u")}: ${esc(x.where)}</p>` : ""}<div class="quotes">${x.a.map((q) => card(q, icons)).join("")}</div>
<p class="go c"><a class="btn quiet" href="${esc(again(x))}">${T("Ask again", "Pitaj ponovno")}</a><button type="button" class="link" data-del="${x.at}">${T("Delete this question", "Obriši ovo pitanje")}</button></p>`;
  markSaved(a);
}
list.addEventListener("toggle", (e) => { if (e.target.open) fill(e.target); }, true);
list.addEventListener("click", (e) => {
  const b = e.target.closest("[data-del]"); if (!b) return;
  asked.drop(+b.dataset.del); draw(); $("#tab-asked").focus();
});

const tabs = $$("[role=tab]");
function tab(id, focus) {
  for (const t of tabs) {
    const on = t.id === "tab-" + id; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
    $("#" + t.getAttribute("aria-controls")).hidden = !on; if (on && focus) t.focus();
  }
  counts();
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => { tab(t.id.slice(4)); history.replaceState(null, "", "#" + t.id.slice(4)); });
  t.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") tab(tabs[1 - i].id.slice(4), true); });
});
function route() {                                            // #asked, #kept, or #q… : one question, opened
  const m = location.hash.match(/^#q(\d+)$/), d = m && $(`[data-at="${m[1]}"]`);
  tab(location.hash === "#kept" || (!location.hash && !asked.all().length && saved.all().length) ? "kept" : "asked");
  if (d) { d.open = true; fill(d); d.scrollIntoView({ block: "start" }); }
}
draw(); route(); addEventListener("hashchange", route);
addEventListener("storage", draw);
addEventListener("savedchange", counts);                     // the card stays, so a mistaken tap can be undone

$("#clear").addEventListener("click", () => {
  if (!confirm(T("Delete all questions from this device?", "Obrisati sva pitanja s ovog uređaja?"))) return;
  asked.clear(); draw(); $("#tab-asked").focus();
});
$("#export").addEventListener("click", () => {
  const p = (q) => plain(q) + "\n" + full(q.url), l = asked.all(), k = saved.all(), a = document.createElement("a");
  const text = [l.length && T("QUESTIONS", "PITANJA"), ...l.map((x) => `${x.q}\n${day(x.at)}\n\n${x.a.map(p).join("\n\n")}`), k.length && T("SAVED PASSAGES", "SPREMLJENI ODLOMCI"), ...k.map(p)].filter(Boolean).join("\n\n\n");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" })); a.download = "saintshelp.txt"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
