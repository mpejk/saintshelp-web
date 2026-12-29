// The site in two languages. Each edition is a whole site of its own: its interface, its books, its search data.
// A page never mixes languages, and a quotation is never translated: the Croatian edition quotes old Croatian books.
export const EDITIONS = {
  en: {
    lang: "en", dir: "", texts: "library/texts", catalog: "library/catalog.json", data: "data", themes: "site/themes.json", answers: "site/answers.json",
    epigraph: ["douay-rheims-bible", "Tobias", 4, 19, "Seek counsel always of a wise man."],
    first: ["imitation-of-christ", "liguori-glories-of-mary", "montfort-true-devotion", "kinkead-baltimore-catechism", "augustine-confessions", "therese-story-of-a-soul"],
  },
  hr: {
    lang: "hr", dir: "hr/", texts: "library/hr/texts", catalog: "library/hr/catalog.json", data: "data/hr", themes: "site/themes.hr.json", answers: "site/answers.hr.json", days: "library/hr/days.txt",
    epigraph: ["sveto-pismo-evandjelja-stadler", "Matej", 7, 7, "Ištite, i dat će vam se; tražite, i naći ćete"],
    first: ["nasljeduj-hrista", "filotea", "povijest-jedne-duse", "duhovni-boj", "marijino-cvijece", "pucki-katekizam-2"],
  },
};
export const edition = (lang = process.env.EDITION || "en") => EDITIONS[lang];
