# Meditation collection expansion (2026-12-22)

Status: built and tested locally on branch `catalogue/meditation-expansion`. **Not deployed.**

## Result

| | Before | After |
|---|---|---|
| Works in the catalogue | 16,711 | 16,961 (+250) |
| Editions | 31,061 | 31,311 |
| Authors | 10,967 | 11,022 |
| Works in the new **Meditation** department (`/topics/meditation/`) | 0 | 493 |

The 493 are 250 new titles plus 243 existing works refiled (see "Audit"). Nothing was deleted, merged or renamed, and no
existing work changed in any field except additive subject and tradition tags. All 22,638 original edition identifiers are still present.

Tradition spread of the 493 (a work can carry more than one tradition): Buddhist 193, Christian 66, Hindu 59, secular 53, Taoist 40,
non-dual 33, Tantric 25, comparative 17, Islamic 13, Jewish 10.

## What was done, step by step

1. **Audit of the existing 16,711 works** (below).
2. **Candidate list**: about 740 real, well-known meditation and contemplative titles across the traditions asked for. Anything I was
   unsure existed was removed before checking, and every remaining candidate was checked against live records.
3. **Verification against live Open Library edition records** (checked 2026-12-22): title, first author, ISBN-13 checksum, English
   language, publisher and year must all be stated, and the title must match. Audio-only, ebook-only, large-print, workbook, card-deck
   and multi-volume-set editions were refused. 519 candidates matched; 217 did not (mostly translations of classics, where Open
   Library credits the original author, and editions with no stated ISBN-13 and publisher).
4. **Duplicates**: 295 verified candidates (including 16 of the public-domain texts) were already in the catalogue (same ISBN, or same title and author) or were dropped in review, and were not added. The
   importer's own duplicate rules then dropped two more (*Hatha Yoga Pradipika*, *Raja Yoga*). Author names reuse the catalogue's
   existing spelling, so no second author page was created for the same person.
5. **Public-domain full texts**: 30 classics were looked up in the Project Gutenberg catalogue. Each Gutenberg page was fetched
   (HTTP 200) and had to state "Public domain in the USA", and each needed a matching Open Library work record. Two were removed
   (*The Practice of the Presence of God*, because Gutenberg marks it copyrighted; the Woodward *Dhammapada*, no clean match) and one
   was dropped as off-topic. Twelve were added as new works; the others were already in the catalogue. Each carries a
   "Read free: Project Gutenberg" link that is not an affiliate link and says "public domain in the United States according to Project
   Gutenberg; copyright rules differ in other countries".
6. All records went through the **existing pipeline**: `staging/verified/meditation-verified.json` → `scripts/import.mjs` →
   `scripts/build.mjs`.

## Verification level (please read)

* **In-print titles (238 editions)** are in the catalogue's existing `open-library-catalogue` tier: one Open Library edition record,
  checked live. The book page labels the source and never calls it two-source verified. The pipeline's second source, the Google
  Books API, needs a free API key that could not be saved in this session, and the Library of Congress search timed out, so there is
  **no second independent source for these**. If you add a Google Books key (`GOOGLE_BOOKS_API_KEY`, see `docs/DATA-SOURCES.md`),
  `scripts/harvest.mjs verify` can upgrade them.
* **Public-domain texts (12)** are `web-corroborated`: a Project Gutenberg catalogue page and an Open Library work record, two
  independent organisations.
* No description, cover, price or review was copied from any source.

## Links

* In-print titles: the catalogue's standard labelled **"Search on Amazon"** ISBN link with the existing tracking ID (no product page is
  assumed), plus the non-commercial WorldCat library lookup.
* Public-domain titles: the Project Gutenberg page. No Amazon link.
* Not done: link-checking the Amazon search links live (the existing `scripts/check-links.mjs` does that on a networked machine).

## Covers

Unchanged. Covers need a documented right to use them (`docs/COVERS.md`); the new books show the site's title-and-author cards, like the
other bulk-catalogued books. No cover was downloaded, and no Amazon-hosted image was used.

## Audit of the existing catalogue

**Meditation books filed in the wrong place → 243 refiled** through `config/subject-additions.json` (a new importer step modelled on
the existing relevance-exclusions file; it only adds tags unless `remove` is given):

* 68 reviewed by hand: meditation books filed under sleep and stress, consciousness, Judaism, comparative religion, metaphysics,
  witchcraft, personal growth and similar. Examples: *Breath by Breath* and *The Heart of Buddhist Meditation* (comparative
  religion → Buddhism first), *True Meditation* (personal growth), *Grassroots Zen* and *Zen and Hasidism* (Judaism → also
  Buddhism), *Path of Centering Prayer* (also Christian Mysticism), *Mindfulness on the Go* by Padraig O'Morain (sleep and stress).
  *The Imitation of Christ* was filed under **Divination**; it is now Christian Mysticism first and the Divination tag is removed.
* 175 whose **title** names meditation or mindfulness and that were already in a meditation-hub department; they only gain the
  Meditation tag. Subtitle-only matches were excluded after a spot check found false positives.
* Left alone on purpose: Marcus Aurelius' *Meditations* (Stoic philosophy, not meditation practice), and look-alikes such as
  *Frostgrave*, *The Cubs Way* and *The Ancient Mediterranean*.

**The reverse problem, not changed:** the existing **Mindfulness** shelf has 289 works and about 112 have no related word in the title,
and many are plainly off-topic (for example *The Science of Getting Rich*, *Pensées*, *De Anima*, *Feel the Fear and Do It
Anyway*, and a Mark Twain title tagged Mindfulness / Buddhist). The cause appears to be that Open Library's subject "Meditations"
(devotional reflections) was mapped to Mindfulness. The new Meditation department does not inherit this because it contains only
reviewed titles. Fixing the Mindfulness shelf would change another collection, so it is left for your decision. A reviewed list can be
produced.

## Not covered, and why

* **Rare manuscripts and primary-source facsimiles** (for example Dunhuang or Pali-canon manuscripts): not verifiable through Open
  Library or Gutenberg, so none were added. Digitised-manuscript libraries would be the right source; that is a separate project.
  The "rare historical texts" in this expansion are printed translations and editions (e.g. *Theologia Germanica*, *The Praktikos* of
  Evagrius, *The Blue Cliff Record*, Hakuin's writings, the *Hatha Yoga Pradipika*) plus the 12 free public-domain texts.
* **Hindu, yogic and Tantric** is the thinnest new group (about 30 new titles) because the catalogue already holds hundreds of yoga
  and Hindu works; the refiling brought many into the Meditation department.
* **217 candidates did not verify** and **295 were already catalogued**: see `docs/meditation-expansion/candidates-not-added.csv`.

## Files

* `staging/verified/meditation-verified.json`: the 250 new works, each with a dated Open Library or Gutenberg source.
* `config/subject-additions.json`: the 243 refilings, each with a reason. Delete an entry to undo it.
* `data/taxonomy.json`: one new department, `meditation`, in the "Meditation, Yoga & Mantra" subject.
* `scripts/import.mjs`: the additive subject-additions step. `scripts/assets/ask.js`: "meditation" now searches the new department
  as well as Mindfulness.
* `test/verify-compliance.mjs`, `test/verify-production.mjs`: the catalogue-size assertion now means "at least the original totals".
* `docs/meditation-expansion/new-titles.csv`: every new title with ISBN, publisher, year and source link.

## Tests run on this build

`verify-compliance` 31/31, `verify-production` 45/45 (security gate included), `verify-affiliate` 33/33, `verify-discovery` 84/84,
`verify-scale` 41/41, `verify-niches` 49/49, `verify-ask` 49/49, `verify-librarian` 49/49, `verify-pipeline` 22/22,
`verify-security-gate` 37/37. `verify-curation` and `verify-launch` fail on missing test fixtures, with or without this change.

## Roll back

Nothing is deployed. To undo, revert the commit, or remove `staging/verified/meditation-verified.json` and
`config/subject-additions.json` and re-run `node scripts/import.mjs && node scripts/build.mjs`.
