# SaintsHelp

**Find what the saints actually said.** Ask a question in your own words and read passages from Scripture, the Church Fathers and the saints, word for word, each with its source. Nothing is written or summarised by AI.

Live: [mpejk.github.io/saintshelp-web](https://mpejk.github.io/saintshelp-web/) (and saintshelp.com once the domain points to GitHub Pages)

The whole site is a folder of plain files. There is no server, database, account, key or monthly cost. Any static host can serve it; this repository publishes itself to GitHub Pages.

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
| `library/catalog.json` | Title, author, translator, edition, year and origin of each book. The readable version is [CATALOGUE.md](CATALOGUE.md). |
| `data/` | What the search needs: one small vector per passage, and a small language model that turns a question into a vector. |
| `site/` | The generator (`build.mjs`), the browser code (`src/`), and the chosen passages for each theme (`themes.json`). |
| `pipeline/` | Python scripts that import books and compute `data/`. Needed only when books change. |
| `test/` | The automated checks. |

### The search

1. The question is matched by wording (an ordinary word index, instant).
2. A small model, running in the visitor's browser, compares its meaning with every passage.
3. The two are combined, at most two passages per author are shown first, and weak matches are left out. If nothing is close enough, the site says so.

The model can compare texts. It cannot write any. Questions never leave the device. Croatian questions are matched to English search words (`site/src/vocabulary.js`); quotations are not translated.

## Add a book

1. Add an entry to `pipeline/sources.py` and, for a new author, one to `pipeline/authors.py`. Only editions printed before 1930, with a named translator. No machine translations.
2. Put the downloaded original in the raw folder and run `pipeline/refresh.sh RAW_FOLDER MODEL_FOLDER`.
3. Read a few pages of the result, then run `npm test`.

`node site/try.mjs "your question"` prints what the site would answer.

Passage numbers can shift when a book's text changes. `site/themes.json` refers to passages by number, and `pipeline/refresh.sh` moves those references along with the text.

## Publish

GitHub is the only service the site needs. A push to `main` runs the tests, builds the site and puts it on the branch `gh-pages` as a single commit (`.github/workflows/site.yml`); GitHub Pages serves that branch at https://mpejk.github.io/saintshelp-web/. Do not edit `gh-pages` by hand: every run replaces it. A pull request is only tested and built.

To use a custom domain, set it under Settings → Pages, point the domain's DNS records at GitHub, then run "Test and publish" once by hand (Actions → Test and publish → Run workflow). The build asks GitHub for the site's address, so links, canonical addresses and the sitemap follow the domain.

To build for another address yourself: `SITE=https://example.org/folder BASE=/folder/ npm run build`.

## The earlier version

The first SaintsHelp (Next.js, Supabase, Voyage AI, accounts) is kept on the branch [`legacy/nextjs-supabase`](https://github.com/mpejk/saintshelp-web/tree/legacy/nextjs-supabase). Its database and uploaded books were not touched.

## Rights

The books are in the public domain in the United States. The fonts (Libre Bodoni, Gentium Book Plus, Alegreya Sans) are under the SIL Open Font License; the licences are in `site/static/fonts/`.
