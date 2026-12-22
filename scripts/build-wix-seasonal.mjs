#!/usr/bin/env node
// Generates a seasonal copy of the Wix store embed: node scripts/build-wix-seasonal.mjs <input.html> <output.html> [theme=christmas]
// The input file is never modified. Output = input + inline theme CSS/art (data URIs) + the seasonal engine, Atma's hat/scarf overlay layers and a
// greeting hook. Outside the season window the engine does nothing and the page looks exactly like the input.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seasonalBundle } from './seasonal.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [inp, outp, theme = 'christmas'] = process.argv.slice(2);
if (!inp || !outp) { console.error('usage: build-wix-seasonal.mjs <input.html> <output.html> [theme]'); process.exit(2); }
const tdir = path.join(ROOT, 'seasonal/themes', theme);
const uri = (f) => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(tdir, f)).toString('base64');
let css = fs.readFileSync(path.join(tdir, theme + '.css'), 'utf8');
const embedCss = path.join(tdir, theme + '.embed.css'); if (fs.existsSync(embedCss)) css += '\n' + fs.readFileSync(embedCss, 'utf8');
const files = fs.readdirSync(tdir).filter((f) => f.endsWith('.svg'));
css = css.replace(/url\(hat\.svg\)/g, 'var(--fm-hat)').replace(/url\(scarf\.svg\)/g, 'var(--fm-scarf)'); // stored once, as variables
css = css.replace(/url\(([a-z0-9.-]+\.svg)\)/g, (m, f) => `url(${uri(f)})`);
// the hat/scarf layers in the embed use CSS variables so the art is stored once
css = `html{--fm-hat:url(${uri('hat.svg')});--fm-scarf:url(${uri('scarf.svg')})}\n` + css;

let html = fs.readFileSync(inp, 'utf8');
const need = (cond, msg) => { if (!cond) { console.error('cannot adapt input: ' + msg); process.exit(1); } };
// 1) Atma wrapper + overlay layers (hidden unless the season is on)
const m = html.match(/(<label class="fm-atma-w"[^>]*>)(<img [^>]*alt="Atma, the Forbidden Mantra Digital Librarian">)/);
need(m, 'Atma welcome image not found');
html = html.replace(m[0], `${m[1]}<span class="fm-atma-fig">${m[2]}<i class="fm-scarf" aria-hidden="true"></i><i class="fm-hat" aria-hidden="true"></i></span>`);
// 2) greeting hook
const g = 'Hello. Ask me for a title, author, subject or ISBN.';
need(html.includes(`<span>${g}</span>`), 'greeting not found');
html = html.replace(`<span>${g}</span>`, `<span data-fm-greeting>${g}</span>`);
// 3) CSS in <head>, engine before </body>
need(html.includes('</head>') && html.includes('</body>'), 'no head/body');
html = html.replace('</head>', `<style id="fm-seasonal-css">\n${css}\n</style>\n</head>`);
const attrs = 'data-fm-seasonal data-inline-css="1" data-lights=".topbar" data-snow=".fm-band" data-toggle=".fm-band"';
html = html.replace('</body>', `<script ${attrs}>\n${seasonalBundle(ROOT)}\n</script>\n</body>`);
fs.writeFileSync(outp, html);
console.log(`wrote ${outp} (${(html.length / 1024).toFixed(0)} KB, +${((html.length - fs.statSync(inp).size) / 1024).toFixed(0)} KB over the input)`);
