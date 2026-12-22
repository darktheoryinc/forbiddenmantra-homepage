# Atma Digital Librarian: bug fixes (not deployed)

Base: `library/final-improvements` @ d9a6cf39. Nothing was deployed, no DNS or Wix change.

## Root causes
1. **No way to type.** `scripts/assets/librarian.js` built the expanded panel as display-only (avatar, status, results). It only reacted to
   `input[name=q]` boxes elsewhere on the page and deliberately ignored anything inside `.lib`. There was no input, button or submit handler.
2. **Badge collision.** `.lib` was `position:fixed; right:16px; bottom:16px; z-index:45`. The "Powered by Netlify" badge is injected by Netlify
   at the same bottom-right corner (not part of our code, and it cannot be removed without a paid Netlify plan), so the minimized avatar sat under it.
3. **Side effect found while testing.** With an ask box added, the panel grew taller and, once opened by a page search, covered the page's own
   microphone button (`test/verify-voice.mjs` caught it). Fixed by bounding the results area.

## Changes (3 files in source; `site/assets/*` are the rebuilt copies)
- `scripts/assets/librarian.js`: ask form in the panel (text input + Ask button, Enter submits, no-JS fallback to `search/index.html?q=`);
  submits through the existing `submitQuery` so it uses the same catalogue index as the page search; input prefilled from `?q=`;
  `data-compact` while she opened herself beside the page search; `has-lib` class on `<html>`.
- `scripts/assets/style.css`: `--lib-bottom:76px` lifts her above the badge (24px gap on desktop, 16px on phones, honours `env(safe-area-inset-bottom)`);
  ask box styling in her existing teal/cream/gold; panel scrolls on short screens; results area capped on desktop (200px) and, while auto-opened on phones, 108px;
  footer gets bottom padding so its last links are never under her or the badge.
- Unchanged: Atma's artwork, animations, colours, voice search (`voice.js`), minimize/reopen/Escape behaviour, and no new dependencies.

## Tests (all run against the rebuilt site in headless Chromium; the Netlify badge was simulated as a 190x44 fixed pill at bottom-right)
- `browser-test.cjs`: 57/57 passed at desktop 1366x768, tablet 820x1180, mobile 390x844 (panel input present, Enter and Ask both submit, title / author / subject / ISBN
  searches return books, minimize, reopen by keyboard, Escape, nothing overlaps the badge, chip clickable (`elementFromPoint`), footer clear at page bottom, mic still present, no JS errors).
- Existing suites: `verify-librarian` 49/49, `verify-ask` 49/49, `verify-voice` 76/76, `verify-compliance` 31/31, `verify-production` 45/45, axe accessibility (26 pages) 0 violations.
- `verify-launch` fails on a missing fixture (`test/fixtures/data/link-check.json`, unrelated to this change; the file lives on the `link-check-results` branch).

## Not verified here
- The real Netlify badge was simulated, not measured, because the live site could not be reached from this sandbox. If its size differs, adjust `--lib-bottom` in `style.css`.
- The fix only reaches visitors after a production rebuild and deploy (needs your approval).
