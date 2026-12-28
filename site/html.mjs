// Page shell and small helpers. Interface text exists in English and Croatian side by side; CSS shows one of them.
import { icons } from "./icons.mjs";
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const T = (en, hr) => `<span data-l="en" lang="en">${en}</span><span data-l="hr" lang="hr">${hr}</span>`;
export const attr = (name, en, hr) => `${name}="${esc(en)}" data-${name}-en="${esc(en)}" data-${name}-hr="${esc(hr)}"`;

export function shell({ base, v, title, desc, body, page, cls = "", script = "", path = "", titleHr, head = "" }) {
  const nav = [["search", "", "Search", "Traži"], ["themes", "themes/", "Themes", "Teme"], ["library", "library/", "Library", "Knjižnica"], ["saved", "saved/", "Saved", "Spremljeno"]]
    .map(([k, href, en, hr]) => `<a href="${base}${href}"${page === k ? ' aria-current="page"' : ""}>${icons[k]}${T(en, hr)}</a>`).join("");
  return `<!doctype html>
<html lang="en" data-lang="en" data-base="${base}" data-d="${v.data}" data-m="${v.model}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="SaintsHelp"><meta property="og:image" content="https://saintshelp.com/share.png">
<link rel="canonical" href="https://saintshelp.com/${path}">
<meta name="theme-color" content="#ffffff"><meta name="apple-mobile-web-app-title" content="SaintsHelp">
<link rel="icon" href="${base}icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${base}icon-180.png"><link rel="manifest" href="${base}manifest.webmanifest">
<script>(function(h){try{var s=localStorage,t=s.getItem("saintshelp.theme"),l=s.getItem("saintshelp.lang"),z=s.getItem("saintshelp.size");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light";if(l!=="en"&&l!=="hr")l=/^(hr|bs|sr)/.test(navigator.language)?"hr":"en";h.dataset.theme=t;h.dataset.lang=h.lang=l;if(z)h.style.setProperty("--size",z)}catch(e){}if(t==="dark")document.querySelector("meta[name=theme-color]").content="#141210"})(document.documentElement)</script>
<link rel="preload" href="${base}fonts/libre-bodoni-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}style.css?${v.site}">${head}
</head>
<body class="${cls}"${titleHr ? ` data-title-hr="${esc(titleHr)}"` : ""}>
<a class="skip" href="#main">${T("Skip to content", "Preskoči na sadržaj")}</a>
<header class="top"><a class="logo" href="${base}" aria-label="SaintsHelp"><svg viewBox="85 40 635 142" aria-hidden="true"><use href="${base}logo.svg#g"/></svg></a>
<nav class="nav" ${attr("aria-label", "Main", "Glavni izbornik")}>${nav}</nav>
<div class="prefs"><button type="button" id="lang" ${attr("aria-label", "Prikaži na hrvatskom", "Show in English")}>${T("Hrvatski", "English")}</button><button type="button" id="theme" ${attr("aria-label", "Light or dark", "Svijetlo ili tamno")}>${icons.theme}</button></div></header>
<main id="main">
${body}
</main>
<footer class="foot"><p>${T("Every word on this page comes from a real book.", "Svaka riječ na ovoj stranici dolazi iz stvarne knjige.")} <a href="${base}about/">${T("How it works and where the texts come from", "Kako radi i odakle su tekstovi")}</a></p></footer>
<script type="module" src="${base}js/${script || "app"}.js?${v.site}"></script>
</body>
</html>
`;
}
