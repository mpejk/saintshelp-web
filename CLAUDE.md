# CLAUDE.md

Guidance for Claude Code (claude.ai/code) when working in this repository.

## What this is

SaintsHelp finds passages from Scripture and Catholic spiritual books that speak to a question, and shows them word for word with their source. It is a static site: no server, database, accounts or keys. The search runs in the visitor's browser. There are two complete editions, English at `/` and Croatian at `/hr/`, each with its own books and search (`site/editions.mjs`).

## Rules that must not be broken

- **Change nothing the owner has not asked for.** Name every change exactly and ask whether the owner wants it so, before making it. This holds for the site, the books, the search and the wording. (Owner's order, 30 December 2026.)
- **The site adds nothing of its own to an answer**: no advice, no help numbers, no comments.
- **Never write, shorten, merge or translate a quotation.** Every quoted word comes from `library/texts/` or, in the Croatian edition, `library/hr/texts/`. The Croatian books are old Croatian prints, never translations made for the site. No generated answers, summaries or "reflections" anywhere on the site.
- **A book stands as it is printed.** No sentence, chapter or foreword is left out for what it says, and no passage is kept out of the results, neither for what it says nor for a misread word. “[…]” only where text is missing in the scan; `library/hr/gaps.txt` says for each such place what is missing and why, and the tests hold the list against the texts. (Owner's order, 30 December 2026.)
- **Never guess a source.** Author, translator, edition and year come from the edition itself. If the translator is unknown, say so.
- **Books:** Catholic, printed before 1930 (ideally 19th century or earlier; Croatian also 1930–1945 when every named author, editor and translator died before 1946, or none is named), public domain, no machine translations, no silently modernised web texts.
- "St." and "Bl." only for the canonised and the beatified.
- An honest empty result is better than a weak passage.
- Questions are never sent anywhere: no request holds the question, neither in its address nor in its body, and the address bar shows only a number of its own (`#ask…`). The search does fetch index parts from the same site, and GitHub Pages can see which ones, so never claim more than that in the site's own words. No analytics, no requests to other hosts.
- The interface exists in English and Croatian; every new string needs both: `T(en, hr)`, in the build and in the browser, returns the one of the page being written. A page is in one language; its twin is linked by the language button.
- The question history stays in `localStorage`; the visitor can turn it off or clear it in the notebook.

## Commands

Node 20 or later, no dependencies to install.

```bash
npm run dev      # build into dist/ and serve on http://localhost:3000
npm run build    # build only; BASE=/folder/ for hosting in a sub-folder
npm test         # texts, search quality, built site
node site/try.mjs "question"          # what the site would answer (N=10, SCOPE=saints, WORDS=1, EDITION=hr)
node site/situations.mjs              # after changing site/situations*.txt or a model (also with EDITION=hr)
pipeline/refresh_hr.sh RAW MODEL [book]  # the same as below for the Croatian books
pipeline/refresh.sh RAW MODEL [book]  # after changing books; needs Python with numpy, onnxruntime, tokenizers, beautifulsoup4
```

## How it fits together

- `library/texts/<slug>.txt`: `# Heading > Sub-heading` lines, then one paragraph per line (`\n` inside a line is a verse break). `library/catalog.json` is written by `pipeline/make_catalog.py` from `pipeline/sources.py` and `pipeline/authors.py`; do not edit it by hand.
- `site/passages.mjs` cuts sections into passages of about 100 words at sentence ends. A passage's number is its position in the whole library, so vectors, word index and themes all depend on the text and the book order. After any text change run `pipeline/refresh.sh`.
- `data/`: `vectors.bin` (2 bits per dimension), `prior.bin` (one byte per passage: counsel high, chronicle low; it only nudges the order), `model.bin` and `vocab.txt` (the packed text-comparison model), `search.json`.
- `site/build.mjs` writes every page and the 256 word-index shards. `site/engine.mjs` runs the browser's search code in Node for tests.
- `site/src/`: `search.js` (wording + meaning + prior), `embedder.js` (the model in plain JavaScript), `worker.js` (both, off the main thread), `vocabulary.js` (Croatian to English search words, everyday words to old ones), `bible.js` (references such as "John 3:16"), and one file per page type.
- **Nobody chooses passages for a question or a subject; only the search does.** (Owner's order.) `site/themes.json` holds the subjects and the question each stands for (`q` in English, the Croatian name in Croatian); the build asks the search and prints what it finds.
- `site/src/topics.js`: plain-word rules, `EN` and `HR`, that say which subject a question is about, by the language it is written in. They only bring up the link to that subject's page. A word after `°` counts only when the question was typed with č, ć, š, ž, đ (križ, but not krizma). `crisis()` in the same file (also asked about every corrected or offered reading of the question) recognises questions about suicide and violence: they get only the sentence “There is no answer to this question.”, by the owner's decision.
- `site/situations*.txt`: everyday situations, `EN questions | HR questions | EN book language | HR book language | theme, - or off`. The visitor's question is compared with the sample questions (`data/situations.bin`); the nearest ones add the book language to the search (`situations()` in `search.js`). They steer the search, the more the better the question is recognised (`steer`, `known`), and are never shown. `off` marks questions the library has no business answering (weather, football, prices): they get the honest empty result. When a question gets a poor answer, add a situation rather than changing weights.
- Croatian search: `croatian.js` (spelling, ikavian forms and stems; `test/croatian.test.mjs`), `question-hr.js` (modern to old words, English to Croatian words). The library's own words restore missing accents (`letters.txt`).
- `library/hr/days.txt`: the Croatian sayings for the days; a day without one keeps the one before. The name under a saying and the author of a book are ours, so they are the usual names of today (Vinko Paulski, not the Vinko Pavlov of the 1901 book); the texts keep the old ones. `test/saints.txt` lists every checked name: a new one fails the test until someone has checked it and added it there.
- `site/src/people.js`: every person a question may name has an id of their own, with the signatures of their own words and the books about them (St. John Vianney is not Joan of Arc, Augustin Ilg is not Augustine). `whose()` in `search.js` answers with that person's own words; without any it says so and shows the books about them, or passages that name them, and points to the other language if own words are there. After adding a book, check that its author or saint is on the list.
- `library/signed.txt`: letters, chapters and notes that someone else than the book's author wrote (`book | heading or its beginning | who`; `* | … > Summary | who` means every English heading with that ending). Results, reader, notebook and copied text sign them with that name and still name the book. `library/notes.txt`: a note of ours beside a passage, never in it.
- `site/src/saved.js`: the notebook, with the questions asked and the passages saved. Questions are shown in the edition of the language they are written in (`say`, from `tongue()` in `spelling.js`), whichever books they were asked in; `asked.mine()` gives them.
- `site/src/spelling.js`: a misspelled question is read with the nearest known words (`site/words/*.txt`, made by `pipeline/words.mjs`); only a slip of the pen in an otherwise unknown word is corrected by itself (`slip()`), and the page says so; a doubtful word is searched as it was typed, with other readings offered under “Did you mean”. Names of beliefs, heresies and people are in the word lists (`pipeline/more_words.mjs`). `exact.js` and `exact.mjs` are the “Exact words” search: a literal index of every word form. Quotations are never touched. `write()` in it gives the question its accents, capitals and question mark for the list of last questions and the notebook (`t` in the stored question; `q` stays as typed).
- `far` in `site/src/search.js`: nothing answers the question well, or the first passages speak of a part of it only (`cover()`: how many of the words asked a passage holds). The closest passages are then shown and called that. Questions about other things (weather, recipes) get the empty answer. In Croatian the words count for more than in English, because the small model is weaker there (`weight` in `data/hr/search.json`).
- `.edge` (`site/html.mjs`, `style.css`): a plain strip fixed to the top of every page. Without it iOS 26 and later blurs the logo behind the clock. Keep it a real element, full width, over 10 px high and of one solid colour.
- `site/calendar.txt`: the fixed feasts of the Roman calendar of 1954, shown under the date on the home page.

### Importing books

`pipeline/import_books.py` reads Project Gutenberg, the Historical Christian Faith database, CCEL and archive.org scans. Per-book settings are in `pipeline/overrides.py`. For scans (`pipeline/scans.py`), only known misreadings are corrected; the rest stays as read. `pipeline/corrections.py` holds the corrections to e-texts that are not scans (joined words, editors' notes), `pipeline/kinkead.py` and `pipeline/kinkead-print.json` the printed wording of the Baltimore Catechism of 1921 (compared with the pictures of the print; capitals and the way Bible places are written still follow the e-text), `pipeline/headings.json` corrected chapter titles. The scan corrections count words in the proofread books, so changing those books can change a scan book too: re-import the scan books afterwards and read the differences. Always read samples of a newly imported book.

### Croatian books

Text put back from the pictures of the printed pages is kept in `pipeline/hr-restored/<book>.json`; the importer applies it at the end and prints every passage that is new, changed or gone and every “[…]”. After correcting a text by hand run `python3 pipeline/hr_restored.py save OLD_TEXTS` (the texts as they came out of the import), so that the next import does not undo it. `pipeline/hr_circumflex.py` puts back the old genitive plural “â”, which the reading program saw as a 4.

`pipeline/hr_import.py` reads scans by the settings in `pipeline/hr/<slug>.json` (documented at the top of the script), `pipeline/hr_bible.py` the Scriptures; `pipeline/hr_words.py` knows the words and the usual misreadings. Only certain misreadings are corrected; the old spelling stays.

When a book was read from the page pictures by ourselves, `text_file` in its settings names the raw text, and `ia` stays the scan it comes from. With `second`, the finished text is held against a second, independent reading of the same pages (`pipeline/hr_second.py`): where our word is unknown and the other reading has a common word of almost the same letters in its place, that word is taken; an unknown word which both have was really printed and is remembered in `pipeline/hr-seen.json`, so that its passage may be an answer. Nothing else is changed. `python3 pipeline/hr_second.py RAW slug READING` shows what it would do.

Corrections of the Croatian texts, in this order: `hr_second.py` (second reading of the scan: also real words in the wrong place, worn stretches, signs), `hr_tidy.py` (certain rules that need no second reading: če → će, Oteu → Otcu, Ijubav → ljubav, a space after a comma), `hr_proof.py` with `hr-proof.json` (places found by proofreading, one by one: `["as it was read", "as it is printed"]`) and, for Scripture, `hr_verses.py` (verses the first reading had to leave out). `hr_signs.py` takes away signs no old print has (^ | £ $), `hr_hooks.py` gives back lost hooks (cinite → činite) where the book itself has the word. Scripture in two columns must be read one column at a time, or the reading runs across both. They work on the finished texts in `library/hr/texts/` and never touch old spelling. After any of them: `python3 pipeline/hr_follow.py OLD_TEXTS` (a copy of the texts from before, so that chosen passages, hidden passages and daily sayings keep pointing at their words), then `pipeline/refresh_hr.sh RAW MODEL -`; `rethread` must say `0 lost`. Do not import a whole book again only for a small correction: several texts carry corrections made after the import.

### Search weights

`WEIGHT` in `site/src/search.js` belongs to the English model; `weight` in `data/hr/search.json` replaces parts of it for the Croatian one. If the model changes, tune it again on `test/search.test.mjs` and on nonsense questions, which must return nothing.

### Look and wording

The site should look like an old hand missal and read like one: Old Standard for titles, Gentium for text, black ink, red only for rubrics (titles, sources, initials), one centred column. No therapeutic or advertising phrases ("what is on your heart"), no emoji. Few passages: three at a time, twelve at most. The emblem (`site/static/emblem.svg`, `#full` with rays, `#small` without) and the icons belong together. Newman's sermons before his conversion in 1845 are Anglican and stay out; so do books without an author or a year.

## Publishing

A push to `main` tests, builds and publishes `dist/` as a single commit on the branch `gh-pages`, which GitHub Pages serves (`.github/workflows/site.yml`; the domain is set there as `DOMAIN`, `SITE` and `BASE`). Never edit `gh-pages` by hand. GitHub is the only service in use, by the owner's decision: do not add Vercel, Supabase or any other host, API or key. The DNS records of saintshelp.com are at GoDaddy; its MX and TXT records are for sending email.

`vercel.json` only tells the old Vercel projects not to build; delete it, and its line in the workflow, once those projects are deleted.

The former app (Next.js, Supabase, Voyage AI) is on the branch `legacy/nextjs-supabase`. Its production database and stored PDFs still exist and must not be changed or deleted without the owner's explicit word.
