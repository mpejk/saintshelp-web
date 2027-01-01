// Page shell and small helpers. Every page is written in one language; T(en, hr) picks the text of the edition being built.
import { icons } from "./icons.mjs";
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
let lang = "en"; export const setLang = (l) => { lang = l; };
export const T = (en, hr) => (lang === "hr" ? hr : en);
export const attr = (name, en, hr) => `${name}="${esc(T(en, hr))}"`;

// base: the site; home: this edition; twin: the same page in the other language, as a path from the base (exact: false when it is only the nearest one)
export function shell({ base, home, site, v, title, desc, body, page, cls = "", script = "", path = "", twin, exact = true, head = "" }) {
  const hr = lang === "hr", nav = [["search", "", "Ask", "Pitaj"], ["themes", "themes/", "Subjects", "Teme"], ["library", "library/", "Library", "Knjižnica"], ["saved", "saved/", "Notebook", "Bilježnica"]]
    .map(([k, href, en, cro]) => `<a href="${home}${href}"${page === k ? ' aria-current="page"' : ""}>${icons[k]}<span>${T(en, cro)}</span></a>`).join("");
  const both = exact && twin !== undefined ? [["en", hr ? twin : path], ["hr", hr ? path : twin]].map(([l, p]) => `<link rel="alternate" hreflang="${l}" href="${site}/${p}">`).join("") : "";
  return `<!doctype html>
<html lang="${lang}" data-base="${base}" data-home="${home}" data-d="${v.data}" data-m="${v.model}" data-v="${v.site}">
<head>
<meta charset="utf-8">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="SaintsHelp"><meta property="og:image" content="${site}/share.png">
<link rel="canonical" href="${site}/${path}">${both}
<meta name="theme-color" content="#fdfcf8"><meta name="apple-mobile-web-app-title" content="SaintsHelp">
<link rel="icon" href="${base}icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${base}icon-180.png"><link rel="manifest" href="${base}manifest${hr ? "-hr" : ""}.webmanifest">
<script>(function(h){function g(k){try{return localStorage.getItem("saintshelp."+k)}catch(e){}}${cls === "home" && !hr ? `var l=g("lang");if(l!=="en"&&l!=="hr")l=/^(hr|bs|sr|sh)/.test(navigator.language)?"hr":"en";var c;try{c=sessionStorage.getItem("saintshelp.ask")}catch(e){}if(l==="hr"&&!c&&!history.state&&!/[?&]q=/.test(location.search)&&!/^#(q=|ask)/.test(location.hash))location.replace(h.dataset.home+"hr/");` : ""}var t=g("theme"),z=g("size");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light";h.dataset.theme=t;if(z)h.style.setProperty("--size",z);if(t==="dark")document.querySelector("meta[name=theme-color]").content="#17120e"})(document.documentElement)</script>
<link rel="preload" href="${base}fonts/old-standard-tt-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}style.css?${v.site}">${head}
</head>
<body${cls ? ` class="${cls}"` : ""}>
<div class="edge" aria-hidden="true"></div>
<a class="skip" href="#main">${T("Skip to content", "Preskoči na sadržaj")}</a>
<header class="top"><a class="logo" href="${home}" aria-label="SaintsHelp"><svg viewBox="0 0 64 64" aria-hidden="true"><use href="${base}emblem.svg#small"/></svg><span aria-hidden="true"><b>S</b>AINTS<b>H</b>ELP</span></a>
<nav class="nav" ${attr("aria-label", "Main", "Glavni izbornik")}>${nav}</nav>
<div class="prefs"><a id="lang" lang="${hr ? "en" : "hr"}" hreflang="${hr ? "en" : "hr"}" href="${base}${twin ?? (hr ? "" : "hr/")}">${hr ? "English" : "Hrvatski"}</a><button type="button" id="theme" ${attr("aria-label", "Light or dark", "Svijetlo ili tamno")}>${icons.theme}</button></div></header>
<main id="main">
${body}
</main>
<footer class="foot"><p>${T("Quoted word for word from Catholic books printed before 1930.", "Navedeno od riječi do riječi iz katoličkih knjiga tiskanih do 1945.")} <a href="${home}about/">${T("Sources and method", "Izvori i način rada")}</a></p></footer>
<script type="module" src="${base}js/${script || "app"}.js?${v.site}"></script>
</body>
</html>
`;
}
