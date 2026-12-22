#!/usr/bin/env node
// Seasonal overlay: date windows (incl. the 2027-01-07 switch-off and annual/year-wrapping windows), reduced motion, opt-out, greeting, URLs unchanged,
// Atma artwork untouched, and the Wix embed generator. Needs the built site (node scripts/build.mjs) and Playwright.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { state, ok, launch, urlOf } from './lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site'), u = urlOf(SITE);
const GREETING = 'Happy Holidays! Welcome to Forbidden Mantra Press. Let me help you discover your next great book.';
const seasons = JSON.parse(fs.readFileSync(path.join(ROOT, 'seasonal/seasons.json'), 'utf8')).seasons;
const xmas = seasons.find((s) => s.id === 'christmas');
ok(xmas && xmas.start === '2026-12-01' && xmas.end === '2027-01-07' && xmas.greeting === GREETING, 'christmas runs 2026-12-01 to (not including) 2027-01-07 with the approved greeting');
ok(seasons.filter((s) => s.enabled).map((s) => s.id).join() === 'christmas', 'only Christmas is enabled; Halloween and Diwali are registered but off');
ok(fs.readFileSync(path.join(SITE, 'assets/librarian/librarian.webp')).equals(fs.readFileSync(path.join(ROOT, 'assets-src/librarian/librarian.webp'))), "Atma's original artwork (librarian.webp) is byte-identical to the source");
for (const f of ['hat.svg', 'scarf.svg', 'sprig.svg', 'swag.svg', 'christmas.css']) ok(fs.existsSync(path.join(SITE, 'assets/seasonal/christmas', f)), `separate seasonal asset shipped: ${f}`);
const weight = ['hat.svg', 'scarf.svg', 'sprig.svg', 'swag.svg', 'bulbs-a.svg', 'bulbs-b.svg', 'christmas.css'].reduce((n, f) => n + fs.statSync(path.join(SITE, 'assets/seasonal/christmas', f)).size, 0) + fs.statSync(path.join(SITE, 'assets/seasonal/seasonal.js')).size;
ok(weight < 60000, `whole seasonal payload is light (${(weight / 1024).toFixed(0)} KB, loaded only while a season is active)`);

const browser = await launch();
const clock = (iso) => `(()=>{const R=Date,T=new R(${JSON.stringify(iso)}).getTime();class D extends R{constructor(...a){a.length?super(...a):super(T)}static now(){return T}}window.Date=D})()`;
async function open(page, p, iso, ctxOpts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 }, ...ctxOpts }); const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', (e) => errs.push(String(e))); await pg.route(/^https?:\/\/(?!file)/, (x) => x.abort());
  if (iso) await pg.addInitScript(clock(iso));
  await pg.goto(u(p)); await pg.waitForTimeout(700); return { ctx, pg, errs };
}
if (browser) {
  const BOOK = 'books/the-doctrine-and-practice-of-yoga/index.html';
  const probe = (pg) => pg.evaluate(() => ({ season: document.documentElement.dataset.fmSeason ?? null, link: !!document.querySelector('link[href*="seasonal/christmas"]'), layers: document.querySelectorAll('.fm-s-strip,.fm-s-sprigs,.fm-s-particles,.fm-s-toggle,.fm-s-greet').length, flakes: document.querySelectorAll('.fm-s-particles i').length, global: window.FM_SEASON ? window.FM_SEASON.id : null }));
  for (const [iso, want] of [['2026-11-30T23:59:00', false], ['2026-12-01T00:00:00', true], ['2026-12-25T12:00:00', true], ['2027-01-06T23:59:00', true], ['2027-01-07T00:00:00', false], ['2027-06-01T12:00:00', false], ['2027-12-25T12:00:00', false]]) {
    const { ctx, pg, errs } = await open(null, BOOK, iso); const r = await probe(pg);
    ok(want ? r.season === 'christmas' && r.link && r.layers >= 3 && r.flakes > 0 : r.season === null && !r.link && r.layers === 0 && r.global === null, `${iso}: overlay ${want ? 'ON' : 'OFF (no theme CSS loaded, no elements added)'}`);
    ok(errs.length === 0, `${iso}: no script errors`); await ctx.close();
  }
  // off-season page is exactly the normal page: same links, same panel greeting
  const base = await open(null, BOOK, '2027-01-07T00:00:00'), on = await open(null, BOOK, '2026-12-25T12:00:00');
  const hrefs = (pg) => pg.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')).sort().join('|'));
  ok(await hrefs(base.pg) === await hrefs(on.pg), 'every link and URL is identical with the overlay on and off (navigation untouched)');
  const greet = (pg) => pg.evaluate(() => document.querySelector('.lib-display .lib-status')?.textContent.trim());
  ok(await greet(on.pg) === GREETING, 'librarian panel shows the approved greeting in season');
  ok(await greet(base.pg) === 'Hello. Ask me for a title, author, subject or ISBN.', 'librarian panel shows the original greeting after 2027-01-07');
  const art = await on.pg.evaluate(() => { const f = document.querySelector('.lib-figure'), h = document.querySelector('.lib-headlayer'); const a = (el) => getComputedStyle(el, '::after').backgroundImage; return { scarf: a(f), hat: a(h), img: f.querySelector('.lib-img').getAttribute('src') }; });
  ok(/scarf\.svg/.test(art.scarf) && /hat\.svg/.test(art.hat) && /librarian\.webp$/.test(art.img), 'Atma wears a separate hat and scarf layer over the untouched librarian.webp');
  ok(await on.pg.evaluate(() => { const f = document.querySelector('.fm-s-particles'); return getComputedStyle(f).pointerEvents === 'none' && getComputedStyle(document.querySelector('.fm-s-strip')).pointerEvents === 'none'; }), 'decorations never intercept clicks');
  await on.pg.fill('input[name=q]', 'yoga'); await on.pg.keyboard.press('Enter'); await on.pg.waitForTimeout(800);
  ok(/search\/index\.html\?q=yoga/.test(on.pg.url()), 'existing search still submits to the search page while decorated');
  await base.ctx.close(); await on.ctx.close();
  // home ask box
  { const { ctx, pg } = await open(null, 'index.html', '2026-12-25T12:00:00'); const t = await pg.evaluate(() => document.querySelector('.fm-s-greet')?.textContent.replace('✦', '').trim());
    ok(t === GREETING, 'home page ask box shows the greeting'); await pg.fill('#ask-q', 'meditation'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(1200);
    ok(await pg.locator('.ask-results a, .ask-results li').count() > 0, 'home "Ask the Digital Librarian" still returns books while decorated'); await ctx.close(); }
  // reduced motion
  { const { ctx, pg } = await open(null, BOOK, '2026-12-25T12:00:00', { reducedMotion: 'reduce' }); const r = await probe(pg);
    const anim = await pg.evaluate(() => getComputedStyle(document.querySelector('.fm-s-bulbs.fm-a')).animationName);
    ok(r.season === 'christmas' && r.flakes === 0 && anim === 'none', 'prefers-reduced-motion: no snowfall, lights do not twinkle, decorations stay as a still image'); await ctx.close(); }
  // mobile: fewer flakes, no overflow
  { const { ctx, pg } = await open(null, BOOK, '2026-12-25T12:00:00', { viewport: { width: 390, height: 800 }, isMobile: true }); const r = await probe(pg);
    ok(r.flakes > 0 && r.flakes <= 12 && !(await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'mobile: light snow (<=12 flakes) and no horizontal scroll'); await ctx.close(); }
  // opt-out, remembered
  { const { ctx, pg } = await open(null, BOOK, '2026-12-25T12:00:00'); await pg.click('.fm-s-toggle'); await pg.waitForTimeout(200); let r = await probe(pg);
    ok(r.season === null && r.flakes === 0 && await greet(pg) !== undefined, 'visitor can switch decorations off');
    ok((await pg.evaluate(() => getComputedStyle(document.querySelector('.fm-s-strip')).display)) === 'none', 'decorations are hidden when switched off');
    await pg.reload(); await pg.waitForTimeout(500); r = await probe(pg); ok(r.season === null && r.flakes === 0, 'the choice is remembered on reload'); await ctx.close(); }
  // engine: annual and year-wrapping windows (future Halloween/Diwali use these)
  { const ctx = await browser.newContext(); const pg = await ctx.newPage(); const engine = fs.readFileSync(path.join(ROOT, 'seasonal/engine.js'), 'utf8');
    const run = (iso, seasonsJson) => pg.evaluate(([iso, sj, src]) => { const R = Date, T = new R(iso).getTime(); window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(T); } static now() { return T; } };
      window.FM_SEASONS = { seasons: JSON.parse(sj) }; window.FM_SEASON_OPTS = { inlineCss: '1' }; window.FM_SEASON = undefined; document.documentElement.removeAttribute('data-fm-season'); (0, eval)(src); window.Date = R; return window.FM_SEASON ? window.FM_SEASON.id : null; }, [iso, JSON.stringify(seasonsJson), engine]);
    await pg.goto('about:blank');
    const hall = [{ id: 'halloween', label: 'H', enabled: true, start: '10-15', end: '11-02', annual: true, particles: null }];
    for (const [iso, want] of [['2027-10-14T12:00:00', null], ['2027-10-15T00:00:00', 'halloween'], ['2028-11-01T23:00:00', 'halloween'], ['2028-11-02T00:00:00', null]]) ok(await run(iso, hall) === want, `annual window 10-15..11-02 on ${iso.slice(0, 10)} -> ${want ?? 'off'}`);
    const wrap = [{ id: 'winter', label: 'W', enabled: true, start: '12-01', end: '01-07', annual: true }];
    for (const [iso, want] of [['2027-12-31T12:00:00', 'winter'], ['2028-01-06T12:00:00', 'winter'], ['2028-01-07T00:00:00', null], ['2028-06-01T12:00:00', null]]) ok(await run(iso, wrap) === want, `year-wrapping window 12-01..01-07 on ${iso.slice(0, 10)} -> ${want ?? 'off'}`);
    ok(await run('2027-10-20T12:00:00', [{ id: 'x', enabled: false, start: '10-15', end: '11-02', annual: true }]) === null, 'a season with enabled:false never runs'); await ctx.close(); }

  // Wix embed generator
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fmwix-')), out = path.join(tmp, 'embed.html');
  const srcEmbed = process.env.FM_WIX_SRC || '/home/user/forbiddenmantra-homepage/wix-html-embed/forbiddenmantra-store-restored.html';
  if (fs.existsSync(srcEmbed)) {
    const before = crypto.createHash('sha1').update(fs.readFileSync(srcEmbed)).digest('hex');
    execFileSync('node', [path.join(ROOT, 'scripts/build-wix-seasonal.mjs'), srcEmbed, out]);
    ok(crypto.createHash('sha1').update(fs.readFileSync(srcEmbed)).digest('hex') === before, 'the original Wix embed file is not modified');
    for (const [iso, want] of [['2026-12-25T12:00:00', true], ['2027-01-07T00:00:00', false]]) {
      const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } }); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
      await pg.route(/^https?:\/\/(?!file)/, (x) => x.abort()); await pg.addInitScript(clock(iso)); await pg.goto('file://' + out); await pg.waitForTimeout(800);
      const r = await pg.evaluate(() => ({ season: document.documentElement.dataset.fmSeason ?? null, g: document.querySelector('.fm-atma-b > span').textContent.trim(), hat: getComputedStyle(document.querySelector('.fm-hat')).display, layers: document.querySelectorAll('.fm-s-strip,.fm-s-sprigs,.fm-s-particles,.fm-s-toggle').length, search: !!document.querySelector('#fmQ') && document.querySelector('form.fm-search').action, bg: getComputedStyle(document.body).backgroundColor }));
      ok(want ? r.season === 'christmas' && r.g === GREETING && r.hat === 'block' && r.layers >= 3 : r.season === null && r.g === 'Hello. Ask me for a title, author, subject or ISBN.' && r.hat === 'none' && r.layers === 0, `Wix embed ${iso.slice(0, 10)}: ${want ? 'festive Atma, greeting and decorations' : 'identical to the original (no overlay)'}`);
      ok(/unrivaled-liger-1baec4\.netlify\.app\/search/.test(r.search) && errs.length === 0 && r.bg === 'rgb(248, 242, 230)', `Wix embed ${iso.slice(0, 10)}: search form, cream background, no script errors`); await ctx.close();
    }
  }
}
await browser?.close();
console.log(state.fails ? `\n${state.fails} check(s) FAILED, ${state.passes} passed` : `\nAll ${state.passes} seasonal overlay checks passed`);
process.exit(state.fails ? 1 : 0);
