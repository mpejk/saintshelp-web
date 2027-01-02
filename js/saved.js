// The notebook: questions in the language of the page with the passages each was given, and the passages saved by hand.
import { $, $$, saved, asked, store, home, esc, T, HR, LANG, plain, full, card, markSaved, toast } from "./app.js?b99b4096da";
import { icons, bin } from "./parts.js?b99b4096da";

const kept = $("#saved"), list = $("#questions");
const day = (t) => new Date(t).toLocaleDateString(HR ? "hr" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(/^./, (c) => c.toUpperCase());
const near = (t) => {
  const d = new Date(), y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1), on = new Date(t).toDateString();
  return on === d.toDateString() ? T("Today", "Danas") : on === y.toDateString() ? T("Yesterday", "Jučer") : day(t);
};
const again = (x) => `${home(x.lang)}#ask${x.at}`;      // the front page looks the question up in this browser; the address holds only the time it was asked
const writers = (x) => [x.lang !== LANG && T("in the Croatian books", "u engleskim knjigama"), ...new Set(x.a.map((p) => p.who))].filter(Boolean).join(" · ");

function counts() {
  const a = asked.mine().length, k = saved.all().length;
  $("#tab-asked small").textContent = a || ""; $("#tab-kept small").textContent = k || "";
  $("#asked .empty").hidden = a > 0; $("#kept .empty").hidden = k > 0;
  $("#export").hidden = !(a + k); const here = !$("#asked").hidden, all = asked.all().length; $("#clear").hidden = !a || !here; $("#clear-all").hidden = !(all > a) || !here; $(".keep").hidden = !here; $("#keep").checked = asked.on(); $("#kept-off").hidden = asked.on();
}
function draw() {
  let last = "", h = "";
  for (const x of asked.mine()) {
    const d = near(x.at); if (d !== last) h += `<h2 class="day">${esc(d)}</h2>`; last = d;
    h += `<div class="q"><details data-at="${x.at}"><summary><b lang="${LANG}">${esc(asked.title(x))}</b><small>${esc(writers(x))}</small></summary><div class="a"></div></details><button type="button" class="bin" data-del="${x.at}" aria-label="${esc(`${T("Delete the question", "Obriši pitanje")}: ${asked.title(x)}`)}">${bin}</button></div>`;
  }
  list.innerHTML = h; kept.innerHTML = saved.all().map((q) => card(q, icons)).join(""); markSaved(kept); counts();
  for (const b of $$("[data-act=save]", kept)) {              // here a saved passage can only be taken out
    const x = document.createElement("button"); x.type = "button"; x.className = "bin"; x.innerHTML = `${bin}<span>${T("Delete", "Obriši")}</span>`; b.replaceWith(x);
  }
}
// The passages of a question are written out when it is opened.
function fill(d) {
  const x = asked.all().find((y) => y.at === +d.dataset.at), a = $(".a", d); if (!x || a.childElementCount) return;
  a.innerHTML = `${x.where ? `<p class="also">${T("Looked in", "Traženo u")}: ${esc(x.where)}</p>` : ""}<div class="quotes">${x.a.map((q) => card(q, icons)).join("")}</div>
<p class="go c"><a class="btn quiet" href="${esc(again(x))}">${T("Ask again", "Pitaj ponovno")}</a></p>`;
  markSaved(a);
}
list.addEventListener("toggle", (e) => { if (e.target.open) fill(e.target); }, true);
list.addEventListener("click", (e) => {
  const b = e.target.closest("[data-del]"); if (!b) return;
  const l = asked.mine(), at = +b.dataset.del, i = l.findIndex((x) => x.at === at); if (i < 0) return draw();
  asked.drop((x) => x.at === at, redraw); ($$(".q .bin", list)[Math.min(i, l.length - 2)] || $("#tab-asked")).focus({ preventScroll: true });
});
kept.addEventListener("click", (e) => {
  const b = e.target.closest(".bin"); if (!b) return;
  const l = saved.all(), i = $$(".quote", kept).indexOf(b.closest(".quote")), x = l[i]; if (!x) return draw();
  saved.put(l.filter((_, n) => n !== i)); redraw(); ($$(".bin", kept)[Math.min(i, l.length - 2)] || $("#tab-kept")).focus({ preventScroll: true });
  toast(T("Passage deleted", "Odlomak obrisan"), () => { const now = saved.all(); if (now.some((y) => y.k === x.k && y.text === x.text)) return; saved.put([...now.slice(0, i), x, ...now.slice(i)]); redraw(); });
});
// Questions that were open stay open when the list is drawn again.
function redraw() {
  const open = $$("details[open]", list).map((d) => d.dataset.at); draw();
  for (const a of open) { const d = $(`details[data-at="${a}"]`, list); if (d) { d.open = true; fill(d); } }
}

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
  const m = location.hash.match(/^#q(\d+)$/), d = m && $(`details[data-at="${m[1]}"]`);
  tab(location.hash === "#kept" || (!location.hash && !asked.mine().length && saved.all().length) ? "kept" : "asked");
  if (d) { d.open = true; fill(d); d.scrollIntoView({ block: "start" }); }
}
draw(); route(); addEventListener("hashchange", route);
addEventListener("storage", redraw); addEventListener("savedchange", redraw);

// Each language has its own list, so the message says which one was emptied.
function wipe(out, sure, done) {
  if (!confirm(sure)) return;
  const l = asked.all().filter(out); asked.put(asked.all().filter((x) => !out(x))); draw(); $("#tab-asked").focus();
  toast(done, () => { const now = asked.all(); asked.put([...now, ...l.filter((x) => !now.some((y) => y.at === x.at))].sort((a, b) => b.at - a.at)); draw(); });
}
$("#clear").addEventListener("click", () => wipe(asked.own, T("Delete all your questions in English from this browser? Questions in Croatian stay.", "Obrisati sva vaša pitanja na hrvatskom iz ovog preglednika? Pitanja na engleskom ostaju."), T("The questions in English are deleted", "Obrisana su pitanja na hrvatskom")));
$("#clear-all").addEventListener("click", () => wipe(() => true, T("Delete all your questions in both languages from this browser?", "Obrisati sva vaša pitanja na oba jezika iz ovog preglednika?"), T("The questions in both languages are deleted", "Obrisana su pitanja na oba jezika")));
// Saved passages are not touched by this.
$("#keep").addEventListener("change", (e) => { store.set("history", e.target.checked); counts(); toast(e.target.checked ? T("New questions are written down", "Nova se pitanja zapisuju") : T("New questions are no longer written down", "Nova se pitanja više ne zapisuju")); });
$("#export").addEventListener("click", () => {
  const p = (q) => plain(q) + "\n" + full(q.url), l = asked.mine(), k = saved.all(), a = document.createElement("a");
  const text = [l.length && T("QUESTIONS", "PITANJA"), ...l.map((x) => `${asked.title(x)}\n${day(x.at)}\n\n${x.a.map(p).join("\n\n")}`), k.length && T("SAVED PASSAGES", "SPREMLJENI ODLOMCI"), ...k.map(p)].filter(Boolean).join("\n\n\n");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" })); a.download = "saintshelp.txt"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
asked.tidy(redraw);
