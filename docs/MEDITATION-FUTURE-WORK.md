# Meditation expansion: work deferred to a future session

Deployed 2026-12-22 (Netlify deploy 6b2a3dac4c7577adb216824d; previous production deploy 6b2a2635ee1b2bb9cd28d6c5 is the rollback).
See `MEDITATION-EXPANSION-2026-12-22.md` for what shipped. Deliberately not done:

1. **Rare manuscripts and primary-source texts.** Needs a digitised-manuscript source (library or archive catalogues), not Open Library or
   Gutenberg. Only add items whose holding institution and rights statement can be cited.
2. **Secondary verification** of the 238 in-print editions, which are single-source (`open-library-catalogue`). Options: Google Books API
   (needs a free key saved as `GOOGLE_BOOKS_API_KEY`) via `scripts/harvest.mjs verify`, or Library of Congress. Also re-try the 217
   unmatched candidates (`meditation-expansion/candidates-not-added.csv`), mostly translated classics credited to the original author.
3. **Covers.** New titles use typographic cards. Needs documented rights per `docs/COVERS.md`; nothing was downloaded.
4. **Mindfulness shelf cleanup.** About 112 of 289 works have no related word in the title or subtitle and many are off-topic (cause:
   Open Library's devotional "Meditations" subject mapped to Mindfulness). Produce a reviewed list, then remove via the
   `remove` field in `config/subject-additions.json` (additive, reversible).
5. Link-check the Amazon search links and Gutenberg links with `scripts/check-links.mjs` from a networked machine.
6. `verify-curation` and `verify-launch` need their missing fixtures (`test/fixtures/...`); unrelated to this change.

## Operational notes
* `config/site.json` `build.maxStaticBookPages` is 6250 (was the 6000 default). Adding works pushes others past the static-page cap and
  turns their URLs into 404s; raise it by the number of works added each time.
* Netlify deploys: the file-digest API allows 6 concurrent uploads. A new deploy is not published until restored
  (`POST /sites/{id}/deploys/{deploy}/restore`). The live site holds files the build does not produce (`_headers`, `assets/wix-embed.js`,
  `sitemap.xml`, 154 covers); keep them in the manifest.
* Helper scripts used: `meditation-expansion/build_records.py`, `verify_open_library.py`, and the candidate lists.
