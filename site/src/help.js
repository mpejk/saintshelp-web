// Shown instead of search results when a question says that someone is in danger. Numbers checked in December 2026.
const tel = (n, who) => `<li><a href="tel:${n.replace(/[^\d+]/g, "")}">${n}</a> <span>${who}</span></li>`;
const LIFE = (t) => [
  tel("01 2376 470", t("Croatia: Crisis and Suicide Prevention Centre, KBC Zagreb, day and night", "Centar za krizna stanja i prevenciju suicida, KBC Zagreb, danju i noću")),
  tel("988", t("United States and Canada: call or text, day and night", "SAD i Kanada: poziv ili poruka, danju i noću")),
  tel("116 123", t("United Kingdom and Ireland: Samaritans, day and night", "Ujedinjeno Kraljevstvo i Irska: Samaritans, danju i noću")),
];
const VIOLENCE = (t) => [
  tel("116 006", t("Croatia: support for victims of violence, weekdays 8–20", "Hrvatska: podrška žrtvama nasilja, radnim danom 8–20 h")),
  tel("1-800-799-7233", t("United States: National Domestic Violence Hotline, day and night", "SAD: National Domestic Violence Hotline, danju i noću")),
  tel("0808 2000 247", t("United Kingdom: National Domestic Abuse Helpline, day and night", "Ujedinjeno Kraljevstvo: National Domestic Abuse Helpline, danju i noću")),
];
// hr: in Croatian, because the page or the question is
export function helpNote(kind, hr) {
  const t = (en, cro) => (hr ? cro : en), l = kind === "life" ? LIFE(t) : VIOLENCE(t); if (!hr) l.push(l.shift());
  return `<section class="help" lang="${hr ? "hr" : "en"}"><h2>${kind === "life" ? t("Please speak with someone now", "Molimo, razgovarajte s nekim odmah") : t("You do not have to bear this", "Ne morate to trpjeti")}</h2>
<p>${t("If you are in danger, call <a href=\"tel:112\">112</a> (Europe), <a href=\"tel:911\">911</a> (North America) or your local emergency number. Do not stay alone with this: go to someone you trust.", "Ako ste u opasnosti, nazovite <a href=\"tel:112\">112</a>. Nemojte ostati sami s time: obratite se nekome komu vjerujete.")}</p><ul>${l.join("")}</ul>
<p>${t("Elsewhere:", "Drugdje:")} <a href="https://findahelpline.com" rel="noreferrer">findahelpline.com</a></p></section>`;
}
