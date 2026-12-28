import { $, saved, esc, T, plain, markSaved } from "./app.js";
import { icons } from "./parts.js";
const box = $("#saved");
function draw() {
  const l = saved.all(); $("#empty").hidden = l.length > 0; $(".tools").hidden = !l.length;
  box.innerHTML = l.map((q) => { const [b, p] = q.k.split(":"); return `<article class="quote" lang="en" data-b="${esc(b)}" data-p="${esc(p)}"><blockquote>${q.text.split("\n\n").map((x) => `<p>${esc(x).replace(/\n/g, "<br>")}</p>`).join("")}</blockquote><p class="src"><b>${esc(q.who)}</b> ${q.title ? `<cite>${esc(q.title)}</cite>` : ""}<span class="ref">${esc(q.ref)}</span><span class="cred">${esc(q.cred)}</span></p><div class="row"><a class="more" href="${esc(saved.url(q))}">${T("Read in the book", "Čitaj u knjizi")}</a>${icons}</div></article>`; }).join("");
  markSaved(box);
}
draw(); addEventListener("storage", draw);
addEventListener("savedchange", () => { const n = saved.all().length; $(".tools").hidden = !n; $("#empty").hidden = n > 0; });   // the card stays, so a mistaken tap can be undone
$("#export").addEventListener("click", () => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([saved.all().map((q) => plain(q) + "\n" + new URL(q.url, location.href)).join("\n\n\n")], { type: "text/plain;charset=utf-8" }));
  a.download = "saintshelp.txt"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
