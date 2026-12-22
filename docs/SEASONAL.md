# Seasonal overlay system

Reusable decorations for the library (Netlify) and the Wix store embed. Christmas is built; Halloween and Diwali are registered but off.

## How it works
* `seasonal/seasons.json` lists the celebrations. A season is on when the visitor's **local date** is `>= start` and `< end`, so Christmas 2026 runs
  2026-12-01 and switches itself off at 00:00 on **2027-01-07**. No redeploy is needed.
* `seasonal/engine.js` picks the season, sets `html[data-fm-season=<id>]`, and loads `seasonal/themes/<id>/<id>.css` **only while a season is active**.
  Off season it adds no CSS, no elements and no requests beyond the ~6 KB script.
* Art is separate from the originals: `hat.svg` and `scarf.svg` are drawn over `librarian.webp` in its own 560x840 coordinate space (plus 100px headroom). The original file is never edited.
* Motion: snow is transform-only CSS (24 flakes desktop, 12 mobile); with `prefers-reduced-motion` there is no snow and the lights stop twinkling. Visitors can also switch decorations off with the round button (remembered on their device).
* Preview any season: add `?fm-season=christmas` (or `?fm-season=off`) to a library URL.

## Add a celebration (Diwali, Halloween, ...)
1. Copy `seasonal/themes/christmas/` to `seasonal/themes/<id>/`, rename the CSS to `<id>.css`, replace the SVG art (keep the file names `hat.svg`/`scarf.svg` if Atma should dress up, or drop those rules), and change the colours.
2. In `seasons.json` set `enabled: true`, the dates (use `"annual": true` with `MM-DD` for fixed yearly dates; Diwali moves, so use full `YYYY-MM-DD` each year), the greeting, and `particles.kind` (the CSS decides what each kind looks like: add `.k-sparks i{...}` etc.).
3. Library: `node scripts/build.mjs` (it copies every theme folder that has a matching CSS). Wix: `node scripts/build-wix-seasonal.mjs <original.html> <out.html> <id>`.
4. Add the new dates to `test/verify-seasonal.mjs` and run it.

## Wix embed
`node scripts/build-wix-seasonal.mjs wix-html-embed/forbiddenmantra-store-restored.html wix-html-embed/forbiddenmantra-store-christmas.html`
The original file is untouched. The generated file is self-contained (art inlined as data URIs, +45 KB). After 2027-01-07 it renders exactly like the original; you can then paste the original back or leave it.

## Retire a season
Set `enabled: false` (or just let the date pass). To remove it entirely, delete the entry and its theme folder.
