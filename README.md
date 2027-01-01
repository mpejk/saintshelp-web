# SaintsHelp

**The counsel of the saints, in their own words.** Ask a question in your own words and read passages from Scripture, the Church Fathers and the saints, word for word, each with its source. Nothing is written, translated or summarised by AI.

The site is two complete editions: English at `/` and Croatian at `/hr/`. Each has its own books, printed in that language (English before 1930, Croatian up to 1945 where everyone named in the book died before 1946), and its own search. Nothing is translated from one to the other.

Live: [www.saintshelp.com](https://www.saintshelp.com/)

The whole site is a folder of plain files. There is no server, database, key or monthly cost. Any static host can serve it; this repository publishes itself to GitHub Pages.

## Run it

Needs Node 20 or later. There is nothing to install.

```bash
npm run dev
```

opens the site on http://localhost:3000.

```bash
npm test
```

checks the texts, the search and the built site.

## How it is put together

| Folder | What it holds |
|---|---|
| `library/texts/` | One text file per book. This is the only source of every quotation on the site. |
| `library/hr/` | The same for the Croatian books. |
| `library/catalog.json` | Title, author, translator, edition, year and origin of each book. The readable version is [CATALOGUE.md](CATALOGUE.md). |
| `data/`, `data/hr/` | What the search needs in each language: one small vector per passage, and a small language model that turns a question into a vector. |
| `site/` | The generator (`build.mjs`), the browser code (`src/`), the two editions (`editions.mjs`), the subjects (`themes.json`), everyday situations that steer the search (`situations*.txt`), the feasts of the Roman calendar of 1954 (`calendar.txt`). |
| `pipeline/`, `pipeline/hr/` | Python scripts that import books and compute `data/`. Needed only when books change. |
| `test/` | The automated checks. |

### The search

1. The question is matched by wording (an ordinary word index, instant).
2. A small model, running in the visitor's browser, compares its meaning with every passage.
3. The same model finds the everyday situation the question is about ("should I exercise" is about care of health and recreation, not "spiritual exercises"), and the search also looks for the way old books speak of that matter. The situations themselves are never shown, and no passage is chosen beforehand for any question.
4. All of this is combined, at most two passages per author are shown first, and weak matches are left out. If nothing is close enough, or only a part of the question is covered, the site says so. A question that names a saint is answered with that saint's own words; if there are none, the site says that too.

The model can compare texts. It cannot write any. The search runs in the visitor's browser: the question is not put into an address, a page title or a request (`carry()`, `brought()` in `site/src/home.js`). Like every site, the server sees which files are fetched, among them the pages of the books that are shown. Questions typed in the other language are matched to search words of the books' language (`site/src/vocabulary.js`, `site/src/question-hr.js`); quotations are not translated.

### The notebook

The page "Notebook" keeps the visitor's questions (each language has its own history: a question belongs to the language it is written in) with the first three passages they were given, and the passages they saved. It is stored in the browser only, can be exported or cleared (a bin beside each question and passage, with Undo).

## Add a book

1. Add an entry to `pipeline/sources.py` and, for a new author, one to `pipeline/authors.py`. Only editions printed before 1930, with a named translator. No machine translations.
2. Put the downloaded original in the raw folder and run `pipeline/refresh.sh RAW_FOLDER MODEL_FOLDER`.
3. Read a few pages of the result, then run `npm test`.

For a Croatian book: write `pipeline/hr/<slug>.json` (title, author, translator, edition, how the scan is laid out), then run `pipeline/refresh_hr.sh RAW_FOLDER MODEL_FOLDER slug`.

`node site/try.mjs "your question"` (with `EDITION=hr` for the Croatian books) prints what the site would answer.

## Publish

GitHub is the only service the site needs. A push to `main` runs the tests, builds the site and puts it on the branch `gh-pages` as a single commit (`.github/workflows/site.yml`); GitHub Pages serves that branch at https://www.saintshelp.com/ (the domain is set as `DOMAIN` in the workflow; the DNS records are at GoDaddy). Do not edit `gh-pages` by hand: every run replaces it. A pull request is only tested and built.

To move to another domain, point its DNS records at GitHub, then change `DOMAIN`, `SITE` and `BASE` in the workflow. Links, canonical addresses and the sitemap follow.

To build for another address yourself: `SITE=https://example.org/folder BASE=/folder/ npm run build`.

## The earlier version

The first SaintsHelp (Next.js, Supabase, Voyage AI, accounts) is kept on the branch [`legacy/nextjs-supabase`](https://github.com/mpejk/saintshelp-web/tree/legacy/nextjs-supabase). Its database and uploaded books were not touched.

## Rights

The books are in the public domain in the United States. The fonts (Old Standard, Gentium Book Plus) are under the SIL Open Font License; the licences are in `site/static/fonts/`. The word lists in `site/words/`, which help with misspelled questions, are based on [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave and are under CC BY-SA 4.0 like their source.
